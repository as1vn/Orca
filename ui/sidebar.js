const $ = id => document.getElementById(id), B = document.body;
// Fluent UI System Icons (Microsoft, MIT)
const IC = {"menu": "<path d=\"M2 4.5c0-.28.22-.5.5-.5h15a.5.5 0 0 1 0 1h-15a.5.5 0 0 1-.5-.5Zm0 5c0-.28.22-.5.5-.5h15a.5.5 0 0 1 0 1h-15a.5.5 0 0 1-.5-.5Zm.5 4.5a.5.5 0 0 0 0 1h15a.5.5 0 0 0 0-1h-15Z\"/>", "side": "<path d=\"M2 6a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V6Zm6.5-2v11H15a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2H8.5Zm-1 0H5a2 2 0 0 0-2 2v7c0 1.1.9 2 2 2h2.5V4Z\"/>", "back": "<path d=\"M9.16 16.87a.5.5 0 1 0 .67-.74L3.67 10.5H17.5a.5.5 0 0 0 0-1H3.67l6.16-5.63a.5.5 0 0 0-.67-.74L2.24 9.44a.75.75 0 0 0 0 1.11l6.92 6.32Z\"/>", "fwd": "<path d=\"M10.84 3.13a.5.5 0 0 0-.68.74l6.17 5.63H2.5a.5.5 0 0 0 0 1h13.83l-6.17 5.63a.5.5 0 0 0 .68.74l6.91-6.32a.75.75 0 0 0 0-1.1l-6.91-6.32Z\"/>", "reload": "<path d=\"M4 10a6 6 0 0 1 10.47-4H12.5a.5.5 0 0 0 0 1h3a.5.5 0 0 0 .5-.5v-3a.5.5 0 0 0-1 0v1.6a7 7 0 1 0 1.98 4.36.5.5 0 1 0-1 .08L16 10a6 6 0 0 1-12 0Z\"/>", "stop": "<path d=\"m4.09 4.22.06-.07a.5.5 0 0 1 .63-.06l.07.06L10 9.29l5.15-5.14a.5.5 0 0 1 .63-.06l.07.06c.18.17.2.44.06.63l-.06.07L10.71 10l5.14 5.15c.18.17.2.44.06.63l-.06.07a.5.5 0 0 1-.63.06l-.07-.06L10 10.71l-5.15 5.14a.5.5 0 0 1-.63.06l-.07-.06a.5.5 0 0 1-.06-.63l.06-.07L9.29 10 4.15 4.85a.5.5 0 0 1-.06-.63l.06-.07-.06.07Z\"/>", "home": "<path d=\"M9 2.39a1.5 1.5 0 0 1 2 0l5.5 4.94c.32.28.5.69.5 1.12v7.05c0 .83-.67 1.5-1.5 1.5H13a1.5 1.5 0 0 1-1.5-1.5V12a.5.5 0 0 0-.5-.5H9a.5.5 0 0 0-.5.5v3.5c0 .83-.67 1.5-1.5 1.5H4.5A1.5 1.5 0 0 1 3 15.5V8.45c0-.43.18-.84.5-1.12L9 2.39Zm1.33.74a.5.5 0 0 0-.66 0l-5.5 4.94a.5.5 0 0 0-.17.38v7.05c0 .28.22.5.5.5H7a.5.5 0 0 0 .5-.5V12c0-.83.67-1.5 1.5-1.5h2c.83 0 1.5.67 1.5 1.5v3.5c0 .28.22.5.5.5h2.5a.5.5 0 0 0 .5-.5V8.45a.5.5 0 0 0-.17-.38l-5.5-4.94Z\"/>", "lock": "<path d=\"M10 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2ZM6 6h1V5a3 3 0 0 1 6 0v1h1a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3Zm4-3a2 2 0 0 0-2 2v1h4V5a2 2 0 0 0-2-2Zm6 6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v6c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V9Z\"/>", "globe": "<path d=\"M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm0-15c.66 0 1.4.59 2.02 1.9.22.47.4 1.01.56 1.6H7.42c.15-.59.34-1.13.56-1.6C8.59 3.6 9.34 3 10 3ZM7.07 4.49c-.27.59-.5 1.27-.68 2.01H3.94A7.02 7.02 0 0 1 7.7 3.38c-.24.33-.45.7-.64 1.1ZM6.2 7.5a15.97 15.97 0 0 0 0 5H3.46a6.98 6.98 0 0 1 0-5h2.73Zm.2 6c.17.74.4 1.42.68 2.01.19.4.4.78.64 1.1a7.02 7.02 0 0 1-3.77-3.11h2.45Zm1.03 0h5.16a9.25 9.25 0 0 1-.56 1.6C11.41 16.4 10.66 17 10 17c-.66 0-1.4-.59-2.02-1.9-.22-.47-.4-1.01-.56-1.6Zm5.37-1H7.21a14.87 14.87 0 0 1 0-5h5.58a14.86 14.86 0 0 1 0 5Zm.82 1h2.45a7.02 7.02 0 0 1-3.77 3.12c.24-.33.45-.7.64-1.1.27-.6.5-1.28.68-2.02Zm2.93-1h-2.73a15.97 15.97 0 0 0 0-5h2.73a6.98 6.98 0 0 1 0 5Zm-4.25-9.12a7.02 7.02 0 0 1 3.77 3.12h-2.45a10.5 10.5 0 0 0-.68-2.01c-.19-.4-.4-.78-.64-1.1Z\"/>", "plus": "<path d=\"M10 2.5c.28 0 .5.22.5.5v6.5H17a.5.5 0 0 1 0 1h-6.5V17a.5.5 0 0 1-1 0v-6.5H3a.5.5 0 0 1 0-1h6.5V3c0-.28.22-.5.5-.5Z\"/>", "archive": "<path d=\"M8.5 10a.5.5 0 0 0 0 1h3a.5.5 0 0 0 0-1h-3ZM2 4.75C2 3.78 2.78 3 3.75 3h12.5c.97 0 1.75.78 1.75 1.75v1.5c0 .7-.4 1.3-1 1.58V14a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V7.83c-.6-.28-1-.88-1-1.58v-1.5ZM3.75 4a.75.75 0 0 0-.75.75v1.5c0 .41.34.75.75.75h12.5c.41 0 .75-.34.75-.75v-1.5a.75.75 0 0 0-.75-.75H3.75ZM4 8v6c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V8H4Z\"/>", "more": "<path d=\"M6.25 10a1.25 1.25 0 1 1-2.5 0 1.25 1.25 0 0 1 2.5 0Zm5 0a1.25 1.25 0 1 1-2.5 0 1.25 1.25 0 0 1 2.5 0ZM15 11.25a1.25 1.25 0 1 0 0-2.5 1.25 1.25 0 0 0 0 2.5Z\"/>", "palette": "<path d=\"M9.75 6.5a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5Zm3 1a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5Zm2.5 1.5a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0Zm-.75 3.75a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5ZM13.25 14a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0Zm.45-11a7.82 7.82 0 0 0-7.93.17 9.6 9.6 0 0 0-3.25 3.89 5.9 5.9 0 0 0-.62 2.43c0 .8.27 1.57.94 2.12.61.5 1.14.74 1.66.77.51.02.92-.19 1.23-.37l.2-.12c.24-.15.44-.27.69-.35.28-.09.64-.12 1.16.04.19.06.3.14.38.24.09.1.16.26.2.47.06.21.09.46.1.76.02.1.02.24.03.37l.04.58c.05.67.17 1.44.57 2.14.42.7 1.1 1.3 2.2 1.68 1.6.54 3.07.1 4.21-.8a7.46 7.46 0 0 0 2.37-3.6C19.2 9.16 17.68 5.04 13.7 3ZM6.3 4.01a6.82 6.82 0 0 1 6.94-.14c3.5 1.8 4.87 5.4 3.69 9.25a6.46 6.46 0 0 1-2.04 3.1 3.33 3.33 0 0 1-3.26.64c-.9-.3-1.38-.76-1.66-1.24a4 4 0 0 1-.44-1.7l-.04-.54-.02-.41c-.03-.31-.06-.63-.13-.93-.07-.3-.2-.6-.4-.86-.22-.26-.5-.46-.87-.57a2.85 2.85 0 0 0-1.75-.03c-.38.12-.7.32-.95.47l-.14.09c-.29.16-.48.24-.68.23-.22-.01-.55-.12-1.08-.55-.38-.31-.57-.76-.57-1.34 0-.6.19-1.29.52-2.01A8.63 8.63 0 0 1 6.3 4.02Z\"/>", "folder": "<path d=\"M2 5.5A2.5 2.5 0 0 1 4.5 3h2.48c.47 0 .91.18 1.24.51L9.5 4.8 7.44 6.85a.5.5 0 0 1-.35.15H2V5.5ZM2 8v6.5A2.5 2.5 0 0 0 4.5 17h11a2.5 2.5 0 0 0 2.5-2.5v-7A2.5 2.5 0 0 0 15.5 5h-4.8L8.16 7.56A1.5 1.5 0 0 1 7.09 8H2Z\"/>", "chev": "<path d=\"M7.65 4.15c.2-.2.5-.2.7 0l5.49 5.46c.21.22.21.57 0 .78l-5.49 5.46a.5.5 0 0 1-.7-.7L12.8 10 7.65 4.85a.5.5 0 0 1 0-.7Z\"/>", "snd": "<path d=\"M12 3a1 1 0 0 0-1.68-.73l-3.88 3.6A.5.5 0 0 1 6.1 6H3.5C2.67 6 2 6.67 2 7.5v5c0 .83.67 1.5 1.5 1.5h2.6a.5.5 0 0 1 .34.13l3.88 3.6a1 1 0 0 0 1.68-.74V3.01ZM7.12 6.6 11 3v14l-3.88-3.6A1.5 1.5 0 0 0 6.1 13H3.5a.5.5 0 0 1-.5-.5v-5c0-.28.22-.5.5-.5h2.6c.38 0 .75-.14 1.02-.4Zm8.14-1.97a.5.5 0 0 1 .7.04 8 8 0 0 1 0 10.66.5.5 0 0 1-.74-.66 7 7 0 0 0 0-9.34.5.5 0 0 1 .04-.7Zm-1.18 8.3a.5.5 0 0 1-.18-.68 4.5 4.5 0 0 0 0-4.5.5.5 0 1 1 .86-.5 5.5 5.5 0 0 1 0 5.5.5.5 0 0 1-.68.18Z\"/>", "mute": "<path d=\"M12 3a1 1 0 0 0-1.68-.73l-3.88 3.6A.5.5 0 0 1 6.1 6H3.5C2.67 6 2 6.67 2 7.5v5c0 .83.67 1.5 1.5 1.5h2.6a.5.5 0 0 1 .34.13l3.88 3.6a1 1 0 0 0 1.68-.74V3.01ZM7.12 6.6 11 3v14l-3.88-3.6A1.5 1.5 0 0 0 6.1 13H3.5a.5.5 0 0 1-.5-.5v-5c0-.28.22-.5.5-.5h2.6c.38 0 .75-.14 1.02-.4Zm6.02 1.05c.2-.2.51-.2.71 0l1.65 1.64 1.64-1.64a.5.5 0 1 1 .71.7L16.2 10l1.65 1.65a.5.5 0 1 1-.7.7l-1.65-1.64-1.65 1.64a.5.5 0 1 1-.7-.7L14.78 10l-1.65-1.65a.5.5 0 0 1 0-.7Z\"/>", "x": "<path d=\"m4.09 4.22.06-.07a.5.5 0 0 1 .63-.06l.07.06L10 9.29l5.15-5.14a.5.5 0 0 1 .63-.06l.07.06c.18.17.2.44.06.63l-.06.07L10.71 10l5.14 5.15c.18.17.2.44.06.63l-.06.07a.5.5 0 0 1-.63.06l-.07-.06L10 10.71l-5.15 5.14a.5.5 0 0 1-.63.06l-.07-.06a.5.5 0 0 1-.06-.63l.06-.07L9.29 10 4.15 4.85a.5.5 0 0 1-.06-.63l.06-.07-.06.07Z\"/>", "copy": "<path d=\"M8 2a2 2 0 0 0-2 2v10c0 1.1.9 2 2 2h6a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8ZM7 4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4ZM4 6a2 2 0 0 1 1-1.73V14.5A2.5 2.5 0 0 0 7.5 17h6.23A2 2 0 0 1 12 18H7.5A3.5 3.5 0 0 1 4 14.5V6Z\"/>"};
const svg = n => `<svg class="ic" viewBox="0 0 20 20" fill="currentColor">${IC[n]}</svg>`;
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
  const r = el('div', 'row tab' + (t.active ? ' act' : '') + (t.asleep ? ' zz' : '')); r.dataset.id = t.id; r.title = t.title + (t.host ? '\n' + t.host : '');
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
  const e = el('div', 'e' + (t.active ? ' act' : '') + (t.asleep ? ' zz' : '') + (t.audible ? ' snd' : '')); e.dataset.id = t.id; e.append(ico(t)); tipOn(e, t);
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
// rows glide to their new places and new ones slide in, so the list never just jumps
let still = true;
function fill(id, key, build) {
  if (sig[id] === key) return; sig[id] = key; if (renaming && (id === 'pins' || id === 'tabs')) return;
  const box = $(id), anim = !still && !B.classList.contains('calm') && ['ess', 'pins', 'tabs'].includes(id);
  const was = new Map(anim ? [...box.querySelectorAll('[data-id]')].map(e => [e.dataset.id, e.getBoundingClientRect()]) : []);
  box.replaceChildren(...build()); if (!anim) return;
  box.querySelectorAll('[data-id]').forEach(e => {
    const o = was.get(e.dataset.id), n = e.getBoundingClientRect();
    if (!o) e.animate([{ opacity: 0, transform: 'translateX(-14px) scale(.96)' }, { opacity: 1, transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.32,.72,0,1)' });
    else if (o.top !== n.top || o.left !== n.left) e.animate([{ transform: `translate(${o.left - n.left}px,${o.top - n.top}px)` }, { transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.32,.72,0,1)' });
  });
}
const tk = t => [t.id, t.title, t.icon, t.active, t.loading, t.audible, t.muted, t.asleep, t.folderId].join('|');
function section(list, folders, kind) {
  const fs = folders.filter(f => f.kind === kind), byF = new Map(fs.map(f => [f.id, []])), out = [];
  list.forEach(t => { if (t.folderId && byF.has(t.folderId)) byF.get(t.folderId).push(row(t)); else out.push(row(t)); });
  return [...fs.map(f => folder(f, byF.get(f.id))), ...out];
}
function render(s) {
  if (drag) { pending = s; return; }
  const from = S ? S.pods.findIndex(p => p.id === S.pod.id) : -1, to = s.pods.findIndex(p => p.id === s.pod.id), moved = from >= 0 && from !== to;
  still = !S || moved;
  if (moved && !s.calm) requestAnimationFrame(() => $('scroll').animate([{ opacity: 0, transform: `translateX(${to > from ? 46 : -46}px)` }, { opacity: 1, transform: 'none' }], { duration: 360, easing: 'cubic-bezier(.32,.72,0,1)' }));
  const pl = s.player; B.classList.toggle('pl-on', !!pl); B.classList.toggle('pl-play', !!(pl && pl.playing));
  if (pl) { $('plt').textContent = pl.title; $('plh').textContent = pl.host; $('plprev').hidden = !pl.prev; $('plnext').hidden = !pl.next; if (sig.plic !== pl.icon + pl.id) { sig.plic = pl.icon + pl.id; $('plic').replaceChildren(ico(pl)); } }
  $('rule').classList.toggle('none', !s.pinned.length && !s.tabs.length);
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
  fill('pods', s.pods.map(p => p.id + p.name + p.color + p.active).join(';'), () => s.pods.map(p => { const d = el('div', 'pd' + (p.active ? ' act' : ''), p.icon || (p.name[0] || 'P').toUpperCase()); d.style.background = p.color; d.dataset.pod = p.id; d.title = p.name; d.onclick = () => orca.send('pod', p.id); d.oncontextmenu = e => { e.preventDefault(); orca.send('podmenu', p.id); }; return d; }));
  fill('arch', s.closed.map(c => c.i + c.title).join(';') + '#' + s.archived.map(a => a.id).join(';'), () => {
    const out = [];
    const rows = (title, list, go) => { if (!list.length) return; out.push(el('h6', '', title)); list.forEach(c => { const r = el('div', 'row'); r.append(ico({ icon: c.icon, title: c.title }), el('span', 'nm', c.title), el('small', '', c.host)); r.onclick = () => { go(c); B.classList.remove('ar'); }; out.push(r); }); };
    rows('Recently closed', s.closed, c => orca.send('reopen', c.i)); rows('Archived', s.archived, c => orca.send('restore', c.id));
    if (!out.length) out.push(el('div', 'none', 'Nothing closed yet')); return out;
  });
}
orca.on('sb', render);
orca.on('show', v => { B.classList.toggle('on', v > 0); B.classList.toggle('fl', v === 2); if (!v) B.classList.remove('ar'); });
// drag a tab: a copy follows the pointer and the list opens a gap. Drop it in favourites, pinned, tabs, a folder or on another pod
let drag = null, press = null, pending = null, noClick = false;
const ZONE = { ess: 'fav', pins: 'pinned', tabs: 'tab' };
const glide = change => {
  const els = [...document.querySelectorAll('#scroll [data-id], #scroll .fold, #head, #rule, #newtab')], was = els.map(e => e.getBoundingClientRect()); change();
  if (!B.classList.contains('calm')) els.forEach((e, i) => { const n = e.getBoundingClientRect(), o = was[i]; if (n.width && o.width && (n.top !== o.top || n.left !== o.left)) e.animate([{ transform: `translate(${o.left - n.left}px,${o.top - n.top}px)` }, { transform: 'none' }], { duration: 180, easing: 'cubic-bezier(.32,.72,0,1)' }); });
};
function lift(e) {
  const src = press.el, r = src.getBoundingClientRect(), ghost = src.cloneNode(true), ph = el('div', 'ph');
  ghost.classList.add('ghost'); ghost.removeAttribute('data-id'); Object.assign(ghost.style, { width: r.width + 'px', height: r.height + 'px' });
  drag = { src, ghost, ph, id: src.dataset.id, fav: src.classList.contains('e'), dx: press.x - r.left, dy: press.y - r.top, to: null };
  clearTimeout(tipTimer); orca.send('tipoff'); orca.send('dragging', true);
  B.append(ghost); src.before(ph); src.classList.add('lifted'); B.classList.add('dr'); B.setPointerCapture(e.pointerId);
}
const unmark = () => document.querySelectorAll('.over').forEach(x => x.classList.remove('over'));
function hover(x, y) {
  drag.ghost.style.transform = `translate(${x - drag.dx}px,${y - drag.dy}px) scale(1.03)`;
  const sc = $('scroll'), box = sc.getBoundingClientRect(); if (y < box.top + 24) sc.scrollTop -= 8; else if (y > box.bottom - 24) sc.scrollTop += 8;
  const hit = document.elementFromPoint(x, y); unmark(); drag.to = null; if (!hit) return;
  const pod = hit.closest('.pd:not(.act)'); if (pod) { pod.classList.add('over'); drag.to = { pod: pod.dataset.pod }; return; }
  const fh = hit.closest('.fh'); if (fh) { fh.classList.add('over'); drag.to = { folder: fh.dataset.fid }; return; }
  const z = hit.closest('#ess,#pins,#tabs,#head,#rule,#newtab'); if (!z) return;
  const id = z.id === 'head' ? 'pins' : z.id === 'rule' || z.id === 'newtab' ? 'tabs' : z.id, list = hit.closest('.fb') || $(id), grid = id === 'ess';
  const items = [...list.children].filter(c => c !== drag.src && c.dataset.id);
  const next = items.find(c => { const r = c.getBoundingClientRect(); return grid ? y < r.top || (y <= r.bottom && x < r.left + r.width / 2) : y < r.top + r.height / 2; }) || null;
  drag.to = { kind: ZONE[id] };
  let cur = drag.ph.nextElementSibling; if (cur === drag.src) cur = cur.nextElementSibling;
  if (drag.ph.parentNode !== list || cur !== next) glide(() => { drag.ph.classList.toggle('tile', grid); list.insertBefore(drag.ph, next); });
}
function finish(ok) {
  press = null; if (!drag) return;
  const d = drag; drag = null; let msg = ok && d.to;
  if (msg && msg.kind) { let n = d.ph.nextElementSibling; if (n === d.src) n = n.nextElementSibling; const fold = d.ph.closest('.fold'); msg = { kind: msg.kind, to: n && n.dataset.id || '', into: fold ? fold.querySelector('.fh').dataset.fid : '' }; d.ph.before(d.src); }
  d.ghost.remove(); d.ph.remove(); d.src.classList.remove('lifted'); B.classList.remove('dr'); unmark();
  noClick = true; setTimeout(() => { noClick = false; }, 0);
  orca.send('dragging', false); if (msg) { orca.send('move', { id: d.id, ...msg }); delete sig.ess; delete sig.pins; delete sig.tabs; }
  if (pending) { const s = pending; pending = null; render(s); }
}
document.addEventListener('pointerdown', e => { const r = e.button === 0 && !e.target.closest('button,input') && e.target.closest('#ess [data-id], #pins [data-id], #tabs [data-id]'); press = r ? { el: r, x: e.clientX, y: e.clientY } : null; });
document.addEventListener('pointermove', e => { if (press && !drag && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 5) lift(e); if (drag) hover(e.clientX, e.clientY); });
document.addEventListener('pointerup', () => finish(true)); document.addEventListener('pointercancel', () => finish(false));
document.addEventListener('keydown', e => { if (e.key === 'Escape') finish(false); });
document.addEventListener('dragstart', e => e.preventDefault());
document.addEventListener('click', e => { if (noClick) { e.stopPropagation(); e.preventDefault(); } }, true);
// resize the docked sidebar from its inner edge
$('grip').addEventListener('pointerdown', e => {
  if (!S) return; e.preventDefault(); $('grip').setPointerCapture(e.pointerId); const x0 = e.screenX, w0 = S.w, dir = S.side === 'right' ? -1 : 1; let raf = 0, w = w0;
  const mv = ev => { w = Math.min(380, Math.max(220, w0 + dir * (ev.screenX - x0))); if (!raf) raf = requestAnimationFrame(() => { raf = 0; orca.send('resize', Math.round(w)); }); };
  const up = () => { $('grip').removeEventListener('pointermove', mv); $('grip').removeEventListener('pointerup', up); };
  $('grip').addEventListener('pointermove', mv); $('grip').addEventListener('pointerup', up);
});
// create or edit a pod right here
const PC = ['#3b6df6', '#8b5cf6', '#ec4899', '#ef4444', '#f59e0b', '#10b981', '#06b6d4', '#8e8e93']; let form = null;
const pfPaint = () => [...$('pfc').children].forEach(d => d.classList.toggle('on', d.dataset.c === form.color));
$('pfc').replaceChildren(...PC.map(c => { const d = el('i'); d.dataset.c = c; d.style.background = c; d.onclick = () => { form.color = c; form.picked = true; pfPaint(); }; return d; }));
function closeForm(save) {
  if (!form) return;
  if (save) { const name = $('pfn').value.trim(); if (!name) return $('pfn').focus(); orca.send('podsave', { id: form.id, name, icon: $('pfi').value.trim(), color: !form.id || form.picked ? form.color : '' }); } else orca.send('formclose');
  form = null; B.classList.remove('pf');
}
$('pfs').onclick = () => closeForm(true); $('pfx').onclick = () => closeForm(false);
$('pf').addEventListener('keydown', e => { if (e.key === 'Enter') closeForm(true); else if (e.key === 'Escape') closeForm(false); });
orca.on('podform', f => { form = { ...f }; $('pft').textContent = f.id ? 'Edit pod' : 'New pod'; $('pfs').textContent = f.id ? 'Save' : 'Create'; $('pfn').value = f.name; $('pfi').value = f.icon; pfPaint(); B.classList.remove('ar'); B.classList.add('pf'); setTimeout(() => $('pfn').focus(), 60); });

$('clear').onclick = () => orca.send('clear');
$('plpp').onclick = e => { e.stopPropagation(); orca.send('media', 'toggle'); }; $('plprev').onclick = e => { e.stopPropagation(); orca.send('media', 'prev'); }; $('plnext').onclick = e => { e.stopPropagation(); orca.send('media', 'next'); };
$('player').onclick = () => S && S.player && orca.send('go', S.player.id);
// swipe sideways (or Shift + scroll) over the sidebar to move between pods
let swipe = 0, swipeAt = 0, swipeT = 0;
addEventListener('wheel', e => {
  const dx = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.shiftKey ? e.deltaY : 0;
  if (!dx || !S || e.target.closest('#pods') || Date.now() - swipeAt < 550) return;
  swipe += dx; clearTimeout(swipeT); swipeT = setTimeout(() => { swipe = 0; }, 180);
  if (Math.abs(swipe) < 70) return;
  const i = S.pods.findIndex(p => p.id === S.pod.id), next = S.pods[i + Math.sign(swipe)]; swipe = 0; swipeAt = Date.now();
  if (next) orca.send('pod', next.id);
}, { passive: true });
