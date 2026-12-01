const PROJECTS = Object.freeze({
  staging: "https://qijahxokldkaqmjinfvy.supabase.co",
  production: "https://eooxmhhfgrofbszxhqsh.supabase.co",
});

/**
 * Resolve a Supabase project from an explicit deployment mode.
 * Never infer mode from URL and never fall back between environments.
 */
export function resolveSupabaseConfig(env = {}) {
  const mode = String(env.ZARINMAH_DEPLOYMENT_ENV || "").trim().toLowerCase();
  const url = String(env.SUPABASE_URL || "").trim().replace(/\/$/, "");
  const expected = PROJECTS[mode];
  if (!expected || url !== expected) {
    throw new Error("Supabase deployment environment is missing or does not match the approved project.");
  }
  const publishableKey = String(env.PUBLIC_SUPABASE_PUBLISHABLE_KEY || env.SUPABASE_PUBLISHABLE_KEY || "").trim();
  if (!publishableKey) throw new Error("Supabase publishable key is not configured.");
  return Object.freeze({ mode, url: expected, publishableKey });
}

export function publicSupabaseConfig(env = {}) {
  const config = resolveSupabaseConfig(env);
  return { mode: config.mode, url: config.url, publishableKey: config.publishableKey };
}
