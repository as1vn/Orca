const $ = id => document.getElementById(id), els = new Map();
let current = '';
function make(key, label, click) {
  const d = document.createElement('div'); d.className = 't'; d.onclick = click;
  d.onmouseenter = () => { $('cap').textContent = d.dataset.title || label; };
  d.onmouseleave = () => { $('cap').textContent = current; };
  return d;
}
orca.on('tabs', s => {
  document.body.style.setProperty('--accent', s.accent);
  document.body.classList.toggle('calm', s.calm);
  const keep = new Set(['+']);
  s.tabs.forEach(t => {
    keep.add(t.id);
    let d = els.get(t.id);
    if (!d) { d = make(t.id, t.title, () => orca.send('go', t.id)); els.set(t.id, d); }
    d.dataset.title = t.title; d.classList.toggle('act', t.active); d.classList.toggle('snd', t.audible);
    if (d.dataset.icon !== t.icon + t.title[0]) {
      d.dataset.icon = t.icon + t.title[0];
      const letter = () => { const b = document.createElement('b'); b.textContent = (t.title[0] || '?').toUpperCase(); return b; };
      let pic = letter();
      if (t.icon) { pic = new Image(); pic.src = t.icon; pic.onerror = () => pic.replaceWith(letter()); }
      const x = document.createElement('i'); x.textContent = '×'; x.title = 'Close tab';
      x.onclick = e => { e.stopPropagation(); d.classList.add('gone'); setTimeout(() => orca.send('shut', t.id), 170); };
      d.replaceChildren(pic, x);
    }
    if (t.active) {
      current = t.title; $('title').textContent = t.title; $('host').textContent = t.host || 'New tab';
      const art = $('art'), key = t.icon + t.title[0];
      if (art.dataset.k !== key) { art.dataset.k = key; if (t.icon) { const i = new Image(); i.src = t.icon; art.replaceChildren(i); } else art.textContent = (t.title[0] || '?').toUpperCase(); }
    }
  });
  if (!els.has('+')) { const d = make('+', 'New tab', () => orca.send('new')); d.textContent = '+'; d.style.fontSize = '19px'; els.set('+', d); }
  for (const [k, d] of els) if (!keep.has(k)) { d.remove(); els.delete(k); }
  [...s.tabs.map(t => els.get(t.id)), els.get('+')].forEach((d, i) => { d.style.setProperty('--i', Math.min(i, 12)); if ($('row').children[i] !== d) $('row').insertBefore(d, $('row').children[i] || null); });
  $('cap').textContent = current;
  $('time').textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
});
orca.on('show', on => requestAnimationFrame(() => document.body.classList.toggle('on', on)));
addEventListener('wheel', e => { $('row').scrollLeft += e.deltaY; });
