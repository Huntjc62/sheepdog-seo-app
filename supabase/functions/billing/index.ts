// Sheepdog SEO: card payments for signed-in people.
// POST { action, ...fields } with the person's access token.
//   status                              -> { ready, mode, sub }
//   refresh                             -> the same, after checking with Stripe
//   checkout { plan, extra, billing }   -> { url } of Stripe's payment page
//   portal                              -> { url } of Stripe's billing portal (card, invoices, cancel)
//   preview { plan, extra, billing }    -> { due, total, at } in pence, changing nothing
//   change  { plan, extra, billing, at }-> { ok } or { pay_url } if the payment needs finishing
//   setup                               -> admins only: makes everything needed in Stripe
//
// Secrets (Supabase dashboard > Edge Functions > Secrets):
//   STRIPE_SECRET_KEY   your Stripe secret key: sk_test_... to try it out, sk_live_... to take real payments
import { admin, caller, cors, hasPerm, json } from "../_shared/auth.ts";
import { change, checkout, choice, configOf, type Env, isLiveKey, Oops, portal, preview, refresh, rowOf, setup, stripe, stripeKey } from "../_shared/billing.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const who = await caller(req);
  if ("error" in who) return who.error;
  const p = who.profile, isAdmin = p.role === "admin";
  if (!hasPerm(p, "see_plan")) return json({ error: "You don’t have permission to see billing." }, 403);
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return json({ error: "Bad request" }, 400); }

  const key = stripeKey(), live = isLiveKey(key), sb = admin();
  const status = async () => {
    const [cfg, r] = await Promise.all([key ? configOf({ sb, live }) : null, rowOf({ sb, live }, p.id)]);
    return {
      ready: !!cfg, ...(isAdmin ? { key: !!key } : {}), mode: live ? "live" : "test",
      sub: r && { plan: r.plan, extra: r.extra, billing: r.billing, status: r.status, renews: r.current_period_end, ends: r.ends_at },
    };
  };
  try {
    if (b.action === "status") return json(await status());
    let origin = "https://sheepdog-seo.vercel.app";
    try { origin = new URL(Deno.env.get("SITE_URL") ?? "").origin; } catch { /* keep the default */ }
    const e: Env = { sb, live, site: origin, stripe: stripe() };
    if (b.action === "setup") {
      if (!isAdmin) return json({ error: "Only admins can set up Stripe." }, 403);
      const done = await setup(e, `${Deno.env.get("SUPABASE_URL")}/functions/v1/stripe-webhook`);
      return json({ done, ...(await status()) });
    }
    if (isAdmin) return json({ error: "Admin accounts don’t pay by card." }, 400);
    switch (b.action) {
      case "refresh": await refresh(e, p.id); return json(await status());
      case "checkout": return json(await checkout(e, { id: p.id, email: p.email }, choice(b)));
      case "portal": return json(await portal(e, p.id));
      case "preview": return json(await preview(e, p.id, choice(b)));
      case "change": return json({ ...(await change(e, p.id, choice(b), b.at)), ...(await status()) });
      default: return json({ error: "Unknown action" }, 400);
    }
  } catch (err) {
    if (err instanceof Oops) return json({ error: err.message }, 400);
    console.error(b.action, err);
    // Admins setting up need Stripe's own words; customers get a plain message
    return json({ error: isAdmin ? `Stripe said: ${(err as Error).message}` : "Something went wrong with billing. Nothing has been changed. Please try again." }, 500);
  }
});
