// Orca Extras: all optional, all off by default, everything stays on this PC
const fs = require('fs'), path = require('path'), { pathToFileURL } = require('url');
module.exports = ({ app, ipcMain, session, safeStorage, shell, dir, settings, tabOf, isSecret, fromSettings, toast, openTab, activeWC }) => {
  const file = path.join(dir, 'extras.json'), saved = path.join(dir, 'frozen');
  let db = { receipts: [], drafts: {}, trails: [], frozen: [], downloads: [], data: {} }, timer = 0;
  try { db = { ...db, ...JSON.parse(fs.readFileSync(file, 'utf8')) }; } catch {}
  const flush = () => { clearTimeout(timer); timer = 0; try { fs.writeFileSync(file, JSON.stringify(db)); } catch {} };
  const save = () => { timer = timer || setTimeout(flush, 1500); };
  app.on('before-quit', flush);
  const on = k => !!settings()[k];
  const enc = o => safeStorage.encryptString(JSON.stringify(o)).toString('base64');
  const dec = s => { try { return JSON.parse(safeStorage.decryptString(Buffer.from(s, 'base64'))); } catch { return null; } };
  const add = (k, v) => { db[k].unshift(v); db[k].length = Math.min(db[k].length, 300); save(); };
  const day = () => new Date().toLocaleDateString('en-CA');
  const page = e => { const t = tabOf(e); if (!t || isSecret(t)) return null; try { const u = new URL(e.senderFrame.url); return /^https?:$/.test(u.protocol) ? { key: u.origin + u.pathname, url: u.href, title: t.title } : null; } catch { return null; } };

  ipcMain.handle('x:flags', e => (page(e) ? { receipts: on('xReceipts'), unlose: on('xUnlose'), fine: on('xFinePrint') } : {}));
  ipcMain.on('x:receipt', (e, fields) => { const p = page(e); if (p && on('xReceipts') && safeStorage.isEncryptionAvailable()) add('receipts', { t: Date.now(), url: p.key, title: p.title, body: enc(fields) }); });
  ipcMain.on('x:draft', (e, id, text) => {
    const p = page(e); if (!p || !on('xUnlose') || !safeStorage.isEncryptionAvailable()) return;
    const k = p.key + '#' + String(id).slice(0, 80);
    if (text) db.drafts[k] = { t: Date.now(), body: enc(String(text).slice(0, 20000)) }; else delete db.drafts[k];
    Object.keys(db.drafts).slice(0, -100).forEach(x => delete db.drafts[x]); save();
  });
  ipcMain.handle('x:getDraft', (e, id) => { const p = page(e), d = p && on('xUnlose') && db.drafts[p.key + '#' + id]; return d ? dec(d.body) : null; });

  const seen = new WeakSet();
  const watch = ses => {
    if (seen.has(ses)) return; seen.add(ses);
    ses.webRequest.onCompleted(d => {
      if (!on('xData') || d.fromCache) return;
      const h = Object.entries(d.responseHeaders || {}).find(([k]) => k.toLowerCase() === 'content-length');
      const n = h ? +h[1][0] || 0 : 0; if (!n) return;
      const k = day(), before = db.data[k] || 0, cap = (+settings().xDataCap || 0) * 1048576;
      db.data[k] = before + n; save();
      if (cap && before < cap && before + n >= cap) toast('You passed your daily data cap');
    });
    ses.on('will-download', (e, item) => {
      if (!on('xDownloads')) return;
      const url = item.getURL().slice(0, 500), old = db.downloads.find(x => x.url === url);
      if (old) toast('You downloaded this before: ' + old.name);
      const rec = { t: Date.now(), url, name: item.getFilename(), from: activeWC()?.getURL() || '' };
      item.once('done', (_, state) => { if (state === 'completed') add('downloads', { ...rec, path: item.getSavePath() }); });
    });
  };
  app.on('session-created', watch); app.whenReady().then(() => watch(session.defaultSession));

  const trail = (wc, tab) => {
    let from = '';
    wc.on('did-navigate', (_, url) => {
      if (!/^https?:/.test(url)) return;
      if (on('xTrails') && !isSecret(tab) && url !== from) { const rec = { t: Date.now(), url, from, title: url }; add('trails', rec); wc.once('did-stop-loading', () => { rec.title = wc.getTitle(); save(); }); }
      from = url;
    });
  };
  const freeze = async () => {
    const wc = activeWC();
    if (!on('xFreeze')) return toast('Turn on Freeze page in Settings → Extras');
    if (!wc || !/^https?:/.test(wc.getURL())) return toast('Open a web page first');
    fs.mkdirSync(saved, { recursive: true });
    const out = path.join(saved, Date.now() + '.mhtml');
    try { await wc.savePage(out, 'MHTML'); add('frozen', { t: Date.now(), url: wc.getURL(), title: wc.getTitle(), path: out }); toast('Page frozen'); } catch { toast('Couldn’t freeze this page'); }
  };

  ipcMain.handle('x:list', (e, k) => {
    if (!fromSettings(e) || !Array.isArray(db[k])) return { items: [], mb: 0 };
    return { mb: (db.data[day()] || 0) / 1048576, items: db[k].slice(0, 100).map((x, i) => ({ i, t: x.t, title: x.title || x.name, url: x.url, from: x.from, fields: x.body ? dec(x.body) : null })) };
  });
  ipcMain.handle('x:open', (e, k, i) => {
    const x = fromSettings(e) && Array.isArray(db[k]) && db[k][i]; if (!x) return;
    if (k === 'frozen') openTab(pathToFileURL(x.path).href); else if (k === 'downloads') shell.showItemInFolder(x.path); else openTab(x.url);
  });
  ipcMain.handle('x:clear', e => { if (!fromSettings(e)) return; fs.rmSync(saved, { recursive: true, force: true }); db = { receipts: [], drafts: {}, trails: [], frozen: [], downloads: [], data: {} }; flush(); });
  return { trail, freeze };
};
