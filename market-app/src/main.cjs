const { app, BrowserWindow, ipcMain, shell } = require("electron");
const path = require("node:path");
const fs = require("node:fs/promises");

const stateFile = () => path.join(app.getPath("userData"), "market-state.json");
const ALLOWED_THEMES = new Set(["nebula", "dark", "midnight", "light"]);
const defaults = { library: [], favorites: [], theme: "nebula" };

async function readState() {
  try {
    const raw = await fs.readFile(stateFile(), "utf8");
    const parsed = JSON.parse(raw);
    return {
      library: Array.isArray(parsed.library) ? parsed.library : [],
      favorites: Array.isArray(parsed.favorites) ? parsed.favorites : [],
      theme: ALLOWED_THEMES.has(parsed.theme) ? parsed.theme : "nebula"
    };
  } catch {
    return { ...defaults };
  }
}

ipcMain.handle("market:load-state", readState);
ipcMain.handle("market:save-state", async (_event, next) => {
  const safe = {
    library: Array.isArray(next?.library) ? next.library.filter(x => typeof x === "string").slice(0, 200) : [],
    favorites: Array.isArray(next?.favorites) ? next.favorites.filter(x => typeof x === "string").slice(0, 200) : [],
    theme: ALLOWED_THEMES.has(next?.theme) ? next.theme : "nebula"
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