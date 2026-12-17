const t = document.getElementById('t'), b = document.getElementById('b');
orca.on('toast', m => { t.textContent = m; t.classList.remove('on'); void t.offsetWidth; t.classList.add('on'); });
orca.on('accent', c => document.body.style.setProperty('--accent', c));
orca.on('hide', () => t.classList.remove('on'));
orca.on('load', on => { if (on) { b.className = ''; void b.offsetWidth; b.className = 'go'; } else b.className = 'done'; });
