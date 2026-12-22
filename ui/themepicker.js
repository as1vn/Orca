const $ = id => document.getElementById(id), B = document.body, W = 164, R = W / 2;
$('x').innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M7 7l10 10M17 7L7 17"/></svg>';
// colour maths
const hsl2hex = (h, s, l) => { s /= 100; l /= 100; const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))); return '#' + [f(0), f(8), f(4)].map(x => Math.round(x * 255).toString(16).padStart(2, '0')).join(''); };
const hex2hsl = hex => { const r = parseInt(hex.slice(1, 3), 16) / 255, g = parseInt(hex.slice(3, 5), 16) / 255, b = parseInt(hex.slice(5, 7), 16) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn; let h = 0, s = 0; if (d) { s = d / (1 - Math.abs(2 * l - 1)); h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h = Math.round(h * 60); if (h < 0) h += 360; } return [h, Math.round(s * 100), Math.round(l * 100)]; };
const mix = (a, b, t) => { const A = [1, 3, 5].map(i => parseInt(a.slice(i, i + 2), 16)), Bc = [1, 3, 5].map(i => parseInt(b.slice(i, i + 2), 16)); return '#' + A.map((v, i) => Math.round(v * (1 - t) + Bc[i] * t).toString(16).padStart(2, '0')).join(''); };
function grad(a, b, i, dark) { // same recipe as the window gradient in the app
  if (dark) { const k = (0.3 + 0.45 * i) * 0.92, A = mix('#090912', a, k), Bc = mix('#090912', b, k), M = mix(A, Bc, 0.5); return `radial-gradient(85% 55% at 0% 0%, ${mix(a, '#ffffff', 0.18)}66, transparent 70%), radial-gradient(70% 50% at 100% 100%, ${mix(b, '#ffffff', 0.1)}40, transparent 70%), linear-gradient(162deg, ${A} 0%, ${M} 52%, ${Bc} 100%)`; }
  const k = 0.28 + 0.5 * i, A = mix('#ffffff', a, k), Bc = mix('#ffffff', b, k), M = mix(A, Bc, 0.5); return `radial-gradient(80% 50% at 0% 0%, #ffffffaa, transparent 70%), linear-gradient(162deg, ${A} 0%, ${M} 52%, ${Bc} 100%)`;
}
// the wheel: angle = hue, distance from the centre = saturation
const cv = $('wheel'), cx = cv.getContext('2d'), img = cx.createImageData(W, W);
function drawWheel(l) {
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const dx = x - R + .5, dy = y - R + .5, d = Math.hypot(dx, dy), o = (y * W + x) * 4;
    if (d > R) { img.data[o + 3] = 0; continue; }
    const h = (Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360, hex = hsl2hex(h, Math.min(100, d / R * 100), l);
    img.data[o] = parseInt(hex.slice(1, 3), 16); img.data[o + 1] = parseInt(hex.slice(3, 5), 16); img.data[o + 2] = parseInt(hex.slice(5, 7), 16); img.data[o + 3] = 255;
  }
  cx.putImageData(img, 0, 0);
}
const T = { a: '#3b6df6', b: '#8b5cf6', i: .6, g: .5 }; let act = 1, dark = true, base = {}, lt = 56;
const posOf = hex => { const [h, s] = hex2hsl(hex), r = s / 100 * R, an = h * Math.PI / 180; return [R + Math.cos(an) * r, R + Math.sin(an) * r]; };
const key = n => n === 1 ? 'a' : 'b';
function paint(send = true) {
  [1, 2].forEach(n => { const d = $('d' + n), [x, y] = posOf(T[key(n)]); d.style.left = x + 'px'; d.style.top = y + 'px'; d.style.background = T[key(n)]; d.classList.toggle('on', act === n); $('c' + n).querySelector('i').style.background = T[key(n)]; if (document.activeElement !== $('h' + n)) $('h' + n).value = T[key(n)]; $('c' + n).classList.toggle('on', act === n); });
  $('pv').style.background = grad(T.a, T.b, T.i, dark);
  $('it').style.setProperty('--trk', `linear-gradient(90deg, rgba(128,128,128,.25), ${T.a})`);
  $('gr').style.setProperty('--trk', 'linear-gradient(90deg, rgba(128,128,128,.2), rgba(128,128,128,.6))');
  $('lt').style.setProperty('--trk', 'linear-gradient(90deg, #000, ' + T[key(act)] + ', #fff)');
  if (send) queue();
}
let qt = 0; const queue = () => { if (qt) return; qt = setTimeout(() => { qt = 0; orca.send('preview', { a: T.a, b: T.b, i: T.i, g: T.g }); }, 40); };
function setFromPoint(e) {
  const r = cv.getBoundingClientRect(); let dx = e.clientX - r.left - R, dy = e.clientY - r.top - R; const d = Math.hypot(dx, dy);
  const h = (Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360, s = Math.min(100, d / R * 100); T[key(act)] = hsl2hex(h, s, lt); paint();
}
let drag = false; cv.onpointerdown = e => { drag = true; cv.setPointerCapture(e.pointerId); setFromPoint(e); }; cv.onpointermove = e => { if (drag) setFromPoint(e); }; cv.onpointerup = () => { drag = false; };
const pickActive = n => { act = n; lt = hex2hsl(T[key(n)])[2]; $('lt').value = lt; drawWheel(lt); paint(false); };
$('c1').onclick = () => pickActive(1); $('c2').onclick = () => pickActive(2);
[1, 2].forEach(n => { const f = $('h' + n); f.onfocus = () => pickActive(n); f.oninput = () => { let v = f.value.trim(); if (!v.startsWith('#')) v = '#' + v; if (/^#[0-9a-f]{6}$/i.test(v)) { T[key(n)] = v.toLowerCase(); paint(); } }; f.onkeydown = e => e.stopPropagation(); f.onblur = () => paint(false); });
$('lt').oninput = e => { lt = +e.target.value; const [h, s] = hex2hsl(T[key(act)]); T[key(act)] = hsl2hex(h, s, lt); drawWheel(lt); paint(); };
$('it').oninput = e => { T.i = e.target.value / 100; paint(); }; $('gr').oninput = e => { T.g = e.target.value / 100; paint(); };
const PRE = [['#34e0b8', '#7b61ff'], ['#ff8a5c', '#d6336c'], ['#2f9bff', '#12d6c4'], ['#b56bff', '#ff6bb5'], ['#34c47c', '#0e8f9a'], ['#ffb199', '#ff7e9d'], ['#5865f2', '#1c2060'], ['#9a9aa8', '#4b4b5a']];
$('pre').replaceChildren(...PRE.map(([a, b]) => { const x = document.createElement('button'); x.style.background = `linear-gradient(135deg, ${a}, ${b})`; x.title = 'Preset'; x.onclick = () => { T.a = a; T.b = b; pickActive(act); paint(); }; return x; }));
$('shuf').onclick = () => { const h = Math.random() * 360, off = (Math.random() < .35 ? 150 + Math.random() * 60 : 30 + Math.random() * 50) * (Math.random() < .5 ? 1 : -1); T.a = hsl2hex(h, 70 + Math.random() * 25, 56); T.b = hsl2hex((h + off + 360) % 360, 65 + Math.random() * 30, 52); pickActive(1); paint(); };
$('rst').onclick = () => orca.send('reset'); $('done').onclick = () => orca.send('done'); $('x').onclick = () => orca.send('cancel'); $('clr').onclick = () => orca.send('clearapp');
addEventListener('keydown', e => { if (e.key === 'Escape') orca.send('cancel'); else if (e.key === 'Enter') orca.send('done'); });
orca.on('open', s => {
  dark = s.dark; B.classList.toggle('lt', !s.dark); B.classList.toggle('app', !!s.appColor); $('pn').textContent = s.name; base = s;
  Object.assign(T, { a: s.a, b: s.b, i: s.i, g: s.g }); $('it').value = Math.round(T.i * 100); $('gr').value = Math.round(T.g * 100);
  act = 1; lt = hex2hsl(T.a)[2]; lt = Math.min(80, Math.max(28, lt)); $('lt').value = lt; drawWheel(lt); paint(false);
});
