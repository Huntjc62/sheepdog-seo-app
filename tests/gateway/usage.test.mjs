// The gateway's allowance rules against the real ledger in a local Postgres, with OpenSEO faked.
// Run after tests/sql/run.sh:  node --experimental-strip-types tests/gateway/usage.test.mjs
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs';
import { capsFor, paidCall, PLANS, EXTRA, RUNS } from '../../supabase/functions/_shared/usage.ts';
const run = promisify(execFile), root = new URL('../../', import.meta.url);
const sql = async q => { const { stdout } = await run('psql', ['-h', process.env.PGHOST || '/var/tmp/sdpg', '-p', process.env.PGPORT || '5433', '-U', 'postgres', '-d', 'sdtest', '-qtA', '-v', 'ON_ERROR_STOP=1', '-c', 'set role service_role', '-c', q]); return stdout.trim(); };
const lit = v => v == null ? 'null' : typeof v === 'number' || typeof v === 'boolean' ? String(v) : `'${String(v).replace(/'/g, "''")}'`;
let bad = 0; const eq = (n, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) bad++; console.log(ok ? 'ok   ' : 'FAIL ', n, ok ? '' : `got ${JSON.stringify(a)} want ${JSON.stringify(b)}`); };

const U = '00000000-0000-0000-0000-00000000000e', T1 = '33333333-3333-4333-8333-333333333333', T2 = '44444444-4444-4444-8444-444444444444';
let calls = [], est = 100, reply = null;
const ctx = (plan, enforce = true) => ({
  user: U, caps: capsFor(plan), enforce,
  rpc: async (fn, a) => { const r = await sql(`select public.${fn}(${Object.entries(a).map(([k, v]) => `${k} => ${lit(v)}`).join(', ')})`); return r === 't' ? true : r === 'f' ? false : r; },
  tracker: async id => JSON.parse(await sql(`select row_to_json(x) from usage_trackers x where tracker_id=${lit(id)}`) || 'null'),
  dropTracker: async id => { await sql(`delete from usage_trackers where tracker_id=${lit(id)}`); },
  serpAt: async (p, k) => JSON.parse(await sql(`select row_to_json(x) from usage_serps x where project_id=${lit(p)} and kw=${lit(k)}`) || 'null'),
  serpSave: async (p, k, d) => { await sql(`insert into usage_serps values(${lit(p)},${lit(k)},${d}) on conflict(project_id,kw) do update set depth=excluded.depth, at=now()`); },
  call: async (tool, args) => { calls.push({ tool, args }); if (tool === 'estimate_rank_tracker_cost') return { costCredits: est, scheduledEstimate: { costCredits: est } }; if (reply instanceof Error) throw reply; return reply || { ok: true, results: [{ ok: true, items: [] }] }; },
});
const used = async () => { const j = JSON.parse(await sql(`select usage_of(${lit(U)})`)); return j; };
const reset = async () => { await sql(`delete from usage_months where user_id=${lit(U)}`); await sql('delete from usage_trackers'); await sql('delete from usage_briefs'); await sql('delete from usage_serps'); calls = []; reply = null; est = 100; };
const P = { projectId: 'pr1' }, S = { plan: 'starter' }, G = { plan: 'growth' };

// the numbers match the app
const tiers = fs.readFileSync(new URL('app/src/tiers.js', root), 'utf8'), os = fs.readFileSync(new URL('app/src/oseo2.js', root), 'utf8');
for (const t of Object.keys(PLANS)) eq(`${t} tracking allowance matches the app`, +new RegExp(`${t}:\\{n:.*?rtc:(\\d+)`).exec(tiers)[1], PLANS[t].data);
const pull = n => new Function(`return ${new RegExp(`var ${n}=(.*?);`).exec(os)[1]}`)();
const C = pull('CAPS'), four = o => ({ res: o.res, cb: o.cb, serp: o.serp, cmp: o.cmp });
for (const t of ['growth', 'enterprise']) eq(`${t} limits match the app`, four(PLANS[t]), C[t]);
eq('extra website matches the app', [four(EXTRA), EXTRA.data], [pull('CAP_EXTRA'), pull('RT_EXTRA')]);
eq('schedules match the app', { ...RUNS, manual: 0 }, pull('RT_RUNS'));
eq('no plan means Starter', capsFor(null).data, 15000); eq('odd plan name means Starter', capsFor({ plan: 'constructor' }).data, 15000);
eq('extra websites add up', [capsFor({ plan: 'growth', extra: 2 }).data, capsFor({ plan: 'growth', extra: 2 }).cmp, capsFor({ plan: 'starter', extra: 2 }).res], [70000, 8, 0]);

await reset();
eq('no project refused', (await paidCall(ctx(G), 'run_site_audit', { url: 'x' })).ok, false);
for (const [t, a] of [['get_serp_results', { queries: ['a'] }], ['find_serp_competitors', { keywords: ['a'] }], ['research_keywords', { seeds: [{ seed: 'a' }] }], ['scrape_page', { url: 'https://a.b' }]])
  eq(`Starter can’t use ${t}`, (await paidCall(ctx(S), t, { ...P, ...a })).ok, false);
eq('nothing reached OpenSEO', calls.length, 0);

await reset();
const many = await Promise.all(Array.from({ length: 12 }, () => paidCall(ctx(G), 'find_serp_competitors', { ...P, keywords: ['a'], limit: 1000, includeSubdomains: true })));
eq('12 competitor checks at once: only 4 run', [many.filter(r => r.ok).length, calls.length, (await used()).cmp], [4, 4, 4]);
eq('dearer options dropped', calls[0].args, { projectId: 'pr1', keywords: ['a'], limit: 20, resultTypes: ['organic'] });
eq('message is friendly', many.find(r => !r.ok).error, 'You’ve reached this month’s limit for competitor checks. It resets on the 1st.');
eq('admin still runs, and is counted', [(await paidCall(ctx(G, false), 'find_serp_competitors', { ...P, keywords: ['a'] })).ok, (await used()).cmp], [true, 5]);

await reset();
await paidCall(ctx(G), 'research_keywords', { ...P, seeds: [{ seed: 'a', includeClickstreamData: true }, { seed: 'b' }], resultLimit: 5000 });
eq('research counts each topic, plain options', [(await used()).res, calls[0].args], [2, { projectId: 'pr1', seeds: [{ seed: 'a' }, { seed: 'b' }] }]);
eq('4 topics refused', (await paidCall(ctx(G), 'research_keywords', { ...P, seeds: ['a', 'b', 'c', 'd'].map(seed => ({ seed })) })).ok, false);
reply = { ok: false, error: 'down' }; await paidCall(ctx(G), 'research_keywords', { ...P, seeds: [{ seed: 'a' }] }); eq('failed call given back', (await used()).res, 2);
reply = new Error('timeout'); await paidCall(ctx(G), 'run_site_audit', { ...P, url: 'https://a.b' }).catch(() => {}); eq('crash given back', (await used()).man, 0);
reply = null; await paidCall(ctx(G), 'get_ranked_keywords', { ...P, target: 'a.b', limit: 99999 }); eq('ranked keywords held to 100', [(await used()).man, calls.at(-1).args.limit], [150, 100]);

await reset();
const serp = (kw, depth, x = {}) => paidCall(ctx(G), 'get_serp_results', { ...P, queries: [kw], depth, ...x });
await serp('Plumber', 10); await serp('plumber', 10); eq('same search again is free', (await used()).serp, 1);
await serp('plumber', 100); eq('deeper read counts', (await used()).serp, 2);
eq('two searches at once refused', (await paidCall(ctx(G), 'get_serp_results', { ...P, queries: ['a', 'b'] })).ok, false);
reply = { results: [{ ok: false }] }; await serp('x', 10); eq('failed search given back', (await used()).serp, 2);

await reset();
await serp('roofer', 10, { brief: 'roofer' }); await Promise.all([1, 2, 3, 4, 5, 6].map(i => paidCall(ctx(G), 'scrape_page', { ...P, url: `https://a.b/${i}`, maxChars: 999999, brief: 'roofer' })));
let u = await used(); eq('a brief is one brief and no SERP check', [u.cb, u.serp, calls.length, calls.at(-1).args.maxChars], [1, 0, 7, 12000]);
await paidCall(ctx(G), 'scrape_page', { ...P, url: 'https://a.b/7', brief: 'roofer' }); eq('a 7th page is a second brief', (await used()).cb, 2);

await reset(); est = 9000;
const chk = () => paidCall(ctx(S), 'run_rank_tracker', { ...P, trackerId: T1, maxCostCredits: 9000 });
eq('rank check runs, second is over', [(await chk()).ok, (await chk()).ok, (await used()).man], [true, false, 9000]);
await paidCall(ctx(G), 'run_rank_tracker', { ...P, trackerId: T1, maxCostCredits: 1 }); eq('charged the real cost, not the browser’s figure', (await used()).man, 18000);
await reset(); est = 100;
const sch = (id, s, x = {}, c = ctx(S)) => paidCall(c, 'set_rank_tracker_schedule', { ...P, trackerId: id, scheduleInterval: s, ...x });
eq('quote is free and changes nothing', [(await sch(T1, 'daily')).estimate, calls.some(c => c.tool === 'set_rank_tracker_schedule')], [{ costCredits: 100, monthlyCredits: 3000 }, false]);
eq('schedule that fits', (await sch(T1, 'daily', { maxEstimatedScheduledCheckCredits: 1 })).ok, true); eq('approved at the real cost', calls.at(-1).args.maxEstimatedScheduledCheckCredits, 100);
est = 500; eq('second schedule too big', (await sch(T2, 'daily', { maxEstimatedScheduledCheckCredits: 500 })).ok, false);
est = 200; reply = { ok: false, error: 'x' }; await sch(T1, 'daily', { maxEstimatedScheduledCheckCredits: 200 }); eq('failed change puts the old schedule back', (await used()).trackers, [{ m: 3000, id: T1 }].map(x => ({ m: x.m, id: x.id })));
reply = null; eq('odd interval refused', (await sch(T1, 'hourly', { maxEstimatedScheduledCheckCredits: 1 })).ok, false);
await sch(T1, 'manual'); eq('stopping frees the allowance', (await used()).trackers, []);
est = 0; eq('empty tracker can’t be scheduled', (await sch(T1, 'daily', { maxEstimatedScheduledCheckCredits: 1 })).ok, false);
await paidCall(ctx(S), 'create_rank_tracker', { ...P, scheduleInterval: 'daily', keywords: ['a'] }); eq('new trackers always start manual', calls.at(-1).args, { projectId: 'pr1', devices: 'both', scheduleInterval: 'manual' });
await paidCall(ctx(S), 'add_rank_tracking_keywords', { ...P, trackerId: T1, keywords: ['a'], maxEstimatedScheduledCheckCredits: 9e9 }); eq('schedule approval never passed on', calls.at(-1).args, { projectId: 'pr1', trackerId: T1, keywords: ['a'] });
for (let i = 0; i < 25; i++) await paidCall(ctx(S), 'get_keyword_metrics', { ...P, keywords: ['a'] }); eq('free look-ups stop at 20', (await used()).met, 20);
eq('unknown tool refused', (await paidCall(ctx(G), 'research_web', { ...P, trackerId: T1 })).ok, false);
console.log(bad ? `${bad} FAILED` : 'all passed'); process.exit(bad ? 1 : 0);
