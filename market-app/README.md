# Nexori Market Desktop

Windows desktop alpha for the Nexora ecosystem.

## Run locally
- Install Node.js 22.12 or newer.
- Open this folder in a terminal.
- Run npm install.
- Run npm start.

## Build Windows packages
Run npm run build:win. The NSIS installer and portable ZIP are written to dist/.

## Working in this alpha
- Native Electron window with isolated, sandboxed renderer and a narrow preload bridge.
- Local catalog search and filters for apps, plugins, assets and templates.
- Product detail windows with status, version, platform and requirements.
- Local library and favorites, both persisted in the operating system's app-data directory.
- Four local themes: Nebula, Dark, Midnight and Light.
- Website shortcut opens the Nexora website in the system browser.
- Closing the window exits the app; there is no background service or auto-start.

## Not connected yet
The Optimizer and Lapatatu entries describe Nexora products in development; they are not downloadable from Market yet. Other entries are clearly marked demo concepts. Market account sign-in, server catalog, purchases, payment processing, Market-side license verification, one-click product installation and automatic updates are not implemented. Do not treat demo cards as real offers or available downloads. The Optimizer's own account/license workflow remains separate.

## Payment integration direction
Keep payment providers behind a server-side payment adapter. The desktop client must never store provider secret keys or decide that a payment succeeded. A trusted backend should create a pending order, create the provider checkout session, verify the provider's signed webhook, mark the order paid exactly once, issue a license, and expose only the resulting order/license status to Market. Start with manual test orders and sandbox mode before choosing a provider.

## Security
- Renderer has no Node.js integration.
- Context isolation and sandbox are enabled.
- IPC exposes only bounded local state read/write and opening HTTPS links.
- The app does not execute downloaded content or run system commands.

\n## Automatic interface language
The app detects the preferred system language on first launch using the Electron renderer locale. Russian (ru), Ukrainian (uk) and English (en) are translated. Unsupported system languages fall back to English. The app language is not tied to the Windows display language after launch if the operating system locale changes; restart the app after changing system language.
