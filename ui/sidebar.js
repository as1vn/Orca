const $ = id => document.getElementById(id), B = document.body;
const IC = { menu: 'M4 7h16M4 12h16M4 17h16', side: 'M4 6h16v12H4zM9.5 6v12', back: 'M19 12H5M11 6l-6 6 6 6', fwd: 'M5 12h14M13 6l6 6-6 6', reload: 'M20 12a8 8 0 11-2.6-5.9M20 4v5h-5', stop: 'M6 6l12 12M18 6L6 18', home: 'M4 11l8-7 8 7M6 9.5V19h12V9.5',
  lock: 'M7 11V8a5 5 0 0110 0v3M5 11h14v9H5z', globe: 'M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18', plus: 'M12 5v14M5 12h14', archive: 'M4 6h16v4H4zM6 10v9h12v-9M10 14h4', more: 'M5 12h.01M12 12h.01M19 12h.01',
  palette: 'M12 3a9 9 0 100 18c1.2 0 1.6-.8 1.3-1.6-.4-1 .2-1.9 1.3-1.9H17a4 4 0 004-4c0-5-4-10.5-9-10.5zM7.5 11h.01M9.5 7.5h.01M14 7h.01M17 10h.01',folder: 'M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z', chev: 'M9 6l6 6-6 6', snd: 'M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 010 6', mute: 'M4 9v6h4l5 4V5L8 9zM17 9l5 6M22 9l-5 6', x: 'M7 7l10 10M17 7L7 17', copy: 'M9 9h10v11H9zM5 15V4h10' };
const svg = (n, w = 1.8) => `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${n === 'more' ? 3 : w}" stroke-linecap="round" stroke-linejoin="round"><path d="${IC[n]}"/></svg>`;
const el = (tag, cls, txt) => { const d = document.createElement(tag); if (cls) d.className = cls; if (txt != null) d.textContent = txt; return d; };
const btn = (n, title, fn) => { const b = el('button'); b.innerHTML = svg(n); if (title) b.title = title; b.onclick = e => { e.stopPropagation(); fn(e); }; return b; };
[['bmenu', 'menu', 'menu'], ['bside', 'side', 'collapse'], ['bback', 'back', 'back'], ['bfwd', 'fwd', 'fwd'], ['bhome', 'home', 'home'], ['hmore', 'more', null], ['hpal', 'palette', null], ['barch', 'archive', null], ['bnew', 'plus', 'newpod'], ['ucopy', 'copy', 'copy']].forEach(([id, ic, ev]) => { $(id).innerHTML = svg(ic); if (ev) $(id).onclick = e => { e.stopPropagation(); orca.send(ev); }; });
$('newic').innerHTML = svg('plus'); $('newtab').onclick = () => orca.send('new'); $('url').onclick = () => orca.send('url'); $('uzoom').onclick = e => { e.stopPropagation(); orca.send('zoom'); };
let S = null, loading = false;
$('breload').onclick = () => orca.send(loading ? 'stop' : 'reload');
$('barch').onclick = e => { e.stopPropagation(); B.classList.toggle('ar'); };
$('hpal').onclick = e => { e.stopPropagation(); S && orca.send('theme', S.pod.id); };
$('hmore').onclick = e => { e.stopPropagation(); S && orca.send('podmenu', S.pod.id); };
document.addEventListener('pointerdown', e => { if (!e.target.closest('#arch,#barch')) B.classList.remove('ar'); });
function ico(t) {
  const s = el('span', 'ic16'), letter = () => { s.replaceChildren(); s.classList.add('ltr'); s.textContent = (t.title[0] || '?').toUpperCase(); };
  if (!t.icon) { letter(); return s; }
  const i = new Image(); let tried = 0; i.onerror = () => { if (!tried++ && t.host && !/^data:/.test(t.icon)) i.src = 'https://' + t.host + '/favicon.ico'; else letter(); }; i.src = t.icon; s.append(i); return s;
}
let renaming = null, tipTimer = 0;
const tipOn = (el, t) => { el.addEventListener('mouseenter', () => { clearTimeout(tipTimer); tipTimer = setTimeout(() => { const r = el.getBoundingClientRect(); orca.send('tip', { title: t.title, host: t.host, icon: t.icon, y: r.top + r.height / 2 - 34 }); }, 420); }); el.addEventListener('mouseleave', () => { clearTimeout(tipTimer); orca.send('tipoff'); }); };
document.addEventListener('pointerdown', () => { clearTimeout(tipTimer); orca.send('tipoff'); }, true); $('scroll').addEventListener('scroll', () => { clearTimeout(tipTimer); orca.send('tipoff'); });
function row(t) {
  const r = el('div', 'row tab' + (t.active ? ' act' : '') + (t.asleep ? ' zz' : '')); r.draggable = true; r.dataset.id = t.id; r.title = t.title + (t.host ? '\n' + t.host : '');
  r.append(ico(t), el('span', 'nm', t.title));
  const end = el('span', 'end');
  if (t.loading) end.append(el('i', 'spin'));
  if (t.audible || t.muted) end.append(btn(t.muted ? 'mute' : 'snd', t.muted ? 'Unmute' : 'Mute', () => orca.send('mute', t.id)));
  const x = btn('x', 'Close tab', () => { r.classList.add('gone'); setTimeout(() => orca.send('shut', t.id), 150); }); x.classList.add('x'); end.append(x);
  r.append(end);
  r.onclick = () => orca.send('go', t.id); r.onauxclick = e => { if (e.button === 1) orca.send('shut', t.id); }; r.oncontextmenu = e => { e.preventDefault(); orca.send('tabmenu', t.id); };
  r.removeAttribute('title'); tipOn(r, t);
  return r;
}
function tile(t) {
  const e = el('div', 'e' + (t.active ? ' act' : '') + (t.asleep ? ' zz' : '') + (t.audible ? ' snd' : '')); e.draggable = true; e.dataset.id = t.id; e.append(ico(t)); tipOn(e, t);
  e.onclick = () => orca.send('go', t.id); e.onauxclick = ev => { if (ev.button === 1) orca.send('shut', t.id); }; e.oncontextmenu = ev => { ev.preventDefault(); orca.send('tabmenu', t.id); };
  return e;
}
function folder(f, kids) {
  const w = el('div', 'fold' + (f.open ? ' open' : '')), h = el('div', 'row fh'); h.dataset.fid = f.id;
  const ic = el('span', 'fic'); ic.innerHTML = svg('folder'); const nm = el('span', 'nm', f.name), ch = el('span', 'chev'); ch.innerHTML = svg('chev'); h.append(ic, nm, ch);
  h.onclick = () => { if (!renaming) orca.send('ftoggle', f.id); }; h.oncontextmenu = e => { e.preventDefault(); orca.send('fmenu', f.id); }; h.ondblclick = () => startRename(f.id);
  const b = el('div', 'fb'); b.append(...kids); w.append(h, b); return w;
}
function startRename(fid) {
  const h = document.querySelector(`.fh[data-fid="${fid}"]`); if (!h) return; const nm = h.querySelector('.nm'), f = S.folders.find(x => x.id === fid);
  const i = document.createElement('input'); i.value = f ? f.name : ''; i.maxLength = 40; renaming = fid; nm.replaceWith(i); i.focus(); i.select();
  const done = ok => { if (renaming !== fid) return; renaming = null; if (ok && i.value.trim()) orca.send('frename', { id: fid, name: i.value.trim() }); else i.replaceWith(nm); };
  i.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') done(true); else if (e.key === 'Escape') done(false); }; i.onblur = () => done(true); i.onclick = e => e.stopPropagation();
}
orca.on('rename', fid => startRename(fid));
const sig = {};
function fill(id, key, build) { if (sig[id] === key) return; sig[id] = key; if (renaming && (id === 'pins' || id === 'tabs')) return; $(id).replaceChildren(...build()); }
const tk = t => [t.id, t.title, t.icon, t.active, t.loading, t.audible, t.muted, t.asleep, t.folderId].join('|');
function section(list, folders, kind) {
  const fs = folders.filter(f => f.kind === kind), byF = new Map(fs.map(f => [f.id, []])), out = [];
  list.forEach(t => { if (t.folderId && byF.has(t.folderId)) byF.get(t.folderId).push(row(t)); else out.push(row(t)); });
  return [...fs.map(f => folder(f, byF.get(f.id))), ...out];
}
orca.on('sb', s => {
  S = s; loading = !!(s.nav && s.nav.loading);
  B.classList.toggle('lt', !s.dark); B.classList.toggle('r', s.side === 'right'); B.classList.toggle('fl', !!s.float); B.classList.toggle('calm', !!s.calm); B.classList.toggle('tb', !!s.tb);
  B.style.setProperty('--tint', s.tint); B.style.setProperty('--bg', s.bg); B.style.setProperty('--grad', s.grad);
  $('bside').title = s.mode === 'auto' ? 'Keep the sidebar open (Ctrl+B)' : 'Auto-hide the sidebar (Ctrl+B)';
  const n = s.nav; $('bback').disabled = !(n && n.back); $('bfwd').disabled = !(n && n.fwd);
  $('breload').innerHTML = svg(loading ? 'stop' : 'reload');
  $('ulock').innerHTML = svg(n && n.secure ? 'lock' : 'globe'); $('ulock').style.display = n && !n.newtab ? 'grid' : 'none';
  const uh = $('uhost'); uh.textContent = !n || n.newtab ? 'Search or enter address' : n.host || n.title || n.url; uh.classList.toggle('mut', !n || n.newtab);
  $('uzoom').classList.toggle('on', !!(n && n.zoom !== 100)); $('uzoom').textContent = n ? n.zoom + '%' : '';
  $('hico').textContent = s.pod.icon || (s.pod.name[0] || 'P').toUpperCase(); $('hico').style.background = `linear-gradient(140deg, ${s.pod.color}, color-mix(in srgb, ${s.pod.color} 55%, #fff))`; $('hname').textContent = s.pod.name; $('hcnt').textContent = s.tabs.length + s.pinned.length || '';
  fill('ess', s.fav.map(tk).join(';'), () => s.fav.map(tile));
  const fk = s.folders.map(f => f.id + f.name + f.open + f.kind).join(';');
  fill('pins', fk + '#' + s.pinned.map(tk).join(';'), () => section(s.pinned, s.folders, 'pinned'));
  fill('tabs', fk + '#' + s.tabs.map(tk).join(';'), () => section(s.tabs, s.folders, 'tab'));
  fill('pods', s.pods.map(p => p.id + p.name + p.color + p.active).join(';'), () => s.pods.map(p => { const d = el('div', 'pd' + (p.active ? ' act' : ''), p.icon || (p.name[0] || 'P').toUpperCase()); d.style.background = p.color; d.title = p.name; d.onclick = () => orca.send('pod', p.id); d.oncontextmenu = e => { e.preventDefault(); orca.send('podmenu', p.id); }; return d; }));
  fill('arch', s.closed.map(c => c.i + c.title).join(';') + '#' + s.archived.map(a => a.id).join(';'), () => {
    const out = [];
    const rows = (title, list, go) => { if (!list.length) return; out.push(el('h6', '', title)); list.forEach(c => { const r = el('div', 'row'); r.append(ico({ icon: c.icon, title: c.title }), el('span', 'nm', c.title), el('small', '', c.host)); r.onclick = () => { go(c); B.classList.remove('ar'); }; out.push(r); }); };
    rows('Recently closed', s.closed, c => orca.send('reopen', c.i)); rows('Archived', s.archived, c => orca.send('restore', c.id));
    if (!out.length) out.push(el('div', 'none', 'Nothing closed yet')); return out;
  });
});
orca.on('show', v => { B.classList.toggle('on', v > 0); B.classList.toggle('fl', v === 2); if (!v) B.classList.remove('ar'); });
// drag a tab onto favourites, pinned or tabs
let drag = null;
const zones = () => [[$('ess'), 'fav'], [$('pins'), 'pinned'], [$('tabs'), 'tab']];
const clear = () => document.querySelectorAll('.drop-before,.drop-end').forEach(x => x.classList.remove('drop-before', 'drop-end'));
document.addEventListener('dragstart', e => { const r = e.target.closest && e.target.closest('[data-id]'); if (!r) return; drag = r.dataset.id; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', drag); r.classList.add('dragging'); setTimeout(() => B.classList.add('dr'), 0); });
document.addEventListener('dragend', () => { drag = null; B.classList.remove('dr'); clear(); document.querySelectorAll('.dragging').forEach(x => x.classList.remove('dragging')); });
document.addEventListener('dragover', e => {
  if (!drag) return; const z = zones().find(([d]) => d.contains(e.target) || d === e.target); if (!z) return; e.preventDefault(); clear();
  const t = e.target.closest && e.target.closest('[data-id]'); if (t && z[0].contains(t) && t.dataset.id !== drag) t.classList.add('drop-before'); else z[0].classList.add('drop-end');
});
document.addEventListener('drop', e => {
  if (!drag) return; const z = zones().find(([d]) => d.contains(e.target) || d === e.target); if (!z) return; e.preventDefault();
  const t = e.target.closest && e.target.closest('[data-id]'); orca.send('move', { id: drag, to: t && z[0].contains(t) && t.dataset.id !== drag ? t.dataset.id : '', kind: z[1] }); clear();
});
// resize the docked sidebar from its inner edge
$('grip').addEventListener('pointerdown', e => {
  if (!S) return; e.preventDefault(); $('grip').setPointerCapture(e.pointerId); const x0 = e.screenX, w0 = S.w, dir = S.side === 'right' ? -1 : 1; let raf = 0, w = w0;
  const mv = ev => { w = Math.min(380, Math.max(220, w0 + dir * (ev.screenX - x0))); if (!raf) raf = requestAnimationFrame(() => { raf = 0; orca.send('resize', Math.round(w)); }); };
  const up = () => { $('grip').removeEventListener('pointermove', mv); $('grip').removeEventListener('pointerup', up); };
  $('grip').addEventListener('pointermove', mv); $('grip').addEventListener('pointerup', up);
});
