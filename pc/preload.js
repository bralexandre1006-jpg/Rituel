const {contextBridge, ipcRenderer} = require('electron');
contextBridge.exposeInMainWorld('rw', {
  min: () => ipcRenderer.send('min'),
  close: () => ipcRenderer.send('close'),
  collapse: on => ipcRenderer.send('collapse', on),
  onPair: cb => ipcRenderer.on('pair', cb),
  mouse: ignore => ipcRenderer.send('mouse', ignore),
  move: (dx, dy) => ipcRenderer.send('move', dx, dy),
  moveEnd: () => ipcRenderer.send('move-end'),
  onLock: cb => ipcRenderer.on('lock', cb),
  lock: on => ipcRenderer.send('lock', on),
  win: a => ipcRenderer.send('win', a),
  bounds: () => ipcRenderer.invoke('bounds'),
  setBounds: b => ipcRenderer.send('setb', b),
  onMaxed: cb => ipcRenderer.on('maxed', (e, on) => cb(on)),
  openMain: () => ipcRenderer.send('openmain'),
  newTask: () => ipcRenderer.send('newtask'),
  notify: (k, title, body) => ipcRenderer.send('notify', k, title, body),
  state: () => ipcRenderer.invoke('state'),
  widget: (t, on) => ipcRenderer.send('widget', t, on),
  top: on => ipcRenderer.send('top', on),
  login: on => ipcRenderer.send('login', on),
  onWidgets: cb => ipcRenderer.on('widgets', cb)
});
