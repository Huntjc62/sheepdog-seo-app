-- Card payments through Stripe. Only the server functions write here:
-- the Stripe webhook decides what someone has paid for, never the browser.

create table if not exists public.subscriptions (
  user_id            uuid primary key references public.profiles(id) on delete cascade,
  live               boolean not null,                 -- false = Stripe test mode
  customer_id        text not null unique,
  subscription_id    text unique,
  plan               text check (plan in ('starter','growth','enterprise')),
  extra              integer not null default 0 check (extra between 0 and 50),
  billing            text check (billing in ('monthly','yearly')),
  status             text not null default 'none',      -- Stripe's own word: active, trialing, past_due, unpaid, canceled...
  current_period_end timestamptz,
  ends_at            timestamptz,                       -- set when they've cancelled and it's running out
  terms_version      text,
  updated_at         timestamptz not null default now()
);
-- What "Set up Stripe" made: one row for test mode, one for live
create table if not exists public.billing_config (
  mode           text primary key check (mode in ('test','live')),
  webhook_id     text not null,
  webhook_secret text not null,
  portal_id      text not null,
  updated_at     timestamptz not null default now()
);

alter table public.subscriptions  enable row level security;
alter table public.billing_config enable row level security;
revoke all on public.subscriptions, public.billing_config from anon, authenticated;
grant select on public.subscriptions to authenticated;
grant all on public.subscriptions, public.billing_config to service_role;
drop policy if exists subscriptions_read on public.subscriptions;
create policy subscriptions_read on public.subscriptions for select to authenticated
  using ((public.me()).id is not null and (user_id = auth.uid() or public.is_admin()));

-- Change some fields of a person's plan and leave the rest (such as their main website) alone
create or replace function public.plan_patch(p_user uuid, p_patch jsonb) returns void
language sql security definer set search_path = public as $$
  insert into docs(col, id, owner, okey, data)
  values ('priv', 's_plan', p_user, p_user, '{"id":"s_plan","plan":"starter","extra":0}'::jsonb || p_patch)
  on conflict (col, id, okey) do update set data = docs.data || p_patch
$$;
revoke all on function public.plan_patch(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.plan_patch(uuid, jsonb) to service_role;
