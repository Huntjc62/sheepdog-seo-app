-- Usage ledger checks. Prints ok/FAIL per line.
\pset tuples_only on
\echo --- usage ledger
create function chk(what text, got text, want text) returns text language sql as $$ select case when got is not distinct from want then 'ok    ' else 'FAIL  ' end||what||case when got is distinct from want then ' (got '||coalesce(got,'null')||')' else '' end $$;
\set d '''00000000-0000-0000-0000-00000000000d'''
\set b '''00000000-0000-0000-0000-00000000000b'''
\set k '''11111111-1111-4111-8111-111111111111'''
\set k2 '''22222222-2222-4222-8222-222222222222'''
select chk('reserve up to the cap', usage_reserve(:d,'res',25,25,true)::text,'true');
select chk('one over the cap refused', usage_reserve(:d,'res',1,25,true)::text,'false');
select chk('admin not blocked', usage_reserve(:d,'res',1,25,false)::text,'true');
select usage_refund(:d,'res',26);
select chk('refund', usage_of(:d)->>'res','0');
select chk('schedule fits', usage_schedule(:d,:k,'pr','weekly',100,433,500,true)::text,'true');
select chk('manual check blocked by scheduled amount', usage_reserve(:d,'data',68,500,true)::text,'false');
select chk('manual check within what is left', usage_reserve(:d,'data',67,500,true)::text,'true');
select chk('second schedule refused', usage_schedule(:d,:k2,'pr','weekly',1,4,500,true)::text,'false');
select chk('same tracker rescheduled lower', usage_schedule(:d,:k,'pr','monthly',100,100,500,true)::text,'true');
select chk('admin change keeps the owner', usage_schedule(:b,:k,'pr','weekly',50,217,0,false)::text||(select user_id::text from usage_trackers), 'true'||:d);
select chk('meters', (usage_of(:d)->>'man')||'/'||(usage_of(:d)->'trackers'->0->>'m'),'67/217');
select chk('brief starts', usage_brief(:d,'kw','serp',1,true)::text,'true');
select chk('brief reads 6 pages', (select string_agg(usage_brief(:d,'kw','page',1,true)::text,'') from generate_series(1,6)),repeat('true',6));
select chk('7th page needs a new brief', usage_brief(:d,'kw','page',1,true)::text,'false');
select chk('another brief refused', usage_brief(:d,'kw2','serp',1,true)::text,'false');
select chk('counted once', usage_of(:d)->>'cb','1');
select usage_brief(:b,'x','serp',1,true);
select chk('brief counted', usage_of(:b)->>'cb','1');
select usage_brief_back(:b,'x','serp');
select chk('failed brief given back', usage_of(:b)->>'cb','0');
\echo --- people can only look
select chk('own meters', t(:d,'select my_usage()->>''man'''),'67');
select chk('reset own usage', left(t(:d,'update usage_months set used=0 returning ''ok'''),6),'DENIED');
select chk('delete own tracker cost', left(t(:d,'delete from usage_trackers returning ''ok'''),6),'DENIED');
select chk('refund self', left(t(:d,'select usage_refund(auth.uid(),''data'',60)::text'),6),'DENIED');
select chk('reserve as someone else', left(t(:d,'select usage_reserve('''||:b||''',''data'',1,99,false)::text'),6),'DENIED');
select chk('read someone else', left(t(:d,'select usage_of('''||:b||''')::text'),6),'DENIED');
