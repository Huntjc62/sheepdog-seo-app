// Sheepdog SEO: the only way the app reaches OpenSEO.
// POST { tool, args } with the signed-in person's access token. Returns { payload }.
// It checks that the person may use the tool on that website before forwarding the call
// with Sheepdog's own OpenSEO key, which never reaches the browser. Paid tools also take
// from the person's monthly plan allowance (../_shared/usage.ts) and are refused once it's used up.
//
// Secrets (Supabase dashboard > Edge Functions > Secrets):
//   OPENSEO_MCP_URL  the OpenSEO MCP server address
//   OPENSEO_TOKEN    an OpenSEO access token for your account
import { admin, caller, cors, hasPerm, json } from "../_shared/auth.ts";
import { capsFor, paidCall } from "../_shared/usage.ts";

// Tools that read data already paid for, or cost nothing
const FREE = new Set([
  "list_projects", "get_search_console_performance", "get_rank_tracker", "get_rank_history", "estimate_rank_tracker_cost",
  "search_serp_locations", "get_suggested_keywords", "get_audit_status", "get_audit_issues", "get_audit_pages",
  "get_audit_lighthouse", "get_analytics_organic_overview", "get_analytics_organic_landing_pages",
  "get_analytics_traffic_acquisition", "get_google_analytics_audience_breakdown", "get_google_analytics_page_performance",
  "get_analytics_conversions",
]);
// Tools that spend credits or set up future spending: need the spend_credits permission
const PAID = new Set([
  "get_ranked_keywords", "get_backlinks_overview", "run_site_audit", "find_serp_competitors", "get_serp_results",
  "create_rank_tracker", "add_rank_tracking_keywords", "run_rank_tracker", "set_rank_tracker_schedule",
  "research_keywords", "get_keyword_metrics", "scrape_page",
]);
// Tools used while linking a website to an OpenSEO project
const SETUP = new Set(["list_projects"]);

let session: { id: string | null; at: number } | null = null;

async function rpc(method: string, params: unknown, id: number | null) {
  const url = Deno.env.get("OPENSEO_MCP_URL"), token = Deno.env.get("OPENSEO_TOKEN");
  if (!url || !token) throw new Error("OpenSEO isn’t connected yet. Set OPENSEO_MCP_URL and OPENSEO_TOKEN in Supabase.");
  const headers: Record<string, string> = {
    "Content-Type": "application/json", Accept: "application/json, text/event-stream", Authorization: `Bearer ${token}`,
  };
  if (session?.id) headers["Mcp-Session-Id"] = session.id;
  const body: Record<string, unknown> = { jsonrpc: "2.0", method, params };
  if (id !== null) body.id = id;
  const r = await fetch(url, { method: "POST", headers, body: JSON.stringify(body) });
  const sid = r.headers.get("Mcp-Session-Id");
  if (sid) session = { id: sid, at: Date.now() };
  if (id === null) return null;
  if (r.status === 404 && session) { session = null; throw new Error("session"); }
  if (!r.ok) throw new Error(`OpenSEO answered ${r.status}`);
  const text = await r.text();
  if ((r.headers.get("content-type") ?? "").includes("text/event-stream")) {
    for (const line of text.split("\n").reverse()) {
      if (!line.startsWith("data:")) continue;
      const m = JSON.parse(line.slice(5));
      if (m.id === id) return m;
    }
    throw new Error("OpenSEO sent no answer");
  }
  return JSON.parse(text);
}

async function callTool(name: string, args: unknown) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      if (!session || Date.now() - session.at > 20 * 60e3) {
        session = null;
        const init = await rpc("initialize", {
          protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "sheepdog-seo", version: "1.0" },
        }, 1);
        if (init?.error) throw new Error(init.error.message);
        await rpc("notifications/initialized", {}, null);
      }
      const res = await rpc("tools/call", { name, arguments: args ?? {} }, 2);
      if (res?.error) return { ok: false, error: res.error.message };
      const out = res?.result ?? {};
      const text = (out.content ?? []).filter((c: { type: string }) => c.type === "text").map((c: { text: string }) => c.text).join("\n");
      if (out.isError) return { ok: false, error: text || "OpenSEO returned an error" };
      if (out.structuredContent) return out.structuredContent;
      try { return JSON.parse(text); } catch { return { text }; }
    } catch (e) {
      if ((e as Error).message === "session" && attempt === 0) continue;
      throw e;
    }
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const who = await caller(req);
  if ("error" in who) return who.error;
  const p = who.profile;

  let b: { tool?: string; args?: Record<string, unknown> };
  try { b = await req.json(); } catch { return json({ error: "Bad request" }, 400); }
  const tool = String(b.tool ?? ""), args = (b.args ?? {}) as Record<string, unknown>;
  if (!FREE.has(tool) && !PAID.has(tool)) return json({ payload: { ok: false, error: `“${tool}” isn’t available in Sheepdog SEO.` } });
  if (PAID.has(tool) && !hasPerm(p, "spend_credits"))
    return json({ payload: { ok: false, error: "You don’t have permission to use your plan’s usage. Ask your admin." } });

  // Which website is this for? The person must be able to open it.
  const project = typeof args.projectId === "string" ? args.projectId.trim() : "";
  if (!project && !SETUP.has(tool) && tool !== "search_serp_locations")
    return json({ payload: { ok: false, error: "Connect this website to its data first." } });
  if (SETUP.has(tool)) {
    // Lists every OpenSEO project on the account, so admins only
    if (p.role !== "admin") return json({ payload: { ok: false, error: "Only admins can link websites to OpenSEO." } });
  } else if (project && p.role !== "admin") {
    const sb = admin();
    const { data: sites } = await sb.from("docs").select("col,id").in("col", ["ws", "trk"]).like("id", "p\\_%").eq("data->oseo->>id", project);
    const ws = (sites ?? []).filter((s) => s.col === "ws").map((s) => s.id);
    const all = (sites ?? []).map((s) => s.id);
    let ok = p.all_sites && ws.length > 0;
    if (!ok && all.length) {
      const { data: acc } = await sb.from("site_access").select("site").eq("user_id", p.id).in("site", all);
      ok = !!acc?.length;
    }
    // A project that isn't linked to a website you can open (or to any website) is off limits
    if (!ok) return json({ payload: { ok: false, error: "You don’t have access to that website’s OpenSEO data." } });
  }

  try {
    if (!PAID.has(tool)) return json({ payload: await callTool(tool, args) });

    const sb = admin();
    const one = async <T>(q: PromiseLike<{ data: T; error: { message: string } | null }>) => {
      const { data, error } = await q;
      if (error) { console.error("usage", error.message); throw new Error("Couldn’t check your usage. Please try again."); }
      return data;
    };
    const plan = await one(sb.from("docs").select("data").eq("col", "priv").eq("id", "s_plan").eq("owner", p.id).maybeSingle());
    const payload = await paidCall({
      user: p.id,
      caps: capsFor((plan as { data: Record<string, unknown> } | null)?.data ?? null),
      enforce: p.role !== "admin",
      rpc: (fn, a) => one(sb.rpc(fn, a)),
      tracker: (id) => one(sb.from("usage_trackers").select("user_id,sched,est,monthly").eq("tracker_id", id).maybeSingle()),
      dropTracker: async (id) => { await one(sb.from("usage_trackers").delete().eq("tracker_id", id)); },
      serpAt: (pr, kw) => one(sb.from("usage_serps").select("depth,at").eq("project_id", pr).eq("kw", kw).maybeSingle()),
      serpSave: async (pr, kw, depth) => { await one(sb.from("usage_serps").upsert({ project_id: pr, kw, depth, at: new Date().toISOString() })); },
      call: callTool,
    }, tool, args);
    const { data: usage } = await sb.rpc("usage_of", { p_user: p.id });
    return json({ payload, usage });
  } catch (e) {
    return json({ payload: { ok: false, error: (e as Error).message || "Couldn’t reach OpenSEO" } });
  }
});
