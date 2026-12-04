const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("nexoriMarket", {
  loadState: () => ipcRenderer.invoke("market:load-state"),
  saveState: state => ipcRenderer.invoke("market:save-state", state),
  getDeviceId: () => ipcRenderer.invoke("market:get-device-id"),
  saveAuthSession: session => ipcRenderer.invoke("market:save-auth-session", session),
  loadAuthSession: () => ipcRenderer.invoke("market:load-auth-session"),
  clearAuthSession: () => ipcRenderer.invoke("market:clear-auth-session"),
  openExternal: url => ipcRenderer.invoke("market:open-external", url)
});