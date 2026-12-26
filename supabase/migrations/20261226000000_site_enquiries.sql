-- Demo requests from the public website (web/contact.html).
-- Anyone may send one; only admins can read, update or delete them.
create table if not exists public.site_enquiries (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  name text not null check (char_length(name) between 1 and 120),
  email text not null check (char_length(email) between 3 and 200 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  business text not null check (char_length(business) between 1 and 160),
  website text check (website is null or char_length(website) <= 200),
  plan text check (plan is null or plan in ('', 'starter', 'growth', 'enterprise')),
  message text check (message is null or char_length(message) <= 2000),
  page text check (page is null or char_length(page) <= 100),
  status text not null default 'new' check (status in ('new', 'contacted', 'won', 'closed'))
);
alter table public.site_enquiries enable row level security;

drop policy if exists "anyone can send an enquiry" on public.site_enquiries;
create policy "anyone can send an enquiry" on public.site_enquiries
  for insert to anon, authenticated with check (status = 'new');
drop policy if exists "admins read enquiries" on public.site_enquiries;
create policy "admins read enquiries" on public.site_enquiries
  for select to authenticated using (public.is_admin());
drop policy if exists "admins update enquiries" on public.site_enquiries;
create policy "admins update enquiries" on public.site_enquiries
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "admins delete enquiries" on public.site_enquiries;
create policy "admins delete enquiries" on public.site_enquiries
  for delete to authenticated using (public.is_admin());

revoke all on public.site_enquiries from anon, authenticated;
grant insert (name, email, business, website, plan, message, page) on public.site_enquiries to anon, authenticated;
grant select, update (status), delete on public.site_enquiries to authenticated;
