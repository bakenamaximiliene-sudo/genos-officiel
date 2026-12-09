# GENOS BUSINESS database

Dedicated Supabase project: `ddihidgnspsshkvvwyti` (EU West 1).

This project stores only business-domain records:
- Anime votes and rewards
- Premium plans and subscriptions
- Payment intents/transactions and webhook idempotency
- Boost orders
- Creator clubs, memberships, monetization and earnings
- Advertiser accounts, campaigns, placements and delivery events

The primary GENOS database remains the source of truth for accounts, profiles and social content. No primary records were copied, moved, or changed.

## Security model

All business tables have RLS enabled and direct `anon`/`authenticated` table grants revoked. Access is server-mediated. The server must validate the incoming GENOS PRIMARY access token with the primary project's Auth API before using the GENOS BUSINESS secret key. The secret key must never be sent to the browser or stored in a `VITE_*` variable.

## Required server environment

See `.env.genos-business.example`. Configure the values in Vercel for Production, Preview and Development as appropriate. The secret value must be copied from GENOS BUSINESS > Project Settings > API Keys > Secret key. Do not commit it.

## Important integration status

The database schema and server-side authentication bridge are prepared. Existing feature queries, payment provider callbacks (ViaziPay), vote lifecycle jobs and UI actions still need to be migrated/connected to this project in a reviewed follow-up. Do not switch production feature traffic until those integrations and end-to-end tests are complete.
