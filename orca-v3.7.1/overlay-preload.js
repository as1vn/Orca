const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('orca', {
  on: (name, cb) => ipcRenderer.on('ov-' + name, (_, p) => cb(p)),
  send: (name, payload) => ipcRenderer.send('ov', name, payload),
});
