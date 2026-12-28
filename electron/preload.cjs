const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('ilmekDesktop', {
  isDesktop: true,
  platform: process.platform,
  printPatternPdf: () => ipcRenderer.invoke('pattern:pdf'),
  saveFile: (payload) => ipcRenderer.invoke('file:save', payload),
});
