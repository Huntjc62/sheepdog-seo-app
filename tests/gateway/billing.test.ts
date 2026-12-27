// Billing rules against a pretend database and Stripe, then every Stripe request against Stripe's own mock server,
// which rejects anything Stripe's API wouldn't accept.
//   stripe-mock -http-port 12111 &   (https://github.com/stripe/stripe-mock)
//   deno test -A tests/gateway/billing.test.ts
import Stripe from "npm:stripe@23.4.0";
import { APP, change, checkout, choice, type Env, lookupKey, Oops, portal, preview, PRODUCTS, refresh, setup, sync, trimSchedules } from "../../supabase/functions/_shared/billing.ts";
import { PLANS } from "../../supabase/functions/_shared/usage.ts";

const eq = (a: unknown, b: unknown, m = "") => { const x = JSON.stringify(a), y = JSON.stringify(b); if (x !== y) throw new Error(`${m}\n got ${x}\nwant ${y}`); };
const fails = async (f: () => Promise<unknown>, re: RegExp) => { try { await f(); } catch (e) { if (e instanceof Oops && re.test(e.message)) return; throw e; } throw new Error("should have been refused: " + re); };
const U = "00000000-0000-0000-0000-00000000000e";

// deno-lint-ignore no-explicit-any
type Any = any;
function db(t: Record<string, Any[]>) {
  const from = (name: string) => {
    const f: ((r: Any) => boolean)[] = []; let op = "select", body: Any, one = false;
    const run = () => {
      const rows = (t[name] ??= []).filter((r) => f.every((g) => g(r)));
      if (op === "update") rows.forEach((r) => Object.assign(r, body));
      if (op === "delete") t[name] = t[name].filter((r) => !rows.includes(r));
      if (op === "upsert") { const k = name === "subscriptions" ? "user_id" : "mode"; t[name] = [...t[name].filter((r) => r[k] !== body[k]), { ...body }]; }
      return { data: one ? rows[0] ?? null : rows, error: null };
    };
    const api: Any = {
      select: () => api, eq: (k: string, v: unknown) => (f.push((r) => r[k] === v), api), maybeSingle: () => ((one = true), api),
      order: (k: string) => { t[name].sort((a, b) => b[k] - a[k]); return api; },
      update: (b: Any) => ((op = "update"), (body = b), api), upsert: (b: Any) => ((op = "upsert"), (body = b), api), delete: () => ((op = "delete"), api),
      then: (a: Any, b: Any) => Promise.resolve(run()).then(a, b),
    };
    return api;
  };
  return { from, rpc: (_: string, a: Any) => { const d = t.docs.find((x) => x.owner === a.p_user); Object.assign(d.data, a.p_patch); return Promise.resolve({ data: null, error: null }); } } as Any;
}
const price = (item: string, b = "monthly") => ({ id: `pr_${item}_${b}`, metadata: { app: APP, item }, recurring: { interval: b === "yearly" ? "year" : "month" } });
const subOf = (o: Any = {}) => ({ id: "sub_1", customer: "cus_1", status: "active", metadata: { app: APP, seo_user: U }, cancel_at_period_end: false, cancel_at: null, items: { data: [{ id: "si_1", price: price("growth"), quantity: 1, current_period_end: 1800000000 }] }, ...o });
const world = (plan: Any, subs: Any[] = [], row: Any = null) => {
  const t: Any = { docs: [{ col: "priv", id: "s_plan", owner: U, data: { main: "p_x", ...plan } }], subscriptions: row ? [{ user_id: U, live: false, customer_id: "cus_1", subscription_id: null, status: "none", ...row }] : [], billing_config: [{ mode: "test", portal_id: "bpc_1", webhook_id: "we_1", webhook_secret: "x" }], usage_trackers: [] };
  const log: Any[] = [];
  const rec = (n: string, out: Any) => (...a: Any[]) => { log.push([n, ...a]); return Promise.resolve(typeof out === "function" ? out(...a) : out); };
  const s: Any = {
    customers: { create: rec("customer", { id: "cus_1" }) }, checkout: { sessions: { create: rec("checkout", { url: "https://pay" }) } },
    billingPortal: { sessions: { create: rec("portal", { url: "https://portal" }) } },
    prices: { list: rec("prices", (a: Any) => ({ data: [{ id: a.lookup_keys[0] }] })) },
    subscriptions: { retrieve: rec("get", (id: string) => subs.find((x) => x.id === id)), list: rec("list", { data: subs }), update: rec("update", () => ({ ...subs[0], latest_invoice: null, pending_update: null })) },
    invoices: { createPreview: rec("preview", { amount_due: 700, total: 700 }) },
  };
  return { t, log, e: { sb: db(t), stripe: s, live: false, site: "https://x.y" } as Env, plan: () => t.docs[0].data, row: () => t.subscriptions[0] };
};
const who = { id: U, email: "a@b.c" }, G = { plan: "growth", billing: "monthly", extra: 0 } as const;

Deno.test("prices match the app and website", () => {
  const tiers = Deno.readTextFileSync(new URL("../../app/src/tiers.js", import.meta.url)), site = Deno.readTextFileSync(new URL("../../site/build.py", import.meta.url));
  for (const k of Object.keys(PLANS)) { eq(+new RegExp(`${k}:\\{n:'[^']+',p:(\\d+)`).exec(tiers)![1], PRODUCTS[k as "growth"].price); eq(+new RegExp(`k='${k}'[^)]*?p=(\\d+)`).exec(site)![1], PRODUCTS[k as "growth"].price); }
  eq(/const EXTRA='£(\d+)'/.exec(tiers)![1], String(PRODUCTS.extra.price));
});
Deno.test("who can start a subscription", async () => {
  await fails(() => checkout(world({ comp: true, bill: "card" }).e, who, G), /free of charge/);
  await fails(() => checkout(world({ bill: "invoice" }).e, who, G), /isn’t set up to pay by card/);
  await fails(() => checkout(world({ bill: "card" }, [], { subscription_id: "sub_1", status: "past_due" }).e, who, G), /already have/);
  await fails(() => checkout(world({ bill: "card", due: true }, [subOf()], { status: "none" }).e, who, G), /already have/); // paid, webhook still on its way
  const w = world({ bill: "card", due: true }); eq(await checkout(w.e, who, { ...G, extra: 2 }), { url: "https://pay" });
  eq(w.log.find((x) => x[0] === "checkout")[1].line_items, [{ price: "seo_growth_monthly", quantity: 1 }, { price: "seo_extra_monthly", quantity: 2 }]);
  eq(w.plan().due, true, "nothing unlocks before Stripe confirms");
  for (const bad of [{ plan: "agency" }, { plan: "growth", extra: -1 }, { plan: "growth", extra: 1.5 }, { plan: "growth", billing: "weekly" }]) { let ok = false; try { choice(bad); } catch { ok = true; } eq(ok, true); }
});
Deno.test("Stripe decides the plan", async () => {
  let w = world({ plan: "starter", bill: "card", due: true }, [subOf({ items: { data: [{ id: "a", price: price("extra", "yearly"), quantity: 3, current_period_end: 1800000000 }, { id: "b", price: price("enterprise", "yearly"), quantity: 1, current_period_end: 1800000000 }] } })], {});
  eq(await sync(w.e, "sub_1"), "paid"); eq([w.plan().plan, w.plan().extra, w.plan().due, w.plan().main, w.row().billing], ["enterprise", 3, false, "p_x", "yearly"]);
  w = world({ plan: "growth", bill: "card", due: false }, [subOf({ status: "canceled" })], { subscription_id: "sub_1", status: "active" });
  eq(await sync(w.e, "sub_1"), "due"); eq(w.plan().due, true);
  w = world({ plan: "growth", bill: "card", due: false }, [subOf({ status: "past_due" })], { subscription_id: "sub_1", status: "active" });
  eq([await sync(w.e, "sub_1"), w.plan().due], ["paid", false], "keeps access while Stripe retries");
  w = world({ plan: "growth", comp: true, bill: "invoice" }, [subOf({ status: "canceled" })], { subscription_id: "sub_1", status: "active" });
  eq([await sync(w.e, "sub_1"), w.plan().due ?? null], ["ended", null], "moved to no charge");
});
Deno.test("other people's and other products' subscriptions are ignored", async () => {
  let w = world({ plan: "growth", bill: "card" }, [subOf({ metadata: { user_id: U } })], {}); eq(await sync(w.e, "sub_1"), "not ours");
  w = world({ plan: "growth", bill: "card" }, [subOf({ customer: "cus_other" })], {}); eq(await sync(w.e, "sub_1"), "mismatch");
  w = world({ plan: "growth", bill: "card" }, [subOf()]); eq(await sync(w.e, "sub_1"), "no account");
  w = world({ plan: "growth", bill: "card", due: false }, [subOf({ status: "canceled" })], { subscription_id: "sub_2", status: "active" }); eq([await sync(w.e, "sub_1"), w.row().subscription_id], ["older", "sub_2"]);
});
Deno.test("changing plan", async () => {
  const row = { subscription_id: "sub_1", status: "active" };
  await fails(() => preview(world({}, [subOf()], row).e, U, G), /already on/);
  await fails(() => preview(world({}, [subOf({ status: "past_due" })], row).e, U, { ...G, extra: 1 }), /Update your card/);
  await fails(() => change(world({}, [subOf({ cancel_at_period_end: true })], row).e, U, { ...G, extra: 1 }, 1), /set to end/);
  await fails(() => change(world({}).e, U, G, 1), /don’t have a subscription/);
  const w = world({}, [subOf({ items: { data: [...subOf().items.data, { id: "si_x", price: price("extra"), quantity: 1, current_period_end: 1 }] } })], row);
  eq((await change(w.e, U, { plan: "enterprise", billing: "monthly", extra: 0 }, 5)).ok, true);
  const u = w.log.find((x) => x[0] === "update")[2]; eq(u.items, [{ id: "si_1", price: "seo_enterprise_monthly", quantity: 1 }, { id: "si_x", deleted: true }]); eq(u.proration_date > 1e9, true, "an old quote isn't honoured");
});
Deno.test("schedules are trimmed to fit, biggest first", async () => {
  const w = world({}); w.t.usage_trackers = [["a", 5000], ["b", 20000], ["c", 9000]].map(([tracker_id, monthly]) => ({ tracker_id, monthly, project_id: "p", user_id: U }));
  const hit: string[] = []; eq(await trimSchedules(w.e.sb, U, 15000, (_, a) => { hit.push((a as Any).trackerId); return Promise.resolve({ ok: true }); }), { stopped: 1, left: 14000 }); eq(hit, ["b"]);
  eq((await trimSchedules(w.e.sb, U, 0, () => Promise.resolve({ ok: false, error: "x" }))).left, 14000, "a failed stop is reported");
});
Deno.test("Stripe accepts every request", async () => {
  const st = new Stripe("sk_test_123", { host: "localhost", port: 12111, protocol: "http", httpClient: Stripe.createFetchHttpClient(), maxNetworkRetries: 0 });
  // the mock leaves out the signing secret that Stripe returns on creation
  const mk = st.webhookEndpoints.create.bind(st.webhookEndpoints); (st.webhookEndpoints as Any).create = async (a: Any) => ({ ...(await mk(a)), secret: "whsec_test" });
  const w = world({ bill: "card", due: true }); w.t.billing_config = [];
  const e: Env = { ...w.e, stripe: st };
  const done = await setup(e, "https://x.supabase.co/functions/v1/stripe-webhook"); eq(done.length, 13, "4 products, 8 prices, 1 webhook: " + done);
  eq(!!w.t.billing_config[0].webhook_secret, true); await setup(e, "https://x.supabase.co/functions/v1/stripe-webhook");
  // the mock's sample subscription isn't ours, so give it our marks for the rest
  const mark = (s: Any) => ({ ...s, id: "sub_1", customer: "cus_1", status: "active", cancel_at: null, cancel_at_period_end: false, pending_update: null, metadata: { app: APP, seo_user: U }, items: { data: [{ ...s.items.data[0], price: price("growth"), current_period_end: 1800000000 }] } });
  const real = st.subscriptions.retrieve.bind(st.subscriptions); (st.subscriptions as Any).retrieve = async (id: string) => mark(await real(id));
  eq(typeof (await checkout(e, who, { ...G, extra: 1 })).url, "string"); Object.assign(w.row(), { customer_id: "cus_1" });
  await refresh(e, U); await sync(e, "sub_1"); eq(w.plan().due, false);
  await portal(e, U); await preview(e, U, { ...G, extra: 2 }); // (the mock's sample always has a payment pending, so only check that the request was accepted)
  eq(typeof (await change(e, U, { plan: "enterprise", billing: "yearly", extra: 1 }, null)).ok, "boolean");
  eq(lookupKey("extra", "yearly"), "seo_extra_yearly");
});
