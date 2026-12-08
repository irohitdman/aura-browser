// Bridge for the floating Audio Picture-in-Picture mini-player.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('auraPip', {
  act: (action) => ipcRenderer.invoke('pip', action),
  onMeta: (fn) => ipcRenderer.on('pip-meta', (_e, m) => fn(m))
});
