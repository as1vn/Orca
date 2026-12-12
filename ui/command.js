const $ = id => document.getElementById(id);
const SVG = {
  search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6"/><path d="M20 20l-4-4"/></svg>',
  go: '<svg viewBox="0 0 24 24"><path d="M7 17L17 7M9 7h8v8"/></svg>',
  clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/></svg>',
  bolt: '<svg viewBox="0 0 24 24"><path d="M13 3L5 14h6l-1 7 8-11h-6z"/></svg>',
  star: '<svg viewBox="0 0 24 24"><path d="M12 4l2.4 5 5.4.7-4 3.8 1 5.4L12 16.2 7.2 19l1-5.4-4-3.8 5.4-.7z"/></svg>',
};
let data = null, items = [], sel = 0, echo = [], echoFor = '', echoT = null;
const looksUrl = s => /^[a-z][a-z0-9+.-]*:\/\//i.test(s) || /^localhost(:\d+)?(\/|$)/.test(s) || /^[^\s]+\.[a-z]{2,}(:\d+)?(\/\S*)?$/i.test(s);
const calc = q => {
  if (!/^[\d\s+\-*/().%^,]+$/.test(q) || !/[+\-*/^]/.test(q.replace(/^\s*-/, ''))) return null;
  const t = q.replace(/[\s,]/g, ''); let p = 0;
  const num = () => { const m = /^\d*\.?\d+/.exec(t.slice(p)); if (!m) throw 0; p += m[0].length; return +m[0]; };
  const atom = () => { let v; if (t[p] === '(') { p++; v = expr(); if (t[p++] !== ')') throw 0; } else if (t[p] === '-') { p++; return -pow(); } else v = num(); while (t[p] === '%') { p++; v /= 100; } return v; };
  const pow = () => { const b = atom(); if (t[p] === '^') { p++; return b ** pow(); } return b; };
  const term = () => { let v = pow(); while (t[p] === '*' || t[p] === '/') { const o = t[p++], r = pow(); v = o === '*' ? v * r : v / r; } return v; };
  const expr = () => { let v = term(); while (t[p] === '+' || t[p] === '-') { const o = t[p++], r = term(); v = o === '+' ? v + r : v - r; } return v; };
  try { const v = expr(); return p === t.length && Number.isFinite(v) ? String(Math.round(v * 1e10) / 1e10) : null; } catch { return null; }
};
let rowEls = [];
const hl = (el, text) => {
  const q = $('q').value.trim().toLowerCase(), i = q ? text.toLowerCase().indexOf(q) : -1;
  if (i < 0) { el.textContent = text; return; }
  const m = document.createElement('mark'); m.textContent = text.slice(i, i + q.length); el.append(text.slice(0, i), m, text.slice(i + q.length));
};
function build(raw) {
  const q = raw.trim(), s = q.toLowerCase(), out = [], add = (sec, o) => out.push({ ...o, sec });
  const hit = x => !s || ((x.title || x.name || x.label || '') + ' ' + (x.url || '')).toLowerCase().includes(s);
  const r = calc(q); if (r !== null) add('Answer', { t: 'action', name: 'copy:' + r, label: r, sub: q + ' · Enter copies the answer', ic: 'bolt' });
  if (q) add('Top hit', looksUrl(q) ? { t: 'url', text: q, label: q, sub: 'Open address', ic: 'go' } : { t: 'url', text: q, label: q, sub: 'Search ' + data.engine, ic: 'search' });
  let m = q.match(/^(?:new )?pod\s+(.{1,24})$/i); if (m) add('Pods', { t: 'action', name: 'newpod:' + m[1], label: 'Create pod “' + m[1] + '”', sub: 'New pod', ic: 'bolt' });
  m = q.match(/^rename(?: this)?(?: pod)?(?: to)?\s+(.{1,24})$/i); if (m) add('Pods', { t: 'action', name: 'renamepod:' + m[1], label: 'Rename this pod to “' + m[1] + '”', sub: 'Pod', ic: 'bolt' });
  (data.pods || []).filter(hit).slice(0, 6).forEach(p => add('Pods', { t: 'action', name: 'space:' + p.id, label: p.name, sub: p.n + (p.n === 1 ? ' tab' : ' tabs'), tag: p.id === data.activeSpace ? 'Current' : 'Switch', ic: 'go' }));
  data.tabs.filter(hit).slice(0, 8).forEach(t => add('Tabs', { t: 'tab', id: t.id, label: t.title || t.url, sub: t.url, tag: t.space, fav: t.favicon, ic: 'go' }));
  (data.bookmarks || []).filter(b => s && hit(b)).slice(0, 4).forEach(b => add('Bookmarks', { t: 'url', text: b.url, label: b.title || b.url, sub: b.url, ic: 'star' }));
  if (echoFor === q) echo.forEach(e => add('Inside your tabs', { t: 'echo', id: e.id, q, label: e.title || e.url, sub: e.snippet, tag: e.n + (e.n === 1 ? ' match' : ' matches'), fav: e.favicon, ic: 'search' }));
  if (s) data.history.filter(h => hit(h) && !data.tabs.some(t => t.url === h.url)).slice(0, 4).forEach(h => add('History', { t: 'url', text: h.url, label: h.title || h.url, sub: h.url, ic: 'clock' }));
  data.actions.filter(a => !s || a.label.toLowerCase().includes(s)).slice(0, s ? 5 : 16).forEach(a => add('Actions', { t: 'action', name: a.name, label: a.label, sub: 'Action', tag: a.hint, ic: 'bolt' }));
  return out;
}
function render() {
  items = build($('q').value); rowEls = [];
  sel = Math.min(sel, Math.max(0, items.length - 1));
  let last = '';
  $('list').replaceChildren(...items.flatMap((it, i) => {
    const rows = [];
    if (it.sec !== last) { last = it.sec; const h = document.createElement('div'); h.className = 'sec'; h.textContent = it.sec; rows.push(h); }
    const d = document.createElement('div'); d.className = 'it' + (i === sel ? ' sel' : '') + (it.sec === 'Top hit' ? ' big' : ''); d.style.setProperty('--i', Math.min(i, 9));
    const ic = document.createElement('span'); ic.className = 'ic';
    if (it.fav) { const im = document.createElement('img'); im.src = it.fav; im.onerror = () => { ic.innerHTML = SVG.go; }; ic.append(im); } else ic.innerHTML = SVG[it.ic];
    const tx = document.createElement('div'); tx.className = 'tx';
    const b = document.createElement('b'); hl(b, it.label);
    const sm = document.createElement('small'); sm.textContent = it.sub;
    tx.append(b, sm); d.append(ic, tx);
    if (it.tag) { const tg = document.createElement('span'); tg.className = 'tag'; tg.textContent = it.tag; d.append(tg); }
    if (i < 9) { const k = document.createElement('span'); k.className = 'key'; k.textContent = 'Alt+' + (i + 1); d.append(k); }
    d.onmousemove = () => { if (sel !== i) { sel = i; mark(); } };
    d.onclick = () => choose(i);
    rowEls[i] = d; rows.push(d); return rows;
  }));
}
function mark() { rowEls.forEach((c, i) => c.classList.toggle('sel', i === sel)); const c = rowEls[sel]; if (c) c.scrollIntoView({ block: 'nearest' }); }
function choose(i) {
  const it = items[i]; if (!it) return;
  if (it.t === 'url') orca.send('submit', { type: 'url', text: it.text, mode: data.mode });
  else if (it.t === 'echo') orca.send('submit', { type: 'echo', id: it.id, q: it.q });
  else if (it.t === 'tab') orca.send('submit', { type: 'tab', id: it.id });
  else orca.send('submit', { type: 'action', name: it.name });
}
$('q').oninput = () => {
  sel = 0; render(); clearTimeout(echoT);
  const v = $('q').value.trim();
  if (v.length >= 3 && !looksUrl(v)) echoT = setTimeout(() => orca.send('echo', v), 280); else { echo = []; echoFor = ''; }
};
$('q').onkeydown = e => {
  const n = Math.max(1, items.length);
  if (e.key === 'ArrowDown') { e.preventDefault(); sel = (sel + 1) % n; mark(); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); sel = (sel - 1 + n) % n; mark(); }
  else if (e.altKey && /^[1-9]$/.test(e.key)) { e.preventDefault(); if (items[+e.key - 1]) choose(+e.key - 1); }
  else if (e.key === 'Enter') choose(sel);
  else if (e.ctrlKey && e.key.toLowerCase() === 'w' && items[sel] && items[sel].t === 'tab') { e.preventDefault(); orca.send('submit', { type: 'action', name: 'closetabid:' + items[sel].id }); }
};
$('back').onmousedown = () => orca.send('close');
orca.on('open', d => {
  data = d; echo = []; echoFor = ''; document.body.classList.toggle('light', !d.dark); document.body.classList.toggle('fx-off', d.fx === 'off'); document.body.classList.toggle('fx-full', d.fx === 'full'); $('snap').classList.remove('on'); $('list').classList.add('anim'); setTimeout(() => $('list').classList.remove('anim'), 700);
  $('q').value = d.text || ''; sel = 0; render(); $('q').focus(); $('q').select();
});

orca.on('snap', s => {
  const e = document.getElementById('snap');
  Object.assign(e.style, { left: s.x + 'px', top: s.y + 'px', width: s.w + 'px', height: s.h + 'px', backgroundImage: `url(${s.img})` });
  e.classList.add('on');
});

orca.on('echo', r => { echo = r.results || []; echoFor = r.q; render(); });
orca.on('esc', () => { if ($('q').value) { $('q').value = ''; sel = 0; render(); } else orca.send('close'); });
