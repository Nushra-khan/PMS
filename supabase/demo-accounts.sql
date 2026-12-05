-- Demo logins for the people in supabase/seed.sql.
-- Paste into the Supabase SQL editor and run. Safe to run more than once:
-- it creates missing logins and resets existing ones to the demo password.
-- Password for every account: Demo@12345 (change it in the line below).
-- Use only on a demo or staging project.
do $$
declare
  demo_password text := 'Demo@12345';
  account record;
  v_profile_id uuid;
  profile_name text;
  linked_user uuid;
  login_id uuid;
begin
  for account in
    select * from (values
      ('nushra.hr@pms.local', 'admin'),
      ('maya.singh@pms.local', 'manager'),
      ('arjun.mehta@pms.local', 'manager'),
      ('aanya.patel@pms.local', 'employee'),
      ('rohan.kapoor@pms.local', 'employee'),
      ('neha.iyer@pms.local', 'employee')
    ) as demo(email, role)
  loop
    select p.id, p.full_name, p.auth_user_id into v_profile_id, profile_name, linked_user
      from public.profiles p
     where lower(p.email) = account.email;

    if v_profile_id is null then
      raise exception 'No profile for %. Run supabase/seed.sql in the SQL editor first.', account.email;
    end if;

    select u.id into login_id from auth.users u where lower(u.email) = account.email;

    if login_id is null then
      login_id := coalesce(linked_user, v_profile_id);

      insert into auth.users (
        instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
        raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
        confirmation_token, recovery_token, email_change_token_new, email_change
      ) values (
        '00000000-0000-0000-0000-000000000000', login_id, 'authenticated', 'authenticated',
        account.email, extensions.crypt(demo_password, extensions.gen_salt('bf')), now(),
        jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email'), 'role', account.role),
        jsonb_build_object('full_name', profile_name), now(), now(), '', '', '', ''
      );

      insert into auth.identities (
        id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at
      ) values (
        gen_random_uuid(), login_id, login_id::text, 'email',
        jsonb_build_object('sub', login_id::text, 'email', account.email, 'email_verified', true),
        now(), now(), now()
      );
    else
      update auth.users
         set encrypted_password = extensions.crypt(demo_password, extensions.gen_salt('bf')),
             email_confirmed_at = coalesce(email_confirmed_at, now()),
             raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || jsonb_build_object('role', account.role),
             updated_at = now()
       where id = login_id;
    end if;

    update public.profiles
       set auth_user_id = login_id
     where id = v_profile_id
       and not exists (
         select 1 from public.profiles other where other.auth_user_id = login_id and other.id <> v_profile_id
       );

    insert into public.user_roles (profile_id, role)
    values (v_profile_id, account.role::public.app_role)
    on conflict (profile_id, role) do nothing;
  end loop;
end $$;

select u.email, u.raw_app_meta_data ->> 'role' as role, p.full_name
  from auth.users u
  join public.profiles p on p.auth_user_id = u.id
 where u.email like '%@pms.local'
 order by role, u.email;
