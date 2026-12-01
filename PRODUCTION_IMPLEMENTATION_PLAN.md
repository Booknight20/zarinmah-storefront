# Production implementation plan (reviewed, not applied)

Date: 2026-12-01
Target branch: `migration/cloudflare-production-2026-12-01`

## Current decision

Do not deploy the current native Preview code to a Production Supabase project. Source inspection confirms the code is explicitly bound to Staging in multiple handlers, not merely through a single environment variable.

## Concrete source findings

- `functions/api/listings.js`: hardcodes the Staging project URL and rejects any other URL. Its profile query helper also directly uses the Staging constant.
- `functions/api/banners-native.js`: hardcodes and validates Staging; response metadata labels the source as Staging.
- `functions/api/profile-native.js`: hardcodes Staging and contains a special Staging-only email/mobile fallback.
- `functions/api/account-native.js`: hardcodes Staging and uses Staging-specific profile/listing field assumptions.
- `functions/api/listings-native.js`: explicitly rejects any non-Staging URL.
- `functions/api/public-config.js`: exposes public Supabase config only when the URL exactly matches Staging.
- `functions/api/market.js`: contains separate legacy market-history backend configuration and requires an independent review; it is not safe to assume it automatically follows the Supabase environment.
- `functions/api/listings-gateway.js`: transitional Vercel gateway; must not be used as a Production dependency without resolving the prior 402/401 and authentication issues.

## Required code architecture

Introduce one shared server-only environment resolver, used by every Supabase-backed handler:

- Require an explicit deployment mode such as `SUPABASE_ENV=staging` or `SUPABASE_ENV=production`.
- Enforce an exact allowlist:
  - staging -> `https://qijahxokldkaqmjinfvy.supabase.co`
  - production -> `https://eooxmhhfgrofbszxhqsh.supabase.co`
- Fail closed if mode and URL do not match, or if either is missing.
- Never fall back from one environment to the other.
- Keep `SUPABASE_SERVICE_ROLE_KEY` server-side only; never include it in public config or browser bundles.
- Public config may expose only the URL and publishable/anon key.
- Preserve Staging behavior, including the test-account exception, only in Staging mode.
- Remove any response labels that incorrectly claim all deployments are Staging, but include safe non-secret environment metadata for diagnostics.

## Database migration sequence

The Staging schema is newer than Production. The following must be delivered as separate reviewed migrations:

1. Additive columns to existing Production tables:
   - `profiles`: address, national_id, province, city, username, email.
   - `listings`: rejection_reason_code, rejection_reason_label, rejection_reason_text, rejected_at, payment_status, payment_order_id.
   - `purchase_requests`: seller_approved_at, expires_at, paid_at, rejection_reason_code, rejection_reason_label, rejection_reason_text.
2. Create new tables only after exact constraints, indexes, sequences/identity behavior, and foreign keys have been extracted from Staging:
   - site_visit_events
   - admin_audit_logs
   - purchase_access_payments
   - user_notifications
   - seller_payment_orders
   - seller_subscriptions
3. Create and review functions and triggers in dependency order. In particular, inspect every SECURITY DEFINER function body, set a safe search_path, verify explicit role checks, and grant EXECUTE only to the intended roles.
4. Add RLS policies after reviewing the exact policy expressions and checking them against Production's actual admin account and current records.
5. Verify storage buckets and object policies independently. Do not copy Staging objects or auth users into Production.
6. Apply migration only after a backup/restore point and explicit user approval; then verify the original Production records remain intact.

## Important risk identified in source

The Staging function `zarinmah_create_seller_listing(jsonb)` writes to the new seller-payment tables and performs owner/phone/profile/storage checks. It is SECURITY DEFINER. It must not be installed until its dependencies, ownership, search_path, execute grants, and RLS assumptions have been reviewed.

## Test matrix for the isolated Production deployment

- Public homepage and market prices
- Public banners
- Existing six Production listings and image URLs
- Login and profile load for the existing Production account
- Profile completion/update without duplicate profiles
- Listing creation and invoice/image ownership validation
- Purchase requests and seller approval/rejection/expiry
- Admin dashboard, member search, role checks and audit trail
- Payment orders and seller subscriptions (with payments disabled unless explicitly configured)
- Storage read/write and private invoice access
- Confirm browser payloads never contain service-role credentials
- Confirm Preview remains bound only to Staging

## Current safety boundary

This commit is documentation only. No Production database DDL/DML, auth settings, storage policies, Cloudflare settings, DNS, or deployment were changed.
