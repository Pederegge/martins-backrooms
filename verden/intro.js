// Starten: du går tur i skogen om kvelden. Så kommer det en UFO, og du blir med.
import * as THREE from 'three';
import * as look from './flater.js';
import { Film } from './film.js';
import { GLOWING, canvasTexture, planet, shader, solid, starfield } from './kosmos.js';

const SEEN = 'martins-backrooms.intro'; // introen kan hoppes over når den er sett én gang
const EYES = 1.55;      // ute i skogen har du fortsatt bein
const PACE = 1.05;      // meter i sekundet på stien
const LONG = 90;        // skogen går i ring, så stien aldri tar slutt
// Når ting skjer, i sekunder.
const [COMES, STOPS, OVER, BEAM, LIFT, INSIDE, SPACE, TITLE, END] = [13, 19, 23, 25, 27.5, 41, 43, 52.5, 57];
const HOVER = 17;       // så høyt over deg stopper den
const TREES = 190;

const roll = (n) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };
const smooth = THREE.MathUtils.smoothstep;
const mix = THREE.MathUtils.lerp;

// Lyset i skogen: måneskinn, tåke og den grønne strålen over stien. Alt er regnet fra der du står.
const NIGHT = /* glsl */`
  uniform float uBeam, uGlow;
  vec3 night(vec3 c, vec3 p, float up) {
    vec3 moon = vec3(0.085, 0.11, 0.17) * (0.45 + 0.55 * up);
    float r = length(p.xz);
    vec3 beam = vec3(0.35, 1.0, 0.72) * (uBeam * (1.5 * smoothstep(2.6, 1.4, r) + 0.3 * exp(-r * 0.16)) + uGlow * 0.22 * exp(-r * 0.05));
    c *= moon + beam;
    float d = length(p);
    vec3 mist = vec3(0.012, 0.018, 0.03) + vec3(0.02, 0.07, 0.05) * (uBeam + uGlow * 0.5) * exp(-r * 0.05);
    return mix(c, mist, 1.0 - exp(-pow(d * 0.045, 1.6)));
  }`;

const ground = (uniforms) => new THREE.ShaderMaterial({
  uniforms: { ...look.shared, ...uniforms },
  vertexShader: 'varying vec3 vP; void main() { vP = (modelMatrix * vec4(position, 1.0)).xyz - modelMatrix[3].xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D uNoise; uniform float uAlong; varying vec3 vP; ${NIGHT}
    void main() {
      vec2 w = vec2(vP.x, vP.z - uAlong);
      float big = texture2D(uNoise, w * 0.06).r, mid = texture2D(uNoise, w * 0.31).g, fine = texture2D(uNoise, w * 1.3).b;
      float path = smoothstep(1.35, 0.55, abs(vP.x + 0.5 * (big - 0.5)) + 0.5 * (mid - 0.5));
      vec3 moss = mix(vec3(0.16, 0.24, 0.08), vec3(0.3, 0.2, 0.1), smoothstep(0.4, 0.65, mid)) * (0.4 + 1.2 * fine);
      vec3 dirt = vec3(0.42, 0.33, 0.24) * (0.5 + 0.9 * fine) * (0.7 + 0.5 * mid);
      gl_FragColor = vec4(night(mix(moss, dirt, path), vP, 1.0), 1.0);
      #include <colorspace_fragment>
    }`,
});

// Hvert tre: stedet i xz, høyden og et tilfeldig tall. Skogen flytter seg mot deg mens du går.
const TREE = /* glsl */`
  attribute vec4 tree; uniform float uAlong;
  vec3 spot() { return vec3(tree.x, 0.0, mod(tree.y + uAlong, ${LONG.toFixed(1)}) - ${(LONG - 14).toFixed(1)}); }`;

const trunks = (uniforms) => new THREE.ShaderMaterial({
  uniforms: { ...look.shared, ...uniforms },
  vertexShader: `${TREE} varying vec3 vP, vN; varying vec2 vUv;
    void main() {
      vUv = vec2(uv.x, position.y * tree.z * 0.2 + tree.w);
      vec3 p = position;
      p.xz *= (0.35 + 0.05 * tree.z) * (1.0 + 0.5 * exp(-p.y * tree.z * 3.0));
      p.y *= tree.z;
      vN = normal;
      vP = p + spot();
      gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 1.0);
    }`,
  fragmentShader: `uniform sampler2D uNoise; varying vec3 vP, vN; varying vec2 vUv; ${NIGHT}
    void main() {
      float bark = texture2D(uNoise, vec2(vUv.x * 3.0, vUv.y * 0.6)).r;
      float crack = smoothstep(0.35, 0.6, texture2D(uNoise, vec2(vUv.x * 6.0, vUv.y * 0.35)).g);
      float lit = 0.35 + 0.65 * max(0.0, dot(normalize(vN), normalize(vec3(-0.6, 0.3, 0.6))));
      gl_FragColor = vec4(night(vec3(0.42, 0.34, 0.28) * (0.25 + bark) * (0.35 + 0.65 * crack) * lit, vP, 0.6), 1.0);
      #include <colorspace_fragment>
    }`,
});

// Grankrona er en flate som snur seg mot deg, med greiner som henger.
const crowns = (uniforms) => new THREE.ShaderMaterial({
  uniforms: { ...look.shared, ...uniforms }, side: THREE.DoubleSide,
  vertexShader: `${TREE} varying vec3 vP; varying vec2 vUv; varying float vSeed; uniform float uTime, uStorm;
    void main() {
      vUv = uv; vSeed = tree.w;
      vec3 at = spot();
      vec3 forward = normalize(vec3(at.x, 0.0, at.z - 0.01));
      vec3 right = vec3(-forward.z, 0.0, forward.x);
      float wide = tree.z * 0.46;
      vP = at - forward * 0.55 + right * position.x * wide + vec3(0.0, tree.z * (0.16 + 0.9 * uv.y), 0.0);
      vP.xz += (0.04 + 0.5 * uStorm) * uv.y * uv.y * vec2(sin(uTime * (1.0 + 2.0 * uStorm) + tree.x), cos(uTime * (0.8 + 2.0 * uStorm) + tree.y));
      gl_Position = projectionMatrix * modelViewMatrix * vec4(vP, 1.0);
    }`,
  fragmentShader: `uniform sampler2D uNoise; varying vec3 vP; varying vec2 vUv; varying float vSeed; ${NIGHT}
    void main() {
      float x = abs(vUv.x - 0.5) * 2.0, y = vUv.y;
      float side = vUv.x > 0.5 ? 1.0 : 0.0;
      float layers = 13.0;
      float droop = y + 0.09 * x;                         // greinene henger utover
      float id = floor(droop * layers + side * 0.5);
      float inside = fract(droop * layers + side * 0.5);
      float reach = 0.94 * pow(1.0 - y, 0.85) * (0.62 + 0.38 * fract(sin(id * 57.3 + side * 11.0 + vSeed * 90.0) * 437.5));
      float needles = 0.45 * texture2D(uNoise, vec2(vUv.x * 5.0 + vSeed, y * 7.0)).r + 0.55 * smoothstep(0.3, 0.7, texture2D(uNoise, vec2(vUv.x * 13.0 + y * 5.0 * (side - 0.5), y * 31.0 + vSeed)).g);
      float edge = reach * (0.55 + 0.45 * (1.0 - inside)) - 0.2 * needles;
      edge *= smoothstep(0.0, 0.1, y - 0.05 * needles);
      if (x > edge) discard;
      float depth = 0.35 + 0.65 * inside * smoothstep(0.0, 0.5, x / max(edge, 0.05));
      gl_FragColor = vec4(night(vec3(0.13, 0.24, 0.14) * (0.2 + 1.3 * needles) * depth, vP, 0.7 + 0.3 * y), 1.0);
      #include <colorspace_fragment>
    }`,
});

const heaven = () => shader({ uClear: { value: 1 } }, `uniform float uClear;
  void main() {
    vec3 w = normalize(vP);
    float up = max(w.y, 0.0);
    vec3 c = mix(vec3(0.02, 0.03, 0.055), vec3(0.004, 0.007, 0.02), smoothstep(0.0, 0.6, up));
    vec2 flat_ = w.xz / (0.35 + up) * 60.0;
    vec2 id = floor(flat_);
    float r = fract(sin(dot(id, vec2(12.98, 78.23))) * 43758.5);
    c += vec3(0.8, 0.88, 1.0) * step(0.955, r) * smoothstep(0.16, 0.0, length(fract(flat_) - 0.5 + 0.3 * (vec2(fract(r * 57.0), fract(r * 131.0)) - 0.5))) * (0.25 + 0.75 * fract(r * 91.0)) * smoothstep(0.05, 0.3, up);
    vec3 moon = normalize(vec3(-0.42, 0.42, -0.8));
    float d = distance(w, moon);
    float face = smoothstep(0.048, 0.044, d);
    c += vec3(0.75, 0.78, 0.72) * face * (0.6 + 0.6 * texture2D(uNoise, (w.xy - moon.xy) * 4.0).r) + vec3(0.1, 0.13, 0.18) * exp(-d * 7.0);
    float cloud = smoothstep(0.45, 0.75, texture2D(uNoise, w.xz / (up + 0.3) * 0.12 + uTime * 0.002).r);
    c = mix(c, vec3(0.014, 0.018, 0.03) + vec3(0.05, 0.06, 0.08) * exp(-d * 4.0), cloud * 0.75);
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }`, { side: THREE.BackSide, depthWrite: false });

// Lysene rundt kanten på UFO-en går sakte rundt.
const ringLight = () => shader({ uOn: { value: 1 } }, `uniform float uOn;
  void main() {
    float n = vUv.x * 28.0;
    float lamp = smoothstep(0.42, 0.25, abs(fract(n) - 0.5) + 0.35 * abs(vUv.y - 0.5));
    float run = 0.35 + 0.65 * pow(0.5 + 0.5 * cos((floor(n) / 28.0 * 3.0 - uTime * 0.22) * 6.2832), 3.0);
    vec3 c = mix(vec3(0.4, 1.0, 0.75), vec3(1.0, 0.75, 0.4), step(0.5, fract(floor(n) * 0.25)));
    gl_FragColor = vec4(c * lamp * run * 1.8 * uOn + vec3(0.01), 1.0);
    #include <colorspace_fragment>
  }`, { side: THREE.DoubleSide });

const belly = () => shader({ uOn: { value: 1 } }, `uniform float uOn;
  void main() {
    float r = length(vP.xz);
    float a = atan(vP.z, vP.x);
    float plates = smoothstep(0.03, 0.0, abs(fract(a * 18.0 / 6.2832) - 0.5) * r * 0.35) + smoothstep(0.05, 0.0, abs(fract(r * 0.8) - 0.5));
    float grime = texture2D(uNoise, vP.xz * 0.09).r;
    vec3 c = vec3(0.05, 0.065, 0.07) * (0.4 + grime) * (1.0 - 0.6 * min(plates, 1.0));
    c += vec3(0.3, 1.0, 0.7) * uOn * (0.7 * exp(-max(r - 1.7, 0.0) * 0.9) + 0.25 * smoothstep(0.02, 0.0, abs(fract(a * 6.0 / 6.2832) - 0.5) * r * 0.2) * smoothstep(8.0, 2.0, r));
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }`, { side: THREE.DoubleSide });

const ray = () => shader({ uBeam: { value: 0 } }, `uniform float uBeam;
  void main() {
    float swirl = texture2D(uNoise, vec2(vUv.x * 2.0 + uTime * 0.03, vP.y * 0.05 - uTime * 0.14)).r;
    float fine = texture2D(uNoise, vec2(vUv.x * 7.0 - uTime * 0.02, vP.y * 0.02 - uTime * 0.3)).g;
    float rings = smoothstep(0.12, 0.0, abs(fract(vP.y * 0.33 - uTime * 0.45) - 0.5));
    float v = 0.05 + 0.22 * smoothstep(0.4, 0.75, swirl) + 0.12 * smoothstep(0.5, 0.8, fine) + 0.1 * rings;
    gl_FragColor = vec4(vec3(0.35, 1.0, 0.72) * v * uBeam, 1.0);
    #include <colorspace_fragment>
  }`, { ...GLOWING, side: THREE.DoubleSide });

// Løv og barnåler som løfter seg fra bakken i strålen.
function leaves(uniforms) {
  const at = Array.from({ length: 260 }, (_, i) => {
    const a = roll(i) * Math.PI * 2;
    const r = 0.5 + 1.9 * Math.sqrt(roll(i + 0.3));
    return [Math.cos(a) * r, roll(i + 0.6) * 20, Math.sin(a) * r];
  }).flat();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms: { ...look.shared, ...uniforms }, ...GLOWING,
    vertexShader: `uniform float uTime, uBeam; varying float vC;
      void main() {
        vec3 p = position;
        float up = uTime * (0.8 + 0.7 * fract(position.x * 7.3));
        p.y = mod(p.y + up, 18.0);
        float a = up * 0.5 + position.z;
        p.x += 0.25 * sin(a); p.z += 0.25 * cos(a);
        vC = uBeam * smoothstep(0.0, 1.0, p.y) * smoothstep(18.0, 13.0, p.y);
        vec4 v = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = clamp(26.0 / max(-v.z, 0.6), 1.5, 14.0);
        gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: `varying float vC; void main() { vec2 p = gl_PointCoord - 0.5; float d = length(p * vec2(1.0, 1.9)); gl_FragColor = vec4(vec3(0.5, 0.95, 0.6) * vC * smoothstep(0.5, 0.2, d) * 0.7, 1.0);
      #include <colorspace_fragment>
    }`,
  }));
  m.frustumCulled = false;
  return m;
}

// Noe som speiler seg i vinduet. Det står bak deg.
const behind = () => shader({ uShow: { value: 0 } }, `uniform float uShow;
  void main() {
    vec2 p = vP.xy - vec2(0.25, 0.35);
    vec2 e = vec2(abs(p.x) - 0.34, p.y);
    e = mat2(0.94, -0.34, 0.34, 0.94) * vec2(e.x, e.y);
    float lid = smoothstep(1.0, 0.86, length(e / vec2(0.2, 0.105)));
    float slit = smoothstep(0.012, 0.03, abs(e.x) * (1.0 + 3.0 * abs(e.y)));
    float iris = 0.4 + 0.6 * texture2D(uNoise, vec2(atan(e.y, e.x) * 0.8, 0.3)).r;
    float head = smoothstep(1.0, 0.55, length((p + vec2(0.0, 0.12)) / vec2(0.85, 0.75)));
    gl_FragColor = vec4((vec3(1.0, 0.42, 0.1) * lid * slit * iris * 0.75 + vec3(0.008, 0.014, 0.014) * head) * uShow, 1.0);
    #include <colorspace_fragment>
  }`, GLOWING);

export class Intro extends Film {
  constructor(game) {
    super(game, 400);
    this.time = 0;
    this.along = 0;
    this.step = 0.6;
    this.done = new Set();
    this.music = 'skog';
    this.skippable = Boolean(localStorage.getItem(SEEN));
    this.held = true;   // knappen som startet spillet, må slippes først
    // Lydene fra lobbyen skal ikke høres i skogen.
    for (const e of game.sound.emitters) if (e.live) game.sound.close(e);
    this.emitters = game.sound.emitters;
    game.sound.emitters = [];
    this.uniforms = { uAlong: { value: 0 }, uBeam: { value: 0 }, uGlow: { value: 0 }, uStorm: { value: 0 } };
    this.outdoors();
    this.ship();
    this.window();
    this.title();
    this.key = (e) => { if (['Space', 'Enter'].includes(e.code)) this.skipped = true; };
    addEventListener('keydown', this.key);
    if (this.skippable) game.say(game.inVR ? 'Press A to skip' : 'Press Enter to skip', 5);
  }

  outdoors() {
    this.forest = new THREE.Group();
    this.group.add(this.forest);
    const { uniforms } = this;
    const add = (geometry, material, order = 0) => { const m = new THREE.Mesh(geometry, material); m.frustumCulled = false; m.renderOrder = order; this.forest.add(m); return m; };
    this.sky = add(new THREE.SphereGeometry(300, 32, 20), heaven(), -20);
    add(new THREE.PlaneGeometry(130, 130, 1, 1).rotateX(-Math.PI / 2), ground(uniforms));
    const trees = new Float32Array(TREES * 4);
    for (let i = 0; i < TREES; i++) {
      const side = i % 2 ? 1 : -1;
      // Tett inntil stien, og åpnere rett over hodet ditt så du ser UFO-en.
      const out = 3.5 + 34 * roll(i + 0.1) ** 1.7;
      trees.set([side * out, (Math.floor(i / 2) / (TREES / 2)) * LONG + 2 * roll(i + 0.5), 8 + 7 * roll(i + 0.8), roll(i + 0.2)], i * 4);
    }
    const many = (base, material) => {
      const g = new THREE.InstancedBufferGeometry();
      g.index = base.index;
      for (const name of ['position', 'normal', 'uv']) g.setAttribute(name, base.attributes[name]);
      g.setAttribute('tree', new THREE.InstancedBufferAttribute(trees, 4));
      g.instanceCount = TREES;
      return add(g, material);
    };
    many(new THREE.CylinderGeometry(0.1, 0.3, 1, 9, 4, true).translate(0, 0.5, 0), trunks(uniforms));
    many(new THREE.PlaneGeometry(1, 1), crowns(uniforms));
  }

  ship() {
    const { uniforms } = this;
    this.ufo = new THREE.Group();
    this.forest.add(this.ufo);
    const hull = solid('#59656a', { light: [0.12, 0.17, 0.19], shine: 1.6 });
    const profile = [[0, 2.7], [1.6, 2.55], [2.7, 1.9], [3.1, 1.25], [5.6, 0.75], [7.6, 0.2], [7.9, 0]].map(([r, y]) => new THREE.Vector2(r, y));
    const top = new THREE.Mesh(new THREE.LatheGeometry(profile, 48), hull);
    hull.side = THREE.DoubleSide;
    const under = [[7.9, 0], [7.3, -0.35], [4.6, -0.75], [2.1, -0.9], [1.7, -0.7]].map(([r, y]) => new THREE.Vector2(r, y));
    this.belly = belly();
    this.lamps = ringLight();
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(7.95, 7.95, 0.3, 56, 1, true), this.lamps);
    this.hole = new THREE.Mesh(new THREE.CircleGeometry(1.75, 32).rotateX(Math.PI / 2), shader({ uOn: { value: 1 } }, `uniform float uOn;
      void main() { float r = length(vP.xz) / 1.75; gl_FragColor = vec4(mix(vec3(0.9, 1.0, 0.95), vec3(0.3, 1.0, 0.7), r) * (0.25 + 0.75 * uOn), 1.0);
      #include <colorspace_fragment>
      }`));
    this.hole.position.y = -0.72;
    this.ufo.add(top, new THREE.Mesh(new THREE.LatheGeometry(under, 48), this.belly), rim, this.hole);
    this.halo = new THREE.Mesh(new THREE.PlaneGeometry(56, 40), shader({}, `void main() {
      float r = length(vUv * 2.0 - 1.0);
      gl_FragColor = vec4(vec3(0.22, 0.75, 0.55) * pow(max(1.0 - r, 0.0), 2.2) * 0.55, 1.0);
      #include <colorspace_fragment>
    }`, GLOWING));
    this.forest.add(this.halo);
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 2.5, HOVER + 2, 32, 1, true).translate(0, HOVER / 2 - 0.5, 0), ray());
    this.beam.material.uniforms.uBeam = uniforms.uBeam;
    this.beam.frustumCulled = false;
    this.forest.add(this.beam, leaves(uniforms));
  }

  // Inne i skipet står du ved et rundt vindu, og jorda blir borte.
  window() {
    this.room = new THREE.Group();
    this.group.add(this.room);
    const far = (m, order) => { m.frustumCulled = false; m.renderOrder = order; this.room.add(m); return m; };
    this.stars = far(starfield(), -18);
    this.stars.material.uniforms.uShow.value = 1;
    this.earth = far(new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), planet(0)), -10);
    const wall = solid('#4a555a', { light: [0.09, 0.13, 0.14], shine: 0.8 });
    const metal = solid('#7d8a8e', { light: [0.12, 0.2, 0.2], shine: 1.4 });
    const cyan = solid('#28f0d0', { glow: 0.9 });
    const add = (g, m, z, x = 0, y = 0) => { const mesh = new THREE.Mesh(g, m); mesh.position.set(x, y, z); this.room.add(mesh); return mesh; };
    add(new THREE.RingGeometry(1.75, 9, 48), wall, -2.6);
    add(new THREE.TorusGeometry(1.8, 0.13, 12, 48), metal, -2.55);
    add(new THREE.TorusGeometry(2.05, 0.02, 6, 48), cyan, -2.52);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      add(new THREE.BoxGeometry(0.12, 0.3, 0.12), metal, -2.52, Math.cos(a) * 2.35, Math.sin(a) * 2.35).rotation.z = a - Math.PI / 2;
    }
    wall.side = THREE.DoubleSide;
    add(new THREE.CylinderGeometry(4.2, 4.2, 12, 10, 1, true).rotateX(Math.PI / 2), wall, 3);
    for (const z of [-1.4, 0.6, 2.6, 4.6]) add(new THREE.TorusGeometry(4.1, 0.16, 8, 10), metal, z);
    for (const [x, y] of [[-3.3, 2.3], [3.3, 2.3], [-3.3, -2.3], [3.3, -2.3]]) add(new THREE.BoxGeometry(0.04, 0.04, 11), cyan, 3, x, y);
    this.eyes = add(new THREE.PlaneGeometry(3.4, 3.4), behind(), -2.45);
    this.room.visible = false;
  }

  title() {
    const { pen, map } = canvasTexture(1024, 256);
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.fillStyle = '#d8c25e';
    pen.font = '800 104px ui-rounded, system-ui, sans-serif';
    pen.fillText('Chimps', 512, 128, 980);
    this.words = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.65), new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0, depthTest: false, depthWrite: false }));
    this.words.position.set(0, 0.05, -2.6);
    this.words.renderOrder = 995;
    this.group.add(this.words);
    this.wordsMap = map;
  }

  once(name, when) {
    if (this.time < when || this.done.has(name + when)) return;
    this.done.add(name + when);
    this.game.sound.once(name);
  }

  // A, X eller en av avtrekkerne i brillene. Enter eller mellomrom på skjermen.
  wantsOut() {
    if (!this.skippable) { this.skipped = false; return false; }
    const { game } = this;
    if (game.inVR) {
      const pads = [...(game.renderer.xr.getSession()?.inputSources ?? [])].map((s) => s.gamepad).filter(Boolean);
      const down = pads.some((p) => [0, 4].some((i) => p.buttons[i]?.pressed));
      if (!down) this.held = false;
      else if (!this.held) this.skipped = true;
    }
    return this.skipped;
  }

  update(delta) {
    const { game, uniforms } = this;
    if (this.wantsOut() && this.time < END - 0.6) this.time = Math.max(this.time, END - 0.6);
    this.time += delta;
    const t = this.time;
    // Du går, sakker farten når lyset kommer, og blir stående.
    const pace = PACE * smooth(t, 0.5, 3) * (1 - smooth(t, STOPS - 3, STOPS));
    this.along += pace * delta;
    this.step -= (pace / PACE) * delta;
    if (this.step <= 0 && pace > 0.2) { this.step = 0.62; game.sound.once('steg'); }
    this.once('ufo', COMES - 1);
    this.once('straale', BEAM);
    this.once('hvisking', SPACE + 7.5);

    const coming = smooth(t, COMES, OVER);
    const beam = smooth(t, BEAM, BEAM + 1.6);
    uniforms.uAlong.value = this.along;
    uniforms.uBeam.value = beam;
    uniforms.uGlow.value = coming;
    uniforms.uStorm.value = smooth(t, COMES + 3, OVER) * 0.8;
    const lift = smooth(t, LIFT, INSIDE);
    const outside = t < INSIDE + 0.4;
    this.forest.visible = outside;
    this.room.visible = !outside;
    if (outside) {
      this.forest.position.y = -EYES - lift * (HOVER - EYES - 1.6);
      // Den kommer inn over trærne foran deg, i en bue.
      const u = 1 - (1 - coming) ** 2;
      this.ufo.position.set(mix(-16, 0, u), mix(24, HOVER, u) + 0.15 * Math.sin(t * 1.1), mix(-130, 0, u));
      this.ufo.rotation.set(0.2 * (1 - u), t * 0.1, -0.16 * (1 - u));
      this.halo.position.copy(this.ufo.position);
      this.halo.lookAt(game.head);
      this.halo.visible = t > COMES && lift < 0.5;
      this.ufo.visible = t > COMES;
      this.beam.visible = beam > 0;
      this.belly.uniforms.uOn.value = 0.25 + 0.75 * beam;
      this.hole.material.uniforms.uOn.value = beam;
      this.sky.position.y = -this.forest.position.y;
    } else {
      this.music = 'romskip';
      const s = Math.max(0, t - SPACE);
      const away = 1 - Math.exp(-s * 0.23);
      this.earth.position.set(mix(2, -7, away), mix(-34, 2, away), mix(-62, -150, away));
      this.earth.scale.setScalar(mix(40, 6, away));
      this.earth.rotation.y += delta * 0.03;
      const { uAlong } = this.stars.material.uniforms;
      uAlong.value -= delta * (1.5 + s * 0.8); // stjernene går bort fra deg, for skipet rygger ut
      this.eyes.material.uniforms.uShow.value = smooth(t, SPACE + 7, SPACE + 10);
    }
    const dark = Math.max(1 - smooth(t, 0, 2.5), smooth(t, INSIDE - 1.6, INSIDE) * (1 - smooth(t, SPACE - 0.6, SPACE + 1.2)), smooth(t, END - 0.5, END));
    game.veil.visible = dark > 0;
    game.veil.material.opacity = dark;
    this.words.material.opacity = smooth(t, TITLE, TITLE + 1) * (1 - smooth(t, END - 0.7, END - 0.1)); // navnet står over stjernene, så det er mørkt bare et øyeblikk før du våkner
    this.words.visible = this.words.material.opacity > 0;
    if (t < END) return;
    localStorage.setItem(SEEN, '1');
    game.wake();
  }

  dispose() {
    removeEventListener('keydown', this.key);
    this.wordsMap.dispose();
    if (this.game.sound) this.game.sound.emitters = this.emitters;
    super.dispose();
  }
}
