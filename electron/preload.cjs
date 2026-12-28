const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('ilmekDesktop', {
  isDesktop: true,
  platform: process.platform,
  saveFile: (payload) => ipcRenderer.invoke('file:save', payload),
});
