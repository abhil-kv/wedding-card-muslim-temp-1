/* Procedural plants. Every plant is rooted in one corner of the card; stems grow out of
   that corner, petals and leaves are GPU-instanced, and one wind function moves them all. */
import * as THREE from 'three';
import { texture, petalVeins, surface, rnd, reseed } from './textures.js';

export const windUniform = { value: 0 };
const GROW = 3.2;

/* the same bend used on the CPU (instances) and in the vertex shader (stems) */
const bend = (d, len, t, phase, amp) => amp * Math.min(1.2, d / len) ** 1.6 * (Math.sin(t * 1.3 + phase - d * 0.011) + 0.45 * Math.sin(t * 3.1 + phase * 2 - d * 0.02));

function windMaterial(mat, root, len, phase, amp) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uT = windUniform;
    s.uniforms.uRoot = { value: new THREE.Vector4(root.x, root.y, len, phase) };
    s.uniforms.uAmp = { value: amp };
    s.vertexShader = 'uniform float uT; uniform vec4 uRoot; uniform float uAmp;\n' + s.vertexShader.replace('#include <begin_vertex>', `
      vec3 transformed = vec3(position);
      vec2 r = position.xy - uRoot.xy; float d = length(r);
      float a = uAmp * pow(min(1.2, d / uRoot.z), 1.6) * (sin(uT*1.3 + uRoot.w - d*0.011) + 0.45*sin(uT*3.1 + uRoot.w*2.0 - d*0.02));
      transformed.xy = uRoot.xy + mat2(cos(a), sin(a), -sin(a), cos(a)) * r;`);
  };
  mat.customProgramCacheKey = () => 'wind';
  return mat;
}

/* petal or leaf: a curved, cupped sheet pointing along +Y, one unit long */
function blade(shape, width, cup, curl) {
  const g = new THREE.PlaneGeometry(1, 1, 8, 10), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * 2, v = p.getY(i) + 0.5;
    let w, y = v;
    if (shape === 'notch') { w = Math.sin(Math.min(v, 0.93) * Math.PI * 0.62) ** 0.8; y = v - 0.16 * v ** 5 * (1 - Math.abs(u)) ** 2; }
    else if (shape === 'round') { w = Math.sin(Math.PI * (0.06 + 0.84 * v) ** 0.9) ** 0.6; y = v - 0.14 * v ** 3 * u * u; }
    else if (shape === 'fringe') { w = 0.12 + 0.88 * v ** 0.8; y = v - 0.3 * v ** 3 * u * u + 0.07 * v ** 6 * Math.sin(u * 16); }
    else w = Math.sin(Math.PI * v ** 0.8) ** 0.9;
    p.setXYZ(i, (u * w * width) / 2, y, cup * (u * u * w * width + v * v * 0.5) - curl * v ** 4);
  }
  g.computeVertexNormals();
  return g;
}

function stem(points, r0, r1) {
  const curve = new THREE.CatmullRomCurve3(points), seg = 70, sides = 7;
  const g = new THREE.TubeGeometry(curve, seg, 1, sides), p = g.attributes.position, c = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    curve.getPointAt(i / seg, c);
    const r = r0 + (r1 - r0) * (i / seg);
    for (let j = 0; j <= sides; j++) {
      const k = i * (sides + 1) + j;
      p.setXYZ(k, c.x + (p.getX(k) - c.x) * r, c.y + (p.getY(k) - c.y) * r, c.z + (p.getZ(k) - c.z) * r);
    }
  }
  return g;
}

export function makeGarden(scene, cw, ch) {
  reseed(23);
  const u = cw / 500; // one design unit
  const corner = { bl: [-cw / 2, -ch / 2], br: [cw / 2, -ch / 2], tl: [-cw / 2, ch / 2], tr: [cw / 2, ch / 2] };
  const veins = texture(petalVeins());
  const bark = surface({ n: 128, cell: 8, bump: 3, rough: [0.7, 0.95], repeat: [6, 1] });
  const leafGeo = blade('leaf', 0.46, 0.35, 0.12);
  const geo = { notch: blade('notch', 0.95, 0.22, 0), round: blade('round', 1.15, 0.45, -0.04), fringe: blade('fringe', 1.05, 0.2, 0.05), point: blade('leaf', 0.5, 0.2, 0.3), thin: blade('leaf', 0.34, 0.2, 0.15), leaf: leafGeo };
  const sphere = new THREE.IcosahedronGeometry(1, 2);
  const petalMat = () => new THREE.MeshPhysicalMaterial({ map: veins, side: THREE.DoubleSide, roughness: 0.62, sheen: 0.6, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ffe9ee') });
  const leafMat = new THREE.MeshPhysicalMaterial({ map: veins, side: THREE.DoubleSide, roughness: 0.5, clearcoat: 0.25 });
  const dotMat = new THREE.MeshStandardMaterial({ roughness: 0.5 });
  const plants = [];

  function plant(name, root, { stems, color = '#6d7a48', phase, amp = 0.035, delay, flower, blooms, leaves = 40, leafColors = ['#60794a', '#7f9a5c'], leafSize = 22 }) {
    const [ox, oy] = corner[root];
    const V = ([x, y, z = 14]) => new THREE.Vector3(ox + x * u, oy + y * u, z * u);
    const rootV = new THREE.Vector3(ox, oy, 0), len = 280 * u;
    const parts = new Map(); // kind -> list of instances
    const add = (kind, pos, quat, scale, col, born) => {
      if (!parts.has(kind)) parts.set(kind, []);
      parts.get(kind).push({ pos, quat, scale, col: new THREE.Color(col), born });
    };
    const meshes = [];
    const curves = stems.map(([pts, r0, r1], i) => {
      const points = pts.map(V), g = stem(points, r0 * u, r1 * u);
      const m = new THREE.Mesh(g, windMaterial(new THREE.MeshStandardMaterial({ color, ...bark }), rootV, len, phase, amp));
      m.castShadow = true;
      m.customDepthMaterial = windMaterial(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), rootV, len, phase, amp);
      m.frustumCulled = false;
      scene.add(m);
      meshes.push({ m, count: g.index.count, born: delay + i * 0.35 });
      return new THREE.CatmullRomCurve3(points);
    });
    const q = (rx, ry, rz) => new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'ZYX'));
    for (let i = 0; i < leaves; i++) {
      const c = curves[i % curves.length], f = 0.12 + 0.86 * rnd(), pos = c.getPointAt(f), tan = c.getTangentAt(f);
      const a = Math.atan2(tan.y, tan.x) - Math.PI / 2 + (i % 2 ? 1 : -1) * (0.6 + rnd() * 0.7);
      add('leaf', pos, q((rnd() - 0.5) * 0.9, (rnd() - 0.5) * 0.9, a), leafSize * u * (0.7 + rnd() * 0.6), leafColors[i % 2], delay + f * 2);
    }
    blooms.forEach(([x, y, size, z = 26], i) => {
      const at = V([x, y, z]), born = delay + 1.4 + i * 0.09;
      const face = q((rnd() - 0.5) * 0.7, (rnd() - 0.5) * 0.7, rnd() * 6.28);
      /* short stalk from the closest point of a branch to the flower */
      let best, bd = 1e9;
      curves.forEach((c) => c.getSpacedPoints(50).forEach((pt) => { const d = pt.distanceTo(at); if (d < bd) { bd = d; best = pt; } }));
      const dir = at.clone().sub(best), d = dir.length() || 1;
      add('stalk', best.clone().addScaledVector(dir, 0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()), [1.4 * u, d / 2, 1.4 * u], color, born - 0.5);
      flower(add, at, face, size * u, born);
    });
    const built = [...parts].map(([kind, list]) => {
      const g = kind === 'stalk' ? new THREE.CylinderGeometry(1, 1, 2, 5) : kind === 'dot' ? sphere : geo[kind];
      const mat = kind === 'leaf' ? leafMat : kind === 'dot' || kind === 'stalk' ? dotMat : petalMat();
      const mesh = new THREE.InstancedMesh(g, mat, list.length);
      list.forEach((it, i) => mesh.setColorAt(i, it.col));
      mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
      scene.add(mesh);
      return { mesh, list };
    });
    plants.push({ root: rootV, len, phase, amp, meshes, built });
  }

  /* ---- flower heads: each is a recipe of instanced petals ---- */
  const Z = new THREE.Vector3(0, 0, 1), X = new THREE.Vector3(1, 0, 0);
  const petals = (add, kind, at, face, n, size, tilt, col, born, turn = 0, lift = 0) => {
    for (let i = 0; i < n; i++) {
      const quat = face.clone().multiply(new THREE.Quaternion().setFromAxisAngle(Z, (i / n) * Math.PI * 2 + turn)).multiply(new THREE.Quaternion().setFromAxisAngle(X, tilt + (rnd() - 0.5) * 0.15));
      add(kind, at.clone().add(new THREE.Vector3(0, 0, lift).applyQuaternion(face)), quat, size * (0.9 + rnd() * 0.2), col, born);
    }
  };
  const dot = (add, at, face, dx, dy, dz, r, col, born) => add('dot', at.clone().add(new THREE.Vector3(dx, dy, dz).applyQuaternion(face)), face, r, col, born);
  const stamens = (add, at, face, s, col, born, n = 8) => { for (let i = 0; i < n; i++) dot(add, at, face, Math.cos(i * 2.4) * s * (0.1 + 0.2 * rnd()), Math.sin(i * 2.4) * s * (0.1 + 0.2 * rnd()), s * 0.3, s * 0.05, col, born); };

  const cherry = (add, at, face, s, born) => {
    petals(add, 'notch', at, face, 5, s, 0.25, rnd() > 0.4 ? '#f4a9bb' : '#fbd0d9', born);
    dot(add, at, face, 0, 0, s * 0.05, s * 0.14, '#a8384f', born);
    stamens(add, at, face, s, '#f2c14e', born);
  };
  const rose = (add, at, face, s, born) => {
    const hue = rnd() > 0.5 ? ['#e98d96', '#de6f7d', '#cf5a6c', '#b84458'] : ['#f2b0a8', '#e99590', '#da7b7c', '#c46068'];
    petals(add, 'round', at, face, 6, s, 0.2, hue[0], born);
    petals(add, 'round', at, face, 5, s * 0.78, 0.6, hue[1], born, 0.5, s * 0.08);
    petals(add, 'round', at, face, 4, s * 0.56, 1, hue[2], born, 1.1, s * 0.14);
    petals(add, 'round', at, face, 3, s * 0.38, 1.3, hue[3], born, 2, s * 0.18);
  };
  const carnation = (add, at, face, s, born) => {
    petals(add, 'fringe', at, face, 9, s, 0.35, '#d4494e', born);
    petals(add, 'fringe', at, face, 7, s * 0.8, 0.7, '#e26a66', born, 0.3, s * 0.08);
    petals(add, 'fringe', at, face, 5, s * 0.58, 1.05, '#f09088', born, 0.9, s * 0.14);
  };
  const jasmine = (add, at, face, s, born) => {
    petals(add, 'point', at, face, 6, s, 0.3, '#fffdf4', born);
    dot(add, at, face, 0, 0, s * 0.1, s * 0.13, '#e5b23b', born);
  };
  const lily = (add, at, face, s, born) => {
    petals(add, 'point', at, face, 3, s, 0.55, '#f08a3e', born);
    petals(add, 'point', at, face, 3, s * 0.9, 0.55, '#f6a65c', born, Math.PI / 3, s * 0.03);
    for (let i = 0; i < 6; i++) dot(add, at, face, Math.cos(i) * s * 0.22, Math.sin(i) * s * 0.22, s * 0.55, s * 0.045, '#7a2f16', born);
    dot(add, at, face, 0, 0, s * 0.08, s * 0.1, '#c9a227', born);
  };

  plant('cherry', 'bl', {
    phase: 0, delay: 0.1, color: '#6b4536', flower: cherry, leaves: 26, leafSize: 20,
    stems: [[[[0, 0], [30, 50], [34, 112], [20, 168], [24, 226, 20]], 9, 2], [[[0, 0], [52, 40], [92, 98], [132, 108]], 7, 1.5], [[[0, 0], [70, 32], [130, 48], [188, 36]], 6, 1.5]],
    blooms: [[24, 232, 19], [2, 196, 16], [44, 178, 21], [16, 142, 23], [56, 122, 18], [6, 92, 17], [50, 80, 24, 36], [92, 108, 22], [134, 114, 18], [120, 80, 17], [86, 58, 25, 40], [30, 40, 20, 42], [136, 46, 21], [190, 40, 16], [166, 62, 14]],
  });
  plant('carnation', 'bl', {
    phase: 2.1, delay: 0.6, flower: carnation, leaves: 34, leafColors: ['#5d7a62', '#86a284'], leafSize: 30,
    stems: [[[[0, 0, 30], [60, 14, 34], [108, 50, 36], [118, 92, 36]], 4, 2.5], [[[0, 0, 30], [80, 4, 34], [160, 24, 38], [196, 66, 38]], 4, 2.5], [[[0, 0, 34], [120, -2, 40], [218, 6, 44], [256, 30, 44]], 3.5, 2]],
    blooms: [[118, 100, 31, 40], [198, 74, 27, 44], [260, 36, 23, 48], [84, 36, 20, 52]],
  });
  plant('rose', 'tr', {
    phase: 4, delay: 0.3, color: '#5f6e3c', flower: rose, leaves: 62, leafSize: 24, leafColors: ['#47663a', '#6c8c4c'],
    stems: [[[[0, 0], [-46, -10], [-102, -8], [-172, -16]], 6, 1.5], [[[0, 0], [-8, -52], [-12, -108], [2, -170]], 6, 1.5], [[[0, 0], [-34, -34], [-58, -66], [-52, -92]], 4, 1.5]],
    blooms: [[-24, -24, 36, 30], [-84, -8, 27], [-4, -84, 26], [-60, -66, 20, 36], [-138, -18, 18], [2, -144, 17], [-172, -10, 11], [6, -182, 11]],
  });
  plant('jasmine', 'tl', {
    phase: 1, delay: 0.8, color: '#58743f', flower: jasmine, leaves: 58, leafSize: 17, amp: 0.045, leafColors: ['#3f6b41', '#6e9458'],
    stems: [[[[0, 0], [38, -14], [78, -10], [128, -26]], 3.5, 1], [[[0, 0], [10, -48], [-4, -100], [12, -168], [-2, -226]], 3.5, 1]],
    blooms: [[28, -20, 17], [58, -4, 13], [88, -24, 15], [132, -30, 11], [16, -52, 15], [-8, -88, 13], [14, -124, 11], [8, -168, 15], [-6, -206, 11], [-2, -236, 9], [52, -30, 10]],
  });
  plant('lily', 'br', {
    phase: 3.2, delay: 0.9, flower: lily, leaves: 30, leafSize: 46, amp: 0.028, leafColors: ['#53703f', '#789455'],
    stems: [[[[0, 0, 8], [10, 100, 12], [-8, 210, 18], [6, 318, 22], [-10, 392, 24]], 5, 2], [[[0, 0, 8], [18, 80, 10], [2, 190, 16], [-30, 268, 24]], 4, 2]],
    blooms: [[-10, 398, 34, 30], [-32, 278, 30, 34], [12, 332, 22, 26]],
  });

  /* ---- animate: growth from the roots, then wind ---- */
  const m4 = new THREE.Matrix4(), pos = new THREE.Vector3(), quat = new THREE.Quaternion(), turn = new THREE.Quaternion(), scl = new THREE.Vector3();
  const ease = (v) => 1 - (1 - Math.max(0, Math.min(1, v))) ** 3;
  return function update(t, wind) {
    windUniform.value = wind;
    for (const p of plants) {
      for (const { m, count, born } of p.meshes) m.geometry.setDrawRange(0, Math.floor((ease((t - born) / GROW) * count) / 3) * 3);
      for (const { mesh, list } of p.built) {
        list.forEach((it, i) => {
          const dx = it.pos.x - p.root.x, dy = it.pos.y - p.root.y, d = Math.hypot(dx, dy);
          const a = bend(d, p.len, wind, p.phase, p.amp), c = Math.cos(a), s = Math.sin(a);
          pos.set(p.root.x + c * dx - s * dy, p.root.y + s * dx + c * dy, it.pos.z);
          turn.setFromAxisAngle(Z, a + 0.05 * Math.sin(wind * 2.7 + i));
          quat.multiplyQuaternions(turn, it.quat);
          const g = ease((t - it.born) / 1.1);
          if (Array.isArray(it.scale)) scl.set(...it.scale).multiplyScalar(g); else scl.setScalar(it.scale * g);
          mesh.setMatrixAt(i, m4.compose(pos, quat, scl));
        });
        mesh.instanceMatrix.needsUpdate = true;
      }
    }
  };
}
