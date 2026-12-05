import assert from "node:assert/strict";
import { test } from "node:test";

import {
  contentHash,
  feedbackDocument,
  goalDocument,
  goalUpdateDocument,
  MAX_DOCUMENT_CHARS,
  mostRecent,
  partitionDocuments,
  reviewSubmissionDocument
} from "../lib/rag/documents.ts";
import { buildDraftPrompt, parseDraftResponse, stripCitations } from "../lib/rag/prompt.ts";

const EMPLOYEE = "dddddddd-dddd-4ddd-8ddd-ddddddddddd1";
const MANAGER = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb1";
const CYCLE = "12121212-1212-4212-8212-121212121212";
const OLD_CYCLE = "13131313-1313-4313-8313-131313131313";

const goal = goalDocument({
  id: "g1",
  owner_profile_id: EMPLOYEE,
  title: "Ship the onboarding flow",
  summary: "Rebuild signup and first-run screens.",
  status: "active",
  completion_pct: "60.00",
  weightage: 40,
  due_date: "2026-12-15",
  cycle_id: CYCLE,
  updated_at: "2026-11-01T10:00:00Z"
});

const update = goalUpdateDocument({
  id: "u1",
  owner_profile_id: EMPLOYEE,
  goal_title: "Ship the onboarding flow",
  posted_by: MANAGER,
  kind: "blocker",
  body: "Waiting on   design review.",
  created_at: "2026-10-20T09:00:00Z"
});

const feedback = feedbackDocument({
  id: "f1",
  target_profile_id: EMPLOYEE,
  submitted_by: MANAGER,
  workflow_type: "cycle_review",
  request_label: "Mid-cycle check-in",
  score: 4,
  comments: "Strong ownership.",
  answers: { biggest_win: "Cut signup time in half", blank: "" },
  related_cycle_id: CYCLE,
  created_at: "2026-09-01T00:00:00Z"
});

const selfReview = reviewSubmissionDocument({
  id: "r1",
  profile_id: EMPLOYEE,
  cycle_id: CYCLE,
  cycle_label: "H2 2026",
  submission_type: "self_review",
  rating: "meets_expectations",
  comments: "I shipped most of onboarding.",
  submitted_at: "2026-11-20T00:00:00Z",
  updated_at: "2026-11-20T00:00:00Z"
});

const currentManagerReview = reviewSubmissionDocument({
  ...{ id: "r2", profile_id: EMPLOYEE, cycle_id: CYCLE, cycle_label: "H2 2026" },
  submission_type: "manager_review",
  rating: "above_expectations",
  comments: "Half-written draft",
  submitted_at: null,
  updated_at: "2026-11-21T00:00:00Z"
});

const pastManagerReview = reviewSubmissionDocument({
  id: "r3",
  profile_id: EMPLOYEE,
  cycle_id: OLD_CYCLE,
  cycle_label: "H1 2026",
  submission_type: "manager_review",
  rating: "meets_expectations",
  comments: "Good first half.",
  submitted_at: "2026-06-30T00:00:00Z",
  updated_at: "2026-06-30T00:00:00Z"
});

test("documents read as plain sentences without exposing who posted", () => {
  assert.match(goal.text, /^Goal "Ship the onboarding flow": active, 60% complete, weight 40%, due 2026-12-15\./);
  assert.equal(
    update.text,
    'blocker update on goal "Ship the onboarding flow" posted by a manager or admin on 2026-10-20: Waiting on design review.'
  );
  assert.match(feedback.text, /from a reviewer .* score 4\/5\. Strong ownership\. Answers: biggest win: Cut signup time in half$/);
  assert.ok(!feedback.text.includes(MANAGER));
});

test("long records are clipped", () => {
  const long = goalUpdateDocument({ ...{ id: "u2", owner_profile_id: EMPLOYEE, goal_title: "x", posted_by: EMPLOYEE, kind: "progress", created_at: "2026-01-01" }, body: "a ".repeat(5000) });
  assert.equal(long.text.length, MAX_DOCUMENT_CHARS);
  assert.ok(long.text.endsWith("…"));
});

test("content hash changes with the text and the model", () => {
  assert.equal(contentHash("gemini-embedding-001", "a"), contentHash("gemini-embedding-001", "a"));
  assert.notEqual(contentHash("gemini-embedding-001", "a"), contentHash("gemini-embedding-001", "b"));
  assert.notEqual(contentHash("gemini-embedding-001", "a"), contentHash("gemini-embedding-002", "a"));
});

test("this cycle's goals and self review are pinned; its manager review is left out", () => {
  const { pinned, pool } = partitionDocuments(
    [goal, update, feedback, selfReview, currentManagerReview, pastManagerReview],
    CYCLE
  );
  assert.deepEqual(pinned.map((doc) => doc.sourceId), ["g1", "r1"]);
  assert.deepEqual(pool.map((doc) => doc.sourceId), ["u1", "f1", "r3"]);
});

test("recency fallback keeps the newest records", () => {
  assert.deepEqual(mostRecent([feedback, pastManagerReview, update], 2).map((doc) => doc.sourceId), ["u1", "f1"]);
});

test("prompt numbers each record once and keeps text out of the source list", () => {
  const prompt = buildDraftPrompt({
    employeeName: "Aanya Patel",
    employeeTitle: "Frontend Engineer",
    cycleLabel: "H2 2026",
    goalWindowLabel: "Jul to Dec",
    pinned: [goal, selfReview],
    retrieved: [update, goal]
  });

  assert.equal(prompt.sources.length, 3);
  assert.deepEqual(prompt.sources.map((source) => source.ref), ["S1", "S2", "S3"]);
  assert.ok(prompt.user.includes("[S3] Goal update: blocker update"));
  assert.ok(prompt.user.includes("<records>"));
  assert.ok(!("text" in prompt.sources[0]));
});

test("an employee with no records still gets a prompt", () => {
  const prompt = buildDraftPrompt({
    employeeName: "A",
    employeeTitle: "B",
    cycleLabel: "C",
    goalWindowLabel: "D",
    pinned: [],
    retrieved: []
  });
  assert.ok(prompt.user.includes("No records were found"));
});

test("parsing keeps real citations and drops invented ones", () => {
  const { sources } = buildDraftPrompt({
    employeeName: "Aanya Patel",
    employeeTitle: "Frontend Engineer",
    cycleLabel: "H2 2026",
    goalWindowLabel: "Jul to Dec",
    pinned: [goal],
    retrieved: [update]
  });
  const draft = parseDraftResponse(
    JSON.stringify({
      draft: "Aanya moved onboarding forward [S1]. A design blocker slowed her [S2] [S9].",
      suggested_rating: "meets_expectations",
      cited_refs: ["S2", "S1", "S7"]
    }),
    sources
  );

  assert.equal(draft.draft, "Aanya moved onboarding forward [S1]. A design blocker slowed her [S2].");
  assert.equal(draft.plainDraft, "Aanya moved onboarding forward. A design blocker slowed her.");
  assert.deepEqual(draft.sourcesUsed.map((source) => source.ref), ["S1", "S2"]);
  assert.equal(draft.suggestedRating, "meets_expectations");
});

test("parsing rejects empty or broken answers and defaults an unknown rating", () => {
  assert.throws(() => parseDraftResponse("not json", []), /could not be read/);
  assert.throws(() => parseDraftResponse('{"draft":"  "}', []), /empty/);
  assert.equal(parseDraftResponse('{"draft":"Fine.","suggested_rating":"outstanding"}', []).suggestedRating, "meets_expectations");
});

test("stripping citations tidies the spacing", () => {
  assert.equal(stripCitations("Did well [S1][S2], and more [S3] ."), "Did well, and more.");
});
