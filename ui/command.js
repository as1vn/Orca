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
function build(raw) {
  const q = raw.trim(), s = q.toLowerCase(), out = [];
  if (q) out.push(looksUrl(q) ? { t: 'url', text: q, label: q, sub: 'Open address', ic: 'go' } : { t: 'url', text: q, label: q, sub: 'Search ' + data.engine, ic: 'search' });
  const hit = x => !s || ((x.title || '') + ' ' + x.url).toLowerCase().includes(s);
  data.tabs.filter(hit).slice(0, 6).forEach(t => out.push({ t: 'tab', id: t.id, label: t.title || t.url, sub: t.url, tag: t.space, fav: t.favicon, ic: 'go' }));
  (data.bookmarks || []).filter(b => s && hit(b)).slice(0, 4).forEach(b => out.push({ t: 'url', text: b.url, label: b.title || b.url, sub: b.url, ic: 'star' }));
  if (echoFor === q) echo.forEach(r => out.push({ t: 'echo', id: r.id, q, label: r.title || r.url, sub: r.snippet, tag: r.n + (r.n === 1 ? ' match' : ' matches'), fav: r.favicon, ic: 'search' }));
  if (s) data.history.filter(h => hit(h) && !data.tabs.some(t => t.url === h.url)).slice(0, 4).forEach(h => out.push({ t: 'url', text: h.url, label: h.title || h.url, sub: h.url, ic: 'clock' }));
  data.actions.filter(a => !s || a.label.toLowerCase().includes(s)).slice(0, s ? 4 : 9).forEach(a => out.push({ t: 'action', name: a.name, label: a.label, sub: 'Action', tag: a.hint, ic: 'bolt' }));
  return out;
}
function render() {
  items = build($('q').value);
  sel = Math.min(sel, Math.max(0, items.length - 1));
  $('list').replaceChildren(...items.map((it, i) => {
    const d = document.createElement('div'); d.className = 'it' + (i === sel ? ' sel' : ''); d.style.setProperty('--i', Math.min(i, 9));
    const ic = document.createElement('span'); ic.className = 'ic';
    if (it.fav) { const im = document.createElement('img'); im.src = it.fav; im.onerror = () => { ic.innerHTML = SVG.go; }; ic.append(im); } else ic.innerHTML = SVG[it.ic];
    const tx = document.createElement('div'); tx.className = 'tx';
    const b = document.createElement('b'); b.textContent = it.label;
    const sm = document.createElement('small'); sm.textContent = it.sub;
    tx.append(b, sm); d.append(ic, tx);
    if (it.tag) { const tg = document.createElement('span'); tg.className = 'tag'; tg.textContent = it.tag; d.append(tg); }
    d.onmousemove = () => { if (sel !== i) { sel = i; mark(); } };
    d.onclick = () => choose(i);
    return d;
  }));
}
function mark() { [...$('list').children].forEach((c, i) => c.classList.toggle('sel', i === sel)); const c = $('list').children[sel]; if (c) c.scrollIntoView({ block: 'nearest' }); }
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
  else if (e.key === 'Enter') choose(sel);
  else if (e.key === 'Escape') orca.send('close');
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

(() => {
  const bar = $('bar'); let key = '';
  const apply = () => {
    const r = bar.getBoundingClientRect(), w = Math.round(r.width), h = Math.round(r.height);
    if (w < 24 || h < 24 || key === w + 'x' + h) return;
    key = w + 'x' + h; $('mapBar').setAttribute('href', lensMap(w, h, 28, 24, 14, 0.03));
  };
  new ResizeObserver(apply).observe(bar); apply();
})();

new ResizeObserver(() => {
  if (!document.body.classList.contains('fx-full')) return;
  const bar = $('bar'), b = bar.getBoundingClientRect(), k = Math.round(b.width) + 'x' + Math.round(b.height);
  if (bar.__k === k) return; bar.__k = k;
  $('mapBar').setAttribute('href', lensMap(Math.round(b.width), Math.round(b.height), 28, 46));
}).observe($('bar'));
