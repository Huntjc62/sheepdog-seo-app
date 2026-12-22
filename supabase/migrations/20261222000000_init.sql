-- Sheepdog SEO: users, roles, permissions and app data
-- Run once on a new Supabase project (SQL editor, or `supabase db push`).

-- ---------- people ----------
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text not null default '',
  full_name   text not null default '',
  role        text not null default 'viewer' check (role in ('admin','manager','editor','viewer')),
  perms       jsonb not null default '{}'::jsonb,      -- overrides of the role's default permissions
  all_sites   boolean not null default false,          -- manager/editor/viewer: see every website
  status      text not null default 'active' check (status in ('active','suspended')),
  created_at  timestamptz not null default now(),
  invited_by  uuid references auth.users(id) on delete set null
);

-- Which websites each person can open (admins see all)
create table if not exists public.site_access (
  user_id  uuid not null references public.profiles(id) on delete cascade,
  site     text not null,
  primary key (user_id, site)
);

-- App data. The app stores JSON documents in three collections:
--   trk  : the shared demo account (read by everyone signed in, written by admins)
--   ws   : websites and everything belonging to them (site = the website's p_ id)
--   priv : each person's own settings: plan, usage, preferences (owner = that person)
create table if not exists public.docs (
  col         text not null check (col in ('trk','ws','priv')),
  id          text not null,
  site        text,
  owner       uuid references auth.users(id) on delete cascade,
  okey        uuid not null default '00000000-0000-0000-0000-000000000000', -- = owner for priv, so each person has their own s_plan etc.
  data        jsonb not null,
  updated_at  timestamptz not null default now(),
  primary key (col, id, okey)
);
create index if not exists docs_site_idx  on public.docs (site)  where col = 'ws';
create index if not exists docs_owner_idx on public.docs (owner) where col = 'priv';

-- ---------- helpers ----------
create or replace function public.me() returns public.profiles
language sql stable security definer set search_path = public as $$
  select * from public.profiles where id = auth.uid() and status = 'active'
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role = 'admin' from public.me()), false)
$$;

-- Role defaults, overridden per person by profiles.perms
create or replace function public.role_default(r text, p text) returns boolean
language sql immutable as $$
  select case r
    when 'admin'   then true
    when 'manager' then p in ('spend_credits','edit_settings','edit_keywords','download_reports','add_websites','see_plan')
    when 'editor'  then p in ('edit_keywords','download_reports')
    when 'viewer'  then p in ('download_reports')
    else false end
$$;

create or replace function public.has_perm(p text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((
    select case when m.role = 'admin' then true
                else coalesce((m.perms ->> p)::boolean, public.role_default(m.role, p)) end
    from public.me() m where m.id is not null), false)
$$;

create or replace function public.can_see_site(s text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.me() m where m.id is not null and (m.role = 'admin' or m.all_sites))
      or exists (select 1 from public.site_access a join public.me() m on m.id = a.user_id where a.site = s)
$$;

-- Work out which website a document belongs to, from its id or its pid field
create or replace function public.doc_site(doc_id text, d jsonb) returns text
language sql immutable as $$
  select case
    when doc_id like 'p\_%' then doc_id
    when d ? 'pid' and (d ->> 'pid') like 'p\_%' then d ->> 'pid'
    when doc_id ~ '^(a|q|r|c)_[A-Za-z0-9]+' then 'p_' || split_part(substr(doc_id, 3), '_', 1)
    else null end
$$;

create or replace function public.docs_before_write() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  if new.col = 'ws' then
    new.site := public.doc_site(new.id, new.data);
    if new.site is null then raise exception 'Cannot tell which website % belongs to', new.id; end if;
    if tg_op = 'INSERT' then new.owner := coalesce(auth.uid(), new.owner); else new.owner := old.owner; end if;
  elsif new.col = 'priv' then
    new.site := null;
    if new.owner is null then new.owner := auth.uid(); end if;
  else
    new.site := null; new.owner := null;
  end if;
  new.okey := case when new.col = 'priv' then new.owner else '00000000-0000-0000-0000-000000000000'::uuid end;
  return new;
end $$;
drop trigger if exists docs_before_write on public.docs;
create trigger docs_before_write before insert or update on public.docs
  for each row execute function public.docs_before_write();

-- Whoever adds a website can open it
create or replace function public.docs_after_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.col = 'ws' and new.id like 'p\_%' and auth.uid() is not null then
    insert into public.site_access(user_id, site) values (auth.uid(), new.id) on conflict do nothing;
  end if;
  return new;
end $$;
drop trigger if exists docs_after_insert on public.docs;
create trigger docs_after_insert after insert on public.docs
  for each row execute function public.docs_after_insert();

-- Removing a website removes everyone's access to it
create or replace function public.docs_after_delete() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.col = 'ws' and old.id like 'p\_%' then
    delete from public.site_access where site = old.id;
  end if;
  return old;
end $$;
drop trigger if exists docs_after_delete on public.docs;
create trigger docs_after_delete after delete on public.docs
  for each row execute function public.docs_after_delete();

-- New sign-ups get a profile. The very first person becomes the admin;
-- everyone after that starts as a viewer until an admin changes them.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare first boolean;
begin
  perform pg_advisory_xact_lock(4242);
  select not exists (select 1 from public.profiles) into first;
  insert into public.profiles (id, email, full_name, role)
  values (new.id, coalesce(new.email, ''), coalesce(new.raw_user_meta_data ->> 'full_name', ''),
          case when first then 'admin' else 'viewer' end)
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Never leave the workspace without an active admin
create or replace function public.keep_an_admin() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (tg_op = 'DELETE' and old.role = 'admin' and old.status = 'active')
     or (tg_op = 'UPDATE' and old.role = 'admin' and old.status = 'active' and (new.role <> 'admin' or new.status <> 'active')) then
    if not exists (select 1 from public.profiles where role = 'admin' and status = 'active' and id <> old.id) then
      raise exception 'There must be at least one active admin';
    end if;
  end if;
  return coalesce(new, old);
end $$;
drop trigger if exists keep_an_admin on public.profiles;
create trigger keep_an_admin before update or delete on public.profiles
  for each row execute function public.keep_an_admin();

-- ---------- row level security ----------
alter table public.profiles    enable row level security;
alter table public.site_access enable row level security;
alter table public.docs        enable row level security;

drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());
drop policy if exists profiles_admin_write on public.profiles;
create policy profiles_admin_write on public.profiles for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists profiles_admin_delete on public.profiles;
create policy profiles_admin_delete on public.profiles for delete to authenticated
  using (public.is_admin() and id <> auth.uid());

drop policy if exists access_read on public.site_access;
create policy access_read on public.site_access for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
drop policy if exists access_admin_write on public.site_access;
create policy access_admin_write on public.site_access for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists docs_read on public.docs;
create policy docs_read on public.docs for select to authenticated using (
  (public.me()).id is not null and (
       col = 'trk'
    or (col = 'priv' and (owner = auth.uid() or public.is_admin()))
    or (col = 'ws'   and public.can_see_site(site))));

-- The person who added a website can always work on it
create or replace function public.owns_site(s text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.docs d where d.col = 'ws' and d.id = s and d.owner = auth.uid())
$$;

-- Writing: demo = admins; own settings = yourself (plan only by admins);
-- websites = anyone allowed to edit keywords on a website they can open,
-- and a brand-new website needs the add_websites permission.
create or replace function public.can_write_doc(c text, doc_id text, s text, o uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select case
    when (public.me()).id is null then false
    when c = 'trk'  then public.is_admin()
    when c = 'priv' then public.is_admin() or (o = auth.uid() and doc_id <> 's_plan')
    when c = 'ws'   then public.is_admin()
      or (doc_id like 'p\_%' and not exists (select 1 from public.docs d where d.col = 'ws' and d.id = doc_id) and public.has_perm('add_websites'))
      or (public.can_see_site(s) and (public.has_perm('edit_keywords') or public.owns_site(s)))
    else false end
$$;

drop policy if exists docs_insert on public.docs;
create policy docs_insert on public.docs for insert to authenticated
  with check (public.can_write_doc(col, id, site, owner));
drop policy if exists docs_update on public.docs;
create policy docs_update on public.docs for update to authenticated
  using (public.can_write_doc(col, id, site, owner)) with check (public.can_write_doc(col, id, site, owner));
drop policy if exists docs_delete on public.docs;
create policy docs_delete on public.docs for delete to authenticated using (
  public.can_write_doc(col, id, site, owner)
  and (col <> 'ws' or id not like 'p\_%' or public.is_admin() or public.has_perm('edit_settings') or public.owns_site(id)));

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.docs, public.site_access to authenticated;
grant select, update, delete on public.profiles to authenticated;

-- Signed-out visitors get nothing; the server functions (service role) get everything.
revoke all on public.docs, public.site_access, public.profiles from anon;
grant all on public.docs, public.site_access, public.profiles to service_role;
