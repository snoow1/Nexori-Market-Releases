/* Nexori Market API adapter — integration scaffold.
 * Set window.NEXORI_MARKET_CONFIG.apiBaseUrl to your HTTPS API origin.
 * No secrets, passwords, payment data or bearer tokens are persisted here.
 */
(() => {
  "use strict";
  const config = window.NEXORI_MARKET_CONFIG || {};
  const base = typeof config.apiBaseUrl === "string" ? config.apiBaseUrl.replace(/\/$/, "") : "";
  const configured = /^https:\/\//i.test(base);

  class ApiError extends Error {
    constructor(message, status = 0, code = "API_ERROR") {
      super(message); this.name = "ApiError"; this.status = status; this.code = code;
    }
  }

  async function request(path, options = {}) {
    if (!configured) throw new ApiError("Market API is not configured.", 0, "API_NOT_CONFIGURED");
    const response = await fetch(base + path, {
      method: options.method || "GET",
      credentials: "include",
      cache: "no-store",
      headers: { "Accept": "application/json", ...(options.body ? { "Content-Type": "application/json" } : {}), ...(options.headers || {}) },
      body: options.body ? JSON.stringify(options.body) : undefined,
      signal: options.signal
    });
    const payload = response.status === 204 ? null : await response.json().catch(() => null);
    if (!response.ok) throw new ApiError(payload?.message || "Market API request failed.", response.status, payload?.code || "REQUEST_FAILED");
    return payload;
  }

  const api = Object.freeze({
    isConfigured: () => configured,
    health: () => request("/v1/health"),
    account: Object.freeze({
      register: input => request("/v1/auth/register", { method: "POST", body: input }),
      login: input => request("/v1/auth/login", { method: "POST", body: input }),
      logout: () => request("/v1/auth/logout", { method: "POST" }),
      me: () => request("/v1/me")
    }),
    catalog: Object.freeze({
      list: params => request("/v1/products" + (params ? "?" + new URLSearchParams(params) : "")),
      details: id => request("/v1/products/" + encodeURIComponent(id)),
      download: id => request("/v1/products/" + encodeURIComponent(id) + "/download", { method: "POST" })
    }),
    licenses: Object.freeze({
      list: () => request("/v1/me/licenses"),
      verify: productId => request("/v1/licenses/verify", { method: "POST", body: { productId } }),
      activate: licenseKey => request("/v1/licenses/activate", { method: "POST", body: { licenseKey } })
    }),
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
