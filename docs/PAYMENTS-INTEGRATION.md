# GENOS payment provider integration

GENOS exposes a provider adapter contract so a payment method can be added without
rewriting checkout screens or the webhook endpoint.

## Current status

- ViaziPay anime-vote checkout and its Supabase Edge Functions are deployed.
- Premium checkout is now connected through the central GENOS payment order and entitlement tables.
- Boost, advertiser campaigns, Clubs and paid Studio services still require their product-specific order creation and fulfillment wiring.
- The generic provider registry and webhook route remain scaffolding for those products.
- The vote checkout uses server-side ViaziPay credentials and a per-order random
  callback URL secret; only a verified callback can fulfill a vote order.
- The Supabase payment tables and RPCs are already provisioned in the GENOS project.
- Do not put provider secrets in Git, client-side code, database rows, or logs.

## Webhook endpoint

Once a provider adapter is registered and the application is deployed, its endpoint is:

`POST /api/webhooks/payments/{provider}`

For example, the future ViaziPay endpoint would be
`POST /api/webhooks/payments/viazipay`. This is a route pattern, not a claim
that ViaziPay is integrated or that the endpoint is already deployed.

Configure the exact public URL shown by the deployed GENOS environment in the
provider dashboard. Select only payment lifecycle events required by the adapter.
The provider-specific adapter must verify the signature over the raw request body.

## Adding a provider

1. Create `src/lib/payments/providers/<provider>.server.ts` implementing
   `PaymentProvider` from `src/lib/payments/types.ts`.
2. Verify the provider's documented signature algorithm and timestamp/replay rules
   in `verifyWebhook`. Never assume every provider uses the same HMAC header.
3. Parse provider notifications into `NormalizedPaymentEvent`.
4. Implement `processVerifiedEvent` with persistent event-id deduplication and
   an atomic transaction that checks the pending GENOS order's reference, amount,
   currency and status before granting anything.
5. Register the adapter in `src/lib/payments/registry.server.ts` from a server-only
   module. Keep all SDK calls and secrets server-side.
6. Add the provider's documented API credentials and webhook signing secret to
   Lovable Secrets using the exact names required by that adapter. Never commit
   secret values or put them in a VITE_ variable.
7. Add tests for valid/invalid signatures, stale/replayed notifications, duplicate
   event IDs, wrong amount/currency/reference, and each supported payment status.

## Required persistence before real payments

Before enabling checkout, ask Lovable to create the payment/order tables and RLS
policies. At minimum, persist a unique GENOS order reference, provider reference,
expected amount in minor units, ISO currency, normalized status, provider event IDs
with a unique constraint, and timestamps. Fulfillment (Premium, Boost, etc.) and
the payment status transition must be committed atomically. Browser redirects are
display-only and must never activate a purchase.

## Security and operations

- Use a separate webhook secret per provider and environment (test/production).
- Verify the signature before parsing or acting on the payload.
- Enforce body-size limits and reject unknown providers.
- Make processing idempotent; return a retryable 5xx response if persistence fails.
- Do not log credentials, signatures, full payment payloads, or card data.
- Never collect or store raw card numbers or CVV in GENOS.


## GENOS Ad and Boost

The advertiser and creator interfaces save requests in the pending states
`pending_payment`. They do not activate promotions from a browser redirect.
A trusted provider adapter must verify a signed webhook, match the provider
reference, amount and currency to a pending GENOS order, deduplicate event IDs,
and only then set the campaign or boost to `active`. For a Movie Box boost,
the server must also set `starts_at` and `ends_at`.

The prepared database requirements are documented in
`docs/GENOS-ADS-BOOST-SUPABASE-SCHEMA.sql`. They are not yet applied to the
cloud database. The workspace currently has no Lovable credits available, so
the schema could not be provisioned during this change.

## Implemented: anime vote checkout

The following Supabase Edge Functions are deployed:

- `anime-vote-checkout` (JWT required): reads the signed-in user's country from
  `user_demographics`, applies the configured Africa/XAF or international/USD
  vote-pack price, creates a pending order, and calls
  `https://pay.small-deals.com/api/external/checkout`.
- `viazipay-anime-vote-webhook` (public callback): validates a 256-bit random
  per-order callback token (only its SHA-256 hash is stored), matches the merchant
  order, status, amount and currency, and calls the service-role-only fulfillment
  RPC. Failed/cancelled notifications never credit votes.
- The vote page displays the four packs and redirects to ViaziPay's hosted
  checkout, where the buyer selects Orange Money, MTN Mobile Money, ViaziPay
  Wallet or card.
- Free votes remain 11 per Africa/Douala calendar month; purchased credits persist
  and are consumed only after free votes.

ViaziPay's integration PDF documents HTTPS notifications and order-id
idempotency, but does not document a cryptographic signature for the unified
checkout callback. The current callback therefore uses a high-entropy secret
embedded in the per-order notification URL, plus strict order/amount/currency
matching and idempotent fulfillment. A provider-signed webhook or server-side
transaction-status verification endpoint would be preferable if ViaziPay supplies
one. Do not claim a live payment has been tested until a real low-value purchase
and its callback have both been verified.

The checkout documentation has a currency discrepancy: its parameter table lists
EUR/USD while its sample response and local payment sections use XAF. The
implementation sends XAF for African accounts and USD elsewhere; confirm that
the merchant account has both currencies enabled before broad production use.


## Central GENOS payments and Premium

The following database objects are provisioned in the live Supabase project:
- `genos_payment_orders`: one server-created order per purchase.
- `genos_payment_events`: unique provider event IDs for idempotent fulfillment.
- `genos_user_entitlements`: server-created entitlements with start/end dates.
- `fulfill_genos_payment(...)`: service-role-only function that validates order reference,
  amount and currency, then grants the Premium entitlement for supported Premium plans.

Supabase Edge Functions:
- `genos-premium-checkout` (JWT required): creates ViaziPay hosted checkout for
  Premium Africa 14 days (3 USD), weekly (10 USD) and monthly (15 USD).
- `viazipay-genos-webhook` (public callback): validates the per-order callback token,
  order, amount and currency before calling the fulfillment function.

The Premium page now starts checkout through this server function. This code has
been pushed to GitHub main. It has not yet been confirmed deployed by Lovable/Vercel,
and no real-money transaction has been performed. The generic fulfillment function
currently supports Premium plans only; it deliberately rejects other product types
until their activation logic is connected.


## Connected product checkout: Boost, Ads and Clubs

- `genos-product-checkout` (JWT required) handles the three product families.
- Boost: validates ownership and eligibility of the published video, duration 2–38 days, price USD 5–450, with a USD 10 minimum when duration is at least 7 days.
- Ads: derives the billing currency and CPM from the advertiser's saved profile country (Africa: 1,000 XAF/1,000 impressions; other countries: 2 USD/1,000 impressions), validates the budget and creates the campaign in `pending_payment`.
- Clubs: creation is 5 USD; renewal is 3 USD for two months. The existing creator eligibility gate remains 1,000 followers.
- The webhook changes the corresponding resource to active only after matching the pending order, amount, currency and callback token. Browser return URLs do not activate products.
- Frontend routes for `/boost/$contentId`, `/ads` and `/club` now invoke the checkout function. Current price labels were aligned with these values.
- No real ViaziPay transaction has yet been run. Verify with a low-value live purchase and check the matching order, provider callback, event record and resulting active entitlement/resource before announcing full production readiness.
