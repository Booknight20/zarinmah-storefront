import { publicSupabaseConfig } from "../_shared/supabase-env.js";

export async function onRequest({ env }) {
  let config;
  try { config = publicSupabaseConfig(env); } catch {
    return new Response("window.ZARINMAH_PUBLIC_CONFIG = null;", {
      status: 503,
      headers: {
        "Content-Type": "application/javascript; charset=utf-8",
        "Cache-Control": "no-store"
      }
    });
  }

  const payload = JSON.stringify({
    supabaseUrl: config.url,
    publishableKey: config.publishableKey,
    deploymentEnvironment: config.mode
  }).replace(/</g, "\\u003c");

  return new Response("window.ZARINMAH_PUBLIC_CONFIG = " + payload + ";", {
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });
}
