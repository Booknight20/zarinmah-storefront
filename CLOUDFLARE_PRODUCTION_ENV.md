# Cloudflare Production environment contract

This file describes the runtime bindings required by the isolated Production branch. It does not contain secret values.

## Required bindings

| Variable | Production value / purpose | Visibility |
|---|---|---|
| `ZARINMAH_DEPLOYMENT_ENV` | Exact string `production` | Non-secret |
| `SUPABASE_URL` | Exact Production project URL: `https://eooxmhhfgrofbszxhqsh.supabase.co` | Non-secret |
| `PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Production publishable key | Public publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | Production service-role credential | Secret; server runtime only |

The shared resolver in `functions/_shared/supabase-env.js` refuses startup/API execution if the deployment mode and project URL do not match one of the explicit allowlisted pairs.

## Staging isolation

- Preview remains on its existing Staging project and branch. This Production branch does not change Preview settings.
- A Production deployment must never be attached to a Preview Supabase project.
- A Staging deployment must use `ZARINMAH_DEPLOYMENT_ENV=staging` and the Staging URL.
- No environment may fall back to another project when a variable is missing or mismatched.

## Secret handling

- Never place the service-role key in browser code, `public-config.js`, client-side configuration, source control, build arguments, or logs.
- The public config endpoint returns only the Supabase URL, publishable key, and deployment mode.
- Set values in the Cloudflare Pages project environment settings, not in this file or Git.
- Use separate Cloudflare project bindings for Production and Preview. Do not copy secret values between them.

## Not yet configured

No separate Cloudflare Production Pages project has been created and no Production Cloudflare variables have been written. The Production database migration is still draft-only and requires a separate explicit approval before execution.
