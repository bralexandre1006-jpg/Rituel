const {app, BrowserWindow, Tray, Menu, ipcMain, nativeImage, Notification} = require('electron');
const path = require('path');
const fs = require('fs');

if(!app.requestSingleInstanceLock()) app.quit();

const TYPES = {
  list: {label: "Widget Aujourd'hui", w: 640, h: 640}
};
const BAR = 40;
const wins = {};
let cfg = {}, tray = null, main = null, quitting = false;
const ICON = path.join(__dirname, 'icon.ico');

const LOGIN_ARGS = ['--hidden'];
function setLogin(on){
  cfg.login = !!on; saveCfg();
  app.setLoginItemSettings({openAtLogin: !!on, path: process.execPath, args: LOGIN_ARGS});
}
function loginOn(){
  if(typeof cfg.login === 'boolean') return cfg.login;
  return app.getLoginItemSettings({path: process.execPath, args: LOGIN_ARGS}).openAtLogin;
}
const cfgFile = () => path.join(app.getPath('userData'), 'widgets.json');
function loadCfg(){
  let first = false;
  try{ cfg = JSON.parse(fs.readFileSync(cfgFile(), 'utf8')); }catch(e){ cfg = {}; first = true; }
  if(!cfg.v2){ cfg.v2 = true; cfg.w = {}; first = true; }
  cfg.top = !!cfg.top;
  cfg.w = cfg.w || {};
  let x = 60;
  for(const t in TYPES){
    cfg.w[t] = Object.assign({show: false, x, y: 60, collapsed: false}, cfg.w[t], {w: TYPES[t].w, h: TYPES[t].h});
    x += TYPES[t].w + 30;
  }
  if(first){
    cfg.w.list.show = true;
    setLogin(true);
    saveCfg();
  }
}
function saveCfg(){ try{ fs.writeFileSync(cfgFile(), JSON.stringify(cfg)); }catch(e){} }
const typeOf = w => Object.keys(wins).find(t => wins[t] === w);

function circleShape(w){
  try{
    const rects = [], R = 320;
    for(let y = 0; y < 640; y++){ const dy = Math.max(0, Math.abs(y + .5 - R) - .5), hw = Math.min(R, Math.ceil(Math.sqrt(Math.max(0, R * R - dy * dy)))); if(hw > 0) rects.push({x: R - hw, y, width: hw * 2, height: 1}); }
    w.setShape(rects);
  }catch(e){}
}
function roundShape(w, W, H, r){
  try{
    const rects = [];
    for(let y = 0; y < r; y++){ const dy = r - y - .5, i = Math.ceil(r - Math.sqrt(Math.max(0, r * r - dy * dy))); rects.push({x: i, y, width: W - 2 * i, height: 1}, {x: i, y: H - 1 - y, width: W - 2 * i, height: 1}); }
    rects.push({x: 0, y: r, width: W, height: H - 2 * r});
    w.setShape(rects);
  }catch(e){}
}
function open(t){
  cfg.w[t].show = true; saveCfg();
  if(wins[t]){ wins[t].show(); return; }
  const c = cfg.w[t];
  const w = new BrowserWindow({
    x: c.x, y: c.y, width: 640, height: 640,
    frame: false, transparent: true, backgroundColor: '#00000000', resizable: false, maximizable: false, minimizable: false, fullscreenable: false, skipTaskbar: true, hasShadow: false,
    alwaysOnTop: cfg.top, show: false, title: 'Rituel', icon: ICON,
    webPreferences: {preload: path.join(__dirname, 'preload.js')}
  });
  w.loadFile('app.html', {query: {widget: '1'}});
  circleShape(w);
  w.setMovable(!cfg.lock);
  w.on('will-move', e => { if(cfg.lock) e.preventDefault(); });
  w.once('ready-to-show', () => w.showInactive());
  const keep = () => {
    if(w.isDestroyed()) return;
    const b = w.getBounds();
    Object.assign(c, {x: b.x, y: b.y, w: b.width});
    if(!c.collapsed) c.h = b.height;
    saveCfg();
  };
  w.on('moved', keep);
  w.on('resized', keep);
  w.on('closed', () => { delete wins[t]; notify(); });
  wins[t] = w;
  notify();
}
function hide(t){
  cfg.w[t].show = false; saveCfg();
  if(wins[t]) wins[t].close();
  buildMenu();
}
function notify(){ if(main && !main.isDestroyed()) main.webContents.send('widgets'); if(tray) buildMenu(); }
function showWidgets(){ for(const t in TYPES) if(cfg.w[t].show){ open(t); wins[t].restore(); } }
let maxB = null;
function openMain(){
  if(main){ if(main.isMinimized()) main.restore(); main.show(); main.focus(); return; }
  maxB = null;
  main = new BrowserWindow({width: 980, height: 660, frame: false, transparent: true, backgroundColor: '#00000000',
    resizable: false, maximizable: false, fullscreenable: false, hasShadow: false,
    show: false, title: 'Rituel', icon: ICON, webPreferences: {preload: path.join(__dirname, 'preload.js')}});
  main.loadFile('app.html');
  roundShape(main, 980, 660, 26);
  main.once('ready-to-show', () => main.show());
  main.on('close', e => { if(!quitting){ e.preventDefault(); main.hide(); } });
  main.on('closed', () => { main = null; });
}

ipcMain.on('min', e => { const w = BrowserWindow.fromWebContents(e.sender); if(w) w.minimize(); });
ipcMain.on('close', e => { const t = typeOf(BrowserWindow.fromWebContents(e.sender)); if(t) hide(t); });
ipcMain.on('win', (e, a) => {
  const w = BrowserWindow.fromWebContents(e.sender); if(!w) return;
  const wt = typeOf(w);
  if(wt) return;
  if(a === 'min') w.minimize();
  else if(a === 'max' && w === main){
    const {screen} = require('electron');
    if(maxB){ w.setBounds(maxB); maxB = null; }
    else { maxB = w.getBounds(); w.setBounds(screen.getDisplayMatching(maxB).workArea); }
    w.webContents.send('maxed', !!maxB);
  }
  else if(a === 'max') w.isMaximized() ? w.unmaximize() : w.maximize();
  else w.close();
});
ipcMain.handle('state', () => ({lock: !!cfg.lock, widgets: Object.fromEntries(Object.keys(TYPES).map(t => [t, !!cfg.w[t].show])), top: cfg.top, mute: !!cfg.mute, login: loginOn()}));
ipcMain.on('widget', (e, t, on) => { if(!TYPES[t]) return; on ? open(t) : hide(t); });
ipcMain.on('top', (e, on) => { cfg.top = !!on; saveCfg(); for(const t in wins) wins[t].setAlwaysOnTop(cfg.top); buildMenu(); });
ipcMain.on('login', (e, on) => { setLogin(on); buildMenu(); });
ipcMain.on('move', (e, dx, dy) => {
  const w = BrowserWindow.fromWebContents(e.sender); if(!w || cfg.lock) return;
  const [x, y] = w.getPosition(); w.setPosition(Math.round(x + dx), Math.round(y + dy));
});
ipcMain.on('move-end', e => {
  const w = BrowserWindow.fromWebContents(e.sender), t = typeOf(w); if(!t) return;
  const [x, y] = w.getPosition(); Object.assign(cfg.w[t], {x, y}); saveCfg();
});
ipcMain.on('lock', (e, on) => { cfg.lock = !!on; saveCfg(); for(const t in wins){ wins[t].setMovable(!cfg.lock); wins[t].webContents.send('lock', cfg.lock); } notify(); });
ipcMain.on('openmain', (e, v) => {
  openMain();
  if(v && main){ const go = () => main.webContents.send('goto', v); main.webContents.isLoading() ? main.webContents.once('did-finish-load', go) : go(); }
});
ipcMain.on('focusme', e => { const w = BrowserWindow.fromWebContents(e.sender); if(w && !w.isDestroyed() && !w.isFocused()) w.focus(); });
ipcMain.on('mute', (e, on) => { cfg.mute = !!on; saveCfg(); });
let addWin = null;
ipcMain.on('newtask', e => {
  if(addWin){ addWin.show(); addWin.focus(); return; }
  const src = BrowserWindow.fromWebContents(e.sender), {screen} = require('electron');
  const wa = screen.getDisplayMatching(src ? src.getBounds() : screen.getPrimaryDisplay().bounds).workArea, W = 380, H = 470;
  addWin = new BrowserWindow({width: W, height: H, x: Math.round(wa.x + (wa.width - W) / 2), y: Math.round(wa.y + (wa.height - H) / 2),
    frame: false, transparent: true, resizable: false, alwaysOnTop: true, skipTaskbar: true, show: false, title: 'Nouvelle tâche', icon: ICON,
    webPreferences: {preload: path.join(__dirname, 'preload.js')}});
  addWin.loadFile('add.html');
  addWin.once('ready-to-show', () => { addWin.show(); addWin.focus(); });
  addWin.on('closed', () => { addWin = null; });
});
ipcMain.handle('bounds', e => { const w = BrowserWindow.fromWebContents(e.sender); return w ? w.getBounds() : null; });
ipcMain.on('setb', (e, b) => {
  const w = BrowserWindow.fromWebContents(e.sender); if(!w) return;
  if(w === main && maxB){ maxB = null; w.webContents.send('maxed', false); }
  const [mw, mh] = w.getMinimumSize();
  w.setBounds({x: Math.round(b.x), y: Math.round(b.y), width: Math.max(mw, Math.round(b.width)), height: Math.max(mh, Math.round(b.height))});
});
ipcMain.on('notify', (e, k, title, body) => {
  cfg.fired = cfg.fired || {};
  if(cfg.fired[k]) return;
  const now = Date.now();
  for(const f in cfg.fired) if(now - cfg.fired[f] > 3 * 864e5) delete cfg.fired[f];
  cfg.fired[k] = now; saveCfg();
  if(cfg.mute) return;
  if(!Notification.isSupported()) return;
  const n = new Notification({title, body, icon: ICON});
  n.on('click', openMain);
  n.show();
});
ipcMain.on('mouse', (e, ignore) => { const w = BrowserWindow.fromWebContents(e.sender); if(w && !w.isDestroyed()) w.setIgnoreMouseEvents(!!ignore, {forward: true}); });
ipcMain.on('collapse', (e, on) => {
  const w = BrowserWindow.fromWebContents(e.sender), t = typeOf(w); if(!t) return;
  const c = cfg.w[t]; c.collapsed = !!on; saveCfg();
  const b = w.getBounds();
  w.setBounds({x: b.x, y: b.y, width: b.width, height: on ? BAR : c.h});
});

function buildMenu(){
  const items = Object.keys(TYPES).map(t => ({
    label: TYPES[t].label, type: 'checkbox', checked: !!(cfg.w[t] && cfg.w[t].show),
    click: m => m.checked ? open(t) : hide(t)
  }));
  tray.setContextMenu(Menu.buildFromTemplate([
    {label: 'Ouvrir Rituel', click: openMain},
    {type: 'separator'},
    ...items,
    {type: 'separator'},
    {label: 'Toujours au premier plan', type: 'checkbox', checked: cfg.top, click: m => {
      cfg.top = m.checked; saveCfg();
      for(const t in wins) wins[t].setAlwaysOnTop(cfg.top);
    }},
    {label: 'Lancer au démarrage de Windows', type: 'checkbox', checked: loginOn(), click: m => setLogin(m.checked)},
    {type: 'separator'},
    {label: 'Quitter Rituel', click: () => { quitting = true; app.quit(); }}
  ]));
}

app.on('second-instance', () => { openMain(); showWidgets(); });
app.on('before-quit', () => { quitting = true; });
app.on('window-all-closed', () => {});
app.whenReady().then(() => {
  loadCfg();
  app.setAppUserModelId('be.brun.rituel.pc');
  if(cfg.login === true) app.setLoginItemSettings({openAtLogin: true, path: process.execPath, args: LOGIN_ARGS});
  tray = new Tray(ICON);
  tray.setToolTip('Rituel');
  tray.on('click', openMain);
  buildMenu();
  showWidgets();
  if(!process.argv.includes('--hidden')) openMain();
});
