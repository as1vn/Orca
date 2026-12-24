const $ = id => document.getElementById(id), els = new Map(), B = document.body, MAX = 3;
let active = null, hold = 0, open = false, perRow = 10;
const pic = (box, t) => {
  const letter = () => { box.textContent = (t.title[0] || '?').toUpperCase(); };
  if (!t.icon) return letter();
  const i = new Image(); i.src = t.icon; i.onerror = letter; box.replaceChildren(i);
};
function paint(t) { $('title').textContent = t.title; $('host').textContent = t.host || 'New tab'; pic($('art'), t); pic($('cart'), t); $('ctitle').textContent = t.title; }
const tile = (key, text, click) => { const d = document.createElement('div'); d.className = 't'; d.textContent = text; d.onclick = click; els.set(key, d); return d; };
function setMore(on) {
  open = on; B.classList.toggle('more', on);
  const n = $('more').children.length, rows = Math.min(3, Math.ceil(n / perRow));
  B.style.setProperty('--h', (on && n ? 104 + rows * 43 + 18 : 104) + 'px');
  orca.send('size', on && n ? 104 + rows * 43 + 58 : 144);
}
orca.on('tabs', s => {
  B.style.setProperty('--accent', s.accent); B.style.setProperty('--w', s.w + 'px');
  B.classList.toggle('lt', !s.dark); B.classList.toggle('calm', s.calm);
  const q = s.quick; if (q) { const b = k => document.querySelector(`[data-q="${k}"]`); b('back').disabled = !q.back; b('fwd').disabled = !q.fwd; b('star').classList.toggle('on', q.star); b('reload').classList.toggle('busy', q.loading); $('qpod').querySelector('i').style.background = q.pod.color; $('qpod').querySelector('b').textContent = q.pod.name; } B.classList.toggle('lite', s.lite);
  perRow = Math.max(4, Math.floor((s.w - 32) / 42));
  const keep = new Set(['+', '…']);
  s.tabs.forEach(t => {
    keep.add(t.id);
    let d = els.get(t.id);
    if (!d) {
      d = document.createElement('div'); d.className = 't'; els.set(t.id, d);
      d.onclick = () => orca.send('go', t.id);
      d.onmouseenter = () => paint(d._t); d.onmouseleave = () => active && paint(active);
    }
    d._t = t; d.classList.toggle('act', t.active); d.classList.toggle('snd', t.audible);
    const k = t.icon + t.title[0];
    if (d.dataset.k !== k) {
      d.dataset.k = k; const p = document.createElement('span'); pic(p, t);
      const x = document.createElement('i'); x.textContent = '×'; x.title = 'Close tab';
      x.onclick = e => { e.stopPropagation(); d.classList.add('gone'); setTimeout(() => orca.send('shut', t.id), 170); };
      d.replaceChildren(p.firstChild || p, x);
    }
    if (t.active) { active = t; paint(t); B.classList.toggle('snd', t.audible); B.classList.toggle('muted', t.muted); }
  });
  if (!els.has('+')) tile('+', '+', () => orca.send('new')).style.fontSize = '20px';
  if (!els.has('…')) { const d = tile('…', '···', () => setMore(!open)); d.classList.add('dots'); d.title = 'More tabs'; }
  for (const [k, d] of els) if (!keep.has(k)) { d.remove(); els.delete(k); }
  // three tabs in the bar (the current one always among them); the rest live behind the dots
  let vis = s.tabs.slice(0, MAX);
  const cur = s.tabs.find(t => t.active);
  if (cur && !vis.includes(cur)) vis[MAX - 1] = cur;
  const rest = s.tabs.filter(t => !vis.includes(t));
  const rowEls = [...vis.map(t => els.get(t.id)), ...(rest.length ? [els.get('…')] : []), els.get('+')];
  rowEls.forEach((d, i) => { if ($('row').children[i] !== d) $('row').insertBefore(d, $('row').children[i] || null); });
  if (!rest.length) els.get('…').remove();
  rest.forEach((t, i) => { const d = els.get(t.id); if ($('more').children[i] !== d) $('more').insertBefore(d, $('more').children[i] || null); });
  const dd = els.get('…'); if (dd) dd.title = rest.length + ' more tab' + (rest.length === 1 ? '' : 's');
  if (open && !rest.length) setMore(false);
  const now = s.dive ? s.dive.mins + 'm' : new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  $('time').textContent = now; $('ctime').textContent = now;
  B.classList.toggle('fx', !!s.dive); if (s.dive) B.style.setProperty('--fx', s.dive.frac);
  B.classList.toggle('dl', s.dl >= 0); if (s.dl >= 0) B.style.setProperty('--dl', s.dl);
  const md = s.media; B.classList.toggle('med', !!md); B.classList.toggle('pl', !!(md && md.playing));
  $('mprev').hidden = !(md && md.prev); $('mnext').hidden = !(md && md.next);
});
$('mp').onclick = () => orca.send('media', 'toggle'); $('mprev').onclick = () => orca.send('media', 'prev'); $('mnext').onclick = () => orca.send('media', 'next');
$('mute').onclick = () => active && orca.send('mute', active.id);
// drops in as a small capsule, then grows into the full bar as one shape
orca.on('show', s => {
  clearTimeout(hold);
  if (!s) { if (open) setMore(false); B.classList.remove('big'); hold = setTimeout(() => B.classList.remove('on'), 230); return; }
  const was = B.classList.contains('on'); requestAnimationFrame(() => B.classList.add('on'));
  if (s === 2) hold = setTimeout(() => B.classList.add('big'), was ? 0 : 170); else { if (open) setMore(false); B.classList.remove('big'); }
});
addEventListener('pointerdown', () => orca.send('refocus'));
addEventListener('wheel', e => { if (!open) $('row').scrollLeft += e.deltaY; });
document.querySelectorAll('[data-q]').forEach(b => { b.onclick = () => orca.send('q', b.dataset.q); });
