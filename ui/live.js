const $ = id => document.getElementById(id), B = document.body, MARK = { note: '✓', done: '✓', fail: '!', focus: '◔' };
orca.on('live', d => {
  if (!d) return B.classList.remove('on');
  $('t').textContent = d.text; $('r').textContent = d.right || ''; $('i').textContent = MARK[d.k] || '';
  if (d.k === 'track') { if (d.icon) { const i = new Image(); i.src = d.icon; $('i').replaceChildren(i); } else $('i').textContent = '♪'; }
  B.className = d.k + (d.calm ? ' calm' : ''); B.style.setProperty('--v', d.value || 0);
  requestAnimationFrame(() => B.classList.add('on'));
});
$('p').onclick = () => orca.send('open');
