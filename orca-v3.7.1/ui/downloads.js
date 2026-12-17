let items = [];
const $ = id => document.getElementById(id);
const fmt = n => n > 1e9 ? (n / 1e9).toFixed(1) + ' GB' : n > 1e6 ? (n / 1e6).toFixed(1) + ' MB' : n > 1e3 ? Math.round(n / 1e3) + ' KB' : n + ' B';
const EMO = { pdf: '📕', zip: '🗜️', rar: '🗜️', '7z': '🗜️', mp4: '🎬', mkv: '🎬', mov: '🎬', webm: '🎬', mp3: '🎵', wav: '🎵', flac: '🎵', png: '🖼️', jpg: '🖼️', jpeg: '🖼️', gif: '🖼️', webp: '🖼️', svg: '🖼️', exe: '⚙️', msi: '⚙️', doc: '📄', docx: '📄', txt: '📄', xls: '📊', xlsx: '📊', csv: '📊', ppt: '📽️', pptx: '📽️', iso: '💿' };
const ICON = {
  open: '<svg viewBox="0 0 24 24"><path d="M7 17L17 7M9 7h8v8"/></svg>',
  folder: '<svg viewBox="0 0 24 24"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>',
  x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
};
const btn = (svg, title, fn) => { const b = document.createElement('button'); b.className = 'ab'; b.title = title; b.innerHTML = svg; b.onclick = e => { e.stopPropagation(); fn(); }; return b; };
function render() {
  const list = $('list'); list.replaceChildren();
  $('count').textContent = items.length ? `${items.length} file${items.length > 1 ? 's' : ''}` : '';
  if (!items.length) { const e = document.createElement('div'); e.className = 'empty'; e.textContent = 'Files you download will show up here'; list.append(e); return; }
  const card = document.createElement('div'); card.className = 'card'; list.append(card);
  items.forEach(d => {
    const r = document.createElement('div'); r.className = 'dl' + (d.state === 'done' && !d.exists ? ' gone' : '');
    const fi = document.createElement('span'); fi.className = 'fi'; fi.textContent = EMO[(d.name.split('.').pop() || '').toLowerCase()] || '📦';
    const tx = document.createElement('div'); tx.className = 'tx';
    const b = document.createElement('b'); b.textContent = d.name; b.title = d.name;
    const sm = document.createElement('small');
    if (d.state === 'progress') {
      sm.textContent = d.total ? `${fmt(d.received)} of ${fmt(d.total)}` : fmt(d.received);
      tx.append(b, sm);
      const bar = document.createElement('div'); bar.className = 'bar'; const i = document.createElement('i'); i.style.width = (d.total ? Math.min(100, d.received / d.total * 100) : 40) + '%'; bar.append(i); tx.append(bar);
    } else {
      sm.textContent = d.state === 'done' ? (d.exists ? fmt(d.total || d.received) : 'File was moved or deleted') : d.state === 'cancelled' ? 'Cancelled' : 'Failed';
      sm.textContent += '  ·  ' + new Date(d.at).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
      tx.append(b, sm);
    }
    r.append(fi, tx);
    if (d.state === 'done' && d.exists) { r.append(btn(ICON.open, 'Open', () => orcaDownloads.open(d.id))); r.append(btn(ICON.folder, 'Show in folder', () => orcaDownloads.show(d.id))); }
    if (d.state === 'progress') r.append(btn(ICON.x, 'Cancel', () => orcaDownloads.cancel(d.id)));
    else r.append(btn(ICON.x, 'Remove from list', () => orcaDownloads.remove(d.id)));
    r.ondblclick = () => { if (d.state === 'done' && d.exists) orcaDownloads.open(d.id); };
    card.append(r);
  });
}
$('clear').onclick = () => orcaDownloads.clear();
orcaDownloads.onUpdate(l => { items = l; render(); });
orcaDownloads.get().then(l => { items = l || []; render(); });
