function lensMap(w, h, rad, bez) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'), im = g.createImageData(w, h), d = im.data;
  const hx = w / 2, hy = h / 2, ix = hx - rad, iy = hy - rad, N = 1.5, TH = 22;
  const f = x => Math.pow(1 - Math.pow(1 - x, 4), .25), prof = new Float32Array(256);
  let mx = 0;
  for (let i = 0; i < 256; i++) {
    const t = i / 255, e = 1e-3, slope = (f(Math.min(1, t + e)) - f(Math.max(0, t - e))) / (2 * e);
    const th = Math.atan(slope * (TH / bez)), tr = Math.asin(Math.sin(th) / N), disp = TH * Math.tan(th - tr);
    prof[i] = disp; if (disp > mx) mx = disp;
  }
  for (let i = 0; i < 256; i++) prof[i] /= (mx || 1);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const px = x + .5 - hx, py = y + .5 - hy, qx = Math.abs(px) - ix, qy = Math.abs(py) - iy;
    const ox = Math.max(qx, 0), oy = Math.max(qy, 0), len = Math.hypot(ox, oy);
    const sd = len + Math.min(Math.max(qx, qy), 0) - rad;
    let nx = 0, ny = 0;
    if (len > 0) { nx = ox / len * Math.sign(px); ny = oy / len * Math.sign(py); } else if (qx > qy) nx = Math.sign(px); else ny = Math.sign(py);
    const t = -sd / bez, m = t >= 0 && t < 1 ? prof[Math.round(t * 255)] : 0, i = (y * w + x) * 4;
    d[i] = 128 + nx * m * 127; d[i + 1] = 128 + ny * m * 127; d[i + 2] = 128; d[i + 3] = 255;
  }
  g.putImageData(im, 0, 0); return c.toDataURL();
}
