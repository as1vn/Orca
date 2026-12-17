const $ = id => document.getElementById(id);
orca.on('rect', r => {
  document.body.classList.toggle('light', !r.dark); document.body.classList.toggle('fx-off', r.fx === 'off');
  Object.assign($('btns').style, { left: r.x + r.w + 12 + 'px', top: r.y + 'px' });
  Object.assign($('host').style, { left: r.x + 4 + 'px', top: r.y - 24 + 'px' });
  $('host').textContent = r.host;
});
$('back').onmousedown = () => orca.send('close');
$('x').onclick = () => orca.send('close');
$('open').onclick = () => orca.send('open');
$('split').onclick = () => orca.send('split');
addEventListener('keydown', e => { if (e.key === 'Escape') orca.send('close'); });

orca.on('snap', s => {
  const e = document.getElementById('snap');
  Object.assign(e.style, { left: s.x + 'px', top: s.y + 'px', width: s.w + 'px', height: s.h + 'px', backgroundImage: `url(${s.img})` });
  e.classList.add('on');
});
