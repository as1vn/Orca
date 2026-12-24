const $ = id => document.getElementById(id), B = document.body, W = 304, H = 204;
// colour maths
const hsl2hex = (h, s, l) => { s /= 100; l /= 100; const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))); return '#' + [f(0), f(8), f(4)].map(x => Math.round(x * 255).toString(16).padStart(2, '0')).join(''); };
const hex2hsl = hex => { const r = parseInt(hex.slice(1, 3), 16) / 255, g = parseInt(hex.slice(3, 5), 16) / 255, b = parseInt(hex.slice(5, 7), 16) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn; let h = 0, s = 0; if (d) { s = d / (1 - Math.abs(2 * l - 1)); h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h = Math.round(h * 60); if (h < 0) h += 360; } return [h, Math.round(s * 100), Math.round(l * 100)]; };
const mix = (a, b, t) => { const A = [1, 3, 5].map(i => parseInt(a.slice(i, i + 2), 16)), Bc = [1, 3, 5].map(i => parseInt(b.slice(i, i + 2), 16)); return '#' + A.map((v, i) => Math.round(v * (1 - t) + Bc[i] * t).toString(16).padStart(2, '0')).join(''); };
function grad(a, b, i, dark) { // same recipe as the window gradient in the app
  if (dark) { const k = (0.3 + 0.45 * i) * 0.92, A = mix('#090912', a, k), Bc = mix('#090912', b, k), M = mix(A, Bc, 0.5); return `radial-gradient(85% 55% at 0% 0%, ${mix(a, '#ffffff', 0.18)}66, transparent 70%), radial-gradient(70% 50% at 100% 100%, ${mix(b, '#ffffff', 0.1)}40, transparent 70%), linear-gradient(162deg, ${A} 0%, ${M} 52%, ${Bc} 100%)`; }
  const k = 0.28 + 0.5 * i, A = mix('#ffffff', a, k), Bc = mix('#ffffff', b, k), M = mix(A, Bc, 0.5); return `radial-gradient(80% 50% at 0% 0%, #ffffffaa, transparent 70%), linear-gradient(162deg, ${A} 0%, ${M} 52%, ${Bc} 100%)`;
}
// Arc-style pad: left to right is hue, top to bottom is light to deep
const cv = $('wheel'), cx = cv.getContext('2d');
for (let x = 0; x < W; x += 2) { const g = cx.createLinearGradient(0, 0, 0, H), h = x / W * 360; [0, .5, 1].forEach(p => g.addColorStop(p, hsl2hex(h, 76, 84 - p * 54))); cx.fillStyle = g; cx.fillRect(x, 0, 2, H); }
const T = { a: '#3b6df6', b: '#8b5cf6', i: .6, g: .5, icon: '', two: true };
const key = n => n === 1 ? 'a' : 'b', clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const posOf = hex => { const [h, , l] = hex2hsl(hex); return [clamp(h / 360 * W, 18, W - 18), clamp((84 - l) / 54 * H, 20, H - 54)]; };
let qt = 0; const queue = () => { if (qt) return; qt = setTimeout(() => { qt = 0; orca.send('preview', { a: T.a, b: T.two ? T.b : T.a, i: T.i, g: T.g, icon: T.icon }); }, 40); };
function wave() { const amp = 1 + T.i * 11; let d = 'M0 20'; for (let x = 0; x <= 220; x += 3) d += ` L${x} ${(20 + Math.sin(x / 9) * amp * (.35 + x / 340)).toFixed(1)}`; $('wp').setAttribute('d', d); }
function paint(send = true) {
  [1, 2].forEach(n => { const d = $('d' + n), [x, y] = posOf(T[key(n)]); d.style.left = x + 'px'; d.style.top = y + 'px'; d.style.background = T[key(n)]; });
  $('d2').hidden = !T.two; $('less').disabled = !T.two; $('more').disabled = T.two;
  $('knob').style.setProperty('--a', (-135 + T.g * 270) + 'deg'); wave();
  B.style.setProperty('--c1', T.a); B.style.setProperty('--c2', T.two ? T.b : T.a);
  document.querySelectorAll('#emo button').forEach(b => b.classList.toggle('on', b.dataset.e === T.icon));
  if (send) queue();
}
let drag = 0;
const place = e => { const r = cv.getBoundingClientRect(), x = clamp(e.clientX - r.left, 0, W), y = clamp(e.clientY - r.top, 0, H); T[key(drag)] = hsl2hex(Math.min(359, x / W * 360), 76, 84 - y / H * 54); paint(); };
cv.onpointerdown = e => {
  const r = cv.getBoundingClientRect(), far = n => { const [x, y] = posOf(T[key(n)]); return Math.hypot(e.clientX - r.left - x, e.clientY - r.top - y); };
  drag = T.two && far(2) < far(1) ? 2 : 1; cv.setPointerCapture(e.pointerId); $('d' + drag).classList.add('on'); place(e);
};
cv.onpointermove = e => { if (drag) place(e); }; cv.onpointerup = () => { drag = 0; document.querySelectorAll('.dot').forEach(d => d.classList.remove('on')); };
$('less').onclick = () => { T.two = false; paint(); }; $('more').onclick = () => { T.two = true; const [h, s, l] = hex2hsl(T.a); T.b = hsl2hex((h + 48) % 360, s, l); paint(); };
$('it').oninput = e => { T.i = e.target.value / 100; paint(); };
// grain dial: turn it, or drag up and down
let turn = null; $('knob').onpointerdown = e => { turn = { y: e.clientY, g: T.g }; $('knob').setPointerCapture(e.pointerId); };
$('knob').onpointermove = e => { if (!turn) return; T.g = clamp(turn.g + (turn.y - e.clientY) / 120, 0, 1); paint(); }; $('knob').onpointerup = () => { turn = null; };
$('knob').onwheel = e => { T.g = clamp(T.g - Math.sign(e.deltaY) * .08, 0, 1); paint(); };
const PRE = [['#34e0b8', '#7b61ff'], ['#ff8a5c', '#d6336c'], ['#2f9bff', '#12d6c4'], ['#b56bff', '#ff6bb5'], ['#34c47c', '#0e8f9a'], ['#ffb199', '#ff7e9d'], ['#5865f2', '#1c2060'], ['#9a9aa8', '#4b4b5a']];
$('pre').replaceChildren(...PRE.map(([a, b]) => { const x = document.createElement('button'); x.style.background = `linear-gradient(135deg, ${a}, ${b})`; x.onclick = () => { T.a = a; T.b = b; T.two = true; paint(); }; return x; }));
const EMO = ['', '🏠', '💼', '📚', '🎓', '💻', '🧪', '🎮', '🎧', '🎬', '🎨', '✍️', '📷', '🛒', '💰', '📈', '✈️', '🌍', '🏋️', '⚽', '🍔', '☕', '🌙', '☀️', '🌊', '🐳', '🐱', '🌱', '🔥', '⭐', '💜', '🚀', '🤖', '🔒', '🧠', '🎵', '📺', '🛠️', '📝', '🎁'];
$('emo').replaceChildren(...EMO.map(x => { const b = document.createElement('button'); b.dataset.e = x; b.textContent = x || 'Aa'; b.title = x ? '' : 'Use the first letter'; b.onclick = () => { T.icon = x; $('own').value = ''; paint(); }; return b; }));
$('own').oninput = () => { T.icon = $('own').value.trim(); paint(); }; $('own').onkeydown = e => e.stopPropagation();
document.querySelectorAll('#tabs button').forEach(b => { b.onclick = () => { document.querySelectorAll('#tabs button').forEach(x => x.classList.toggle('on', x === b)); $('color').hidden = b.dataset.t !== 'color'; $('icon').hidden = b.dataset.t !== 'icon'; }; });
const mode = m => document.querySelectorAll('#modes button').forEach(b => b.classList.toggle('on', b.dataset.m === m));
document.querySelectorAll('#modes button').forEach(b => { b.onclick = () => { mode(b.dataset.m); orca.send('mode', b.dataset.m); }; });
$('shuf').onclick = () => { const h = Math.random() * 360; T.a = hsl2hex(h, 78, 45 + Math.random() * 25); T.b = hsl2hex((h + 35 + Math.random() * 70) % 360, 75, 45 + Math.random() * 25); T.two = true; paint(); };
$('rst').onclick = () => orca.send('reset'); $('done').onclick = () => orca.send('done'); $('x').onclick = () => orca.send('cancel'); $('clr').onclick = () => orca.send('clearapp');
addEventListener('keydown', e => { if (e.key === 'Escape') orca.send('cancel'); else if (e.key === 'Enter') orca.send('done'); });
orca.on('dark', d => B.classList.toggle('lt', !d));
orca.on('open', s => {
  B.classList.toggle('lt', !s.dark); B.classList.toggle('app', !!s.appColor); $('pn').textContent = s.name; if (s.mode) mode(s.mode);
  Object.assign(T, { a: s.a, b: s.b, i: s.i, g: s.g, two: s.a !== s.b }); if (typeof s.icon === 'string') T.icon = s.icon;
  $('it').value = Math.round(T.i * 100); paint(false);
});
