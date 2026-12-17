const q = new URLSearchParams(location.search), end = Number(q.get('end'));
document.getElementById('p').textContent = new URL(q.get('u')).hostname + ' is paused until ' + new Date(end).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + '.';
