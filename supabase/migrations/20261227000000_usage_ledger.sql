-- Usage ledger: what each person has used of their plan this month.
-- Only the OpenSEO gateway (service role) writes here, so allowances can't be changed from a browser.
-- kind: data = tracking & data, res = research topics, cb = content briefs, serp = SERP checks,
--       cmp = competitor checks, met = keyword metric lookups (free to the customer, fair-use limit)

create table if not exists public.usage_months (
  user_id uuid not null references public.profiles(id) on delete cascade,
  month   text not null check (month ~ '^\d{4}-\d{2}$'),
  kind    text not null check (kind in ('data','res','cb','serp','cmp','met')),
  used    integer not null default 0 check (used >= 0),
  primary key (user_id, month, kind)
);
-- Trackers on a schedule: their monthly amount counts against "data" every month
create table if not exists public.usage_trackers (
  tracker_id uuid primary key,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  project_id text not null,
  sched      text not null check (sched in ('daily','weekly','monthly')),
  est        integer not null check (est >= 0),
  monthly    integer not null check (monthly >= 0),
  updated_at timestamptz not null default now()
);
create index if not exists usage_trackers_user_idx on public.usage_trackers (user_id);
-- One content brief is one search and up to 6 page reads, all within 30 minutes
create table if not exists public.usage_briefs (
  user_id    uuid not null references public.profiles(id) on delete cascade,
  key        text not null,
  serp_left  integer not null,
  pages_left integer not null,
  expires_at timestamptz not null,
  primary key (user_id, key)
);
-- Searches read in the last 12 hours can be read again free
create table if not exists public.usage_serps (
  project_id text not null,
  kw         text not null,
  depth      integer not null,
  at         timestamptz not null default now(),
  primary key (project_id, kw)
);

alter table public.usage_months   enable row level security;
alter table public.usage_trackers enable row level security;
alter table public.usage_briefs   enable row level security;
alter table public.usage_serps    enable row level security;
revoke all on public.usage_months, public.usage_trackers, public.usage_briefs, public.usage_serps from anon, authenticated;
grant all on public.usage_months, public.usage_trackers, public.usage_briefs, public.usage_serps to service_role;

create or replace function public.usage_month() returns text
language sql stable set search_path = public as $$ select to_char(now() at time zone 'utc', 'YYYY-MM') $$;

-- Take n of a monthly allowance, or return false and take nothing. The row lock makes
-- simultaneous requests queue, so they can't all spend the same last piece of allowance.
create or replace function public.usage_reserve(p_user uuid, p_kind text, p_n integer, p_cap integer, p_enforce boolean) returns boolean
language plpgsql security definer set search_path = public as $$
declare u integer; s integer := 0; m text := public.usage_month();
begin
  if p_n < 0 then raise exception 'bad amount'; end if;
  insert into usage_months(user_id, month, kind) values (p_user, m, p_kind) on conflict do nothing;
  select used into u from usage_months where user_id = p_user and month = m and kind = p_kind for update;
  if p_kind = 'data' then select coalesce(sum(monthly), 0) into s from usage_trackers where user_id = p_user; end if;
  if p_enforce and u + s + p_n > p_cap then return false; end if;
  update usage_months set used = used + p_n where user_id = p_user and month = m and kind = p_kind;
  return true;
end $$;

create or replace function public.usage_refund(p_user uuid, p_kind text, p_n integer) returns void
language sql security definer set search_path = public as $$
  update usage_months set used = greatest(0, used - greatest(0, p_n))
  where user_id = p_user and month = public.usage_month() and kind = p_kind
$$;

-- Use one search or page read of a content brief, starting (and counting) a new brief when needed
create or replace function public.usage_brief(p_user uuid, p_key text, p_what text, p_cap integer, p_enforce boolean) returns boolean
language plpgsql security definer set search_path = public as $$
declare b usage_briefs;
begin
  insert into usage_briefs values (p_user, p_key, 0, 0, now()) on conflict do nothing;
  select * into b from usage_briefs where user_id = p_user and key = p_key for update;
  if b.expires_at <= now() or (case p_what when 'serp' then b.serp_left else b.pages_left end) < 1 then
    if not public.usage_reserve(p_user, 'cb', 1, p_cap, p_enforce) then
      delete from usage_briefs where user_id = p_user and key = p_key;
      return false;
    end if;
    b.serp_left := 1; b.pages_left := 6; b.expires_at := now() + interval '30 minutes';
  end if;
  update usage_briefs set serp_left  = b.serp_left  - (case p_what when 'serp' then 1 else 0 end),
                          pages_left = b.pages_left - (case p_what when 'serp' then 0 else 1 end), expires_at = b.expires_at
   where user_id = p_user and key = p_key;
  return true;
end $$;

-- A search or page read that failed doesn't count. If nothing in the brief worked, the brief doesn't either.
create or replace function public.usage_brief_back(p_user uuid, p_key text, p_what text) returns void
language plpgsql security definer set search_path = public as $$
declare b usage_briefs;
begin
  update usage_briefs set serp_left  = least(1, serp_left  + (case p_what when 'serp' then 1 else 0 end)),
                          pages_left = least(6, pages_left + (case p_what when 'serp' then 0 else 1 end))
   where user_id = p_user and key = p_key returning * into b;
  if b.serp_left = 1 and b.pages_left = 6 then
    delete from usage_briefs where user_id = p_user and key = p_key;
    perform public.usage_refund(p_user, 'cb', 1);
  end if;
end $$;

-- Put a tracker on a schedule if its monthly amount fits. A tracker already on someone's plan stays
-- there when an admin changes it (p_enforce false).
create or replace function public.usage_schedule(p_user uuid, p_tracker uuid, p_project text, p_sched text, p_est integer, p_monthly integer, p_cap integer, p_enforce boolean) returns boolean
language plpgsql security definer set search_path = public as $$
declare u integer; s integer; m text := public.usage_month();
begin
  insert into usage_months(user_id, month, kind) values (p_user, m, 'data') on conflict do nothing;
  select used into u from usage_months where user_id = p_user and month = m and kind = 'data' for update;
  select coalesce(sum(monthly), 0) into s from usage_trackers where user_id = p_user and tracker_id <> p_tracker;
  if p_enforce and u + s + p_monthly > p_cap then return false; end if;
  insert into usage_trackers(tracker_id, user_id, project_id, sched, est, monthly)
  values (p_tracker, p_user, p_project, p_sched, p_est, p_monthly)
  on conflict (tracker_id) do update set sched = excluded.sched, est = excluded.est, monthly = excluded.monthly, updated_at = now(),
    user_id = case when p_enforce then excluded.user_id else usage_trackers.user_id end;
  return true;
end $$;

create or replace function public.usage_of(p_user uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('m', public.usage_month(), 'man', 0, 'res', 0, 'cb', 0, 'serp', 0, 'cmp', 0)
    || coalesce((select jsonb_object_agg(case kind when 'data' then 'man' else kind end, used)
                 from usage_months where user_id = p_user and month = public.usage_month()), '{}'::jsonb)
    || jsonb_build_object('trackers', coalesce((select jsonb_agg(jsonb_build_object('id', tracker_id, 'm', monthly))
                 from usage_trackers where user_id = p_user), '[]'::jsonb))
$$;

-- What the signed-in person sees on their own meters
create or replace function public.my_usage() returns jsonb
language sql stable security definer set search_path = public as $$
  select public.usage_of(id) from public.me() where id is not null
$$;

revoke all on function public.usage_reserve(uuid,text,integer,integer,boolean), public.usage_refund(uuid,text,integer),
  public.usage_brief(uuid,text,text,integer,boolean), public.usage_brief_back(uuid,text,text),
  public.usage_schedule(uuid,uuid,text,text,integer,integer,integer,boolean), public.usage_of(uuid), public.my_usage()
  from public, anon, authenticated;
grant execute on function public.usage_reserve(uuid,text,integer,integer,boolean), public.usage_refund(uuid,text,integer),
  public.usage_brief(uuid,text,text,integer,boolean), public.usage_brief_back(uuid,text,text),
  public.usage_schedule(uuid,uuid,text,text,integer,integer,integer,boolean), public.usage_of(uuid) to service_role;
grant execute on function public.my_usage() to authenticated;
