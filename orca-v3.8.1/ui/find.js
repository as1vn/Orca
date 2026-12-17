const $ = id => document.getElementById(id);
let started = false;
const query = (next, forward = true) => { started = true; orca.send('query', { text: $('q').value, forward, next }); };
$('q').oninput = () => { started = false; query(false); };
$('q').onkeydown = e => {
  if (e.key === 'Enter') query(started, !e.shiftKey);
  if (e.key === 'Escape') orca.send('close');
};
$('next').onclick = () => query(started, true);
$('prev').onclick = () => query(started, false);
$('x').onclick = () => orca.send('close');
orca.on('open', d => { document.body.classList.toggle('light', !d.dark); document.body.classList.toggle('fx-off', d.fx === 'off'); started = false; $('q').focus(); $('q').select(); });
orca.on('result', r => { $('cnt').textContent = $('q').value ? (r.total ? `${r.active}/${r.total}` : 'No results') : ''; });

orca.on('prefill', d => { $('q').value = d.text || ''; });
