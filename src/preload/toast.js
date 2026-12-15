// Bridge for the bottom-center feedback toast.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('auraToast', {
  act: (action) => ipcRenderer.invoke('toast-act', action),
  setOpen: (open) => ipcRenderer.invoke('toast-col-open', !!open),
  toggleCollection: (saveIds, collectionId) => ipcRenderer.invoke('toast-col-toggle', { saveIds, collectionId }),
  createCollection: (name, saveIds, saveKind) => ipcRenderer.invoke('toast-col-create', { name, saveIds, saveKind }),
  onToast: (fn) => ipcRenderer.on('toast', (_e, t) => fn(t))
});
