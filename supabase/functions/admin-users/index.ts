// Sheepdog SEO: user management for admins.
// POST { action, ...fields } with the signed-in admin's access token.
//   list                                   -> everyone, their access, plan and sign-in state
//   invite { email, full_name, role, perms, all_sites, sites, plan, extra, pay }   pay: invoice | card | free
//   update { id, full_name, role, perms, all_sites, sites, plan, extra, pay }
//   suspend { id, on }                     -> block or restore sign-in
//   resend  { id }                         -> email a new invite or password-reset link
//   remove  { id }                         -> delete the person and their sign-in
import { admin, caller, cors, json, PERMS } from "../_shared/auth.ts";
import { isLiveKey, isOpen, rowOf, stripeKey, trimSchedules } from "../_shared/billing.ts";

const ROLES = ["admin", "manager", "editor", "viewer"];
const PLANS = ["starter", "growth", "enterprise"];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function clean(b: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  if (typeof b.full_name === "string") out.full_name = b.full_name.trim().slice(0, 80);
  if (typeof b.role === "string") { if (!ROLES.includes(b.role)) throw new Error("Unknown role"); out.role = b.role; }
  if (b.perms && typeof b.perms === "object") {
    const p: Record<string, boolean> = {};
    for (const k of PERMS) if (typeof (b.perms as Record<string, unknown>)[k] === "boolean") p[k] = (b.perms as Record<string, boolean>)[k];
    out.perms = p;
  }
  if (typeof b.all_sites === "boolean") out.all_sites = b.all_sites;
  return out;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const who = await caller(req);
  if ("error" in who) return who.error;
  if (who.profile.role !== "admin") return json({ error: "Only admins can manage users." }, 403);

  const sb = admin();
  const site = Deno.env.get("SITE_URL") ?? req.headers.get("origin") ?? undefined;
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return json({ error: "Bad request" }, 400); }

  const live = isLiveKey(stripeKey());
  /** Paying by card right now? Then Stripe decides their plan, not this screen. */
  const byCard = async (id: string) => { const r = await rowOf({ sb, live }, id); return !!r && isOpen(r.status); };

  const setAccess = async (id: string) => {
    if (Array.isArray(b.sites)) {
      const sites = [...new Set((b.sites as unknown[]).filter((s) => typeof s === "string" && /^p_[A-Za-z0-9_-]{1,40}$/.test(s as string)))] as string[];
      await sb.from("site_access").delete().eq("user_id", id);
      if (sites.length) {
        const { error } = await sb.from("site_access").insert(sites.map((s) => ({ user_id: id, site: s })));
        if (error) throw error;
      }
    }
    const pay = typeof b.pay === "string" ? b.pay : typeof b.comp === "boolean" ? (b.comp ? "free" : "invoice") : null;
    if (pay && !["invoice", "card", "free"].includes(pay)) throw new Error("Unknown way to pay");
    if ((typeof b.plan === "string" || typeof b.extra === "number" || pay) && !(await byCard(id))) {
      const { data: cur } = await sb.from("docs").select("data").eq("col", "priv").eq("id", "s_plan").eq("owner", id).maybeSingle();
      const d = { ...(cur?.data ?? {}), id: "s_plan" } as Record<string, unknown>;
      if (typeof b.plan === "string") { if (!PLANS.includes(b.plan)) throw new Error("Unknown plan"); d.plan = b.plan; }
      if (typeof b.extra === "number") d.extra = Math.max(0, Math.min(50, Math.floor(b.extra)));
      // Card customers get their paid checks once they've subscribed; the Stripe webhook clears "due"
      if (pay) { d.comp = pay === "free"; d.bill = pay === "card" ? "card" : "invoice"; d.due = pay === "card"; }
      d.at = Date.now();
      const { error } = await sb.from("docs").upsert({ col: "priv", id: "s_plan", owner: id, okey: id, data: d }, { onConflict: "col,id,okey" });
      if (error) throw error;
    }
  };

  try {
    switch (b.action) {
      case "list": {
        const [{ data: people }, { data: access }, { data: plans }, { data: sites }, { data: subs }, auth] = await Promise.all([
          sb.from("profiles").select("*").order("created_at"),
          sb.from("site_access").select("*"),
          sb.from("docs").select("owner,data").eq("col", "priv").eq("id", "s_plan"),
          sb.from("docs").select("id,owner,data->>name,data->>domain").eq("col", "ws").like("id", "p\\_%"),
          sb.from("subscriptions").select("user_id,plan,extra,billing,status,current_period_end,ends_at").eq("live", live),
          sb.auth.admin.listUsers({ perPage: 1000 }),
        ]);
        const au = new Map((auth.data?.users ?? []).map((u) => [u.id, u]));
        return json({
          users: (people ?? []).map((p) => ({
            ...p,
            sites: (access ?? []).filter((a) => a.user_id === p.id).map((a) => a.site),
            plan: (plans ?? []).find((x) => x.owner === p.id)?.data ?? null,
            sub: (subs ?? []).find((x) => x.user_id === p.id && x.status !== "none") ?? null,
            last_sign_in_at: au.get(p.id)?.last_sign_in_at ?? null,
            confirmed: !!au.get(p.id)?.email_confirmed_at,
          })),
          sites: (sites ?? []).map((s) => ({ id: s.id, owner: s.owner, name: s.name, domain: s.domain })),
        });
      }
      case "invite": {
        const email = String(b.email ?? "").trim().toLowerCase();
        if (!EMAIL.test(email)) return json({ error: "Enter a valid email address." }, 400);
        const fields = clean(b);
        const { data, error } = await sb.auth.admin.inviteUserByEmail(email, { data: { full_name: fields.full_name ?? "" }, redirectTo: site });
        if (error) return json({ error: /already/i.test(error.message) ? "Someone with that email already has an account." : error.message }, 400);
        const id = data.user.id;
        const { error: e2 } = await sb.from("profiles").update({ ...fields, invited_by: who.profile.id }).eq("id", id);
        if (e2) throw e2;
        await setAccess(id);
        return json({ ok: true, id });
      }
      case "update": {
        const id = String(b.id ?? "");
        const fields = clean(b);
        if (id === who.profile.id && fields.role && fields.role !== "admin") return json({ error: "You can’t remove your own admin role." }, 400);
        if (Object.keys(fields).length) { const { error } = await sb.from("profiles").update(fields).eq("id", id); if (error) throw error; }
        await setAccess(id);
        return json({ ok: true });
      }
      case "suspend": {
        const id = String(b.id ?? ""), on = !!b.on;
        if (id === who.profile.id) return json({ error: "You can’t suspend yourself." }, 400);
        const { error } = await sb.from("profiles").update({ status: on ? "suspended" : "active" }).eq("id", id);
        if (error) throw error;
        await sb.auth.admin.updateUserById(id, { ban_duration: on ? "876000h" : "none" });
        return json({ ok: true });
      }
      case "resend": {
        const id = String(b.id ?? "");
        const { data: u } = await sb.auth.admin.getUserById(id);
        if (!u?.user?.email) return json({ error: "No email on file." }, 400);
        const r = u.user.email_confirmed_at
          ? await sb.auth.resetPasswordForEmail(u.user.email, { redirectTo: site })
          : await sb.auth.admin.inviteUserByEmail(u.user.email, { redirectTo: site });
        if (r.error) throw r.error;
        return json({ ok: true, kind: u.user.email_confirmed_at ? "reset" : "invite" });
      }
      case "remove": {
        const id = String(b.id ?? "");
        if (id === who.profile.id) return json({ error: "You can’t remove yourself." }, 400);
        if (await byCard(id)) return json({ error: "They still have a card subscription, so they’d keep being charged. Cancel it in Stripe first, then remove them." }, 400);
        // Scheduled rank checks would carry on costing money after they've gone
        if ((await trimSchedules(sb, id, 0)).left > 0) return json({ error: "Couldn’t stop their scheduled rank checks. Try again in a minute." }, 502);
        const { error } = await sb.auth.admin.deleteUser(id);
        if (error) throw error;
        return json({ ok: true });
      }
      default:
        return json({ error: "Unknown action" }, 400);
    }
  } catch (e) {
    return json({ error: (e as Error).message || "Something went wrong" }, 400);
  }
});
