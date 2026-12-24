const { contextBridge, ipcRenderer, webFrame } = require('electron');
const here = location.protocol === 'file:' ? location.pathname : '';
const inv = (ch, ...a) => ipcRenderer.invoke(ch, ...a);
if (/\/ui\/settings\.html$/.test(here)) contextBridge.exposeInMainWorld('orcaSettings', {
  get: () => inv('settings:get'), set: (k, v) => inv('settings:set', k, v), clear: w => inv('settings:clear', w),
  pickIcon: () => inv('settings:pickIcon'), pickNewtab: () => inv('settings:pickNewtab'), pickVideo: () => inv('settings:pickVideo'),
  perms: () => inv('perms:list'), permRemove: k => inv('perms:remove', k), permsClear: () => inv('perms:clear'),
  adStats: () => inv('adblock:stats'),
  updateState: () => inv('update:state'), checkUpdate: () => inv('update:check'), installUpdate: () => inv('update:install'),
  defaultBrowser: () => inv('settings:defaultBrowser'),
  onChange: cb => ipcRenderer.on('settings:changed', (_, s) => cb(s)),
  onUpdate: cb => ipcRenderer.on('update:status', (_, s) => cb(s)),
});
if (/\/ui\/settings\.html$/.test(here)) contextBridge.exposeInMainWorld('orcaExtras', { list: k => inv('x:list', k), open: (k, i) => inv('x:open', k, i), clear: () => inv('x:clear') });
if (/\/newtab\.html$/.test(here)) contextBridge.exposeInMainWorld('orcaNewtab', { get: () => inv('newtab:get'), extra: () => inv('newtab:extra'), forget: h => inv('newtab:forget', h), hide: () => inv('newtab:hide') });
if (/\/ui\/history\.html$/.test(here)) contextBridge.exposeInMainWorld('orcaHistory', {
  get: () => inv('history:get'), remove: u => inv('history:remove', u), clear: () => inv('history:clear'), open: (u, n) => inv('history:open', u, n),
});
if (/\/ui\/bookmarks\.html$/.test(here)) contextBridge.exposeInMainWorld('orcaBookmarks', {
  get: () => inv('bm:get'), remove: u => inv('bm:remove', u), clear: () => inv('bm:clear'), open: (u, n) => inv('bm:open', u, n),
});
if (/\/ui\/downloads\.html$/.test(here)) contextBridge.exposeInMainWorld('orcaDownloads', {
  get: () => inv('dl:get'), open: id => inv('dl:open', id), show: id => inv('dl:show', id), cancel: id => inv('dl:cancel', id),
  remove: id => inv('dl:remove', id), clear: () => inv('dl:clear'), onUpdate: cb => ipcRenderer.on('dl:update', (_, l) => cb(l)),
});
// Alt+click a link = Glance
window.addEventListener('click', e => {
  if (!e.altKey || !e.isTrusted) return;
  const a = e.target && e.target.closest && e.target.closest('a[href]');
  if (!a || !/^https?:/i.test(a.href)) return;
  e.preventDefault(); e.stopPropagation();
  ipcRenderer.send('orca:glance', a.href);
}, true);

if (/^https:\/\/accounts\.(google|youtube)\.com$/.test(location.origin)) {
  // present one consistent real-Chrome identity: client hints, userAgentData and window.chrome all agree with the UA header
  const FULL = process.versions.chrome, MAJOR = FULL.split('.')[0];
  try { webFrame.executeJavaScript(`(()=>{
    const d=(o,k,v)=>{try{Object.defineProperty(o,k,{get:()=>v,configurable:true})}catch(e){}};
    const M=${JSON.stringify(MAJOR)},F=${JSON.stringify(FULL)};
    const brands=[{brand:'Chromium',version:M},{brand:'Google Chrome',version:M},{brand:'Not?A_Brand',version:'99'}];
    const full=[{brand:'Chromium',version:F},{brand:'Google Chrome',version:F},{brand:'Not?A_Brand',version:'99.0.0.0'}];
    const low={brands,mobile:false,platform:'Windows'};
    const uad={...low,getHighEntropyValues:async()=>({...low,platformVersion:'10.0.0',architecture:'x86',bitness:'64',model:'',uaFullVersion:F,fullVersionList:full,wow64:false}),toJSON:()=>low};
    d(Navigator.prototype,'userAgentData',uad);
    d(Navigator.prototype,'webdriver',false);
    const c=window.chrome||(window.chrome={});
    if(!c.app)c.app={isInstalled:false,InstallState:{DISABLED:'disabled',INSTALLED:'installed',NOT_INSTALLED:'not_installed'},RunningState:{CANNOT_RUN:'cannot_run',READY_TO_RUN:'ready_to_run',RUNNING:'running'}};
    if(!c.csi)c.csi=()=>({onloadT:Date.now(),startE:Date.now(),pageT:performance.now(),tran:15});
    if(!c.loadTimes)c.loadTimes=()=>({requestTime:performance.timeOrigin/1000,startLoadTime:performance.timeOrigin/1000,commitLoadTime:performance.timeOrigin/1000,finishDocumentLoadTime:0,finishLoadTime:0,firstPaintTime:0,firstPaintAfterLoadTime:0,navigationType:'Other',wasFetchedViaSpdy:true,wasNpnNegotiated:true,npnNegotiatedProtocol:'h2',wasAlternateProtocolAvailable:false,connectionInfo:'h2'});
  })()`); } catch {}
}

if (/\/ui\/orcword\.html$/.test(here)) contextBridge.exposeInMainWorld('orcaPass', {
  list: () => inv('pw:list'), reveal: id => inv('pw:reveal', id), copy: id => inv('pw:copy', id), remove: id => inv('pw:remove', id), add: o => inv('pw:add', o),
  status: () => inv('pw:status'), unlock: pw => inv('pw:unlock', pw), lock: () => inv('pw:lock'), setMaster: pw => inv('pw:setMaster', pw), removeMaster: () => inv('pw:removeMaster'), importCsv: () => inv('pw:importCsv'),
});
// ---- Orcword: offer to save logins, autofill on focus ----
if (/^https?:$/.test(location.protocol)) {
  const TXT = ['text', 'email', 'tel', 'search', ''];
  const USERISH = /user|email|login|mail|phone|ident|acct|account/i;
  const SKIP = /show|hide|reveal|toggle|visib|forgot|reset|eye/i;
  const isPw = el => el && el.tagName === 'INPUT' && el.type === 'password';
  const vis = el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const scope = el => el.form || el.closest('form') || document;
  const looksUser = t => TXT.includes(t.type) && (t.type === 'email' || USERISH.test((t.name || '') + ' ' + (t.id || '') + ' ' + (t.autocomplete || '')));
  const userOf = (pw, needVal) => {
    let best = null;
    for (const i of scope(pw).querySelectorAll('input')) {
      if (!TXT.includes(i.type) || !vis(i) || (needVal && !i.value)) continue;
      if (i.compareDocumentPosition(pw) & Node.DOCUMENT_POSITION_FOLLOWING) best = i;
    }
    return best;
  };
  const SK = 'orcword:u';
  const stash = v => { try { if (v) sessionStorage.setItem(SK, JSON.stringify({ v, t: Date.now() })); } catch {} };
  const recall = () => { try { const o = JSON.parse(sessionStorage.getItem(SK) || 'null'); return o && Date.now() - o.t < 600000 ? o.v : ''; } catch { return ''; } };
  let sent = '';
  const send = () => {
    const pw = [...document.querySelectorAll('input[type=password]')].find(p => p.value && vis(p));
    if (!pw) return;
    const u = userOf(pw, true), user = (u && u.value) || recall();
    if (!user) return;
    const key = user + '\u0000' + pw.value; if (key === sent) return; sent = key;
    ipcRenderer.send('orcword:captured', { user, pass: pw.value, origin: location.origin });
  };
  const stashStep = () => {
    if (document.querySelector('input[type=password]')) return;
    const u = [...document.querySelectorAll('input')].find(i => i.value && vis(i) && looksUser(i));
    if (u) stash(u.value);
  };
  const go = () => { try { stashStep(); send(); } catch {} };
  document.addEventListener('submit', go, true);
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target && e.target.tagName === 'INPUT') go(); }, true);
  document.addEventListener('click', e => {
    if (!e.isTrusted) return;
    const b = e.target.closest && e.target.closest('button,input[type=submit],input[type=button],[role=button],a');
    if (!b) return;
    if (SKIP.test((b.getAttribute('aria-label') || '') + ' ' + (b.title || '') + ' ' + (b.id || '') + ' ' + (b.className && b.className.baseVal === undefined ? b.className : '') + ' ' + (b.textContent || '').slice(0, 30))) return;
    go();
  }, true);
  addEventListener('pagehide', go, true);

  let bubble = null;
  const hide = () => { if (bubble) { bubble.remove(); bubble = null; } };
  const setVal = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); };
  document.addEventListener('focusin', async e => {
    const t = e.target; if (!e.isTrusted || !(t && t.tagName === 'INPUT')) return hide();
    const pw = isPw(t) ? t : (TXT.includes(t.type) ? ([...scope(t).querySelectorAll('input[type=password]')].find(vis) || null) : null);
    const userStep = !pw && looksUser(t);
    if (!pw && !userStep) return hide();
    const creds = await ipcRenderer.invoke('orcword:lookup'); hide(); if (!creds || !creds.length) return;
    const r = t.getBoundingClientRect(); bubble = document.createElement('div');
    bubble.style.cssText = `position:fixed;z-index:2147483647;left:${r.left}px;top:${r.bottom + 4}px;min-width:${Math.max(r.width, 220)}px;padding:6px;border-radius:14px;background:rgba(30,30,38,.97);color:#f5f5f7;font:13px system-ui,sans-serif;box-shadow:0 12px 36px rgba(0,0,0,.45),inset 0 0 0 1px rgba(255,255,255,.14)`;
    creds.forEach(c => {
      const row = document.createElement('div'); row.textContent = '🔑  ' + c.user; row.style.cssText = 'padding:9px 12px;border-radius:9px;cursor:pointer';
      row.onmouseenter = () => { row.style.background = 'rgba(255,255,255,.12)'; }; row.onmouseleave = () => { row.style.background = ''; };
      row.onmousedown = async ev => {
        ev.preventDefault(); const g = await ipcRenderer.invoke('orcword:get', c.id); if (!g) return;
        if (pw) { const u = pw === t ? userOf(pw, false) : t; if (u) setVal(u, g.user); setVal(pw, g.pass); } else setVal(t, g.user);
        hide();
      };
      bubble.appendChild(row);
    });
    document.documentElement.appendChild(bubble);
  }, true);
  document.addEventListener('focusout', () => setTimeout(hide, 150), true);
}

// ---- Extras: receipts, unlose, fine print ----
if (/^https?:$/.test(location.protocol)) addEventListener('DOMContentLoaded', async () => {
  const on = await ipcRenderer.invoke('x:flags');
  const SECRET = /pass|card|cc-|cvv|cvc|\bpin\b|otp|one-time|ssn|iban|account|token|secret/i;
  const safe = el => !['password', 'hidden', 'file', 'submit', 'button'].includes(el.type) && !SECRET.test([el.name, el.id, el.autocomplete, el.getAttribute('aria-label'), el.placeholder].join(' ')) && !/(\d[ -]?){12,}/.test(el.value || '');
  const idOf = el => el.name || el.id || el.getAttribute('aria-label') || '';
  const box = (text, label, fn) => {
    const d = document.createElement('div'), s = d.attachShadow({ mode: 'closed' });
    d.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:2147483647';
    const w = document.createElement('div'); w.style.cssText = 'max-width:320px;padding:12px 14px;border-radius:14px;background:#1e1e26;color:#f5f5f7;font:13px/1.45 system-ui;box-shadow:0 12px 36px #0007'; w.textContent = text;
    const row = document.createElement('div'); row.style.cssText = 'display:flex;gap:8px;margin-top:10px';
    for (const [l, f] of [[label, fn], ['Dismiss']]) { if (!l) continue; const b = document.createElement('button'); b.textContent = l; b.style.cssText = 'border:0;border-radius:99px;padding:6px 12px;cursor:pointer'; b.onclick = () => { if (f) f(); d.remove(); }; row.append(b); }
    w.append(row); s.append(w); document.documentElement.append(d);
  };
  if (on.receipts) document.addEventListener('submit', e => {
    const f = e.target; if (f.method === 'get' || f.getAttribute('role') === 'search') return;
    const out = [...f.elements].filter(el => idOf(el) && el.value && safe(el) && (!/checkbox|radio/.test(el.type) || el.checked)).map(el => [idOf(el), String(el.value).slice(0, 2000)]);
    if (out.length) ipcRenderer.send('x:receipt', out);
  }, true);
  if (on.unlose) {
    const long = el => el && idOf(el) && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && el.type === 'text')) && safe(el);
    let t; document.addEventListener('input', e => { const el = e.target; if (!long(el)) return; clearTimeout(t); t = setTimeout(() => { if (safe(el)) ipcRenderer.send('x:draft', idOf(el), el.value.length > 30 ? el.value : ''); }, 700); }, true);
    document.addEventListener('focusin', async e => {
      const el = e.target; if (!long(el) || el.value || el.dataset.orcaAsked) return; el.dataset.orcaAsked = 1;
      const v = await ipcRenderer.invoke('x:getDraft', idOf(el));
      if (v) box('Orca kept something you typed here: “' + v.slice(0, 80) + '…”', 'Restore', () => { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); });
    }, true);
  }
  if (on.fine && /checkout|subscri|sign.?up|register|pricing|billing|trial|payment/i.test(location.href + document.title)) setTimeout(() => {
    const text = document.body.innerText, hits = [];
    if (/auto(matically)?[ -]?renew|renews automatically|recurring (billing|payment|charge)/i.test(text)) hits.push('mentions auto-renewal');
    if (/free trial/i.test(text)) hits.push('has a free trial (check when it starts charging)');
    if (/non[ -]?refundable|no refunds/i.test(text)) hits.push('mentions no refunds');
    if (document.querySelector('input[type=checkbox][checked]')) hits.push('has a pre-ticked box');
    if (hits.length) box('Check the fine print: this page ' + hits.join(', ') + '.');
  }, 1500);
});
