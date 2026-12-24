const $ = id => document.getElementById(id), B = document.body, COLORS = ['#3b6df6', '#8b5cf6', '#ec4899', '#f59e0b', '#10b981', '#06b6d4'];
const ITEM = 44, GAP = 8, PAD = 12, T = 64;
let st = null, els = [], key = '', color = COLORS[0];
const vert = () => st.side !== 'bottom', base = i => PAD + i * (ITEM + GAP) + ITEM / 2;
// Mac-style magnification: m is the pointer along the dock, null = at rest
function layout(m) {
  const sc = els.map((_, i) => m == null ? 1 : 1 + .55 * Math.pow(Math.cos(Math.min(1, Math.abs(m - base(i)) / 100) * Math.PI / 2), 2));
  const total = sc.reduce((a, s) => a + ITEM * s, 0) + GAP * (els.length - 1);
  let p = PAD + (els.length * ITEM + GAP * (els.length - 1) - total) / 2;
  els.forEach((d, i) => {
    const z = ITEM * sc[i], c = p + z / 2, near = (T - ITEM) / 2 + z / 2, cross = st.side === 'left' ? near : T - near;
    p += z + GAP; d._c = c; d._z = z;
    d.style.transform = (vert() ? `translate(${cross}px,${c}px)` : `translate(${c}px,${cross}px)`) + ` scale(${sc[i]})`;
  });
}
function tip(i) {
  const t = $('tip'), d = els[i], r = $('dock').getBoundingClientRect(), gap = 8 + T + 16 + (d._z - ITEM);
  t.style.cssText = ''; t.replaceChildren(); const nm = document.createElement('b'); nm.textContent = d._name; t.append(nm);
  if (d._id) { const h = document.createElement('small'); h.textContent = 'Right-click for options'; t.append(h); }
  t.style.maxWidth = (st.side === 'bottom' ? 280 : Math.max(90, innerWidth - gap - 12)) + 'px';
  if (st.side === 'left') { t.style.left = gap + 'px'; t.style.top = r.top + d._c + 'px'; t.style.transform = 'translateY(-50%)'; }
  else if (st.side === 'right') { t.style.right = gap + 'px'; t.style.top = r.top + d._c + 'px'; t.style.transform = 'translateY(-50%)'; }
  else { t.style.bottom = gap + 'px'; t.style.left = r.left + d._c + 'px'; t.style.transform = 'translateX(-50%)'; }
  t.classList.add('on');
}
$('dock').onmousemove = e => {
  const r = $('dock').getBoundingClientRect(), m = vert() ? e.clientY - r.top : e.clientX - r.left;
  layout(m); let best = 0; els.forEach((_, i) => { if (Math.abs(m - base(i)) < Math.abs(m - base(best))) best = i; }); tip(best);
};
$('dock').onmouseleave = () => { if (st) layout(null); $('tip').classList.remove('on'); };
orca.on('dock', s => {
  st = s; B.classList.toggle('lt', !s.dark); B.classList.toggle('calm', s.calm); B.classList.toggle('lite', s.lite); B.classList.toggle('mk', s.creating);
  B.classList.toggle('l', s.side === 'left'); B.classList.toggle('r', s.side === 'right'); B.classList.toggle('b', s.side === 'bottom');
  B.style.setProperty('--len', s.len + 'px');
  B.classList.toggle('mo', !!s.moreOpen);
  const more = s.more || [], k = s.pods.concat(more).map(p => [p.id, p.name, p.color, p.icon, p.n, p.active].join('|')).join(';') + '#' + s.pods.length;
  if (k !== key) {
    key = k;
    els = s.pods.map(p => {
      const d = document.createElement('div'); d.className = 'p' + (p.active ? ' act' : ''); d.style.background = p.color; d._name = p.name; d._id = p.id; d.oncontextmenu = e => { e.preventDefault(); orca.send('podmenu', p.id); };
      d.textContent = p.icon || (p.name[0] || 'P').toUpperCase();
      if (p.n) { const n = document.createElement('small'); n.textContent = p.n; d.append(n); }
      d.onclick = () => orca.send('pod', p.id); return d;
    });
    if (more.length) { const mb = document.createElement('div'); mb.className = 'p more'; mb.textContent = '···'; mb._name = more.length + ' more pod' + (more.length > 1 ? 's' : ''); mb.onclick = () => orca.send('more'); els.push(mb); }
    const add = document.createElement('div'); add.className = 'p add'; add.textContent = '+'; add._name = 'New pod';
    add.onclick = () => { orca.send('create'); setTimeout(() => $('in').focus(), 80); }; els.push(add);
    $('items').replaceChildren(...els);
    $('strip').replaceChildren(...s.pods.map(p => { const i = document.createElement('i'); i.style.background = p.color; i.title = p.name; i.oncontextmenu = e => { e.preventDefault(); orca.send('podmenu', p.id); }; if (p.active) i.className = 'act'; i.onclick = () => orca.send('pod', p.id); return i; }), ...(more.length ? [Object.assign(document.createElement('i'), { className: 'dim', title: more.length + ' more' })] : []));
    $('list').replaceChildren(...more.map(p => {
      const r = document.createElement('div'); r.className = 'r' + (p.active ? ' act' : '');
      const dot = document.createElement('i'); dot.style.background = p.color; dot.textContent = p.icon || (p.name[0] || 'P').toUpperCase();
      const nm = document.createElement('b'); nm.textContent = p.name; const ct = document.createElement('small'); ct.textContent = p.n ? p.n + (p.n > 1 ? ' tabs' : ' tab') : '';
      r.append(dot, nm, ct); r.onclick = () => orca.send('pod', p.id); r.oncontextmenu = e => { e.preventDefault(); orca.send('podmenu', p.id); }; return r;
    }));
  }
  layout(null);
});
$('sw').replaceChildren(...COLORS.map((c, i) => { const e = document.createElement('i'); e.style.background = c; if (!i) e.className = 'on'; e.onclick = () => { color = c; [...$('sw').children].forEach(x => x.className = x === e ? 'on' : ''); B.style.setProperty('--c', c); }; return e; }));
function make() { const name = $('in').value.trim(); if (!name) return $('in').focus(); orca.send('make', { name, color }); $('in').value = ''; }
$('go').onclick = make;
$('in').onkeydown = e => { if (e.key === 'Enter') make(); else if (e.key === 'Escape') { $('in').value = ''; orca.send('done'); } };
orca.on('show', s => { B.classList.toggle('s1', s === 1); B.classList.toggle('s2', s === 2); if (s !== 2) $('tip').classList.remove('on'); });
