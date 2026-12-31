/* Scene assembly, interaction, post-processing (click ripples + colour grade). */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { texture, surface, wallpaper } from './textures.js';
import { makeCardFace, fontsReady, TEXT_END } from './card.js';
import { makeGarden } from './flora.js';
import { makeCover, CARD_STARTS } from './cover.js';
import { makeFrame, makeDrape, makePavilion, makePool, makeLight, makeButterfly } from './props.js';

const RIPPLES = 6;
const Grade = {
  uniforms: {
    tDiffuse: { value: null }, uRes: { value: new THREE.Vector2() }, uT: { value: 0 },
    uRipple: { value: Array.from({ length: RIPPLES }, () => new THREE.Vector3(0, 0, -99)) },
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 uRes; uniform float uT; uniform vec3 uRipple[${RIPPLES}]; varying vec2 vUv;
    void main(){
      vec2 px = vUv*uRes, off = vec2(0.0); float shine = 0.0;
      for(int i=0;i<${RIPPLES};i++){
        float age = uT - uRipple[i].z;
        if(age < 0.0 || age > 2.6) continue;
        vec2 d = px - uRipple[i].xy; float r = length(d) + 0.001;
        float band = r - age*330.0;                       /* expanding wave front */
        float env = exp(-pow(band/(38.0 + age*40.0), 2.0)) * exp(-age*1.35) * smoothstep(0.0, 24.0, r);
        float wave = sin(band*0.115);
        off += (d/r) * wave * env * 17.0;
        shine += cos(band*0.115) * env * dot(d/r, normalize(vec2(-0.6, 0.8)));
      }
      vec2 uv = (px - off)/uRes;
      vec2 ca = off/uRes*0.12;                            /* slight colour fringing in the water */
      vec3 c = vec3(texture2D(tDiffuse, uv+ca).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv-ca).b);
      c += shine*0.16;
      /* colour grade: warm highlights, cool-green shadows, gentle contrast, soft shoulder, vignette */
      float l = dot(c, vec3(0.2126,0.7152,0.0722));
      c = mix(vec3(l), c, 1.08);
      c *= mix(vec3(0.95,1.0,0.99), vec3(1.035,1.0,0.945), smoothstep(0.05, 0.7, l));
      c = pow(max(c, 0.0)/0.18, vec3(1.05))*0.18;
      c = min(c, 0.8 + 0.2*(1.0 - exp(-max(c-0.8, 0.0)/0.2)));
      vec2 v = vUv - 0.5;
      c *= 1.0 - 0.28*smoothstep(0.3, 0.75, length(v));
      c += (fract(sin(dot(px + fract(uT), vec2(12.9898,78.233)))*43758.5453) - 0.5) * 0.006;
      gl_FragColor = vec4(c, 1.0);
    }`,
};

export async function createScene(host, { still, opened, onOpened }) {
  /* throws when WebGL is unavailable, and the page then shows the flat card */
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  await fontsReady();

  const vw = host.clientWidth, vh = window.innerHeight, pad = 48; // 3rem
  const cardOuter = Math.max(Math.min(vw - 2 * pad, 600, (vh - 2 * pad) / 1.75), Math.min(vw - 2 * pad, 440));
  const fwGuess = Math.max(13, Math.min(24, cardOuter * 0.042));
  const cw = cardOuter - 2 * fwGuess;
  const H = Math.max(vh, cw * 1.96 + 2 * (pad + fwGuess)), W = vw;
  const ch = H - 2 * (pad + fwGuess);
  const dpr = Math.min(window.devicePixelRatio || 1, W * H > 1.2e6 ? 1.5 : 2);

  renderer.setPixelRatio(dpr);
  renderer.setSize(W, H);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  host.style.height = `${H}px`;
  host.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  const fov = 24, dist = H / 2 / Math.tan((fov * Math.PI) / 360);
  const camera = new THREE.PerspectiveCamera(fov, W / H, dist * 0.3, dist * 2);
  camera.position.z = dist;

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.38;
  const sun = new THREE.DirectionalLight('#ffe6bd', 1.6);
  sun.position.set(-W * 0.45, H * 0.4, Math.max(W, H) * 0.75);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const half = Math.hypot(W, H) / 2;
  Object.assign(sun.shadow.camera, { left: -half, right: half, top: half, bottom: -half, near: 1, far: Math.max(W, H) * 3 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 1.2; sun.shadow.radius = 3;
  scene.add(sun, new THREE.HemisphereLight('#fff6e6', '#8a7a66', 0.22));

  /* wall behind, paper card in front */
  const wallSet = surface({ n: 256, cell: 8, bump: 1.6, rough: [0.75, 0.95], repeat: [(W * 1.2) / 256, (H * 1.2) / 256] });
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.2, H * 1.2), new THREE.MeshStandardMaterial({ color: '#d2cab6', map: texture(wallpaper(), { repeat: [(W * 1.2) / 110, (H * 1.2) / 110] }), ...wallSet }));
  wall.position.z = -26; wall.receiveShadow = true;
  scene.add(wall);

  const face = makeCardFace(cw, ch, Math.min(2, dpr * 1.15));
  const faceTex = texture(face.canvas);
  const grain = surface({ n: 256, cell: 4, octaves: 3, bump: 0.7, rough: [0.82, 0.95], repeat: [cw / 256, ch / 256] });
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(cw, ch), new THREE.MeshStandardMaterial({ map: faceTex, ...grain, envMapIntensity: 0.8 }));
  paper.receiveShadow = true;
  const board = new THREE.Mesh(new THREE.BoxGeometry(cw + 2 * fwGuess, ch + 2 * fwGuess, 24), new THREE.MeshStandardMaterial({ color: '#cdbb94' }));
  board.position.z = -13; board.castShadow = true;
  scene.add(paper, board);

  makeFrame(scene, cw, ch);
  const drape = makeDrape(scene, cw * 0.66, cw * 0.075, ch / 2 + fwGuess * 0.6, 40);
  const garden = makeGarden(scene, cw, ch);
  const px = cw / 2 - cw * 0.23, baseY = -ch / 2 + cw * 0.1;
  const deer = await makePavilion(scene, cw, px, baseY);
  const pool = makePool(scene, cw * 0.25, cw * 0.11, px - cw * 0.02, baseY - cw * 0.05, cw * 0.13, 512);
  const light = makeLight(scene, W, H);

  const bSize = Math.max(17, cw * 0.042);
  const palettes = [['#e8842c', '#f6b84a', '#3a1a0a'], ['#3f87b5', '#8fd0e0', '#12263a'], ['#c9476a', '#f0a0b0', '#3c1020']];
  const paths = [
    [[-0.36, -0.28], [-0.2, -0.02], [0.4, 0.06], [0.34, 0.4], [-0.05, 0.3], [-0.42, 0.04]],
    [[0.34, 0.36], [0.1, 0.1], [-0.3, -0.2], [-0.2, -0.4], [0.2, -0.24], [0.45, 0.02]],
    [[0.2, -0.3], [0.44, -0.05], [0, -0.18], [-0.4, -0.38], [-0.34, 0.24], [0.06, 0.42], [0.42, 0.26]],
  ];
  const flyers = palettes.map((c, i) => ({ fly: makeButterfly(scene, bSize * [1.15, 0.92, 0.8][i], c), curve: new THREE.CatmullRomCurve3(paths[i].map(([x, y]) => new THREE.Vector3(x * cw, y * ch, 0)), true) }));
  const follower = makeButterfly(scene, bSize * 1.3, ['#7a3fb0', '#e0a6f0', '#1e0c2e']);

  /* post-processing */
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(W * dpr, H * dpr, { type: THREE.HalfFloatType, samples: 4 }));
  composer.addPass(new RenderPass(scene, camera));
  const grade = new ShaderPass(Grade);
  grade.uniforms.uRes.value.set(W, H);
  composer.addPass(grade);
  composer.addPass(new OutputPass());

  /* venue link sits over the painted venue name */
  const link = host.querySelector('.venue-hit');
  Object.assign(link.style, { left: `${W / 2 - cw * 0.36}px`, width: `${cw * 0.72}px`, top: `${H / 2 - ch / 2 + face.venueBox.y}px`, height: `${face.venueBox.h}px` });

  /* the closed cover, with its ribbon centred on the screen */
  const seen = Math.min(vh, H);
  const cover = makeCover(scene, { width: cw + 2 * fwGuess, height: ch + 2 * fwGuess, centerY: H / 2 - seen / 2, dist, anisotropy: renderer.capabilities.getMaxAnisotropy() });
  const tap = host.querySelector('.seal-hit');
  if (tap) Object.assign(tap.style, { left: `${W / 2 - cardOuter / 2}px`, width: `${cardOuter}px`, top: `${seen / 2 - cover.radius * 1.7}px`, height: `${cover.radius * 3.4}px` });
  const hint = host.querySelector('.hint');
  if (hint) hint.style.top = `${seen / 2 + cover.radius * 4.1}px`;

  /* interaction */
  const born = performance.now();
  const now = () => (performance.now() - born) / 1000;
  let tapped = -1;          // when the seal was touched
  let cardFrom = Infinity;  // when the card's own animation begins
  if (opened) { cover.skip(); tapped = 0; cardFrom = 0; }
  const trail = [];
  let pointer = null, ripple = 0, look = 0;
  const local = (e) => { const r = host.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const move = (e) => {
    if (cardFrom > now()) return;
    pointer = local(e);
    trail.push({ t: now(), x: pointer.x - W / 2, y: H / 2 - pointer.y });
  };
  const down = (e) => {
    if (still || cardFrom > now()) return;
    move(e);
    grade.uniforms.uRipple.value[ripple++ % RIPPLES].set(pointer.x, H - pointer.y, now());
    drape.push(pointer.x - W / 2, H / 2 - pointer.y);
    
  };
  window.addEventListener('pointermove', move, { passive: true });
  window.addEventListener('pointerdown', down, { passive: true });

  const rest = { x: -cw * 0.3, y: ch * 0.02 };
  const goal = { ...rest }, at = { ...rest };
  let raf, last = 0, textDone = false, sim = 0;
  for (let i = 0; i < 150; i++) drape.update(i / 60); // let the silk settle before it is seen

  function frame() {
    raf = requestAnimationFrame(frame);
    const real = now();
    const live = real >= cardFrom;
    const t = !live ? 0 : still ? 99 : real - cardFrom, wind = still ? 0 : real;
    const dt = Math.min(0.1, real - last); last = real;
    cover.update(tapped < 0 ? -1 : real - tapped, real);
    [...flyers.map((f) => f.fly), follower].forEach((f) => { f.visible = live; });
    if (!textDone) { face.draw(t); faceTex.needsUpdate = true; textDone = t > TEXT_END; }
    garden(t, wind);
    if (!still) { for (sim += dt; sim >= 1 / 60; sim -= 1 / 60) drape.update(real); }
    deer(wind); pool(wind); light(wind);

    flyers.forEach(({ fly, curve }, i) => {
      const p = curve.getPointAt((wind * [0.028, 0.022, 0.034][i] + i * 0.31) % 1);
      fly.move(p.x + Math.sin(wind * 2.6 + i) * 8, p.y + Math.sin(wind * 4.3 + i * 2) * 10, cw * 0.15 + Math.sin(wind * 1.4 + i) * 12, wind, i * 2);
    });

    /* the follower retraces the pointer's own path, a quarter of a second behind */
    while (trail.length && trail[0].t <= real - 0.22) Object.assign(goal, trail.shift());
    const k = 1 - Math.exp(-dt * 11);
    at.x += (goal.x - at.x) * k; at.y += (goal.y - at.y) * k;
    const z = cw * 0.2, persp = (dist - z) / dist;
    follower.move((at.x + Math.sin(wind * 5) * 4) * persp, (at.y + 14 + Math.sin(wind * 7) * 5) * persp, z, wind, 1);

    if (pointer && !still) look += ((pointer.x / W - 0.5) - look) * 0.04;
    camera.position.x = look * 46;
    camera.lookAt(0, 0, 0);
    grade.uniforms.uT.value = real;
    composer.render(dt);
  }
  frame();

  function open() {
    if (tapped >= 0) return;
    tapped = now();
    cover.prime(tapped);
    if (still) { cover.skip(); cardFrom = tapped; onOpened(); return; }
    cardFrom = tapped + CARD_STARTS;
    setTimeout(onOpened, CARD_STARTS * 1000);
  }

  function dispose() {
    cancelAnimationFrame(raf);
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerdown', down);
    scene.traverse((o) => {
      o.geometry?.dispose();
      for (const m of [].concat(o.material || [])) { for (const v of Object.values(m)) v?.isTexture && v.dispose(); m.dispose(); }
      o.isReflector && o.dispose();
    });
    composer.dispose(); pmrem.dispose(); renderer.dispose(); renderer.forceContextLoss();
    renderer.domElement.remove();
  }
  return { open, dispose };
}
