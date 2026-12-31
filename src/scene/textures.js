/* Procedural textures: every surface is painted and noise-generated here, no image files. */
import * as THREE from 'three';

let seed = 11;
export const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
export const reseed = (s) => { seed = s; };

export const canvas = (w, h = w) => Object.assign(document.createElement('canvas'), { width: w, height: h });

export function texture(c, { srgb = true, repeat } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  t.anisotropy = 8;
  return t;
}

/* tileable value noise, several octaves */
function heightField(n, cell, octaves) {
  const out = new Float32Array(n * n);
  for (let o = 0, amp = 1; o < octaves; o++, amp *= 0.55, cell = Math.max(1, cell >> 1)) {
    const g = Math.ceil(n / cell), lat = Array.from({ length: g * g }, rnd);
    const at = (x, y) => lat[(y % g) * g + (x % g)];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const gx = x / cell, gy = y / cell, x0 = gx | 0, y0 = gy | 0;
      const s = (v) => v * v * (3 - 2 * v), fx = s(gx - x0), fy = s(gy - y0);
      out[y * n + x] += amp * ((at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx) * (1 - fy) + (at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx) * fy);
    }
  }
  return out;
}

/* PBR set: normal + roughness maps derived from a height field */
export function surface({ n = 256, cell = 16, octaves = 4, bump = 2, rough = [0.6, 0.9], repeat = [1, 1], weave = 0 }) {
  const h = heightField(n, cell, octaves);
  if (weave) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) h[y * n + x] += weave * Math.sin((x * Math.PI) / 3) * Math.sin((y * Math.PI) / 3);
  const nc = canvas(n), rc = canvas(n);
  const ni = nc.getContext('2d').createImageData(n, n), ri = rc.getContext('2d').createImageData(n, n);
  const at = (x, y) => h[((y + n) % n) * n + ((x + n) % n)];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const dx = (at(x - 1, y) - at(x + 1, y)) * bump, dy = (at(x, y + 1) - at(x, y - 1)) * bump, len = Math.hypot(dx, dy, 1), i = (y * n + x) * 4;
    ni.data.set([(dx / len) * 127 + 128, (dy / len) * 127 + 128, (1 / len) * 127 + 128, 255], i);
    const r = 255 * (rough[0] + (rough[1] - rough[0]) * Math.min(1, at(x, y) / 2));
    ri.data.set([r, r, r, 255], i);
  }
  nc.getContext('2d').putImageData(ni, 0, 0);
  rc.getContext('2d').putImageData(ri, 0, 0);
  return { normalMap: texture(nc, { srgb: false, repeat }), roughnessMap: texture(rc, { srgb: false, repeat }) };
}

export function speckle(ctx, w, h, count, colors, size = 1.4) {
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = colors[(rnd() * colors.length) | 0];
    ctx.fillRect(rnd() * w, rnd() * h, rnd() * size + 0.4, rnd() * size + 0.4);
  }
}

export function wallpaper() {
  const c = canvas(192), g = c.getContext('2d');
  g.fillStyle = '#ecdcc0'; g.fillRect(0, 0, 192, 192);
  speckle(g, 192, 192, 2600, ['#e2cfae', '#f4e8d0'], 2);
  const sprig = (x, y) => {
    g.save(); g.translate(x, y);
    g.strokeStyle = g.fillStyle = 'rgba(110,128,88,.5)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(0, 22); g.lineTo(0, -2); g.stroke();
    for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 10, 14, 11, 4.5, s * -0.6, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(184,100,104,.55)';
    for (const [px, py, r] of [[0, -14, 7], [-10, -5, 5], [10, -5, 5]]) for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(px + Math.cos(k * 1.256) * r * 0.6, py + Math.sin(k * 1.256) * r * 0.6, r * 0.5, 0, 7); g.fill(); }
    g.restore();
  };
  sprig(48, 48); sprig(144, 144);
  return c;
}

export function petalVeins() {
  const c = canvas(128), g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 128, 0, 0);
  grad.addColorStop(0, '#b9a4a4'); grad.addColorStop(0.35, '#f3ecea'); grad.addColorStop(1, '#ffffff');
  g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = 'rgba(140,80,90,.22)';
  for (let i = -6; i <= 6; i++) { g.lineWidth = i ? 0.8 : 2; g.beginPath(); g.moveTo(64, 128); g.quadraticCurveTo(64 + i * 6, 70, 64 + i * 11, 8 + Math.abs(i) * 4); g.stroke(); }
  return c;
}

export function wing([base, mid, edge]) {
  const c = canvas(256), g = c.getContext('2d');
  const grad = g.createRadialGradient(0, 128, 10, 0, 128, 260);
  grad.addColorStop(0, edge); grad.addColorStop(0.3, base); grad.addColorStop(0.72, mid); grad.addColorStop(1, edge);
  g.fillStyle = grad; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = 'rgba(30,14,6,.75)';
  for (let i = 0; i < 13; i++) { const a = -1.35 + i * 0.22; g.lineWidth = 2.4; g.beginPath(); g.moveTo(4, 128); g.quadraticCurveTo(120, 128 + Math.sin(a) * 80, 4 + Math.cos(a) * 300, 128 + Math.sin(a) * 300); g.stroke(); }
  speckle(g, 256, 256, 1800, ['rgba(255,240,210,.35)', 'rgba(40,20,10,.3)'], 2);
  return c;
}
