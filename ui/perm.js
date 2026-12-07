const $ = id => document.getElementById(id);
orca.on('ask', d => {
  document.body.classList.toggle('light', !d.dark);
  $('host').textContent = d.host; $('what').textContent = d.what || ('wants to ' + d.label);
  const bt = d.btns || ['Block', 'This time', 'Allow']; $('block').textContent = bt[0]; $('once').textContent = bt[1]; $('allow').textContent = bt[2];
  const c = $('card'); c.style.animation = 'none'; void c.offsetWidth; c.style.animation = '';
});
$('allow').onclick = () => orca.send('answer', 'allow');
$('once').onclick = () => orca.send('answer', 'once');
$('block').onclick = () => orca.send('answer', 'block');
