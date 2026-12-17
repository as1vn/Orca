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
let rowEls = [], cat = 'all', hist = -1, chip = '', more = new Set(), cols = 1, ghost = '';
const lim = (sec, n) => more.has(sec) ? 40 : n;
const CATS = { tabs: ['Tabs', 1], pods: ['Pods', 2], actions: ['Actions', 3], clip: ['Clipboard', 4] };
const U = { m: ['l', 1], meter: ['l', 1], km: ['l', 1000], kilometer: ['l', 1000], cm: ['l', .01], mm: ['l', .001], mi: ['l', 1609.344], mile: ['l', 1609.344], ft: ['l', .3048], foot: ['l', .3048], feet: ['l', .3048], in: ['l', .0254], inch: ['l', .0254], yd: ['l', .9144], yard: ['l', .9144], kg: ['w', 1], g: ['w', .001], lb: ['w', .45359237], pound: ['w', .45359237], oz: ['w', .028349523], ounce: ['w', .028349523], l: ['v', 1], liter: ['v', 1], litre: ['v', 1], ml: ['v', .001], gal: ['v', 3.785411784], gallon: ['v', 3.785411784], mph: ['s', .44704], kmh: ['s', .277778], 'km/h': ['s', .277778], 'm/s': ['s', 1], c: ['t'], f: ['t'], k: ['t'] };
const unitKey = u => { u = u.toLowerCase().replace('°', ''); return U[u] ? u : U[u.replace(/s$/, '')] ? u.replace(/s$/, '') : null; };
function convert(q) {
  const m = q.match(/^(-?[\d.,]+)\s*([a-z°/]+)\s+(?:in|to)\s+([a-z°/]+)$/i); if (!m) return null;
  const v = parseFloat(m[1].replace(/,/g, '')), a = unitKey(m[2]), b = unitKey(m[3]); if (!isFinite(v) || !a || !b || U[a][0] !== U[b][0]) return null;
  let r;
  if (U[a][0] === 't') { const c = a === 'c' ? v : a === 'f' ? (v - 32) * 5 / 9 : v - 273.15; r = b === 'c' ? c : b === 'f' ? c * 9 / 5 + 32 : c + 273.15; }
  else r = v * U[a][1] / U[b][1];
  const n = Math.abs(r) >= 100 ? Math.round(r * 100) / 100 : Math.round(r * 10000) / 10000;
  return { ans: n.toLocaleString('en-US', { maximumFractionDigits: 4 }) + ' ' + m[3].replace('°', '°'), sub: m[1] + ' ' + m[2] + ' = ' };
}
const TZ = { lagos: 'Africa/Lagos', abuja: 'Africa/Lagos', accra: 'Africa/Accra', nairobi: 'Africa/Nairobi', cairo: 'Africa/Cairo', johannesburg: 'Africa/Johannesburg', london: 'Europe/London', paris: 'Europe/Paris', berlin: 'Europe/Berlin', madrid: 'Europe/Madrid', rome: 'Europe/Rome', dubai: 'Asia/Dubai', delhi: 'Asia/Kolkata', mumbai: 'Asia/Kolkata', beijing: 'Asia/Shanghai', shanghai: 'Asia/Shanghai', tokyo: 'Asia/Tokyo', sydney: 'Australia/Sydney', 'new york': 'America/New_York', nyc: 'America/New_York', chicago: 'America/Chicago', toronto: 'America/Toronto', 'los angeles': 'America/Los_Angeles', la: 'America/Los_Angeles', utc: 'UTC', gmt: 'UTC' };
function offset(tz, ts) { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }).formatToParts(new Date(ts)).map(x => [x.type, +x.value])); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - ts; }
function zoneTime(q) {
  const m = q.match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\s+([a-z ]+?)\s+(?:in|to)\s+([a-z ]+)$/i); if (!m) return null;
  const from = TZ[m[4].toLowerCase()], to = TZ[m[5].toLowerCase()]; if (!from || !to) return null;
  let h = +m[1], mi = +(m[2] || 0); if (m[3]) { h = h % 12 + (m[3].toLowerCase() === 'pm' ? 12 : 0); } if (h > 23 || mi > 59) return null;
  const now = new Date(), g = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate(), h, mi), inst = g - offset(from, g);
  const fmt = (tz, d) => new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit', hour12: true, weekday: 'short' }).format(d);
  return { ans: fmt(to, inst), sub: fmt(from, inst) + ' in ' + m[4] + ' = ' };
}
const STOP = /^(this|the|a|an|your|to|of)$/i;
const initials = l => l.replace(/\(.*\)/, '').split(/\s+/).filter(w => w && !STOP.test(w)).slice(0, 2).map(w => w[0]).join('').toLowerCase();
const want = c => cat === 'all' || cat === c;
const recents = () => { try { return JSON.parse(localStorage.getItem('orcaRecent') || '[]'); } catch { return []; } };
const hl = (el, text) => {
  const q = $('q').value.trim().toLowerCase(), i = q ? text.toLowerCase().indexOf(q) : -1;
  if (i < 0) { el.textContent = text; return; }
  const m = document.createElement('mark'); m.textContent = text.slice(i, i + q.length); el.append(text.slice(0, i), m, text.slice(i + q.length));
};
function build(raw) {
  const q = raw.trim(), s = q.toLowerCase(), out = [], add = (sec, o) => out.push({ ...o, sec });
  const hit = x => !s || ((x.title || x.name || x.label || '') + ' ' + (x.url || '')).toLowerCase().includes(s);
  if (cat === 'all' && !q) return out;
  const qk = cat === 'all' && q.length === 2 ? data.actions.find(a => initials(a.label) === s) : null;
  if (qk) add('Top hit', { t: 'action', name: qk.name, label: qk.label, sub: 'Quick key “' + s + '”', ic: 'bolt' });
  if (cat === 'all') { const c = convert(q) || zoneTime(q); if (c) add('Answer', { t: 'action', name: 'copy:' + c.ans, label: c.ans, sub: c.sub + c.ans + ' · Enter copies', ic: 'bolt' }); }
  let sm = q.match(/^note\s+(.{1,300})$/i); if (sm && cat === 'all') add('Notes', { t: 'action', name: 'note:' + sm[1], pre: 'Save note for this page:', param: sm[1], label: 'Save note', sub: 'Find it later by searching for its words', ic: 'star' });
  sm = q.match(/^scene\s+save\s+(.{1,30})$/i); if (sm && cat === 'all') add('Scenes', { t: 'action', name: 'scenesave:' + sm[1], pre: 'Save open tabs as scene', param: sm[1], label: 'Save scene', sub: 'Tabs in this pod', ic: 'bolt' });
  if (cat === 'all' && /^scene(\s|$)/i.test(q) && !/^scene\s+save/i.test(q)) { const w = q.slice(5).trim().toLowerCase(); (data.scenes || []).filter(x => !w || x.name.toLowerCase().includes(w)).forEach(x => add('Scenes', { t: 'action', name: 'sceneopen:' + x.name, label: x.name, sub: x.n + (x.n === 1 ? ' tab' : ' tabs') + ' · opens them all', ic: 'go' })); }
  sm = q.match(/^rule\s+(\S+)\s+(.{1,24})$/i); if (sm && cat === 'all') { const pod = (data.pods || []).find(p => p.name.toLowerCase().startsWith(sm[2].toLowerCase())); if (pod) add('Pod rules', { t: 'action', name: 'rule:' + sm[1].toLowerCase() + '|' + pod.id, pre: 'Always open ' + sm[1] + ' in', param: pod.name, label: 'Pod rule', sub: 'New tabs for this site go to that pod', ic: 'go' }); }
  sm = q.match(/^unrule\s+(\S+)$/i); if (sm && cat === 'all') add('Pod rules', { t: 'action', name: 'unrule:' + sm[1].toLowerCase(), label: 'Remove rule for ' + sm[1], sub: 'Pod rule', ic: 'bolt' });
  if (cat === 'all' && s.length > 1) (data.notes || []).filter(n => (n.text + ' ' + n.title).toLowerCase().includes(s)).slice(0, 4).forEach(n => add('Notes', { t: 'url', text: n.url, label: n.text, sub: n.title || n.url, ic: 'star' }));
  const PC = [['Red', '#e5484d'], ['Orange', '#f7971e'], ['Yellow', '#f5c542'], ['Green', '#30a46c'], ['Teal', '#0f9b8e'], ['Blue', '#3b6df6'], ['Purple', '#6d5dfc'], ['Pink', '#f2709c'], ['Gray', '#7a7a8c'], ['Graphite', '#4a4a55']];
  const dm = q.match(/^(?:delete|remove)\s+pods?$/i);
  if (dm && cat === 'all') (data.pods || []).forEach(p => add('Delete a pod', { t: 'action', name: 'poddelete:' + p.id, label: 'Delete “' + p.name + '”', sub: p.n + (p.n === 1 ? ' tab' : ' tabs') + ' · you will be asked to confirm', tag: p.id === data.activeSpace ? 'Current' : '', ic: 'bolt' }));
  const pm = q.match(/^(?:edit\s+)?pods?(?:\s+(.*))?$/i);
  if (pm && cat === 'all') {
    const rest = (pm[1] || '').trim(), rl = rest.toLowerCase(), cur = (data.pods || []).find(p => p.id === data.activeSpace), sc = 'This pod' + (cur ? ' · ' + cur.name : '');
    const fill = (f, label, sub2) => add(sc, { t: 'fill', fill: f, label, sub: sub2, ic: 'bolt' });
    let x;
    if (!rest) { fill('rename ', 'Rename…', 'Give this pod a new name'); fill('pod color ', 'Change colour…', 'Pick one of ten colours'); fill('pod icon ', 'Change icon…', 'An emoji or a letter'); fill('pod separate ', 'Separate logins…', 'Keep this pod’s cookies and logins apart'); fill('pod delete', 'Delete pod…', 'Asks before closing its tabs'); }
    else if (/^colou?r/.test(rl)) PC.filter(c2 => c2[0].toLowerCase().startsWith(rl.replace(/^colou?r\s*/, ''))).forEach(c2 => add(sc, { t: 'action', name: 'podcolor:' + c2[1], label: c2[0], sub: 'Set pod colour', dot: c2[1], ic: 'bolt' }));
    else if ((x = rest.match(/^icon\s+(\S{1,4})$/i))) add(sc, { t: 'action', name: 'podicon:' + x[1], pre: 'Use icon', param: x[1], label: 'Pod icon', sub: 'Shown instead of the colour dot', ic: 'bolt' });
    else if (/^icon/.test(rl)) add(sc, { t: 'info', label: 'Type an emoji or a letter after “pod icon”', sub: 'For example: pod icon 🚀', ic: 'bolt' });
    else if (/^(delete|remove)/.test(rl)) (data.pods || []).forEach(p => add('Delete a pod', { t: 'action', name: 'poddelete:' + p.id, label: 'Delete “' + p.name + '”', sub: p.n + (p.n === 1 ? ' tab' : ' tabs') + ' · you will be asked to confirm', tag: p.id === data.activeSpace ? 'Current' : '', ic: 'bolt' }));
    else if (/^(separate|logins)/.test(rl)) { add(sc, { t: 'action', name: 'podsep:on', label: 'Separate logins: on', sub: 'This pod gets its own cookies and logins', tag: cur && cur.sep ? 'Current' : '', ic: 'bolt' }); add(sc, { t: 'action', name: 'podsep:off', label: 'Separate logins: off', sub: 'Shares cookies and logins with Personal', tag: cur && !cur.sep ? 'Current' : '', ic: 'bolt' }); }
    else if ((x = rest.match(/^(?:rename|name)\s+(.{1,24})$/i))) add(sc, { t: 'action', name: 'renamepod:' + x[1], pre: 'Rename pod to', param: x[1], label: 'Rename', sub: 'Pod', ic: 'bolt' });
  }
  if (cat === 'pods' && !s) add('Pods', { t: 'fill', fill: 'pod ', label: 'Edit this pod…', sub: 'Rename, colour, icon, delete', ic: 'bolt' });
  const r = cat === 'all' ? calc(q) : null; if (r !== null) add('Answer', { t: 'action', name: 'copy:' + r, label: r, sub: q + ' · Enter copies the answer', ic: 'bolt' });
  if (q && cat === 'all') add(looksUrl(q) ? 'Top hit' : 'Suggestions', looksUrl(q) ? { t: 'url', text: q, label: q, sub: 'Open address', ic: 'go' } : { t: 'url', text: q, label: 'Search ' + data.engine + ' for “' + q + '”', sub: '', ic: 'search' });
  let m = q.match(/^(?:new pod|pod(?!\s+(?:colou?r|icon|delete|remove|separate|logins|rename|name)\b))\s+(.{1,24})$/i); if (m) add('Pods', { t: 'action', name: 'newpod:' + m[1], pre: 'Create pod', param: m[1], label: 'Create pod ' + m[1], sub: 'Gets its own logins and cookies', ic: 'bolt' });
  m = q.match(/^rename(?: this)?(?: pod)?(?: to)?\s+(.{1,24})$/i); if (m) add('Pods', { t: 'action', name: 'renamepod:' + m[1], pre: 'Rename pod to', param: m[1], label: 'Rename pod to ' + m[1], sub: 'Pod', ic: 'bolt' });
  (want('pods') ? data.pods || [] : []).filter(hit).slice(0, cat === 'all' ? lim('Pods', 3) : 40).forEach(p => add('Pods', { t: 'action', name: 'space:' + p.id, label: p.name, sub: p.n + (p.n === 1 ? ' tab' : ' tabs'), tag: p.id === data.activeSpace ? 'Current' : 'Switch', ic: 'go' }));
  (want('tabs') ? data.tabs : []).filter(hit).filter(t => cat !== 'tabs' || !chip || (chip === 'Favourites' ? t.kind === 'fav' : chip === 'Pinned' ? t.kind === 'pinned' : t.space === chip)).slice(0, cat === 'all' ? lim('Tabs', 3) : 60).forEach(t => add('Tabs', { t: 'tab', id: t.id, label: t.title || t.url, sub: t.url, tag: t.kind === 'fav' ? 'Favourite' : t.kind === 'pinned' ? 'Pinned · ' + t.space : t.space, fav: t.favicon, ic: 'go' }));
  (cat === 'all' ? data.bookmarks || [] : []).filter(b => s && hit(b)).slice(0, lim('Bookmarks', 3)).forEach(b => add('Bookmarks', { t: 'url', text: b.url, label: b.title || b.url, sub: b.url, ic: 'star' }));
  if (cat === 'all' && echoFor === q) echo.forEach(e => add('Inside your tabs', { t: 'echo', id: e.id, q, label: e.title || e.url, sub: e.snippet, tag: e.n + (e.n === 1 ? ' match' : ' matches'), fav: e.favicon, ic: 'search' }));
  if (s && cat === 'all') data.history.filter(h => hit(h) && !data.tabs.some(t => t.url === h.url)).slice(0, lim('History', 3)).forEach(h => add('History', { t: 'url', text: h.url, label: h.title || h.url, sub: h.url, ic: 'clock' }));
  (want('actions') ? data.actions : []).filter(a => !s || a.label.toLowerCase().includes(s)).filter(a => cat !== 'actions' || !chip || (chip === 'Shortcuts') === !!a.hint).slice(0, cat === 'all' ? lim('Actions', 3) : 60).forEach(a => add('Actions', { t: 'action', name: a.name, label: a.label, sub: 'Action', tag: a.hint, ic: 'bolt' }));
  if (cat === 'clip') (data.clips || []).filter(c => !s || c.toLowerCase().includes(s)).forEach(c => add('Clipboard', { t: 'action', name: 'copy:' + c.slice(0, 200), label: c.replace(/\s+/g, ' ').slice(0, 80), sub: 'Copy again', ic: 'bolt' }));
  if (want('actions') && s && 'clear search history'.startsWith(s.slice(0, 20)) && s.length > 1) add('Actions', { t: 'local', label: 'Clear search history', sub: 'Delete your recent Spotlight searches', ic: 'bolt' });
  const pf = q.match(/^(?:unfav\w*|unpin|favou?rites?|pinned)\s*(.*)$/i);
  if (pf && cat === 'all') data.tabs.filter(t => (t.kind === 'fav' || t.kind === 'pinned') && (!pf[1] || ((t.title || '') + t.url).toLowerCase().includes(pf[1].toLowerCase()))).slice(0, 8).forEach(t => add('Favourites and pinned', { t: 'action', name: 'unpin:' + t.id, pre: t.kind === 'fav' ? 'Remove from favourites:' : 'Unpin:', param: (t.title || t.url).slice(0, 40), label: 'Unpin', sub: 'Becomes a normal tab again', fav: t.favicon, ic: 'bolt' }));
  if (cat === 'clip' && !(data.clips || []).length) add('Clipboard', { t: 'info', label: 'Clipboard history is off or empty', sub: 'Turn it on in Settings → Extras', ic: 'bolt' });
  if (!out.length && (q || cat !== 'all')) add('', { t: 'info', label: q ? 'No results for “' + q + '”' : 'Nothing here yet', sub: '', ic: 'search' });
  out.forEach(o => { if (o.pre) o.sec = 'Top hit'; }); out.sort((x, y) => (y.pre ? 1 : 0) - (x.pre ? 1 : 0));
  ghost = '';
  if (cat === 'all' && s && !looksUrl(q) && !out.some(o => o.pre || o.sec === 'Answer' || o.sec === 'Top hit')) {
    const bare = o => (o.label || '').toLowerCase(), host = o => String(o.text || (o.t === 'tab' ? o.sub : '')).toLowerCase().replace(/^https?:\/\/(www\.)?/, '');
    const safe = o => o.sec !== 'Suggestions' && o.t !== 'info' && !/^(clear|delete|remove)/i.test(o.label || '');
    const i = out.findIndex(o => safe(o) && (bare(o).startsWith(s) || host(o).startsWith(s)));
    const top = i >= 0 ? out.splice(i, 1)[0] : out.splice(out.findIndex(o => o.sec === 'Suggestions'), 1)[0];
    if (i >= 0) ghost = (bare(top).startsWith(s) ? top.label : host(top)).slice(q.length);
    out.unshift({ ...top, sec: 'Top hit' });
  }
  return out;
}
function panel() {
  const c = CATS[cat], head = $('head'), bar = $('chips');
  head.hidden = !c; bar.hidden = true; bar.replaceChildren();
  if (!c) return;
  head.innerHTML = document.querySelector('#cats button[data-c="' + cat + '"]').innerHTML + '<b>' + c[0] + '</b><kbd>Ctrl ' + c[1] + '</kbd>';
  const names = cat === 'tabs' ? ['Favourites', 'Pinned', ...(data.pods || []).map(p => p.name)] : cat === 'actions' ? ['Shortcuts', 'Tools'] : [];
  bar.hidden = !names.length;
  names.forEach(n => { const b = document.createElement('button'); b.textContent = n; b.className = n === chip ? 'on' : ''; b.onclick = () => { chip = chip === n ? '' : n; sel = 0; render(); $('q').focus(); }; bar.append(b); });
}
function drawGhost() {
  const v = $('q').value, on = ghost && v && v === v.trim() && $('q').scrollWidth <= $('q').clientWidth;
  $('ghost').firstChild.textContent = on ? v : ''; $('ghost').lastChild.textContent = on ? ghost : '';
}
const still = () => document.body.classList.contains('fx-off') || matchMedia('(prefers-reduced-motion: reduce)').matches;
const SPRING = 'cubic-bezier(.22,1.15,.36,1)';
const glide = document.createElement('div'); glide.id = 'glide';
let last_ = null, lastCat = 'all';
// one highlight that slides between rows instead of blinking from one to the next
function slide(animate) {
  const r = rowEls[sel]; glide.hidden = !r; if (!r) { last_ = null; return; }
  const to = { transform: `translate(${r.offsetLeft}px,${r.offsetTop}px)`, width: r.offsetWidth + 'px', height: r.offsetHeight + 'px' };
  Object.assign(glide.style, to);
  if (animate && last_ && !still()) glide.animate([last_, to], { duration: 230, easing: SPRING });
  last_ = to;
}
let listW = 0;
new ResizeObserver(() => { const w = $('list').clientWidth; if (w === listW) return; listW = w; glide.getAnimations().forEach(a => a.cancel()); slide(false); }).observe($('list'));
function closeTabItem(it, el) {
  if (el.classList.contains('closing')) return;
  el.classList.add('closing'); sfx(520, 300, .05);
  setTimeout(() => { data.tabs = data.tabs.filter(t => t.id !== it.id); orca.send('closetab', it.id); render(); $('q').focus(); }, still() ? 0 : 160);
}
function render() {
  const from = $('bar').offsetHeight;
  draw();
  if (rowEls.length) $('list').prepend(glide);
  slide(true);
  if (still()) return;
  const to = $('bar').offsetHeight;
  // the pill grows and shrinks into the panel instead of jumping
  if (from && to && Math.abs(to - from) > 2) $('bar').animate([{ height: from + 'px' }, { height: to + 'px' }], { duration: 300, easing: SPRING });
  if (cat !== lastCat) $('list').animate([{ opacity: 0, transform: 'translateY(8px) scale(.985)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: SPRING });
  lastCat = cat;
}
function draw() {
  const wasEmpty = !rowEls.length; items = build($('q').value); rowEls = [];
  sel = Math.min(sel, Math.max(0, items.length - 1));
  let last = '';
  const grid = cat === 'tabs' || cat === 'pods' || cat === 'actions';
  cols = grid && items.every(i => i.t !== 'info') ? 5 : 1; $('list').classList.toggle('grid', cols > 1);
  $('list').replaceChildren(...items.flatMap((it, i) => {
    const rows = [];
    if (it.sec !== last) { last = it.sec; const h = document.createElement('div'); h.className = 'sec'; h.textContent = it.sec;
      if (cat === 'all' && ['Tabs', 'Pods', 'Actions', 'Bookmarks', 'History'].includes(it.sec)) { const m = document.createElement('a'), k = it.sec; m.textContent = more.has(k) ? 'Show Less' : 'Show More'; m.onclick = () => { more.has(k) ? more.delete(k) : more.add(k); render(); $('q').focus(); }; h.append(m); }
      if (it.sec !== 'Top hit' && !CATS[cat]) rows.push(h); }
    const d = document.createElement('div'); d.className = 'it' + (i === sel ? ' sel' : '') + (it.sec === 'Top hit' ? ' big' : '') + (wasEmpty ? ' enter' : ''); d.style.setProperty('--i', Math.min(i, 9));
    const ic = document.createElement('span'); ic.className = 'ic';
    if (it.dot) { ic.style.background = it.dot; ic.style.borderRadius = '50%'; } else if (it.fav) { const im = document.createElement('img'); im.src = it.fav; im.onerror = () => { im.insertAdjacentHTML('afterend', SVG.go); im.remove(); }; ic.append(im); } else ic.innerHTML = SVG[it.ic];
    if (it.t === 'tab') { const x = document.createElement('button'); x.className = 'kill'; x.title = 'Close tab'; x.innerHTML = '<svg viewBox="0 0 10 10"><path d="M2.5 2.5l5 5M7.5 2.5l-5 5"/></svg>'; x.onclick = e => { e.stopPropagation(); closeTabItem(it, d); }; ic.append(x); }
    const tx = document.createElement('div'); tx.className = 'tx';
    const b = document.createElement('b'); if (it.pre) { b.append(it.pre + ' '); const ch = document.createElement('span'); ch.className = 'chip'; ch.textContent = it.param; b.append(ch); } else hl(b, it.label);
    const sm = document.createElement('small'); sm.textContent = it.sub;
    tx.append(b, sm); d.append(ic, tx);
    if (it.tag) { const tg = document.createElement('span'); tg.className = 'tag'; tg.textContent = it.tag; d.append(tg); }
    const run = document.createElement('span'); run.className = 'run'; run.innerHTML = '<svg viewBox="0 0 24 24"><path d="M8 5l11 7-11 7z"/></svg>'; d.append(run);
    d.onmousemove = () => { if (sel !== i) { sel = i; mark(); } };
    d.onclick = () => choose(i);
    rowEls[i] = d; rows.push(d); return rows;
  }));
  $('hint').hidden = !items.length; $('bar').classList.toggle('open', items.length > 0);
  document.body.classList.toggle('open', items.length > 0); panel(); drawGhost();
  document.querySelectorAll('#cats button').forEach(b => b.classList.toggle('on', b.dataset.c === cat));
}
function mark() { rowEls.forEach((c, i) => c.classList.toggle('sel', i === sel)); slide(true); const c = rowEls[sel]; if (c) c.scrollIntoView({ block: 'nearest' }); }
function choose(i) {
  const it = items[i]; if (!it) return;
  if (it.t === 'url') orca.send('submit', { type: 'url', text: it.text, mode: data.mode });
  else if (it.t === 'echo') orca.send('submit', { type: 'echo', id: it.id, q: it.q });
  else if (it.t === 'tab') orca.send('submit', { type: 'tab', id: it.id });
  else orca.send('submit', { type: 'action', name: it.name });
}
$('q').oninput = () => {
  sel = 0; more.clear(); render(); clearTimeout(echoT);
  const v = $('q').value.trim();
  if (v.length >= 3 && !looksUrl(v)) echoT = setTimeout(() => orca.send('echo', v), 280); else { echo = []; echoFor = ''; }
};
$('q').onkeydown = e => {
  const n = Math.max(1, items.length);
  const step = d => { e.preventDefault(); sel = (sel + d + n * cols) % n; mark(); };
  if (e.key === 'ArrowDown') step(cols);
  else if (e.key === 'ArrowUp') step(-cols);
  else if (cols > 1 && e.key === 'ArrowRight' && e.target.selectionStart === e.target.value.length) step(1);
  else if (cols > 1 && e.key === 'ArrowLeft' && e.target.selectionStart === e.target.value.length && !e.target.value) step(-1);
  else if (ghost && (e.key === 'Tab' || (e.key === 'ArrowRight' && e.target.selectionStart === e.target.value.length))) { e.preventDefault(); e.target.value += ghost; e.target.oninput(); }
  else if ((e.altKey || e.ctrlKey) && /^[0-4]$/.test(e.key)) { e.preventDefault(); setCat(['all', 'tabs', 'pods', 'actions', 'clip'][+e.key]); }
  else if (e.key === 'Enter') choose(sel);
  else if (e.ctrlKey && e.key.toLowerCase() === 'w' && items[sel] && items[sel].t === 'tab') { e.preventDefault(); closeTabItem(items[sel], rowEls[sel]); }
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
orca.on('esc', () => { if ($('q').value) { $('q').value = ''; sel = 0; render(); } else closeAnim(); });
function setCat(c) { cat = c; chip = ''; $('q').placeholder = CATS[c] ? 'Search ' + CATS[c][0] : 'Spotlight Search'; sel = 0; render(); $('q').focus(); }
document.querySelectorAll('#cats button').forEach(b => { b.onclick = () => setCat(cat === b.dataset.c ? 'all' : b.dataset.c); });
const _choose = choose;
const FILL = { newspace: 'new pod ', podedit: 'pod ', poddeletepick: 'delete pod ' };
choose = function (i) { if (!items[i] || items[i].t === 'info') return; sfx(700, 520, .05);
  const f = items[i].t === 'fill' ? items[i].fill : items[i].t === 'action' ? FILL[items[i].name] : null;
  if (f) { $('q').value = f; sel = 0; render(); $('q').focus(); return; } if (items[i].t === 'local') { try { localStorage.removeItem('orcaRecent'); } catch {} $('q').value = ''; hist = -1; render(); return; } const v = $('q').value.trim(); if (v) { try { localStorage.setItem('orcaRecent', JSON.stringify([v, ...recents().filter(x => x !== v)].slice(0, 12))); } catch {} } _choose(i); };
$('q').addEventListener('keydown', e => {
  if (items.length || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') || ($('q').value && hist < 0)) return;
  const r = recents(); if (!r.length) return; e.preventDefault();
  hist = e.key === 'ArrowUp' ? Math.min(hist + 1, r.length - 1) : hist - 1;
  $('q').value = hist >= 0 ? r[hist] : ''; render();
}, true);
let AC; const sfx = (f1, f2, d = .07, v = .035) => { if (!data.sounds) return; try { AC = AC || new AudioContext(); const t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d + .03); o.connect(g).connect(AC.destination); o.start(); o.stop(t + d + .05); } catch {} };
// the circles split out of the pill only once the mouse really moves
let mx = null;
addEventListener('mousemove', e => { if (!mx) mx = [e.screenX, e.screenY]; else if (Math.hypot(e.screenX - mx[0], e.screenY - mx[1]) > 6) document.body.classList.add('peek'); });
orca.on('open', () => { mx = null; chip = ''; more.clear(); $('q').placeholder = 'Spotlight Search'; document.body.classList.remove('out', 'peek'); cat = 'all'; hist = -1; render(); const cur = (data.pods || []).find(p => p.id === data.activeSpace); $('podchip').textContent = cur && data.pods.length > 1 ? cur.name : ''; sfx(520, 780); });
function closeAnim() { sfx(560, 380, .06); document.body.classList.add('out'); setTimeout(() => orca.send('close'), 110); }
