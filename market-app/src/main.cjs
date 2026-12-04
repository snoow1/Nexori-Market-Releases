const { app, BrowserWindow, ipcMain, shell, safeStorage } = require("electron");
const { randomUUID } = require("node:crypto");
const path = require("node:path");
const fs = require("node:fs/promises");

const stateFile = () => path.join(app.getPath("userData"), "market-state.json");
const authFile = () => path.join(app.getPath("userData"), "auth-session.bin");
const ALLOWED_THEMES = new Set(["nebula", "dark", "midnight", "light"]);
const defaults = { library: [], favorites: [], theme: "nebula" };

async function readState() {
  try {
    const raw = await fs.readFile(stateFile(), "utf8");
    const parsed = JSON.parse(raw);
    return {
      library: Array.isArray(parsed.library) ? parsed.library : [],
      favorites: Array.isArray(parsed.favorites) ? parsed.favorites : [],
      theme: ALLOWED_THEMES.has(parsed.theme) ? parsed.theme : "nebula",
      deviceId: typeof parsed.deviceId === "string" && /^[a-f0-9-]{36}$/i.test(parsed.deviceId) ? parsed.deviceId : randomUUID()
    };
  } catch {
    return { ...defaults, deviceId: randomUUID() };
  }
}

ipcMain.handle("market:load-state", readState);
ipcMain.handle("market:get-device-id", async () => {
  const current = await readState();
  await fs.mkdir(app.getPath("userData"), { recursive: true });
  await fs.writeFile(stateFile(), JSON.stringify(current, null, 2), "utf8");
  return current.deviceId;
});
ipcMain.handle("market:save-auth-session", async (_event, session) => {
  if (!safeStorage.isEncryptionAvailable()) return false;
  if (!session || typeof session.access_token !== "string" || typeof session.refresh_token !== "string" || !Number.isFinite(session.expires_at)) return false;
  if (session.access_token.length > 8192 || session.refresh_token.length > 8192) return false;
  await fs.mkdir(app.getPath("userData"), { recursive: true });
  const safe = { access_token: session.access_token, refresh_token: session.refresh_token, expires_at: session.expires_at };
  await fs.writeFile(authFile(), safeStorage.encryptString(JSON.stringify(safe)));
  return true;
});
ipcMain.handle("market:load-auth-session", async () => {
  if (!safeStorage.isEncryptionAvailable()) return null;
  try {
    const encrypted = await fs.readFile(authFile());
    const session = JSON.parse(safeStorage.decryptString(encrypted));
    if (typeof session.access_token !== "string" || typeof session.refresh_token !== "string" || !Number.isFinite(session.expires_at)) return null;
    return session;
  } catch { return null; }
});
ipcMain.handle("market:clear-auth-session", async () => {
  try { await fs.unlink(authFile()); } catch {}
  return true;
});
ipcMain.handle("market:save-state", async (_event, next) => {
  const safe = {
    library: Array.isArray(next?.library) ? next.library.filter(x => typeof x === "string").slice(0, 200) : [],
    favorites: Array.isArray(next?.favorites) ? next.favorites.filter(x => typeof x === "string").slice(0, 200) : [],
    theme: ALLOWED_THEMES.has(next?.theme) ? next.theme : "nebula",
    deviceId: typeof next?.deviceId === "string" && /^[a-f0-9-]{36}$/i.test(next.deviceId) ? next.deviceId : randomUUID()
  };
  await fs.mkdir(app.getPath("userData"), { recursive: true });
  await fs.writeFile(stateFile(), JSON.stringify(safe, null, 2), "utf8");
  return true;
});
ipcMain.handle("market:open-external", async (_event, url) => {
  if (typeof url !== "string") return false;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") return false;
    await shell.openExternal(parsed.toString());
    return true;
  } catch {
    return false;
  }
});

function createWindow() {
  const win = new BrowserWindow({
    width: 1320,
    height: 860,
    minWidth: 980,
    minHeight: 680,
    backgroundColor: "#090914",
    title: "Nexori Market",
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  win.loadFile(path.join(__dirname, "index.html"));
  win.once("ready-to-show", () => win.show());
}

app.whenReady().then(() => {
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});
app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});