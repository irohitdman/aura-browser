// Bridge for the bottom-center feedback toast.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('auraToast', {
  act: (action) => ipcRenderer.invoke('toast-act', action),
  onToast: (fn) => ipcRenderer.on('toast', (_e, t) => fn(t))
});
