// Creates sign-in accounts for the demo people in supabase/seed.sql, so you can
// try the app as an Admin, a Manager or an Employee.
//
//   npm run db:seed-only        # load the demo people and sample data (once)
//   npm run db:demo-accounts    # create or reset their logins
//
// Every account gets the same password: DEMO_PASSWORD from .env, or the default
// below. Re-running the script resets the passwords and roles; it never deletes
// anything. Use it on a demo or staging project, not on real employee data.
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

import pg from "pg";

const DEFAULT_PASSWORD = "Demo@12345";

export const DEMO_ACCOUNTS = [
  { email: "nushra.hr@pms.local", role: "admin" },
  { email: "maya.singh@pms.local", role: "manager" },
  { email: "arjun.mehta@pms.local", role: "manager" },
  { email: "aanya.patel@pms.local", role: "employee" },
  { email: "rohan.kapoor@pms.local", role: "employee" },
  { email: "neha.iyer@pms.local", role: "employee" }
];

function parseDotEnv(source) {
  const values = {};

  for (const line of source.split(/\r?\n/)) {
    const trimmed = line.trim();

    if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) {
      continue;
    }

    const index = trimmed.indexOf("=");
    values[trimmed.slice(0, index).trim()] = trimmed.slice(index + 1).trim();
  }

  return values;
}

async function cryptSchema(client) {
  const { rows } = await client.query(
    `select n.nspname as schema
       from pg_extension e
       join pg_namespace n on n.oid = e.extnamespace
      where e.extname = 'pgcrypto'`
  );

  if (!rows[0]) {
    throw new Error("The pgcrypto extension is missing. Enable it in Supabase under Database > Extensions.");
  }

  return rows[0].schema;
}

async function upsertAccount(client, schema, account, password) {
  const { rows: profiles } = await client.query(
    "select id, full_name, auth_user_id from public.profiles where lower(email) = lower($1)",
    [account.email]
  );
  const profile = profiles[0];

  if (!profile) {
    throw new Error(`No profile for ${account.email}. Run "npm run db:seed-only" first.`);
  }

  const hash = `${schema}.crypt($2, ${schema}.gen_salt('bf'))`;
  const { rows: existing } = await client.query(
    "select id from auth.users where lower(email) = lower($1)",
    [account.email]
  );
  let userId = existing[0]?.id;

  if (userId) {
    await client.query(
      `update auth.users
          set encrypted_password = ${hash},
              email_confirmed_at = coalesce(email_confirmed_at, now()),
              raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || jsonb_build_object('role', $3::text),
              updated_at = now()
        where id = $1`,
      [userId, password, account.role]
    );
  } else {
    userId = profile.auth_user_id ?? profile.id;
    await client.query(
      `insert into auth.users (
         instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
         raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
         confirmation_token, recovery_token, email_change_token_new, email_change
       ) values (
         '00000000-0000-0000-0000-000000000000', $1, 'authenticated', 'authenticated', $4,
         ${hash}, now(),
         jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email'), 'role', $3::text),
         jsonb_build_object('full_name', $5::text), now(), now(), '', '', '', ''
       )`,
      [userId, password, account.role, account.email.toLowerCase(), profile.full_name]
    );
    await client.query(
      `insert into auth.identities (
         id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at
       ) values (
         gen_random_uuid(), $1::uuid, $1::text, 'email',
         jsonb_build_object('sub', $1::text, 'email', $2::text, 'email_verified', true),
         now(), now(), now()
       )`,
      [userId, account.email.toLowerCase()]
    );
  }

  // Link the login to the seeded profile, unless a different profile already
  // claimed it (for example after signing up through the app).
  const { rows: claimed } = await client.query(
    "select id from public.profiles where auth_user_id = $1 and id <> $2",
    [userId, profile.id]
  );

  if (claimed[0]) {
    console.warn(`  ${account.email}: login is already linked to another profile, left as is.`);
  } else {
    await client.query("update public.profiles set auth_user_id = $1 where id = $2", [userId, profile.id]);
  }

  await client.query(
    "insert into public.user_roles (profile_id, role) values ($1, $2) on conflict (profile_id, role) do nothing",
    [profile.id, account.role]
  );

  return profile.full_name;
}

async function main() {
  const envText = await readFile(resolve(process.cwd(), ".env"), "utf8").catch(() => "");
  const env = parseDotEnv(envText);
  const databaseUrl = process.env.DATABASE_URL ?? env.DATABASE_URL;
  const password = process.env.DEMO_PASSWORD ?? env.DEMO_PASSWORD ?? DEFAULT_PASSWORD;

  if (!databaseUrl) {
    throw new Error("DATABASE_URL is missing from .env");
  }

  const ssl = /localhost|127\.0\.0\.1/.test(databaseUrl) ? false : { rejectUnauthorized: false };
  const client = new pg.Client({ connectionString: databaseUrl, ssl });
  await client.connect();

  try {
    const schema = await cryptSchema(client);
    const created = [];

    await client.query("begin");

    for (const account of DEMO_ACCOUNTS) {
      created.push({ ...account, name: await upsertAccount(client, schema, account, password) });
    }

    await client.query("commit");

    console.log("Demo accounts are ready. Password for all of them:", password);
    console.table(created.map(({ name, email, role }) => ({ name, email, role })));
  } catch (error) {
    await client.query("rollback").catch(() => {});
    throw error;
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(error.message ?? error);
  process.exit(1);
});
