const $ = id => document.getElementById(id), B = document.body;
const IC = { back: 'M19 12H5M11 6l-6 6 6 6', fwd: 'M5 12h14M13 6l6 6-6 6', reload: 'M20 12a8 8 0 11-2.6-5.9M20 4v5h-5', stop: 'M6 6l12 12M18 6L6 18', lock: 'M7 11V8a5 5 0 0110 0v3M5 11h14v9H5z', globe: 'M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18', tune: 'M4 8h10M18 8h2M4 16h2M10 16h10M16 6v4M8 14v4' };
const svg = n => `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="${IC[n]}"/></svg>`;
$('back').innerHTML = svg('back'); $('fwd').innerHTML = svg('fwd'); $('tune').innerHTML = svg('tune');
let loading = false;
$('back').onclick = () => orca.send('back'); $('fwd').onclick = () => orca.send('fwd'); $('rl').onclick = () => orca.send(loading ? 'stop' : 'reload');
$('pill').onclick = () => orca.send('url'); $('tune').onclick = () => orca.send('tune');
$('tb').addEventListener('dblclick', e => { if (e.target === $('tb')) orca.send('max'); });
orca.on('tb', s => {
  const n = s.nav; loading = !!(n && n.loading);
  B.classList.toggle('lt', !s.dark); B.classList.toggle('calm', !!s.calm); B.style.setProperty('--tint', s.tint);
  $('back').disabled = !(n && n.back); $('fwd').disabled = !(n && n.fwd); $('rl').innerHTML = svg(loading ? 'stop' : 'reload');
  $('lk').innerHTML = svg(n && n.secure ? 'lock' : 'globe'); $('lk').style.display = n && !n.newtab ? 'grid' : 'none';
  const h = $('host'); h.textContent = !n || n.newtab ? 'Search or enter address' : n.host || n.title || n.url; h.classList.toggle('mut', !n || n.newtab);
  $('zm').classList.toggle('on', !!(n && n.zoom !== 100)); $('zm').textContent = n ? n.zoom + '%' : '';
});
