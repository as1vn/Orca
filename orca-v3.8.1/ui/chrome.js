const role = location.hash.slice(1);
document.body.classList.add(role);
const $ = id => document.getElementById(id);
const MAX = '<svg viewBox="0 0 24 24"><rect x="5" y="5" width="14" height="14" rx="2.5"/></svg>';
const RESTORE = '<svg viewBox="0 0 24 24"><rect x="8" y="8" width="11" height="11" rx="2"/><path d="M5 15V7a2 2 0 0 1 2-2h8"/></svg>';
$('max').innerHTML = MAX;
if (role === 'cluster') {
  $('bk').onclick = () => orca.send('back');
  $('fw').onclick = () => orca.send('forward');
  orca.on('nav', n => { $('bk').disabled = !n.back; $('fw').disabled = !n.forward; });
  $('min').onclick = () => orca.send('min');
  $('max').onclick = () => orca.send('max');
  $('close').onclick = () => orca.send('close');
  orca.on('pod', p => { const e = $('podind'); e.hidden = !p || !p.multi; if (p) { e.querySelector('i').style.background = p.color; e.querySelector('b').textContent = p.name; e.querySelector('small').textContent = p.n + (p.n === 1 ? ' tab' : ' tabs'); } });
  orca.on('chrome', s => {
    $('cluster').classList.toggle('show', s.show !== false);
    if (s.dark !== undefined) document.body.classList.toggle('light', !s.dark);
    if (s.max !== undefined) { $('max').innerHTML = s.max ? RESTORE : MAX; $('max').title = s.max ? 'Restore' : 'Maximize'; }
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
