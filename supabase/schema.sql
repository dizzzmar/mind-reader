-- Mind Reader: sync schema for your own Supabase project.
-- Paste it whole into Supabase → SQL Editor → New query → Run. Safe to run again.
-- Every row and file belongs to the signed-in user; Row Level Security makes
-- sure nobody else (not even with the public key) can read or change them.

create table if not exists public.cards (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null,
  data jsonb,
  deleted boolean not null default false,
  updated_at timestamptz not null default clock_timestamp(),
  primary key (user_id, id)
);

create table if not exists public.spaces (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null,
  data jsonb,
  deleted boolean not null default false,
  updated_at timestamptz not null default clock_timestamp(),
  primary key (user_id, id)
);

create index if not exists cards_changes on public.cards (user_id, updated_at);
create index if not exists spaces_changes on public.spaces (user_id, updated_at);

-- The server stamps every write, so devices with wrong clocks can't confuse the order.
create or replace function public.mr_touch() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end $$;

drop trigger if exists touch on public.cards;
create trigger touch before insert or update on public.cards for each row execute function public.mr_touch();
drop trigger if exists touch on public.spaces;
create trigger touch before insert or update on public.spaces for each row execute function public.mr_touch();

alter table public.cards enable row level security;
alter table public.spaces enable row level security;

drop policy if exists "own cards" on public.cards;
create policy "own cards" on public.cards for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists "own spaces" on public.spaces;
create policy "own spaces" on public.spaces for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Private bucket for images and PDFs: files/<user id>/<file>
insert into storage.buckets (id, name, public)
values ('files', 'files', false)
on conflict (id) do nothing;

drop policy if exists "own files read" on storage.objects;
create policy "own files read" on storage.objects for select to authenticated
  using (bucket_id = 'files' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "own files insert" on storage.objects;
create policy "own files insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'files' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "own files update" on storage.objects;
create policy "own files update" on storage.objects for update to authenticated
  using (bucket_id = 'files' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'files' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "own files delete" on storage.objects;
create policy "own files delete" on storage.objects for delete to authenticated
  using (bucket_id = 'files' and (storage.foldername(name))[1] = (select auth.uid())::text);
