import * as listings from "../../functions/api/listings.js";
import * as market from "../../functions/api/market.js";
import * as news from "../../functions/api/news.js";
import * as listingsNative from "../../functions/api/listings-native.js";
import * as accountNative from "../../functions/api/account-native.js";
import * as profileNative from "../../functions/api/profile-native.js";
import * as bannersNative from "../../functions/api/banners-native.js";
import * as publicConfig from "../../functions/api/public-config.js";

// Keep the existing /api URLs so the current frontend needs no URL changes.
export const config = {
  path: [
    "/api/listings",
    "/api/market",
    "/api/news",
    "/api/listings-native",
    "/api/account-native",
    "/api/profile-native",
    "/api/banners-native",
    "/api/public-config"
  ]
};

const routes = new Map([
  ["/api/listings", listings],
  ["/api/market", market],
  ["/api/news", news],
  ["/api/account-native", accountNative],
  ["/api/profile-native", profileNative],
  ["/api/banners-native", bannersNative],
  ["/api/public-config", publicConfig]
]);

export default async function handler(request) {
  const pathname = new URL(request.url).pathname;
  const env = process.env;

  try {
    if (pathname === "/api/listings-native") {
      if (request.method === "OPTIONS") {
        return await listingsNative.onRequestOptions();
      }
      if (request.method === "GET") {
        return await listingsNative.onRequestGet({ env });
      }
      return new Response("Method Not Allowed", {
        status: 405,
        headers: { Allow: "GET, OPTIONS" }
      });
    }

    const route = routes.get(pathname);
    if (!route || typeof route.onRequest !== "function") {
      return Response.json({ ok: false, error: "API route not found." }, { status: 404 });
    }

    return await route.onRequest({ request, env });
  } catch (error) {
    console.error("ZarinMah Netlify API adapter error:", error);
    return Response.json(
      { ok: false, error: "در اجرای سرویس خطایی رخ داد. لطفاً دوباره تلاش کنید." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
