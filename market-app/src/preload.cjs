const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("nexoriMarket", {
  loadState: () => ipcRenderer.invoke("market:load-state"),
  saveState: state => ipcRenderer.invoke("market:save-state", state),
  openExternal: url => ipcRenderer.invoke("market:open-external", url)
});