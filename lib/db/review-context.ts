import { PoolClient } from "pg";

import { withSystemRole } from "@/lib/db/user-context";
import {
  feedbackDocument,
  goalDocument,
  goalUpdateDocument,
  reviewSubmissionDocument,
  type FeedbackRow,
  type GoalRow,
  type GoalUpdateRow,
  type ReviewSubmissionRow,
  type SourceDocument,
  type SourceTable
} from "@/lib/rag/documents";

/** Per-table cap on how many of one employee's records are considered. */
const PER_TABLE_LIMIT = 200;

/**
 * Reads every record the review helper may use about one employee, through
 * the caller's connection. In a user transaction with DB_ENFORCE_RLS=true the
 * table policies decide what comes back, so a draft can only ever contain
 * what the signed-in user could already open in the app.
 */
export async function loadReviewSourceDocuments(
  client: PoolClient,
  profileId: string
): Promise<SourceDocument[]> {
  const goals = await client.query<GoalRow>(
    `
      select id, owner_profile_id, title, summary, status, completion_pct, weightage,
             due_date, cycle_id, updated_at
      from public.goals
      where owner_profile_id = $1
        and status <> 'draft'
      order by updated_at desc
      limit ${PER_TABLE_LIMIT}
    `,
    [profileId]
  );

  const updates = await client.query<GoalUpdateRow>(
    `
      select updates.id, goals.owner_profile_id, goals.title as goal_title,
             updates.posted_by, updates.kind, updates.body, updates.created_at
      from public.goal_updates updates
      join public.goals goals on goals.id = updates.goal_id
      where goals.owner_profile_id = $1
      order by updates.created_at desc
      limit ${PER_TABLE_LIMIT}
    `,
    [profileId]
  );

  const feedback = await client.query<FeedbackRow>(
    `
      select id, target_profile_id, submitted_by, workflow_type, request_label, score,
             comments, answers, related_cycle_id, created_at
      from public.feedback_submissions
      where target_profile_id = $1
      order by created_at desc
      limit ${PER_TABLE_LIMIT}
    `,
    [profileId]
  );

  const reviews = await client.query<ReviewSubmissionRow>(
    `
      select submissions.id, submissions.profile_id, submissions.cycle_id,
             cycles.label as cycle_label, submissions.submission_type, submissions.rating,
             submissions.comments, submissions.submitted_at, submissions.updated_at
      from public.review_submissions submissions
      join public.review_cycles cycles on cycles.id = submissions.cycle_id
      where submissions.profile_id = $1
        and submissions.status in ('submitted', 'finalized')
        and length(trim(submissions.comments)) > 0
      order by coalesce(submissions.submitted_at, submissions.updated_at) desc
      limit ${PER_TABLE_LIMIT}
    `,
    [profileId]
  );

  return [
    ...goals.rows.map(goalDocument),
    ...updates.rows.map(goalUpdateDocument),
    ...feedback.rows.map(feedbackDocument),
    ...reviews.rows.map(reviewSubmissionDocument)
  ];
}

let vectorSchema: string | null = null;

/** Finds where pgvector is installed ("extensions" on Supabase). */
async function getVectorSchema(client: PoolClient) {
  if (vectorSchema) {
    return vectorSchema;
  }

  const result = await client.query<{ schema: string }>(`
    select namespace.nspname as schema
    from pg_extension extension
    join pg_namespace namespace on namespace.oid = extension.extnamespace
    where extension.extname = 'vector'
  `);
  const schema = result.rows[0]?.schema;

  if (!schema || !/^[a-z_][a-z0-9_]*$/.test(schema)) {
    throw new Error("pgvector is not installed. Run the review context migration first.");
  }

  vectorSchema = schema;
  return schema;
}

/** Stored content hashes for an employee's records, keyed "table:id". */
export async function getStoredChunkHashes(client: PoolClient, profileId: string) {
  const result = await client.query<{
    source_table: SourceTable;
    source_id: string;
    content_hash: string;
  }>(
    `
      select source_table, source_id, content_hash
      from public.review_context_chunks
      where subject_profile_id = $1
    `,
    [profileId]
  );

  return new Map(
    result.rows.map((row) => [`${row.source_table}:${row.source_id}`, row.content_hash])
  );
}

export type ChunkUpsert = {
  doc: SourceDocument;
  contentHash: string;
  embedding: string;
  model: string;
};

/**
 * Writes embeddings. The table has no user write policies, so this runs with
 * the server's own privileges; callers pass only records they loaded for the
 * signed-in user.
 */
export async function upsertChunks(client: PoolClient, chunks: ChunkUpsert[]) {
  if (chunks.length === 0) {
    return;
  }

  const schema = await getVectorSchema(client);

  await withSystemRole(client, async () => {
    for (const chunk of chunks) {
      await client.query(
        `
          insert into public.review_context_chunks (
            subject_profile_id, source_table, source_id, content_hash, embedding_model, embedding
          )
          values ($1, $2, $3, $4, $5, $6::${schema}.vector)
          on conflict (source_table, source_id) do update
          set subject_profile_id = excluded.subject_profile_id,
              content_hash = excluded.content_hash,
              embedding_model = excluded.embedding_model,
              embedding = excluded.embedding
        `,
        [
          chunk.doc.subjectProfileId,
          chunk.doc.sourceTable,
          chunk.doc.sourceId,
          chunk.contentHash,
          chunk.model,
          chunk.embedding
        ]
      );
    }
  });
}

/**
 * Ranks one employee's records by similarity to the query, as the caller.
 * RLS on review_context_chunks limits this to admins and the employee's
 * manager. Only references come back, never text.
 */
export async function searchChunks(
  client: PoolClient,
  profileId: string,
  queryEmbedding: string,
  limit: number
) {
  const schema = await getVectorSchema(client);
  const result = await client.query<{ source_table: SourceTable; source_id: string; distance: number }>(
    `
      select source_table, source_id,
             embedding operator(${schema}.<=>) $2::${schema}.vector as distance
      from public.review_context_chunks
      where subject_profile_id = $1
      order by distance
      limit $3
    `,
    [profileId, queryEmbedding, limit]
  );

  return result.rows.map((row) => ({
    key: `${row.source_table}:${row.source_id}`,
    distance: Number(row.distance)
  }));
}

/** Removes embeddings whose source record no longer exists (backfill only). */
export async function deleteOrphanChunks(client: PoolClient) {
  const result = await client.query(`
    delete from public.review_context_chunks chunks
    where not exists (
      select 1 from public.goals where chunks.source_table = 'goals' and goals.id = chunks.source_id
      union all
      select 1 from public.goal_updates where chunks.source_table = 'goal_updates' and goal_updates.id = chunks.source_id
      union all
      select 1 from public.feedback_submissions
        where chunks.source_table = 'feedback_submissions' and feedback_submissions.id = chunks.source_id
      union all
      select 1 from public.review_submissions
        where chunks.source_table = 'review_submissions' and review_submissions.id = chunks.source_id
    )
  `);

  return result.rowCount ?? 0;
}
