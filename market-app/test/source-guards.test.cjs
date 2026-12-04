const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const read = relative => fs.readFileSync(path.join(__dirname, "..", relative), "utf8");
const main = read("src/main.cjs");
const preload = read("src/preload.cjs");
const renderer = read("src/app.js");
const html = read("src/index.html");
const pkg = JSON.parse(read("package.json"));

test("Electron renderer keeps the isolation boundary enabled", () => {
  assert.match(main, /contextIsolation:\s*true/);
  assert.match(main, /nodeIntegration:\s*false/);
  assert.match(main, /sandbox:\s*true/);
});

test("preload exposes only the narrow Market bridge", () => {
  assert.match(preload, /loadState:\s*\(\)\s*=>\s*ipcRenderer\.invoke\("market:load-state"\)/);
  assert.match(preload, /saveState:\s*state\s*=>\s*ipcRenderer\.invoke\("market:save-state",\s*state\)/);
  assert.match(preload, /openExternal:\s*url\s*=>\s*ipcRenderer\.invoke\("market:open-external",\s*url\)/);
  assert.doesNotMatch(preload, /ipcRenderer\.(send|sendSync)\s*\(/);
  assert.doesNotMatch(preload, /exposeInMainWorld\([^,]+,\s*ipcRenderer\s*\)/);
});

test("external navigation accepts HTTPS URLs only", () => {
  assert.match(main, /new URL\(url\)/);
  assert.match(main, /parsed\.protocol !== "https:"/);
  assert.match(main, /shell\.openExternal\(parsed\.toString\(\)\)/);
});

test("local state is bounded and themes are allowlisted", () => {
  assert.match(main, /slice\(0,\s*200\)/);
  assert.match(main, /ALLOWED_THEMES\.has\(next\?\.theme\)/);
  assert.match(main, /JSON\.parse\(raw\)/);
});

test("renderer escapes interpolated product text before inserting markup", () => {
  assert.match(renderer, /const escapeHtml\s*=\s*value\s*=>\s*String\(value\)\.replace/);
  assert.match(renderer, /escapeHtml\(t\(product\.(category|name|description|platform|price|mark|typeLabel)\)\)/);
});

test("packaged app version matches the visible UI version", () => {
  assert.match(html, new RegExp("Nexori Market Desktop · Alpha " + pkg.version.replace(/\./g, "\\.")));
  assert.match(pkg.version, /^\d+\.\d+\.\d+$/);
  assert.equal(pkg.devDependencies.electron, "45.6.1");
  assert.equal(pkg.engines.node, ">=24.0.0");
});

test("Optimizer is not advertised as free or linked to private Actions artifacts", () => {
  assert.match(renderer, /price:"В разработке"/);
  assert.doesNotMatch(renderer, /github\.com\/snoow1\/Nexora\.gg\/actions/);
});

test("renderer does not load remote scripts", () => {
  const scripts = [...html.matchAll(/<script\b[^>]*src=["']([^"']+)["'][^>]*>/gi)].map(match => match[1]);
  assert.deepEqual(scripts, ["api-client.js", "app.js"]);
});

test("Market includes a product detail dialog and favorites page", () => {
  assert.match(html, /id="product-dialog"/);
  assert.match(html, /id="page-favorites"/);
  assert.match(renderer, /function openDetails/);
  assert.match(renderer, /data-favorite/);
});

test("Market offers four local themes without remote dependencies", () => {
  assert.match(renderer, /const THEMES = \["nebula", "dark", "midnight", "light"\]/);
  assert.match(html, /value="midnight"/);
  assert.match(main, /new Set\(\["nebula", "dark", "midnight", "light"\]\)/);
});


test("Market detects system language and supports Russian, Ukrainian and English", () => {
  assert.match(renderer, /navigator\.languages/);
  assert.match(renderer, /navigator\.language/);
  assert.match(renderer, /SUPPORTED_LANGUAGES = new Set\(\["ru", "uk", "en"\]\)/);
  assert.match(renderer, /document\.documentElement\.lang = currentLanguage/);
  assert.match(html, /id="language-status"/);
});

test("Dynamic product cards and dialogs use the active locale", () => {
  assert.match(renderer, /escapeHtml\(t\(product\.name\)\)/);
  assert.match(renderer, /textContent=t\(product\.details\)/);
  assert.match(renderer, /function applyTranslations/);
});


test("Market API scaffold requires HTTPS and does not persist credentials", () => {
  const api = read("src/api-client.js");
  assert.match(api, /https:/);
  assert.match(api, /i\.test\(base\)/);
  assert.match(api, /credentials: "include"/);
  assert.match(api, /cache: "no-store"/);
  assert.doesNotMatch(api, /localStorage|sessionStorage/);
  assert.match(api, /checkout/);
  assert.match(api, /licenses/);
  assert.match(api, /updates/);
});

test("Account UI uses Supabase authentication and keeps commerce clearly pending", () => {
  assert.match(html, /id="page-account"/);
  assert.match(html, /id="account-form"/);
  assert.match(html, /id="account-session"/);
  assert.match(html, /id="license-activate-form"/);
  assert.match(html, /id="dialog-download"/);
  assert.match(html, /Покупки и оплата/);
  assert.match(html, /Подключим после проверки аккаунтов и лицензий/);
  assert.match(renderer, /window\.nexoriApi\.account\.signUp/);
  assert.match(renderer, /window\.nexoriApi\.account\.signIn/);
  assert.match(renderer, /window\.nexoriApi\.licenses\.activate/);
  const api = read("src/api-client.js");
  assert.match(api, /commerceConfigured/);
  assert.match(api, /API_NOT_CONFIGURED/);
});
