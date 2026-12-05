import assert from "node:assert/strict";
import { test } from "node:test";

import { buildAttentionItems } from "../lib/dashboard/attention.ts";

const today = new Date("2026-06-10T09:00:00Z");
const base = { userId: "me", role: "manager", today, goals: [], pendingApprovals: [], enrollments: [], openFlags: 0 };
const goal = (id, extra) => ({
  id, title: `Goal ${id}`, status: "active", ownerProfileId: "me", ownerName: "Me",
  dueDate: "2026-06-30", completionPct: 10, ...extra
});

test("managers see approvals for other people's goals only", () => {
  const items = buildAttentionItems({
    ...base,
    pendingApprovals: [
      goal("a", { ownerProfileId: "x", ownerName: "Aanya", status: "pending_approval" }),
      goal("b", { status: "pending_approval" })
    ]
  });
  assert.deepEqual(items.map((i) => i.title), ["Approve Aanya's goal"]);
});

test("managers are not asked to approve drafts that were never submitted", () => {
  const items = buildAttentionItems({
    ...base,
    pendingApprovals: [
      goal("a", { ownerProfileId: "x", ownerName: "Aanya", status: "pending_approval" }),
      goal("b", { ownerProfileId: "y", ownerName: "Neha", status: "draft" })
    ]
  });
  assert.deepEqual(items.map((i) => i.title), ["Approve Aanya's goal"]);
});

test("employees never see approvals or flags", () => {
  const items = buildAttentionItems({
    ...base,
    role: "employee",
    pendingApprovals: [goal("a", { ownerProfileId: "x", status: "pending_approval" })],
    openFlags: 3
  });
  assert.equal(items.length, 0);
});

test("goals due within two weeks are listed, overdue ones first", () => {
  const items = buildAttentionItems({
    ...base,
    goals: [goal("soon", { dueDate: "2026-06-13" }), goal("late", { dueDate: "2026-06-08" }), goal("far", { dueDate: "2026-09-01" })]
  });
  assert.deepEqual(items.map((i) => i.detail), ["2 days overdue · 10% done", "Due in 3 days · 10% done"]);
  assert.equal(items[0].urgent, true);
});

test("open reviews show for the employee and their manager", () => {
  const enrollment = { cycleId: "c1", cycleLabel: "H1 2026", profileId: "me", managerProfileId: "boss", employeeName: "Me", reviewStatus: "in_progress" };
  assert.equal(buildAttentionItems({ ...base, enrollments: [enrollment] })[0].title, "Finish your self-review");
  assert.equal(
    buildAttentionItems({ ...base, userId: "boss", enrollments: [{ ...enrollment, employeeName: "Rohan" }] })[0].title,
    "Review Rohan"
  );
  assert.equal(buildAttentionItems({ ...base, enrollments: [{ ...enrollment, reviewStatus: "finalized" }] }).length, 0);
});

test("the list is capped at six items", () => {
  const goals = Array.from({ length: 10 }, (_, i) => goal(String(i), { status: "draft" }));
  assert.equal(buildAttentionItems({ ...base, goals }).length, 6);
});
