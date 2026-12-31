/* The closed invitation: two gatefold doors, a satin ribbon with a bow, and an A&A seal.
   open() runs: seal lifts, bow unties, ribbon falls (Verlet), doors swing open. */
import * as THREE from 'three';
import { canvas, texture, surface, speckle, reseed } from './textures.js';

const clamp = (v) => Math.max(0, Math.min(1, v));
const smooth = (v) => { const q = clamp(v); return q * q * (3 - 2 * q); };
export const CARD_STARTS = 2.1; // seconds after the tap when the card begins to animate
const DONE = 3.9;

function coverArt(w, h) {
  const res = 2, c = canvas(w * res, h * res), mc = canvas(w * res, h * res);
  const g = c.getContext('2d'), m = mc.getContext('2d');
  g.scale(res, res); m.scale(res, res);
  const bg = g.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, h * 0.65);
  bg.addColorStop(0, '#55755a'); bg.addColorStop(1, '#2c4534');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  m.fillStyle = '#000'; m.fillRect(0, 0, w, h);
  reseed(9);
  speckle(g, w, h, (w * h) / 30, ['rgba(255,255,255,.07)', 'rgba(0,0,0,.14)']);
  /* gold foil is drawn twice: once as colour, once into the metalness map */
  const foil = (width, path, alpha = 1) => {
    for (const [ctx, col] of [[g, `rgba(226,188,104,${alpha})`], [m, `rgba(255,255,255,${alpha})`]]) {
      ctx.strokeStyle = col; ctx.lineWidth = width; ctx.beginPath(); path(ctx); ctx.stroke();
    }
  };
  const step = 46;
  for (let y = 0; y <= h + step; y += step) for (let x = (w / 2) % step; x <= w + step; x += step) {
    foil(0.8, (k) => {
      for (let i = 0; i <= 16; i++) { const a = (i * Math.PI) / 8, r = i % 2 ? 12 : 19; k[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r); }
    }, 0.55);
  }
  for (const [i, lw] of [[9, 3], [17, 1], [23, 1]]) foil(lw, (k) => k.rect(i, i, w - 2 * i, h - 2 * i));
  /* pointed arch framing the centre */
  for (const [inset, lw] of [[36, 2.5], [44, 1]]) foil(lw, (k) => {
    k.moveTo(inset, h - inset); k.lineTo(inset, h * 0.24);
    k.bezierCurveTo(inset, h * 0.12, w * 0.36, h * 0.13, w / 2, inset);
    k.bezierCurveTo(w * 0.64, h * 0.13, w - inset, h * 0.12, w - inset, h * 0.24);
    k.lineTo(w - inset, h - inset); k.closePath();
  });
  foil(2, (k) => { k.moveTo(w / 2 - 3, 0); k.lineTo(w / 2 - 3, h); k.moveTo(w / 2 + 3, 0); k.lineTo(w / 2 + 3, h); });
  return [c, mc];
}

function sealArt() {
  const c = canvas(512), g = c.getContext('2d');
  const bg = g.createRadialGradient(190, 170, 20, 256, 256, 300);
  bg.addColorStop(0, '#f7dc93'); bg.addColorStop(0.6, '#d5a748'); bg.addColorStop(1, '#a97c29');
  g.fillStyle = bg; g.fillRect(0, 0, 512, 512);
  g.strokeStyle = g.fillStyle = '#5d3f0c';
  for (const [r, lw] of [[228, 7], [188, 3]]) { g.lineWidth = lw; g.beginPath(); g.arc(256, 256, r, 0, 7); g.stroke(); }
  for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; g.beginPath(); g.arc(256 + Math.cos(a) * 208, 256 + Math.sin(a) * 208, 7, 0, 7); g.fill(); }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '700 128px Cinzel, serif';
  g.shadowColor = 'rgba(255,244,200,.9)'; g.shadowOffsetX = g.shadowOffsetY = 4;
  g.fillText('A&A', 256, 264);
  return c;
}

/* a satin strip: `n` cross-sections of 3 vertices each */
function strip(n, material) {
  const geo = new THREE.BufferGeometry(), idx = [], uv = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) uv.push(j / 2, i / (n - 1));
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < 2; j++) { const a = i * 3 + j; idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4); }
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 9), 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
  const set = (i, j, v) => geo.attributes.position.setXYZ(i * 3 + j, v.x, v.y, v.z);
  const done = () => { geo.attributes.position.needsUpdate = true; geo.computeVertexNormals(); };
  return { mesh, set, done };
}

/* a strip driven by Verlet particles with distance constraints */
function ribbonCloth(n, place, material) {
  const s = strip(n, material), p = [], prev = [], links = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { p.push(place(i, j)); prev.push(p.at(-1).clone()); }
  const link = (a, b) => links.push([a, b, p[a].distanceTo(p[b])]);
  for (let i = 0; i < n; i++) {
    const a = i * 3;
    link(a, a + 1); link(a + 1, a + 2); link(a, a + 2);
    if (i < n - 1) for (let j = 0; j < 3; j++) { link(a + j, a + j + 3); if (j < 2) { link(a + j, a + j + 4); link(a + j + 1, a + j + 3); } }
  }
  const draw = () => { p.forEach((v, k) => s.set((k / 3) | 0, k % 3, v)); s.done(); };
  draw();
  const d = new THREE.Vector3();
  return {
    mesh: s.mesh, p, prev,
    step(pinned, { stretch = 1, floor, wind = 0 }) {
      p.forEach((v, k) => {
        if (pinned((k / 3) | 0)) return;
        d.subVectors(v, prev[k]).multiplyScalar(0.975);
        prev[k].copy(v);
        v.add(d);
        v.y -= 0.55;
        v.z += wind * Math.sin(v.y * 0.05 + (k % 3));
      });
      for (let it = 0; it < 8; it++) for (const [a, b, rest] of links) {
        d.subVectors(p[b], p[a]);
        const len = d.length() || 1, wa = pinned((a / 3) | 0) ? 0 : 1, wb = pinned((b / 3) | 0) ? 0 : 1;
        if (!(wa + wb)) continue;
        d.multiplyScalar((len - rest * stretch) / len / (wa + wb));
        if (wa) p[a].add(d);
        if (wb) p[b].sub(d);
      }
      p.forEach((v) => { v.z = Math.max(v.z, floor); });
      draw();
    },
  };
}

export function makeCover(scene, { width, height, centerY, dist, anisotropy }) {
  const z = width * 0.36;
  const k = (dist - z) / dist; // shrink so that, this close to the camera, it matches the card
  const root = new THREE.Group();
  root.position.z = z; root.scale.set(k, k, 1);
  scene.add(root);
  const W = width + 4, H = height + 4, Y = centerY;

  /* doors */
  const [art, metal] = coverArt(W, H);
  const weave = surface({ n: 256, cell: 4, octaves: 2, bump: 0.9, weave: 0.5, rough: [0.55, 0.75], repeat: [W / 200, H / 256] });
  const doors = [-1, 1].map((side) => {
    const map = texture(art), metalnessMap = texture(metal, { srgb: false });
    for (const t of [map, metalnessMap]) { t.repeat.set(0.5, 1); t.offset.x = side < 0 ? 0 : 0.5; t.anisotropy = anisotropy; }
    const face = new THREE.MeshStandardMaterial({ map, metalnessMap, metalness: 0.85, normalMap: weave.normalMap, roughness: 0.48, transparent: true, envMapIntensity: 1.3 });
    const lining = new THREE.MeshStandardMaterial({ color: '#efe2c4', roughness: 0.85, transparent: true });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(W / 2, H, 3), [lining, lining, lining, lining, face, lining]);
    mesh.position.x = (-side * W) / 4; // hinge at the outer edge
    mesh.castShadow = mesh.receiveShadow = true;
    const hinge = new THREE.Group();
    hinge.position.x = (side * W) / 2; hinge.add(mesh); root.add(hinge);
    return { hinge, side, mats: [face, lining] };
  });

  /* satin */
  const silk = surface({ n: 128, cell: 2, octaves: 2, bump: 0.5, rough: [0.26, 0.42], repeat: [2, 14] });
  const satin = new THREE.MeshPhysicalMaterial({ color: '#8f2440', ...silk, side: THREE.DoubleSide, sheen: 1, sheenColor: new THREE.Color('#ff9fb0'), sheenRoughness: 0.3, clearcoat: 0.35, transparent: true, envMapIntensity: 1.5 });
  const R = Math.max(32, Math.min(52, width * 0.13)); // seal radius
  const bw = R * 0.66; // ribbon width
  const halves = [-1, 1].map((side) => {
    const r = ribbonCloth(34, (i, j) => new THREE.Vector3(side * (W / 2 + 4) * (1 - i / 33), Y + (j - 1) * (bw / 2), 5 + Math.sin(i * 0.5) * 0.8 + (j === 1 ? 1.2 : 0)), satin);
    root.add(r.mesh);
    return r;
  });
  const tails = [-1, 1].map((side) => {
    const n = 22, len = R * 3.1;
    const r = ribbonCloth(n, (i, j) => {
      const q = i / (n - 1), x = side * (R * 0.2 + q * R * 1.5 + Math.sin(q * 3) * R * 0.12);
      const notch = i === n - 1 && j === 1 ? bw * 0.45 : 0; // swallow-tail end
      return new THREE.Vector3(x + (j - 1) * (bw * 0.42), Y - q * len + notch + (j - 1) * side * q * 6, 8 + (j === 1 ? 2 : 0) + (side > 0 ? 0.6 : 0));
    }, satin);
    root.add(r.mesh);
    return r;
  });

  /* bow loops: ribbon swept along a teardrop curve that shrinks as the bow is pulled */
  const M = 40;
  const loops = [-1, 1].map((side) => { const s = strip(M, satin); root.add(s.mesh); return { s, side }; });
  const at = new THREE.Vector3(), next = new THREE.Vector3(), across = new THREE.Vector3(), v = new THREE.Vector3();
  const teardrop = (u, side, size, out) => {
    const a = u * Math.PI;
    out.set(side * R * 2.15 * size * Math.sin(a) ** 0.75, Y + size * R * (Math.sin(a * 2) * -0.62 + Math.sin(a) * 0.34), 10 + Math.sin(a) * R * 0.34 * size);
  };
  function drawLoops(size) {
    for (const { s, side } of loops) {
      for (let i = 0; i < M; i++) {
        const u = i / (M - 1);
        teardrop(u, side, size, at); teardrop(Math.min(1, u + 0.01), side, size, next);
        if (i === M - 1) { teardrop(u - 0.01, side, size, next); next.sub(at).negate(); } else next.sub(at);
        across.set(-next.y, next.x, 0).normalize();
        const half = (bw / 2) * (0.35 + 0.65 * Math.sin(u * Math.PI) ** 0.6) * Math.min(1, size * 2 + 0.15);
        for (let j = 0; j < 3; j++) {
          v.copy(at).addScaledVector(across, (j - 1) * half * 0.85);
          v.z += (j - 1) * half * 0.5 * side + (j === 1 ? -3 : 0); // twist and crease
          s.set(i, j, v);
        }
      }
      s.done();
      s.mesh.visible = size > 0.02;
    }
  }
  drawLoops(1);

  const knot = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), satin);
  knot.scale.set(R * 0.5, R * 0.42, R * 0.25); knot.position.set(0, Y, 14); knot.castShadow = true;
  root.add(knot);

  /* seal */
  const gold = new THREE.MeshStandardMaterial({ color: '#d9ac4e', metalness: 1, roughness: 0.3, transparent: true, envMapIntensity: 1.8 });
  const rim = new THREE.Shape();
  for (let i = 0; i <= 160; i++) { const a = (i / 160) * Math.PI * 2, r = R * (1 + 0.045 * Math.sin(a * 16)); rim[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  const seal = new THREE.Group();
  const base = new THREE.Mesh(new THREE.ExtrudeGeometry(rim, { depth: 6, bevelThickness: 3, bevelSize: 2, bevelSegments: 4 }), gold);
  const sealTex = texture(sealArt());
  const top = new THREE.Mesh(new THREE.CircleGeometry(R * 0.9, 64), new THREE.MeshStandardMaterial({ map: sealTex, bumpMap: sealTex, bumpScale: 2, metalness: 0.55, roughness: 0.34, transparent: true, envMapIntensity: 1.3 }));
  top.position.z = 9.4;
  base.castShadow = true;
  seal.add(base, top);
  seal.position.set(0, Y, R * 0.42);
  root.add(seal);

  let release = false, sim = 0, last = 0, gone = false;
  return {
    radius: R,
    /* e = seconds since the tap, or -1 while closed. Returns true once fully open. */
    update(e, time) {
      if (gone) return true;
      if (e < 0) { // waiting: the seal glints and bobs
        seal.rotation.y = Math.sin(time * 1.3) * 0.12;
        seal.scale.setScalar(1 + Math.sin(time * 2.4) * 0.02);
        return false;
      }
      const lift = smooth(e / 0.9);
      seal.position.set(lift * R * 0.4, Y + lift * R * 2.2, R * 0.42 + Math.sin(lift * 2.2) * 70);
      seal.rotation.set(-lift * 0.9, lift * 2.6, lift * 0.5);
      const fade = 1 - smooth((e - 0.45) / 0.5);
      gold.opacity = top.material.opacity = fade; seal.visible = fade > 0.01;

      const pull = smooth((e - 0.2) / 0.8);
      drawLoops(1 - pull);
      knot.scale.set(R * 0.5, R * 0.42, R * 0.25).multiplyScalar(1 - smooth((e - 0.85) / 0.3));
      release ||= e > 1.0;
      for (sim += Math.min(0.1, time - last); sim >= 1 / 60; sim -= 1 / 60) {
        if (e < 0.2) continue;
        tails.forEach((t, i) => {
          if (!release) { // the hand pulls the two ends apart and down
            const end = t.p.length - 2, side = i ? 1 : -1;
            for (let j = -1; j <= 1; j++) { t.p[end + j].x += side * 1.5 * (1 - pull); t.p[end + j].y -= 1.6 * (1 - pull); }
          }
          t.step((row) => !release && row === 0, { stretch: 1 + pull * 0.35, floor: 4, wind: 0.05 });
        });
        halves.forEach((h) => h.step((row) => row === 0 || (!release && row === 33), { floor: 4, wind: 0.04 }));
      }
      last = time;
      satin.opacity = 1 - smooth((e - 1.6) / 0.6);
      if (e > 2.2) [...halves, ...tails, ...loops.map((l) => l.s)].forEach((r) => { r.mesh.visible = false; });
      knot.visible = e < 1.2;

      const swing = smooth((e - 1.45) / 2);
      doors.forEach(({ hinge, side, mats }) => {
        hinge.rotation.y = side * swing * 2.0;
        mats.forEach((mat) => { mat.opacity = 1 - smooth((e - 3.1) / 0.75); });
      });
      if (e > DONE) { gone = true; root.visible = false; }
      return gone;
    },
    prime(time) { last = time; },
    skip() { gone = true; root.visible = false; },
  };
}
