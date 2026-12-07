let all = [];
const $ = id => document.getElementById(id);
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };
const hue = s => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
const IC = { eye: '<svg viewBox="0 0 24 24"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>', copy: '<svg viewBox="0 0 24 24"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h8"/></svg>', x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>' };
const btn = (svg, title, fn) => { const b = document.createElement('button'); b.className = 'ab'; b.title = title; b.innerHTML = svg; b.onclick = e => { e.stopPropagation(); fn(b); }; return b; };
function render() {
  const s = $('q').value.trim().toLowerCase(), items = all.filter(p => !s || (p.origin + ' ' + p.user).toLowerCase().includes(s)), list = $('list');
  list.replaceChildren();
  if (!items.length) { const e = document.createElement('div'); e.className = 'empty'; e.textContent = s ? 'No matches' : 'Log in to a site and Orca will offer to save it here'; list.append(e); return; }
  const card = document.createElement('div'); card.className = 'card'; list.append(card);
  items.forEach((p, i) => {
    const r = document.createElement('div'); r.className = 'hrow'; r.style.setProperty('--i', Math.min(i, 12));
    const fav = document.createElement('span'); fav.className = 'fav'; const l = document.createElement('span'); l.className = 'letter'; l.textContent = (host(p.origin)[0] || '?').toUpperCase(); l.style.background = `hsl(${hue(host(p.origin))} 55% 46%)`; fav.append(l);
    const tx = document.createElement('div'); tx.className = 'tx'; const b = document.createElement('b'); b.textContent = host(p.origin); const sm = document.createElement('small'); sm.textContent = p.user; const pw = document.createElement('div'); pw.className = 'pw'; pw.textContent = '••••••••••'; tx.append(b, sm, pw);
    let shown = false;
    r.append(fav, tx, btn(IC.eye, 'Show / hide', async () => { shown = !shown; pw.textContent = shown ? (await orcaPass.reveal(p.id)) : '••••••••••'; }), btn(IC.copy, 'Copy password', () => orcaPass.copy(p.id)), btn(IC.x, 'Delete', async () => { await orcaPass.remove(p.id); load(); }));
    card.append(r);
  });
}
async function load() { all = (await orcaPass.list()) || []; render(); }
$('q').oninput = render;
$('addBtn').onclick = async () => { const ok = await orcaPass.add({ site: $('site').value.trim(), user: $('user').value.trim(), pass: $('pass').value }); if (ok) { $('site').value = $('user').value = $('pass').value = ''; load(); } };
addEventListener('focus', load); load();
