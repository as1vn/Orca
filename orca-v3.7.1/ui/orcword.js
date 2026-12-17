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
    r.append(fav, tx, btn(IC.eye, 'Show / hide', async () => { shown = !shown; pw.textContent = shown ? (await orcaPass.reveal(p.id)) : '••••••••••'; }), btn(IC.copy, 'Copy password', () => { orcaPass.copy(p.id); window.pageToast && pageToast('Copied. It clears from your clipboard in 30 seconds.'); }), btn(IC.x, 'Delete', async () => { await orcaPass.remove(p.id); load(); }));
    card.append(r);
  });
}
const mk = (tag, cls, txt) => { const x = document.createElement(tag); if (cls) x.className = cls; if (txt) x.textContent = txt; return x; };
function paintBar(st) {
  const bar = $('lockbar'); bar.replaceChildren();
  if (!st.configured) {
    const t = mk('div', 'lt'); t.append(mk('b', '', 'Add a master password'), mk('small', '', 'Right now Windows is the only lock, so anyone using your Windows account can read these. A master password adds a second lock.'));
    const b = mk('button', 'btn', 'Set up'); b.onclick = () => form(false); bar.append(t, b); return;
  }
  const t = mk('div', 'lt'); t.append(mk('b', '', 'Master password is on'), mk('small', '', 'Orcword locks itself after 10 idle minutes.'));
  const lk = mk('button', 'btn', 'Lock now'); lk.onclick = async () => { await orcaPass.lock(); load(); };
  const ch = mk('button', 'btn', 'Change'); ch.onclick = () => form(true);
  const rm = mk('button', 'btn danger', 'Remove'); rm.onclick = async () => { if (confirm('Remove the master password? Your passwords will only be protected by Windows again.')) { const ok = await orcaPass.removeMaster(); window.pageToast && pageToast(ok ? 'Master password removed' : 'Could not remove it'); load(); } };
  bar.append(t, lk, ch, rm);
}
function form() {
  const bar = $('lockbar'); bar.replaceChildren();
  const a = mk('input', 'txt'), b = mk('input', 'txt'), go = mk('button', 'btn', 'Save'), no = mk('button', 'btn', 'Cancel'), err = mk('small', 'err');
  a.type = b.type = 'password'; a.placeholder = 'New master password (8+ characters)'; b.placeholder = 'Type it again';
  go.onclick = async () => { if (a.value !== b.value) { err.textContent = 'The two passwords do not match.'; return; } const r = await orcaPass.setMaster(a.value); if (r === true) { window.pageToast && pageToast('Master password saved. Do not forget it, it cannot be recovered.'); load(); } else err.textContent = r === 'short' ? 'Use at least 8 characters.' : 'Could not set it. Unlock first if it is already on.'; };
  no.onclick = load; bar.append(a, b, go, no, err); a.focus();
}
async function load() {
  const st = await orcaPass.status(); paintBar(st);
  const locked = st.configured && !st.unlocked;
  $('lockscreen').hidden = !locked; document.querySelector('.card.add').hidden = locked; $('q').hidden = locked; $('list').hidden = locked;
  if (locked) { all = []; $('mp').focus(); return; }
  all = (await orcaPass.list()) || []; render();
}
async function tryUnlock() { const ok = await orcaPass.unlock($('mp').value); $('mp').value = ''; $('mpErr').textContent = ok ? '' : 'That is not the master password.'; if (ok) load(); }
$('mpGo').onclick = tryUnlock; $('mp').onkeydown = e => { if (e.key === 'Enter') tryUnlock(); };
$('q').oninput = render;
$('addBtn').onclick = async () => { const ok = await orcaPass.add({ site: $('site').value.trim(), user: $('user').value.trim(), pass: $('pass').value }); if (ok) { $('site').value = $('user').value = $('pass').value = ''; load(); } };
addEventListener('focus', load); load();

{ const ib = mk('button', 'btn', 'Import CSV'); ib.title = 'Import passwords exported from Chrome, Edge or Firefox'; ib.onclick = async () => {
  const r = await orcaPass.importCsv(); if (r === null) return;
  window.pageToast && pageToast(r === 'locked' ? 'Unlock Orcword first' : r < 0 ? 'That file does not look like a password export' : 'Imported ' + r + ' password' + (r === 1 ? '' : 's') + '. Delete the CSV file now: it is not encrypted.'); load(); };
  document.querySelector('.card.add').append(ib); }
