# ZarinMah — Netlify Preview

This branch is an isolated hosting compatibility test. It does not change the
Cloudflare production branch, the production Supabase project, or DNS.

## What this preview changes

- Keeps the existing static storefront and its current `/api/*` URLs.
- Adds a Netlify Functions adapter that invokes the existing API handlers.
- Publishes only `index.html` and `logo-zarinmah.webp` from the repository root.
  The `api/`, `functions/`, `supabase/`, and repository documentation folders
  are not copied into the public static deploy.
- Does not modify existing Cloudflare handlers or Supabase schema.

## Netlify site configuration

Connect this repository to a new Netlify site and select branch
`migration/netlify-preview-2026-12-14`.

The repository's `netlify.toml` supplies the build command, publish directory,
Node 20 runtime, and Functions directory.

## Required environment variables

Set these in the Netlify site UI with the **Functions** scope. For this preview,
use the Staging Supabase project only:

- `ZARINMAH_DEPLOYMENT_ENV=staging`
- `SUPABASE_URL=https://qijahxokldkaqmjinfvy.supabase.co`
- `PUBLIC_SUPABASE_PUBLISHABLE_KEY` (Staging publishable key)
- `SUPABASE_SERVICE_ROLE_KEY` (Staging service-role key; secret)

Optional:
- `TELEGRAM_BOT_TOKEN` if Telegram notifications are to be tested.

Never place service-role keys or bot tokens in source files, `netlify.toml`,
client-side variables, or chat messages. Do not configure Production credentials
for this preview.

## Important limits to test

Netlify synchronous Functions have a 60-second execution limit and a 6 MB
buffered request/response limit. Binary uploads incur Base64 overhead, so large
listing image uploads need explicit testing against the effective payload limit.

The legacy `/api/listings-gateway` endpoint is intentionally not routed here:
it has a fallback to an old Vercel URL. The current storefront does not reference
that endpoint in its HTML.

## Acceptance tests before any production decision

1. Homepage and logo load.
2. `/api/public-config` reports the Staging environment.
3. `/api/market` returns prices and market history.
4. `/api/listings-native` and `/api/listings` return listings.
5. Sign-in, profile read/update, listing creation/editing, image upload,
   banners, admin access, and Telegram notification behavior are tested.
6. Confirm the preview has no Production Supabase credentials and the main
   domain/DNS remain unchanged.

This is a compatibility preparation, not a production migration. No custom
domain should be attached until the preview is fully tested and explicitly
approved.
