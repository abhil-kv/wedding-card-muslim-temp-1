/* Frame, silk drape (cloth simulation), Blender models, reflecting pool, light shafts, butterflies. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import pavilionGlb from './pavilion.glb';
import deerGlb from './deer.glb';
import { canvas, texture, surface, speckle, wing, rnd, reseed } from './textures.js';

/* ---------------- frame ---------------- */
function ring(w, h, band, depth, bevel, material) {
  const rect = (path, x, y) => path.moveTo(-x, -y).lineTo(x, -y).lineTo(x, y).lineTo(-x, y).lineTo(-x, -y);
  const shape = rect(new THREE.Shape(), w / 2 + band, h / 2 + band);
  shape.holes.push(rect(new THREE.Path(), w / 2, h / 2));
  const m = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 4 }), material);
  m.castShadow = m.receiveShadow = true;
  return m;
}

export function makeFrame(scene, cw, ch) {
  const fw = Math.max(13, Math.min(24, cw * 0.042));
  const goldSet = surface({ n: 256, cell: 24, bump: 1.2, rough: [0.22, 0.45], repeat: [0.02, 0.02] });
  const gold = new THREE.MeshStandardMaterial({ color: '#d9ac4e', metalness: 1, ...goldSet });
  const enamel = new THREE.MeshPhysicalMaterial({ color: '#547050', roughness: 0.45, clearcoat: 0.8, clearcoatRoughness: 0.2, normalMap: goldSet.normalMap });
  const add = (o, z) => { o.position.z = z; scene.add(o); };
  add(ring(cw, ch, 4, 6, 1.5, gold), 0);
  add(ring(cw + 8, ch + 8, fw - 8, 4, 1, enamel), 0);
  add(ring(cw + 2 * fw - 8, ch + 2 * fw - 8, 4, 9, 1.5, gold), 0);

  /* eight-point stars, instanced all the way round */
  const star = new THREE.Shape();
  for (let i = 0; i <= 16; i++) { const a = (i * Math.PI) / 8, r = i % 2 ? 0.72 : 1; star[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  star.holes.push(new THREE.Path().absarc(0, 0, 0.36, 0, Math.PI * 2, true));
  const geo = new THREE.ExtrudeGeometry(star, { depth: 0.25, bevelThickness: 0.14, bevelSize: 0.08, bevelSegments: 2 });
  const spots = [], mid = fw / 2, step = fw * 0.86;
  for (const [len, other, horizontal] of [[cw, ch, true], [ch, cw, false]]) {
    const n = Math.round((len + fw) / step);
    for (let i = horizontal ? 0 : 1; i <= (horizontal ? n : n - 1); i++) for (const side of [-1, 1]) {
      const a = -(len / 2 + mid) + ((len + fw) * i) / n, b = side * (other / 2 + mid);
      spots.push(horizontal ? [a, b] : [b, a]);
    }
  }
  const stars = new THREE.InstancedMesh(geo, gold, spots.length), beads = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 10), new THREE.MeshPhysicalMaterial({ color: '#9c2f45', roughness: 0.15, clearcoat: 1 }), spots.length);
  const m = new THREE.Matrix4(), s = fw * 0.34;
  spots.forEach(([x, y], i) => {
    stars.setMatrixAt(i, m.makeScale(s, s, s).setPosition(x, y, 5));
    beads.setMatrixAt(i, m.makeScale(s * 0.3, s * 0.3, s * 0.3).setPosition(x, y, 6));
  });
  stars.castShadow = stars.receiveShadow = true;
  scene.add(stars, beads);
  return fw;
}

/* ---------------- cloth: Verlet particles with distance constraints ---------------- */
export function makeDrape(scene, width, drop, top, z) {
  const NX = 65, NY = 11, PIN = 16;
  const geo = new THREE.PlaneGeometry(width, drop, NX - 1, NY - 1);
  const p = [], prev = [], pinned = [], links = [];
  for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) {
    /* the top edge is gathered between the pins so that it hangs in swags */
    const i = y * NX + x, px = -width / 2 + (width * x) / (NX - 1), py = top - (drop * y) / (NY - 1);
    p[i] = new THREE.Vector3(px, py, z + Math.sin(x * 0.9) * 3);
    prev[i] = p[i].clone();
    pinned[i] = y === 0 && x % PIN === 0;
  }
  const link = (a, b, k) => links.push([a, b, p[a].distanceTo(p[b]) * k]);
  for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) {
    const i = y * NX + x;
    if (x < NX - 1) link(i, i + 1, 1.035);
    if (y < NY - 1) link(i, i + NX, 1);
    if (x < NX - 1 && y < NY - 1) { link(i, i + NX + 1, 1.04); link(i + 1, i + NX, 1.04); }
  }
  const silk = canvas(256), g = silk.getContext('2d');
  g.fillStyle = '#c9d1b0'; g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#b38a35'; g.fillRect(0, 214, 256, 16); g.fillRect(0, 238, 256, 5);
  g.fillStyle = '#f3e7c4'; for (let x = 8; x < 256; x += 16) { g.beginPath(); g.arc(x, 222, 4, 0, 7); g.fill(); }
  speckle(g, 256, 256, 3000, ['rgba(255,255,255,.3)', 'rgba(80,90,50,.18)']);
  const weave = surface({ n: 256, cell: 4, octaves: 2, bump: 1, weave: 0.6, rough: [0.4, 0.6], repeat: [8, 1] });
  const map = texture(silk, { repeat: [6, 1] });
  const mesh = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ map, ...weave, side: THREE.DoubleSide, sheen: 1, sheenColor: new THREE.Color('#fff4d8'), sheenRoughness: 0.35, transparent: true, opacity: 0.93 }));
  mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
  scene.add(mesh);
  const gold = new THREE.MeshStandardMaterial({ color: '#d9ac4e', metalness: 1, roughness: 0.28 });
  for (let x = 0; x < NX; x += PIN) {
    const pin = new THREE.Mesh(new THREE.SphereGeometry(6, 16, 12), gold);
    pin.position.copy(p[x]); pin.castShadow = true; scene.add(pin);
  }
  const d = new THREE.Vector3();
  let gust = 0;
  return {
    push(x, y) { p.forEach((q, i) => { const r = Math.hypot(q.x - x, q.y - y); if (!pinned[i] && r < 90) prev[i].z += (1 - r / 90) * 7; }); },
    update(t) {
      gust = 0.6 + 0.4 * Math.sin(t * 0.7);
      p.forEach((q, i) => {
        if (pinned[i]) return;
        d.subVectors(q, prev[i]).multiplyScalar(0.975);
        prev[i].copy(q);
        q.add(d);
        q.y -= 0.2;
        q.z += gust * 0.085 * (Math.sin(t * 2.3 + q.x * 0.025) + 0.6 * Math.sin(t * 3.7 + q.x * 0.06 + q.y * 0.03));
        q.z += (z - q.z) * 0.004;
      });
      for (let it = 0; it < 6; it++) for (const [a, b, rest] of links) {
        d.subVectors(p[b], p[a]);
        const len = d.length() || 1, wa = pinned[a] ? 0 : 1, wb = pinned[b] ? 0 : 1;
        if (!(wa + wb)) continue;
        d.multiplyScalar((len - rest) / len / (wa + wb));
        if (wa) p[a].add(d);
        if (wb) p[b].sub(d);
      }
      const pos = geo.attributes.position;
      p.forEach((q, i) => pos.setXYZ(i, q.x, q.y, Math.max(q.z, 12)));
      pos.needsUpdate = true;
      geo.computeVertexNormals();
    },
  };
}

/* ---------------- Blender-modelled pavilion and deer ---------------- */
export async function makePavilion(scene, cw, baseX, baseY) {
  const load = (bytes) => new GLTFLoader().parseAsync(bytes.slice().buffer, '');
  const [pav, deer] = await Promise.all([load(pavilionGlb), load(deerGlb)]);
  const stone = surface({ n: 256, cell: 32, bump: 2.2, rough: [0.55, 0.9], repeat: [3, 3] });
  const uv = (root) => root.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = o.receiveShadow = true;
    const n = o.material.name;
    if (['sandstone', 'marble', 'carved'].includes(n)) {
      /* box-project UVs so the procedural stone texture can be applied */
      const p = o.geometry.attributes.position, nr = o.geometry.attributes.normal, t = new Float32Array(p.count * 2);
      for (let i = 0; i < p.count; i++) {
        const ax = Math.abs(nr.getX(i)), ay = Math.abs(nr.getY(i)), az = Math.abs(nr.getZ(i));
        t.set(ax > ay && ax > az ? [p.getZ(i), p.getY(i)] : ay > az ? [p.getX(i), p.getZ(i)] : [p.getX(i), p.getY(i)], i * 2);
      }
      o.geometry.setAttribute('uv', new THREE.BufferAttribute(t, 2));
      o.material.normalMap = stone.normalMap;
      o.material.roughnessMap = stone.roughnessMap;
      o.material.roughness = n === 'marble' ? 0.6 : 1;
    }
  });
  uv(pav.scene); uv(deer.scene);
  const s = cw * 0.132;
  const group = new THREE.Group();
  pav.scene.scale.set(s, s, s * 0.55);
  group.add(pav.scene);
  const doe = deer.scene, fawn = deer.scene.clone();
  doe.scale.setScalar(s * 0.86); doe.position.set(s * 0.2, s * 0.2, s * 0.6); doe.rotation.y = -0.12;
  fawn.scale.setScalar(s * 0.52); fawn.position.set(-s * 0.55, s * 0.2, s * 1.0); fawn.scale.x *= -1; fawn.rotation.y = 0.3;
  group.add(doe, fawn);
  group.position.set(baseX, baseY, cw * 0.075);
  group.rotation.y = -0.16;
  scene.add(group);
  /* the deer breathe and look about */
  return (t) => { doe.rotation.y = -0.12 + Math.sin(t * 0.5) * 0.06; fawn.rotation.z = Math.sin(t * 0.9) * 0.02; doe.scale.y = s * 0.86 * (1 + Math.sin(t * 1.8) * 0.008); };
}

/* ---------------- planar reflection: a lotus pool ---------------- */
export function makePool(scene, rx, ry, x, y, z, res) {
  const shader = {
    name: 'Pool',
    uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uT: { value: 0 } },
    vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec2 vP;
      void main(){ vUv = textureMatrix * vec4(position,1.0); vP = uv*2.0-1.0; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `uniform sampler2D tDiffuse; uniform vec3 color; uniform float uT; varying vec4 vUv; varying vec2 vP;
      void main(){
        float r = length(vP);
        float w = sin(r*34.0 - uT*2.6)*0.5 + sin(vP.x*19.0 + uT*1.7)*sin(vP.y*23.0 - uT*1.3);
        vec4 uv = vUv; uv.xy += vec2(w, w*0.6) * 0.006 * uv.w;
        vec3 refl = texture2DProj(tDiffuse, uv).rgb;
        vec3 col = mix(refl, color, 0.32 + 0.12*r) + vec3(0.10)*smoothstep(0.75, 1.4, w);
        gl_FragColor = vec4(col, 1.0);
      }`,
  };
  const pool = new Reflector(new THREE.CircleGeometry(1, 64), { shader, color: 0x5f8f8a, textureWidth: res, textureHeight: res, clipBias: 0.003 });
  pool.scale.set(rx, ry, 1); pool.position.set(x, y, z); pool.rotation.x = -0.98;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.045, 10, 80), new THREE.MeshStandardMaterial({ color: '#d9ac4e', metalness: 1, roughness: 0.3 }));
  rim.scale.set(rx, ry, (rx + ry) / 2); rim.position.copy(pool.position); rim.rotation.copy(pool.rotation);
  rim.castShadow = true;
  scene.add(pool, rim);
  return (t) => { pool.material.uniforms.uT.value = t; };
}

/* ---------------- volumetric light shafts and dust ---------------- */
export function makeLight(scene, W, H) {
  const time = { value: 0 };
  const beam = new THREE.ShaderMaterial({
    uniforms: { uT: time }, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 v; varying float s; void main(){ v=uv; s=modelMatrix[3].x; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform float uT; varying vec2 v; varying float s;
      void main(){
        float edge = pow(sin(v.x*3.14159), 2.5);
        float fade = smoothstep(0.0, 0.5, v.y) * smoothstep(1.0, 0.8, v.y);
        float haze = 0.7 + 0.3*sin(v.y*9.0 - uT*0.6 + s*0.02 + sin(v.x*7.0 + uT*0.4));
        gl_FragColor = vec4(1.0, 0.82, 0.52, edge*fade*haze*(0.085 + 0.03*sin(uT*0.5 + s)));
      }`,
  });
  const span = Math.hypot(W, H);
  [[-0.38, 70], [-0.1, 130], [0.2, 55], [0.42, 100]].forEach(([at, width]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(width, span * 1.1), beam);
    m.position.set(at * W, H * 0.08, 90); m.rotation.z = 0.55; m.renderOrder = 5;
    scene.add(m);
  });
  reseed(41);
  const n = 160, motes = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 4), new THREE.MeshBasicMaterial({ color: '#fff0c4', transparent: true, opacity: 0.6, depthWrite: false }), n);
  const seeds = Array.from({ length: n }, () => [rnd(), rnd(), rnd(), rnd()]), m = new THREE.Matrix4();
  motes.frustumCulled = false; scene.add(motes);
  return (t) => {
    time.value = t;
    seeds.forEach(([a, b, c, d], i) => {
      const x = (a - 0.5) * W + Math.sin(t * 0.3 + d * 9) * 30, y = (((b + t * (0.008 + c * 0.01)) % 1) - 0.5) * H;
      const r = 0.5 + c * 1.6 * (0.7 + 0.3 * Math.sin(t * 2 + d * 20));
      motes.setMatrixAt(i, m.makeScale(r, r, r).setPosition(x, y, 20 + d * 80));
    });
    motes.instanceMatrix.needsUpdate = true;
  };
}

/* ---------------- butterflies ---------------- */
export function makeButterfly(scene, size, colors) {
  const upper = new THREE.Shape().moveTo(0, 0.02).bezierCurveTo(0.1, 0.65, 0.75, 1.0, 1.0, 0.8).bezierCurveTo(1.15, 0.6, 0.85, 0.15, 0.5, 0.05).lineTo(0, 0.02);
  const lower = new THREE.Shape().moveTo(0, 0).bezierCurveTo(0.45, 0.05, 0.85, -0.15, 0.75, -0.45).bezierCurveTo(0.7, -0.8, 0.45, -0.7, 0.38, -0.95).bezierCurveTo(0.15, -0.75, 0.02, -0.35, 0, 0);
  const geo = new THREE.ShapeGeometry([upper, lower], 16), uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 1.1, (uv.getY(i) + 1) / 2);
  const mat = new THREE.MeshPhysicalMaterial({ map: texture(wing(colors)), side: THREE.DoubleSide, roughness: 0.4, iridescence: 0.5, sheen: 0.4 });
  const root = new THREE.Group(), tilt = new THREE.Group(), wings = [1, -1].map((side) => {
    const pivot = new THREE.Group(), m = new THREE.Mesh(geo, mat);
    m.scale.x = side; m.castShadow = true; pivot.add(m); tilt.add(pivot);
    return [pivot, side];
  });
  const dark = new THREE.MeshStandardMaterial({ color: '#2b1a12', roughness: 0.7 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.75, 4, 10), dark);
  body.position.set(0, -0.05, 0.03); body.castShadow = true; tilt.add(body);
  for (const s of [-1, 1]) {
    const feeler = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0.38, 0.05), new THREE.Vector3(s * 0.08, 0.75, 0.2), new THREE.Vector3(s * 0.3, 0.85, 0.2)), 10, 0.015, 5), dark);
    tilt.add(feeler);
  }
  tilt.rotation.x = -0.5;
  root.add(tilt); root.scale.setScalar(size); scene.add(root);
  let heading = 0;
  return {
    move(x, y, z, t, phase) {
      const dx = x - root.position.x, dy = y - root.position.y;
      if (Math.hypot(dx, dy) > 0.4) {
        const want = Math.atan2(dy, dx) - Math.PI / 2;
        heading += Math.atan2(Math.sin(want - heading), Math.cos(want - heading)) * 0.08;
      }
      root.position.set(x, y, z);
      root.rotation.z = heading;
      const flap = 0.25 + (0.5 + 0.5 * Math.sin(t * 17 + phase)) * 1.05;
      wings.forEach(([pivot, side]) => { pivot.rotation.y = -side * flap; });
    },
    position: root.position,
    set visible(v) { root.visible = v; },
  };
}
