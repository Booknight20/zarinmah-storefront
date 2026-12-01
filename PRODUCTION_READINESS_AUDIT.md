# ZarinMah Production Readiness Audit

Date: 2026-12-01
Branch: migration/cloudflare-production-2026-12-01

## Scope and safety

This is a read-only comparison of Supabase Production (project ref `eooxmhhfgrofbszxhqsh`) and Staging (project ref `qijahxokldkaqmjinfvy`), plus source-code inspection. No production database schema, data, auth settings, storage, DNS, Cloudflare project, or deployment was changed.

Production was restored from INACTIVE and reached ACTIVE_HEALTHY before inspection.

## Existing Production data (SQL COUNT)

- auth.users: 1
- public.profiles: 1
- public.user_roles: 1
- public.listings: 6
- public.purchase_requests: 0
- public.activity_logs: 0
- public.zarinmah_banners: 2
- public.zarinmah_site_settings: 1

These records must be preserved. Staging data must not be copied over Production.

## Schema comparison

Production has 8 public tables; Staging has 14.

Tables present in Staging but absent from Production:
- site_visit_events
- admin_audit_logs
- purchase_access_payments
- user_notifications
- seller_payment_orders
- seller_subscriptions

Columns present in Staging but absent from Production:
- profiles: address, national_id, province, city, username, email
- listings: rejection_reason_code, rejection_reason_label, rejection_reason_text, rejected_at, payment_status, payment_order_id
- purchase_requests: seller_approved_at, expires_at, paid_at, rejection_reason_code, rejection_reason_label, rejection_reason_text

The Production migration history contains only `20261121104736_zarinmah_banners_slogans_market_history`; Staging has 13 migration entries. The repository branch currently contains only one SQL migration file, `20261129000100_expand_user_roles_for_managers.sql`, which is not a complete schema migration set.

## Database objects and security

Production currently has:
- View: public.public_listings
- Function: public.get_public_listings()
- No trigger returned by the public trigger inventory query.

Staging additionally has:
- private.zarinmah_is_admin()
- public.create_purchase_request_notifications()
- public.handle_new_auth_user()
- public.zarinmah_admin_dashboard_stats()
- public.zarinmah_admin_manage_seller_subscription(...)
- public.zarinmah_admin_review_seller_payment(...)
- public.zarinmah_admin_set_listing_status(...)
- public.zarinmah_admin_set_member_active(...)
- public.zarinmah_create_seller_listing(...)
- public.zarinmah_create_seller_package_order(...)
- public.zarinmah_owner_set_listing_status(...)
- public.zarinmah_submit_payment_receipt(...)
- purchase-request notification triggers on INSERT and UPDATE.

The policy inventory shows Production has only four public-table policies (published/sold listings, own profile, own role, active banners). Staging has additional owner/admin/manager policies, settings policies, and payment/subscription policies. Policies must be reviewed and migrated deliberately; blindly copying policies is unsafe.

Supabase advisors:
- Production warns that public.get_public_listings() is SECURITY DEFINER and executable by anon/authenticated, plus leaked-password protection disabled and two RLS initplan performance warnings.
- Staging has the same leaked-password warning and additional SECURITY DEFINER execute warnings, RLS initplan warnings, and multiple permissive policy performance warnings.
- Do not blindly copy SECURITY DEFINER functions or broad grants. Review function bodies, auth checks, search_path, and EXECUTE grants before any migration.

## Application code inspection

The current branch still hardcodes the Staging Supabase URL in:
- functions/api/listings.js
- functions/api/market.js
- functions/api/banners-native.js
- functions/api/profile-native.js
- functions/api/account-native.js
- functions/api/listings-native.js
- functions/api/public-config.js

Therefore this branch is currently Staging-only and is NOT safe to deploy against Production as-is. The production variant needs an explicit, fail-closed environment selector and per-deployment URL allowlist so Preview can never silently connect to Production and Production can never silently connect to Staging. Service-role credentials must remain server-side only.

## Next safe steps

1. Reconstruct and review the complete Staging migration set and relevant function definitions.
2. Prepare a reviewed, idempotent Production migration plan that preserves all existing Production rows and auth users.
3. Review SECURITY DEFINER bodies and privileges before transferring them.
4. Implement environment-isolated backend configuration in this branch only.
5. Create a separate Cloudflare Production Pages project and deploy to its temporary pages.dev address only after code and schema checks are ready.
6. Test sign-in, member profile, listing read/write, purchase requests, admin permissions, banners, market history, and storage on a non-public test surface.
7. Only after explicit user approval, plan the main-domain DNS cutover.

No database migration or production cutover has been performed.
