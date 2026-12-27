-- Who can see and change billing records
\pset tuples_only on
\echo --- billing
insert into subscriptions(user_id, live, customer_id, plan, status) values (:d, false, 'cus_d', 'growth', 'active'), (:b, false, 'cus_b', 'starter', 'active');
select chk('own billing record only', t(:d,'select string_agg(customer_id, '','') from subscriptions'),'cus_d');
select chk('admin sees all', t('00000000-0000-0000-0000-00000000000a','select count(*)::text from subscriptions'),'2');
select chk('change own plan', left(t(:d,'update subscriptions set plan=''enterprise'' returning ''ok'''),6),'DENIED');
select chk('admin can’t either: only Stripe does', left(t('00000000-0000-0000-0000-00000000000a','update subscriptions set plan=''enterprise'' returning ''ok'''),6),'DENIED');
select chk('read Stripe secrets', left(t(:d,'select webhook_secret from billing_config'),6),'DENIED');
select chk('admin reads Stripe secrets', left(t('00000000-0000-0000-0000-00000000000a','select webhook_secret from billing_config'),6),'DENIED');
select chk('unpause own account', left(t(:d,'select plan_patch(auth.uid(),''{"due":false}'')::text'),6),'DENIED');
update docs set data = '{"id":"s_plan","plan":"growth","main":"p_two"}' where id='s_plan' and owner=:d;
select plan_patch(:d, '{"plan":"enterprise","due":false}');
select chk('plan change keeps the other settings', (select (data->>'plan')||(data->>'main') from docs where id='s_plan' and owner=:d),'enterprisep_two');
select plan_patch(:b, '{"plan":"growth"}');
select chk('first plan is created', (select data->>'plan' from docs where id='s_plan' and owner=:b),'growth');
