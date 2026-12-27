# Reseller profit

Phone app (Android and iPhone) for people who buy and resell on Wallapop and Vinted.
It records stock, sales and real profit. Spanish and English. "Reseller profit" is a working name.

## Parts

- `src/app`: the screens (Expo Router)
- `src/lib`: calculations, texts, secure login storage, database calls
- `supabase/migrations`: database tables and access rules
- `supabase/functions/subscription-webhook`: receives payment events from RevenueCat
- `supabase/tests`: tests that try to break the access rules
- `tests`: calculation and payment event tests

## Run

1. `npm install`
2. Copy `.env.example` to `.env` and fill in the two values from the Supabase project.
3. `npm start`

Checks: `npm run typecheck`, `npm test`, `npm run test:db` (needs PostgreSQL 16).

## Security rules to keep

- Never put the Supabase `service_role` / secret key in the app, in `.env` or in Git.
- Every new table needs row level security and its own tests before use.
- Only the payment webhook may change a plan.
- Photos stay in the private `photos` bucket, one folder per user.

## Before launch

- [x] Create the Supabase project (EU region) and apply the migration
- [ ] Turn on daily backups (paid Supabase plan) and two-step login for the owner
- [ ] Email: own SMTP sender first (the free plan cannot edit email templates without it), then show `{{ .Token }}` in the "Magic link" and "Confirm sign up" templates so people receive a code. The phone app only accepts codes; the web test version also accepts the link
- [ ] Set `REVENUECAT_WEBHOOK_SECRET` (32+ random characters) and deploy the webhook
- [ ] Add the purchase screen (RevenueCat, Apple and Google products). RevenueCat user id = Supabase user id
- [ ] Test on real Android and iPhone devices: camera, app lock, sharing
- [ ] Error monitoring without personal data
- [ ] Final name, icon and bundle identifiers
- [ ] Privacy policy and terms (GDPR), reviewed by a professional
- [ ] Independent security test, and fix what it finds
- [ ] Known: `npm audit` reports a moderate `minimatch` issue inside Expo's build tools, not in the app's own code
