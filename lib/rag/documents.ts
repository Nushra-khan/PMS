/**
 * Turns PMS records into short, self-contained text "documents" that the
 * review helper can embed, rank and quote. Pure functions only (no database,
 * no network) so they can be unit tested directly.
 */
import { createHash } from "node:crypto";

export type SourceTable =
  | "goals"
  | "goal_updates"
  | "feedback_submissions"
  | "review_submissions";

export type SourceDocument = {
  sourceTable: SourceTable;
  sourceId: string;
  subjectProfileId: string;
  /** ISO timestamp used for recency ordering. */
  occurredAt: string;
  /** Short label shown to the manager, e.g. "Goal update". */
  label: string;
  text: string;
  /** Set for records tied to a review cycle. */
  cycleId?: string | null;
  /** Set for review submissions. */
  submissionType?: "self_review" | "manager_review";
};

/** Each document is capped so one long comment cannot crowd out the rest. */
export const MAX_DOCUMENT_CHARS = 1500;

function clean(value: unknown) {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .trim();
}

function clip(text: string, max = MAX_DOCUMENT_CHARS) {
  return text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`;
}

function day(value: string | Date | null | undefined) {
  if (!value) {
    return "undated";
  }

  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? clean(value) : date.toISOString().slice(0, 10);
}

function iso(value: string | Date | null | undefined) {
  if (!value) {
    return new Date(0).toISOString();
  }

  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? new Date(0).toISOString() : date.toISOString();
}

function humanize(value: unknown) {
  return clean(value).replace(/_/g, " ");
}

export type GoalRow = {
  id: string;
  owner_profile_id: string;
  title: string;
  summary: string;
  status: string;
  completion_pct: number | string;
  weightage: number | string;
  due_date: string | Date;
  cycle_id: string | null;
  updated_at: string | Date;
};

export function goalDocument(row: GoalRow): SourceDocument {
  return {
    sourceTable: "goals",
    sourceId: row.id,
    subjectProfileId: row.owner_profile_id,
    occurredAt: iso(row.updated_at),
    label: "Goal",
    cycleId: row.cycle_id,
    text: clip(
      `Goal "${clean(row.title)}": ${humanize(row.status)}, ${Number(row.completion_pct)}% complete, ` +
        `weight ${Number(row.weightage)}%, due ${day(row.due_date)}. ${clean(row.summary)}`
    )
  };
}

export type GoalUpdateRow = {
  id: string;
  owner_profile_id: string;
  goal_title: string;
  posted_by: string;
  kind: string;
  body: string;
  created_at: string | Date;
};

export function goalUpdateDocument(row: GoalUpdateRow): SourceDocument {
  const author = row.posted_by === row.owner_profile_id ? "the employee" : "a manager or admin";

  return {
    sourceTable: "goal_updates",
    sourceId: row.id,
    subjectProfileId: row.owner_profile_id,
    occurredAt: iso(row.created_at),
    label: "Goal update",
    text: clip(
      `${humanize(row.kind)} update on goal "${clean(row.goal_title)}" posted by ${author} on ` +
        `${day(row.created_at)}: ${clean(row.body)}`
    )
  };
}

export type FeedbackRow = {
  id: string;
  target_profile_id: string;
  submitted_by: string;
  workflow_type: string;
  request_label: string;
  score: number;
  comments: string;
  answers: Record<string, unknown> | null;
  related_cycle_id: string | null;
  created_at: string | Date;
};

function flattenAnswers(answers: Record<string, unknown> | null) {
  if (!answers || typeof answers !== "object") {
    return "";
  }

  return Object.entries(answers)
    .map(([question, answer]) => {
      const text = typeof answer === "string" ? answer : JSON.stringify(answer);
      return text && text !== '""' ? `${humanize(question)}: ${clean(text)}` : "";
    })
    .filter(Boolean)
    .join("; ");
}

export function feedbackDocument(row: FeedbackRow): SourceDocument {
  const from = row.submitted_by === row.target_profile_id ? "the employee" : "a reviewer";
  const answers = flattenAnswers(row.answers);

  return {
    sourceTable: "feedback_submissions",
    sourceId: row.id,
    subjectProfileId: row.target_profile_id,
    occurredAt: iso(row.created_at),
    label: "Feedback",
    cycleId: row.related_cycle_id,
    text: clip(
      `${clean(row.request_label)} (${humanize(row.workflow_type)}) from ${from} on ${day(row.created_at)}, ` +
        `score ${row.score}/5. ${clean(row.comments)}${answers ? ` Answers: ${answers}` : ""}`
    )
  };
}

export type ReviewSubmissionRow = {
  id: string;
  profile_id: string;
  cycle_id: string;
  cycle_label: string;
  submission_type: "self_review" | "manager_review";
  rating: string | null;
  comments: string;
  submitted_at: string | Date | null;
  updated_at: string | Date;
};

export function reviewSubmissionDocument(row: ReviewSubmissionRow): SourceDocument {
  const kind = row.submission_type === "self_review" ? "Self review" : "Manager review";

  return {
    sourceTable: "review_submissions",
    sourceId: row.id,
    subjectProfileId: row.profile_id,
    occurredAt: iso(row.submitted_at ?? row.updated_at),
    label: kind,
    cycleId: row.cycle_id,
    submissionType: row.submission_type,
    text: clip(
      `${kind} for ${clean(row.cycle_label)}, submitted ${day(row.submitted_at)}, rating ` +
        `${row.rating ? humanize(row.rating) : "none"}: ${clean(row.comments)}`
    )
  };
}

/** Identifies the embedded text, so a changed record is re-embedded. */
export function contentHash(model: string, text: string) {
  return createHash("sha256").update(model).update("\n").update(text).digest("hex");
}

export function documentKey(doc: Pick<SourceDocument, "sourceTable" | "sourceId">) {
  return `${doc.sourceTable}:${doc.sourceId}`;
}

/**
 * Splits an employee's records into the ones every draft includes (this
 * cycle's goals and self review) and the pool that retrieval ranks. The
 * current cycle's manager review is left out entirely: it is what is being
 * written.
 */
export function partitionDocuments(docs: SourceDocument[], cycleId: string) {
  const pinned: SourceDocument[] = [];
  const pool: SourceDocument[] = [];

  for (const doc of docs) {
    const thisCycle = doc.cycleId === cycleId;

    if (doc.sourceTable === "review_submissions" && thisCycle && doc.submissionType === "manager_review") {
      continue;
    }

    if ((doc.sourceTable === "goals" || doc.sourceTable === "review_submissions") && thisCycle) {
      pinned.push(doc);
    } else {
      pool.push(doc);
    }
  }

  return { pinned, pool };
}

/** Fallback ranking when embeddings are not configured: newest first. */
export function mostRecent(docs: SourceDocument[], limit: number) {
  return [...docs].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt)).slice(0, limit);
}

/** Text used to search an employee's records for a review. */
export function reviewQueryText(input: {
  employeeName: string;
  employeeTitle: string;
  cycleLabel: string;
  goalWindowLabel: string;
  goalTitles: string[];
}) {
  const goals = input.goalTitles.length ? ` Goals: ${input.goalTitles.join("; ")}.` : "";
  return clip(
    `Performance review of ${input.employeeName}, ${input.employeeTitle}, for ${input.cycleLabel} ` +
      `(${input.goalWindowLabel}): delivery against goals, progress, blockers, strengths, ` +
      `growth areas and feedback.${goals}`
  );
}
