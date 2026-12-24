const { app, BrowserWindow, WebContentsView, ipcMain, Menu, clipboard, nativeTheme, session, dialog, screen, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { pathToFileURL } = require('url');

const TOP_BASE = 36, GAP = 8, SGAP = 14;
const TOPY = () => (settings.hideControls ? 0 : TOP_BASE);
const NEWTAB = pathToFileURL(path.join(__dirname, 'newtab.html')).href;
const SETTINGS_URL = pathToFileURL(path.join(__dirname, 'ui', 'settings.html')).href;
const HISTORY_URL = pathToFileURL(path.join(__dirname, 'ui', 'history.html')).href;
const APPDATA = app.getPath('appData');
const DATA_DIR = path.join(APPDATA, 'Orca');
app.setPath('userData', DATA_DIR);
const STATE_FILE = path.join(DATA_DIR, 'orca-state.json');
const SETTINGS_FILE = path.join(DATA_DIR, 'orca-settings.json');
const LEGACY = f => path.join(APPDATA, 'nook', f);
const ICON_NAMES = ['orca', 'fin', 'midnight', 'chrome', 'light', 'ocean'];
// icons live outside the asar (asarUnpack) so Windows itself can read them
function iconFile() {
  const p = path.join(__dirname, 'icons', (ICON_NAMES.includes(settings.appIcon) ? settings.appIcon : 'orca') + (process.platform === 'win32' ? '.ico' : '.png'));
  const u = p.replace(/app\.asar([\\/])/, 'app.asar.unpacked$1');
  return fs.existsSync(u) ? u : p;
}
function resolveIcon() {
  if (settings.appIcon === 'custom' && settings.customIcon && fs.existsSync(settings.customIcon)) {
    const i = nativeImage.createFromPath(settings.customIcon);
    if (!i.isEmpty()) return i;
  }
  return iconFile();
}
function dataUrl(file, w) {
  try { if (file && fs.existsSync(file)) return nativeImage.createFromPath(file).resize({ width: w }).toDataURL(); } catch {}
  return '';
}
const PRESETS = ['#6d5dfc', '#0f9b8e', '#f2709c', '#2193b0', '#7a7a8c', '#f7971e', '#e5484d', '#30a46c', '#4a4a55'];
const HEX = /^#[0-9a-f]{6}$/i;
const ENGINES = {
  google: 'https://www.google.com/search?q=', duckduckgo: 'https://duckduckgo.com/?q=', bing: 'https://www.bing.com/search?q=',
  brave: 'https://search.brave.com/search?q=', ecosia: 'https://www.ecosia.org/search?q=', startpage: 'https://www.startpage.com/do/search?q=',
};
const DEFAULTS = { theme: 'system', sidebarWidth: 270, compactTabs: false, alwaysShowClose: false, autoHideSidebar: false, appColor: '', searchEngine: 'google', archiveHours: 12, restoreTabs: true, appIcon: 'orca', customIcon: '', newtabBg: 'waves', newtabImage: '', effects: 'full', hideControls: true };
const uid = () => crypto.randomUUID();
const isInternal = u => u === NEWTAB || /\/ui\/(settings|history|downloads|bookmarks|orcword)\.html/.test(u || '');

app.setAppUserModelId('app.orca.browser');
if (!app.requestSingleInstanceLock()) app.quit();
Menu.setApplicationMenu(null);

let win, sideW = 0, tween, fsTab = null;
let peek = null, peekOpen = false, peekHideT = null, peekLeaveT = null;
let settings = { ...DEFAULTS };
// tab.kind: 'tab' | 'pinned' (per space) | 'fav' (global). pinned/fav tabs remember pinUrl.
let S = { spaces: [], tabs: [], archive: [], activeSpace: null, activeTab: null, split: null, splitRatio: 0.5, bounds: null, maximized: false, history: [] };
const views = new Map();
const closedStack = [];

// ---------- state ----------
function load() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const rd = (f, legacy) => { for (const p of [f, legacy]) { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch {} } return {}; };
  S = { ...S, ...rd(STATE_FILE, LEGACY('nook-state.json')) };
  const savedSettings = rd(SETTINGS_FILE, LEGACY('nook-settings.json'));
  settings = { ...DEFAULTS, ...savedSettings };
  if (settings.newtabBg === 'ocean') settings.newtabBg = 'waves';
  if (!savedSettings.v || savedSettings.v < 4) settings.effects = 'full';
  settings.v = 4;
  if (!savedSettings.perfV && require('os').totalmem() <= 6 * 1024 ** 3) { settings.effects = 'off'; settings.oceanGlass = false; settings.sleepMinutes = 5; }
  settings.perfV = 1;
  if (!Array.isArray(S.history)) S.history = [];
  if (!S.spaces.length) { const id = uid(); S.spaces = [{ id, name: 'Personal', icon: '', color: PRESETS[8] }]; S.activeSpace = id; }
  S.spaces.forEach((s, i) => { if (typeof s.color !== 'string' || !HEX.test(s.color)) s.color = PRESETS[(typeof s.color === 'number' ? s.color : i) % PRESETS.length]; });
  if (!S.spaces.find(s => s.id === S.activeSpace)) S.activeSpace = S.spaces[0].id;
  if (!settings.restoreTabs) S.tabs = S.tabs.filter(t => t.kind !== 'tab');
  S.split = null;
}
let saveT, setSaveT;
let lastSaved = '';
function writeState() { saveT = null; const data = JSON.stringify(S); if (data !== lastSaved) { lastSaved = data; fs.writeFile(STATE_FILE, data, () => {}); } }
function save() { if (!saveT) saveT = setTimeout(writeState, 3000); }
app.on('will-quit', () => { if (saveT) { clearTimeout(saveT); saveT = null; try { fs.writeFileSync(STATE_FILE, JSON.stringify(S)); } catch {} } });
function saveSettings() { clearTimeout(setSaveT); setSaveT = setTimeout(() => fs.writeFile(SETTINGS_FILE, JSON.stringify(settings), () => {}), 250); }
function uis() {
  const a = [];
  if (win && !win.isDestroyed()) a.push(win.webContents);
  if (peek && !peek.webContents.isDestroyed()) a.push(peek.webContents);
  return a;
}
const activeUI = () => (peekOpen && peek && !peek.webContents.isDestroyed() ? peek.webContents : win.webContents);
let pushT = null;
let pushedAt = 0;
function push() { if (pushT) return; pushT = setTimeout(() => { pushT = null; pushedAt = Date.now(); doPush(); }, Math.max(30, 250 - (Date.now() - pushedAt))); }
function doPush() {
  if (!win || win.isDestroyed()) return;
  const live = {};
  for (const [id, v] of views) {
    const wc = v.webContents;
    if (wc.isDestroyed()) continue;
    live[id] = { loading: wc.isLoading(), canBack: wc.navigationHistory.canGoBack(), canForward: wc.navigationHistory.canGoForward(), audible: wc.isCurrentlyAudible(), muted: wc.isAudioMuted() };
  }
  const payload = { ...S, history: undefined, perms: undefined, bookmarks: undefined, downloads: undefined, sidebar: !settings.autoHideSidebar, ...extraState(), live, settings };
  uis().forEach(w => w.send('state', payload));
  save();
}

function toast(msg) { uis().forEach(w => w.send('toast', msg)); }
function addHistory(url, title, space) {
  if (!/^https?:/i.test(url)) return;
  S.history = S.history.filter(h => !(h.url === url && h.space === space));
  S.history.unshift({ url, title: title || url, at: Date.now(), space });
  S.history = S.history.slice(0, 400);
}

// ---------- helpers ----------
function normalize(s) {
  s = (s || '').trim();
  const om = /^orca:\/\/(settings|history|downloads|bookmarks|orcword)\/?$/i.exec(s);
  if (om) return pathToFileURL(path.join(__dirname, 'ui', om[1].toLowerCase() + '.html')).href;
  if (!s) return NEWTAB;
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(s) || s.startsWith('file:')) return s;
  if (/^localhost(:\d+)?(\/|$)/.test(s)) return 'http://' + s;
  if (/^[^\s]+\.[a-z]{2,}(:\d+)?(\/\S*)?$/i.test(s)) return 'https://' + s;
  return (ENGINES[settings.searchEngine] || ENGINES.google) + encodeURIComponent(s);
}
const findTab = id => S.tabs.find(t => t.id === id);
const visibleIds = () => !S.activeTab ? [] : (S.split && S.split.includes(S.activeTab) ? S.split : [S.activeTab]);
const activeWC = () => { const v = views.get(S.activeTab); return v && !v.webContents.isDestroyed() ? v.webContents : null; };
const spaceTabs = () => S.tabs.filter(t => t.spaceId === S.activeSpace);

function errorPage(url, desc) {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let host = url; try { host = new URL(url).hostname || url; } catch {}
  return `<!doctype html><meta charset=utf-8><title>Can’t reach this page</title><style>
:root{color-scheme:dark light;--bg:#0f0f14;--fg:#f4f4f7}@media(prefers-color-scheme:light){:root{--bg:#f6f6f9;--fg:#17171c}}
body{margin:0;height:100vh;display:grid;place-items:center;background:var(--bg);color:var(--fg);font-family:"Segoe UI",system-ui,sans-serif}
.b{max-width:460px;padding:24px}h1{font-weight:600;font-size:26px;margin:0 0 10px}p{opacity:.7;line-height:1.5}
code{display:inline-block;margin:6px 0 22px;padding:3px 9px;border-radius:7px;background:rgba(128,128,128,.18);font-size:12px}
a{display:inline-block;padding:10px 20px;border-radius:10px;background:var(--fg);color:var(--bg);text-decoration:none;font-weight:600}</style>
<div class=b><h1>Can’t reach this page</h1><p><b>${esc(host)}</b> didn’t respond. Check your connection or the address.</p><code>${esc(desc)}</code><br><a href="${esc(url)}">Try again</a></div>`;
}

// ---------- page views ----------
function ensureView(tab) {
  if (views.has(tab.id)) return views.get(tab.id);
  const part = partitionFor(tab);
  const view = new WebContentsView({ webPreferences: { preload: path.join(__dirname, 'page-preload.js'), sandbox: true, contextIsolation: true, ...(part ? { partition: part } : {}) } });
  if (part) setupSession(session.fromPartition(part));
  try { view.setBorderRadius(10); } catch {}
  const wc = view.webContents;
  const saved = tabHistory.get(tab); tabHistory.delete(tab);
  wc.setUserAgent(wc.getUserAgent().replace(/\sElectron\/\S+/, '').replace(/\sorca\/\S+/i, ''));
  wc.setWindowOpenHandler(({ url, features, disposition }) => {
    // real popups (Google / Microsoft sign-in) keep window.opener; normal links become tabs
    if (disposition === 'new-window' && features) return { action: 'allow', overrideBrowserWindowOptions: { parent: win, width: 520, height: 720, autoHideMenuBar: true, backgroundColor: '#ffffff', icon: resolveIcon(), webPreferences: { preload: path.join(__dirname, 'page-preload.js'), sandbox: true, contextIsolation: true } } };
    newTab(url, { spaceId: tab.spaceId }); return { action: 'deny' };
  });
  wc.on('will-navigate', (e, url) => {
    if (url.startsWith('https://orca.invalid/search')) {
      e.preventDefault();
      wc.loadURL(normalize(new URL(url).searchParams.get('q') || '')).catch(() => {});
    }
  });
  wc.on('page-title-updated', (_, title) => { if (tab.title === title) return; tab.title = title; const h = S.history.find(x => x.url === tab.url); if (h) h.title = title; push(); });
  wc.on('page-favicon-updated', (_, f) => { const best = f.find(u => /apple-touch|icon-?(180|192|256|512)|android-chrome/i.test(u)) || f.find(u => /\.(png|svg)(\?|$)/i.test(u)) || f[0]; f = [best]; tab.favicon = f[0]; const h = S.history.find(x => x.url === tab.url); if (h) h.favicon = f[0]; push(); });
  wc.on('did-navigate', (_, url) => { if (!url.startsWith('data:')) { tab.url = url; addHistory(url, '', tab.spaceId); push(); } });
  wc.on('did-navigate-in-page', (_, url, isMain) => { if (isMain) { tab.url = url; push(); } });
  wc.on('did-start-loading', push);
  wc.on('did-stop-loading', push);
  wc.on('audio-state-changed', push);
  wc.on('focus', () => {
    if (S.split && S.split.includes(tab.id) && S.activeTab !== tab.id) { S.activeTab = tab.id; tab.lastActive = Date.now(); layout(); push(); }
  });
  wc.on('did-fail-load', (_, code, desc, url, isMain) => {
    if (!isMain || code === -3 || url.startsWith('data:')) return;
    tab.url = url;
    wc.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(errorPage(url, desc))).catch(() => {});
  });
  wc.on('enter-html-full-screen', () => { fsTab = tab.id; win.setFullScreen(true); layout(); });
  wc.on('leave-html-full-screen', () => { fsTab = null; win.setFullScreen(false); layout(); });
  attachShortcuts(wc);
  pageExtras(wc, tab);
  win.contentView.addChildView(view);
  view.setVisible(false);
  views.set(tab.id, view);
  raiseChrome();
  // a sleeping tab wakes with its back / forward history and scroll position
  if (saved && saved.entries[saved.index]?.url === tab.url) wc.navigationHistory.restore(saved).catch(() => wc.loadURL(tab.url).catch(() => {}));
  else wc.loadURL(tab.url || NEWTAB).catch(() => {});
  return view;
}
function destroyView(id) {
  const v = views.get(id);
  if (!v) return;
  if (fsTab === id) fsTab = null;
  try { win.contentView.removeChildView(v); } catch {}
  if (!v.webContents.isDestroyed()) v.webContents.close();
  views.delete(id);
}
function layout() {
  if (!win || win.isDestroyed()) return;
  const [W, H] = win.getContentSize();
  if (fsTab && views.has(fsTab)) {
    for (const [id, v] of views) v.setVisible(id === fsTab);
    views.get(fsTab).setBounds({ x: 0, y: 0, width: W, height: H });
    win.webContents.send('frames', []);
    return;
  }
  const sb = sbGeom(), immersive = settings.autoHideSidebar && !sb.docked, rad = immersive ? 0 : 10;
  const x = sb.docked ? (sb.side === 'left' ? sb.w : 8) : immersive ? 0 : Math.max(sideW, GAP), w = sb.docked ? W - sb.w - 8 : immersive ? W : W - x - GAP;
  const y = sb.docked ? TB_H : immersive ? 0 : (settings.hideControls ? GAP : TOP_BASE), h = sb.docked ? H - TB_H - 8 : immersive ? H : H - y - GAP;
  const vis = visibleIds(), rects = [];
  for (const [id, v] of views) {
    if (v.webContents.isDestroyed()) { setImmediate(() => closeTab(id)); continue; }
    const i = vis.indexOf(id);
    if (i < 0) { v.setVisible(false); continue; }
    let r;
    if (vis.length === 1) r = { x, y, width: w, height: h };
    else {
      const gw = w - SGAP, left = Math.round(gw * (S.splitRatio || 0.5));
      r = i === 0 ? { x, y, width: left, height: h } : { x: x + left + SGAP, y, width: gw - left, height: h };
    }
    v.setVisible(true); v.setBounds(r);
    if (v.__rad !== rad) { try { v.setBorderRadius(rad); } catch {} v.__rad = rad; }
    rects.push({ ...r, id, active: id === S.activeTab });
  }
  rects.sort((a, b) => a.x - b.x);
  win.webContents.send('frames', rects);
}

// ---------- sidebar: docked or auto-hide (peek) ----------
function syncSidebar() {
  const to = settings.autoHideSidebar ? 0 : settings.sidebarWidth, from = sideW, t0 = Date.now(), D = 170;
  clearInterval(tween);
  if (from === to) { layout(); push(); return; }
  tween = setInterval(() => {
    const p = Math.min(1, (Date.now() - t0) / D), e = 1 - Math.pow(1 - p, 3);
    sideW = from + (to - from) * e;
    layout();
    if (p >= 1) clearInterval(tween);
  }, 16);
  push();
}
function toggleSidebar() { settings.autoHideSidebar = !settings.autoHideSidebar; saveSettings(); applySettings(); }

function ensurePeek() {
  if (peek && !peek.webContents.isDestroyed()) return peek;
  peek = new WebContentsView({ webPreferences: { preload: path.join(__dirname, 'preload.js'), sandbox: true, contextIsolation: true } });
  peek.setBackgroundColor('#00000000');
  peek.setVisible(false);
  attachShortcuts(peek.webContents);
  win.contentView.addChildView(peek);
  peek.webContents.loadFile(path.join(__dirname, 'ui', 'shell.html'));
  return peek;
}
function peekBounds() {
  const [, H] = win.getContentSize();
  return { x: 4, y: TOPY(), width: settings.sidebarWidth + 8, height: H - TOPY() - 4 };
}
function showPeek(focus) {
  if (!settings.autoHideSidebar) return;
  ensurePeek();
  clearTimeout(peekHideT);
  win.contentView.addChildView(peek); // raise above page views
  peek.setBounds(peekBounds());
  peek.setVisible(true);
  peekOpen = true;
  peek.webContents.send('peek', true);
  if (focus) {
    const go = () => { peek.webContents.focus(); peek.webContents.send('focus-url'); };
    if (peek.webContents.isLoading()) peek.webContents.once('did-finish-load', go); else go();
  }
}
function hidePeek() {
  if (!peekOpen) return;
  peekOpen = false;
  if (peek && !peek.webContents.isDestroyed()) {
    peek.webContents.send('peek', false);
    peekHideT = setTimeout(() => { if (!peekOpen && peek && !peek.webContents.isDestroyed()) peek.setVisible(false); }, 170);
  }
}
// hover the left edge to reveal, move away to hide
setInterval(() => {
  if (!win || win.isDestroyed() || !settings.autoHideSidebar || fsTab || settings.spotlight !== false) return;
  ensurePeek(); // loaded ahead of time so the first hover is instant
  const p = screen.getCursorScreenPoint(), b = win.getContentBounds();
  const rx = p.x - b.x, ry = p.y - b.y;
  const inWin = rx >= 0 && ry >= 0 && rx < b.width && ry < b.height;
  if (!peekOpen) {
    if (inWin && win.isFocused() && rx <= 10 && ry >= TOPY()) showPeek(false);
    return;
  }
  const focused = peek && !peek.webContents.isDestroyed() && peek.webContents.isFocused();
  const near = inWin && rx <= settings.sidebarWidth + 16;
  if (!near && !focused) {
    if (!peekLeaveT) peekLeaveT = setTimeout(() => { peekLeaveT = null; hidePeek(); }, 220);
  } else if (peekLeaveT) { clearTimeout(peekLeaveT); peekLeaveT = null; }
}, 30);

// ---------- tabs ----------
function activate(id) {
  const tab = findTab(id);
  if (!tab) return;
  if (S.split && !S.split.includes(id)) S.split = null;
  if (tab.spaceId !== S.activeSpace) S.activeSpace = tab.spaceId;
  S.activeTab = id;
  tab.lastActive = Date.now();
  visibleIds().forEach(i => { const t = findTab(i); if (t) ensureView(t); });
  layout();
  views.get(id).webContents.focus();
  push();
}
function newTab(url, opts = {}) {
  const tab = { id: uid(), spaceId: opts.spaceId || S.activeSpace, kind: 'tab', url: url || NEWTAB, title: opts.title || (url ? url : 'New Tab'), favicon: null, lastActive: Date.now() };
  S.tabs.unshift(tab);
  activate(tab.id);
  return tab;
}
function openSettings() {
  const t = S.tabs.find(x => (x.url || '').includes('/ui/settings.html'));
  if (t) { t.spaceId = S.activeSpace; activate(t.id); } else newTab(SETTINGS_URL, { title: 'Settings' });
}
function closeTab(id) {
  const tab = findTab(id);
  if (!tab) return;
  const wasActive = S.activeTab === id;
  destroyView(id);
  if (tab.kind === 'tab') {
    S.tabs = S.tabs.filter(t => t.id !== id);
    if (!isInternal(tab.url)) closedStack.push({ url: tab.url, title: tab.title, favicon: tab.favicon, spaceId: tab.spaceId });
  } else if (tab.pinUrl) tab.url = tab.pinUrl; // unloading a pinned tab resets it, like Arc
  if (S.split && S.split.includes(id)) S.split = null;
  if (wasActive) {
    const next = S.tabs.find(t => t.id !== id && t.kind !== 'fav' && t.spaceId === S.activeSpace);
    if (next) activate(next.id); else { S.activeTab = null; newTab(); }
  } else { layout(); push(); }
}
function archiveTab(id) {
  const t = findTab(id);
  if (!t || t.kind !== 'tab' || isInternal(t.url)) return;
  S.archive.unshift({ id: t.id, spaceId: t.spaceId, url: t.url, title: t.title, favicon: t.favicon, at: Date.now() });
  S.archive = S.archive.slice(0, 100);
  closeTab(id);
}
function closeOthers(id) {
  const t = findTab(id);
  if (!t) return;
  activate(id);
  S.tabs.filter(x => x.kind === 'tab' && x.spaceId === t.spaceId && x.id !== id).forEach(x => closeTab(x.id));
}
function reopenClosed() {
  const c = closedStack.pop();
  if (!c) return;
  const t = newTab(c.url, { spaceId: c.spaceId });
  t.title = c.title; t.favicon = c.favicon; push();
}
function navigate(text) {
  const url = normalize(text);
  const tab = findTab(S.activeTab);
  if (!tab) return newTab(url);
  const had = views.has(tab.id);
  tab.url = url;
  const v = ensureView(tab);
  if (had) v.webContents.loadURL(url).catch(() => {});
  v.webContents.focus();
  push();
}
function reloadActive() {
  const wc = activeWC(), tab = findTab(S.activeTab);
  if (!wc || !tab) return;
  if (wc.getURL().startsWith('data:')) wc.loadURL(tab.url).catch(() => {}); else wc.reload();
}
function cycle(dir) {
  const list = spaceTabs();
  if (!list.length) return;
  const i = list.findIndex(t => t.id === S.activeTab);
  activate(list[(i + dir + list.length) % list.length].id);
}
function splitWith(id) {
  const t = findTab(id);
  if (!t || !S.activeTab || id === S.activeTab) return;
  S.split = [S.activeTab, id];
  ensureView(t);
  layout(); push();
}
function toggleSplit() {
  if (S.split) { S.split = null; layout(); push(); return; }
  const list = spaceTabs(), i = list.findIndex(t => t.id === S.activeTab);
  const other = list[(i + 1) % list.length];
  if (other && other.id !== S.activeTab) splitWith(other.id);
}
function zoom(d) { const w = activeWC(); if (w) w.setZoomLevel(Math.max(-3, Math.min(5, w.getZoomLevel() + d))); }
function focusUrl() { openCmd('current'); }

// ---------- spaces ----------
function switchSpace(id) {
  S.activeSpace = id;
  const cand = S.tabs.filter(t => t.spaceId === id && t.kind !== 'fav').sort((a, b) => (b.lastActive || 0) - (a.lastActive || 0))[0];
  if (cand) activate(cand.id); else { S.split = null; S.activeTab = null; newTab(null, { spaceId: id }); }
}
function cycleSpace(dir) {
  const i = S.spaces.findIndex(s => s.id === S.activeSpace);
  switchSpace(S.spaces[(i + dir + S.spaces.length) % S.spaces.length].id);
}
function deleteSpace(id) {
  if (S.spaces.length < 2) return;
  const n = S.tabs.filter(t => t.spaceId === id && t.kind !== 'fav').length;
  if (n && dialog.showMessageBoxSync(win, { type: 'warning', buttons: ['Cancel', 'Delete'], defaultId: 0, cancelId: 0, message: `Delete this pod and its ${n} tab${n > 1 ? 's' : ''}?` }) !== 1) return;
  const other = S.spaces.find(s => s.id !== id).id;
  S.tabs.forEach(t => { if (t.spaceId === id) { if (t.kind === 'fav') t.spaceId = other; else destroyView(t.id); } });
  S.tabs = S.tabs.filter(t => !(t.spaceId === id && t.kind !== 'fav'));
  S.archive = S.archive.filter(a => a.spaceId !== id);
  S.spaces = S.spaces.filter(s => s.id !== id);
  S.split = null;
  if (S.activeSpace === id || !findTab(S.activeTab)) switchSpace(other); else push();
}

// ---------- auto-archive ----------
function archiveCheck() {
  if (!settings.archiveHours) return;
  const limit = settings.archiveHours * 3600 * 1000, now = Date.now(), vis = visibleIds();
  let changed = false;
  for (const t of [...S.tabs]) {
    if (t.kind !== 'tab' || t.keep || vis.includes(t.id) || isInternal(t.url)) continue;
    const v = views.get(t.id);
    if (v && !v.webContents.isDestroyed() && v.webContents.isCurrentlyAudible()) continue;
    if (now - (t.lastActive || now) > limit) {
      destroyView(t.id);
      S.tabs = S.tabs.filter(x => x !== t);
      S.archive.unshift({ id: t.id, spaceId: t.spaceId, url: t.url, title: t.title, favicon: t.favicon, at: now });
      changed = true;
    }
  }
  if (changed) { S.archive = S.archive.slice(0, 100); push(); }
}
setInterval(archiveCheck, 60 * 1000);
setTimeout(archiveCheck, 10 * 1000);

// ---------- shortcuts ----------
function attachShortcuts(wc) {
  wc.on('before-input-event', (e, i) => {
    if (i.type !== 'keyDown') return;
    const c = i.control || i.meta, k = i.key.toLowerCase();
    const run = fn => { e.preventDefault(); fn(); };
    if (c && i.shift && k === 't') return run(reopenClosed);
    if (c && k === 't') return run(() => openCmd('new'));
    if (c && k === 'w') return run(() => S.activeTab && closeTab(S.activeTab));
    if (c && k === 'l') return run(() => openCmd('current'));
    if (c && k === 'k') return run(() => openCmd('cmd'));
    if (c && k === 'f') return run(openFind);
    if (c && k === 'b') return run(toggleSidebar);
    if (c && k === 'r') return run(reloadActive);
    if (c && k === ',') return run(openSettings);
    if (c && k === 'h') return run(openHistory);
    if (c && k === '\\') return run(toggleSplit);
    if (c && k === 'tab') return run(() => cycle(i.shift ? -1 : 1));
    if (c && (k === '=' || k === '+')) return run(() => zoom(0.5));
    if (c && k === '-') return run(() => zoom(-0.5));
    if (c && k === '0') return run(() => { const w = activeWC(); if (w) w.setZoomLevel(0); });
    if (c && i.alt && (k === 'arrowleft' || k === 'arrowright')) return run(() => cycleSpace(k === 'arrowright' ? 1 : -1));
    if (i.alt && k === 'arrowleft') return run(() => activeWC()?.navigationHistory.goBack());
    if (i.alt && k === 'arrowright') return run(() => activeWC()?.navigationHistory.goForward());
    if (k === 'f12') return run(() => activeWC()?.toggleDevTools());
    if (c && /^[1-9]$/.test(k)) { const sp = S.spaces[+k - 1]; if (sp) return run(() => switchSpace(sp.id)); }
  });
}

// ---------- settings ----------
let ctrlShown = false, ctrlLeaveT = null;
const ctrlHidden = () => settings.hideControls && !ctrlShown;
function syncOverlay() {
  const hidden = ctrlHidden();
  syncChrome();
}
function applySettings() {
  nativeTheme.themeSource = settings.theme;
  if (settings.autoHideSidebar && settings.spotlight === false) ensurePeek(); else hidePeek();
  if (peekOpen && peek) peek.setBounds(peekBounds());
  syncSidebar();
  syncOverlay();
  try { applyAppIcon(); } catch {}
  for (const v of views.values()) {
    if (!v.webContents.isDestroyed() && v.webContents.getURL().startsWith(SETTINGS_URL)) v.webContents.send('settings:changed', settings);
  }
}
// Zen-style: window buttons appear only while you hover the very top edge
setInterval(() => {
  if (!win || win.isDestroyed()) return;
  if (!settings.hideControls) { if (!ctrlShown) { ctrlShown = true; syncOverlay(); } return; }
  const p = screen.getCursorScreenPoint(), b = win.getContentBounds();
  const rx = p.x - b.x, ry = p.y - b.y;
  const inCluster = rx >= b.width - CL_W && ry <= 46;
  const inTop = win.isFocused() && rx >= 0 && rx < b.width && ry >= -8 && (ry <= 8 || (ctrlShown && inCluster));
  if (inTop) {
    if (ctrlLeaveT) { clearTimeout(ctrlLeaveT); ctrlLeaveT = null; }
    if (!ctrlShown) { ctrlShown = true; syncOverlay(); }
  } else if (ctrlShown && !ctrlLeaveT) {
    ctrlLeaveT = setTimeout(() => { ctrlLeaveT = null; ctrlShown = false; syncOverlay(); }, 380);
  }
}, 80);
nativeTheme.on('updated', () => { syncOverlay(); push(); });
const fromSettingsPage = e => /^file:.*\/ui\/settings\.html/.test((e.senderFrame && e.senderFrame.url) || '');
ipcMain.handle('settings:get', e => !fromSettingsPage(e) ? null : ({
  settings, defaults: DEFAULTS, customIconData: dataUrl(settings.customIcon, 96), newtabImageData: dataUrl(settings.newtabImage, 160),
  versions: { app: app.getVersion(), electron: process.versions.electron, chrome: process.versions.chrome, node: process.versions.node },
}));
ipcMain.handle('settings:set', (e, k, v) => {
  if (!fromSettingsPage(e) || !(k in DEFAULTS) || typeof v !== typeof DEFAULTS[k]) return false;
  if (k === 'theme' && !['system', 'light', 'dark'].includes(v)) return false;
  if (k === 'searchEngine' && !ENGINES[v]) return false;
  if (k === 'appColor' && v !== '' && !HEX.test(v)) return false;
  if (k === 'appIcon' && ![...ICON_NAMES, 'custom'].includes(v)) return false;
  if (k === 'newtabBg' && !['waves', 'custom', 'video'].includes(v)) return false;
  if (k === 'adblock' && !['off', 'standard', 'strict'].includes(v)) return false;
  if (k === 'effects' && !['full', 'balanced', 'off'].includes(v)) return false;
  if (k === 'sidebarMode' && !['off', 'docked', 'auto'].includes(v)) return false;
  if (k === 'winMaterial' && !['off', 'mica', 'acrylic'].includes(v)) return false;
  if (k === 'sidebarSide' && !['left', 'right'].includes(v)) return false;
  if (k === 'islandMode' && !['always', 'hover', 'off'].includes(v)) return false;
  if (k === 'podDock' && !['left', 'right', 'bottom', 'off'].includes(v)) return false;
  if (k === 'podIdle' && !['dots', 'hidden'].includes(v)) return false;
  if (k === 'customIcon' || k === 'newtabImage' || k === 'newtabVideo') return false;
  if (k === 'sidebarWidth') v = Math.min(380, Math.max(220, Math.round(v)));
  if (k === 'archiveHours') v = Math.max(0, Math.round(v));
  settings[k] = v; saveSettings(); applySettings();
  return true;
});
ipcMain.handle('settings:clear', async (e, what) => {
  if (!fromSettingsPage(e)) return false;
  if (what === 'cache') await clearAllCache();
  else if (what === 'cookies') await clearAllStorage();
  else if (what === 'archive') { S.archive = []; push(); }
  else if (what === 'history') { S.history = S.history.filter(h => (h.space || S.spaces[0].id) !== S.activeSpace); save(); }
  else if (what === 'reset') { settings = { ...DEFAULTS }; saveSettings(); applySettings(); }
  else return false;
  return true;
});

async function pickImage(title, destName, maxMB) {
  const r = await dialog.showOpenDialog(win, { title, properties: ['openFile'], filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'ico', 'webp'] }] });
  if (r.canceled || !r.filePaths[0]) return null;
  try {
    if (fs.statSync(r.filePaths[0]).size > maxMB * 1048576) { toast('That image is too large'); return null; }
    const dest = path.join(DATA_DIR, destName + path.extname(r.filePaths[0]).toLowerCase());
    fs.copyFileSync(r.filePaths[0], dest);
    return dest;
  } catch { return null; }
}
ipcMain.handle('settings:pickIcon', async e => {
  if (!fromSettingsPage(e)) return null;
  const dest = await pickImage('Choose an icon for Orca', 'custom-icon', 8);
  if (!dest) return null;
  settings.customIcon = dest; settings.appIcon = 'custom'; saveSettings(); applySettings();
  return dataUrl(dest, 96);
});
ipcMain.handle('settings:pickNewtab', async e => {
  if (!fromSettingsPage(e)) return null;
  const dest = await pickImage('Choose a new tab background', 'newtab-bg', 12);
  if (!dest) return null;
  settings.newtabImage = dest; settings.newtabBg = 'custom'; saveSettings(); applySettings();
  return dataUrl(dest, 160);
});
const fromNewtab = e => /^file:.*\/newtab\.html/.test((e.senderFrame && e.senderFrame.url) || '');
ipcMain.handle('newtab:get', e => {
  if (!fromNewtab(e)) return null;
  let img = '';
  try {
    if (settings.newtabBg === 'custom' && settings.newtabImage) {
      const ext = path.extname(settings.newtabImage).slice(1).toLowerCase().replace('jpg', 'jpeg');
      img = `data:image/${ext};base64,` + fs.readFileSync(settings.newtabImage).toString('base64');
    }
  } catch {}
  let video = '';
  try { if (settings.newtabBg === 'video' && settings.newtabVideo && fs.existsSync(settings.newtabVideo)) video = pathToFileURL(settings.newtabVideo).href; } catch {}
  return { bg: settings.newtabBg, img, video };
});

const fromHistory = e => /^file:.*\/ui\/history\.html/.test((e.senderFrame && e.senderFrame.url) || '');
ipcMain.handle('history:get', e => (fromHistory(e) ? S.history.filter(h => (h.space || S.spaces[0].id) === S.activeSpace).map(h => ({ url: h.url, title: h.title, at: h.at, favicon: h.favicon || '' })) : null));
ipcMain.handle('history:remove', (e, url) => { if (!fromHistory(e)) return false; S.history = S.history.filter(h => !(h.url === String(url) && (h.space || S.spaces[0].id) === S.activeSpace)); save(); return true; });
ipcMain.handle('history:clear', e => { if (!fromHistory(e)) return false; S.history = S.history.filter(h => (h.space || S.spaces[0].id) !== S.activeSpace); save(); return true; });
ipcMain.handle('history:open', (e, url, inNew) => {
  if (!fromHistory(e) || !/^https?:/i.test(String(url))) return false;
  if (inNew) newTab(String(url)); else navigate(String(url));
  return true;
});

// ---------- IPC (sidebar UI) ----------
const actions = {
  ready: () => { push(); layout(); },
  copyurl: () => { const t = findTab(S.activeTab); if (t && !isInternal(t.url)) { clipboard.writeText(t.url); toast('Link copied'); } },
  clear: () => {
    let n = 0;
    for (const t of [...S.tabs]) {
      if (t.kind !== 'tab' || t.spaceId !== S.activeSpace || t.id === S.activeTab || (S.split && S.split.includes(t.id)) || t.keep || isInternal(t.url)) continue;
      S.archive.unshift({ id: t.id, spaceId: t.spaceId, url: t.url, title: t.title, favicon: t.favicon, at: Date.now() });
      destroyView(t.id); S.tabs = S.tabs.filter(x => x !== t); n++;
    }
    S.archive = S.archive.slice(0, 100);
    layout(); push();
    toast(n ? `Archived ${n} tab${n > 1 ? 's' : ''}` : 'Nothing to clear');
  },
  uiDone: () => { const w = activeWC(); if (w) w.focus(); },
  newtab: () => openCmd('new'),
  cmd: mode => openCmd(mode === 'current' ? 'current' : mode === 'new' ? 'new' : 'cmd'),
  settings: openSettings,
  history: openHistory,
  activate: id => activate(id),
  close: id => closeTab(id),
  navigate: text => navigate(text),
  back: () => activeWC()?.navigationHistory.goBack(),
  forward: () => activeWC()?.navigationHistory.goForward(),
  reload: reloadActive,
  mute: id => { const v = views.get(id); if (v && !v.webContents.isDestroyed()) { v.webContents.setAudioMuted(!v.webContents.isAudioMuted()); push(); } },
  resetpin: id => {
    const t = findTab(id);
    if (!t || !t.pinUrl) return;
    t.url = t.pinUrl;
    if (views.has(id)) views.get(id).webContents.loadURL(t.pinUrl).catch(() => {});
    activate(id);
  },
  space: id => switchSpace(id),
  newspace: (name, color, icon, sep) => {
    const id = uid();
    S.spaces.push({ id, name: (name || 'Pod').slice(0, 24), color: HEX.test(color) ? color : PRESETS[S.spaces.length % PRESETS.length], icon: typeof icon === 'string' ? icon.slice(0, 8) : '', profile: sep === false ? 'default' : id });
    switchSpace(id);
  },
  editspace: (id, name, color, icon, sep) => {
    const s = S.spaces.find(x => x.id === id);
    if (!s) return;
    s.name = (name || s.name).slice(0, 24);
    if (HEX.test(color)) s.color = color;
    if (typeof icon === 'string') s.icon = icon.slice(0, 8);
    if (typeof sep === 'boolean') {
      const want = sep ? (s.profile && s.profile !== 'default' ? s.profile : s.id) : 'default';
      if (want !== (s.profile || 'default')) {
        s.profile = want;
        S.tabs.filter(t => t.spaceId === s.id && t.kind !== 'fav').forEach(t => destroyView(t.id));
        const at = findTab(S.activeTab);
        if (at && at.spaceId === s.id && at.kind !== 'fav') activate(at.id);
      }
    }
    push();
  },
  toggleSidebar,
  splitRatio: clientX => {
    if (!S.split) return;
    const [W] = win.getContentSize();
    const x = Math.max(sideW, GAP), w = W - x - GAP;
    S.splitRatio = Math.min(0.8, Math.max(0.2, (clientX - x - GAP / 2) / (w - GAP)));
    layout(); save();
  },
  splitSwap: () => { if (S.split) { S.split = [S.split[1], S.split[0]]; layout(); push(); } },
  splitExit: () => { S.split = null; layout(); push(); },
  reorder: (fromId, toId, kind) => {
    const f = findTab(fromId);
    if (!f || fromId === toId) return;
    const to = toId ? findTab(toId) : null;
    S.tabs = S.tabs.filter(t => t !== f);
    const k = to ? to.kind : (kind || 'tab');
    f.spaceId = S.activeSpace;
    if (k !== 'tab' && !f.pinUrl) f.pinUrl = f.url;
    if (k === 'tab') delete f.pinUrl;
    f.kind = k;
    if (to && to.folderId) f.folderId = to.folderId; else delete f.folderId;
    S.tabs.splice(to ? S.tabs.indexOf(to) : S.tabs.length, 0, f);
    push();
  },
  toPod: (id, pod) => {
    const t = findTab(id), sp = S.spaces.find(s => s.id === pod); if (!t || !sp || t.spaceId === pod) return;
    const was = S.activeTab === id; sleepingAt.set(t, Date.now()); destroyView(id); delete t.folderId; t.spaceId = pod; if (S.split && S.split.includes(id)) S.split = null;
    if (was) { const next = S.tabs.find(x => x.id !== id && x.kind !== 'fav' && x.spaceId === S.activeSpace); if (next) activate(next.id); else { S.activeTab = null; newTab(); } } else layout();
    push(); toast('Moved to ' + sp.name);
  },
  restore: id => {
    const a = S.archive.find(x => x.id === id);
    if (!a) return;
    S.archive = S.archive.filter(x => x !== a);
    const t = newTab(a.url, { spaceId: a.spaceId });
    t.title = a.title; t.favicon = a.favicon; push();
  },
  tabMenu: id => {
    const t = findTab(id);
    if (!t) return;
    const items = [];
    if (t.kind === 'tab') items.push({ label: 'Pin to space', click: () => { t.kind = 'pinned'; t.pinUrl = t.url; push(); } });
    if (t.kind !== 'fav') items.push({ label: 'Add to favourites', click: () => { t.kind = 'fav'; t.pinUrl = t.pinUrl || t.url; push(); } });
    if (t.kind !== 'tab') items.push({ label: 'Unpin', click: () => { t.kind = 'tab'; t.spaceId = S.activeSpace; delete t.pinUrl; push(); } });
    items.push({ type: 'separator' });
    if (S.split) items.push({ label: 'Exit split view', click: () => actions.splitExit() });
    else if (id !== S.activeTab) items.push({ label: 'Open in split view', click: () => splitWith(id) });
    items.push({ label: 'Duplicate', click: () => newTab(t.url, { spaceId: t.spaceId }) });
    items.push({ label: 'Copy link', click: () => clipboard.writeText(t.url) });
    if (t.kind === 'tab' && !isInternal(t.url)) {
      items.push({ type: 'separator' });
      items.push({ label: 'Keep this tab (never auto-archive)', type: 'checkbox', checked: !!t.keep, click: () => { t.keep = !t.keep; push(); } });
      items.push({ label: 'Archive now', click: () => archiveTab(id) });
      items.push({ label: 'Close other tabs', click: () => closeOthers(id) });
    }
    items.push({ type: 'separator' }, { label: t.kind === 'tab' ? 'Close tab' : 'Unload tab', click: () => closeTab(id) });
    Menu.buildFromTemplate(items).popup({ window: win });
  },
  spaceMenu: id => {
    const s = S.spaces.find(x => x.id === id);
    if (!s) return;
    Menu.buildFromTemplate([
      { label: 'Edit pod…', click: () => activeUI().send('edit-space', id) },
      { type: 'separator' },
      { label: 'Delete pod', enabled: S.spaces.length > 1, click: () => deleteSpace(id) },
    ]).popup({ window: win });
  },
};
// ---------- custom (HTML) context menus for tabs + spaces ----------
let MENU = new Map();
function menuOut(list) {
  MENU = new Map();
  return list.map((it, i) => {
    if (it.type === 'separator') return { sep: true };
    const id = 'm' + i;
    if (it.click) MENU.set(id, it.click);
    return { id, label: it.label, checked: it.type === 'checkbox' ? !!it.checked : undefined, enabled: it.enabled !== false, danger: !!it.danger, client: it.client };
  });
}
actions.menuRun = id => { const f = MENU.get(id); if (f) f(); };
actions.tabMenu = id => {
  const t = findTab(id);
  if (!t) return [];
  const items = [];
  if (t.kind === 'tab') items.push({ label: 'Pin to space', click: () => { t.kind = 'pinned'; t.pinUrl = t.url; push(); } });
  if (t.kind !== 'fav') items.push({ label: 'Add to favourites', click: () => { t.kind = 'fav'; t.pinUrl = t.pinUrl || t.url; push(); } });
  if (t.kind !== 'tab') items.push({ label: 'Unpin', click: () => { t.kind = 'tab'; t.spaceId = S.activeSpace; delete t.pinUrl; push(); } });
  items.push({ type: 'separator' });
  if (S.split) items.push({ label: 'Exit split view', click: () => actions.splitExit() });
  else if (id !== S.activeTab) items.push({ label: 'Open in split view', click: () => splitWith(id) });
  items.push({ label: 'Duplicate', click: () => newTab(t.url, { spaceId: t.spaceId }) });
  items.push({ label: 'Copy link', click: () => { clipboard.writeText(t.url); toast('Link copied'); } });
  if (t.kind === 'tab' && !isInternal(t.url)) {
    items.push({ type: 'separator' });
    items.push({ label: 'Keep this tab (never auto-archive)', type: 'checkbox', checked: !!t.keep, click: () => { t.keep = !t.keep; push(); } });
    items.push({ label: 'Archive now', click: () => archiveTab(id) });
    items.push({ label: 'Close other tabs', click: () => closeOthers(id) });
  }
  items.push({ type: 'separator' }, { label: t.kind === 'tab' ? 'Close tab' : 'Unload tab', danger: true, click: () => closeTab(id) });
  return menuOut(items);
};
actions.spaceMenu = id => {
  if (!S.spaces.find(x => x.id === id)) return [];
  return menuOut([
    { label: 'Edit pod…', client: 'edit' },
    { type: 'separator' },
    { label: 'Delete pod', enabled: S.spaces.length > 1, danger: true, click: () => deleteSpace(id) },
  ]);
};

ipcMain.handle('act', (e, name, ...args) =>
  (e.sender === win?.webContents || (peek && e.sender === peek.webContents) ? actions[name]?.(...args) : undefined));

// ---------- page extras: context menu + find results ----------
function pageExtras(wc, tab) {
  wc.on('found-in-page', (_, r) => { if (findOpen) sendOv(findV, 'result', { active: r.activeMatchOrdinal, total: r.matches }); });
  wc.on('context-menu', (_, p) => {
    const items = [];
    if (p.linkURL) items.push(
      { label: 'Open link in Glance', click: () => openGlance(p.linkURL) },
      { label: 'Open link in new tab', click: () => newTab(p.linkURL, { spaceId: tab.spaceId }) },
      { label: 'Copy link address', click: () => clipboard.writeText(p.linkURL) }, { type: 'separator' });
    if (p.mediaType === 'video') items.push({ label: 'Picture in picture', click: () => togglePip() }, { type: 'separator' });
    if (p.mediaType === 'image') items.push(
      { label: 'Open image in new tab', click: () => newTab(p.srcURL, { spaceId: tab.spaceId }) },
      { label: 'Copy image address', click: () => clipboard.writeText(p.srcURL) },
      { label: 'Save image as…', click: () => wc.downloadURL(p.srcURL) }, { type: 'separator' });
    if (p.isEditable) items.push(
      { label: 'Cut', role: 'cut', enabled: p.editFlags.canCut }, { label: 'Copy', role: 'copy', enabled: p.editFlags.canCopy },
      { label: 'Paste', role: 'paste', enabled: p.editFlags.canPaste }, { label: 'Select all', role: 'selectAll' }, { type: 'separator' });
    else if (p.selectionText) items.push(
      { label: 'Copy', role: 'copy' },
      { label: 'Search “' + p.selectionText.trim().slice(0, 24) + '”', click: () => newTab(normalize(p.selectionText), { spaceId: tab.spaceId }) },
      { type: 'separator' });
    items.push(
      { label: 'Back', enabled: wc.navigationHistory.canGoBack(), click: () => wc.navigationHistory.goBack() },
      { label: 'Forward', enabled: wc.navigationHistory.canGoForward(), click: () => wc.navigationHistory.goForward() },
      { label: 'Reload', click: reloadActive }, { label: 'Reader mode', click: () => toggleReader() }, { type: 'separator' },
      { label: 'Inspect', click: () => wc.inspectElement(p.x, p.y) });
    Menu.buildFromTemplate(items).popup({ window: win });
  });
}

// ---------- overlays: command bar, find bar, glance ----------
let cmdV = null, cmdOpen = false, findV = null, findOpen = false, glUI = null, glPage = null, glUrl = '', glOpen = false, glAnim = null, glRectSent = false;
const ENGINE_NAMES = { google: 'Google', duckduckgo: 'DuckDuckGo', bing: 'Bing', brave: 'Brave Search', ecosia: 'Ecosia', startpage: 'Startpage' };
const alive = v => !!v && !v.webContents.isDestroyed();
const isDark = () => nativeTheme.shouldUseDarkColors;
function makeOverlay(file, hash) {
  const v = new WebContentsView({ webPreferences: { preload: path.join(__dirname, 'overlay-preload.js'), sandbox: true, contextIsolation: true } });
  v.setBackgroundColor('#00000000');
  v.setVisible(false);
  win.contentView.addChildView(v);
  v.webContents.loadFile(path.join(__dirname, 'ui', file), hash ? { hash } : undefined);
  return v;
}
function sendOv(v, name, payload) {
  if (!alive(v)) return;
  const go = () => v.webContents.send('ov-' + name, payload);
  if (v.webContents.isLoading()) v.webContents.once('did-finish-load', go); else go();
}
function contentRect() { const [W, H] = win.getContentSize(); return { x: 0, y: TOPY(), width: W, height: H - TOPY() }; }
function findRect() { const [W] = win.getContentSize(); return { x: W - 392, y: TOPY() + 8, width: 384, height: 60 }; }

async function sendSnap(v) {
  const w = activeWC(), tv = views.get(S.activeTab);
  if (!w || !tv) return;
  try {
    const img = await w.capturePage();
    if (img.isEmpty()) return;
    const b = tv.getBounds();
    const data = 'data:image/jpeg;base64,' + img.resize({ width: Math.min(900, img.getSize().width) }).toJPEG(55).toString('base64');
    sendOv(v, 'snap', { img: data, x: b.x, y: b.y - TOPY(), w: b.width, h: b.height });
  } catch {}
}
function cmdActions() {
  return [
    { name: 'newspace', label: 'New pod', hint: '' },
    { name: 'settings', label: 'Open settings', hint: 'Ctrl+,' },
    { name: 'history', label: 'Open history', hint: 'Ctrl+H' },
    { name: 'split', label: 'Toggle split view', hint: 'Ctrl+\\' },
    { name: 'sidebar', label: 'Toggle compact mode (auto-hide sidebar)', hint: 'Ctrl+B' },
    { name: 'find', label: 'Find in page', hint: 'Ctrl+F' },
    { name: 'reopen', label: 'Reopen closed tab', hint: 'Ctrl+Shift+T' },
    { name: 'clear', label: 'Clear unpinned tabs (archive)', hint: '' },
    { name: 'copyurl', label: 'Copy page address', hint: '' },
    { name: 'devtools', label: 'Developer tools', hint: 'F12' },
  ];
}
function openCmd(mode) {
  if (!alive(cmdV)) cmdV = makeOverlay('command.html');
  closeFind();
  const cur = findTab(S.activeTab);
  const spaceName = id => (S.spaces.find(s => s.id === id) || {}).name || '';
  win.contentView.addChildView(cmdV);
  cmdV.setBounds(contentRect());
  cmdV.setVisible(true);
  cmdOpen = true;
  sendOv(cmdV, 'open', {
    mode, dark: isDark(), fx: settings.effects, calm: !!settings.reduceMotion, engine: ENGINE_NAMES[settings.searchEngine] || 'Google',
    text: mode === 'current' && cur && !isInternal(cur.url) ? cur.url : '',
    tabs: S.tabs.filter(t => t.url !== NEWTAB && t.spaceId === S.activeSpace).map(t => ({ id: t.id, kind: t.kind, title: t.title, url: t.url.startsWith(SETTINGS_URL) ? 'orca://settings' : t.url.startsWith(HISTORY_URL) ? 'orca://history' : t.url, favicon: t.favicon, space: t.kind === 'fav' ? 'Favourites' : spaceName(t.spaceId) })),
    history: S.history.filter(h => (h.space || S.spaces[0].id) === S.activeSpace).slice(0, 200).map(h => ({ url: h.url, title: h.title })),
    actions: cmdActions(), notes: SD.notes.slice(0, 100), scenes: Object.entries(SD.scenes).map(([name, u]) => ({ name, n: u.length })), clips: clipList(), activeSpace: S.activeSpace, pods: S.spaces.map(s => ({ id: s.id, name: s.name, sep: !!s.profile && s.profile !== 'default', n: S.tabs.filter(t => t.spaceId === s.id).length })),
  });
  cmdV.webContents.focus();
  sendSnap(cmdV);
}
function closeCmd() {
  if (!cmdOpen) return;
  cmdOpen = false;
  if (alive(cmdV)) cmdV.setVisible(false);
  const w = activeWC(); if (w) w.focus();
}
function runAction(name) {
  const map = {
    newspace: () => { if (settings.autoHideSidebar) showPeek(false); activeUI().send('edit-space', null); },
    settings: openSettings, history: openHistory, split: toggleSplit, sidebar: toggleSidebar, find: openFind, reopen: reopenClosed,
    clear: () => actions.clear(), copyurl: () => actions.copyurl(), devtools: () => activeWC()?.toggleDevTools(),
  };
  (map[name] || (() => {}))();
}

function openFind() {
  if (!activeWC()) return;
  if (!alive(findV)) findV = makeOverlay('find.html');
  closeCmd();
  win.contentView.addChildView(findV);
  findV.setBounds(findRect());
  findV.setVisible(true);
  findOpen = true;
  sendOv(findV, 'open', { dark: isDark(), fx: settings.effects });
  findV.webContents.focus();
}
function closeFind() {
  if (!findOpen) return;
  findOpen = false;
  if (alive(findV)) findV.setVisible(false);
  const w = activeWC(); if (w) { w.stopFindInPage('clearSelection'); w.focus(); }
}

function layoutGlance(sc = 1) {
  if (!glOpen || !alive(glUI) || !alive(glPage)) return;
  const [W, H] = win.getContentSize();
  const ax = Math.max(sideW, GAP), aw = W - ax - GAP, ah = H - TOPY() - GAP;
  const pw = Math.round(aw * 0.78), ph = Math.round(ah * 0.86);
  const x = ax + Math.round((aw - pw) / 2), y = TOPY() + Math.round((ah - ph) / 2);
  glUI.setBounds({ x: 0, y: TOPY(), width: W, height: H - TOPY() });
  glPage.setBounds({ x: Math.round(x + pw * (1 - sc) / 2), y: Math.round(y + ph * (1 - sc) / 2), width: Math.round(pw * sc), height: Math.round(ph * sc) });
  if (sc !== 1) { if (glRectSent) return; glRectSent = true; }
  let host = ''; try { host = new URL(glUrl).hostname; } catch {}
  sendOv(glUI, 'rect', { x, y: y - TOPY(), w: pw, h: ph, dark: isDark(), fx: settings.effects, host });
}
function openGlance(url) {
  if (!/^https?:/i.test(url)) return;
  closeGlance();
  closeCmd(); closeFind();
  glUI = makeOverlay('glance.html');
  sendSnap(glUI);
  glPage = new WebContentsView({ webPreferences: { sandbox: true, contextIsolation: true } });
  glPage.setBackgroundColor('#ffffff');
  try { glPage.setBorderRadius(14); } catch {}
  const wc = glPage.webContents;
  wc.setUserAgent(wc.getUserAgent().replace(/\sElectron\/\S+/, '').replace(/\sorca\/\S+/i, ''));
  wc.setWindowOpenHandler(({ url: u }) => { wc.loadURL(u).catch(() => {}); return { action: 'deny' }; });
  wc.on('did-navigate', (_, u) => { glUrl = u; layoutGlance(); });
  wc.on('before-input-event', (e, i) => { if (i.type === 'keyDown' && i.key === 'Escape') { e.preventDefault(); closeGlance(); } });
  win.contentView.addChildView(glPage);
  glUrl = url; glOpen = true;
  glUI.setVisible(true);
  glPage.setVisible(true);
  glRectSent = false;
  const t0 = Date.now(); clearInterval(glAnim);
  glAnim = setInterval(() => { const p = Math.min(1, (Date.now() - t0) / 240), e = 1 - Math.pow(1 - p, 3); layoutGlance(0.9 + 0.1 * e); if (p >= 1) { clearInterval(glAnim); layoutGlance(); } }, 16);
  wc.loadURL(url).catch(() => {});
  wc.focus();
}
function closeGlance() {
  if (!glOpen && !glUI) return;
  glOpen = false; clearInterval(glAnim);
  for (const v of [glPage, glUI]) if (alive(v)) { try { win.contentView.removeChildView(v); } catch {} v.webContents.close(); }
  glPage = glUI = null;
  const w = activeWC(); if (w) w.focus();
}

ipcMain.on('ov', (e, name, p) => {
  const from = v => alive(v) && e.sender === v.webContents;
  if (from(cmdV)) {
    if (name === 'close') return closeCmd();
    if (name === 'closetab') { // the X on a favicon: close the page but keep Spotlight open
      if (findTab(String(p))) { closeTab(String(p)); win.contentView.addChildView(cmdV); raiseChrome(); cmdV.webContents.focus(); sendSnap(cmdV); }
      return;
    }
    if (name === 'submit' && p) {
      const mode = p.mode;
      closeCmd();
      if (p.type === 'tab') activate(String(p.id));
      else if (p.type === 'action') runAction(String(p.name));
      else if (p.type === 'url') {
        const text = String(p.text || '').trim();
        if (!text) return;
        if (mode !== 'current' || !S.activeTab) newTab(normalize(text)); else navigate(text);
      }
    }
  } else if (from(findV)) {
    if (name === 'close') return closeFind();
    if (name === 'query' && p) {
      const w = activeWC(); if (!w) return;
      const text = String(p.text || '');
      if (!text) { w.stopFindInPage('clearSelection'); return sendOv(findV, 'result', { active: 0, total: 0 }); }
      w.findInPage(text, { forward: p.forward !== false, findNext: !!p.next });
    }
  } else if (from(glUI)) {
    if (name === 'close') return closeGlance();
    if (name === 'open' || name === 'split') {
      const url = glUrl;
      closeGlance();
      const prev = S.activeTab, t = newTab(url);
      if (name === 'split' && prev && findTab(prev)) { S.split = [prev, t.id]; ensureView(findTab(prev)); layout(); push(); }
    }
  }
});
ipcMain.on('orca:glance', (e, url) => { if ([...views.values()].some(v => v.webContents === e.sender)) openGlance(String(url)); });

// ---------- custom window chrome: drag strip + hover-reveal controls ----------
let stripV = null, clusterV = null, dragging = null, clHideT = null;
const CL_W = 410, CL_H = 46, STRIP_H = 6;
const clusterWanted = () => !settings.hideControls || ctrlShown;
const stripWanted = () => settings.hideControls || settings.autoHideSidebar;
function chromeRects() {
  const [W] = win.getContentSize(), cw = sbGeom().docked ? 132 : CL_W;
  return { strip: { x: 0, y: 0, width: W - cw, height: STRIP_H }, cluster: { x: W - cw, y: 0, width: cw, height: settings.hideControls ? CL_H : TOP_BASE + 6 } };
}
function syncChrome() {
  if (!win || win.isDestroyed()) return;
  const r = chromeRects();
  if (stripWanted()) {
    if (!alive(stripV)) stripV = makeOverlay('chrome.html', 'strip');
    win.contentView.addChildView(stripV);
    stripV.setBounds(r.strip); stripV.setVisible(true);
  } else if (alive(stripV)) stripV.setVisible(false);
  if (clusterWanted()) {
    if (!alive(clusterV)) { clusterV = makeOverlay('chrome.html', 'cluster'); clusterV.webContents.once('did-finish-load', () => push()); }
    clearTimeout(clHideT);
    win.contentView.addChildView(clusterV);
    clusterV.setBounds(r.cluster); clusterV.setVisible(true);
    sendOv(clusterV, 'chrome', { show: true, dark: isDark(), max: win.isMaximized() });
  } else if (alive(clusterV)) {
    sendOv(clusterV, 'chrome', { show: false });
    clearTimeout(clHideT);
    clHideT = setTimeout(() => { if (!clusterWanted() && alive(clusterV)) clusterV.setVisible(false); }, 200);
  }
}
function layoutChrome() {
  if (!win || win.isDestroyed()) return;
  const r = chromeRects();
  if (alive(stripV)) stripV.setBounds(r.strip);
  if (alive(clusterV)) clusterV.setBounds(r.cluster);
}
function raiseChrome() {
  if (!win || win.isDestroyed()) return;
  if (stripWanted() && alive(stripV)) win.contentView.addChildView(stripV);
  if (alive(clusterV) && clusterWanted()) win.contentView.addChildView(clusterV);
}
ipcMain.on('ov', (e, name) => {
  const fromC = v => alive(v) && e.sender === v.webContents;
  if (!fromC(stripV) && !fromC(clusterV)) return;
  if (name === 'min') win.minimize();
  else if (name === 'max') { if (win.isMaximized()) win.unmaximize(); else win.maximize(); }
  else if (name === 'close') win.close();
  else if (name === 'back') activeWC()?.navigationHistory.goBack();
  else if (name === 'forward') activeWC()?.navigationHistory.goForward();
  else if (name === 'dragstart') { const c = screen.getCursorScreenPoint(), [wx, wy] = win.getPosition(); dragging = { sx: c.x, sy: c.y, wx, wy }; if (!dragT) dragT = setInterval(dragStep, 8); }
  else if (name === 'dragend') dragging = null;
});
let dragT = null;
function dragStep() {
  if (!dragging || !win || win.isDestroyed() || win.isMaximized()) { clearInterval(dragT); dragT = null; return; }
  const c = screen.getCursorScreenPoint();
  win.setPosition(dragging.wx + c.x - dragging.sx, dragging.wy + c.y - dragging.sy);
}

function openHistory() {
  const t = S.tabs.find(x => (x.url || '').includes('/ui/history.html'));
  if (t) { t.spaceId = S.activeSpace; activate(t.id); } else newTab(HISTORY_URL, { title: 'History' });
}

// ---------- window ----------
function createWindow() {
  const b = S.bounds || {}, dark = nativeTheme.shouldUseDarkColors;
  win = new BrowserWindow({
    width: b.width || 1400, height: b.height || 900, x: b.x, y: b.y, minWidth: 820, minHeight: 520,
    show: false, icon: resolveIcon(), backgroundColor: dark ? '#111116' : '#f2f2f6',
    titleBarStyle: 'hidden',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true },
  });
  if (S.maximized) win.maximize();
  win.once('ready-to-show', () => { win.show(); try { applyAppIcon(); } catch {} });
  sideW = settings.autoHideSidebar ? 0 : settings.sidebarWidth;
  win.loadFile(path.join(__dirname, 'ui', 'shell.html'));
  win.on('resize', () => {
    layout();
    if (peekOpen && peek) peek.setBounds(peekBounds());
    if (cmdOpen && alive(cmdV)) cmdV.setBounds(contentRect());
    if (findOpen && alive(findV)) findV.setBounds(findRect());
    layoutGlance();
    layoutChrome();
  });
  win.on('app-command', (e, cmd) => {
    if (cmd === 'browser-backward') activeWC()?.navigationHistory.goBack();
    if (cmd === 'browser-forward') activeWC()?.navigationHistory.goForward();
  });
  win.on('close', () => {
    S.maximized = win.isMaximized();
    if (!S.maximized) S.bounds = win.getBounds();
    try { fs.writeFileSync(STATE_FILE, JSON.stringify(S)); fs.writeFileSync(SETTINGS_FILE, JSON.stringify(settings)); } catch {}
  });
  win.on('maximize', syncChrome);
  win.on('unmaximize', syncChrome);
  attachShortcuts(win.webContents);
  win.webContents.once('did-finish-load', () => {
    syncOverlay();
    if (settings.autoHideSidebar && settings.spotlight === false) ensurePeek();
    const cur = findTab(S.activeTab) ||
      S.tabs.filter(t => t.spaceId === S.activeSpace && t.kind !== 'fav').sort((a, b) => (b.lastActive || 0) - (a.lastActive || 0))[0];
    cur ? activate(cur.id) : newTab();
  });
}

app.whenReady().then(() => {
  load();
  nativeTheme.themeSource = settings.theme;
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb, details) => {
    if (['fullscreen', 'clipboard-sanitized-write', 'pointerLock'].includes(perm)) return cb(true);
    let host = 'This site'; try { host = new URL(details.requestingUrl).hostname || host; } catch {}
    dialog.showMessageBox(win, { type: 'question', buttons: ['Block', 'Allow'], defaultId: 0, cancelId: 0, message: `${host} wants permission: ${perm}` })
      .then(r => cb(r.response === 1));
  });
  createWindow();
});
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on('window-all-closed', () => app.quit());

// =====================================================================
// Orca extras: space sessions, ad blocker, permissions, downloads,
// bookmarks, Echo, Dive, updates
// =====================================================================
const { shell, Notification } = require('electron');
Object.assign(DEFAULTS, { newtabVideo: '', diveBlock: '', adblock: 'standard' });
const DOWNLOADS_URL = pathToFileURL(path.join(__dirname, 'ui', 'downloads.html')).href;
const BOOKMARKS_URL = pathToFileURL(path.join(__dirname, 'ui', 'bookmarks.html')).href;
const viewsAt = base => [...views.values()].filter(v => !v.webContents.isDestroyed() && v.webContents.getURL().startsWith(base)).map(v => v.webContents);
function openInternal(url, title) {
  const t = S.tabs.find(x => (x.url || '').includes('/ui/' + url.split('/').pop()));
  if (t) { t.spaceId = S.activeSpace; activate(t.id); } else newTab(url, { title });
}
const blockedBy = new Map();
let dive = null, diveT = null;
const dlItems = new Map();
const inPod = x => (x.space || S.spaces[0].id) === S.activeSpace; // bookmarks and downloads belong to a pod; old ones belong to the first
function extraState() {
  const t = findTab(S.activeTab), w = activeWC();
  return {
    dive: dive ? { until: dive.until, total: dive.total } : null,
    dlBusy: dlItems.size,
    starred: !!(t && (S.bookmarks || []).some(b => b.url === t.url && (b.space || S.spaces[0].id) === t.spaceId)),
    blocked: w ? (blockedBy.get(w.id) || 0) : 0,
  };
}

// ---------- one session per space (separate cookies + sign-ins) ----------
const allSessions = new Set();
function partitionFor(tab) {
  const sp = S.spaces.find(s => s.id === tab.spaceId);
  return sp && sp.profile && sp.profile !== 'default' ? 'persist:orca-' + sp.profile : null;
}
async function everySession(fn) {
  const list = [session.defaultSession];
  for (const sp of S.spaces) if (sp.profile && sp.profile !== 'default') list.push(session.fromPartition('persist:orca-' + sp.profile));
  for (const s of list) { try { await fn(s); } catch {} }
}
const clearAllStorage = () => everySession(s => s.clearStorageData());
const clearAllCache = () => everySession(s => s.clearCache());
function setupSession(ses) {
  if (allSessions.has(ses)) return;
  allSessions.add(ses);
  ses.setPermissionRequestHandler(permRequest);
  ses.on('will-download', onWillDownload);
  blockIn(ses);
}

// ---------- ad + tracker blocker (Ghostery engine: EasyList, EasyPrivacy, uBlock filters, cosmetic filters, scriptlets) ----------
let activeBlocker = null, adMode = null, adState = 'off';
const blockers = {};
const BASIC_RE = /(^|\.)(doubleclick\.net|googlesyndication\.com|googleadservices\.com|googletagservices\.com|google-analytics\.com|googletagmanager\.com|connect\.facebook\.net|scorecardresearch\.com|taboola\.com|outbrain\.com|criteo\.(com|net)|adnxs\.com|rubiconproject\.com|pubmatic\.com|openx\.net|amazon-adsystem\.com|adsrvr\.org|hotjar\.com|mixpanel\.com|quantserve\.com|moatads\.com|casalemedia\.com|advertising\.com|smartadserver\.com|teads\.tv|adform\.net|ads-twitter\.com|serving-sys\.com)$/;
function countBlock(id) { blockedBy.set(id, (blockedBy.get(id) || 0) + 1); S.adTotal = (S.adTotal || 0) + 1; push(); }
const AD_URLS = ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'];
function netFilter(ses, blocker) {
  ses.webRequest.onBeforeRequest({ urls: AD_URLS }, (d, cb) => blocker.onBeforeRequest(d, r => { if (r && (r.cancel || r.redirectURL)) countBlock(d.webContentsId); cb(r); }));
  ses.webRequest.onHeadersReceived({ urls: AD_URLS }, (d, cb) => blocker.onHeadersReceived(d, cb));
}
function basicFilter(ses) {
  ses.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*'] }, (d, cb) => {
    let h = ''; try { h = new URL(d.url).hostname; } catch {}
    const hit = d.resourceType !== 'mainFrame' && BASIC_RE.test(h);
    if (hit) countBlock(d.webContentsId);
    cb({ cancel: hit });
  });
}
function clearFilters(ses) { try { ses.webRequest.onBeforeRequest(null); ses.webRequest.onHeadersReceived(null); } catch {} }
function blockIn(ses) {
  if (!adMode || adMode === 'off') return clearFilters(ses);
  if (activeBlocker) netFilter(ses, activeBlocker); else if (adState === 'basic') basicFilter(ses);
}
async function getBlocker(mode) {
  if (!blockers[mode]) blockers[mode] = (async () => {
    const { ElectronBlocker } = require('@ghostery/adblocker-electron');
    const fetch = require('cross-fetch');
    const file = path.join(DATA_DIR, `adblock-${mode}.bin`);
    try { if (Date.now() - fs.statSync(file).mtimeMs > 7 * 864e5) fs.unlinkSync(file); } catch {}
    const caching = { path: file, read: fs.promises.readFile, write: fs.promises.writeFile };
    return mode === 'strict' ? ElectronBlocker.fromPrebuiltFull(fetch, caching) : ElectronBlocker.fromPrebuiltAdsAndTracking(fetch, caching);
  })();
  return blockers[mode];
}
async function applyAdblock() {
  const mode = settings.adblock || 'standard';
  adMode = mode;
  if (mode === 'off') { activeBlocker = null; adState = 'off'; allSessions.forEach(clearFilters); return push(); }
  adState = 'loading'; push();
  try {
    const b = await getBlocker(mode);
    if (adMode !== mode) return;
    activeBlocker = b; adState = 'on';
    allSessions.forEach(ses => { clearFilters(ses); netFilter(ses, b); });
  } catch {
    delete blockers[mode]; activeBlocker = null; adState = 'basic';
    allSessions.forEach(ses => { clearFilters(ses); basicFilter(ses); });
  }
  push();
}
async function injectCosmetics(wc) {
  const b = activeBlocker;
  if (!b || wc.isDestroyed()) return;
  try {
    const url = wc.getURL();
    if (!/^https?:/i.test(url)) return;
    const hostname = new URL(url).hostname;
    let domain = hostname; try { domain = require('tldts-experimental').getDomain(hostname) || hostname; } catch {}
    const r = b.getCosmeticsFilters({ url, hostname, domain, getBaseRules: true, getInjectionRules: true, getExtendedRules: false, getRulesFromDOM: false, getRulesFromHostname: true });
    if (r.active === false) return;
    if (r.styles) wc.insertCSS(r.styles, { cssOrigin: 'user' }).catch(() => {});
    (r.scripts || []).forEach(s => wc.executeJavaScript(s).catch(() => {}));
  } catch {}
}
ipcMain.handle('adblock:stats', e => (fromSettingsPage(e) ? { total: S.adTotal || 0, state: adState, mode: settings.adblock || 'standard' } : null));

// ---------- site permissions (prompt + remembered choices) ----------
let permV = null, permCur = null;
const permQ = [];
const PERM_LABEL = { notifications: 'show notifications', 'clipboard-read': 'read your clipboard', midi: 'use MIDI devices', 'display-capture': 'share your screen', 'idle-detection': 'know when you’re idle', 'window-management': 'manage your windows' };
const PERM_NAME = { camera: 'Camera', microphone: 'Microphone', 'camera+microphone': 'Camera & microphone', notifications: 'Notifications', 'clipboard-read': 'Clipboard', 'display-capture': 'Screen sharing', midi: 'MIDI devices' };
function permRequest(wc, perm, cb, details) {
  if (['fullscreen', 'clipboard-sanitized-write', 'pointerLock'].includes(perm)) return cb(true);
  if (perm === 'geolocation') return cb(false);
  let origin = '', host = 'This site';
  try { const u = new URL(details.requestingUrl); origin = u.origin; host = u.hostname || host; } catch {}
  let label = PERM_LABEL[perm] || perm, pkey = perm;
  if (perm === 'media') {
    const t = details.mediaTypes || [], v = t.includes('video'), a = t.includes('audio');
    label = v && a ? 'use your camera and microphone' : v ? 'use your camera' : 'use your microphone';
    pkey = v && a ? 'camera+microphone' : v ? 'camera' : 'microphone';
  }
  const key = origin + '|' + pkey;
  if (key in S.perms) return cb(S.perms[key]);
  askPerm(host, label, (ok, remember) => { if (remember) { S.perms[key] = ok; push(); } cb(ok); });
}
function askPerm(host, label, done) { permQ.push({ host, label, done }); if (!permCur) nextPerm(); }
function nextPerm() {
  permCur = permQ.shift();
  if (!permCur) { if (alive(permV)) permV.setVisible(false); return; }
  if (!alive(permV)) permV = makeOverlay('perm.html');
  win.contentView.addChildView(permV);
  permV.setBounds({ x: Math.max(sideW, GAP) + 12, y: TOPY() + 12, width: 390, height: 176 });
  permV.setVisible(true);
  sendOv(permV, 'ask', { host: permCur.host, label: permCur.label, dark: isDark() });
}
ipcMain.on('ov', (e, name, p) => {
  if (!(alive(permV) && e.sender === permV.webContents) || name !== 'answer' || !permCur) return;
  const cur = permCur; permCur = null;
  if (p === 'allow') cur.done(true, true); else if (p === 'block') cur.done(false, true); else cur.done(true, false);
  nextPerm();
});
ipcMain.handle('perms:list', e => (fromSettingsPage(e) ? Object.entries(S.perms || {}).map(([key, allow]) => {
  const [origin, p] = key.split('|'); let host = origin; try { host = new URL(origin).hostname; } catch {}
  return { key, host, label: PERM_NAME[p] || p, allow };
}) : []));
ipcMain.handle('perms:remove', (e, key) => { if (fromSettingsPage(e)) { delete S.perms[String(key)]; push(); } });
ipcMain.handle('perms:clear', e => { if (fromSettingsPage(e)) { S.perms = {}; push(); } });

// ---------- downloads ----------
function dlList() {
  return (S.downloads || []).filter(inPod).map(d => ({ id: d.id, name: d.name, received: d.received, total: d.total, state: d.state, at: d.at, exists: d.state === 'done' ? fs.existsSync(d.path) : true }));
}
function dlPush() { viewsAt(DOWNLOADS_URL).forEach(w => w.send('dl:update', dlList())); push(); }
function onWillDownload(e, item, srcWc) {
  const dir = app.getPath('downloads');
  const name = (item.getFilename() || 'download').replace(/[<>:"/\\|?*]+/g, '_');
  const ext = path.extname(name), base = path.basename(name, ext);
  let p = path.join(dir, name), n = 1;
  while (fs.existsSync(p)) p = path.join(dir, `${base} (${n++})${ext}`);
  item.setSavePath(p);
  const d = { id: uid(), name: path.basename(p), path: p, url: item.getURL(), received: 0, total: item.getTotalBytes(), state: 'progress', at: Date.now(), space: (S.tabs.find(t => { const v = views.get(t.id); return v && srcWc && v.webContents === srcWc; }) || {}).spaceId || S.activeSpace };
  S.downloads.unshift(d); S.downloads = S.downloads.slice(0, 60);
  dlItems.set(d.id, item);
  toast('Downloading ' + d.name);
  item.on('updated', (_, st) => { d.received = item.getReceivedBytes(); d.total = item.getTotalBytes(); if (st === 'interrupted') d.state = 'failed'; dlPush(); });
  item.once('done', (_, st) => {
    d.state = st === 'completed' ? 'done' : st === 'cancelled' ? 'cancelled' : 'failed';
    d.received = item.getReceivedBytes(); dlItems.delete(d.id); dlPush();
    if (st === 'completed') toast('Downloaded ' + d.name);
  });
  dlPush();
}
const fromDl = e => /^file:.*\/ui\/downloads\.html/.test((e.senderFrame && e.senderFrame.url) || '');
const dlById = id => (S.downloads || []).find(d => d.id === id);
ipcMain.handle('dl:get', e => (fromDl(e) ? dlList() : null));
ipcMain.handle('dl:open', (e, id) => { const d = dlById(id); if (fromDl(e) && d && fs.existsSync(d.path)) shell.openPath(d.path); });
ipcMain.handle('dl:show', (e, id) => { const d = dlById(id); if (fromDl(e) && d) shell.showItemInFolder(d.path); });
ipcMain.handle('dl:cancel', (e, id) => { const it = dlItems.get(id); if (fromDl(e) && it) it.cancel(); });
ipcMain.handle('dl:remove', (e, id) => { if (!fromDl(e)) return; S.downloads = S.downloads.filter(d => d.id !== id); dlPush(); });
ipcMain.handle('dl:clear', e => { if (!fromDl(e)) return; S.downloads = S.downloads.filter(d => d.state === 'progress' || !inPod(d)); dlPush(); });
const openDownloads = () => openInternal(DOWNLOADS_URL, 'Downloads');

// ---------- bookmarks ----------
function toggleBookmark() {
  const t = findTab(S.activeTab);
  if (!t || isInternal(t.url) || !/^https?:/i.test(t.url)) return;
  const i = S.bookmarks.findIndex(b => b.url === t.url && (b.space || S.spaces[0].id) === t.spaceId);
  if (i >= 0) { S.bookmarks.splice(i, 1); toast('Bookmark removed'); }
  else { S.bookmarks.unshift({ url: t.url, title: t.title || t.url, favicon: t.favicon || '', at: Date.now(), space: t.spaceId }); toast('Bookmarked'); }
  push();
}
const fromBm = e => /^file:.*\/ui\/bookmarks\.html/.test((e.senderFrame && e.senderFrame.url) || '');
ipcMain.handle('bm:get', e => (fromBm(e) ? S.bookmarks.filter(inPod).map(b => ({ url: b.url, title: b.title, at: b.at, favicon: b.favicon || '' })) : null));
ipcMain.handle('bm:remove', (e, url) => { if (!fromBm(e)) return false; S.bookmarks = S.bookmarks.filter(b => !(b.url === String(url) && inPod(b))); push(); return true; });
ipcMain.handle('bm:clear', e => { if (!fromBm(e)) return false; S.bookmarks = S.bookmarks.filter(b => !inPod(b)); push(); return true; });
ipcMain.handle('bm:open', (e, url, inNew) => {
  if (!fromBm(e) || !/^https?:/i.test(String(url))) return false;
  if (inNew) newTab(String(url)); else navigate(String(url));
  return true;
});
const openBookmarks = () => openInternal(BOOKMARKS_URL, 'Bookmarks');

// ---------- Echo: search inside every open tab ----------
async function echoSearch(q) {
  const needle = q.toLowerCase(), out = [];
  await Promise.all(S.tabs.map(async t => {
    const v = views.get(t.id);
    if (!v || v.webContents.isDestroyed() || isInternal(t.url)) return;
    try {
      const text = String(await Promise.race([v.webContents.executeJavaScript('document.body ? document.body.innerText.slice(0, 150000) : ""'), new Promise(r => setTimeout(() => r(''), 900))]));
      const low = text.toLowerCase(), i = low.indexOf(needle);
      if (i < 0) return;
      let n = 0, j = -1;
      while ((j = low.indexOf(needle, j + 1)) >= 0 && n < 99) n++;
      const s0 = Math.max(0, i - 40);
      out.push({ id: t.id, title: t.title, url: t.url, favicon: t.favicon, n, snippet: (s0 ? '…' : '') + text.slice(s0, i + needle.length + 70).replace(/\s+/g, ' ') });
    } catch {}
  }));
  return out.sort((a, b) => b.n - a.n).slice(0, 5);
}
ipcMain.on('ov', (e, name, p) => {
  if (!(alive(cmdV) && e.sender === cmdV.webContents)) return;
  if (name === 'echo' && p) { const q = String(p); echoSearch(q).then(results => sendOv(cmdV, 'echo', { q, results })); }
  else if (name === 'submit' && p && p.type === 'echo') {
    const q = String(p.q || '');
    activate(String(p.id)); openFind();
    setTimeout(() => { sendOv(findV, 'prefill', { text: q }); const w = activeWC(); if (w && q) w.findInPage(q); }, 300);
  }
});

// ---------- Dive: focus sessions that block distracting sites ----------
const DIVE_DEFAULT = 'tiktok.com, instagram.com, facebook.com, x.com, twitter.com, snapchat.com, netflix.com, twitch.tv, reddit.com';
function diveBlocked(url) {
  if (!dive) return false;
  let h = ''; try { h = new URL(url).hostname.replace(/^www\./, '').toLowerCase(); } catch { return false; }
  return (settings.diveBlock || DIVE_DEFAULT).split(',').map(x => x.trim().toLowerCase()).filter(Boolean).some(d => h === d || h.endsWith('.' + d));
}
function divePage(url) {
  let host = url; try { host = new URL(url).hostname.replace(/^www\./, ''); } catch {}
  const left = dive ? Math.max(0, dive.until - Date.now()) : 0, mins = Math.max(1, Math.ceil(left / 60000)), pct = dive ? Math.round(100 * (1 - left / (dive.total * 60000))) : 100;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  return `<!doctype html><meta charset=utf-8><title>Stay in the dive</title><style>
:root{color-scheme:dark}body{margin:0;min-height:100vh;display:grid;place-items:center;font-family:"Segoe UI Variable Text","Segoe UI",system-ui,sans-serif;color:#f5f5f7;background:radial-gradient(900px 560px at 50% 20%,rgba(70,140,255,.38),transparent 70%),radial-gradient(700px 500px at 80% 90%,rgba(120,80,255,.22),transparent 70%),#050a14;text-align:center}
.c{width:min(440px,88vw);padding:34px 30px 28px;border-radius:28px;background:rgba(255,255,255,.06);box-shadow:inset 0 0 0 1px rgba(255,255,255,.12),0 30px 80px rgba(0,0,0,.5);animation:in .6s cubic-bezier(.2,.9,.25,1) both}
@keyframes in{from{opacity:0;transform:translateY(14px) scale(.98)}}.e{font-size:52px;animation:bob 4s ease-in-out infinite}@keyframes bob{50%{transform:translateY(-6px)}}
h1{font-weight:650;font-size:25px;letter-spacing:-.4px;margin:12px 0 8px}p{opacity:.72;line-height:1.55;margin:0 0 6px}
.bar{height:6px;border-radius:99px;background:rgba(255,255,255,.12);margin:20px 0 6px;overflow:hidden}.bar i{display:block;height:100%;width:${pct}%;border-radius:99px;background:linear-gradient(90deg,#5aa0ff,#9b7bff)}
.s{font-size:12.5px;opacity:.5}</style>
<div class=c><div class=e>🐋</div><h1>You’re in a dive</h1><p><b>${esc(host)}</b> is blocked for about ${mins} more minute${mins > 1 ? 's' : ''}.</p><div class=bar><i></i></div><p class=s>Need to stop? Press Ctrl+K and type “end dive”.</p></div>`;
}
function startDive(min = 25) {
  clearTimeout(diveT);
  dive = { until: Date.now() + min * 60000, total: min };
  diveT = setTimeout(() => endDive(true), min * 60000);
  toast(`Diving for ${min} minutes`); push();
}
function endDive(done) {
  if (!dive) return;
  clearTimeout(diveT); dive = null; push();
  toast(done ? 'Dive complete — surface!' : 'Dive ended');
  try { if (done && Notification.isSupported()) new Notification({ title: 'Orca', body: 'Dive complete. Nice focus.' }).show(); } catch {}
}

// ---------- updates ----------
let autoUpdater = null, upd = { state: 'idle', msg: 'Click “Check for updates” to look for a new version.' };
function setUpd(state, msg) { upd = { state, msg }; viewsAt(SETTINGS_URL).forEach(w => w.send('update:status', upd)); }
function initUpdater() {
  if (!app.isPackaged) return;
  try { autoUpdater = require('electron-updater').autoUpdater; } catch { return; }
  autoUpdater.autoDownload = true;
  autoUpdater.on('checking-for-update', () => setUpd('checking', 'Checking for updates…'));
  autoUpdater.on('update-available', i => setUpd('downloading', `Downloading Orca ${i.version}…`));
  autoUpdater.on('update-not-available', () => setUpd('latest', 'Orca is up to date.'));
  autoUpdater.on('download-progress', p => setUpd('downloading', `Downloading… ${Math.round(p.percent)}%`));
  autoUpdater.on('update-downloaded', i => {
    setUpd('ready', `Orca ${i.version} is ready to install.`);
    dialog.showMessageBox(win, { type: 'info', buttons: ['Restart now', 'Later'], defaultId: 0, cancelId: 1, message: `Orca ${i.version} is downloaded`, detail: 'Restart to finish updating. If you pick Later, it installs when you quit.' })
      .then(r => { if (r.response === 0) autoUpdater.quitAndInstall(true, true); });
  });
  autoUpdater.on('error', err => { const m = String((err && err.message) || err); setUpd('error', /404|not found|cannot find|YOUR_GITHUB/i.test(m) ? 'No releases found yet. Put your GitHub username in package.json (build.publish.owner) and publish a release.' : 'Update failed: ' + m.split('\n')[0].slice(0, 160)); });
  const check = () => { if (upd.state !== 'ready' && upd.state !== 'downloading') autoUpdater.checkForUpdates().catch(() => {}); };
  setTimeout(check, 8000);
  setInterval(check, 4 * 60 * 60 * 1000);
}
function checkUpdates() {
  if (!autoUpdater) return setUpd('dev', 'Updates work in the installed app. Build it with npm run dist.');
  setUpd('checking', 'Checking for updates…');
  autoUpdater.checkForUpdates().catch(() => setUpd('error', 'Couldn’t check for updates right now.'));
}
ipcMain.handle('update:state', e => (fromSettingsPage(e) ? upd : null));
ipcMain.handle('update:check', e => { if (fromSettingsPage(e)) checkUpdates(); });
ipcMain.handle('update:install', e => { if (fromSettingsPage(e) && autoUpdater && upd.state === 'ready') autoUpdater.quitAndInstall(true, true); });

// ---------- misc browser basics ----------
const printPage = () => { const w = activeWC(); if (w) w.print(); };
const toggleFullscreen = () => { if (win) win.setFullScreen(!win.isFullScreen()); };
function makeDefault() { try { app.setAsDefaultProtocolClient('http'); app.setAsDefaultProtocolClient('https'); } catch {} shell.openExternal('ms-settings:defaultapps'); }
ipcMain.handle('settings:defaultBrowser', e => { if (fromSettingsPage(e)) makeDefault(); });
ipcMain.handle('settings:pickVideo', async e => {
  if (!fromSettingsPage(e)) return null;
  const r = await dialog.showOpenDialog(win, { title: 'Choose a new tab video', properties: ['openFile'], filters: [{ name: 'Video', extensions: ['mp4', 'webm', 'mov', 'm4v'] }] });
  if (r.canceled || !r.filePaths[0]) return null;
  settings.newtabVideo = r.filePaths[0]; settings.newtabBg = 'video'; saveSettings(); applySettings();
  return path.basename(r.filePaths[0]);
});

// ---------- wiring (wrappers keep the older code untouched) ----------
const _pageExtras = pageExtras;
pageExtras = (wc, tab) => {
  _pageExtras(wc, tab);
  wc.on('did-start-navigation', (e, url, inPlace, isMain) => {
    if (!isMain || inPlace) return;
    blockedBy.set(wc.id, 0);
    if (dive && diveBlocked(url)) { wc.stop(); wc.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(divePage(url))).catch(() => {}); }
  });
  wc.on('dom-ready', () => injectCosmetics(wc));
};
const _attachShortcuts = attachShortcuts;
attachShortcuts = wc => {
  _attachShortcuts(wc);
  wc.on('before-input-event', (e, i) => {
    if (i.type !== 'keyDown') return;
    const c = i.control || i.meta, k = i.key.toLowerCase();
    const run = fn => { e.preventDefault(); fn(); };
    if (c && !i.shift && k === 'j') return run(openDownloads);
    if (c && !i.shift && k === 'd') return run(toggleBookmark);
    if (c && i.shift && k === 'o') return run(openBookmarks);
    if (c && !i.shift && k === 'p') return run(printPage);
    if (k === 'f11') return run(toggleFullscreen);
  });
};
const EXTRA_ACTIONS = {
  downloads: openDownloads, bookmarks: openBookmarks, bookmark: toggleBookmark, print: printPage, fullscreen: toggleFullscreen,
  defaultbrowser: makeDefault, update: () => { openSettings(); setTimeout(checkUpdates, 500); },
  dive: () => startDive(25), dive50: () => startDive(50), diveend: () => endDive(false),
};
const _cmdActions = cmdActions;
cmdActions = () => [..._cmdActions(),
  { name: 'downloads', label: 'Open downloads', hint: 'Ctrl+J' }, { name: 'bookmarks', label: 'Open bookmarks', hint: 'Ctrl+Shift+O' },
  { name: 'bookmark', label: 'Bookmark this page', hint: 'Ctrl+D' }, { name: 'dive', label: 'Start a dive · 25 min focus', hint: '' },
  { name: 'dive50', label: 'Start a long dive · 50 min focus', hint: '' }, { name: 'diveend', label: 'End dive', hint: '' },
  { name: 'print', label: 'Print this page', hint: 'Ctrl+P' }, { name: 'fullscreen', label: 'Toggle full screen', hint: 'F11' },
  { name: 'defaultbrowser', label: 'Make Orca your default browser', hint: '' }, { name: 'update', label: 'Check for updates', hint: '' }];
const _runAction = runAction;
runAction = name => (EXTRA_ACTIONS[name] ? EXTRA_ACTIONS[name]() : _runAction(name));
const _sendOv = sendOv;
sendOv = (v, name, payload) => {
  if (v === cmdV && name === 'open' && payload) payload.sounds = !!settings.sounds;
  if (v === cmdV && name === 'open' && payload) payload.bookmarks = (S.bookmarks || []).filter(inPod).map(b => ({ url: b.url, title: b.title }));
  return _sendOv(v, name, payload);
};
const _applySettings = applySettings;
applySettings = function () { _applySettings(); if ((settings.adblock || 'standard') !== adMode) applyAdblock(); };
actions.downloads = openDownloads; actions.bookmarks = openBookmarks; actions.bookmark = toggleBookmark; actions.diveEnd = () => endDive(false);

function initExtras() {
  S.perms = S.perms || {}; S.bookmarks = S.bookmarks || []; S.adTotal = S.adTotal || 0;
  S.downloads = (S.downloads || []).map(d => (d.state === 'progress' ? { ...d, state: 'failed' } : d));
  if (!S.podsIso) { S.spaces.forEach((s, i) => { if (i > 0) s.profile = s.id; }); S.podsIso = true; }
  S.spaces.forEach(s => { if (!s.profile) s.profile = 'default'; });
  setupSession(session.defaultSession);
  S.spaces.filter(s => s.profile !== 'default').forEach(s => setupSession(session.fromPartition('persist:orca-' + s.profile)));
  applyAdblock();
  initUpdater();
  const first = process.argv.slice(1).find(a => /^https?:\/\//i.test(a));
  if (first) setTimeout(() => newTab(first), 900);
}
app.whenReady().then(initExtras);
app.on('second-instance', (e, argv) => { const u = argv.find(a => /^https?:\/\//i.test(a)); if (u) newTab(u); });

// =====================================================================
// Orca Blocker: engine + per-site pause, tracking-link cleaning, strict third-party cookie blocking
// =====================================================================
const TRACK_RE = /^(utm_[a-z_]+|fbclid|gclid|gbraid|wbraid|msclkid|mc_eid|mc_cid|igshid|yclid|_hsenc|_hsmi|mkt_tok|ref_src|vero_id|oly_enc_id|oly_anon_id|scid)$/i;
function stripTracking(url) {
  try {
    const u = new URL(url); let ch = false;
    for (const k of [...u.searchParams.keys()]) if (TRACK_RE.test(k)) { u.searchParams.delete(k); ch = true; }
    return ch ? u.toString() : url;
  } catch { return url; }
}
const regDomain = h => { try { return require('tldts-experimental').getDomain(h) || h; } catch { return h.split('.').slice(-2).join('.'); } };
const pageHostOf = d => {
  try {
    if (d.resourceType === 'mainFrame') return new URL(d.url).hostname;
    const w = require('electron').webContents.fromId(d.webContentsId);
    return w ? new URL(w.getURL()).hostname : '';
  } catch { return ''; }
};
const siteAllowed = d => { const l = S.adAllow || []; return l.length > 0 && l.includes(pageHostOf(d)); };
const SIGNIN_RE = /(^|\.)(google\.com|youtube\.com|gstatic\.com|googleapis\.com|microsoftonline\.com|live\.com|microsoft\.com|apple\.com|github\.com|facebook\.com|okta\.com|auth0\.com)$/;
const thirdParty = d => { try { const p = pageHostOf(d), r = new URL(d.url).hostname; if (SIGNIN_RE.test(r) || SIGNIN_RE.test(p)) return false; return !!p && regDomain(p) !== regDomain(r); } catch { return false; } };
netFilter = function (ses, blocker) {
  ses.webRequest.onBeforeRequest({ urls: AD_URLS }, (d, cb) => {
    if (d.resourceType === 'mainFrame') { const c = stripTracking(d.url); if (c !== d.url) return cb({ redirectURL: c }); }
    if (siteAllowed(d)) return cb({});
    blocker.onBeforeRequest(d, r => { if (r && (r.cancel || r.redirectURL)) countBlock(d.webContentsId); cb(r); });
  });
  ses.webRequest.onHeadersReceived({ urls: AD_URLS }, (d, cb) => {
    if (siteAllowed(d)) return cb({});
    if (adMode === 'strict' && d.responseHeaders && thirdParty(d)) {
      const h = { ...d.responseHeaders };
      for (const k of Object.keys(h)) if (k.toLowerCase() === 'set-cookie') delete h[k];
      d = { ...d, responseHeaders: h };
    }
    blocker.onHeadersReceived(d, cb);
  });
};
basicFilter = function (ses) {
  ses.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*'] }, (d, cb) => {
    if (d.resourceType === 'mainFrame') { const c = stripTracking(d.url); if (c !== d.url) return cb({ redirectURL: c }); }
    let h = ''; try { h = new URL(d.url).hostname; } catch {}
    const hit = d.resourceType !== 'mainFrame' && !siteAllowed(d) && BASIC_RE.test(h);
    if (hit) countBlock(d.webContentsId);
    cb({ cancel: hit });
  });
};
const _injectCosmetics = injectCosmetics;
injectCosmetics = wc => { try { if ((S.adAllow || []).includes(new URL(wc.getURL()).hostname)) return; } catch {} return _injectCosmetics(wc); };
const _extraState = extraState;
extraState = () => {
  const o = _extraState(), w = activeWC();
  let h = ''; try { if (w && /^https?:/.test(w.getURL())) h = new URL(w.getURL()).hostname; } catch {}
  o.adSite = !h ? 'none' : (S.adAllow || []).includes(h) ? 'allowed' : adMode === 'off' ? 'off' : 'on';
  return o;
};
actions.adToggleSite = () => {
  const w = activeWC(); if (!w) return;
  let h = ''; try { if (/^https?:/.test(w.getURL())) h = new URL(w.getURL()).hostname; } catch {}
  if (!h) return;
  S.adAllow = S.adAllow || [];
  const i = S.adAllow.indexOf(h);
  if (i >= 0) S.adAllow.splice(i, 1); else S.adAllow.push(h);
  toast(i >= 0 ? `Orca Blocker is on for ${h}` : `Orca Blocker paused for ${h}`);
  w.reload(); push();
};

// =====================================================================
// Tab folders (per pod)
// =====================================================================
const folderOf = id => (S.folders || []).find(f => f.id === id);
actions.folderToggle = id => { const f = folderOf(id); if (f) { f.open = f.open === false; push(); } };
actions.folderRename = (id, name) => { const f = folderOf(id); if (f) { f.name = String(name).slice(0, 40); push(); } };
actions.folderAdd = (tabId, folderId) => {
  const t = findTab(tabId), f = folderOf(folderId);
  if (!t || !f || t.kind === 'fav') return;
  t.kind = f.kind; t.spaceId = f.spaceId; t.folderId = f.id;
  if (f.kind === 'tab') delete t.pinUrl; else if (!t.pinUrl) t.pinUrl = t.url;
  f.open = true; push();
};
actions.folderDelete = id => { S.folders = (S.folders || []).filter(f => f.id !== id); S.tabs.forEach(t => { if (t.folderId === id) delete t.folderId; }); push(); };
actions.folderMenu = id => (!folderOf(id) ? [] : menuOut([
  { label: 'Rename folder', click: () => activeUI().send('rename-folder', id) },
  { type: 'separator' },
  { label: 'Delete folder (keep tabs)', danger: true, click: () => actions.folderDelete(id) },
]));
actions.folderNew = tabId => {
  const t = findTab(tabId);
  if (!t || t.kind === 'fav') return null;
  S.folders = S.folders || [];
  const f = { id: uid(), spaceId: t.spaceId, kind: t.kind, name: 'New folder', open: true };
  S.folders.push(f); t.folderId = f.id; push();
  return f.id;
};
const _tabMenuF = actions.tabMenu;
actions.tabMenu = id => {
  const out = _tabMenuF(id), t = findTab(id);
  if (!t || t.kind === 'fav') return out;
  let n = 0;
  const add = (label, fn) => { const k = 'x' + n++; MENU.set(k, fn); out.push({ id: k, label, enabled: true }); };
  out.push({ sep: true });
  (S.folders || []).filter(f => f.spaceId === t.spaceId && f.id !== t.folderId).slice(0, 6).forEach(f => add('Move to “' + f.name + '”', () => actions.folderAdd(id, f.id)));
  add('New folder with this tab', () => { const f = actions.folderNew(id); if (f) activeUI().send('rename-folder', f); });
  if (t.folderId) add('Remove from folder', () => { delete t.folderId; push(); });
  return out;
};

// drop duplicate internal pages (settings, history, ...) left over from older versions
app.whenReady().then(() => {
  const seen = new Set();
  S.tabs = S.tabs.filter(t => {
    const m = /\/ui\/(settings|history|downloads|bookmarks)\.html/.exec(t.url || '');
    if (!m) return true;
    if (seen.has(m[1])) return false;
    seen.add(m[1]); return true;
  });
});

// top-right menu: everything that used to live in the bottom bar
actions.mainMenu = () => menuOut([
  { label: 'Downloads  ·  Ctrl+J', click: () => openDownloads() },
  { label: 'Bookmarks  ·  Ctrl+Shift+O', click: () => openBookmarks() },
  { label: 'History  ·  Ctrl+H', click: () => openHistory() },
  { label: 'Settings  ·  Ctrl+,', click: () => openSettings() },
  { type: 'separator' },
  { label: 'Compact mode (auto-hide sidebar)', type: 'checkbox', checked: !!settings.autoHideSidebar, click: () => toggleSidebar() },
  { label: 'Find in page  ·  Ctrl+F', click: () => openFind() },
]);

// keep the browser alive: log instead of crashing, recover dead tabs
process.on('uncaughtException', err => { try { fs.appendFileSync(path.join(DATA_DIR, 'crash.log'), new Date().toISOString() + ' ' + ((err && err.stack) || err) + '\n'); } catch {} });
process.on('unhandledRejection', () => {});
const _pageExtrasSafe = pageExtras;
pageExtras = (wc, tab) => {
  _pageExtrasSafe(wc, tab);
  wc.on('destroyed', () => { if (!(sleepingAt.get(tab) > Date.now() - 8000) && S.tabs.some(t => t.id === tab.id)) setImmediate(() => { try { closeTab(tab.id); } catch {} }); });
  wc.on('render-process-gone', (e, d) => {
    if (d.reason === 'clean-exit') return;
    const now = Date.now(), log = (crashLog.get(wc) || []).filter(t => now - t < 60000); log.push(now); crashLog.set(wc, log);
    setTimeout(() => { try { if (wc.isDestroyed()) return; if (log.length > 2) wc.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(crashPage(wc.getURL()))).catch(() => {}); else wc.reload(); } catch {} }, 300);
  });
};


// ---------- Deep Trench (secret pod): in-memory session, no history, wiped when Orca closes ----------
const _partitionFor = partitionFor;
partitionFor = tab => { const sp = S.spaces.find(s => s.id === tab.spaceId); return sp && sp.secret ? 'orca-trench-' + sp.id : _partitionFor(tab); };
const _addHistory = addHistory;
addHistory = (url, title, space) => { const sp = S.spaces.find(s => s.id === space); if (sp && sp.secret) return; _addHistory(url, title, space); };
const _deleteSpace = deleteSpace;
deleteSpace = id => {
  const sp = S.spaces.find(s => s.id === id);
  _deleteSpace(id);
  if (sp && sp.secret && !S.spaces.some(s => s.id === id)) { try { const ses = session.fromPartition('orca-trench-' + sp.id); ses.clearStorageData(); ses.clearCache(); } catch {} }
};
actions.newtrench = () => {
  const id = uid();
  S.spaces.push({ id, name: 'Deep Trench', color: '#0a1a33', icon: '🌑', profile: 'default', secret: true });
  switchSpace(id);
  toast('Deep Trench: nothing here is saved');
};
EXTRA_ACTIONS.trench = actions.newtrench;
const _cmdActions2 = cmdActions;
cmdActions = () => [..._cmdActions2(), { name: 'trench', label: 'New Deep Trench (secret pod)', hint: '' }];
const _mainMenu2 = actions.mainMenu;
actions.mainMenu = () => { const out = _mainMenu2(); MENU.set('tr1', () => actions.newtrench()); out.push({ sep: true }, { id: 'tr1', label: 'New Deep Trench (secret pod)', enabled: true }); return out; };
app.whenReady().then(() => {
  S.spaces = S.spaces.filter(s => !s.secret);
  const ids = new Set(S.spaces.map(s => s.id));
  S.tabs = S.tabs.filter(t => ids.has(t.spaceId));
  S.folders = (S.folders || []).filter(f => ids.has(f.spaceId));
  if (!ids.has(S.activeSpace)) S.activeSpace = S.spaces[0].id;
});

async function sendSnapPeek() {
  const w = activeWC(), tv = views.get(S.activeTab);
  if (settings.effects !== 'full' || !w || !tv || !alive(peek)) return;
  try {
    const img = await w.capturePage();
    if (img.isEmpty()) return;
    const b = tv.getBounds(), pb = peekBounds();
    const data = 'data:image/jpeg;base64,' + img.resize({ width: Math.min(900, img.getSize().width) }).toJPEG(60).toString('base64');
    peek.webContents.send('snap', { img: data, x: b.x - pb.x, y: b.y - pb.y, w: b.width, h: b.height });
  } catch {}
}
const _showPeekSnap = showPeek;
showPeek = f => { _showPeekSnap(f); sendSnapPeek(); };

Object.assign(DEFAULTS, { oceanGlass: true });
// =====================================================================
// Orcword: password manager (encrypted with Windows DPAPI through safeStorage)
// =====================================================================
const { safeStorage } = require('electron');
const ORCWORD_URL = pathToFileURL(path.join(__dirname, 'ui', 'orcword.html')).href;
const PW_FILE = path.join(DATA_DIR, 'orcword.json');
let pwList = null;
const pwLoad = () => { if (!pwList) { try { pwList = JSON.parse(fs.readFileSync(PW_FILE, 'utf8')); } catch { pwList = []; } } return pwList; };
const pwSave = () => fs.writeFile(PW_FILE, JSON.stringify(pwList || []), () => {});
const pwEnc = t => safeStorage.encryptString(pwWrap(t)).toString('base64');
const pwDec = b => { try { return pwUnwrap(safeStorage.decryptString(Buffer.from(b, 'base64'))); } catch { return ''; } };
const podOf = x => x.pod || S.spaces[0].id;
const isTabSender = e => [...views.values()].some(v => v.webContents === e.sender);
const tabOfSender = e => S.tabs.find(t => { const v = views.get(t.id); return v && v.webContents === e.sender; });
const tabPod = e => { const t = tabOfSender(e); return t ? t.spaceId : S.activeSpace; };
const originOf = e => { try { return new URL((e.senderFrame && e.senderFrame.url) || '').origin; } catch { return ''; } };
function askPass(host, what, done) { permQ.push({ host, what, btns: ['Never', 'Not now', 'Save'], done }); if (!permCur) nextPerm(); }
const _sendOvPw = sendOv;
sendOv = (v, name, payload) => { if (v === permV && name === 'ask' && permCur) { if (permCur.btns) payload.btns = permCur.btns; if (permCur.what) payload.what = permCur.what; } return _sendOvPw(v, name, payload); };
ipcMain.on('orcword:captured', (e, c) => {
  if (!isTabSender(e) || !c || !c.user || !c.pass) return;
  if (pwLocked()) return toast('Unlock Orcword to save this password');
  let origin = originOf(e);
  if (!/^https?:/.test(origin) && /^https?:\/\//.test(c.origin || '')) { try { origin = new URL(c.origin).origin; } catch {} }
  if (!/^https?:/.test(origin)) return;
  if (!safeStorage.isEncryptionAvailable()) return toast('Orcword can\u2019t encrypt on this PC, so it can\u2019t save passwords');
  const t = tabOfSender(e), sp = t && S.spaces.find(s => s.id === t.spaceId);
  if (sp && sp.secret) return;
  S.pwNever = S.pwNever || [];
  if (S.pwNever.includes(origin)) return;
  const pod = t ? t.spaceId : S.activeSpace, list = pwLoad(), ex = list.find(x => x.origin === origin && x.user === c.user && podOf(x) === pod);
  if (ex && pwDec(ex.pw) === c.pass) return;
  askPass(new URL(origin).hostname, (ex ? 'Update' : 'Save') + ' password for ' + String(c.user).slice(0, 40) + '?', (ok, remember) => {
    if (!ok && remember) { S.pwNever.push(origin); push(); return; }
    if (!(ok && remember)) return;
    if (ex) ex.pw = pwEnc(String(c.pass).slice(0, 500));
    else list.unshift({ id: uid(), origin, user: String(c.user).slice(0, 200), pw: pwEnc(String(c.pass).slice(0, 500)), at: Date.now(), pod });
    pwSave(); toast('Saved to Orcword');
  });
});
ipcMain.handle('orcword:lookup', e => (isTabSender(e) && !pwLocked() ? pwLoad().filter(x => x.origin === originOf(e) && podOf(x) === tabPod(e)).map(x => ({ id: x.id, user: x.user })) : []));
ipcMain.handle('orcword:get', (e, id) => { if (!isTabSender(e) || pwLocked()) return null; const x = pwLoad().find(y => y.id === id && y.origin === originOf(e) && podOf(y) === tabPod(e)); return x ? { user: x.user, pass: pwDec(x.pw) } : null; });
const fromPw = e => /^file:.*\/ui\/orcword\.html/.test((e.senderFrame && e.senderFrame.url) || '');
const pwById = id => pwLoad().find(y => y.id === id);
ipcMain.handle('pw:list', e => (fromPw(e) && !pwLocked() ? pwLoad().filter(x => podOf(x) === S.activeSpace).map(x => ({ id: x.id, origin: x.origin, user: x.user, at: x.at })) : null));
ipcMain.handle('pw:reveal', (e, id) => { const x = fromPw(e) && !pwLocked() && pwById(id); return x ? pwDec(x.pw) : null; });
ipcMain.handle('pw:copy', (e, id) => {
  const x = fromPw(e) && !pwLocked() && pwById(id); if (!x) return;
  const p = pwDec(x.pw); clipboard.writeText(p); toast('Password copied. It clears in 30 seconds.');
  setTimeout(() => { try { if (clipboard.readText() === p) clipboard.clear(); } catch {} }, 30000);
});
ipcMain.handle('pw:remove', (e, id) => { if (fromPw(e)) { pwList = pwLoad().filter(x => x.id !== id); pwSave(); } });
ipcMain.handle('pw:add', (e, o) => {
  if (!fromPw(e) || pwLocked() || !o || !o.site || !o.user || !o.pass || !safeStorage.isEncryptionAvailable()) return false;
  let origin = ''; try { origin = new URL(/^https?:/.test(o.site) ? o.site : 'https://' + o.site).origin; } catch { return false; }
  pwLoad().unshift({ id: uid(), origin, user: String(o.user), pw: pwEnc(String(o.pass)), at: Date.now(), pod: S.activeSpace }); pwSave(); return true;
});
const openOrcword = () => openInternal(ORCWORD_URL, 'Orcword');
EXTRA_ACTIONS.orcword = openOrcword;
const _cmdActions3 = cmdActions;
cmdActions = () => [..._cmdActions3(), { name: 'orcword', label: 'Open Orcword (passwords)', hint: 'Ctrl+Shift+P' }];
const _mainMenu3 = actions.mainMenu;
actions.mainMenu = () => { const out = _mainMenu3(); MENU.set('ow1', openOrcword); out.push({ id: 'ow1', label: 'Orcword  ·  Ctrl+Shift+P', enabled: true }); return out; };
const _attachShortcuts3 = attachShortcuts;
attachShortcuts = wc => { _attachShortcuts3(wc); wc.on('before-input-event', (e, i) => { if (i.type === 'keyDown' && (i.control || i.meta) && i.shift && i.key.toLowerCase() === 'p') { e.preventDefault(); openOrcword(); } }); };

// ---------- reader mode ----------
const _rdSrc = require('fs').readFileSync(path.join(__dirname, 'reader-inject.js'), 'utf8');
const toggleReader = async () => {
  const w = activeWC(), t = findTab(S.activeTab);
  if (!w || !t) return;
  if (isInternal(t.url)) return toast('Reader works on web pages');
  try { if (await w.executeJavaScript(_rdSrc) === 'empty') toast('No article found on this page'); }
  catch { toast('Reader isn\u2019t available here'); }
};
EXTRA_ACTIONS.reader = toggleReader;
const _cmdActionsRd = cmdActions;
cmdActions = () => [..._cmdActionsRd(), { name: 'reader', label: 'Toggle reader mode', hint: 'Ctrl+Alt+R' }];
const _attachShortcutsRd = attachShortcuts;
attachShortcuts = wc => {
  _attachShortcutsRd(wc);
  wc.on('before-input-event', (e, i) => {
    if (i.type === 'keyDown' && (i.control || i.meta) && i.alt && !i.shift && i.key.toLowerCase() === 'r') { e.preventDefault(); toggleReader(); }
  });
};

// ---------- split view v2 · picture in picture · reader button ----------
let shieldV = null, shieldT = 0, ratioT = 0;
actions.splitRatio = clientX => {
  if (!S.split || !win) return;
  const [W] = win.getContentSize(), imm = settings.autoHideSidebar;
  const x = imm ? 0 : Math.max(sideW, GAP), w = imm ? W : W - x - GAP;
  S.splitRatio = Math.min(0.8, Math.max(0.2, (clientX - x - SGAP / 2) / (w - SGAP)));
  layout();
  clearTimeout(ratioT); ratioT = setTimeout(save, 300);
};
const endSplitDrag = () => { clearTimeout(shieldT); if (alive(shieldV)) shieldV.setVisible(false); };
actions.splitDrag = () => {
  if (!S.split || !win) return;
  if (!alive(shieldV)) shieldV = makeOverlay('shield.html');
  const [W, H] = win.getContentSize();
  win.contentView.addChildView(shieldV);
  shieldV.setBounds({ x: 0, y: 0, width: W, height: H });
  shieldV.setVisible(true);
  clearTimeout(shieldT); shieldT = setTimeout(endSplitDrag, 10000);
};
actions.splitDragEnd = endSplitDrag;
actions.splitReset = () => { if (S.split) { S.splitRatio = 0.5; layout(); save(); } };
ipcMain.on('ov', (e, name, p) => {
  if (!alive(shieldV) || e.sender !== shieldV.webContents) return;
  if (name === 'drag') actions.splitRatio(Number(p) || 0); else if (name === 'dragend') endSplitDrag();
});
// Ctrl+\ with no split: open a fresh tab next to this one and jump to the address bar
toggleSplit = () => {
  if (S.split) { S.split = null; layout(); push(); return; }
  const prev = S.activeTab, pt = prev && findTab(prev);
  if (!pt) return;
  const t = newTab(null, { spaceId: pt.spaceId });
  if (!t) return;
  S.split = [prev, t.id]; ensureView(pt); layout(); push(); focusUrl();
};

const PIP_JS = `(async () => {
  try {
    if (document.pictureInPictureElement) { await document.exitPictureInPicture(); return 'closed'; }
    const vs = [...document.querySelectorAll('video')].filter(v => v.readyState > 0 && v.videoWidth > 0);
    if (!vs.length) return 'none';
    const score = v => { const r = v.getBoundingClientRect(); return (v.paused ? 0 : 1e9) + r.width * r.height; };
    vs.sort((a, b) => score(b) - score(a));
    const v = vs[0];
    v.removeAttribute('disablePictureInPicture'); v.disablePictureInPicture = false;
    await v.requestPictureInPicture();
    return 'opened';
  } catch (e) { return 'error'; }
})()`;
const togglePip = async () => {
  const w = activeWC(); if (!w) return;
  let res = 'none';
  try {
    for (const f of w.mainFrame.framesInSubtree) {
      let r = 'none'; try { r = await f.executeJavaScript(PIP_JS, true); } catch { r = 'error'; }
      if (r === 'opened' || r === 'closed') return;
      if (r === 'error') res = 'error';
    }
  } catch { res = 'error'; }
  toast(res === 'error' ? 'This video can\u2019t pop out' : 'No video found on this page');
};
actions.reader = toggleReader;
actions.pip = togglePip;
EXTRA_ACTIONS.pip = togglePip;
const _cmdActionsPip = cmdActions;
cmdActions = () => [..._cmdActionsPip(), { name: 'pip', label: 'Picture in picture', hint: 'Ctrl+Alt+P' }];
const _attachShortcutsPip = attachShortcuts;
attachShortcuts = wc => {
  _attachShortcutsPip(wc);
  wc.on('before-input-event', (e, i) => {
    if (i.type === 'keyDown' && (i.control || i.meta) && i.alt && !i.shift && i.key.toLowerCase() === 'p') { e.preventDefault(); togglePip(); }
  });
};

// ---------- Google sign-in v3: one consistent real-Chrome identity (UA header + client hints + JS) ----------
const CH_FULL = process.versions.chrome, CH_MAJOR = CH_FULL.split('.')[0];
const CHROME_UA = `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${CH_MAJOR}.0.0.0 Safari/537.36`;
// one identity everywhere: changing the UA mid-navigation makes Chromium reload the page
app.userAgentFallback = CHROME_UA;
if (process.platform === 'win32') app.setAppUserModelId('app.orca.browser');
function googleChrome(ses) {
  ses.webRequest.onBeforeSendHeaders({ urls: ['https://accounts.google.com/*', 'https://accounts.youtube.com/*'] }, (d, cb) => {
    const h = { ...d.requestHeaders };
    for (const k of Object.keys(h)) if (/^(user-agent|sec-ch-ua(-.*)?)$/i.test(k)) delete h[k];
    h['User-Agent'] = CHROME_UA;
    h['sec-ch-ua'] = `"Chromium";v="${CH_MAJOR}", "Google Chrome";v="${CH_MAJOR}", "Not?A_Brand";v="99"`;
    h['sec-ch-ua-mobile'] = '?0'; h['sec-ch-ua-platform'] = '"Windows"';
    cb({ requestHeaders: h });
  });
}
const _setupSessionGc = setupSession;
setupSession = ses => { const fresh = !allSessions.has(ses); _setupSessionGc(ses); if (fresh) googleChrome(ses); };
// ---------- low-memory mode: sleep idle tabs, lighter Chromium ----------
const sleepingAt = new WeakMap(), tabHistory = new WeakMap(), dozing = new Set();
// low-memory: 4-6 GB machines keep only a few pages loaded
const LOW_MEM = require('os').totalmem() <= 6 * 1024 ** 3 || !!process.env.ORCA_LOWMEM;
Object.assign(DEFAULTS, { liveTabs: LOW_MEM ? 3 : 0 });
const busy = wc => wc.isDestroyed() || wc.isCurrentlyAudible() || wc.isLoading() || wc.isDevToolsOpened();
const TYPED = `[...document.querySelectorAll('input:not([type=hidden]):not([type=submit]):not([type=button]),textarea')].some(e => e.value !== e.defaultValue) || !!document.activeElement?.isContentEditable`;
// never unload a page that is playing, loading, or holding something you typed
async function sleepTab(t) {
  const wc = views.get(t.id)?.webContents;
  if (!wc || busy(wc) || dozing.has(t.id)) return;
  dozing.add(t.id);
  try {
    const typed = !/\/ui\/(settings|history|downloads|bookmarks|tour|offline)\.html/.test(wc.getURL()) && await Promise.race([wc.executeJavaScript(TYPED), new Promise(r => setTimeout(r, 1500, true))]);
    if (typed || busy(wc) || visibleIds().includes(t.id) || views.get(t.id)?.webContents !== wc) return;
    const h = wc.navigationHistory;
    tabHistory.set(t, { entries: h.getAllEntries(), index: h.getActiveIndex() });
    sleepingAt.set(t, Date.now()); destroyView(t.id); push();
  } catch {} finally { dozing.delete(t.id); }
}
async function trimTabs() {
  if (!settings.liveTabs || !win || win.isDestroyed()) return;
  const vis = visibleIds();
  const idle = [...views.keys()].filter(id => !vis.includes(id)).map(findTab).filter(Boolean).sort((a, b) => (b.lastActive || 0) - (a.lastActive || 0));
  for (const t of idle.slice(Math.max(0, settings.liveTabs - vis.length))) await sleepTab(t);
}
Object.assign(DEFAULTS, { sleepMinutes: 30 });
function sleepCheck() {
  const mins = settings.sleepMinutes == null ? 30 : settings.sleepMinutes;
  if (!mins || !win) return;
  const limit = mins * 60000, now = Date.now(), vis = visibleIds();
  for (const t of S.tabs) {
    if (vis.includes(t.id)) continue;
    const v = views.get(t.id); if (!v || v.webContents.isDestroyed()) continue;
    const wc = v.webContents;
    if (wc.isCurrentlyAudible() || wc.isLoading() || wc.isDevToolsOpened() || now - (t.lastActive || now) < limit) continue;
    sleepTab(t);
  }
}
setInterval(sleepCheck, 60 * 1000);
if (LOW_MEM) app.commandLine.appendSwitch('process-per-site');

Object.assign(DEFAULTS, { urlStyle: 'sidebar' });

// ---------- app icon: window + taskbar (the taskbar button follows the relaunch icon on Windows) ----------
// Windows draws the taskbar icon from the app's shortcuts, so those have to be rewritten too
function icoFor(ic) {
  const dir = path.join(DATA_DIR, 'shortcut-icons'); fs.mkdirSync(dir, { recursive: true });
  let data;
  if (typeof ic === 'string') data = fs.readFileSync(ic);
  else {
    const png = ic.resize({ width: 256, height: 256 }).toPNG(), h = Buffer.alloc(22);
    h.writeUInt16LE(1, 2); h.writeUInt16LE(1, 4); h.writeUInt16LE(1, 10); h.writeUInt16LE(32, 12); h.writeUInt32LE(png.length, 14); h.writeUInt32LE(22, 18);
    data = Buffer.concat([h, png]);
  }
  // a new file name per image gets past the Windows icon cache
  const out = path.join(dir, crypto.createHash('sha1').update(data).digest('hex').slice(0, 12) + '.ico');
  if (!fs.existsSync(out)) fs.writeFileSync(out, data);
  return out;
}
function syncShortcuts(ic) {
  if (process.platform !== 'win32' || !app.isPackaged) return;
  const roam = app.getPath('appData'), icon = icoFor(ic);
  for (const p of [path.join(app.getPath('desktop'), 'Orca.lnk'), path.join(roam, 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Orca.lnk'), path.join(roam, 'Microsoft', 'Internet Explorer', 'Quick Launch', 'User Pinned', 'TaskBar', 'Orca.lnk')]) {
    try {
      if (!fs.existsSync(p)) continue;
      const l = shell.readShortcutLink(p);
      if (l.target.toLowerCase() === process.execPath.toLowerCase() && l.icon !== icon) shell.writeShortcutLink(p, 'update', { target: l.target, icon, iconIndex: 0, appUserModelId: 'app.orca.browser' });
    } catch {}
  }
}
function applyAppIcon() {
  if (!win || win.isDestroyed()) return;
  const ic = resolveIcon(), img = typeof ic === 'string' ? nativeImage.createFromPath(ic) : ic;
  if (img && !img.isEmpty()) win.setIcon(img);
  try { syncShortcuts(ic); } catch {}
  if (process.platform === 'win32' && typeof ic === 'string') {
    try { win.setAppDetails({ appId: 'app.orca.browser', appIconPath: ic, appIconIndex: 0, relaunchCommand: `"${process.execPath}"` + (process.defaultApp ? ` "${app.getAppPath()}"` : ''), relaunchDisplayName: 'Orca' }); } catch {}
  }
}

// ---------- Extras (optional features, see features.js) ----------
Object.assign(DEFAULTS, { xReceipts: false, xData: false, xDataCap: 0, xUnlose: false, xTrails: false, xFreeze: false, xDownloads: false, xFinePrint: false });
const extras = require('./features')({ app, ipcMain, session, safeStorage, shell, dir: DATA_DIR, settings: () => settings, tabOf: tabOfSender, isSecret: t => !!(S.spaces.find(s => s.id === t.spaceId) || {}).secret, fromSettings: fromSettingsPage, toast, openTab: u => newTab(u), activeWC });
const _pageExtrasX = pageExtras;
pageExtras = (wc, tab) => { _pageExtrasX(wc, tab); extras.trail(wc, tab); };
EXTRA_ACTIONS.freeze = extras.freeze;
const _cmdActionsX = cmdActions;
cmdActions = () => [..._cmdActionsX(), { name: 'freeze', label: 'Freeze this page', hint: '' }];

// ---------- welcome tour (first run) and what's new (after an update) ----------
const TOUR_URL = require('url').pathToFileURL(path.join(__dirname, 'ui', 'tour.html')).href;
const SEEN_FILE = path.join(DATA_DIR, 'seen-version.txt');
const hadOrca = fs.existsSync(SETTINGS_FILE); // read before this launch writes anything
function maybeTour() {
  let seen = ''; try { seen = fs.readFileSync(SEEN_FILE, 'utf8'); } catch {}
  if (seen === app.getVersion()) return;
  newTab(TOUR_URL + (seen || hadOrca ? '#new' : '#tour'));
  try { fs.mkdirSync(DATA_DIR, { recursive: true }); fs.writeFileSync(SEEN_FILE, app.getVersion()); } catch {}
}
app.whenReady().then(() => setTimeout(maybeTour, 2500));
EXTRA_ACTIONS.tour = () => newTab(TOUR_URL + '#tour');
const _cmdActionsT = cmdActions;
cmdActions = () => [..._cmdActionsT(), { name: 'tour', label: 'Show the Orca tour', hint: '' }];

// ---------- Spotlight layout: no sidebar, the page gets the whole window ----------
const spot = () => settings.spotlight !== false;
const _applySpot = applySettings;
applySettings = function () { settings.spotlight = true; settings.autoHideSidebar = true; _applySpot(); };
app.whenReady().then(() => { if (settings.spotlight === undefined) settings.spotlight = true; if (spot()) applySettings(); });
const _cmdActionsS = cmdActions;
cmdActions = () => [
  { name: 'closetab', label: 'Close this tab', hint: 'Ctrl+W' },
  ...S.spaces.filter(s => s.id !== S.activeSpace).map(s => ({ name: 'space:' + s.id, label: 'Switch to pod: ' + s.name, hint: '' })),
  ..._cmdActionsS(),
];
const _runActionS = runAction;
runAction = name => {
  name = String(name);
  if (name.startsWith('space:') && S.spaces.some(s => s.id === name.slice(6))) return switchSpace(name.slice(6));
  if (name === 'closetab') return closeTab(S.activeTab);
  _runActionS(name);
};

// Spotlight does what the sidebar did: pods, tab closing, page controls, quick answers
const _runActionP = runAction;
runAction = name => {
  name = String(name); const arg = name.slice(name.indexOf(':') + 1).slice(0, 200);
  if (name.startsWith('newpod:')) return actions.newspace(arg.slice(0, 24), '', '', true);
  if (name.startsWith('renamepod:')) return actions.editspace(S.activeSpace, arg.slice(0, 24));
  if (name.startsWith('closetabid:') && findTab(arg)) return closeTab(arg);
  if (name.startsWith('copy:')) return require('electron').clipboard.writeText(arg);
  if (name === 'cleanlink') { const t = findTab(S.activeTab); if (t && /^https?:/.test(t.url)) { require('electron').clipboard.writeText(stripTracking(t.url)); toast('Clean link copied'); } return; }
  if (name === 'back' || name === 'forward' || name === 'reload') return actions[name]();
  _runActionP(name);
};
const _cmdActionsP = cmdActions;
cmdActions = () => [..._cmdActionsP(), { name: 'back', label: 'Go back', hint: 'Alt+←' }, { name: 'forward', label: 'Go forward', hint: 'Alt+→' }, { name: 'reload', label: 'Reload page', hint: 'Ctrl+R' }, { name: 'cleanlink', label: 'Copy clean link (no trackers)', hint: '' }];

// ---------- screenshots and HTTPS first (3.11) ----------
Object.assign(DEFAULTS, { httpsFirst: true });
async function shot(save) {
  const wc = activeWC(); if (!wc) return toast('Open a page first');
  try {
    const img = await wc.capturePage(), { clipboard, nativeImage } = require('electron');
    if (!save) { clipboard.writeImage(img); return toast('Screenshot copied'); }
    const dirP = app.getPath('pictures'), f = path.join(dirP, 'Orca ' + new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-') + '.png');
    fs.mkdirSync(dirP, { recursive: true }); fs.writeFileSync(f, img.toPNG()); shell.showItemInFolder(f); toast('Screenshot saved to Pictures');
  } catch { toast('Couldn’t take a screenshot'); }
}
EXTRA_ACTIONS.shot = () => shot(false);
EXTRA_ACTIONS.shotsave = () => shot(true);
const _cmdActionsSh = cmdActions;
cmdActions = () => [..._cmdActionsSh(), { name: 'shot', label: 'Screenshot: copy this page', hint: '' }, { name: 'shotsave', label: 'Screenshot: save to Pictures', hint: '' }];
const upgraded = new Map(); // https url we tried -> original http url
const _pageExtrasH = pageExtras;
pageExtras = (wc, tab) => {
  _pageExtrasH(wc, tab);
  const up = (e, url) => {
    if (settings.httpsFirst === false || !/^http:\/\//i.test(url)) return;
    let u; try { u = new URL(url); } catch { return; }
    if (/^(localhost|.*\.local|.*\.localhost)$/i.test(u.hostname) || /^[\d.]+$/.test(u.hostname) || u.hostname.includes(':') || u.port) return;
    e.preventDefault(); const https = 'https://' + url.slice(7); upgraded.set(https, url); wc.loadURL(https).catch(() => {});
  };
  wc.on('will-navigate', up); wc.on('will-redirect', up);
  wc.on('did-fail-load', (_e, code, _d, url, isMain) => {
    if (!isMain || code === -3 || !upgraded.has(url)) return;
    const back = upgraded.get(url); upgraded.delete(url); toast('This site has no secure version, opening it as http'); wc.loadURL(back).catch(() => {});
  });
};

// ---------- offline game, lighter startup ----------
app.commandLine.appendSwitch('disable-features', 'Translate,MediaRouter,OptimizationHints,SpareRendererForSitePerProcess');
const OFFLINE_URL = require('url').pathToFileURL(path.join(__dirname, 'ui', 'offline.html')).href;
const _pageExtrasO = pageExtras;
pageExtras = (wc, tab) => {
  _pageExtrasO(wc, tab);
  wc.on('did-fail-load', (e, code, d, url, isMain) => { if (isMain && (code === -106 || (code === -105 && !require('electron').net.isOnline()))) wc.loadURL(OFFLINE_URL + '#' + encodeURIComponent(url)).catch(() => {}); });
};
const _runActionO = runAction;
runAction = name => (name === 'game' ? newTab(OFFLINE_URL + '#play') : _runActionO(name));
const _cmdActionsO = cmdActions;
cmdActions = () => [..._cmdActionsO(), { name: 'game', label: 'Play Orca Hunt (offline game)', hint: '' }];

// Esc always works while Spotlight is open, wherever the focus is: first clears the text, then closes
app.on('web-contents-created', (e, wc) => wc.on('before-input-event', (ev, i) => {
  if (cmdOpen && i.type === 'keyDown' && i.key === 'Escape' && alive(cmdV)) { ev.preventDefault(); cmdV.webContents.send('ov-esc'); }
}));

// Clipboard history for Spotlight: off by default, memory only, never written to disk
Object.assign(DEFAULTS, { xClip: false });
let clipHist = [], clipLast = '';
const clipList = () => (settings.xClip ? clipHist.filter(c => Date.now() - c.at < 8 * 3600e3).map(c => c.t) : []);
setInterval(() => {
  if (!settings.xClip) { if (clipHist.length) clipHist = []; return; }
  const t = require('electron').clipboard.readText();
  if (t && t !== clipLast && t.length <= 2000) { clipLast = t; clipHist = [{ t, at: Date.now() }, ...clipHist.filter(c => c.t !== t)].slice(0, 30); }
}, 1500);

// ---------- Spotlight data: page notes, scenes, pod rules (saved in spotlight-data.json) ----------
const SD_FILE = path.join(DATA_DIR, 'spotlight-data.json');
let SD = { notes: [], scenes: {}, rules: {} };
try { SD = { ...SD, ...JSON.parse(fs.readFileSync(SD_FILE, 'utf8')) }; } catch {}
const sdSave = () => { try { fs.mkdirSync(DATA_DIR, { recursive: true }); fs.writeFileSync(SD_FILE, JSON.stringify(SD)); } catch {} };
const hostOf = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const ruleFor = u => { const h = hostOf(u); return h && Object.keys(SD.rules).filter(d => h === d || h.endsWith('.' + d)).map(d => SD.rules[d])[0]; };
const _newTabR = newTab;
newTab = function (u, ...rest) { const id = typeof u === 'string' && ruleFor(u); if (id && id !== S.activeSpace && S.spaces.some(s => s.id === id)) switchSpace(id); return _newTabR.call(this, u, ...rest); };
const _runActionD = runAction;
runAction = name => {
  name = String(name); const arg = name.slice(name.indexOf(':') + 1);
  const t = findTab(S.activeTab);
  if (name.startsWith('note:') && t && /^https?:/.test(t.url)) { SD.notes.unshift({ t: Date.now(), url: t.url, title: String(t.title || '').slice(0, 120), text: arg.slice(0, 300) }); SD.notes.length = Math.min(SD.notes.length, 300); sdSave(); return toast('Note saved'); }
  if (name.startsWith('scenesave:')) { const urls = S.tabs.filter(x => x.spaceId === S.activeSpace && /^https?:/.test(x.url)).map(x => x.url).slice(0, 40); if (!urls.length) return toast('No web tabs to save'); SD.scenes[arg.slice(0, 30)] = urls; sdSave(); return toast('Scene saved'); }
  if (name.startsWith('sceneopen:') && SD.scenes[arg]) return SD.scenes[arg].filter(u => /^https?:/.test(u)).forEach(u => _newTabR(u));
  if (name.startsWith('rule:')) { const [d, id] = arg.split('|'); if (d && S.spaces.some(s => s.id === id)) { SD.rules[d.slice(0, 80)] = id; sdSave(); toast('Rule saved'); } return; }
  if (name.startsWith('unrule:')) { delete SD.rules[arg.toLowerCase()]; sdSave(); return toast('Rule removed'); }
  _runActionD(name);
};

// leftovers from the sidebar era out of Spotlight; tab pinning and favourites now live here
const _cmdActionsF = cmdActions;
cmdActions = () => {
  const t = findTab(S.activeTab), extra = [];
  if (t && t.kind === 'tab') extra.push({ name: 'pincur', label: 'Pin this tab to this pod', hint: '' });
  if (t && t.kind !== 'fav') extra.push({ name: 'favcur', label: 'Add this tab to favourites', hint: '' });
  if (t && t.kind !== 'tab') extra.push({ name: 'unpin:' + t.id, label: t.kind === 'fav' ? 'Remove this tab from favourites' : 'Unpin this tab', hint: '' });
  return [...extra, ..._cmdActionsF().filter(a => a.name !== 'sidebar')];
};
const _runActionF = runAction;
runAction = name => {
  name = String(name); const t = findTab(S.activeTab);
  if (name === 'pincur' && t && t.kind === 'tab') { t.kind = 'pinned'; t.pinUrl = t.url; push(); return toast('Pinned to this pod'); }
  if (name === 'favcur' && t && t.kind !== 'fav') { t.kind = 'fav'; t.pinUrl = t.pinUrl || t.url; push(); return toast('Added to favourites'); }
  if (name.startsWith('unpin:')) { const x = findTab(name.slice(6)); if (x && x.kind !== 'tab') { x.kind = 'tab'; x.spaceId = S.activeSpace; delete x.pinUrl; push(); toast('Unpinned'); } return; }
  _runActionF(name);
};

// Orca's own pages animate by default; Windows may report "reduce motion" on VMs and remote desktops, so only this switch decides
Object.assign(DEFAULTS, { reduceMotion: false });
const APP_URL = require('url').pathToFileURL(__dirname).href;
app.on('web-contents-created', (e, wc) => wc.on('dom-ready', () => { if (settings.reduceMotion && wc.getURL().startsWith(APP_URL)) wc.insertCSS('*,*::before,*::after{animation:none!important;transition:none!important}').catch(() => {}); }));

// pod editing from Spotlight (the old sidebar editor is gone in this layout)
const _runActionE = runAction;
runAction = name => {
  name = String(name); const arg = name.slice(name.indexOf(':') + 1);
  if (name.startsWith('podcolor:') && HEX.test(arg)) return actions.editspace(S.activeSpace, undefined, arg);
  if (name.startsWith('podicon:')) return actions.editspace(S.activeSpace, undefined, undefined, arg.slice(0, 4));
  if (name.startsWith('podsep:')) return actions.editspace(S.activeSpace, undefined, undefined, undefined, arg === 'on');
  if (name.startsWith('poddelete:')) { if (S.spaces.some(s => s.id === arg)) deleteSpace(arg); return; }
  if (name === 'poddelete') return deleteSpace(S.activeSpace);
  _runActionE(name);
};
const _cmdActionsE = cmdActions;
cmdActions = () => [{ name: 'podedit', label: 'Edit this pod…', hint: '' }, { name: 'poddeletepick', label: 'Delete a pod…', hint: '' }, ..._cmdActionsE().filter(a => a.name !== 'newspace'), { name: 'newspace', label: 'New pod…', hint: '' }];

// ---------- startup timing and the smoke test (npm test) ----------
app.on('browser-window-created', (e, w) => w.once('ready-to-show', () => { global.__readyMs = global.__readyMs || Math.round(process.uptime() * 1000); }));
if (process.argv.includes('--smoke')) app.whenReady().then(() => setTimeout(() => require('./test/smoke.js')({ app, win: () => win, S, settings: () => settings, newTab, activate: id => activate(id), openCmd, closeCmd, runAction, activeWC, reapOverlays: () => reapOverlays(), trimTabs: () => trimTabs(), napAll: () => napAll(), pointer: (x, y) => { pointer(x, y); podsPointer(x, y); }, podsV: () => podsV, isleV: () => isleV, sbV: () => sbV, tbV: () => tbV, tpV: () => tpV, tint: () => sbTint(), tipV: () => tipV, sbS: () => sbS, pageBounds: () => { const v = views.get(S.activeTab); return v && v.getBounds(); }, mediaFake: (id, pr) => { mediaTab = id; mediaAt = Date.now(); mediaProbe = pr; }, isleS: () => isleS, podsS: () => podsS, showPods: h => showPods(h), setFocus: m => setFocus(m), views, cmdV: () => cmdV, cmdOpen: () => cmdOpen, openSettings, TOUR_URL, OFFLINE_URL, findTab, closeTab, toast }), 3500));

// ---------- Orcword master password: a second lock on top of Windows encryption (see lib/orcword-lock.js) ----------
const pwl = require('./lib/orcword-lock.js')({ file: path.join(DATA_DIR, 'orcword-lock.json') });
const { configured: pwConfigured, locked: pwLocked, wrap: pwWrap, unwrap: pwUnwrap, unlock: pwUnlock, lockNow: pwLockNow } = pwl;
const pwSaveNow = () => fs.writeFileSync(PW_FILE, JSON.stringify(pwList || []));
function pwSetMaster(pw) {
  pw = String(pw || ''); if (pw.length < 8) return 'short';
  if (pwLocked()) return false;
  const list = pwLoad(), plains = list.map(x => pwDec(x.pw));
  if (list.some((x, i) => x.pw && !plains[i])) return false; // something would not decrypt: change nothing
  pwl.enable(pw); list.forEach((x, i) => { x.pw = pwEnc(plains[i]); }); pwSaveNow(); return true;
}
function pwRemoveMaster() {
  if (!pwConfigured() || pwLocked()) return false;
  const list = pwLoad(), plains = list.map(x => pwDec(x.pw));
  if (list.some((x, i) => x.pw && !plains[i])) return false;
  pwl.disable(); list.forEach((x, i) => { x.pw = pwEnc(plains[i]); }); pwSaveNow(); pwl.removeFile(); return true;
}
ipcMain.handle('pw:status', e => (fromPw(e) ? { configured: pwConfigured(), unlocked: !pwLocked() } : null));
ipcMain.handle('pw:unlock', async (e, pw) => { if (!fromPw(e)) return false; if (pwl.fails() >= 3) await new Promise(r => setTimeout(r, 2000)); return pwUnlock(pw); });
ipcMain.handle('pw:lock', e => { if (fromPw(e)) pwLockNow(); });
ipcMain.handle('pw:setMaster', (e, pw) => (fromPw(e) ? pwSetMaster(pw) : false));
ipcMain.handle('pw:removeMaster', e => (fromPw(e) ? pwRemoveMaster() : false));
// the sidebar layout is retired: Spotlight is the only layout
Object.assign(DEFAULTS, { spotlight: true });

// ---------- crash page, browser import, sounds ----------
var crashLog = new WeakMap();
const crashPage = require('./lib/crashpage.js'), parseCsv = require('./lib/csv.js');
function importBookmarks(from) {
  const base = process.env.LOCALAPPDATA || '', rel = { chrome: ['Google', 'Chrome'], edge: ['Microsoft', 'Edge'], brave: ['BraveSoftware', 'Brave-Browser'] }[from];
  if (!rel) return 0;
  let data; try { data = JSON.parse(fs.readFileSync(path.join(base, ...rel, 'User Data', 'Default', 'Bookmarks'), 'utf8')); } catch { toast('Could not find ' + from + ' bookmarks'); return -1; }
  const found = []; const walk = n => { if (!n) return; if (n.type === 'url' && /^https?:/.test(n.url || '')) found.push({ url: n.url, title: String(n.name || n.url).slice(0, 200) }); (n.children || []).forEach(walk); };
  Object.values(data.roots || {}).forEach(walk);
  const have = new Set((S.bookmarks || []).filter(inPod).map(b => b.url)); let n = 0;
  for (const b of found.slice(0, 2000)) if (!have.has(b.url)) { have.add(b.url); S.bookmarks.push({ url: b.url, title: b.title, favicon: '', at: Date.now() - n, space: S.activeSpace }); n++; }
  push(); toast('Imported ' + n + ' bookmark' + (n === 1 ? '' : 's') + ' from ' + from[0].toUpperCase() + from.slice(1)); return n;
}
function pwImportRows(rows) {
  if (!rows.length) return 0; const h = rows[0].map(x => x.trim().toLowerCase()), iu = h.findIndex(x => x === 'url' || x === 'login_uri' || x === 'origin'), iN = h.findIndex(x => x === 'username' || x === 'login_username' || x === 'user'), iP = h.findIndex(x => x === 'password' || x === 'login_password');
  if (iu < 0 || iN < 0 || iP < 0) return -1;
  const list = pwLoad(); let n = 0;
  for (const r of rows.slice(1, 3001)) {
    let origin = ''; try { origin = new URL(/^https?:/.test(r[iu]) ? r[iu] : 'https://' + r[iu]).origin; } catch { continue; }
    const user = String(r[iN] || '').slice(0, 200), pass = String(r[iP] || '').slice(0, 500); if (!user || !pass) continue;
    const ex = list.find(x => x.origin === origin && x.user === user && podOf(x) === S.activeSpace); if (ex) continue;
    list.unshift({ id: uid(), origin, user, pw: pwEnc(pass), at: Date.now(), pod: S.activeSpace }); n++;
  }
  pwSaveNow(); return n;
}
ipcMain.handle('pw:importCsv', async e => {
  if (!fromPw(e)) return null; if (pwLocked()) return 'locked'; if (!safeStorage.isEncryptionAvailable()) return null;
  const r = await dialog.showOpenDialog(win, { title: 'Import passwords from a CSV file', filters: [{ name: 'CSV', extensions: ['csv'] }], properties: ['openFile'] });
  if (r.canceled || !r.filePaths[0]) return null;
  let text; try { text = fs.readFileSync(r.filePaths[0], 'utf8'); } catch { return -1; }
  return pwImportRows(parseCsv(text));
});
Object.assign(DEFAULTS, { sounds: false });
const _runActionI = runAction;
runAction = name => (/^import:(chrome|edge|brave)$/.test(name) ? importBookmarks(name.slice(7)) : _runActionI(name));
const _cmdActionsI = cmdActions;
cmdActions = () => {
  const base = process.env.LOCALAPPDATA || '', has = (a, b) => fs.existsSync(path.join(base, a, b, 'User Data', 'Default', 'Bookmarks'));
  const imp = [['chrome', 'Chrome', 'Google', 'Chrome'], ['edge', 'Edge', 'Microsoft', 'Edge'], ['brave', 'Brave', 'BraveSoftware', 'Brave-Browser']].filter(x => has(x[2], x[3])).map(x => ({ name: 'import:' + x[0], label: 'Import bookmarks from ' + x[1], hint: '' }));
  return [..._cmdActionsI(), ...imp];
};

// the sidebar and its hover peek are gone: Spotlight is the whole interface, ui/shell.html only shows toasts
ensurePeek = () => null;
showPeek = () => {};
hidePeek = () => { peekOpen = false; };

// pod name next to the window buttons (shown when you have more than one pod)
const _doPushPod = doPush;
doPush = function () { _doPushPod.apply(this, arguments); try { if (alive(clusterV)) { const sp = S.spaces.find(s => s.id === S.activeSpace); sendOv(clusterV, 'pod', sp ? { multi: S.spaces.length > 1, name: sp.name, color: sp.color || '#8aa', n: S.tabs.filter(t => t.spaceId === sp.id).length } : null); } } catch {} };

// ---------- HUD: toasts and loading bar drawn above the page (shell.html is hidden behind it) ----------
let toastV = null, barV = null, toastT = null, barT = null, barOn = false;
toast = msg => {
  if (!win || win.isDestroyed()) return;
  if (!alive(toastV)) toastV = makeOverlay('hud.html');
  const [W, H] = win.getContentSize(), w = Math.min(440, W);
  win.contentView.addChildView(toastV);
  toastV.setBounds({ x: Math.round((W - w) / 2), y: H - 76, width: w, height: 64 });
  toastV.setVisible(true);
  sendOv(toastV, 'toast', String(msg));
  clearTimeout(toastT);
  toastT = setTimeout(() => { sendOv(toastV, 'hide'); toastT = setTimeout(() => { if (alive(toastV)) toastV.setVisible(false); }, 350); }, 2000);
};
function loadBar() {
  if (!win || win.isDestroyed()) return;
  const wc = activeWC(), on = !!wc && !wc.isDestroyed() && !fsTab && wc.isLoadingMainFrame();
  if (on === barOn) return;
  barOn = on;
  if (!alive(barV)) barV = makeOverlay('hud.html');
  clearTimeout(barT);
  if (on) {
    win.contentView.addChildView(barV);
    barV.setBounds({ x: 0, y: 0, width: win.getContentSize()[0], height: 3 });
    barV.setVisible(true);
  } else barT = setTimeout(() => { if (alive(barV)) barV.setVisible(false); }, 450);
  sendOv(barV, 'load', on);
}
const _doPushHud = doPush;
doPush = function () { _doPushHud.apply(this, arguments); loadBar(); };

// say where you landed when switching pods or cycling tabs
const _switchSpaceHud = switchSpace;
switchSpace = id => { const moved = id !== S.activeSpace; _switchSpaceHud(id); const p = S.spaces.find(s => s.id === id); if (moved && p && settings.podDock === 'off') toast(p.name); };
const _cycleHud = cycle;
cycle = dir => { _cycleHud(dir); const t = findTab(S.activeTab); if (t && spaceTabs().length > 1) toast(String(t.title || t.url).slice(0, 60)); };

// grey out the back / forward arrows when there is nowhere to go
const _doPushNav = doPush;
doPush = function () { _doPushNav.apply(this, arguments); const h = activeWC()?.navigationHistory; sendOv(clusterV, 'nav', { back: !!h && h.canGoBack(), forward: !!h && h.canGoForward() }); };

// ---------- memory: cap loaded tabs, and free hidden overlays (each one is its own process) ----------
let trimT = null;
const _doPushMem = doPush;
doPush = function () { _doPushMem.apply(this, arguments); clearTimeout(trimT); trimT = setTimeout(trimTabs, 1500); };
const hiddenFor = new WeakMap();
function reapOverlays() {
  const idle = v => {
    if (!alive(v) || v.getVisible()) { if (v) hiddenFor.delete(v); return false; }
    const n = (hiddenFor.get(v) || 0) + 1; hiddenFor.set(v, n); return n >= 3;
  };
  const drop = v => { try { win.contentView.removeChildView(v); v.webContents.close(); } catch {} return null; };
  if (idle(cmdV)) cmdV = drop(cmdV);
  if (idle(findV)) findV = drop(findV);
  if (idle(toastV)) toastV = drop(toastV);
  if (idle(barV)) barV = drop(barV);
}
setInterval(() => reapOverlays(), 20000);

// minimised for a few minutes: unload everything except what is on screen
let awayT = null;
async function napAll() { for (const id of [...views.keys()]) { const t = findTab(id); if (t && !visibleIds().includes(id)) await sleepTab(t); } }
app.on('browser-window-created', (e, w) => {
  w.on('minimize', () => { if (w === win) { clearTimeout(awayT); awayT = setTimeout(napAll, 3 * 60000); } });
  w.on('restore', () => { if (w === win) clearTimeout(awayT); });
});

// ---------- v3.7: pod colour, continue cards, focus mode, splash ----------
const podColor = () => themeOf(S.spaces.find(s => s.id === S.activeSpace)).a;
const _sendOvPod = sendOv;
sendOv = (v, ch, ...a) => {
  if (ch === 'open' && a[0] && typeof a[0] === 'object') a[0].accent = podColor();
  if (ch === 'toast' || ch === 'load') _sendOvPod(v, 'accent', podColor());
  return _sendOvPod(v, ch, ...a);
};
ipcMain.handle('newtab:extra', e => {
  if (!fromNewtab(e)) return null;
  const seen = new Set(), recent = [];
  for (const h of [...S.history].sort((a, b) => (b.at || b.time || b.ts || 0) - (a.at || a.time || a.ts || 0))) {
    if ((h.space || S.spaces[0].id) !== S.activeSpace || !/^https?:/.test(h.url)) continue;
    const host = new URL(h.url).hostname.replace(/^www\./, '');
    if (seen.has(host)) continue;
    seen.add(host); recent.push({ url: h.url, title: h.title || host, host });
    if (recent.length === 4) break;
  }
  return { accent: podColor(), recent: settings.newtabRecent ? recent : [] };
});
Object.assign(DEFAULTS, { newtabRecent: true });
// × on a start page tile forgets that site's history, so it leaves the tiles and the address suggestions
ipcMain.handle('newtab:forget', (e, host) => {
  if (!fromNewtab(e) || !host) return false;
  S.history = S.history.filter(h => !(hostOf(h.url) === host && (h.space || S.spaces[0].id) === S.activeSpace)); save(); return true;
});
ipcMain.handle('newtab:hide', e => { if (!fromNewtab(e)) return false; settings.newtabRecent = false; saveSettings(); return true; });

Object.assign(DEFAULTS, { focusUntil: 0, focusSites: ['tiktok.com', 'instagram.com', 'facebook.com', 'x.com', 'twitter.com', 'snapchat.com', 'youtube.com', 'reddit.com'] });
const FOCUS_PAGE = require('url').pathToFileURL(path.join(__dirname, 'ui', 'focus.html')).href;
const focusHost = u => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.hostname.replace(/^www\./, '') : ''; } catch { return ''; } };
const paused = u => { const h = focusHost(u); return !!h && Date.now() < settings.focusUntil && settings.focusSites.some(s => h === s || h.endsWith('.' + s)); };
const hold = (wc, url) => setImmediate(() => { if (!wc.isDestroyed() && paused(url)) wc.loadURL(FOCUS_PAGE + '?end=' + settings.focusUntil + '&u=' + encodeURIComponent(url)).catch(() => {}); });
app.on('web-contents-created', (e, wc) => {
  wc.on('did-start-navigation', d => { if (d.isMainFrame && paused(d.url)) hold(wc, d.url); });
  wc.on('did-navigate-in-page', (ev, url, isMain) => { if (isMain && paused(url)) hold(wc, url); });
});
let focusT = null;
function setFocus(mins) {
  settings.focusUntil = mins ? Date.now() + mins * 60000 : 0; saveSettings();
  clearTimeout(focusT); if (mins) focusT = setTimeout(() => { setFocus(0); toast('Focus session done'); }, mins * 60000);
  for (const [, v] of views) {
    const wc = v.webContents; if (wc.isDestroyed()) continue;
    const url = wc.getURL();
    if (mins && paused(url)) hold(wc, url);
    else if (!mins && url.startsWith(FOCUS_PAGE)) wc.loadURL(new URL(url).searchParams.get('u')).catch(() => {});
  }
}
const _cmdActionsFocus = cmdActions;
cmdActions = () => [..._cmdActionsFocus(), ...(Date.now() < settings.focusUntil ? [{ name: 'focus:0', label: 'End focus mode', hint: '' }]
  : [{ name: 'focus:25', label: 'Focus for 25 minutes', hint: '' }, { name: 'focus:50', label: 'Focus for 50 minutes', hint: '' }]),
  { name: 'focus:site', label: 'Add or remove this site from focus list', hint: '' }];
const _runActionFocus = runAction;
runAction = name => {
  if (name === 'focus:site') {
    const wc = activeWC(), h = wc && focusHost(wc.getURL()); if (!h) return toast('Open a website first');
    const had = settings.focusSites.includes(h);
    settings.focusSites = had ? settings.focusSites.filter(s => s !== h) : [...settings.focusSites, h]; saveSettings();
    return toast(h + (had ? ' removed from' : ' added to') + ' the focus list');
  }
  const m = /^focus:(\d+)$/.exec(name);
  if (m) { setFocus(Number(m[1])); return toast(Number(m[1]) ? 'Focus mode on for ' + m[1] + ' minutes' : 'Focus mode off'); }
  return _runActionFocus(name);
};

// a short logo wave over the window; it loads after the window shows, so startup isn't delayed
let splashed = false;
app.on('browser-window-created', (e, w) => w.once('ready-to-show', () => {
  if (splashed || w !== win || settings.reduceMotion) return;
  splashed = true;
  const v = makeOverlay('splash.html'), [W, H] = w.getContentSize();
  w.contentView.addChildView(v); v.setBounds({ x: 0, y: 0, width: W, height: H });
  setTimeout(() => { try { w.contentView.removeChildView(v); v.webContents.close(); } catch {} }, 1400);
}));

// ---------- v3.8: the tab pill (top middle) and the hot corner (top left) ----------
Object.assign(DEFAULTS, { island: true, hotCorner: true, podBar: true, islandMode: 'always', podDock: 'left', podIdle: 'dots' });
let isleH = 144, isleS = 0, isleShrink = 0; // isleS: 0 hidden, 1 small capsule, 2 full bar
const isleMode = () => sbMode() === 'docked' ? 'off' : ['always', 'hover', 'off'].includes(settings.islandMode) ? settings.islandMode : 'always';
let isleV = null, isleOn = false, isleDwell = 0, isleAway = 0, cornerDwell = 0, cornerArmed = true, isleT = null;
const isleTabs = () => S.tabs.filter(t => t.spaceId === S.activeSpace);
function fillIsle() {
  const list = isleTabs(), W = win.getContentSize()[0], pw = Math.max(380, Math.min(520, W - 300));
  isleV.setBounds(isleS === 2 || Date.now() < isleShrink ? { x: Math.round((W - pw) / 2) - 24, y: 0, width: pw + 48, height: isleH } : { x: Math.round((W - 270) / 2), y: 0, width: 270, height: 38 });
  sendOv(isleV, 'tabs', { accent: podColor(), calm: !!settings.reduceMotion, lite: settings.effects === 'off', w: pw, dark: nativeTheme.shouldUseDarkColors, quick: quickInfo(), dl: dlFrac(), dive: diveInfo(), media: mediaInfo(), tabs: list.map(t => { const wc = views.get(t.id)?.webContents; return { id: t.id, title: String(t.title || t.url || 'Tab'), icon: t.favicon || '', host: /^https?:/.test(t.url) ? new URL(t.url).hostname.replace(/^www\./, '') : '', active: t.id === S.activeTab, audible: !!wc?.isCurrentlyAudible(), muted: !!wc?.audioMuted }; }) });
}
function setIsle(s) {
  if (s === isleS) return;
  const was = isleS; isleS = s; isleOn = s === 2; isleAway = 0; isleDwell = 0; clearTimeout(isleT);
  if (!s) { isleH = 144; if (alive(isleV)) { sendOv(isleV, 'show', 0); isleT = setTimeout(() => { if (alive(isleV) && !isleS) isleV.setVisible(false); }, 260); } return; }
  if (!alive(isleV)) isleV = makeOverlay('island.html');
  if (was === 2) { isleH = 144; isleShrink = Date.now() + 380; setTimeout(() => { if (alive(isleV) && isleS === 1) fillIsle(); }, 400); }
  win.contentView.addChildView(isleV); fillIsle(); isleV.setVisible(true); sendOv(isleV, 'show', s);
}
const showIsle = () => setIsle(2), hideIsle = () => setIsle(0), calmIsle = () => setIsle(isleMode() === 'always' ? 1 : 0);
// x, y are relative to the window's content; ticks are 100 ms apart
function pointer(x, y) {
  const W = win.getContentSize()[0], busyUi = cmdOpen || !!fsTab || !!dragging, mode = isleMode();
  const corner = x >= 0 && x <= 6 && y >= 0 && y <= 6;
  if (!corner) { cornerArmed = true; cornerDwell = 0; }
  else if (settings.hotCorner && cornerArmed && !busyUi && ++cornerDwell >= 2) { cornerArmed = false; hideIsle(); openCmd('cmd'); sendOv(cmdV, 'cat', 'tabs'); }
  if (busyUi || mode === 'off') { if (isleS) setIsle(0); return; }
  if (isleS === 2) {
    const b = isleV.getBounds(), over = x >= b.x - 16 && x <= b.x + b.width + 16 && y >= -8 && y <= b.height - 10;
    if (over) isleAway = 0; else if (++isleAway >= 4) calmIsle();
    return;
  }
  if (mode === 'always' && !isleS) setIsle(1);
  const hot = y >= -3 && (isleS === 1 ? y <= 38 && Math.abs(x - W / 2) <= 118 : y <= 14 && Math.abs(x - W / 2) <= 150);
  if (hot) { if (++isleDwell >= 2) setIsle(2); } else isleDwell = 0;
}
setInterval(() => {
  if (!win || win.isDestroyed() || !win.isFocused()) { if (isleS === 2) calmIsle(); return; }
  const p = screen.getCursorScreenPoint(), b = win.getContentBounds();
  pointer(p.x - b.x, p.y - b.y);
}, 100);
ipcMain.on('ov', (e, name, p) => {
  if (!alive(isleV) || e.sender !== isleV.webContents) return;
  if (name === 'go' && findTab(String(p))) activate(String(p));
  else if (name === 'shut' && findTab(String(p))) closeTab(String(p));
  else if (name === 'size') { isleH = Math.max(144, Math.min(400, Number(p) || 144)); }
  else if (name === 'mute') { const wc = views.get(String(p))?.webContents; if (wc) wc.audioMuted = !wc.audioMuted; }
  else if (name === 'q') return quickDo(String(p));
  else if (name === 'media' && ['toggle', 'next', 'prev'].includes(p)) mediaDo(p);
  else if (name === 'new') { hideIsle(); return openCmd('new'); }
  if (isleS) { win.contentView.addChildView(isleV); fillIsle(); activeWC()?.focus(); }
});
const _doPushIsle = doPush;
doPush = function () { _doPushIsle.apply(this, arguments); if (isleS && alive(isleV)) fillIsle(); };
const _reapIsle = reapOverlays;
let isleIdle = 0;
reapOverlays = () => { _reapIsle(); if (!alive(isleV) || isleS) isleIdle = 0; else if (++isleIdle >= 3) { try { win.contentView.removeChildView(isleV); isleV.webContents.close(); } catch {} isleV = null; } };
const _cmdActionsIsle = cmdActions;
const VERSION_ACTION = { name: 'about', label: 'Orca version', hint: '' };
cmdActions = () => [..._cmdActionsIsle(), VERSION_ACTION, { name: 'islandmode:always', label: 'Tab pill: always visible', hint: '' }, { name: 'islandmode:hover', label: 'Tab pill: only on hover', hint: '' }, { name: 'islandmode:off', label: 'Tab pill: turn off', hint: '' }, { name: 'hotcorner', label: (settings.hotCorner ? 'Turn off' : 'Turn on') + ' the top-left hot corner', hint: '' }];
const _runActionIsle = runAction;
runAction = name => {
  if (name === 'about') return toast('Orca ' + app.getVersion());
  if (name !== 'island' && name !== 'hotcorner') return _runActionIsle(name);
  const k = name === 'island' ? 'island' : 'hotCorner'; settings[k] = !settings[k]; saveSettings(); if (!settings.island) hideIsle();
};

// ---------- v3.20: live activities, a small island that only appears when something happens ----------
Object.assign(DEFAULTS, { liveActivities: true });
let liveV = null, liveT = null, liveGo = null, liveSong = '';
const liveDl = new Set();
function live(d, ms = 2400, go = null) {
  if (!settings.liveActivities || !win || win.isDestroyed() || !win.isVisible() || fsTab || cmdOpen || isleS) return false;
  if (!alive(liveV)) liveV = makeOverlay('live.html');
  const b = views.get(S.activeTab)?.getBounds(), W = win.getContentSize()[0], mid = b && b.width ? b.x + b.width / 2 : W / 2;
  win.contentView.addChildView(liveV); liveV.setBounds({ x: Math.round(mid - 160), y: 0, width: 320, height: 52 }); liveV.setVisible(true); liveGo = go;
  sendOv(liveV, 'live', { ...d, calm: !!settings.reduceMotion });
  clearTimeout(liveT); liveT = setTimeout(() => { if (!alive(liveV)) return; sendOv(liveV, 'live', null); liveT = setTimeout(() => { if (alive(liveV)) liveV.setVisible(false); }, 380); }, ms);
  return true;
}
const _toastLive = toast;
toast = function (m) { if (!live({ k: /^(Couldn|Can)/.test(m) ? 'fail' : 'note', text: String(m) })) return _toastLive.apply(this, arguments); };
setInterval(() => {
  for (const d of S.downloads || []) {
    const page = () => runAction('downloads');
    if (d.state === 'progress') { liveDl.add(d.id); const v = d.total ? Math.round(d.received / d.total * 100) : 0; live({ k: 'download', text: d.name, right: d.total ? v + '%' : '', value: v }, 1500, page); }
    else if (liveDl.delete(d.id)) { const bad = /cancel|interrupt|fail/.test(d.state); live({ k: bad ? 'fail' : 'done', text: d.name, right: bad ? 'Stopped' : 'Downloaded' }, 3200, page); }
  }
  const m = mediaInfo(), t = m && m.playing && findTab(mediaTab), key = t ? t.id + t.title : '';
  if (key && key !== liveSong && t.id !== S.activeTab && live({ k: 'track', text: t.title, icon: t.favicon || '' }, 3500, () => activate(t.id))) liveSong = key;
  if (!key) liveSong = '';
}, 700);
ipcMain.on('ov', (e, name) => { if (alive(liveV) && e.sender === liveV.webContents && name === 'open' && liveGo) liveGo(); });

// ---------- v3.12: the pod dock (left / right / bottom, Mac-style) ----------
const dockSide = () => sbMode() !== 'off' ? 'off' : ['left', 'right', 'bottom', 'off'].includes(settings.podDock) ? settings.podDock : 'left';
const dockIdle = () => settings.podIdle === 'hidden' ? 'hidden' : 'dots';
let podsV = null, podsS = 0, podsDwell = 0, podsAway = 0, podsT = null, podsHold = 0, podsMaking = false, podsMore = false, podsShrink = 0, podsIdleN = 0; // podsS: 0 gone, 1 dots, 2 dock
const dockItems = () => Math.min(S.spaces.length, 4) + (S.spaces.length > 4 ? 1 : 0) + 1;
const dockLen = () => dockItems() * 52 + 16;
function dockPods() {
  const all = S.spaces.map(s => ({ id: s.id, name: s.name, color: s.color, icon: s.icon || '', active: s.id === S.activeSpace, n: S.tabs.filter(t => t.spaceId === s.id && t.kind !== 'fav').length }));
  const vis = all.slice(0, 4), rest = all.slice(4), ai = rest.findIndex(p => p.active);
  if (ai >= 0) { const [a] = rest.splice(ai, 1); rest.unshift(vis.pop()); vis.push(a); } // the pod you're in is always on the dock
  return { pods: vis, more: rest };
}
function dockBounds(state) {
  const [W, H] = win.getContentSize(), side = dockSide(), vert = side !== 'bottom', n = dockItems() - 1;
  if (state === 1) { const len = Math.min(n * 16 + 14, vert ? H : W), t = 22; return vert ? { x: side === 'left' ? 0 : W - t, y: Math.round((H - len) / 2), width: t, height: len } : { x: Math.round((W - len) / 2), y: H - t, width: len, height: t }; }
  const len = Math.min(dockLen() + 90, vert ? H : W);
  if (vert) { const t = 92 + (podsMaking || podsMore ? 280 : 200), h = podsMaking ? Math.min(Math.max(len, 230), H) : podsMore ? Math.min(Math.max(len, 300), H) : len; return { x: side === 'left' ? 0 : W - t, y: Math.round((H - h) / 2), width: t, height: h }; }
  const t = 92 + (podsMaking ? 150 : podsMore ? 270 : 40), w = Math.min(Math.max(len, podsMaking || podsMore ? 330 : 0), W); return { x: Math.round((W - w) / 2), y: H - t, width: w, height: t };
}
function fillDock() {
  podsV.setBounds(dockBounds(podsS === 2 || Date.now() < podsShrink ? 2 : 1));
  sendOv(podsV, 'dock', { side: dockSide(), creating: podsMaking, calm: !!settings.reduceMotion, lite: settings.effects === 'off', len: dockLen(),
    dark: nativeTheme.shouldUseDarkColors, ...dockPods(), moreOpen: podsMore });
}
function setDock(s) {
  if (s === podsS || !win || win.isDestroyed()) return;
  const was = podsS; podsS = s; podsAway = 0; podsDwell = 0; clearTimeout(podsT);
  if (!s) { if (alive(podsV)) { sendOv(podsV, 'show', 0); podsT = setTimeout(() => { if (alive(podsV) && !podsS) podsV.setVisible(false); }, 260); } return; }
  if (!alive(podsV)) podsV = makeOverlay('pods.html');
  if (was === 2) { podsShrink = Date.now() + 380; setTimeout(() => { if (alive(podsV) && podsS === 1) fillDock(); }, 400); }
  win.contentView.addChildView(podsV); fillDock(); podsV.setVisible(true); sendOv(podsV, 'show', s);
}
function showPods(holdMs) { if (holdMs) podsHold = Date.now() + holdMs; setDock(2); }
function podsPointer(x, y) {
  const [W, H] = win.getContentSize(), busyUi = cmdOpen || !!fsTab || !!dragging, side = dockSide(), idle = dockIdle();
  if (busyUi || side === 'off') { if (podsS) { podsMaking = false; setDock(0); } return; }
  if (podsS === 2) {
    if (podsMaking || Date.now() < podsHold) return;
    if (podsMore) { const pb = podsV.getBounds(); if (x >= pb.x - 10 && x <= pb.x + pb.width + 10 && y >= pb.y - 10 && y <= pb.y + pb.height + 10) podsAway = 0; else if (++podsAway >= 6) { podsMore = false; fillDock(); } return; }
    const b = podsV.getBounds(), L = 100;
    const over = side === 'left' ? x <= L && y >= b.y - 10 && y <= b.y + b.height + 10 : side === 'right' ? x >= W - L && y >= b.y - 10 && y <= b.y + b.height + 10 : y >= H - L && x >= b.x - 10 && x <= b.x + b.width + 10;
    if (over) podsAway = 0; else if (++podsAway >= 4) setDock(idle === 'dots' ? 1 : 0);
    return;
  }
  if (idle === 'dots' && !podsS) setDock(1);
  const sb = dockBounds(1), t = idle === 'dots' ? 22 : 5;
  const hot = side === 'left' ? x <= t && y >= sb.y - 12 && y <= sb.y + sb.height + 12 : side === 'right' ? x >= W - t && y >= sb.y - 12 && y <= sb.y + sb.height + 12 : y >= H - t && x >= sb.x - 12 && x <= sb.x + sb.width + 12;
  if (hot) { if (++podsDwell >= 2) setDock(2); } else podsDwell = 0;
}
setInterval(() => {
  if (!win || win.isDestroyed() || !win.isFocused()) { if (podsS === 2) { podsMaking = false; podsMore = false; setDock(dockIdle() === 'dots' ? 1 : 0); } return; }
  const p = screen.getCursorScreenPoint(), b = win.getContentBounds(); podsPointer(p.x - b.x, p.y - b.y);
}, 100);
setInterval(() => { if (isleS && alive(isleV)) fillIsle(); }, 15000); // keeps the clock in the capsule right
ipcMain.on('ov', (e, name, p) => {
  if (!alive(podsV) || e.sender !== podsV.webContents) return;
  if (name === 'pod' && S.spaces.some(s => s.id === String(p))) { podsMore = false; switchSpace(String(p)); activeWC()?.focus(); }
  else if (name === 'more') { podsMore = !podsMore; podsMaking = false; fillDock(); return; }
  else if (name === 'podmenu' && S.spaces.some(s => s.id === String(p))) { require('electron').Menu.buildFromTemplate([{ label: 'Colors & theme…', click: () => openTheme(String(p)) }, { type: 'separator' }, { label: 'Delete pod', enabled: S.spaces.length > 1, click: () => deleteSpace(String(p)) }]).popup({ window: win }); return; }
  else if (name === 'create') { podsMaking = true; podsMore = false; fillDock(); podsV.webContents.focus(); return; }
  else if (name === 'done') { podsMaking = false; fillDock(); activeWC()?.focus(); return; }
  else if (name === 'make' && p && typeof p.name === 'string') { podsMaking = false; actions.newspace(p.name.slice(0, 24), /^#[0-9a-f]{6}$/i.test(p.color) ? p.color : '', '', true); win.contentView.addChildView(podsV); fillDock(); podsHold = Date.now() + 1500; activeWC()?.focus(); return; }
  if (podsS) { win.contentView.addChildView(podsV); fillDock(); }
});
const _doPushPods = doPush;
doPush = function () { _doPushPods.apply(this, arguments); if (podsS && alive(podsV)) fillDock(); };
const _reapPods = reapOverlays;
reapOverlays = () => { _reapPods(); if (!alive(podsV) || podsS) podsIdleN = 0; else if (++podsIdleN >= 3) { try { win.contentView.removeChildView(podsV); podsV.webContents.close(); } catch {} podsV = null; } };
function syncBars() {
  if (!win || win.isDestroyed()) return;
  const m = isleMode(); if (m === 'off' || (m === 'hover' && isleS === 1)) setIsle(0); else if (isleS) fillIsle();
  if (dockSide() === 'off' || (dockIdle() === 'hidden' && podsS === 1)) { podsMaking = false; podsMore = false; setDock(0); } else if (podsS) fillDock();
}
const _applyBars = applySettings;
applySettings = function () { _applyBars.apply(this, arguments); syncBars(); };
app.whenReady().then(() => { let ch = false; if (settings.island === false) { settings.islandMode = 'off'; settings.island = true; ch = true; } if (settings.podBar === false) { settings.podDock = 'off'; settings.podBar = true; ch = true; } if (ch) saveSettings(); });
const _cmdActionsPods = cmdActions;
cmdActions = () => [..._cmdActionsPods(),
  ...['left', 'right', 'bottom', 'off'].map(s => ({ name: 'dock:' + s, label: 'Pod dock: ' + (s === 'off' ? 'turn off' : s), hint: '' })),
  { name: 'dockidle:dots', label: 'Pod dock at rest: show dots', hint: '' }, { name: 'dockidle:hidden', label: 'Pod dock at rest: hide it', hint: '' }];
const _runActionPods = runAction;
runAction = name => {
  name = String(name); const set = (k, v) => { settings[k] = v; saveSettings(); syncBars(); };
  const [a, b] = [name.slice(0, name.indexOf(':')), name.slice(name.indexOf(':') + 1)];
  if (a === 'dock' && ['left', 'right', 'bottom', 'off'].includes(b)) return set('podDock', b);
  if (a === 'dockidle' && ['dots', 'hidden'].includes(b)) return set('podIdle', b);
  if (a === 'islandmode' && ['always', 'hover', 'off'].includes(b)) return set('islandMode', b);
  return _runActionPods(name);
};
// switching pods flashes the dock instead of a toast
switchSpace = (orig => id => { const moved = id !== S.activeSpace; orig(id); if (moved && dockSide() !== 'off' && !cmdOpen && podsS !== 2) showPods(1700); })(switchSpace);

// ---------- v3.12.2: pods are independent: own logins, cookies and storage ----------
app.whenReady().then(() => setTimeout(() => {
  if (settings.podsIsolated) return;
  S.spaces.slice(1).filter(s => !s.secret && (!s.profile || s.profile === 'default')).forEach(s => actions.editspace(s.id, undefined, undefined, undefined, true));
  settings.podsIsolated = true; saveSettings();
}, 1500));

// ---------- v3.13: pill extras: download ring, focus-timer ring, now playing ----------
function dlFrac() { let got = 0, all = 0, n = 0; for (const d of S.downloads || []) if (d.state === 'progress') { n++; got += d.received || 0; all += d.total || 0; } return n ? (all > 0 ? Math.min(1, got / all) : 0.05) : -1; }
function diveInfo() { if (!dive) return null; const left = Math.max(0, dive.until - Date.now()); return { mins: Math.max(1, Math.ceil(left / 60000)), frac: Math.min(1, left / (dive.total * 60000)) }; }
const MEDIA_NEXT = ['.ytp-next-button', 'ytmusic-player-bar .next-button', 'button[data-testid="control-button-skip-forward"]', '.skipControl__next', '[aria-label="Next"]', '[aria-label="Next track"]', '[aria-label="Next song"]'];
const MEDIA_PREV = ['.ytp-prev-button', 'ytmusic-player-bar .previous-button', 'button[data-testid="control-button-skip-back"]', '.skipControl__previous', '[aria-label="Previous"]', '[aria-label="Previous track"]', '[aria-label="Previous song"]'];
let mediaTab = null, mediaAt = 0, mediaProbe = { next: false, prev: false };
function mediaInfo() {
  const list = isleTabs(), aud = list.find(t => views.get(t.id)?.webContents?.isCurrentlyAudible());
  if (aud) { mediaTab = aud.id; mediaAt = Date.now(); }
  else if (mediaTab && (!list.some(t => t.id === mediaTab) || Date.now() - mediaAt > 15 * 60000)) mediaTab = null;
  if (!mediaTab) return null;
  return { playing: !!views.get(mediaTab)?.webContents?.isCurrentlyAudible(), next: mediaProbe.next, prev: mediaProbe.prev };
}
function mediaDo(op) {
  const wc = mediaTab && views.get(mediaTab)?.webContents; if (!wc || wc.isDestroyed()) return;
  const js = op === 'toggle'
    ? `(()=>{const m=[...document.querySelectorAll('video,audio')],p=m.find(x=>!x.paused&&!x.ended);if(p){p.pause();return}const c=m.find(x=>x.readyState>0)||m[0];if(c)c.play()})()`
    : `(()=>{const e=${JSON.stringify(op === 'next' ? MEDIA_NEXT : MEDIA_PREV)}.map(s=>document.querySelector(s)).find(Boolean);if(e)e.click();else if(${op === 'prev'})document.querySelectorAll('video,audio').forEach(x=>x.currentTime=0)})()`;
  wc.executeJavaScript(js, true).catch(() => {});
  for (const ms of [400, 1400]) setTimeout(() => { if (isleS && alive(isleV)) fillIsle(); }, ms);
}
setInterval(async () => {
  const wc = (isleS === 2 || sbS) && mediaTab && views.get(mediaTab)?.webContents; if (!wc || wc.isDestroyed()) return;
  try {
    const r = await wc.executeJavaScript(`(()=>{const q=a=>a.some(x=>document.querySelector(x));return{next:q(${JSON.stringify(MEDIA_NEXT)}),prev:q(${JSON.stringify(MEDIA_PREV)})}})()`);
    if (r.next !== mediaProbe.next || r.prev !== mediaProbe.prev) { mediaProbe = r; if (isleS && alive(isleV)) fillIsle(); }
  } catch {}
}, 1500);
// a new tab view lands on top of everything: put the pill and the dock back above the page
const _raiseChromeBars = raiseChrome;
raiseChrome = function () { try { if (isleS && alive(isleV)) win.contentView.addChildView(isleV); if (podsS && alive(podsV)) win.contentView.addChildView(podsV); } catch {} return _raiseChromeBars.apply(this, arguments); };

// ---------- v3.14: the sidebar (optional: Settings → Appearance → Sidebar) ----------
Object.assign(DEFAULTS, { sidebarMode: 'off', sidebarSide: 'left', winMaterial: 'off' });
// Windows 11 Mica / Acrylic behind the docked sidebar (experimental, needs 22H2 or newer)
const winMat = () => process.platform === 'win32' && ['mica', 'acrylic'].includes(settings.winMaterial) && sbMode() === 'docked' && !fsTab ? settings.winMaterial : 'none';
const winBg = c => win.setBackgroundColor(winMat() === 'none' ? c : '#00000000');
let matNow = 'none';
function syncMaterial() { const m = winMat(); if (m === matNow || !win.setBackgroundMaterial) return; matNow = m; try { win.setBackgroundMaterial(m); } catch {} }
const sbMode = () => ['docked', 'auto'].includes(settings.sidebarMode) ? settings.sidebarMode : 'off';
const sbSide = () => settings.sidebarSide === 'right' ? 'right' : 'left';
const sbW = () => Math.min(380, Math.max(220, Math.round(settings.sidebarWidth || 270)));
function sbGeom() { return { docked: sbMode() === 'docked' && !fsTab, side: sbSide(), w: sbW() }; }
const TB_H = 36;
let tbV = null, sbV = null, sbS = 0, sbAway = 0, sbDwell = 0, sbT = null, sbFillT = null, sbBg0 = null, sbSaveT = null, sbMenuOpen = false; // sbS: 0 hidden, 1 docked, 2 floating
const sbHost = u => { try { return /^https?:/.test(u) ? new URL(u).hostname.replace(/^www\./, '') : ''; } catch { return ''; } };
function hexHsl(hex) {
  const r = parseInt(hex.slice(1, 3), 16) / 255, g = parseInt(hex.slice(3, 5), 16) / 255, b = parseInt(hex.slice(5, 7), 16) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  let h = 0, s = 0; if (d) { s = d / (1 - Math.abs(2 * l - 1)); h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h = Math.round(h * 60); if (h < 0) h += 360; }
  return [h, Math.round(s * 100), Math.round(l * 100)];
}
function hslHex(h, s, l) { s /= 100; l /= 100; const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))); return '#' + [f(0), f(8), f(4)].map(x => Math.round(x * 255).toString(16).padStart(2, '0')).join(''); }
// the window gets a saturated gradient in the pod's colour (like Arc and Zen); the sidebar is glass over it
const mixHex = (a, b, t) => { const A = [1, 3, 5].map(i => parseInt(a.slice(i, i + 2), 16)), B = [1, 3, 5].map(i => parseInt(b.slice(i, i + 2), 16)); return '#' + A.map((v, i) => Math.round(v * (1 - t) + B[i] * t).toString(16).padStart(2, '0')).join(''); };
const clamp01 = v => Math.min(1, Math.max(0, Number.isFinite(+v) ? +v : 0));
let tpPrev = null; // live preview from the theme picker: { id, a, b, i, g }
function analogOf(base) { const [h, s0, l0] = hexHsl(base); return hslHex((h + 42) % 360, Math.max(55, s0), Math.min(64, Math.max(48, l0))); }
function themeOf(sp) {
  const pv = tpPrev && sp && tpPrev.id === sp.id ? tpPrev : null, t = pv || (sp && sp.theme) || {};
  const base = settings.appColor && HEX.test(settings.appColor) ? settings.appColor : sp && HEX.test(sp.color) ? sp.color : '#3b6df6';
  const custom = (!settings.appColor || pv) && HEX.test(t.a || '');
  return { a: custom ? t.a : base, b: custom && HEX.test(t.b || '') ? t.b : analogOf(custom ? t.a : base), i: typeof t.i === 'number' ? t.i : 0.6, g: typeof t.g === 'number' ? t.g : 0.5 };
}
function themeGrad(th, dark) {
  if (dark) {
    const deep = '#090912', k = (0.3 + 0.45 * th.i) * 0.92, A = mixHex(deep, th.a, k), B = mixHex(deep, th.b, k), M = mixHex(A, B, 0.5);
    return { solid: M, css: `radial-gradient(85% 55% at 0% 0%, ${mixHex(th.a, '#ffffff', 0.18)}66, transparent 70%), radial-gradient(70% 50% at 100% 100%, ${mixHex(th.b, '#ffffff', 0.1)}40, transparent 70%), linear-gradient(162deg, ${A} 0%, ${M} 52%, ${B} 100%)` };
  }
  const k = 0.28 + 0.5 * th.i, A = mixHex('#ffffff', th.a, k), B = mixHex('#ffffff', th.b, k), M = mixHex(A, B, 0.5);
  return { solid: M, css: `radial-gradient(80% 50% at 0% 0%, #ffffffaa, transparent 70%), linear-gradient(162deg, ${A} 0%, ${M} 52%, ${B} 100%)` };
}
function sbTint() {
  const th = themeOf(S.spaces.find(s => s.id === S.activeSpace)), dark = nativeTheme.shouldUseDarkColors, g = themeGrad(th, dark);
  return { solid: g.solid, color: th.a, dark, css: g.css, grain: th.g };
}
let sbPaintKey = '';
function sbPaint(on) {
  if (!win || win.isDestroyed()) return;
  const t = sbTint(), mat = winMat() !== 'none', key = on ? t.css + t.grain + mat : ''; if (key === sbPaintKey) return; sbPaintKey = key;
  const fade = on && sbPaintSpace !== S.activeSpace && !settings.reduceMotion; sbPaintSpace = S.activeSpace;
  win.webContents.executeJavaScript(`(()=>{document.documentElement.style.background=document.body.style.background='${on && mat ? 'transparent' : ''}';const b=document.getElementById('bg');if(b)b.style.opacity='${on && mat ? 0.72 : ''}';if(b){if(${fade}&&b.style.background){const o=document.createElement('div');o.style.cssText='position:fixed;inset:0;pointer-events:none';o.style.background=b.style.background;b.after(o);o.animate([{opacity:1},{opacity:0}],{duration:480,easing:'ease'}).onfinish=()=>o.remove();}b.style.background=${JSON.stringify(on ? t.css : '')};b.style.setProperty('--grain',${(t.grain * 0.16).toFixed(3)});b.classList.toggle('on',${!!on})}})()`).catch(() => { sbPaintKey = ''; });
}
const sbBounds = () => { const [W, H] = win.getContentSize(), w = sbW(); return { x: sbSide() === 'left' ? 0 : W - w, y: 0, width: w, height: H }; };
function sbNav(t, w) { return t ? { back: !!w && w.navigationHistory.canGoBack(), fwd: !!w && w.navigationHistory.canGoForward(), loading: !!w && w.isLoading(), url: t.url, title: String(t.title || ''), host: sbHost(t.url), secure: /^https:/i.test(t.url), zoom: w ? Math.round(w.getZoomFactor() * 100) : 100, newtab: t.url === NEWTAB, internal: isInternal(t.url) } : null; }
function fillSb() {
  if (!alive(sbV) || !sbS) return;
  if (sbMode() === 'docked' && !fsTab) { sbPaint(true); winBg(sbTint().solid); fillTb(); }
  const tint = sbTint(), sp = S.spaces.find(s => s.id === S.activeSpace) || S.spaces[0], live = x => { const w = views.get(x.id) && views.get(x.id).webContents; return w && !w.isDestroyed() ? w : null; };
  const item = x => { const w = live(x); return { id: x.id, title: String(x.title || x.url || 'Tab').slice(0, 120), icon: x.favicon || '', host: sbHost(x.url), active: x.id === S.activeTab, loading: !!w && w.isLoading(), audible: !!w && w.isCurrentlyAudible(), muted: !!w && w.isAudioMuted(), asleep: !w, folderId: x.folderId || '' }; };
  const mine = S.tabs.filter(t => t.kind !== 'fav' && t.spaceId === S.activeSpace), t = findTab(S.activeTab), w = t && live(t);
  sendOv(sbV, 'sb', {
    side: sbSide(), w: sbW(), mode: sbMode(), float: sbS === 2, calm: !!settings.reduceMotion, dark: tint.dark, tint: tint.color, bg: tint.solid, grad: tint.css,
    pod: { id: sp.id, name: sp.name, color: sp.color, icon: sp.icon || '' },
    pods: S.spaces.map(s => ({ id: s.id, name: s.name, color: s.color, icon: s.icon || '', active: s.id === S.activeSpace })),
    player: playerInfo(), nav: sbNav(t, w), tb: sbMode() === 'docked' && !fsTab,
    fav: S.tabs.filter(x => x.kind === 'fav' && x.spaceId === S.activeSpace).map(item), pinned: mine.filter(x => x.kind === 'pinned').map(item), tabs: mine.filter(x => x.kind === 'tab').map(item),
    folders: (S.folders || []).filter(f => f.spaceId === S.activeSpace).map(f => ({ id: f.id, kind: f.kind, name: f.name, open: f.open !== false })),
    closed: closedStack.map((c, i) => ({ i, title: c.title || c.url, icon: c.favicon || '', host: sbHost(c.url), spaceId: c.spaceId })).filter(c => c.spaceId === S.activeSpace).slice(-12).reverse(),
    archived: (S.archive || []).filter(a => a.spaceId === S.activeSpace).slice(0, 12).map(a => ({ id: a.id, title: a.title || a.url, icon: a.favicon || '', host: sbHost(a.url) })),
  });
}
function fillTb() {
  if (!alive(tbV)) return; const t = findTab(S.activeTab), w = t && views.get(t.id) && views.get(t.id).webContents, tint = sbTint();
  sendOv(tbV, 'tb', { nav: sbNav(t, w && !w.isDestroyed() ? w : null), dark: tint.dark, tint: tint.color, side: sbSide(), calm: !!settings.reduceMotion });
  if (alive(clusterV)) clusterV.webContents.executeJavaScript(`document.body.classList.toggle('dock',${sbGeom().docked})`).catch(() => {});
}
const fillSbSoon = () => { if (sbFillT) return; sbFillT = setTimeout(() => { sbFillT = null; fillSb(); }, 60); };
let tipV = null, tipT = null;
function tipHide() { clearTimeout(tipT); if (alive(tipV)) { sendOv(tipV, 'tip', null); tipT = setTimeout(() => { if (alive(tipV)) tipV.setVisible(false); }, 170); } }
function tipShow(d) {
  if (!sbS || !win || win.isDestroyed()) return;
  clearTimeout(tipT); if (!alive(tipV)) tipV = makeOverlay('tabtip.html');
  const [, H] = win.getContentSize(), w = 288, h = 84, sb = sbBounds(), gap = sbS === 2 ? 8 : 0, x = sbSide() === 'left' ? sb.x + sb.width + gap : sb.x - w - gap;
  win.contentView.addChildView(tipV); tipV.setBounds({ x, y: Math.max(6, Math.min(H - h - 6, Math.round(d.y))), width: w, height: h }); tipV.setVisible(true);
  sendOv(tipV, 'tip', { title: String(d.title || '').slice(0, 160), host: String(d.host || '').slice(0, 80), icon: typeof d.icon === 'string' ? d.icon.slice(0, 2000) : '', dark: sbTint().dark, right: sbSide() === 'right' });
}
function setSb(s) {
  if (s === sbS || !win || win.isDestroyed()) return;
  if (!s) tipHide();
  sbS = s; sbAway = 0; sbDwell = 0; clearTimeout(sbT);
  if (!s) { if (alive(sbV)) { sendOv(sbV, 'show', 0); sbT = setTimeout(() => { if (alive(sbV) && !sbS) sbV.setVisible(false); }, 300); } return; }
  if (!alive(sbV)) sbV = makeOverlay('sidebar.html');
  win.contentView.addChildView(sbV); sbV.setBounds(sbBounds()); sbV.setVisible(true); fillSb(); sendOv(sbV, 'show', s);
}
function syncSidebar() {
  if (!win || win.isDestroyed()) return;
  if (sbBg0 === null) sbBg0 = win.getBackgroundColor();
  const m = sbMode();
  syncMaterial();
  if (m === 'docked' && !fsTab) { winBg(sbTint().solid); sbPaint(true); setSb(1); }
  else { winBg(sbBg0); sbPaint(false); if (m === 'off' || fsTab || sbS === 1) setSb(0); }
  layout(); if (sbS && alive(sbV)) { sbV.setBounds(sbBounds()); fillSb(); }
}
function sbPointer(x, y) {
  if (sbMode() !== 'auto') return;
  const [W, H] = win.getContentSize(), busyUi = cmdOpen || !!fsTab || !!dragging, w = sbW(), left = sbSide() === 'left';
  if (fsTab || (busyUi && sbS === 2)) { if (sbS) setSb(0); return; }
  const inside = left ? x <= w + 14 : x >= W - w - 14, edge = left ? x >= -2 && x <= 3 : x >= W - 3 && x <= W + 2;
  if (sbS === 2) { if ((inside && y >= -4 && y <= H + 4) || sbMenuOpen || sbForm) sbAway = 0; else if (++sbAway >= 5) setSb(0); return; }
  if (!busyUi && edge && y > 14) { if (++sbDwell >= 2) setSb(2); } else sbDwell = 0;
}
setInterval(() => {
  if (!win || win.isDestroyed() || !win.isFocused()) { if (sbS === 2 && !sbMenuOpen) setSb(0); return; }
  const p = screen.getCursorScreenPoint(), b = win.getContentBounds(); sbPointer(p.x - b.x, p.y - b.y);
}, 100);
setInterval(() => { if (sbS) fillSb(); }, 1500); // spinners, sound and zoom change without a state push
function sbPop(list) {
  if (!Array.isArray(list) || !list.length) return;
  sbMenuOpen = true;
  Menu.buildFromTemplate(list.map(it => it.sep ? { type: 'separator' } : { label: it.label, type: it.checked !== undefined ? 'checkbox' : 'normal', checked: !!it.checked, enabled: it.enabled !== false, click: () => actions.menuRun(it.id) })).popup({ window: win, callback: () => { sbMenuOpen = false; } });
}
ipcMain.on('ov', (e, name, p) => {
  if (!alive(sbV) || e.sender !== sbV.webContents) return;
  const id = typeof p === 'string' ? p : '', wc = activeWC();
  if (name === 'tip' && p && typeof p === 'object') { tipShow(p); return; }
  else if (name === 'tipoff') { tipHide(); return; }
  else if (name === 'go' && findTab(id)) { tipHide(); activate(id); wc && activeWC()?.focus(); }
  else if (name === 'shut' && findTab(id)) closeTab(id);
  else if (name === 'mute') { const t = views.get(id) && views.get(id).webContents; if (t && !t.isDestroyed()) t.setAudioMuted(!t.isAudioMuted()); }
  else if (name === 'tabmenu' && findTab(id)) sbPop(actions.tabMenu(id));
  else if (name === 'ftoggle') actions.folderToggle(id);
  else if (name === 'frename' && p && typeof p.id === 'string') actions.folderRename(p.id, String(p.name || '').trim() || 'Folder');
  else if (name === 'fmenu') {
    sbMenuOpen = true;
    Menu.buildFromTemplate([{ label: 'Rename folder', click: () => sendOv(sbV, 'rename', id) }, { type: 'separator' }, { label: 'Delete folder (keep tabs)', click: () => actions.folderDelete(id) }]).popup({ window: win, callback: () => { sbMenuOpen = false; } });
  }
  else if (name === 'dragging') { sbMenuOpen = !!p; return; }
  else if (name === 'move' && p && findTab(String(p.id))) {
    const tid = String(p.id), inFolder = f => (S.folders || []).some(x => x.id === f);
    if (p.pod) actions.toPod(tid, String(p.pod));
    else if (inFolder(p.folder)) actions.folderAdd(tid, p.folder);
    else if (['fav', 'pinned', 'tab'].includes(p.kind) && (!p.to || findTab(String(p.to)))) { actions.reorder(tid, p.to ? String(p.to) : null, p.kind); if (inFolder(p.into)) actions.folderAdd(tid, p.into); }
  }
  else if (name === 'pod' && S.spaces.some(s => s.id === id)) { switchSpace(id); activeWC()?.focus(); }
  else if (name === 'podmenu' && S.spaces.some(s => s.id === id)) {
    sbMenuOpen = true;
    Menu.buildFromTemplate([{ label: 'Colors & theme…', click: () => openTheme(id) }, { label: 'Edit pod…', click: () => podForm(id) }, { type: 'separator' }, { label: 'Delete pod', enabled: S.spaces.length > 1, click: () => deleteSpace(id) }]).popup({ window: win, callback: () => { sbMenuOpen = false; } });
  }
  else if (name === 'newpod') { podForm(); return; }
  else if (name === 'podsave' && p) { const nm = String(p.name || '').trim().slice(0, 24), col = HEX.test(p.color) ? p.color : '', ic = String(p.icon || '').slice(0, 8); sbForm = false; const sp = S.spaces.find(s => s.id === p.id); if (sp) { actions.editspace(sp.id, nm, col, ic); if (col) { delete sp.theme; save(); } } else if (nm) actions.newspace(nm, col, ic, true); }
  else if (name === 'formclose') sbForm = false;
  else if (name === 'theme') openTheme(id);
  else if (name === 'media') mediaDo(id);
  else if (name === 'clear') clearToday();
  else if (name === 'new') { hideIsle(); openCmd('new'); return; }
  else if (name === 'url') { hideIsle(); openCmd('cmd'); return; }
  else if (name === 'back' && wc) wc.navigationHistory.goBack();
  else if (name === 'fwd' && wc) wc.navigationHistory.goForward();
  else if (name === 'reload' && wc) wc.reload();
  else if (name === 'stop' && wc) wc.stop();
  else if (name === 'home' && wc) wc.loadURL(NEWTAB);
  else if (name === 'copy') { const t = findTab(S.activeTab); if (t) { clipboard.writeText(t.url); toast('Link copied'); } }
  else if (name === 'zoom' && wc) wc.setZoomFactor(1);
  else if (name === 'collapse') { toggleSidebar(); return; }
  else if (name === 'reopen' && closedStack[Number(p)]) { const c = closedStack.splice(Number(p), 1)[0], t = newTab(c.url, { spaceId: c.spaceId }); t.title = c.title; t.favicon = c.favicon; push(); }
  else if (name === 'restore') actions.restore(id);
  else if (name === 'resize') { settings.sidebarWidth = Math.min(380, Math.max(220, Math.round(Number(p) || 270))); layout(); if (alive(sbV)) sbV.setBounds(sbBounds()); clearTimeout(sbSaveT); sbSaveT = setTimeout(saveSettings, 400); }
  else if (name === 'menu') {
    sbMenuOpen = true;
    Menu.buildFromTemplate([
      { label: 'New tab', click: () => { hideIsle(); openCmd('new'); } }, { label: 'New pod…', click: () => podForm() }, { type: 'separator' },
      { label: 'Bookmarks', click: () => runAction('bookmarks') }, { label: 'History', click: () => runAction('history') }, { label: 'Downloads', click: () => runAction('downloads') }, { label: 'Orcword (passwords)', click: () => runAction('orcword') }, { type: 'separator' },
      { label: 'Reopen closed tab', click: () => runAction('reopen') }, { label: 'Full screen', click: () => runAction('fullscreen') }, { label: 'Settings', click: () => runAction('settings') },
    ]).popup({ window: win, callback: () => { sbMenuOpen = false; } });
    return;
  }
  if (sbS) fillSbSoon();
});
const _doPushSb = doPush;
doPush = function () { _doPushSb.apply(this, arguments); if (sbS) fillSbSoon(); };
const _layoutSb = layout;
layout = function () { _layoutSb.apply(this, arguments); if (sbS && alive(sbV)) { sbV.setBounds(sbBounds()); } };
const _applySb = applySettings;
applySettings = function () { _applySb.apply(this, arguments); syncSidebar(); };
const _raiseSb = raiseChrome;
raiseChrome = function () { try { if (sbS && alive(sbV)) win.contentView.addChildView(sbV); } catch {} return _raiseSb.apply(this, arguments); };
toggleSidebar = function () { settings.sidebarMode = sbMode() === 'docked' ? 'auto' : 'docked'; saveSettings(); applySettings(); };
actions.sidebar = () => toggleSidebar();
const _cmdActionsSb = cmdActions;
cmdActions = () => [..._cmdActionsSb(),
  { name: 'sidebar:docked', label: 'Sidebar: always visible', hint: 'Ctrl+B' }, { name: 'sidebar:auto', label: 'Sidebar: auto-hide (peeks on hover)', hint: 'Ctrl+B' }, { name: 'sidebar:off', label: 'Sidebar: turn off', hint: '' },
  { name: 'sidebarside:left', label: 'Sidebar on the left', hint: '' }, { name: 'sidebarside:right', label: 'Sidebar on the right', hint: '' }];
const _runActionSb = runAction;
runAction = name => {
  name = String(name); const i = name.indexOf(':'), a = i < 0 ? name : name.slice(0, i), b = i < 0 ? '' : name.slice(i + 1);
  if (a === 'sidebar' && ['docked', 'auto', 'off'].includes(b)) { settings.sidebarMode = b; saveSettings(); return applySettings(); }
  if (a === 'sidebarside' && ['left', 'right'].includes(b)) { settings.sidebarSide = b; saveSettings(); return applySettings(); }
  return _runActionSb(name);
};
app.whenReady().then(() => setTimeout(() => { if (sbMode() !== 'off') syncSidebar(); }, 600));

// ---------- v3.15: the slim bar above the page (back / forward / reload and the site pill), attached to the docked sidebar ----------
function tbBounds() { const [W] = win.getContentSize(), w = sbW(); return sbSide() === 'left' ? { x: w, y: 0, width: Math.max(220, W - w - 132), height: TB_H } : { x: 0, y: 0, width: Math.max(220, W - w), height: TB_H }; }
function syncTb() {
  if (!win || win.isDestroyed()) return;
  const want = sbMode() === 'docked' && !fsTab;
  if (want) { if (!alive(tbV)) tbV = makeOverlay('topbar.html'); win.contentView.addChildView(tbV); tbV.setBounds(tbBounds()); tbV.setVisible(true); fillTb(); }
  else if (alive(tbV)) tbV.setVisible(false);
  syncChrome(); syncBars();
}
const _syncSidebarTb = syncSidebar;
syncSidebar = function () { _syncSidebarTb.apply(this, arguments); syncTb(); };
const _layoutTb = layout;
layout = function () { _layoutTb.apply(this, arguments); if (alive(tbV) && sbMode() === 'docked') tbV.setBounds(tbBounds()); };
const _raiseTb = raiseChrome;
raiseChrome = function () { const r = _raiseTb.apply(this, arguments); try { if (alive(tbV) && sbMode() === 'docked' && !fsTab) win.contentView.addChildView(tbV); } catch {} return r; };
const _doPushTb = doPush;
doPush = function () { _doPushTb.apply(this, arguments); if (alive(tbV) && sbMode() === 'docked') fillSbSoon(); };
ipcMain.on('ov', (e, name) => {
  if (!alive(tbV) || e.sender !== tbV.webContents) return;
  const wc = activeWC(), t = findTab(S.activeTab);
  if (name === 'back' && wc) wc.navigationHistory.goBack();
  else if (name === 'fwd' && wc) wc.navigationHistory.goForward();
  else if (name === 'reload' && wc) wc.reload();
  else if (name === 'stop' && wc) wc.stop();
  else if (name === 'url') { hideIsle(); openCmd('cmd'); return; }
  else if (name === 'max') { win.isMaximized() ? win.unmaximize() : win.maximize(); return; }
  else if (name === 'tune' && wc) {
    const z = d => () => { wc.setZoomFactor(Math.min(3, Math.max(0.25, d ? wc.getZoomFactor() + d : 1))); fillSbSoon(); };
    Menu.buildFromTemplate([{ label: 'Copy link', click: () => { if (t) { clipboard.writeText(t.url); toast('Link copied'); } } }, { type: 'separator' }, { label: 'Zoom in', click: z(0.1) }, { label: 'Zoom out', click: z(-0.1) }, { label: 'Reset zoom', click: z(0) }, { type: 'separator' }, { label: 'Reload', click: () => wc.reload() }]).popup({ window: win });
  }
  fillSbSoon();
});

// ---------- v3.16: pod theme picker (two colours, intensity, grain) ----------
let tpV = null, tpIcon0 = '', sbPaintSpace = '';
function themeRefresh() {
  if (!win || win.isDestroyed()) return;
  if (sbMode() === 'docked' && !fsTab) { sbPaint(true); winBg(sbTint().solid); }
  if (sbS) fillSb(); fillTb(); push();
}
function openTheme(id) {
  const sp = S.spaces.find(s => s.id === (id || S.activeSpace)); if (!sp || !win || win.isDestroyed()) return;
  if (sp.id !== S.activeSpace) switchSpace(sp.id);
  tpPrev = null; const th = themeOf(sp), base = HEX.test(sp.color) ? sp.color : '#3b6df6';
  tpPrev = { id: sp.id, ...th };
  if (!alive(tpV)) tpV = makeOverlay('themepicker.html');
  const [W, H] = win.getContentSize(), w = 348, h = Math.min(H - 20, 600);
  win.contentView.addChildView(tpV); tpV.setBounds({ x: Math.round((W - w) / 2), y: Math.round((H - h) / 2), width: w, height: h }); tpV.setVisible(true);
  tpIcon0 = sp.icon || '';
  sendOv(tpV, 'open', { icon: tpIcon0, mode: settings.theme, name: sp.name, a: th.a, b: th.b, i: th.i, g: th.g, dark: nativeTheme.shouldUseDarkColors, appColor: !!settings.appColor, defA: base, defB: analogOf(base), layout: sbMode() });
  tpV.webContents.focus();
}
function closeTheme(commit) {
  const pv = tpPrev; tpPrev = null;
  if (!commit && pv) { const s0 = S.spaces.find(s => s.id === pv.id); if (s0) s0.icon = tpIcon0; }
  if (commit && pv) { const sp = S.spaces.find(s => s.id === pv.id); if (sp) { sp.theme = { a: pv.a, b: pv.b, i: pv.i, g: pv.g }; sp.color = pv.a; } }
  if (alive(tpV)) tpV.setVisible(false);
  save(); themeRefresh(); const w = activeWC(); if (w) w.focus();
}
ipcMain.on('ov', (e, name, p) => {
  if (!alive(tpV) || e.sender !== tpV.webContents || !tpPrev) return;
  if (name === 'preview' && p) { if (HEX.test(p.a)) tpPrev.a = p.a; if (HEX.test(p.b)) tpPrev.b = p.b; tpPrev.i = clamp01(p.i); tpPrev.g = clamp01(p.g); const s1 = S.spaces.find(s => s.id === tpPrev.id); if (s1 && typeof p.icon === 'string') s1.icon = p.icon.slice(0, 8); themeRefresh(); }
  else if (name === 'mode' && ['system', 'light', 'dark'].includes(p)) { settings.theme = p; saveSettings(); applySettings(); setTimeout(() => { themeRefresh(); if (alive(tpV)) sendOv(tpV, 'dark', nativeTheme.shouldUseDarkColors); }, 120); }
  else if (name === 'done') closeTheme(true);
  else if (name === 'cancel') closeTheme(false);
  else if (name === 'reset') { const sp = S.spaces.find(s => s.id === tpPrev.id); if (sp) { delete sp.theme; save(); } closeTheme(false); }
  else if (name === 'clearapp') { settings.appColor = ''; saveSettings(); const sp = S.spaces.find(s => s.id === tpPrev.id), th = themeOf(sp); Object.assign(tpPrev, { a: th.a, b: th.b }); themeRefresh(); sendOv(tpV, 'open', { name: sp.name, a: tpPrev.a, b: tpPrev.b, i: tpPrev.i, g: tpPrev.g, dark: nativeTheme.shouldUseDarkColors, appColor: false, defA: sp.color, defB: analogOf(sp.color), layout: sbMode() }); }
});
const _cmdActionsTh = cmdActions;
cmdActions = () => [..._cmdActionsTh(), { name: 'podtheme', label: 'Pod theme: colors & gradient…', hint: '' }];
const _runActionTh = runAction;
runAction = name => String(name) === 'podtheme' ? openTheme(S.activeSpace) : _runActionTh(name);
const _raiseTp = raiseChrome;
raiseChrome = function () { const r = _raiseTp.apply(this, arguments); try { if (alive(tpV) && tpPrev) win.contentView.addChildView(tpV); } catch {} return r; };

// ---------- v3.17: sidebar pod form and the island's quick actions ----------
let sbForm = false;
function podForm(id) {
  if (!alive(sbV) || !sbS) return;
  const s = S.spaces.find(x => x.id === id); sbForm = true;
  sendOv(sbV, 'podform', s ? { id: s.id, name: s.name, color: s.color, icon: s.icon || '' } : { id: '', name: '', color: PRESETS[S.spaces.length % PRESETS.length], icon: '' });
  sbV.webContents.focus();
}
function quickInfo() {
  const t = findTab(S.activeTab), v = t && views.get(t.id), w = v && !v.webContents.isDestroyed() ? v.webContents : null, sp = S.spaces.find(s => s.id === S.activeSpace) || S.spaces[0];
  return { back: !!w && w.navigationHistory.canGoBack(), fwd: !!w && w.navigationHistory.canGoForward(), loading: !!w && w.isLoading(), star: !!t && (S.bookmarks || []).some(b => b.url === t.url && (b.space || S.spaces[0].id) === t.spaceId), pod: { name: sp.name, color: themeOf(sp).a } };
}
function quickDo(op) {
  const w = activeWC(), t = findTab(S.activeTab);
  if (op === 'back' && w) w.navigationHistory.goBack();
  else if (op === 'fwd' && w) w.navigationHistory.goForward();
  else if (op === 'reload' && w) w.isLoading() ? w.stop() : w.reload();
  else if (op === 'find') { hideIsle(); return openCmd('cmd'); }
  else if (op === 'star') toggleBookmark();
  else if (op === 'copy' && t) { clipboard.writeText(t.url); toast('Link copied'); }
  else if (op === 'shot') shot(false);
  else if (op === 'downloads') { hideIsle(); return openDownloads(); }
  else if (op === 'pod') return Menu.buildFromTemplate(S.spaces.map(s => ({ label: s.name, type: 'radio', checked: s.id === S.activeSpace, click: () => switchSpace(s.id) }))).popup({ window: win });
  if (w) w.focus();
  setTimeout(() => { if (isleS && alive(isleV)) fillIsle(); }, 300);
}

// ---------- v3.18: sidebar mini player and "Clear" ----------
function playerInfo() {
  const mi = mediaInfo(), t = mi && findTab(mediaTab); if (!t) return null;
  return { id: t.id, title: String(t.title || t.url).slice(0, 100), icon: t.favicon || '', host: sbHost(t.url), playing: mi.playing, next: mi.next, prev: mi.prev };
}
// close this pod's unpinned tabs; the current tab, foldered tabs and anything playing sound stay
function clearToday() {
  const gone = S.tabs.filter(t => { const v = views.get(t.id); return t.kind === 'tab' && t.spaceId === S.activeSpace && t.id !== S.activeTab && !t.folderId && !(v && !v.webContents.isDestroyed() && v.webContents.isCurrentlyAudible()); });
  gone.forEach(t => closeTab(t.id));
  if (gone.length) toast('Cleared ' + gone.length + (gone.length === 1 ? ' tab' : ' tabs') + '. They’re in the archive button.');
}
