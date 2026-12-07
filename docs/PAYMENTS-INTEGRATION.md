# GENOS payment provider integration

GENOS exposes a provider adapter contract so a payment method can be added without
rewriting checkout screens or the webhook endpoint.

## Current status

- The provider registry and webhook route are scaffolding only.
- No payment provider is registered or enabled by default.
- No payment is initiated, confirmed, refunded, or fulfilled by this scaffolding.
- The database schema and policies are Lovable-managed. Do not add or edit
  `drizzle/` or `supabase/migrations/` manually; request schema changes in Lovable.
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

No ViaziPay adapter is registered. ViaziPay advertises REST API and automatic
payment notifications, but its public pages do not expose the technical
request/response and signature contract needed to implement a safe adapter.
Do not activate paid promotions until ViaziPay supplies its merchant API
documentation, test credentials and webhook signing details.
