const role = location.hash.slice(1);
document.body.classList.add(role);
const $ = id => document.getElementById(id);
const MAX = '<svg viewBox="0 0 24 24"><rect x="5" y="5" width="14" height="14" rx="2.5"/></svg>';
const RESTORE = '<svg viewBox="0 0 24 24"><rect x="8" y="8" width="11" height="11" rx="2"/><path d="M5 15V7a2 2 0 0 1 2-2h8"/></svg>';
$('max').innerHTML = MAX;
if (role === 'cluster') {
  $('min').onclick = () => orca.send('min');
  $('max').onclick = () => orca.send('max');
  $('close').onclick = () => orca.send('close');
  orca.on('chrome', s => {
    $('cluster').classList.toggle('show', s.show !== false);
    if (s.dark !== undefined) document.body.classList.toggle('light', !s.dark);
    if (s.max !== undefined) { $('max').innerHTML = s.max ? RESTORE : MAX; $('max').title = s.max ? 'Restore' : 'Maximize'; }
  });
} else if (role === 'island') {
  const SV = {
    search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6"/><path d="M20 20l-4-4"/></svg>',
    go: '<svg viewBox="0 0 24 24"><path d="M7 17L17 7M9 7h8v8"/></svg>',
    clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/></svg>',
    bolt: '<svg viewBox="0 0 24 24"><path d="M13 3L5 14h6l-1 7 8-11h-6z"/></svg>',
  };
  const isl = $('island');
  let open = false, data = null, items = [], sel = 0, base = {}, flashT = 0;
  const looksUrl = s => /^[a-z][a-z0-9+.-]*:\/\//i.test(s) || /^localhost(:\d+)?(\/|$)/.test(s) || /^[^\s]+\.[a-z]{2,}(:\d+)?(\/\S*)?$/i.test(s);
  const build = raw => {
    const q = raw.trim(), s = q.toLowerCase(), out = [];
    if (q) out.push(looksUrl(q) ? { t: 'url', text: q, label: q, sub: 'Open address', ic: 'go' } : { t: 'url', text: q, label: q, sub: 'Search ' + data.engine, ic: 'search' });
    const hit = x => !s || ((x.title || '') + ' ' + x.url).toLowerCase().includes(s);
    data.tabs.filter(hit).slice(0, 6).forEach(t => out.push({ t: 'tab', id: t.id, label: t.title || t.url, sub: t.url, tag: t.space, fav: t.favicon, ic: 'go' }));
    if (s) data.history.filter(h => hit(h) && !data.tabs.some(t => t.url === h.url)).slice(0, 4).forEach(h => out.push({ t: 'url', text: h.url, label: h.title || h.url, sub: h.url, ic: 'clock' }));
    data.actions.filter(a => !s || a.label.toLowerCase().includes(s)).slice(0, s ? 3 : 4).forEach(a => out.push({ t: 'action', name: a.name, label: a.label, sub: 'Action', tag: a.hint, ic: 'bolt' }));
    return out;
  };
  const render = () => {
    items = build($('iq').value);
    sel = Math.min(sel, Math.max(0, items.length - 1));
    $('ilist').replaceChildren(...items.map((it, i) => {
      const d = document.createElement('div'); d.className = 'it' + (i === sel ? ' sel' : ''); d.style.setProperty('--i', Math.min(i, 9));
      const ic = document.createElement('span'); ic.className = 'ic';
      if (it.fav) { const im = document.createElement('img'); im.src = it.fav; im.onerror = () => { ic.innerHTML = SV.go; }; ic.append(im); } else ic.innerHTML = SV[it.ic];
      const tx = document.createElement('div'); tx.className = 'tx';
      const b = document.createElement('b'); b.textContent = it.label;
      const sm = document.createElement('small'); sm.textContent = it.sub; tx.append(b, sm); d.append(ic, tx);
      if (it.tag) { const tg = document.createElement('span'); tg.className = 'tag'; tg.textContent = it.tag; d.append(tg); }
      d.onmousemove = () => { if (sel !== i) { sel = i; mark(); } };
      d.onmousedown = e => { e.preventDefault(); choose(i, e.altKey); };
      return d;
    }));
  };
  const mark = () => { [...$('ilist').children].forEach((c, i) => c.classList.toggle('sel', i === sel)); const c = $('ilist').children[sel]; if (c) c.scrollIntoView({ block: 'nearest' }); };
  const choose = (i, newTab) => {
    const it = items[i]; if (!it) return;
    if (it.t === 'url') orca.send('isubmit', { type: 'url', text: it.text, newTab: !!newTab });
    else if (it.t === 'tab') orca.send('isubmit', { type: 'tab', id: it.id });
    else orca.send('isubmit', { type: 'action', name: it.name });
  };
  const paint = () => {
    if (flashT) return;
    const s = base;
    $('itext').textContent = s.text || 'Search or enter address';
    $('itext').classList.toggle('ph', !s.text);
    $('ilock').classList.toggle('bad', !!s.web && !s.secure);
    isl.classList.toggle('web', !!s.web);
    isl.classList.toggle('loading', !!s.loading);
    isl.classList.toggle('blk', (s.blocked || 0) > 0);
    $('iblockn').textContent = (s.blocked || 0) > 99 ? '99+' : (s.blocked || 0);
    $('iback').classList.toggle('off', !s.canBack);
    $('ifwd').classList.toggle('off', !s.canFwd);
  };
  const flash = msg => {
    clearTimeout(flashT); $('itext').textContent = msg; $('itext').classList.remove('ph'); $('itext').classList.add('ok');
    flashT = setTimeout(() => { flashT = 0; $('itext').classList.remove('ok'); paint(); }, 1300);
  };
  $('ibody').onclick = () => { if (!open) orca.send('expand'); };
  $('ibody').oncontextmenu = e => { e.preventDefault(); orca.send('ictx'); };
  $('iback').onclick = () => orca.send('nav', 'back');
  $('ifwd').onclick = () => orca.send('nav', 'fwd');
  $('ireload').onclick = () => orca.send('nav', 'reload');
  $('istar').onclick = () => orca.send('star');
  $('ireader').onclick = () => orca.send('reader');
  $('icopy').onclick = () => orca.send('copy');
  $('backdrop').onmousedown = () => orca.send('collapse');
  $('iq').oninput = () => { sel = 0; render(); };
  $('iq').onkeydown = e => {
    const n = Math.max(1, items.length);
    if (e.key === 'ArrowDown') { e.preventDefault(); sel = (sel + 1) % n; mark(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); sel = (sel - 1 + n) % n; mark(); }
    else if (e.key === 'Enter') choose(sel, e.altKey || e.metaKey);
    else if (e.key === 'Escape') orca.send('collapse');
  };
  orca.on('island', s => {
    if (s.dark !== undefined) document.body.classList.toggle('light', !s.dark);
    if (s.show !== undefined && !open) isl.classList.toggle('show', s.show);
    if (s.flash) return flash(s.flash);
    if (s.text !== undefined) { base = Object.assign(base, s); paint(); }
    if (s.starred !== undefined) $('istar').classList.toggle('on', s.starred);
  });
  orca.on('expand', d => {
    data = d; open = true; document.body.classList.toggle('light', !d.dark);
    document.documentElement.style.setProperty('--cx', d.cx + 'px');
    isl.classList.add('open', 'show'); document.body.classList.add('isopen');
    $('iq').value = d.text || ''; sel = 0; render(); $('iq').focus(); $('iq').select();
  });
  orca.on('collapse', () => {
    open = false; isl.classList.remove('open'); document.body.classList.remove('isopen');
    $('iq').blur(); setTimeout(() => { if (!open) document.documentElement.style.removeProperty('--cx'); }, 220);
  });
} else {
  // the strip is a native drag region; this is a fallback if the OS ignores it
  const st = $('strip');
  st.addEventListener('pointerdown', e => { st.setPointerCapture(e.pointerId); orca.send('dragstart'); });
  const end = () => orca.send('dragend');
  st.addEventListener('pointerup', end);
  st.addEventListener('pointercancel', end);
  st.addEventListener('dblclick', () => orca.send('max'));
}
