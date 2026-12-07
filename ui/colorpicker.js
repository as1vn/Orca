function hexToRgb(h) { h = h.replace('#', ''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
function rgbToHex(r, g, b) { return '#' + [r, g, b].map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join(''); }
function rgbToHsv(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d) { if (mx === r) h = ((g - b) / d) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4; h *= 60; if (h < 0) h += 360; }
  return [h, mx ? d / mx : 0, mx];
}
function hsvToRgb(h, s, v) {
  const c = v * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = v - c;
  let r = 0, g = 0, b = 0;
  if (h < 60) { r = c; g = x; } else if (h < 120) { r = x; g = c; } else if (h < 180) { g = c; b = x; }
  else if (h < 240) { g = x; b = c; } else if (h < 300) { r = x; b = c; } else { r = c; b = x; }
  return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
}
// one colour -> a pretty two-colour gradient
function gradFrom(hex) {
  const [h, s, v] = rgbToHsv(...hexToRgb(hex));
  return [hex, rgbToHex(...hsvToRgb((h + 42) % 360, Math.min(1, s * 0.9 + 0.05), Math.min(1, v * 0.95 + 0.05)))];
}
function createPicker(root, hex, onChange) {
  root.classList.add('cp');
  root.innerHTML = '<div class="cp-sv"><i class="cp-knob"></i></div><input class="cp-hue" type="range" min="0" max="360" step="1"><div class="cp-row"><span class="cp-prev"></span><input class="cp-hex" maxlength="7" spellcheck="false"></div>';
  const sv = root.querySelector('.cp-sv'), knob = root.querySelector('.cp-knob'), hue = root.querySelector('.cp-hue');
  const hexIn = root.querySelector('.cp-hex'), prev = root.querySelector('.cp-prev');
  let h = 0, s = 1, v = 1;
  const cur = () => rgbToHex(...hsvToRgb(h, s, v));
  function paint() {
    sv.style.background = `linear-gradient(to top,#000,transparent),linear-gradient(to right,#fff,hsl(${h} 100% 50%))`;
    knob.style.left = s * 100 + '%'; knob.style.top = (1 - v) * 100 + '%';
    hue.value = h;
    const c = cur(); prev.style.background = c;
    if (document.activeElement !== hexIn) hexIn.value = c;
  }
  function setFromHex(x) { if (!/^#[0-9a-f]{6}$/i.test(x)) return; [h, s, v] = rgbToHsv(...hexToRgb(x)); paint(); }
  const pick = e => {
    const r = sv.getBoundingClientRect();
    s = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    v = 1 - Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
    paint(); onChange(cur());
  };
  sv.onpointerdown = e => { sv.setPointerCapture(e.pointerId); pick(e); sv.onpointermove = pick; };
  sv.onpointerup = () => { sv.onpointermove = null; };
  hue.oninput = () => { h = +hue.value; paint(); onChange(cur()); };
  hexIn.oninput = () => { let x = hexIn.value.trim(); if (x[0] !== '#') x = '#' + x; if (/^#[0-9a-f]{6}$/i.test(x)) { setFromHex(x); onChange(cur()); } };
  hexIn.onblur = () => { hexIn.value = cur(); };
  setFromHex(hex);
  return { set: setFromHex, get: cur };
}
