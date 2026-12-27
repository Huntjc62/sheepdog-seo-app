// Plan allowances, enforced on the server. Every paid OpenSEO call goes through paidCall():
// it takes the usage first, makes the call, and gives the usage back if the call failed.
// Numbers match app/src/tiers.js (rtc) and app/src/oseo2.js (CAPS): tests/gateway/usage.test.mjs compares them.

export type Kind = "data" | "res" | "cb" | "serp" | "cmp" | "met";
type Caps = Record<Kind, number>;
const MET = 20; // keyword metric look-ups are free to the customer, up to a fair-use limit
export const PLANS: Record<string, Caps> = {
  starter: { data: 15000, res: 0, cb: 0, serp: 0, cmp: 0, met: MET },
  growth: { data: 40000, res: 25, cb: 25, serp: 100, cmp: 4, met: MET },
  enterprise: { data: 65000, res: 60, cb: 60, serp: 250, cmp: 10, met: MET },
};
export const EXTRA: Caps = { data: 15000, res: 10, cb: 10, serp: 40, cmp: 2, met: 0 };
export const RUNS: Record<string, number> = { daily: 30, weekly: 4.33, monthly: 1 };

export function capsFor(plan: { plan?: unknown; extra?: unknown } | null): Caps {
  const name = String(plan?.plan ?? ""), base = Object.hasOwn(PLANS, name) ? PLANS[name] : PLANS.starter;
  const x = Math.max(0, Math.min(50, Math.floor(Number(plan?.extra) || 0)));
  const add = (k: Kind) => base[k] + (base[k] ? x * EXTRA[k] : 0);
  return { data: add("data"), res: add("res"), cb: add("cb"), serp: add("serp"), cmp: add("cmp"), met: base.met };
}

/** Card customer whose subscription hasn't started or has ended (set by the Stripe webhook). */
export const paymentDue = (plan: { due?: unknown; comp?: unknown } | null) => plan?.due === true && plan.comp !== true;

type Args = Record<string, unknown>;
// deno-lint-ignore no-explicit-any
type Out = any;
export type Ctx = {
  user: string;
  caps: Caps;
  enforce: boolean; // admins are counted but never blocked: it's their own OpenSEO account
  // deno-lint-ignore no-explicit-any
  rpc: (fn: string, args: Args) => Promise<any>;
  tracker: (id: string) => Promise<{ user_id: string; sched: string; est: number; monthly: number } | null>;
  dropTracker: (id: string) => Promise<void>;
  serpAt: (project: string, kw: string) => Promise<{ depth: number; at: string } | null>;
  serpSave: (project: string, kw: string, depth: number) => Promise<void>;
  call: (tool: string, args: Args) => Promise<Out>;
};

const NAMES: Record<Kind, string> = {
  data: "tracking and data usage", res: "keyword research topics", cb: "content briefs", serp: "SERP checks",
  cmp: "competitor checks", met: "keyword metric updates",
};
const no = (message: string, extra: Args = {}) => ({ ok: false, error: message, message, ...extra });
const over = (k: Kind, cap: number) => no(
  cap ? `You’ve reached this month’s limit for ${NAMES[k]}. It resets on the 1st.` : `Your plan doesn’t include ${NAMES[k]}.`, { limit: k });
const failed = (r: Out) => !r || r.ok === false || (!!r.error && !r.results && !r.rows && !r.keywords && !r.competitors);
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const list = (v: unknown, n: number, max: number) =>
  Array.isArray(v) ? v.map((x) => str(x, max)).filter(Boolean).slice(0, n) : [];
const int = (v: unknown, lo: number, hi: number, dflt: number) => {
  const n = Math.round(Number(v)); return Number.isFinite(n) && v != null ? Math.max(lo, Math.min(hi, n)) : dflt;
};
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

async function take(c: Ctx, kind: Kind, n: number, call: () => Promise<Out>, bad: (r: Out) => boolean = failed): Promise<Out> {
  const ok = await c.rpc("usage_reserve", { p_user: c.user, p_kind: kind, p_n: n, p_cap: c.caps[kind], p_enforce: c.enforce });
  if (ok !== true) return over(kind, c.caps[kind]);
  const back = () => c.rpc("usage_refund", { p_user: c.user, p_kind: kind, p_n: n });
  let r: Out;
  try { r = await call(); } catch (e) { await back(); throw e; }
  if (bad(r)) await back();
  return r;
}

async function brief(c: Ctx, key: string, what: "serp" | "page", call: () => Promise<Out>, bad: (r: Out) => boolean = failed): Promise<Out> {
  const ok = await c.rpc("usage_brief", { p_user: c.user, p_key: key, p_what: what, p_cap: c.caps.cb, p_enforce: c.enforce });
  if (ok !== true) return over("cb", c.caps.cb);
  const back = () => c.rpc("usage_brief_back", { p_user: c.user, p_key: key, p_what: what });
  let r: Out;
  try { r = await call(); } catch (e) { await back(); throw e; }
  if (bad(r)) await back();
  return r;
}

/** Runs one paid tool. Only the options the app needs are passed on, so nobody can ask for a dearer version. */
export async function paidCall(c: Ctx, tool: string, a: Args): Promise<Out> {
  const projectId = str(a.projectId, 80);
  if (!projectId) return no("Connect this website to its data first.");
  const go = (args: Args) => () => c.call(tool, { projectId, ...args });
  const trackerId = UUID.test(str(a.trackerId, 40)) ? str(a.trackerId, 40).toLowerCase() : "";

  switch (tool) {
    case "get_ranked_keywords": {
      const limit = int(a.limit, 1, 100, 25);
      return await take(c, "data", Math.round(limit * 1.5), go({ target: str(a.target, 300), limit, resultTypes: ["organic"], sortBy: "traffic_estimate" }));
    }
    case "get_backlinks_overview":
      return await take(c, "data", 50, go({ target: str(a.target, 300) }));
    case "run_site_audit":
      return await take(c, "data", 40, go({ url: str(a.url, 500), maxPages: int(a.maxPages, 10, 50, 50), runLighthouse: a.runLighthouse === true }));
    case "find_serp_competitors": {
      const keywords = list(a.keywords, 100, 120), excludeDomains = list(a.excludeDomains, 10, 255);
      if (!keywords.length) return no("Add some keywords first.");
      return await take(c, "cmp", 1, go({ keywords, limit: 20, resultTypes: ["organic"], ...(excludeDomains.length ? { excludeDomains } : {}) }));
    }
    case "research_keywords": {
      const seeds = (Array.isArray(a.seeds) ? a.seeds : []).map((s) => str((s as Args)?.seed, 100)).filter(Boolean);
      if (!seeds.length || seeds.length > 3) return no("Research 1 to 3 topics at a time.");
      return await take(c, "res", seeds.length, go({ seeds: seeds.map((seed) => ({ seed })) }));
    }
    case "get_keyword_metrics": {
      const keywords = list(a.keywords, 700, 80);
      if (!keywords.length) return no("Add some keywords first.");
      return await take(c, "met", 1, go({ keywords, includeMonthlyTrends: false }));
    }
    case "get_serp_results": {
      const q = list(a.queries, 2, 120), kw = q[0]?.toLowerCase();
      if (q.length !== 1) return no("Check one search at a time.");
      const depth = Math.ceil(int(a.depth, 10, 100, 10) / 10) * 10, run = go({ queries: q, depth });
      const bad = (r: Out) => failed(r) || r.results?.[0]?.ok === false;
      const seen = await c.serpAt(projectId, kw);
      let r: Out;
      if (seen && seen.depth >= depth && Date.now() - Date.parse(seen.at) < 12 * 36e5) {
        // still free only if the plan includes SERP checks or briefs at all
        if (c.enforce && !c.caps.serp) return over("serp", 0);
        return await run();
      } else if (typeof a.brief === "string") {
        r = await brief(c, str(a.brief, 80) || projectId, "serp", run, bad);
      } else r = await take(c, "serp", 1, run, bad);
      if (!bad(r)) await c.serpSave(projectId, kw, depth);
      return r;
    }
    case "scrape_page": {
      const url = str(a.url, 1000);
      if (!/^https?:\/\//i.test(url)) return no("Enter the full page address, starting https://");
      return await brief(c, str(a.brief, 80) || projectId, "page", go({ url, maxChars: int(a.maxChars, 500, 12000, 8000) }));
    }
    case "create_rank_tracker": {
      // Always starts as manual with no keywords, which costs nothing; schedules are set separately
      const locationName = str(a.locationName, 200), devices = ["desktop", "mobile", "both"].includes(String(a.devices)) ? a.devices : "both";
      return await c.call(tool, { projectId, devices, scheduleInterval: "manual", ...(locationName ? { locationName } : {}) });
    }
  }

  if (!trackerId) return no("Choose a tracker first.");
  switch (tool) {
    case "add_rank_tracking_keywords": {
      const keywords = list(a.keywords, 500, 200);
      if (!keywords.length) return no("Add some keywords first.");
      // On a scheduled tracker OpenSEO refuses this without an approved cost, which we never send:
      // more keywords would raise the monthly amount behind the ledger's back
      return await take(c, "met", 1, go({ trackerId, keywords }));
    }
    case "run_rank_tracker": {
      const est = await c.call("estimate_rank_tracker_cost", { projectId, trackerId });
      const cost = Math.ceil(Number(est?.costCredits));
      if (failed(est) || !(cost >= 0)) return failed(est) && est ? est : no("Couldn’t work out how much this check uses. Try again.");
      if (!cost) return no("Add some keywords to this tracker first.");
      const max = int(a.maxCostCredits, 1, cost, cost);
      return await take(c, "data", cost, go({ trackerId, maxCostCredits: max }),
        (r) => failed(r) || r.alreadyRunning === true || /already running/i.test(String(r.message ?? r.text ?? "")));
    }
    case "set_rank_tracker_schedule": {
      const s = String(a.scheduleInterval ?? "");
      if (s === "manual") {
        const r = await c.call(tool, { projectId, trackerId, scheduleInterval: s });
        if (!failed(r)) await c.dropTracker(trackerId);
        return r;
      }
      if (!Object.hasOwn(RUNS, s)) return no("Choose daily, weekly, monthly or only when you ask.");
      const est = await c.call("estimate_rank_tracker_cost", { projectId, trackerId });
      if (failed(est)) return est ?? no("Couldn’t work out how much this schedule uses. Try again.");
      const per = Math.ceil(Number(est.scheduledEstimate?.costCredits ?? est.costCredits));
      // Without keywords OpenSEO would set the schedule straight away, at no known cost
      if (!(per > 0)) return no("Add some keywords to this tracker first.");
      const monthly = Math.round(per * RUNS[s]);
      if (a.maxEstimatedScheduledCheckCredits == null) return { ok: true, preview: true, estimate: { costCredits: per, monthlyCredits: monthly } };
      const was = await c.tracker(trackerId);
      const put = (sched: string, e: number, m: number, cap: number, enforce: boolean, user: string) =>
        c.rpc("usage_schedule", { p_user: user, p_tracker: trackerId, p_project: projectId, p_sched: sched, p_est: e, p_monthly: m, p_cap: cap, p_enforce: enforce });
      if (await put(s, per, monthly, c.caps.data, c.enforce, c.user) !== true) return over("data", c.caps.data);
      const undo = async () => { await c.dropTracker(trackerId); if (was) await put(was.sched, was.est, was.monthly, 0, false, was.user_id); };
      let r: Out;
      try { r = await c.call(tool, { projectId, trackerId, scheduleInterval: s, maxEstimatedScheduledCheckCredits: per }); }
      catch (e) { await undo(); throw e; }
      if (failed(r)) await undo();
      return r;
    }
  }
  return no("That isn’t available in Sheepdog SEO.");
}
