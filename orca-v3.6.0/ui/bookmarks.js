let all = [];
const $ = id => document.getElementById(id);
const dayKey = d => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
function fmtDay(t) {
  const diff = (dayKey(new Date()) - dayKey(new Date(t))) / 864e5;
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  return new Date(t).toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });
}
const fmtTime = t => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };
const hue = s => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
function icon(h) {
  const w = document.createElement('span'); w.className = 'fav';
  const letter = () => { const s = document.createElement('span'); s.className = 'letter'; s.textContent = (host(h.url)[0] || '?').toUpperCase(); s.style.background = `hsl(${hue(host(h.url))} 55% 46%)`; return s; };
  if (h.favicon) { const i = document.createElement('img'); i.src = h.favicon; i.onerror = () => i.replaceWith(letter()); w.append(i); } else w.append(letter());
  return w;
}
function render() {
  const s = $('q').value.trim().toLowerCase();
  const items = all.filter(h => !s || ((h.title || '') + ' ' + h.url).toLowerCase().includes(s));
  $('count').textContent = items.length ? `${items.length} page${items.length > 1 ? 's' : ''}` : '';
  const list = $('list'); list.replaceChildren();
  if (!items.length) { const e = document.createElement('div'); e.className = 'empty'; e.textContent = s ? 'No matches' : 'Star a page (Ctrl+D) and it shows up here'; list.append(e); return; }
  let last = '', card = null;
  items.forEach((h, i) => {
    const day = fmtDay(h.at);
    if (day !== last) {
      last = day;
      const t = document.createElement('div'); t.className = 'day'; t.textContent = day; list.append(t);
      card = document.createElement('div'); card.className = 'card'; list.append(card);
    }
    const r = document.createElement('div'); r.className = 'hrow'; r.style.setProperty('--i', Math.min(i, 12));
    const tx = document.createElement('div'); tx.className = 'tx';
    const b = document.createElement('b'); b.textContent = h.title || h.url;
    const sm = document.createElement('small'); sm.textContent = host(h.url) + '  ·  ' + h.url;
    tx.append(b, sm);
    const tm = document.createElement('span'); tm.className = 'time'; tm.textContent = fmtTime(h.at);
    const del = document.createElement('button'); del.className = 'del'; del.title = 'Remove';
    del.innerHTML = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>';
    del.onclick = async e => { e.stopPropagation(); await orcaBookmarks.remove(h.url); all = all.filter(a => a.url !== h.url); render(); };
    r.onclick = e => orcaBookmarks.open(h.url, e.ctrlKey || e.metaKey);
    r.onauxclick = e => { if (e.button === 1) orcaBookmarks.open(h.url, true); };
    r.append(icon(h), tx, tm, del);
    card.append(r);
  });
}
async function load() { all = (await orcaBookmarks.get()) || []; render(); }
$('q').oninput = render;
$('clear').onclick = async () => { await orcaBookmarks.clear(); all = []; render(); };
addEventListener('focus', load);
load();
