// Plasmablasteren til venstre hånd: en tung kanon med plasma som koker i et åpent kammer.
// Trykk, og den skyter med en gang. Hold inne, så lader den opp. Slipp når den synger, og det kommer en stor kule som sprenges.
// Etter mange skudd er den glovarm. Da åpner lukene seg, dampen går, og den må hvile litt.
// Minibossen skyter også. Kulene dens er store og trege, og du kan slå dem tilbake med sverdet.
import * as THREE from 'three';
import { HEIGHT } from '../verden/bane.js';
import { BRONZE, COPPER, DARK, Kit, STEEL, lathe, metal } from './klinge.js';

const AGAIN = 0.24;      // sekunder mellom skuddene
const SHOTS = 9;         // så mange skudd før den er varm
const COOL = 1.7;        // sekunder den hviler da
const PRESS = 0.22;      // så lenge må du holde før den begynner å lade
const FULL = 1.0;        // og så lenge til den er fulladet
const FAST = 21;         // farten på kulene dine, i meter i sekundet
const HEAVY = 15;        // og på den store
const SLOW = 3.4;        // og på dem som kommer mot deg
const FAR = 40;
const MANY = 10;         // så mange kuler kan være i lufta
export const BLAST = 2.2; // så langt ut den store kulen når når den sprenges

const [a, b] = [new THREE.Vector3(), new THREE.Vector3()];
const ahead = new THREE.Vector3(0, 0, -1);
const clamp = THREE.MathUtils.clamp;
const mix = THREE.MathUtils.lerp;

const NOISE = `float hash(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); }
  float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y); }
  float boil(vec2 p) { return 0.6 * soft(p) + 0.3 * soft(p * 2.3 + 7.0) + 0.1 * soft(p * 5.1); }`;
const SHELL = [0.12, 0.125, 0.145];   // mørkt panser
const PLATE = [0.30, 0.31, 0.35];     // slitt, lyst panser

// Avfaset plate: en form i sideriss, trukket ut til siden. Punktene er (langs løpet, opp).
function plate(points, wide, bevel = 0.004) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(shape, { depth: wide - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, steps: 1 }).translate(0, 0, -(wide / 2 - bevel)).rotateY(-Math.PI / 2);
}

// Løpet peker langs minus Z, og hånden er i origo.
export function blasterMesh() {
  const root = new THREE.Group();
  const uniforms = { uTime: { value: 0 }, uPower: { value: 1 }, uFlash: { value: 0 }, uColour: { value: new THREE.Color(0.46, 0.14, 1) } };
  const along = [Math.PI / 2, 0, 0]; // dreide former ligger langs løpet
  const steel = metal(uniforms);
  const kit = new Kit();
  // Kroppen: et tykt bakstykke, en kjøl under og en rygg over. x i formen er bakover.
  kit.add(plate([[0.15, 0.03], [0.17, 0.07], [0.15, 0.125], [0.07, 0.145], [0.0, 0.135], [-0.02, 0.10], [-0.02, 0.035], [0.05, 0.015]], 0.088, 0.008), SHELL);
  kit.add(plate([[0.13, 0.055], [0.145, 0.08], [0.125, 0.112], [0.06, 0.122], [0.02, 0.112], [0.03, 0.06]], 0.104, 0.005), PLATE);
  kit.add(plate([[-0.0, 0.040], [-0.28, 0.040], [-0.33, 0.052], [-0.30, 0.018], [-0.12, 0.006], [0.0, 0.012]], 0.052, 0.006), SHELL);
  kit.add(plate([[0.02, 0.135], [-0.17, 0.142], [-0.24, 0.128], [-0.235, 0.118], [0.02, 0.118]], 0.034, 0.005), PLATE);
  kit.add(plate([[0.03, 0.150], [-0.05, 0.158], [-0.10, 0.150], [-0.09, 0.142], [0.03, 0.142]], 0.018, 0.003), BRONZE);
  // Ringene som holder plasmaet på plass i kammeret.
  for (const z of [-0.035, -0.225]) kit.add(lathe([[0.030, -0.012], [0.043, -0.012], [0.047, -0.006], [0.047, 0.006], [0.043, 0.012], [0.030, 0.012]], 20), STEEL, { at: [0, 0.082, z], turn: along });
  for (let i = 0; i < 4; i++) {
    const w = Math.PI / 4 + (i * Math.PI) / 2;
    kit.add(new THREE.CylinderGeometry(0.0045, 0.0045, 0.19, 8), DARK, { at: [Math.cos(w) * 0.042, 0.082 + Math.sin(w) * 0.042, -0.13], turn: along });
  }
  // Kobberspoler rundt kammeret, som ribber.
  for (let i = 0; i < 5; i++) kit.add(new THREE.TorusGeometry(0.0375, 0.0042, 8, 22), COPPER, { at: [0, 0.082, -0.067 - i * 0.0315] });
  // Slangene fra tanken til kammeret.
  for (const m of [-1, 1]) {
    const pipe = new THREE.CatmullRomCurve3([[0.047, 0.05, 0.10], [0.066, 0.040, 0.04], [0.062, 0.036, -0.03], [0.038, 0.060, -0.045]].map(([x, y, z]) => new THREE.Vector3(m * x, y, z)));
    kit.add(new THREE.TubeGeometry(pipe, 16, 0.0075, 8), DARK);
    for (const k of [0.08, 0.5, 0.92]) { const p = pipe.getPoint(k); kit.add(new THREE.SphereGeometry(0.0105, 10, 8), BRONZE, { at: p.toArray() }); }
    // Merker i panseret.
    for (let i = 0; i < 3; i++) kit.add(new THREE.CylinderGeometry(0.0038, 0.0038, 0.006, 6), BRONZE, { at: [m * 0.0535, 0.072 + i * 0.017, 0.10 - i * 0.022], turn: [0, 0, Math.PI / 2] });
  }
  // Munningen: en tung ring.
  kit.add(lathe([[0.020, -0.03], [0.036, -0.03], [0.041, -0.02], [0.041, 0.0], [0.034, 0.012], [0.034, 0.03], [0.020, 0.03]], 20), STEEL, { at: [0, 0.082, -0.262], turn: along });
  // Reimene som holder den fast på hånden.
  for (const z of [-0.02, 0.075]) kit.add(new THREE.TorusGeometry(0.044, 0.006, 6, 18), DARK, { at: [0, -0.004, z], size: [1, 0.95, 1.8] });
  root.add(kit.mesh(steel));

  // Kjevene foran munningen, som åpner seg når den lader.
  const jaws = [Math.PI / 2, Math.PI * 7 / 6, Math.PI * 11 / 6].map((w) => {
    const k = new Kit();
    k.add(plate([[0.03, 0.036], [-0.02, 0.050], [-0.085, 0.036], [-0.105, 0.017], [-0.075, 0.024], [-0.02, 0.030], [0.03, 0.026]], 0.020, 0.003), PLATE);
    k.add(plate([[0.0, 0.047], [-0.03, 0.054], [-0.07, 0.042], [-0.03, 0.046]], 0.007, 0.001), BRONZE);
    const hinge = new THREE.Group();
    hinge.position.set(0, 0.082, -0.285);
    hinge.rotation.z = w - Math.PI / 2;
    const jaw = k.mesh(steel);
    hinge.add(jaw);
    root.add(hinge);
    return jaw;
  });
  // Lukene på sidene, som spretter opp når den er varm.
  const vents = [-1, 1].map((m) => {
    const k = new Kit();
    for (let i = 0; i < 4; i++) k.add(new THREE.BoxGeometry(0.004, 0.034, 0.011), DARK, { at: [m * 0.004, 0, 0.026 - i * 0.017], turn: [0, m * 0.5, 0] });
    const mesh = k.mesh(steel);
    mesh.position.set(m * 0.052, 0.088, 0.062);
    root.add(mesh);
    return mesh;
  });

  // Plasmaet som koker inni kammeret, og lyset fra det.
  const plasma = new THREE.ShaderMaterial({
    uniforms: { ...uniforms, uFlash: { value: 0 }, uCharge: { value: 0 }, uHot: { value: 0 } },
    vertexShader: 'varying vec2 vUv; varying vec3 vN, vV; void main() { vUv = uv; vec4 w = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -w.xyz; gl_Position = projectionMatrix * w; }',
    fragmentShader: `uniform float uTime, uCharge, uHot, uFlash; uniform vec3 uColour; varying vec2 vUv; varying vec3 vN, vV; ${NOISE}
      void main() {
        float face = max(dot(normalize(vN), normalize(vV)), 0.0);
        // To lag som siger mot hverandre. Under lading går alt fortere, mot munningen.
        float run = uTime * (0.55 + 0.6 * uCharge);
        float n = boil(vec2(vUv.x * 7.0 + run * 0.6, vUv.y * 5.0 - run * 2.2)) * 0.6 + boil(vec2(vUv.x * 12.0 - run, vUv.y * 9.0 - run * 3.1)) * 0.4;
        float vein = smoothstep(0.10, 0.0, abs(n - 0.5));
        vec3 cold = mix(uColour * 0.22, uColour * 1.25, smoothstep(0.32, 0.72, n));
        vec3 c = cold + mix(uColour, vec3(1.0, 0.92, 1.0), 0.65) * vein * (0.55 + 0.9 * uCharge) + vec3(1.0, 0.85, 1.0) * uFlash * 0.7;
        c *= 0.45 + 0.75 * face;
        c = mix(c, vec3(1.0, 0.28, 0.06) * (0.25 + 1.1 * n), uHot);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  root.add(new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.031, 0.18, 20, 1, true).rotateX(Math.PI / 2).translate(0, 0.082, -0.13), plasma));
  // Striper av plasma i panseret.
  const stripes = new THREE.Group();
  for (const m of [-1, 1]) for (const [x, y, z, long, tilt] of [[0.0535, 0.118, 0.045, 0.075, 0.12], [0.027, 0.026, -0.19, 0.13, -0.05]]) {
    const o = new THREE.Mesh(new THREE.BoxGeometry(0.0022, 0.0035, long), plasma);
    o.position.set(m * x, y, z);
    o.rotation.x = tilt;
    stripes.add(o);
  }
  root.add(stripes);
  // Kulen som vokser foran munningen, og glansen rundt.
  const orb = boltMesh([0.5, 0.16, 1]);
  orb.position.set(0, 0.082, -0.36);
  root.add(orb);
  return {
    root, uniforms,
    // heat er hvor varm den er, charge hvor mye den har ladet, og hot at den må hvile. Alt fra 0 til 1.
    update(delta, { heat = 0, charge = 0, hot = 0, flash = 0 } = {}) {
      uniforms.uTime.value += delta * (1 + 2 * charge);
      uniforms.uFlash.value = 0.3 * flash; // bare et skinn på metallet
      plasma.uniforms.uFlash.value = flash;
      plasma.uniforms.uCharge.value = Math.max(charge, 0.35 * flash);
      this.warm = mix(this.warm ?? 0, Math.max(hot, heat ** 3 * 0.45), Math.min(1, delta * 8));
      plasma.uniforms.uHot.value = this.warm;
      this.open = mix(this.open ?? 0, Math.max(charge, flash * 0.6), Math.min(1, delta * 16));
      for (const jaw of jaws) jaw.rotation.x = 0.42 * this.open;
      this.lid = mix(this.lid ?? 0, hot, Math.min(1, delta * 14));
      vents.forEach((o, i) => { o.position.x = (i ? 1 : -1) * (0.052 + 0.016 * this.lid); });
      const shake = charge > 0.9 ? 0.0012 : 0;
      orb.visible = charge > 0.03 || flash > 0.05;
      orb.material.uniforms.uSize.value = 0.11 * charge + 0.13 * flash * (1 - charge);
      orb.material.uniforms.uTime.value += delta * (1 + 2 * charge);
      orb.position.x = shake * Math.sin(uniforms.uTime.value * 60);
    },
  };
}

// En kule av plasma, sett fra alle kanter: hvit kjerne, kokende skall og en hale som river seg løs.
function boltMesh(colour) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    uniforms: { uColour: { value: new THREE.Vector3(...colour) }, uTail: { value: new THREE.Vector3() }, uSize: { value: 0.1 }, uTime: { value: Math.random() * 20 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `uniform vec3 uTail; uniform float uSize; varying vec2 vAt; varying float vLong;
      void main() {
        vAt = position.xy * 2.0;
        vec3 middle = modelMatrix[3].xyz;
        vec3 way = normalize(cameraPosition - middle);
        vec3 along = uTail - way * dot(uTail, way);
        float span = length(along);
        vec3 up = span > 0.001 ? along / span : vec3(0.0, 1.0, 0.0);
        vec3 aside = normalize(cross(up, way));
        float wide = uSize * 1.7;
        vLong = (span + 2.0 * wide) / (2.0 * wide); // hvor mange ganger lengre enn den er bred
        vec3 p = middle + aside * vAt.x * wide + up * (vAt.y * 0.5 + 0.5) * (span + 2.0 * wide) - up * wide;
        vAt.y = (vAt.y * 0.5 + 0.5) * 2.0 * vLong - 1.0; // kulen er rundt 0, og halen går oppover
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `uniform vec3 uColour; uniform float uTime; varying vec2 vAt; varying float vLong; ${NOISE}
      void main() {
        vec2 p = vAt * 1.7;
        float drawn = smoothstep(1.0, 1.5, vLong); // 0 er en rund kule som står stille
        float back = max(0.0, p.y) * drawn;
        float fade = clamp(1.0 - back / max(0.01, 1.7 * (2.0 * vLong - 1.0)), 0.0, 1.0);
        float n = boil(vec2(p.x * 1.6 + 3.0, p.y * 1.1 - uTime * 7.0));
        float w = boil(vec2(p.x * 0.8, p.y * 0.7 - uTime * 5.0)) - 0.5;
        // Avstand til kulen og halen, revet opp av støyen.
        float r = length(vec2((p.x + w * 0.5 * min(back, 2.0)) / mix(0.35, 1.0, fade), p.y > 0.0 ? p.y * (1.0 - drawn) : p.y));
        float body = r + 0.45 * (n - 0.5) * (1.0 + 0.6 * back);
        float shell = smoothstep(1.0, 0.45, body) * fade;
        float core = smoothstep(0.62, 0.15, body + 0.35 * back);
        float halo = exp(-2.2 * r * r) * fade * 0.35 * smoothstep(1.7, 1.1, max(abs(p.x), max(-p.y, p.y * (1.0 - drawn))));
        vec3 c = uColour * (shell * (0.7 + 0.9 * n) + halo) + vec3(1.0, 0.93, 1.0) * core * 1.2;
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.visible = false;
  return mesh;
}

// Der plasmaet treffer: et skall som sprenger seg utover, og et sår som gløder og blir kaldt.
class Splash {
  constructor(scene) {
    const make = (geometry, fragmentShader, more = {}) => {
      const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
        uniforms: { uAge: { value: 1 }, uSeed: { value: 0 }, uColour: { value: new THREE.Vector3() } }, transparent: true, depthWrite: false,
        vertexShader: 'varying vec2 vUv; varying vec3 vN, vV; void main() { vUv = uv; vec4 w = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -w.xyz; gl_Position = projectionMatrix * w; }',
        fragmentShader: `uniform float uAge, uSeed; uniform vec3 uColour; varying vec2 vUv; varying vec3 vN, vV; ${NOISE} ${fragmentShader}`, ...more,
      }));
      mesh.visible = false;
      mesh.frustumCulled = false;
      scene.add(mesh);
      return { mesh, age: 1, life: 1, size: 1 };
    };
    this.balls = Array.from({ length: 4 }, () => make(new THREE.IcosahedronGeometry(1, 3), `void main() {
      float face = abs(dot(normalize(vN), normalize(vV)));
      float n = boil(vUv * vec2(9.0, 7.0) + uSeed + uAge * 1.5);
      float torn = smoothstep(uAge * 0.9, uAge * 0.9 + 0.25, n);
      float hot = pow(1.0 - uAge, 3.0);
      vec3 c = uColour * (0.3 + 1.1 * n + 0.9 * pow(1.0 - face, 1.5)) + vec3(1.0, 0.92, 1.0) * hot * (0.25 + 0.8 * smoothstep(0.45, 0.75, n)) * face;
      gl_FragColor = vec4(c * torn * (1.0 - uAge) * smoothstep(0.0, 0.45, face) * 0.5, 1.0);
      #include <colorspace_fragment>
    }`, { blending: THREE.AdditiveBlending }));
    this.scars = Array.from({ length: 6 }, () => make(new THREE.PlaneGeometry(1, 1), `void main() {
      vec2 p = vUv * 2.0 - 1.0; float n = boil(p * 4.0 + uSeed);
      float r = length(p) + 0.5 * (n - 0.5);
      float burnt = smoothstep(0.85, 0.35, r);
      float heat = smoothstep(0.6 - 0.5 * uAge, 0.1, r + 0.35 * uAge) * (1.0 - smoothstep(0.0, 0.7, uAge));
      vec3 glow = mix(uColour, vec3(1.0, 0.8, 1.0), heat * 0.7) * heat * (0.6 + n);
      gl_FragColor = vec4(glow, burnt * 0.85 * (1.0 - smoothstep(0.75, 1.0, uAge)));
      #include <colorspace_fragment>
    }`, { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
    this.turn = 0;
  }

  // way er veien kulen kom, og flat er flaten den traff, om den traff en.
  hit(at, colour, size, flat = null) {
    const ball = this.balls[this.turn % this.balls.length];
    this.start(ball, at, colour, size, 0.3 + 0.14 * size);
    ball.mesh.rotation.set(Math.random() * 6, Math.random() * 6, 0);
    if (flat) {
      const scar = this.scars[this.turn % this.scars.length];
      this.start(scar, at, colour, 0.35 + 0.55 * size, 4);
      scar.mesh.position.addScaledVector(flat, 0.03);
      scar.mesh.quaternion.setFromUnitVectors(a.set(0, 0, 1), flat);
      scar.mesh.scale.setScalar(scar.size);
    }
    this.turn++;
  }

  start(o, at, colour, size, life) {
    Object.assign(o, { age: 0, life, size });
    o.mesh.position.copy(at);
    o.mesh.visible = true;
    o.mesh.material.uniforms.uColour.value.copy(colour);
    o.mesh.material.uniforms.uSeed.value = Math.random() * 40;
  }

  update(delta) {
    for (const o of [...this.balls, ...this.scars]) {
      if (!o.mesh.visible) continue;
      o.age += delta / o.life;
      o.mesh.visible = o.age < 1;
      o.mesh.material.uniforms.uAge.value = Math.min(1, o.age);
    }
    for (const o of this.balls) if (o.mesh.visible) o.mesh.scale.setScalar(o.size * (1 - (1 - o.age) ** 3) + 0.02);
  }

  clear() { for (const o of [...this.balls, ...this.scars]) { o.age = 1; o.mesh.visible = false; } }
}

export class Blaster {
  constructor(scene) {
    this.model = blasterMesh();
    this.root = this.model.root;
    this.root.visible = false;
    this.owned = false;
    this.bolts = Array.from({ length: MANY }, (_, i) => ({ mesh: boltMesh(i < 6 ? [0.5, 0.16, 1] : [1, 0.2, 0.06]), mine: i < 6, live: false, at: new THREE.Vector3(), way: new THREE.Vector3(), gone: 0 }));
    this.splash = new Splash(scene);
    scene.add(this.root, ...this.bolts.map((o) => o.mesh));
    this.onSound = () => {}; // 'lad', 'damp' og 'klar'
    this.reset();
  }

  reset() {
    this.wait = 0;
    this.heat = 0;
    this.flash = 0;
    this.kick = 0;
    this.held = 0;
    this.holding = this.hot = false;
    this.splash.clear();
    for (const o of this.bolts) this.stop(o);
  }

  stop(bolt) { bolt.live = bolt.mesh.visible = false; }

  // Hvor mye den har ladet, fra 0 til 1.
  get charge() { return this.holding && !this.hot ? clamp((this.held - PRESS) / FULL, 0, 1) : 0; }

  // Holder den på venstre hånd, eller nede til venstre i bildet på skjermen.
  carry(delta, hand, camera, big = 1) {
    const { root } = this;
    this.splash.update(delta);
    this.wait = Math.max(0, this.wait - delta);
    const was = this.held;
    if (this.holding && this.owned && !this.hot) this.held += delta;
    if (was < PRESS && this.held >= PRESS) this.onSound('lad');
    this.heat = Math.max(0, this.heat - delta * (SHOTS / COOL) * (this.hot ? 1 : this.holding ? 0 : 0.3));
    if (this.heat === 0 && this.hot) { this.hot = false; this.onSound('klar'); }
    this.flash = Math.max(0, this.flash - delta * 6);
    this.kick = Math.max(0, this.kick - delta * 5);
    root.visible = this.owned && Boolean(hand || camera);
    if (!root.visible) return;
    const kick = this.kick * this.kick;
    if (hand) {
      root.position.copy(hand.position).addScaledVector(hand.direction, -0.05 * kick);
      const up = hand.up ?? THREE.Object3D.DEFAULT_UP;
      root.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(a.set(0, 0, 0), hand.direction, up));
    } else {
      root.position.set(-0.23, -0.27, -0.44 + 0.09 * kick).applyMatrix4(camera.matrixWorld);
      camera.getWorldQuaternion(root.quaternion);
      root.rotateY(-0.10);
    }
    root.rotateX(0.16 * kick);
    root.scale.setScalar(big);
    root.updateMatrixWorld(true);
    this.model.update(delta, { heat: this.heat / SHOTS, charge: this.charge, hot: this.hot ? 1 : 0, flash: this.flash });
  }

  get ready() { return this.owned && this.root.visible && this.wait <= 0 && !this.hot; }

  // Et trykk skyter med en gang, dit løpet peker. Svarer 'skudd' når det gikk av.
  fire(aim = null) {
    this.held = 0;
    this.holding = this.ready;
    return this.ready ? this.shot(aim, 0) : false;
  }

  // Slipper avtrekkeren. Er den ladet nok, kommer den store kulen. Svarer 'stor' da.
  release(aim = null) {
    const { charge } = this;
    this.holding = false;
    this.held = 0;
    return charge > 0.55 && this.owned && this.root.visible && !this.hot ? this.shot(aim, charge) : false;
  }

  shot(aim, charge) {
    const from = a.set(0, 0.082, -0.38).applyMatrix4(this.root.matrixWorld);
    const way = b.copy(ahead).applyQuaternion(this.root.quaternion);
    if (aim) way.copy(aim).sub(from).normalize();
    if (charge) this.send(from, way, true, HEAVY, 0.2 + 0.1 * charge, charge);
    else this.send(from, way, true);
    this.wait = charge ? 0.5 : AGAIN;
    this.heat += charge ? 4 : 1;
    if (this.heat >= SHOTS) { this.hot = true; this.onSound('damp'); }
    this.flash = this.kick = 1;
    return charge ? 'stor' : 'skudd';
  }

  // who er den som skjøt, og spit er spytt i stedet for plasma.
  send(from, way, mine, speed = mine ? FAST : SLOW, size = mine ? 0.085 : 0.26, heavy = 0, { who = null, spit = false } = {}) {
    const bolt = this.bolts.find((o) => o.mine === mine && !o.live);
    if (!bolt) return;
    Object.assign(bolt, { live: true, gone: 0, speed, size, back: false, heavy, who, spit });
    bolt.at.copy(from);
    bolt.way.copy(way).normalize();
    const { uTail, uSize, uColour } = bolt.mesh.material.uniforms;
    if (!mine) uColour.value.set(...(spit ? [0.42, 0.62, 0.04] : [1, 0.2, 0.06]));
    bolt.tail = mine ? (heavy ? 1.5 : 0.8) : 0.5;
    uTail.value.copy(bolt.way).multiplyScalar(-0.01);
    uSize.value = size;
  }

  // Kulen har truffet. flat er retningen ut fra flaten.
  burst(bolt, at, flat = null) {
    this.splash.hit(at, bolt.mesh.material.uniforms.uColour.value, bolt.heavy ? BLAST * 0.8 : bolt.mine ? 0.5 : 0.8, flat);
  }

  // Flytter kulene. touch(kule, fra) svarer ja når kulen har truffet noe.
  fly(delta, bane, touch) {
    for (const bolt of this.bolts) {
      if (!bolt.live) continue;
      const from = a.copy(bolt.at);
      const step = bolt.speed * delta;
      bolt.at.addScaledVector(bolt.way, step);
      bolt.gone += step;
      // Halen vokser ut bak kulen, så den ikke stikker inn i løpet.
      bolt.mesh.material.uniforms.uTail.value.copy(bolt.way).multiplyScalar(-Math.min(bolt.tail, bolt.gone * 0.8 + 0.01));
      bolt.mesh.material.uniforms.uTime.value += delta;
      const floor = bane.groundAt?.(bolt.at.x, bolt.at.z) ?? 0;
      const wall = bolt.at.y < HEIGHT && bane.wallsBetween(from.x, from.z, bolt.at.x, bolt.at.z) > 0;
      const down = bolt.at.y < floor + 0.02;
      const hit = touch(bolt, from, wall || down);
      if (wall || down) {
        let flat = b.set(0, 1, 0);
        if (wall) flat = Math.abs(bolt.way.x) > Math.abs(bolt.way.z) ? b.set(-Math.sign(bolt.way.x), 0, 0) : b.set(0, 0, -Math.sign(bolt.way.z));
        this.burst(bolt, from, flat.clone());
      } else if (hit) this.burst(bolt, bolt.at);
      if (hit || wall || down || bolt.gone > FAR) this.stop(bolt);
      else {
        bolt.mesh.position.copy(bolt.at);
        bolt.mesh.visible = true;
      }
    }
  }
}

// Hvor nær kommer veien fra from til to et punkt?
export function passes(from, to, point) {
  const line = to.clone().sub(from);
  const t = THREE.MathUtils.clamp(point.clone().sub(from).dot(line) / Math.max(1e-6, line.lengthSq()), 0, 1);
  return line.multiplyScalar(t).add(from).distanceTo(point);
}
