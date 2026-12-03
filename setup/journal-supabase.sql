-- Create the owner in Authentication > Users first.
-- Replace OWNER_USER_UUID below with that account's UUID.
begin;
create table if not exists public.journal_posts (
  id uuid primary key,
  title text not null check (char_length(btrim(title)) between 1 and 100),
  body text not null check (char_length(btrim(body)) between 1 and 30000),
  published_at timestamptz not null default now()
);
alter table public.journal_posts enable row level security;
revoke all on table public.journal_posts from public, anon, authenticated;
grant select on table public.journal_posts to anon, authenticated;
grant insert (id, title, body) on table public.journal_posts to authenticated;

drop policy if exists journal_public_read on public.journal_posts;
create policy journal_public_read on public.journal_posts for select to anon, authenticated using (true);
drop policy if exists journal_owner_publish on public.journal_posts;
create policy journal_owner_publish on public.journal_posts for insert to authenticated
with check ((select auth.uid()) = 'OWNER_USER_UUID'::uuid);
commit;
