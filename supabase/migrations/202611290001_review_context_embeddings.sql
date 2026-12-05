-- AI review helper: embeddings of the records a review draft is built from.
--
-- Each row points at one source record (a goal, a goal update, a feedback
-- submission or a review submission) about one employee, and holds its
-- embedding. The text itself is not copied here: when a draft is built, the
-- matching records are re-read from their own tables as the signed-in user,
-- so this table can only rank records, never reveal them.
--
-- Safe to run more than once. Paste into the Supabase SQL editor.

create schema if not exists extensions;
create extension if not exists vector with schema extensions;
grant usage on schema extensions to anon, authenticated, service_role;

-- Resolve the vector type whether pgvector lives in "extensions" (the
-- Supabase default) or was enabled in "public" earlier.
set search_path = public, extensions;

create table if not exists public.review_context_chunks (
  id uuid primary key default gen_random_uuid(),
  subject_profile_id uuid not null references public.profiles(id) on delete cascade,
  source_table text not null check (
    source_table in ('goals', 'goal_updates', 'feedback_submissions', 'review_submissions')
  ),
  source_id uuid not null,
  content_hash text not null,
  embedding_model text not null,
  embedding vector(768) not null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (source_table, source_id)
);

-- An earlier draft of this migration used 1024 dimensions. Embeddings can be
-- rebuilt at any time (npm run rag:index), so clear and resize if needed.
do $$
begin
  if exists (
    select 1
    from pg_attribute
    where attrelid = 'public.review_context_chunks'::regclass
      and attname = 'embedding'
      and atttypmod <> 768
  ) then
    delete from public.review_context_chunks;
    alter table public.review_context_chunks alter column embedding type vector(768);
  end if;
end $$;

-- Searches always filter to one employee first and then rank that person's
-- few hundred rows exactly, so a btree on the employee is the index that
-- matters. An approximate (HNSW) index would filter after ranking and could
-- return fewer matches than asked for.
create index if not exists review_context_chunks_subject_idx
  on public.review_context_chunks (subject_profile_id);

drop trigger if exists set_review_context_chunks_updated_at on public.review_context_chunks;
create trigger set_review_context_chunks_updated_at
  before update on public.review_context_chunks
  for each row execute function public.set_updated_at();

alter table public.review_context_chunks enable row level security;

-- Only people who may review someone can rank that person's records: admins
-- and the employee's current manager. There are no write policies, so only
-- the server's own connection (indexing) can add or change rows.
drop policy if exists "review_context_chunks_select_access" on public.review_context_chunks;
create policy "review_context_chunks_select_access"
on public.review_context_chunks
for select
to authenticated
using (
  public.has_role('admin')
  or public.is_manager_of(subject_profile_id)
);

grant select on public.review_context_chunks to authenticated;
revoke insert, update, delete on public.review_context_chunks from anon, authenticated;

reset search_path;
