/* Nexori Market API adapter.
 * Auth uses the existing Nexora Supabase project. The publishable key is public;
 * never put a Supabase service-role key or payment secret in this desktop client.
 */
(() => {
  "use strict";
  const SUPABASE_URL = "https://nsadcrfsgvhxbhufbawh.supabase.co";
  const SUPABASE_ANON_KEY = "sb_publishable_n2rJxMlQ5DyGDuJC5Mga4A_AyT8aX56";
  const EMAIL_REDIRECT = "https://nexora.gg/account/";
  const config = window.NEXORI_MARKET_CONFIG || {};
  const base = typeof config.apiBaseUrl === "string" ? config.apiBaseUrl.replace(/\/$/, "") : "";
  const commerceConfigured = /^https:\/\//i.test(base);
  let session = null;
  let restorePromise = null;

  class ApiError extends Error {
    constructor(message, status = 0, code = "API_ERROR") {
      super(message); this.name = "ApiError"; this.status = status; this.code = code;
    }
  }

  async function readPayload(response) {
    return response.status === 204 ? null : response.json().catch(() => null);
  }

  async function authRequest(path, options = {}) {
    const response = await fetch(SUPABASE_URL + "/auth/v1/" + path, {
      method: options.method || "GET",
      cache: "no-store",
      headers: {
        "apikey": SUPABASE_ANON_KEY,
        "Content-Type": "application/json",
        ...(options.accessToken ? { "Authorization": "Bearer " + options.accessToken } : {})
      },
      body: options.body ? JSON.stringify(options.body) : undefined
    });
    const payload = await readPayload(response);
    if (!response.ok) throw new ApiError(payload?.msg || payload?.message || payload?.error_description || "Supabase Auth request failed.", response.status, payload?.code || payload?.error || "AUTH_FAILED");
    return payload;
  }

  async function saveSession(payload) {
    if (!payload?.access_token || !payload?.refresh_token) return false;
    session = {
      access_token: payload.access_token,
      refresh_token: payload.refresh_token,
      expires_at: Date.now() + Math.max(60, Number(payload.expires_in) || 3600) * 1000
    };
    const stored = await window.nexoriMarket.saveAuthSession(session).catch(() => false);
    return Boolean(stored);
  }

  async function clearSession() {
    session = null;
    await window.nexoriMarket.clearAuthSession().catch(() => false);
  }

  async function restoreSession() {
    if (session && session.expires_at > Date.now() + 60000) return session;
    if (restorePromise) return restorePromise;
    restorePromise = (async () => {
      const saved = await window.nexoriMarket.loadAuthSession().catch(() => null);
      if (!saved?.refresh_token) return null;
      if (saved.expires_at > Date.now() + 60000) { session = saved; return session; }
      try {
        const refreshed = await authRequest("token?grant_type=refresh_token", { method: "POST", body: { refresh_token: saved.refresh_token } });
        await saveSession(refreshed);
        return session;
      } catch {
        await clearSession();
        return null;
      }
    })();
    try { return await restorePromise; } finally { restorePromise = null; }
  }

  async function profileFor(user) {
    const active = await restoreSession();
    if (!active) throw new ApiError("Please sign in again.", 401, "NOT_SIGNED_IN");
    const query = new URLSearchParams({ id: "eq." + user.id, select: "display_name,role,status,created_at" });
    const response = await fetch(SUPABASE_URL + "/rest/v1/profiles?" + query, {
      headers: { "apikey": SUPABASE_ANON_KEY, "Authorization": "Bearer " + active.access_token, "Accept": "application/json" },
      cache: "no-store"
    });
    const rows = await readPayload(response);
    if (!response.ok || !Array.isArray(rows) || !rows[0]) throw new ApiError("Could not load the Nexora account profile.", response.status, "PROFILE_UNAVAILABLE");
    return rows[0];
  }

  async function currentAccount() {
    const active = await restoreSession();
    if (!active) return null;
    try {
      const user = await authRequest("user", { accessToken: active.access_token });
      const profile = await profileFor(user);
      return { id: user.id, email: user.email, ...profile };
    } catch (error) {
      if (error.status === 401) await clearSession();
      throw error;
    }
  }

  async function request(path, options = {}) {
    if (!commerceConfigured) throw new ApiError("Commerce API is not configured yet.", 0, "API_NOT_CONFIGURED");
    const active = await restoreSession();
    if (!active) throw new ApiError("Please sign in first.", 401, "NOT_SIGNED_IN");
    const response = await fetch(base + path, {
      method: options.method || "GET",
      credentials: "omit",
      cache: "no-store",
      headers: { "Accept": "application/json", "Authorization": "Bearer " + active.access_token, ...(options.body ? { "Content-Type": "application/json" } : {}), ...(options.headers || {}) },
      body: options.body ? JSON.stringify(options.body) : undefined,
      signal: options.signal
    });
    const payload = await readPayload(response);
    if (!response.ok) throw new ApiError(payload?.message || "Market API request failed.", response.status, payload?.code || "REQUEST_FAILED");
    return payload;
  }

  const account = Object.freeze({
    isConfigured: () => true,
    signUp: async ({ email, password, displayName }) => {
      const redirect = encodeURIComponent(EMAIL_REDIRECT);
      const result = await authRequest("signup?redirect_to=" + redirect, {
        method: "POST",
        body: { email: String(email).trim().toLowerCase(), password, data: { display_name: String(displayName || "").trim().slice(0, 60) } }
      });
      if (result?.access_token) await saveSession(result);
      return { needsEmailConfirmation: !result?.access_token, email: result?.user?.email || email };
    },
    signIn: async ({ email, password }) => {
      const result = await authRequest("token?grant_type=password", {
        method: "POST",
        body: { email: String(email).trim().toLowerCase(), password }
      });
      await saveSession(result);
      return currentAccount();
    },
    signOut: async () => {
      const active = await restoreSession();
      if (active) await authRequest("logout", { method: "POST", accessToken: active.access_token }).catch(() => {});
      await clearSession();
      return true;
    },
    me: currentAccount
  });

  const licenses = Object.freeze({
    list: async () => {
      const active = await restoreSession();
      if (!active) throw new ApiError("Please sign in first.", 401, "NOT_SIGNED_IN");
      const response = await fetch(SUPABASE_URL + "/rest/v1/rpc/market_my_licenses", {
        method: "POST",
        headers: { "apikey": SUPABASE_ANON_KEY, "Authorization": "Bearer " + active.access_token, "Content-Type": "application/json" },
        body: "{}",
        cache: "no-store"
      });
      const payload = await readPayload(response);
      if (!response.ok) throw new ApiError(payload?.message || payload?.details || "License service is not ready. Apply the Nexora Market database migration first.", response.status, payload?.code || "LICENSES_UNAVAILABLE");
      return Array.isArray(payload) ? payload : [];
    },
    activate: async (licenseKey, deviceId) => {
      const active = await restoreSession();
      if (!active) throw new ApiError("Please sign in first.", 401, "NOT_SIGNED_IN");
      const key = String(licenseKey || "").replace(/\s+/g, "").toUpperCase();
      if (key.length < 8 || key.length > 128) throw new ApiError("Invalid license key.", 400, "INVALID_KEY");
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key));
      const hash = [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2, "0")).join("");
      const response = await fetch(SUPABASE_URL + "/rest/v1/rpc/market_activate_license", {
        method: "POST",
        headers: { "apikey": SUPABASE_ANON_KEY, "Authorization": "Bearer " + active.access_token, "Content-Type": "application/json" },
        body: JSON.stringify({ p_key_hash: hash, p_device_id: deviceId }),
        cache: "no-store"
      });
      const payload = await readPayload(response);
      if (!response.ok) throw new ApiError(payload?.message || payload?.details || payload?.hint || "License activation failed.", response.status, payload?.code || "ACTIVATION_FAILED");
      return payload;
    }
  });

  const api = Object.freeze({
    isConfigured: () => commerceConfigured,
    health: () => request("/v1/health"),
    account,
    catalog: Object.freeze({
      list: params => request("/v1/products" + (params ? "?" + new URLSearchParams(params) : "")),
      details: id => request("/v1/products/" + encodeURIComponent(id)),
      download: id => request("/v1/products/" + encodeURIComponent(id) + "/download", { method: "POST" })
    }),
    licenses,
    payments: Object.freeze({
      checkout: input => request("/v1/checkout", { method: "POST", body: input }),
      status: orderId => request("/v1/orders/" + encodeURIComponent(orderId))
    }),
    updates: Object.freeze({
      market: version => request("/v1/updates/market?version=" + encodeURIComponent(version)),
      products: installed => request("/v1/updates/products", { method: "POST", body: { installed } }),
      download: productId => request("/v1/updates/" + encodeURIComponent(productId) + "/download", { method: "POST" })
    })
  });

  window.nexoriApi = api;
  window.nexoriApiError = ApiError;
})();
