// Card payments, set up the same way as the Sheepdog Marketing Hub: Stripe Checkout to start,
// Stripe's billing portal for cards, invoices and cancelling, and a webhook that sets the plan.
// Both products share one Stripe account, so everything made here is marked app=sheepdog-seo,
// and subscriptions without that mark are ignored.
import Stripe from "npm:stripe@23.4.0";
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { capsFor } from "./usage.ts";
import { callTool } from "./openseo.ts";

export const APP = "sheepdog-seo";
export const TERMS_VERSION = "2026-12-28"; // the date on the Terms of Service page
export type Billing = "monthly" | "yearly";
export type Plan = "starter" | "growth" | "enterprise";
// Pounds a month; yearly is 10 x monthly. Matches app/src/tiers.js and site/build.py.
export const PRODUCTS: Record<Plan | "extra", { name: string; price: number; desc: string }> = {
  starter: { name: "Starter", price: 79, desc: "1 website, 100 keywords" },
  growth: { name: "Growth", price: 129, desc: "2 websites, 1,000 keywords on each" },
  enterprise: { name: "Enterprise", price: 199, desc: "5 websites, 5,000 keywords on each" },
  extra: { name: "Extra website", price: 45, desc: "One more website on any plan" },
};
export const PLAN_IDS: Plan[] = ["starter", "growth", "enterprise"];
const BILLINGS: Billing[] = ["monthly", "yearly"];
export const lookupKey = (item: string, b: Billing) => `seo_${item}_${b}`;

// Still a customer (the plan is on while Stripe retries a failed card)
const PAID_UP = ["active", "trialing", "past_due"];
// Has a subscription that must be changed or fixed, not replaced by a second one
const OPEN = [...PAID_UP, "unpaid", "paused"];
export const isOpen = (status?: string | null) => OPEN.includes(status ?? "");

/** A problem worth showing to the person as it is. */
export class Oops extends Error {}

export function stripeKey() {
  return Deno.env.get("STRIPE_SECRET_KEY") || Deno.env.get("Stripe Secret Key") || "";
}
export const isLiveKey = (k: string) => /^(sk|rk)_live_/.test(k);
let client: Stripe | undefined;
export function stripe(): Stripe {
  const key = stripeKey();
  if (!key) throw new Oops("Card payments aren’t switched on yet.");
  // The library pins its own Stripe API version, so dashboard changes can't alter how this behaves
  return client ??= new Stripe(key, { httpClient: Stripe.createFetchHttpClient(), maxNetworkRetries: 2 });
}

type Row = {
  user_id: string; live: boolean; customer_id: string; subscription_id: string | null; plan: Plan | null; extra: number;
  billing: Billing | null; status: string; current_period_end: string | null; ends_at: string | null;
};
export type Env = { sb: SupabaseClient; stripe: Stripe; live: boolean; site: string };

const must = async <T>(q: PromiseLike<{ data: T; error: { message: string } | null }>): Promise<T> => {
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return data;
};
const idOf = (x: string | { id: string } | null | undefined) => (typeof x === "string" ? x : x?.id ?? "");
const iso = (s?: number | null) => (s ? new Date(s * 1000).toISOString() : null);
export const configOf = (e: Pick<Env, "sb" | "live">) =>
  must(e.sb.from("billing_config").select("*").eq("mode", e.live ? "live" : "test").maybeSingle());
/** Their billing record, unless it belongs to the other Stripe mode (test records stop counting once you go live). */
export async function rowOf(e: Pick<Env, "sb" | "live">, user: string): Promise<Row | null> {
  const r = await must(e.sb.from("subscriptions").select("*").eq("user_id", user).maybeSingle()) as Row | null;
  return r && r.live === e.live ? r : null;
}
const planDoc = async (e: Env, user: string) =>
  ((await must(e.sb.from("docs").select("data").eq("col", "priv").eq("id", "s_plan").eq("owner", user).maybeSingle())) as { data: Record<string, unknown> } | null)?.data ?? {};

async function priceId(e: Env, item: string, b: Billing) {
  const { data } = await e.stripe.prices.list({ lookup_keys: [lookupKey(item, b)], active: true, limit: 1 });
  if (!data.length) throw new Error(`No active Stripe price ${lookupKey(item, b)}: run Set up Stripe`);
  return data[0].id;
}
export function choice(b: Record<string, unknown>) {
  const plan = b.plan as Plan, billing = (b.billing ?? "monthly") as Billing, extra = Number(b.extra ?? 0);
  if (!PLAN_IDS.includes(plan)) throw new Oops("Choose a plan.");
  if (!BILLINGS.includes(billing)) throw new Oops("Choose monthly or yearly.");
  if (!Number.isInteger(extra) || extra < 0 || extra > 50) throw new Oops("Extra websites must be between 0 and 50.");
  return { plan, billing, extra };
}

// ---------- starting ----------
export async function checkout(e: Env, who: { id: string; email: string }, want: ReturnType<typeof choice>) {
  if (!await configOf(e)) throw new Oops("Card payments aren’t switched on yet.");
  const doc = await planDoc(e, who.id);
  if (doc.comp === true) throw new Oops("Your account is free of charge, so there’s nothing to pay.");
  if (doc.bill !== "card") throw new Oops("Your account isn’t set up to pay by card. Ask Sheepdog Marketing to switch it on.");
  const row = await rowOf(e, who.id);
  if (row && isOpen(row.status)) throw new Oops("You already have a subscription. Change it from the Plans page.");

  let customer = row?.customer_id;
  if (!customer) {
    // The idempotency key gives one Stripe customer per person, even if two requests race
    const c = await e.stripe.customers.create({ email: who.email, metadata: { app: APP, seo_user: who.id } }, { idempotencyKey: `seo-customer-${who.id}` });
    customer = c.id;
    await must(e.sb.from("subscriptions").upsert({
      user_id: who.id, live: e.live, customer_id: customer, subscription_id: null, plan: null, extra: 0, billing: null,
      status: "none", current_period_end: null, ends_at: null, updated_at: new Date().toISOString(),
    }));
  } else {
    // Paid in another tab a moment ago, before the webhook arrived? Don't sell it twice.
    if (await refresh(e, who.id)) throw new Oops("You already have a subscription. Refresh the page to see it.");
  }
  const line_items = [{ price: await priceId(e, want.plan, want.billing), quantity: 1 }];
  if (want.extra) line_items.push({ price: await priceId(e, "extra", want.billing), quantity: want.extra });
  const back = `${e.site}/app`, hour = Math.floor(Date.now() / 36e5);
  const s = await e.stripe.checkout.sessions.create({
    mode: "subscription", customer, client_reference_id: who.id, line_items,
    subscription_data: { metadata: { app: APP, seo_user: who.id, terms: TERMS_VERSION }, billing_mode: { type: "flexible" } },
    allow_promotion_codes: true,
    custom_text: { submit: { message: `Your subscription renews automatically until you cancel. By starting it you agree to our Terms of Service (${e.site}/terms) and Privacy Policy (${e.site}/privacy).` } },
    success_url: `${back}?checkout=success`, cancel_url: `${back}?checkout=cancelled`,
    // A double click gets the same payment page back, not a second subscription
  }, { idempotencyKey: `seo-checkout-${who.id}-${want.plan}-${want.extra}-${want.billing}-${customer}-${hour}` });
  return { url: s.url };
}

export async function portal(e: Env, user: string) {
  const row = await rowOf(e, user), cfg = await configOf(e) as { portal_id: string } | null;
  if (!row || !cfg) throw new Oops("There’s no billing account yet. Start a subscription first.");
  const p = await e.stripe.billingPortal.sessions.create({ customer: row.customer_id, configuration: cfg.portal_id, return_url: `${e.site}/app?billing=back` });
  return { url: p.url };
}

// ---------- changing plan ----------
async function changeParams(e: Env, user: string, want: ReturnType<typeof choice>) {
  const row = await rowOf(e, user);
  if (!row?.subscription_id || !isOpen(row.status)) throw new Oops("You don’t have a subscription to change yet.");
  const s = await e.stripe.subscriptions.retrieve(row.subscription_id);
  if (s.metadata?.app !== APP || idOf(s.customer) !== row.customer_id) throw new Error(`Subscription ${s.id} doesn't belong to ${user}`);
  if (!["active", "trialing"].includes(s.status)) throw new Oops("Your last payment didn’t go through. Update your card first, then change your plan.");
  if (s.cancel_at_period_end || s.cancel_at) throw new Oops("Your subscription is set to end. Turn it back on under “Manage billing”, then change your plan.");
  if (s.pending_update) throw new Oops("Your last change is still waiting for payment. Finish that first.");
  const now = read(s);
  if (now.plan === want.plan && now.extra === want.extra && now.billing === want.billing) throw new Oops("That’s the plan you’re already on.");
  const main = s.items.data.find((i) => i.price.metadata?.item !== "extra"), ex = s.items.data.find((i) => i.price.metadata?.item === "extra");
  const items: Stripe.SubscriptionUpdateParams.Item[] = [{ ...(main ? { id: main.id } : {}), price: await priceId(e, want.plan, want.billing), quantity: 1 }];
  if (want.extra) items.push({ ...(ex ? { id: ex.id } : {}), price: await priceId(e, "extra", want.billing), quantity: want.extra });
  else if (ex) items.push({ id: ex.id, deleted: true });
  return { row, s, items };
}
/** What changing would cost today, without changing anything. Returns pence; negative means credit towards the next bills. */
export async function preview(e: Env, user: string, want: ReturnType<typeof choice>) {
  const { row, s, items } = await changeParams(e, user, want), at = Math.floor(Date.now() / 1000);
  const inv = await e.stripe.invoices.createPreview({
    customer: row.customer_id, subscription: s.id,
    subscription_details: { items, proration_behavior: "always_invoice", proration_date: at },
  });
  return { due: inv.amount_due, total: inv.total, at };
}
export async function change(e: Env, user: string, want: ReturnType<typeof choice>, at: unknown) {
  const { s, items } = await changeParams(e, user, want), now = Math.floor(Date.now() / 1000);
  // Charge the price they were shown, if they were shown it in the last half hour
  const date = Number.isInteger(at) && (at as number) <= now && (at as number) > now - 1800 ? at as number : now;
  const u = await e.stripe.subscriptions.update(s.id, {
    items, proration_behavior: "always_invoice", proration_date: date,
    payment_behavior: "pending_if_incomplete", // a dearer plan only starts once its payment has gone through
    expand: ["latest_invoice"],
  }, { idempotencyKey: `seo-change-${s.id}-${want.plan}-${want.extra}-${want.billing}-${date}` });
  await sync(e, s.id);
  const inv = u.latest_invoice as Stripe.Invoice | null;
  return u.pending_update ? { ok: false, pay_url: inv?.hosted_invoice_url ?? null } : { ok: true };
}

// ---------- Stripe -> plan ----------
function read(s: Stripe.Subscription) {
  let plan: Plan | null = null, extra = 0, billing: Billing = "monthly";
  for (const i of s.items.data) {
    const item = i.price.metadata?.item;
    if (item === "extra") extra = Math.min(50, i.quantity ?? 0);
    else if (PLAN_IDS.includes(item as Plan)) { plan = item as Plan; billing = i.price.recurring?.interval === "year" ? "yearly" : "monthly"; }
  }
  return { plan, extra, billing, end: iso(s.items.data[0]?.current_period_end) };
}
/** Reads the subscription as it is in Stripe now and stores that, so late, repeated or out-of-order events do no harm. */
export async function sync(e: Env, subscriptionId: string): Promise<string> {
  const s = await e.stripe.subscriptions.retrieve(subscriptionId);
  if (s.metadata?.app !== APP) return "not ours"; // for example, a Marketing Hub membership
  const user = s.metadata.seo_user ?? "";
  const row = /^[0-9a-f-]{36}$/i.test(user) ? await rowOf(e, user) : null;
  if (!row) { console.error(`Subscription ${s.id}: no billing record for ${user}`); return "no account"; }
  if (row.customer_id !== idOf(s.customer)) { console.error(`Subscription ${s.id} is for another customer than ${user}'s`); return "mismatch"; }
  // An old, finished subscription must not replace a newer one
  if (row.subscription_id && row.subscription_id !== s.id && !isOpen(s.status) && isOpen(row.status)) return "older";
  const r = read(s), paid = PAID_UP.includes(s.status);
  if (paid && !r.plan) throw new Error(`Subscription ${s.id} has no Sheepdog SEO plan on it`);
  await must(e.sb.from("subscriptions").update({
    subscription_id: s.id, plan: r.plan, extra: r.extra, billing: r.billing, status: s.status, current_period_end: r.end,
    ends_at: s.cancel_at_period_end ? r.end : iso(s.cancel_at), terms_version: s.metadata.terms ?? null, updated_at: new Date().toISOString(),
  }).eq("user_id", user));
  const doc = await planDoc(e, user);
  if (paid) await must(e.sb.rpc("plan_patch", { p_user: user, p_patch: { plan: r.plan, extra: r.extra, comp: false, bill: "card", due: false, at: Date.now() } }));
  // If you've since moved them to invoices or no charge, an ended card subscription changes nothing
  else if (doc.bill === "card" && doc.comp !== true) await must(e.sb.rpc("plan_patch", { p_user: user, p_patch: { due: true, at: Date.now() } }));
  else return "ended";
  await trimSchedules(e.sb, user, paid ? capsFor({ plan: r.plan, extra: r.extra }).data : 0);
  return paid ? "paid" : "due";
}
/** Looks in Stripe for their subscription, in case a webhook is late or was missed. True if one is open. */
export async function refresh(e: Env, user: string) {
  const row = await rowOf(e, user);
  if (!row) return false;
  const { data } = await e.stripe.subscriptions.list({ customer: row.customer_id, status: "all", limit: 20 });
  const ours = data.filter((s) => s.metadata?.app === APP);
  const s = ours.find((x) => isOpen(x.status)) ?? ours[0];
  if (s) await sync(e, s.id);
  return !!s && isOpen(s.status);
}
/** Scheduled rank checks cost money every month, so stop the biggest ones until the rest fit the allowance. */
export async function trimSchedules(sb: SupabaseClient, user: string, cap: number, call: typeof callTool = callTool) {
  const list = await must(sb.from("usage_trackers").select("tracker_id,project_id,monthly").eq("user_id", user).order("monthly", { ascending: false })) as { tracker_id: string; project_id: string; monthly: number }[];
  let sum = list.reduce((n, t) => n + t.monthly, 0), stopped = 0;
  for (const t of list) {
    if (sum <= cap) break;
    try {
      const r = await call("set_rank_tracker_schedule", { projectId: t.project_id, trackerId: t.tracker_id, scheduleInterval: "manual" });
      if (r?.ok === false) throw new Error(r.error);
      await must(sb.from("usage_trackers").delete().eq("tracker_id", t.tracker_id));
      sum -= t.monthly; stopped++;
    } catch (err) { console.error(`Couldn't stop tracker ${t.tracker_id}`, err); }
  }
  return { stopped, left: sum };
}

// ---------- one-click set-up (admins) ----------
const EVENTS: Stripe.WebhookEndpointCreateParams.EnabledEvent[] = [
  "checkout.session.completed", "customer.subscription.created", "customer.subscription.updated", "customer.subscription.deleted",
  "customer.subscription.paused", "customer.subscription.resumed", "customer.subscription.pending_update_applied", "customer.subscription.pending_update_expired",
];
/** Makes the products, prices, billing portal and webhook in Stripe. Safe to run again: it only adds what's missing. */
export async function setup(e: Env, webhookUrl: string) {
  const done: string[] = [], st = e.stripe;
  const mine = new Map<string, Stripe.Product>();
  for await (const p of st.products.list({ limit: 100, active: true })) if (p.metadata?.app === APP && p.metadata.item) mine.set(p.metadata.item, p);
  for (const [item, d] of Object.entries(PRODUCTS)) {
    const product = mine.get(item) ?? await st.products.create({ name: `Sheepdog SEO · ${d.name}`, description: d.desc, metadata: { app: APP, item } });
    if (!mine.has(item)) done.push(`Added ${d.name}`);
    for (const b of BILLINGS) {
      const key = lookupKey(item, b), amount = d.price * 100 * (b === "yearly" ? 10 : 1);
      const have = (await st.prices.list({ lookup_keys: [key], active: true, limit: 1 })).data[0];
      if (have && have.unit_amount === amount && idOf(have.product as string) === product.id) continue;
      // A changed price is a new price in Stripe; existing customers stay on the one they agreed to
      await st.prices.create({
        product: product.id, currency: "gbp", unit_amount: amount, recurring: { interval: b === "yearly" ? "year" : "month" },
        lookup_key: key, transfer_lookup_key: true, metadata: { app: APP, item },
      });
      done.push(`${d.name}: £${amount / 100} a ${b === "yearly" ? "year" : "month"}`);
    }
  }
  const cfg = await configOf(e) as { webhook_id: string; webhook_secret: string; portal_id: string } | null;
  const settings: Stripe.BillingPortal.ConfigurationCreateParams = {
    business_profile: { headline: "Manage your Sheepdog SEO subscription", privacy_policy_url: `${e.site}/privacy`, terms_of_service_url: `${e.site}/terms` },
    // Plans are changed in the app (Stripe's portal can't change a plan that has extra websites on it)
    features: {
      payment_method_update: { enabled: true }, invoice_history: { enabled: true },
      customer_update: { enabled: true, allowed_updates: ["name", "address", "email", "tax_id"] },
      subscription_cancel: { enabled: true, mode: "at_period_end" }, subscription_update: { enabled: false },
    },
    metadata: { app: APP },
  };
  // Its own settings, so the Marketing Hub's portal isn't touched
  const pc = cfg?.portal_id ? await st.billingPortal.configurations.update(cfg.portal_id, settings as Stripe.BillingPortal.ConfigurationUpdateParams) : await st.billingPortal.configurations.create(settings);
  let hook = { id: cfg?.webhook_id ?? "", secret: cfg?.webhook_secret ?? "" };
  const ends = (await st.webhookEndpoints.list({ limit: 100 })).data.filter((w) => w.url === webhookUrl);
  const kept = ends.find((w) => w.id === hook.id);
  if (kept) await st.webhookEndpoints.update(kept.id, { enabled_events: EVENTS, disabled: false });
  else {
    const w = await st.webhookEndpoints.create({ url: webhookUrl, enabled_events: EVENTS, description: "Sheepdog SEO", metadata: { app: APP } });
    if (!w.secret) throw new Error("Stripe didn’t return a webhook secret");
    hook = { id: w.id, secret: w.secret }; done.push("Connected Stripe’s updates");
  }
  await must(e.sb.from("billing_config").upsert({ mode: e.live ? "live" : "test", webhook_id: hook.id, webhook_secret: hook.secret, portal_id: pc.id, updated_at: new Date().toISOString() }));
  // Left over from an earlier set-up whose secret we no longer have
  for (const w of ends) if (w.id !== hook.id) await st.webhookEndpoints.del(w.id);
  return done;
}
