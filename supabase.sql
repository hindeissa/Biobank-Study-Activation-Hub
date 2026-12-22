create table public.team_members (email text primary key);
create table public.studies (
  id text primary key,
  data jsonb not null,
  version int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by text
);
create function public.is_member() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.team_members where lower(email) = lower(auth.jwt() ->> 'email'))
$$;
create function public.stamp() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); new.updated_by = auth.jwt() ->> 'email'; return new; end $$;
create trigger stamp before insert or update on public.studies for each row execute function public.stamp();

alter table public.team_members enable row level security;  -- no policies: managed only in the dashboard
alter table public.studies enable row level security;
create policy "team read" on public.studies for select to authenticated using (public.is_member());
create policy "team insert" on public.studies for insert to authenticated with check (public.is_member());
create policy "team update" on public.studies for update to authenticated using (public.is_member()) with check (public.is_member());

revoke all on public.studies, public.team_members from anon, authenticated;
grant select, insert, update on public.studies to authenticated;
revoke execute on function public.is_member() from public, anon;
grant execute on function public.is_member() to authenticated;
alter publication supabase_realtime add table public.studies;

-- Replace with your team's emails
insert into public.team_members (email) values ('you@example.com');
