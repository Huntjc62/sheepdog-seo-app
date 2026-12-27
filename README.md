# Sheepdog SEO

Sheepdog Marketing's SEO tracker as a standalone web app. Sign-in and user accounts run through **Supabase**. Data comes from **OpenSEO**.

- **Sign in** by email and password, with "forgot password" and email invites.
- **Admins** add people, choose their role, switch individual permissions on or off, pick which websites each person can open, and set their plan.
- **The rules are enforced in the database** (Postgres row-level security), not just hidden in the screen. Someone who isn't allowed to see a website can't read its data, even with their own code.

## Roles and permissions

| | Admin | Manager | Editor | Viewer |
|---|:-:|:-:|:-:|:-:|
| Open websites | All | Ones they're given | Ones they're given | Ones they're given |
| Manage users, set plans, edit the demo | ✓ | | | |
| Use OpenSEO credits (rank checks, research, briefs, SERP, competitors) | ✓ | ✓ | – | – |
| Change account settings | ✓ | ✓ | – | – |
| Edit keywords, groups, notes | ✓ | ✓ | ✓ | – |
| Download reports and CSVs | ✓ | ✓ | ✓ | ✓ |
| Add websites | ✓ | ✓ | – | – |
| See plan and usage | ✓ | ✓ | – | – |

The ticks are each role's defaults. An admin can switch any permission on or off for one person, for example a Viewer client who may add their own websites. Each person can also be given **All websites** (including ones added later) or just the websites ticked for them. Anyone who adds a website can always open it.

What the database itself enforces:
- Who can read each website and its keywords, audits, SERP checks, research and briefs.
- Who can write to them.
- Adding websites.
- Plans: only an admin can change a plan.
- Roles and website access: only admins can change these.
- The demo: only admins can change it.
- Suspended people see nothing.
- There must always be at least one admin.

The OpenSEO gateway (`supabase/functions/openseo`) enforces **credit spending**: it checks permission and website access before any paid call.

**Change account settings** is enforced by the screen only. Keyword notes and groups are stored on the website's own record, so the database can't separate them from settings.

## What's in this repository

```
web/                    Everything that's hosted (no build step on Vercel)
  index.html, features.html, pricing.html, faq.html, contact.html
                        The public website, built by site/build.py: don't edit by hand
  app.html              The app, served at /app. Built from app/src: don't edit by hand
site/                   The website's source: pages (build.py), site.css, site.js, img/
  config.js             Your Supabase address and public (anon) key
  sd-auth.js            Sign-in screen, and the bridge between the app and Supabase
  vendor/               supabase-js 2.121.0 (MIT)
supabase/
  migrations/           Tables, security rules and the first-admin rule
  functions/admin-users Invite, edit, suspend and remove people (admins only)
  functions/openseo     Forwards OpenSEO calls using your OpenSEO key, after checking permissions
app/src/                The app's source. Rebuild with: cd app && python3 src/build.py web
site/build.py           Rebuilds the website: python3 site/build.py
seed/demo/              The Heritage Healthcare demo (305 records)
scripts/import-seed.mjs Loads the demo into Supabase
tests/sql/              Security-rule tests (30 checks) against a local Postgres
```

## Setting it up

Your Supabase project is `lnketpnkguznaunwiyqt`. It's already filled in `web/config.js`.

### 1. Create the database

In Supabase, go to **SQL Editor → New query**. Paste in all of `supabase/migrations/20261222000000_init.sql`, then press **Run**.

### 2. Add your public key

In Supabase, go to **Project Settings → API**. Copy the **anon public** key into `web/config.js` in place of `YOUR_SUPABASE_ANON_KEY`, then commit the change.

Never put the **service_role** key in this file or anywhere in this repository.

### 3. Deploy the two server functions

This needs the Supabase command-line tool (`npm i -g supabase`). From this folder:

```bash
supabase login
```

```bash
supabase link --project-ref lnketpnkguznaunwiyqt
```

```bash
supabase functions deploy admin-users
```

```bash
supabase functions deploy openseo
```

Then set the function secrets in **Edge Functions → Secrets** in the dashboard:

| Secret | Value |
|---|---|
| `SITE_URL` | Your app's web address once it's hosted, e.g. `https://seo.sheepdogmarketing.co.uk`. Invite emails link here. |
| `OPENSEO_MCP_URL` | Your OpenSEO server address |
| `OPENSEO_TOKEN` | An OpenSEO access token for your account |
| `ALLOWED_ORIGIN` | Optional: your app's address, so only it can call the functions |

`SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are provided to functions automatically.

> **OpenSEO:** the gateway uses OpenSEO's hosted MCP server, `https://app.openseo.so/mcp`, with a personal API key from OpenSEO's Settings → API keys (starts with `oseo_`). Tested live on 22 Dec 2026.

### 4. Sign-in settings

Go to **Authentication → URL Configuration**:
- Set the **Site URL** to your app's address.
- Add the same address to **Redirect URLs**.

### 5. Become the admin

1. In Supabase, go to **Authentication → Users → Add user → Create new user**. Enter your email and a password, and tick **Auto confirm user**. The very first account automatically becomes the admin.
2. Straight after, turn off **Allow new users to sign up** under **Authentication → Sign In / Providers**. Otherwise anyone who finds your Supabase address could create an account. From then on, only people you invite from the **Users** page can get in.

The app has no sign-up form. Everyone else joins by invite.

### 6. Load the demo

On your own computer, from this folder:

```bash
SUPABASE_URL=https://lnketpnkguznaunwiyqt.supabase.co SUPABASE_SERVICE_ROLE_KEY=paste-it-here node scripts/import-seed.mjs
```

### 7. Host it

**Vercel:** import this repository. `vercel.json` already tells it to serve the `web` folder. There's no build step.

Any static host works the same way: serve the `web` folder.

## Adding people

Go to **Users → Add user** and enter their name and email. Choose a role, then adjust permissions if needed. Tick the websites they may open and set their plan.

They'll get an email invite to choose a password. From a person's row you can also:
- Resend the invite or send a password reset.
- Suspend or restore their access.
- Remove them.

## Changing the app

Edit the files in `app/src`, then rebuild:

```bash
cd app && python3 src/build.py web
```

This writes `web/index.html`. Running `python3 src/build.py` without `web` builds the Claude page version instead.

## Usage limits

Plan allowances are enforced on the server, not just in the browser. For every paid check, the `openseo` function takes the usage from the person's allowance first (`supabase/functions/_shared/usage.ts`), makes the call, and gives the usage back if it failed. The record lives in the `usage_*` tables, which people can't write to. Admins are counted but never blocked.

If you change an allowance, change it in `app/src/tiers.js`, `app/src/oseo2.js` **and** `supabase/functions/_shared/usage.ts`, then redeploy the function. `tests/gateway/usage.test.mjs` fails if they don't match. Apply `20261227000000_usage_ledger.sql` before deploying the function.

## Card payments (Stripe)

Built like the Sheepdog Marketing Hub: Stripe Checkout to subscribe, Stripe's billing portal for cards, invoices and cancelling, and a signed webhook that sets the plan. Both products can share one Stripe account. Everything made here is marked `app=sheepdog-seo`, with price lookup keys starting `seo_`, and its own portal settings.

1. In Supabase, go to **Edge Functions → Secrets** and add `STRIPE_SECRET_KEY` (a test key, `sk_test_...`, first).
2. Sign in to the app as an admin, open **Plans** and press **Set up Stripe**. It makes the products, prices, portal settings and webhook. It's safe to run again.
3. On **Users**, set someone's "How they pay" to **By card**. Their paid checks stay paused until they subscribe on their Plans page.
4. Try it with card `4242 4242 4242 4242`. To go live, swap the secret for your `sk_live_...` key and press **Set up Stripe** again.

`stripe-webhook` must be deployed with JWT checking **off**; the other functions keep it on. Prices are in `app/src/tiers.js`, `site/build.py` and `supabase/functions/_shared/billing.ts`: change all three, then run set-up again.

**Sharing the account with the Hub:** Stripe sends every subscription update to both products. This one ignores the Hub's. The Hub's webhook must also ignore subscriptions marked `app=sheepdog-seo`, or it will answer them with errors.

## Legal pages

The privacy policy, terms and cookie notice are in `site/legal.py`. Fill in your business details in `site/business.json`, then run `python3 site/build.py`. When you change the terms, change the date there and `TERMS_VERSION` in `_shared/billing.ts`.

## Testing the security rules

You need PostgreSQL 16 running locally (see `tests/sql/run.sh` for the socket and port). Then:

```bash
tests/sql/run.sh
node --experimental-strip-types tests/gateway/usage.test.mjs
stripe-mock -http-port 12111 &   # github.com/stripe/stripe-mock
deno test -A tests/gateway/billing.test.ts
```

## Notes

- The app keeps nothing in the browser between visits. Everything is saved in Supabase, so a shared computer doesn't show the last person's websites.
- Prices exclude VAT (not VAT-registered).
