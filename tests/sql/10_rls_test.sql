\set ON_ERROR_STOP 0
\set QUIET 1
-- people: first sign-up becomes admin
insert into auth.users(id,email,raw_user_meta_data) values
 ('00000000-0000-0000-0000-00000000000a','admin@x.test','{"full_name":"Ann Admin"}'),
 ('00000000-0000-0000-0000-00000000000b','manager@x.test','{}'),
 ('00000000-0000-0000-0000-00000000000c','editor@x.test','{}'),
 ('00000000-0000-0000-0000-00000000000d','viewer@x.test','{}'),
 ('00000000-0000-0000-0000-00000000000e','client@x.test','{}');
update profiles set role='manager' where email='manager@x.test';
update profiles set role='editor' where email='editor@x.test';
update profiles set role='viewer', perms='{"add_websites":true}' where email='client@x.test';
select 'roles', string_agg(email||'='||role, ', ' order by email) from profiles;
-- data (as service role: no auth.uid)
insert into docs(col,id,data) values ('trk','p_heritage','{"id":"p_heritage","name":"Heritage"}');
insert into docs(col,id,data) values ('ws','p_one','{"id":"p_one","name":"Site one"}'),('ws','p_two','{"id":"p_two","name":"Site two"}'),
 ('ws','k_1','{"id":"k_1","pid":"p_one","kw":"a"}'),('ws','k_2','{"id":"k_2","pid":"p_two","kw":"b"}'),('ws','a_one','{"id":"a_one"}'),('ws','q_two_x','{"id":"q_two_x"}');
select 'site derivation', string_agg(id||'>'||site, ', ' order by id) from docs where col='ws';
insert into site_access values ('00000000-0000-0000-0000-00000000000c','p_one'),('00000000-0000-0000-0000-00000000000d','p_two');

create function t(who text, q text) returns text language plpgsql as $$
declare r text; begin
  perform set_config('request.jwt.claim.sub', who, true); set local role authenticated;
  begin execute q into r; exception when others then r := 'DENIED: '||left(sqlerrm,60); end;
  reset role; return coalesce(r,'(none)'); end $$;
grant execute on function t to authenticated;
\pset tuples_only on
\echo --- reads
select 'admin sees ws', t('00000000-0000-0000-0000-00000000000a', $q$select count(*)::text from docs where col='ws'$q$);
select 'editor sees ws (p_one only)', t('00000000-0000-0000-0000-00000000000c', $q$select string_agg(id,',' order by id) from docs where col='ws'$q$);
select 'viewer sees ws (p_two only)', t('00000000-0000-0000-0000-00000000000d', $q$select string_agg(id,',' order by id) from docs where col='ws'$q$);
select 'manager sees ws (none assigned)', t('00000000-0000-0000-0000-00000000000b', $q$select count(*)::text from docs where col='ws'$q$);
select 'viewer sees demo', t('00000000-0000-0000-0000-00000000000d', $q$select count(*)::text from docs where col='trk'$q$);
select 'viewer sees profiles (self only)', t('00000000-0000-0000-0000-00000000000d', $q$select count(*)::text from profiles$q$);
\echo --- writes
select 'editor edits keyword on own site', t('00000000-0000-0000-0000-00000000000c', $q$update docs set data='{"id":"k_1","pid":"p_one","kw":"z"}' where col='ws' and id='k_1' returning 'ok'$q$);
select 'editor edits keyword on other site', t('00000000-0000-0000-0000-00000000000c', $q$update docs set data='{"id":"k_2","pid":"p_two","kw":"z"}' where col='ws' and id='k_2' returning 'ok'$q$);
select 'editor moves keyword to other site', t('00000000-0000-0000-0000-00000000000c', $q$update docs set data='{"id":"k_1","pid":"p_two","kw":"z"}' where col='ws' and id='k_1' returning 'ok'$q$);
select 'viewer writes keyword', t('00000000-0000-0000-0000-00000000000d', $q$update docs set data='{"id":"k_2","pid":"p_two"}' where col='ws' and id='k_2' returning 'ok'$q$);
select 'viewer writes demo', t('00000000-0000-0000-0000-00000000000d', $q$insert into docs(col,id,data) values('trk','k_x','{}') returning 'ok'$q$);
select 'admin writes demo', t('00000000-0000-0000-0000-00000000000a', $q$insert into docs(col,id,data) values('trk','k_x','{}') returning 'ok'$q$);
select 'editor adds website (no permission)', t('00000000-0000-0000-0000-00000000000c', $q$insert into docs(col,id,data) values('ws','p_new','{"id":"p_new"}') returning 'ok'$q$);
select 'client adds website (has add_websites)', t('00000000-0000-0000-0000-00000000000e', $q$insert into docs(col,id,data) values('ws','p_cli','{"id":"p_cli"}') returning 'ok'$q$);
select 'client now has access', t('00000000-0000-0000-0000-00000000000e', $q$select string_agg(site,',') from site_access$q$);
select 'client takes over existing site', t('00000000-0000-0000-0000-00000000000e', $q$insert into docs(col,id,data) values('ws','p_one','{"id":"p_one","name":"mine"}') on conflict (col,id,okey) do update set data=excluded.data returning 'ok'$q$);
select 'client adds keyword to own site', t('00000000-0000-0000-0000-00000000000e', $q$insert into docs(col,id,data) values('ws','k_c','{"id":"k_c","pid":"p_cli"}') returning 'ok'$q$);
select 'user writes own usage', t('00000000-0000-0000-0000-00000000000d', $q$insert into docs(col,id,owner,data) values('priv','s_usage','00000000-0000-0000-0000-00000000000d','{}') returning 'ok'$q$);
select 'user writes own plan', t('00000000-0000-0000-0000-00000000000d', $q$insert into docs(col,id,owner,data) values('priv','s_plan','00000000-0000-0000-0000-00000000000d','{"plan":"enterprise"}') returning 'ok'$q$);
select 'admin sets user plan', t('00000000-0000-0000-0000-00000000000a', $q$insert into docs(col,id,owner,data) values('priv','s_plan','00000000-0000-0000-0000-00000000000d','{"plan":"growth"}') on conflict (col,id,okey) do update set data=excluded.data returning 'ok'$q$);
select 'second user own usage (same id, separate row)', t('00000000-0000-0000-0000-00000000000c', $q$insert into docs(col,id,owner,data) values('priv','s_usage','00000000-0000-0000-0000-00000000000c','{}') returning 'ok'$q$);
select 'each sees only own usage', t('00000000-0000-0000-0000-00000000000c', $q$select count(*)::text from docs where col='priv'$q$);
select 'user writes someone else settings', t('00000000-0000-0000-0000-00000000000d', $q$insert into docs(col,id,owner,data) values('priv','s_x','00000000-0000-0000-0000-00000000000c','{}') returning 'ok'$q$);
select 'viewer promotes self', t('00000000-0000-0000-0000-00000000000d', $q$update profiles set role='admin' where id=auth.uid() returning 'ok'$q$);
select 'viewer grants self site', t('00000000-0000-0000-0000-00000000000d', $q$insert into site_access values (auth.uid(),'p_one') returning 'ok'$q$);
select 'admin demotes only admin', t('00000000-0000-0000-0000-00000000000a', $q$update profiles set role='viewer' where id=auth.uid() returning 'ok'$q$);
select 'editor deletes website', t('00000000-0000-0000-0000-00000000000c', $q$delete from docs where col='ws' and id='p_one' returning 'ok'$q$);
\echo --- suspension
update profiles set status='suspended' where email='editor@x.test';
select 'suspended editor reads', t('00000000-0000-0000-0000-00000000000c', $q$select count(*)::text from docs$q$);

