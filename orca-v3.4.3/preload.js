const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('orca', {
  act: (...a) => ipcRenderer.invoke('act', ...a),
  on: (ch, cb) => ipcRenderer.on(ch, (_, ...a) => cb(...a)),
});
