// Stripe -> Sheepdog SEO. The only thing that turns a paid plan on or off.
// Deployed with JWT checking off (Stripe can't sign in); every message must carry Stripe's signature instead.
// The message is only a signal: the subscription is read again from Stripe before anything is stored.
import Stripe from "npm:stripe@23.4.0";
import { admin } from "../_shared/auth.ts";
import { configOf, type Env, isLiveKey, stripe, stripeKey, sync } from "../_shared/billing.ts";

const crypto = Stripe.createSubtleCryptoProvider();
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  const sig = req.headers.get("stripe-signature");
  if (req.method !== "POST" || !sig) return reply({ error: "bad request" }, 400);
  const body = await req.text(), live = isLiveKey(stripeKey()), sb = admin();
  let event: Stripe.Event;
  try {
    const cfg = await configOf({ sb, live }) as { webhook_secret: string } | null;
    if (!cfg) return reply({ error: "not set up" }, 503);
    event = await Stripe.webhooks.constructEventAsync(body, sig, cfg.webhook_secret, undefined, crypto);
  } catch { return reply({ error: "invalid signature" }, 400); }
  try {
    const o = event.data.object as unknown as Record<string, unknown>;
    const id = event.type.startsWith("customer.subscription.") ? o.id
      : event.type === "checkout.session.completed" && o.mode === "subscription" ? (typeof o.subscription === "string" ? o.subscription : (o.subscription as { id: string } | null)?.id)
      : null;
    const result = typeof id === "string" ? await sync({ sb, live, stripe: stripe(), site: "" } as Env, id) : "nothing to do";
    return reply({ received: true, result });
  } catch (e) {
    console.error(event.id, event.type, e);
    return reply({ error: "handler error" }, 500); // Stripe tries again later
  }
});
