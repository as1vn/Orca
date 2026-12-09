const $ = id => document.getElementById(id);
const PEEK = location.hash === '#peek';
if (PEEK) { document.documentElement.classList.add('peek'); document.body.classList.add('peek'); }
const PRESETS = ['#6d5dfc', '#0f9b8e', '#f2709c', '#2193b0', '#7a7a8c', '#f7971e', '#e5484d', '#30a46c', '#4a4a55'];
const EMOJI = ['🏠', '💼', '🎓', '🎮', '🎵', '🎬', '📚', '💡', '🧪', '🛒', '✈️', '🍳', '💬', '📈', '🎨', '🧠', '🌊', '🐋', '⚡', '🔥', '🌿', '⭐', '🔒', '🛠️'];
const act = (...a) => orca.act(...a);
const fill = (id, nodes) => $(id).replaceChildren(...nodes);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const ICON = {
  lock: '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
  search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6"/><path d="M20 20l-4-4"/></svg>',
  x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  spk: '<svg viewBox="0 0 24 24"><path d="M11 5L6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/></svg>',
  mute: '<svg viewBox="0 0 24 24"><path d="M11 5L6 9H3v6h3l5 4z"/><path d="M22 9l-6 6M16 9l6 6"/></svg>',
  back: '<svg viewBox="0 0 24 24"><path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/></svg>',
};
const seen = new Set();
let S = null, edit = null, picker = null, toastT = 0, lastSpace = null;

const special = u => /\/newtab\.html$/.test(u || '') ? 'new' : (/\/ui\/(settings|history|downloads|bookmarks|orcword)\.html/.exec(u || '') || [])[1] || null;
const host = u => { try { const x = new URL(u); return x.protocol === 'file:' ? '' : x.hostname.replace(/^www\./, ''); } catch { return ''; } };
const hue = s => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
const ago = t => { const m = Math.max(1, Math.round((Date.now() - t) / 60000)); return m < 60 ? m + 'm' : m < 1440 ? Math.round(m / 60) + 'h' : Math.round(m / 1440) + 'd'; };
const btn = (cls, svg, fn, title) => { const b = el('button', cls); b.innerHTML = svg; if (title) b.title = title; b.onclick = e => { e.stopPropagation(); fn(); }; return b; };
function setBg(hex) { const g = gradFrom(hex); $('bg').style.setProperty('--c0', g[0]); $('bg').style.setProperty('--c1', g[1]); }

function ico(t) {
  const w = el('span', 'ico'), sp = special(t.url), key = host(t.url) || t.title || 'x';
  const letter = () => {
    const l = el('span', 'letter', sp === 'settings' ? '⚙' : sp === 'history' ? '🕘' : sp === 'downloads' ? '⬇' : sp === 'bookmarks' ? '★' : sp === 'orcword' ? '🔑' : sp === 'new' ? '✦' : key[0].toUpperCase());
    l.style.background = sp ? 'rgba(128,128,128,.55)' : `hsl(${hue(key)} 55% 46%)`;
    return l;
  };
  if (t.favicon && !sp) { const i = el('img'); i.src = t.favicon; i.onerror = () => i.replaceWith(letter()); w.append(i); }
  else w.append(letter());
  return w;
}

function tabRow(t, compact) {
  const live = S.live[t.id] || {};
  const d = el('div', 'tab' + (compact ? ' fav' : '') + (t.kind === 'pinned' ? ' pin' : '') + (t.id === S.activeTab ? ' active' : '') +
    (S.split && S.split.includes(t.id) ? ' split' : '') + (live.loading ? ' loading' : '') +
    (!S.live[t.id] && t.kind !== 'tab' ? ' asleep' : '') + (compact && (live.audible || live.muted) ? ' aud' : ''));
  if (!seen.has(t.id)) { seen.add(t.id); d.classList.add('enter'); }
  if (closing.has(t.id)) d.classList.add('closing');
  d.title = (t.title || '') + (t.url && !special(t.url) ? '\n' + t.url : '');
  const lim = (S.settings.archiveHours || 0) * 36e5;
  if (lim && t.kind === 'tab' && !special(t.url) && t.id !== S.activeTab && !t.keep) {
    const age = Math.min(1, Math.max(0, (Date.now() - (t.lastActive || Date.now())) / lim));
    if (age > 0.03) { d.classList.add('tide'); d.style.setProperty('--age', age.toFixed(3)); d.title += '\nArchives in ' + Math.max(1, Math.round(lim * (1 - age) / 6e4)) + ' min'; }
  }
  d.append(ico(t));
  if (!compact) {
    d.append(el('span', 't', t.title || 'New Tab'));
    if (live.audible || live.muted) d.append(btn('aud', live.muted ? ICON.mute : ICON.spk, () => act('mute', t.id), live.muted ? 'Unmute' : 'Mute'));
    if (t.kind !== 'tab' && t.pinUrl && t.url !== t.pinUrl && S.live[t.id]) d.append(btn('rst', ICON.back, () => act('resetpin', t.id), 'Back to pinned page'));
    d.append(btn('x', ICON.x, () => closeAnim(t.id, d), t.kind === 'tab' ? 'Close' : 'Unload'));
  }
  d.draggable = true;
  d.ondragstart = e => e.dataTransfer.setData('text/orca-tab', t.id);
  d.ondragover = e => { e.preventDefault(); e.stopPropagation(); d.classList.add('over'); };
  d.ondragleave = () => d.classList.remove('over');
  d.ondrop = e => { e.preventDefault(); e.stopPropagation(); d.classList.remove('over'); act('reorder', e.dataTransfer.getData('text/orca-tab'), t.id); };
  d.onclick = () => act('activate', t.id);
  d.onauxclick = e => { if (e.button === 1) closeAnim(t.id, d); };
  d.oncontextmenu = e => { e.preventDefault(); openMenu(e, 'tabMenu', t.id); };
  return d;
}
[['tabs', 'tab'], ['pinned', 'pinned'], ['favs', 'fav']].forEach(([id, kind]) => {
  $(id).ondragover = e => e.preventDefault();
  $(id).ondrop = e => { e.preventDefault(); act('reorder', e.dataTransfer.getData('text/orca-tab'), null, kind); };
});

// ---------- space panel (lives inside the sidebar so it can never hide behind a page) ----------
PRESETS.forEach(c => {
  const b = el('button'); b.style.background = c;
  b.onclick = () => { if (!edit) return; edit.color = c; picker.set(c); setBg(c); };
  $('spPresets').append(b);
});
EMOJI.forEach(e => { const b = el('button', '', e); b.onclick = () => { $('spIcon').value = e; }; $('spIcons').append(b); });
function openSpacePanel(id) {
  if (!S) return;
  const sp = id && S.spaces.find(s => s.id === id);
  edit = { id: id || null, color: sp ? sp.color : PRESETS[S.spaces.length % PRESETS.length] };
  $('spTitle').textContent = sp ? 'Edit pod' : 'New pod';
  $('spName').value = sp ? sp.name : '';
  $('spIcon').value = sp ? (sp.icon || '') : '';
  $('spSep').checked = sp ? !!(sp.profile && sp.profile !== 'default') : true;
  $('spacePanel').classList.remove('hidden');
  if (!picker) picker = createPicker($('spPicker'), edit.color, c => { if (edit) { edit.color = c; setBg(c); } });
  picker.set(edit.color); setBg(edit.color);
  $('spName').focus(); $('spName').select();
}
function closeSpacePanel() { edit = null; $('spacePanel').classList.add('hidden'); render(); }
function saveSpacePanel() {
  if (!edit) return;
  const name = $('spName').value.trim() || 'Pod', icon = $('spIcon').value.trim();
  const sep = $('spSep').checked;
  if (edit.id) act('editspace', edit.id, name, edit.color, icon, sep); else act('newspace', name, edit.color, icon, sep);
  closeSpacePanel();
}
$('spSave').onclick = saveSpacePanel;
$('spCancel').onclick = closeSpacePanel;
$('spName').onkeydown = e => { if (e.key === 'Enter') saveSpacePanel(); if (e.key === 'Escape') closeSpacePanel(); };

let renaming = null;
const FOLD = {
  c: '<svg viewBox="0 0 24 24"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>',
  o: '<svg viewBox="0 0 24 24"><path d="M3 8V7a2 2 0 0 1 2-2h4l2 2h6a2 2 0 0 1 2 2v1M3 8h18l-2 9a2 2 0 0 1-2 1.5H5a2 2 0 0 1-2-2z"/></svg>',
};
function folderRow(f, count) {
  const d = el('div', 'tab fold');
  const ic = el('span', 'ico fico'); ic.innerHTML = f.open === false ? FOLD.c : FOLD.o; d.append(ic);
  if (renaming === f.id) {
    const i = el('input', 'finput'); i.value = f.name; i.spellcheck = false;
    const done = ok => { if (renaming !== f.id) return; renaming = null; if (ok && i.value.trim()) act('folderRename', f.id, i.value.trim()); render(); };
    i.onkeydown = e => { if (e.key === 'Enter') done(true); if (e.key === 'Escape') done(false); e.stopPropagation(); };
    i.onblur = () => done(true); i.onclick = e => e.stopPropagation();
    d.append(i); setTimeout(() => { i.focus(); i.select(); }, 0);
  } else d.append(el('span', 't', f.name), el('small', '', count || ''));
  d.onclick = () => act('folderToggle', f.id);
  d.oncontextmenu = e => { e.preventDefault(); openMenu(e, 'folderMenu', f.id); };
  d.ondragover = e => { e.preventDefault(); e.stopPropagation(); d.classList.add('over'); };
  d.ondragleave = () => d.classList.remove('over');
  d.ondrop = e => { e.preventDefault(); e.stopPropagation(); d.classList.remove('over'); act('folderAdd', e.dataTransfer.getData('text/orca-tab'), f.id); };
  return d;
}
function splitChip(a, b) {
  const row = el('div', 'tab splitrow');
  [a, b].forEach(t => {
    const c = el('span', 'chip' + (t.id === S.activeTab ? ' active' : ''));
    c.append(ico(t), el('span', 't', t.title || 'New Tab'));
    c.onclick = () => act('activate', t.id);
    c.oncontextmenu = e => { e.preventDefault(); openMenu(e, 'tabMenu', t.id); };
    row.append(c);
  });
  return row;
}
function section(kind, sp) {
  const tabs = S.tabs.filter(t => t.kind === kind && t.spaceId === sp.id);
  const folders = (S.folders || []).filter(f => f.spaceId === sp.id && f.kind === kind);
  const out = [], doneF = new Set();
  const pair = S.split ? S.split.map(id => tabs.find(t => t.id === id)).filter(Boolean) : [];
  let pairDone = false;
  for (const t of tabs) {
    const f = t.folderId && folders.find(x => x.id === t.folderId);
    if (f) {
      if (doneF.has(f.id)) continue;
      doneF.add(f.id);
      const kids = tabs.filter(x => x.folderId === f.id);
      out.push(folderRow(f, kids.length));
      if (f.open !== false) kids.forEach(k => { const r = tabRow(k); r.classList.add('child'); out.push(r); });
      continue;
    }
    if (pair.length === 2 && pair.includes(t)) { if (!pairDone) { pairDone = true; out.push(splitChip(pair[0], pair[1])); } continue; }
    out.push(tabRow(t));
  }
  folders.filter(f => !doneF.has(f.id)).forEach(f => out.push(folderRow(f, 0)));
  return out;
}
const addBtn = el('button', 'add', '+');
addBtn.title = 'New pod';
addBtn.onclick = () => (edit ? closeSpacePanel() : openSpacePanel(null));
const trenchBtn = el('button', 'add trench', '🌑');
trenchBtn.title = 'New Deep Trench (secret pod)';
trenchBtn.onclick = () => act('newtrench');

function render() {
  if (!S) return;
  const st = S.settings;
  const light = st.theme === 'light' || (st.theme === 'system' && !matchMedia('(prefers-color-scheme: dark)').matches);
  document.body.classList.toggle('light', light);
  document.body.classList.toggle('compact', st.compactTabs);
  document.body.classList.toggle('showx', st.alwaysShowClose);
  ['full', 'balanced', 'off'].forEach(m => document.body.classList.toggle('fx-' + m, (st.effects || 'balanced') === m));
  document.body.classList.toggle('og', st.oceanGlass !== false && st.effects !== 'off');
  document.documentElement.style.setProperty('--sw', st.sidebarWidth + 'px');
  $('sidebar').classList.toggle('closed', !PEEK && !S.sidebar);
  $('showSide').classList.toggle('hidden', PEEK || S.sidebar);
  $('hide').title = PEEK ? 'Dock sidebar (Ctrl+B)' : 'Auto-hide sidebar (Ctrl+B)';
  const island = !PEEK && st.urlStyle === 'island' && false;
  document.body.classList.toggle('island', island);
  document.body.classList.toggle('island-ov', st.urlStyle === 'island');
  const pill = $('urlpill');
  if (island && pill.parentElement !== document.body) document.body.append(pill);
  else if (!island && pill.parentElement === document.body) $('favs').before(pill);
  if (island) document.documentElement.style.setProperty('--ix', (st.sidebarWidth + innerWidth) / 2 + 'px');

  const sp = S.spaces.find(s => s.id === S.activeSpace) || S.spaces[0];
  if (!edit) setBg(st.appColor || sp.color);
  if (lastSpace && lastSpace !== sp.id) ['pinned', 'tabs'].forEach(id => { const n = $(id); n.classList.remove('swap'); void n.offsetWidth; n.classList.add('swap'); });
  lastSpace = sp.id;

  const at = S.tabs.find(t => t.id === S.activeTab);
  const live = S.live[S.activeTab] || {};
  $('back').disabled = !live.canBack;
  $('fwd').disabled = !live.canForward;
  $('progress').classList.toggle('on', !!live.loading);
  $('splitbar').classList.toggle('hidden', !S.split);
  $('divebar').classList.toggle('hidden', !S.dive);
  $('dl').classList.toggle('busy', S.dlBusy > 0); $('menu').classList.toggle('busy', S.dlBusy > 0);
  $('shield').classList.toggle('hidden', !S.adSite || S.adSite === 'none'); $('shield').classList.toggle('paused', S.adSite !== 'on'); $('shieldN').textContent = S.blocked > 0 ? (S.blocked > 99 ? '99+' : S.blocked) : '';

  const kind = at ? special(at.url) : null;
  const full = !at || kind === 'new' ? '' : kind ? 'orca://' + kind : at.url;
  const label = kind && kind !== 'new' ? 'orca://' + kind : (host(full) || full);
  $('urltext').textContent = label || 'Search or enter address';
  $('urltext').classList.toggle('ph', !label);
  $('lock').innerHTML = full.startsWith('https:') ? ICON.lock : ICON.search;
  $('copyurl').classList.toggle('hidden', !full || !!kind);
  $('readerurl').classList.toggle('hidden', !full || !!kind);
  $('starurl').classList.toggle('hidden', !full || !!kind); $('starurl').classList.toggle('on', !!S.starred);

  const pinned = section('pinned', sp);
  $('pinHead').classList.toggle('hidden', !pinned.length);
  fill('favs', S.tabs.filter(t => t.kind === 'fav' && t.spaceId === sp.id).map(t => tabRow(t, true)));
  fill('pinned', pinned);
  const rows = section('tab', sp);
  fill('tabs', rows.length ? rows : [el('div', 'empty', 'No tabs here · Ctrl+T')]);
  const a = $('tabs').querySelector('.active'); if (a) a.scrollIntoView({ block: 'nearest' });

  const arc = S.archive.filter(x => x.spaceId === sp.id);
  $('archive').classList.toggle('hidden', !arc.length);
  $('archiveSum').textContent = `Archive · ${arc.length}`;
  fill('archiveList', arc.map(x => {
    const d = el('div', 'tab');
    d.append(ico(x), el('span', 't', x.title || x.url), el('small', '', ago(x.at)));
    d.onclick = () => act('restore', x.id);
    return d;
  }));

  $('spaceName').textContent = (sp.icon ? sp.icon + '  ' : '') + sp.name + (sp.secret ? '  ·  secret' : '');
  const MAXP = 4, extra = S.spaces.slice(MAXP), moreOn = extra.some(s => s.id === sp.id);
  closeMore();
  if (extra.length) {
    moreBtn.className = 'dot more' + (moreOn ? ' on' : ''); moreBtn.title = extra.length + ' more pod' + (extra.length > 1 ? 's' : '');
    moreBtn.onclick = e => { e.stopPropagation(); if (!morePanel.classList.contains('open')) openMore(extra, sp.id); else closeMore(); };
  }
  fill('spaces', [...S.spaces.slice(0, MAXP).map(s => {
    const b = el('button', 'dot' + (s.id === sp.id ? ' on' : '') + (s.icon ? ' emo' : ''));
    if (s.icon) b.textContent = s.icon; else b.style.background = `linear-gradient(135deg, ${gradFrom(s.color).join(',')})`;
    b.title = s.name;
    b.onclick = () => act('space', s.id);
    b.oncontextmenu = e => { e.preventDefault(); openMenu(e, 'spaceMenu', s.id); };
    return b;
  }), ...(extra.length ? [moreBtn] : []), addBtn, trenchBtn]);
}

const moreBtn = el('button', 'dot more'); moreBtn.textContent = '•••';
const morePanel = el('div'); morePanel.id = 'morePods'; document.body.append(morePanel);
function closeMore() { morePanel.classList.remove('open'); }
function openMore(list, activeId) {
  morePanel.replaceChildren(...list.map(s => {
    const b = el('button', 'pm' + (s.id === activeId ? ' on' : '')), d = el('i');
    if (s.icon) d.textContent = s.icon; else d.style.background = `linear-gradient(135deg, ${gradFrom(s.color).join(',')})`;
    b.append(d, el('span', '', s.name)); b.onclick = () => { closeMore(); act('space', s.id); };
    b.oncontextmenu = e => { e.preventDefault(); closeMore(); openMenu(e, 'spaceMenu', s.id); };
    return b;
  }));
  morePanel.classList.add('open');
}
document.addEventListener('click', closeMore); addEventListener('blur', closeMore);

let wheelT = 0;
$('spaces').onwheel = e => {
  if (!S || Date.now() - wheelT < 180) return;
  wheelT = Date.now();
  const i = S.spaces.findIndex(s => s.id === S.activeSpace);
  act('space', S.spaces[(i + (e.deltaY > 0 ? 1 : -1) + S.spaces.length) % S.spaces.length].id);
};

$('back').onclick = () => act('back');
$('fwd').onclick = () => act('forward');
$('reload').onclick = () => act('reload');
$('hide').onclick = $('showSide').onclick = () => act('toggleSidebar');
$('newtab').onclick = () => act('cmd', 'new');
$('urlpill').onclick = () => act('cmd', 'current');
$('copyurl').onclick = e => { e.stopPropagation(); act('copyurl'); };
$('readerurl').onclick = e => { e.stopPropagation(); act('reader'); };
$('clearBtn').onclick = () => act('clear');
$('gear').onclick = () => act('settings');
$('menu').onclick = () => { const r = $('menu').getBoundingClientRect(); openMenu({ clientX: r.right - 214, clientY: r.bottom + 6 }, 'mainMenu'); };
$('hist').onclick = () => act('history');
$('dl').onclick = () => act('downloads');
$('bm').onclick = () => act('bookmarks');
$('starurl').onclick = e => { e.stopPropagation(); act('bookmark'); };
$('shield').onclick = e => { e.stopPropagation(); act('adToggleSite'); };
$('diveEnd').onclick = () => act('diveEnd');
$('swap').onclick = () => act('splitSwap');
$('exitsplit').onclick = () => act('splitExit');

// split-view divider (persistent element so dragging isn't interrupted by re-renders)
const handle = el('div', 'handle hidden');
document.body.append(handle);
handle.onpointerdown = e => {
  e.preventDefault(); handle.setPointerCapture(e.pointerId); act('splitDrag');
  handle.onpointermove = ev => act('splitRatio', ev.clientX);
  handle.onpointerup = () => { handle.onpointermove = null; handle.onpointerup = null; act('splitDragEnd'); };
};
handle.ondblclick = () => act('splitReset');

matchMedia('(prefers-color-scheme: dark)').onchange = render;
let lastSig = '';
orca.on('state', s => {
  const sig = JSON.stringify([s.tabs.map(t => [t.id, t.title, t.favicon, t.kind, t.spaceId, t.url, t.pinUrl, t.keep, t.folderId]), s.live, s.activeTab, s.activeSpace, s.spaces, s.split, s.archive.map(a => a.id).join(), s.settings, s.sidebar, s.dive, s.starred, s.dlBusy, s.blocked, s.adSite, s.folders]);
  S = s;
  if (sig === lastSig) return;
  lastSig = sig; render();
});
orca.on('peek', on => { document.body.classList.toggle('in', on); if (!on) $('snap').classList.remove('on'); });
orca.on('snap', s => { const e = $('snap'); Object.assign(e.style, { left: s.x + 'px', top: s.y + 'px', width: s.w + 'px', height: s.h + 'px', backgroundImage: 'url(' + s.img + ')' }); e.classList.add('on'); });
orca.on('toast', msg => {
  const t = $('toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 1800);
});
orca.on('frames', rects => {
  if (PEEK) return;
  const fh = $('frames');
  while (fh.children.length > rects.length) fh.lastChild.remove();
  while (fh.children.length < rects.length) fh.append(el('div', 'frame'));
  rects.forEach((r, i) => {
    const d = fh.children[i];
    d.classList.toggle('act', !!r.active && rects.length === 2);
    d.style.left = r.x + 'px'; d.style.top = r.y + 'px'; d.style.width = r.width + 'px'; d.style.height = r.height + 'px';
  });
  if (rects.length === 2) {
    handle.classList.remove('hidden');
    Object.assign(handle.style, { left: rects[0].x + rects[0].width + 'px', top: rects[0].y + 'px', width: rects[1].x - rects[0].x - rects[0].width + 'px', height: rects[0].height + 'px' });
  } else handle.classList.add('hidden');
});
orca.on('edit-space', id => openSpacePanel(id));
orca.on('rename-folder', id => { renaming = id; render(); });
const closing = new Set();
function closeAnim(id, node) {
  if (closing.has(id)) return;
  closing.add(id);
  if (node) node.classList.add('closing');
  setTimeout(() => { closing.delete(id); act('close', id); }, 190);
}
const ctx = el('div', 'ctx hidden');
document.body.append(ctx);
function closeMenu() { ctx.classList.add('hidden'); }
async function openMenu(ev, name, id) {
  const items = await act(name, id);
  if (!items || !items.length) return;
  ctx.replaceChildren(...items.map(it => {
    if (it.sep) return el('i', 'ms');
    const b = el('button', 'mi' + (it.danger ? ' danger' : ''));
    b.append(el('span', '', it.label));
    if (it.checked) b.append(el('span', 'ck', '✓'));
    b.disabled = it.enabled === false;
    b.onclick = () => { closeMenu(); if (it.client === 'edit') openSpacePanel(id); else act('menuRun', it.id); };
    return b;
  }));
  ctx.classList.remove('hidden');
  const w = ctx.offsetWidth, h = ctx.offsetHeight;
  ctx.style.left = Math.max(6, Math.min(ev.clientX, innerWidth - w - 6)) + 'px';
  ctx.style.top = Math.max(6, Math.min(ev.clientY, innerHeight - h - 6)) + 'px';
}
addEventListener('mousedown', e => { if (!ctx.contains(e.target)) closeMenu(); }, true);
addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });
addEventListener('blur', closeMenu);
let pmT = 0;
addEventListener('pointermove', e => {
  if (pmT) return;
  pmT = requestAnimationFrame(() => {
    pmT = 0;
    const sb = $('sidebar'), r = sb.getBoundingClientRect();
    sb.style.setProperty('--mx', (e.clientX - r.left) + 'px'); sb.style.setProperty('--my', (e.clientY - r.top) + 'px');
    const t = e.target.closest && e.target.closest('.tab,#urlpill,.ib,.dot,.add,.chip');
    if (t) { const b = t.getBoundingClientRect(); t.style.setProperty('--lx', (e.clientX - b.left) + 'px'); t.style.setProperty('--ly', (e.clientY - b.top) + 'px'); }
  });
});
// ---- liquid glass: a real lens. Edge-only refraction map + slight dispersion, rebuilt per element size ----
function lensBind(id, mapId, geom) {
  const el = $(id); if (!el) return () => {};
  const apply = () => {
    if (!document.body.classList.contains('fx-full') && !document.body.classList.contains('og')) return;
    const g = geom(el); if (g.w < 24 || g.h < 24) return;
    const key = g.w + 'x' + g.h; if (el.__lens === key) return; el.__lens = key;
    $(mapId).setAttribute('href', lensMap(g.w, g.h, g.r, g.b, g.a, g.m));
  };
  new ResizeObserver(apply).observe(el); apply(); return apply;
}
const lensA = lensBind('sidebar', 'mapSide', el => { const b = el.getBoundingClientRect(); return { w: Math.round(b.width - 14), h: Math.round(b.height - 16), r: 24, b: 52, a: 40, m: 0.06 }; });
const lensB = lensBind('spaces', 'mapDock', el => { const b = el.getBoundingClientRect(); return { w: Math.round(b.width), h: Math.round(b.height), r: b.height / 2, b: 18, a: 16, m: 0.05 }; });
const ART = "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 800' preserveAspectRatio='xMidYMid slice'><g fill='none' stroke='white' stroke-opacity='.8' stroke-width='3.4'><path d='M-50 150C80 90 150 220 260 160S400 100 450 140'/><path d='M-50 300C70 240 160 370 270 310S400 250 450 290'/><path d='M-50 450C90 390 150 520 260 460S400 400 450 440'/><path d='M-50 600C80 540 160 670 270 610S400 550 450 590'/><path d='M-50 740C90 690 150 800 260 750S400 700 450 730'/></g><g fill='white'><circle cx='90' cy='230' r='46' fill-opacity='.36'/><circle cx='300' cy='390' r='64' fill-opacity='.34'/><circle cx='120' cy='560' r='52' fill-opacity='.36'/><circle cx='310' cy='700' r='40' fill-opacity='.4'/><circle cx='70' cy='380' r='26' fill='hotpink' fill-opacity='.75'/><circle cx='330' cy='520' r='30' fill='cyan' fill-opacity='.65'/><circle cx='200' cy='660' r='22' fill='gold' fill-opacity='.7'/></g></svg>";
document.documentElement.style.setProperty('--bgart', 'url("data:image/svg+xml,' + encodeURIComponent(ART) + '")');
$('mapPill').setAttribute('href', lensMap(240, 40, 20, 15));
setInterval(() => { lensA(); lensB(); }, 1500);
setInterval(() => { if (S) render(); }, 60000);
setInterval(() => {
  if (!S || !S.dive) return;
  const ms = Math.max(0, S.dive.until - Date.now()), m = Math.floor(ms / 60000), s = Math.floor(ms / 1000) % 60;
  $('diveTxt').textContent = '🐋  Diving · ' + m + ':' + String(s).padStart(2, '0');
}, 1000);
act('ready');

addEventListener('resize', () => { if (S && document.body.classList.contains('island')) document.documentElement.style.setProperty('--ix', (S.settings.sidebarWidth + innerWidth) / 2 + 'px'); });
