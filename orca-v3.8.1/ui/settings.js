let st = {}, ex = {}, picker = null, tm;
const $ = id => document.getElementById(id);
const ICONS = [['orca', 'Orca'], ['fin', 'Fin'], ['midnight', 'Midnight'], ['chrome', 'Chrome'], ['light', 'Light'], ['ocean', 'Ocean']];

function paintIcons() {
  const g = $('iconGrid'); g.replaceChildren();
  const tile = (key, label, src, onclick) => {
    const b = document.createElement('button'); b.className = 'ic' + (st.appIcon === key ? ' on' : '');
    const i = document.createElement('img'); if (src) i.src = src; else i.style.visibility = 'hidden';
    const s = document.createElement('span'); s.textContent = label;
    b.append(i, s); b.onclick = onclick; g.append(b);
  };
  ICONS.forEach(([k, label]) => tile(k, label, '../icons/' + k + '.png', () => set('appIcon', k)));
  tile('custom', ex.customIconData ? 'Custom' : 'Choose…', ex.customIconData || '', async () => {
    if (ex.customIconData && st.appIcon !== 'custom') return set('appIcon', 'custom');
    const d = await orcaSettings.pickIcon();
    if (d) { ex.customIconData = d; st.appIcon = 'custom'; paint(); }
  });
}
function paint() {
  document.body.classList.toggle('spot', st.spotlight !== false);
  ['autoHideSidebar', 'sidebarWidth', 'compactTabs', 'effects', 'oceanGlass'].forEach(k => { const e = document.querySelector('[data-key="' + k + '"]'); if (e) { const r = e.closest('.row'); if (r) r.classList.add('sbonly'); } });
  document.querySelectorAll('[data-key]').forEach(c => {
    const k = c.dataset.key;
    if (c.classList.contains('seg')) c.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === String(st[k])));
    else if (c.type === 'checkbox') c.checked = !!st[k];
    else c.value = st[k];
  });
  $('o-sidebarWidth').textContent = st.sidebarWidth + 'px';
  const g = st.appColor ? gradFrom(st.appColor) : ['#6d5dfc', '#b06ab3'];
  $('appSwatch').style.background = `linear-gradient(135deg, ${g[0]}, ${g[1]})`;
  $('appSwatch').style.opacity = st.appColor ? 1 : 0.55;
  paintIcons();
}
async function set(k, v) { st[k] = v; paint(); await orcaSettings.set(k, v); }
async function pickNewtab(kind) {
  kind = kind || (st.newtabBg === 'video' ? 'video' : 'image');
  if (kind === 'video') { const n = await orcaSettings.pickVideo(); if (n) { st.newtabVideo = n; st.newtabBg = 'video'; paint(); } }
  else { const d = await orcaSettings.pickNewtab(); if (d) { ex.newtabImageData = d; st.newtabImage = 'x'; st.newtabBg = 'custom'; paint(); } }
}

(async () => {
  const r = await orcaSettings.get();
  st = r.settings; ex = { customIconData: r.customIconData, newtabImageData: r.newtabImageData };
  $('v-app').textContent = 'Version ' + r.versions.app;
  $('v-chrome').textContent = r.versions.chrome;
  $('v-electron').textContent = r.versions.electron;
  $('v-node').textContent = r.versions.node;

  document.querySelectorAll('[data-key]').forEach(c => {
    const k = c.dataset.key;
    if (c.classList.contains('seg')) c.querySelectorAll('button').forEach(b => b.onclick = () => {
      if (k === 'newtabBg' && b.dataset.v === 'custom' && !st.newtabImage && !ex.newtabImageData) return pickNewtab('image');
      if (k === 'newtabBg' && b.dataset.v === 'video' && !st.newtabVideo) return pickNewtab('video');
      set(k, b.dataset.v);
    });
    else if (c.type === 'checkbox') c.onchange = () => set(k, c.checked);
    else if (c.type === 'range') c.oninput = () => set(k, +c.value);
    else c.onchange = () => set(k, c.dataset.num !== undefined ? +c.value : c.value);
  });
  $('pickNewtab').onclick = () => pickNewtab();

  $('appSwatch').onclick = () => {
    $('appPickerRow').classList.toggle('hidden');
    if (!picker) picker = createPicker($('appPicker'), st.appColor || '#6d5dfc', c => {
      st.appColor = c; paint();
      clearTimeout(tm); tm = setTimeout(() => orcaSettings.set('appColor', c), 40);
    });
  };
  $('appReset').onclick = () => { set('appColor', ''); if (picker) picker.set('#6d5dfc'); };

  paint();
  orcaSettings.onChange(s => { st = s; paint(); });

  document.querySelectorAll('[data-clear]').forEach(b => b.onclick = async () => {
    const label = b.textContent;
    await orcaSettings.clear(b.dataset.clear);
    b.textContent = 'Done ✓';
    setTimeout(() => (b.textContent = label), 1500);
  });
})();

document.querySelectorAll('nav button').forEach(b => b.onclick = () => {
  document.querySelectorAll('nav button,section').forEach(x => x.classList.remove('on'));
  b.classList.add('on');
  $(b.dataset.s).classList.add('on');
});

// ---- motion layer ----
function placeThumbs() {
  document.querySelectorAll('.seg').forEach(s => {
    let t = s.querySelector('.thumb');
    if (!t) { t = document.createElement('i'); t.className = 'thumb'; s.prepend(t); }
    const on = s.querySelector('button.on');
    if (on && on.offsetWidth) { t.style.opacity = 1; t.style.left = on.offsetLeft + 'px'; t.style.width = on.offsetWidth + 'px'; } else t.style.opacity = 0;
  });
}
const _paint = paint;
paint = function () { _paint(); placeThumbs(); };
function stagger(id) {
  document.querySelectorAll('#' + id + ' .card').forEach((c, i) => { c.style.setProperty('--i', i); c.classList.remove('rise'); void c.offsetWidth; c.classList.add('rise'); });
}
document.querySelectorAll('nav button').forEach(b => b.addEventListener('click', () => requestAnimationFrame(() => { placeThumbs(); stagger(b.dataset.s); })));
stagger('appearance');

// ---- v0.8: permissions, ad stats, updates, default browser ----
async function loadPerms() {
  const list = (await orcaSettings.perms()) || [], box = $('permList');
  box.replaceChildren();
  if (!list.length) {
    const e = document.createElement('div'); e.className = 'row';
    e.innerHTML = '<small>No saved choices yet. When a site asks for your camera, microphone or notifications you can save your answer.</small>';
    box.append(e); return;
  }
  list.forEach(p => {
    const r = document.createElement('div'); r.className = 'row';
    const t = document.createElement('div'), b = document.createElement('b'), s = document.createElement('small');
    b.textContent = p.host; s.textContent = p.label + ' · ' + (p.allow ? 'Allowed' : 'Blocked'); t.append(b, s);
    const x = document.createElement('button'); x.className = 'btn'; x.textContent = 'Remove';
    x.onclick = async () => { await orcaSettings.permRemove(p.key); loadPerms(); };
    r.append(t, x); box.append(r);
  });
}
$('permsClear').onclick = async () => { await orcaSettings.permsClear(); loadPerms(); };
loadPerms(); addEventListener('focus', loadPerms);
async function refreshAd() {
  const a = await orcaSettings.adStats(); if (!a) return;
  const head = a.mode === 'off' ? 'Off' : a.state === 'loading' ? 'Loading filter lists…' : a.state === 'basic' ? 'Basic mode (couldn’t load the full lists — check your connection)' : (a.mode === 'strict' ? 'Strict' : 'Standard') + ' · active';
  $('adTxt').textContent = head + ' · ' + a.total.toLocaleString() + ' blocked so far';
}
refreshAd(); setInterval(refreshAd, 2500);
const showUpd = u => { if (!u) return; $('updTxt').textContent = u.msg; $('updInstall').classList.toggle('hidden', u.state !== 'ready'); $('updCheck').disabled = u.state === 'checking' || u.state === 'downloading'; };
orcaSettings.updateState().then(showUpd); orcaSettings.onUpdate(showUpd);
$('updCheck').onclick = () => orcaSettings.checkUpdate();
$('updInstall').onclick = () => orcaSettings.installUpdate();
$('defBrowser').onclick = () => orcaSettings.defaultBrowser();

const _paintOG = paint;
paint = function () { _paintOG(); document.body.classList.toggle('og', st.oceanGlass !== false && st.effects !== 'off'); };

$('sq').oninput = () => {
  const s = $('sq').value.trim().toLowerCase(), spot = document.body.classList.contains('spot');
  document.body.classList.toggle('searching', !!s);
  document.querySelectorAll('section').forEach(sec => {
    let any = false;
    sec.querySelectorAll('.row').forEach(r => { const skip = spot && r.classList.contains('sbonly'), hit = !s || r.textContent.toLowerCase().includes(s); r.style.display = hit ? '' : 'none'; if (hit && !skip) any = true; });
    sec.style.display = s ? (any ? 'block' : 'none') : '';
  });
};
addEventListener('keydown', e => { if ((e.ctrlKey && e.key.toLowerCase() === 'f') || (e.key === '/' && document.activeElement.tagName !== 'INPUT')) { e.preventDefault(); $('sq').focus(); } else if (e.key === 'Escape' && document.activeElement === $('sq')) { $('sq').value = ''; $('sq').oninput(); $('sq').blur(); } });
