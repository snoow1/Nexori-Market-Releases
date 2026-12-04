# Nexori Market — API integration draft

Status: **contract draft only**. The desktop client has no live account, checkout, licensing, product delivery or update backend yet. Do not show a successful purchase, active license or completed download until the server confirms it.

## Base rules
- Production API must use HTTPS. Configure only the public API origin in `window.NEXORI_MARKET_CONFIG.apiBaseUrl`; never place provider secrets in the desktop app.
- Auth uses short-lived server sessions in Secure, HttpOnly, SameSite cookies. The client uses `credentials: "include"`; passwords and session tokens are never written to local storage or the Market settings file.
- Validate every product, entitlement, order, license and device on the server. The desktop app is not an authority.
- Checkout is hosted by the payment provider. The app receives a validated HTTPS checkout URL and opens it externally. Never collect or store card details in Nexori Market.
- Downloads and updates use short-lived signed HTTPS URLs issued only after entitlement checks. Verify SHA-256 and a signed release manifest before installing.
- Ask the user before installing updates. Do not silently replace other programs, elevate privileges or change unrelated files.
- Use idempotency keys for checkout/order creation; verify payment status server-to-server via provider webhooks, not by trusting a client redirect.

## Proposed endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/v1/health` | API availability and contract version |
| POST | `/v1/auth/register` | Create account; email verification required |
| POST | `/v1/auth/login` | Create secure session |
| POST | `/v1/auth/logout` | Revoke session |
| GET | `/v1/me` | Current account/profile |
| GET | `/v1/products` | Public catalog with version, platform, price and release status |
| GET | `/v1/products/{id}` | Product details and release notes |
| POST | `/v1/products/{id}/download` | Return short-lived signed URL after access check |
| GET | `/v1/me/licenses` | Account entitlements and device limits |
| POST | `/v1/licenses/verify` | Verify product entitlement on this device |
| POST | `/v1/licenses/activate` | Activate a purchased key |
| POST | `/v1/checkout` | Create hosted checkout session |
| GET | `/v1/orders/{id}` | Server-confirmed order/payment status |
| GET | `/v1/updates/market?version={version}` | Check desktop client update |
| POST | `/v1/updates/products` | Compare installed product versions with catalog |
| POST | `/v1/updates/{id}/download` | Get signed update package URL |

## Response sketches

Product:
```json
{
  "id": "nexora-optimizer",
  "name": "Nexora Optimizer",
  "version": "0.2.0",
  "platforms": ["windows-x64"],
  "releaseChannel": "stable",
  "price": { "amountMinor": 0, "currency": "UAH" },
  "downloadAvailable": true,
  "sha256": "<64-hex-digest>",
  "manifestUrl": "https://api.example.invalid/v1/releases/manifest"
}
```

Checkout creation:
```json
{
  "orderId": "ord_example",
  "status": "pending",
  "checkoutUrl": "https://payments.example.invalid/checkout/session"
}
```

License:
```json
{
  "productId": "nexora-optimizer",
  "status": "active",
  "deviceLimit": 1,
  "devicesUsed": 1,
  "expiresAt": null
}
```

Update check:
```json
{
  "currentVersion": "0.1.2",
  "latestVersion": "0.2.0",
  "mandatory": false,
  "releaseNotes": ["Security and stability improvements"],
  "package": {
    "url": "https://cdn.example.invalid/signed-package",
    "sha256": "<64-hex-digest>",
    "signature": "<detached-signature>"
  }
}
```

## Client scaffold
`src/api-client.js` exposes `window.nexoriApi`. It intentionally refuses requests until an HTTPS API origin is configured. It contains no real provider integration and does not mark a payment/license/download as successful on its own.

## Backend work still required
1. Choose backend and database; define users, products, releases, orders, licenses, devices and audit events.
2. Add email verification, password reset, rate limits, CSRF protection and session revocation.
3. Integrate one hosted payment provider and verify webhooks server-side.
4. Add admin product/release publishing and signed manifests.
5. Build a download service with entitlements, expiring links, hashes and malware scanning.
6. Implement safe update staging, signature/hash validation, explicit confirmation, rollback and recovery.
7. Add tests for replayed webhooks, revoked licenses, device limits, expired links and interrupted updates.
