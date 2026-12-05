/**
 * The AI review helper must only use records the requesting user may see.
 * Gemini is replaced with a fake fetch that records what would
 * have been sent. Needs TEST_DATABASE_URL (see scripts/sql/setup-test-db.sh).
 */
import "./test-env";
import "./review-draft-env";

import assert from "node:assert/strict";
import { after, before, beforeEach, describe, test } from "node:test";

import { setAuthUserIdResolverForTests } from "@/lib/auth/current-user";
import { getDbPool } from "@/lib/db/pool";
import type { AppSession, Role } from "@/lib/types";

const databaseUrl = process.env.TEST_DATABASE_URL;

const ADMIN = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1";
const MANAGER = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1";
const OTHER_MANAGER = "cccccccc-cccc-4ccc-8ccc-ccccccccccc1";
const EMPLOYEE = "dddddddd-dddd-4ddd-8ddd-ddddddddddd1";
const TEAMMATE = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeee1";
const CYCLE = "12121212-1212-4212-8212-121212121212";

const SECRET_FOR_TEAMMATE = "TEAMMATE-ONLY-FEEDBACK-7731";

function sessionFor(profileId: string, role: Role): AppSession {
  return {
    role,
    userId: profileId,
    workspaceProfileId: profileId,
    sessionMode: "live",
    authUserId: profileId,
    profile: {
      id: profileId,
      name: "Test",
      email: "test@pms.local",
      title: "Test",
      department: "Test",
      teamId: "unassigned",
      reviewTrack: "biannual",
      roles: [role],
      dateOfJoining: "2024-01-01"
    }
  };
}

/** A stable fake embedding: one hot dimension per word bucket. */
function fakeEmbedding(text: string) {
  const vector = new Array(768).fill(0);
  for (const word of text.toLowerCase().split(/\W+/).filter(Boolean)) {
    let hash = 0;
    for (const char of word) hash = (hash * 31 + char.charCodeAt(0)) % 768;
    vector[hash] += 1;
  }
  vector[0] += 0.001;
  return vector;
}

async function sql(text: string, values: unknown[] = []) {
  const client = await getDbPool()!.connect();
  try {
    return await client.query(text, values);
  } finally {
    client.release();
  }
}

let draftRequests: Array<{ contents: Array<{ parts: Array<{ text: string }> }> }> = [];
let embedCalls = 0;
const realFetch = globalThis.fetch;

function installFakeFetch() {
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const body = JSON.parse(String(init?.body ?? "{}"));

    if (url.includes(":batchEmbedContents")) {
      embedCalls += 1;
      return Response.json({
        embeddings: (body.requests as Array<{ content: { parts: Array<{ text: string }> } }>).map((request) => ({
          values: fakeEmbedding(request.content.parts[0].text)
        }))
      });
    }

    if (url.includes(":generateContent")) {
      draftRequests.push(body);
      const prompt = String(body.contents[0].parts[0].text);
      const refs = Array.from(prompt.matchAll(/\[(S\d+)\]/g), (m) => m[1]);
      return Response.json({
        candidates: [
          {
            finishReason: "STOP",
            content: {
              role: "model",
              parts: [
                {
                  text: JSON.stringify({
                    draft: `Solid half [${refs[0] ?? "S1"}] with a made-up claim [S99].`,
                    suggested_rating: "meets_expectations",
                    cited_refs: refs.slice(0, 1)
                  })
                }
              ]
            }
          }
        ]
      });
    }

    throw new Error(`Unexpected fetch in test: ${url}`);
  }) as typeof fetch;
}

describe("AI review draft access", { skip: !databaseUrl }, () => {
  let generateReviewDraft: typeof import("@/lib/rag/review-draft").generateReviewDraft;

  before(async () => {
    installFakeFetch();
    ({ generateReviewDraft } = await import("@/lib/rag/review-draft"));

    // Feedback about a different employee must never reach Aanya's draft.
    await sql(
      `insert into public.feedback_submissions
         (id, workflow_type, request_label, submitted_by, target_profile_id, score, comments)
       values ('9d9d9d9d-9d9d-4d9d-8d9d-9d9d9d9d9d9d', 'cycle_review', 'Peer feedback', $1, $2, 2, $3)
       on conflict (id) do nothing`,
      [MANAGER, TEAMMATE, SECRET_FOR_TEAMMATE]
    );
    await sql("delete from public.review_context_chunks");
  });

  beforeEach(() => {
    draftRequests = [];
    embedCalls = 0;
  });

  after(async () => {
    globalThis.fetch = realFetch;
    setAuthUserIdResolverForTests(null);
    await sql("delete from public.feedback_submissions where id = '9d9d9d9d-9d9d-4d9d-8d9d-9d9d9d9d9d9d'");
    await getDbPool()?.end();
  });

  for (const rls of [false, true]) {
    const as = (profileId: string, role: Role) => {
      process.env.DB_ENFORCE_RLS = rls ? "true" : "false";
      setAuthUserIdResolverForTests(async () => profileId);
      return sessionFor(profileId, role);
    };

    test(`the employee's manager gets a cited draft built only from that employee (RLS ${rls})`, async () => {
      const draft = await generateReviewDraft(as(MANAGER, "manager"), { cycleId: CYCLE, profileId: EMPLOYEE });

      assert.equal(draft.retrieval, "embeddings");
      assert.equal(draftRequests.length, 1);
      const sent = draftRequests[0].contents[0].parts[0].text;
      assert.match(sent, /Employee: Aanya Patel/);
      assert.ok(!sent.includes(SECRET_FOR_TEAMMATE), "another employee's feedback leaked into the prompt");
      assert.ok(!draft.draft.includes("[S99]"), "invented citation was kept");
      assert.ok(draft.sourcesUsed.length >= 1);
      assert.equal(draft.suggestedRating, "meets_expectations");
    });

    test(`a manager of someone else is refused before anything is sent (RLS ${rls})`, async () => {
      await assert.rejects(
        generateReviewDraft(as(OTHER_MANAGER, "manager"), { cycleId: CYCLE, profileId: EMPLOYEE }),
        // With RLS on they cannot even see the enrollment, so it reads as not found.
        (error: Error & { status?: number }) => error.status === (rls ? 404 : 403)
      );
      assert.equal(draftRequests.length, 0);
      assert.equal(embedCalls, 0);
    });

    test(`the employee cannot draft their own manager review (RLS ${rls})`, async () => {
      await assert.rejects(
        generateReviewDraft(as(EMPLOYEE, "employee"), { cycleId: CYCLE, profileId: EMPLOYEE }),
        (error: Error & { status?: number }) => error.status === 403
      );
      assert.equal(draftRequests.length, 0);
    });

    test(`an admin can draft (RLS ${rls})`, async () => {
      const draft = await generateReviewDraft(as(ADMIN, "admin"), { cycleId: CYCLE, profileId: EMPLOYEE });
      assert.ok(draft.plainDraft.length > 0);
    });
  }

  test("embeddings are reused until a record changes", async () => {
    process.env.DB_ENFORCE_RLS = "false";
    await generateReviewDraft(sessionFor(MANAGER, "manager"), { cycleId: CYCLE, profileId: EMPLOYEE });
    // Only the query is embedded now: every record already has a current embedding.
    assert.equal(embedCalls, 1);
  });

  test("with RLS on, only admins and the manager can rank an employee's records", async () => {
    const db = getDbPool()!;
    const count = async (profileId: string) => {
      const client = await db.connect();
      try {
        await client.query("begin");
        await client.query("select set_config('request.jwt.claims', $1, true)", [
          JSON.stringify({ sub: profileId, role: "authenticated" })
        ]);
        await client.query("set local role authenticated");
        const result = await client.query(
          "select count(*)::int as n from public.review_context_chunks where subject_profile_id = $1",
          [EMPLOYEE]
        );
        await client.query("rollback");
        return result.rows[0].n as number;
      } finally {
        client.release();
      }
    };

    assert.ok((await count(MANAGER)) > 0);
    assert.ok((await count(ADMIN)) > 0);
    assert.equal(await count(OTHER_MANAGER), 0);
    assert.equal(await count(EMPLOYEE), 0);
  });

  test("users cannot write embeddings directly", async () => {
    const client = await getDbPool()!.connect();
    try {
      await client.query("begin");
      await client.query("select set_config('request.jwt.claims', $1, true)", [
        JSON.stringify({ sub: ADMIN, role: "authenticated" })
      ]);
      await client.query("set local role authenticated");
      await assert.rejects(client.query("delete from public.review_context_chunks"), /permission denied/);
    } finally {
      await client.query("rollback");
      client.release();
    }
  });
});
