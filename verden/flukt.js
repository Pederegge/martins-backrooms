// Slutten: du sitter i cockpiten på en nødpode, starter den med fire knapper, flyr ut i galaksen og setter hyperfart mot jorda.
import * as THREE from 'three';
import * as look from './flater.js';

const COLOURS = ['#ffc23a', '#3aa0ff', '#ff4638', '#3dff86'];
const [TUNNEL, GALAXY, HYPER, HOME, CREDITS] = [7, 17, 10, 7, 46]; // sekunder i hver del av turen
const PATIENCE = 45;    // trykker du ikke, gjør poden det selv til slutt
const REACH = 0.085;    // så nær må hånden være for å trykke
const TEXT = [
  ['Martins Backrooms', 96], ['', 60],
  ['Idé, kart og monstre', 44], ['Martin', 84], ['', 40],
  ['Laget sammen med', 44], ['Peder', 84], ['', 40],
  ['Kode, bilder og lyd', 44], ['Claude', 84], ['', 90],
  ['Du kom deg hjem.', 64], ['', 30],
  ['Men de vet hvor du bor.', 64],
];

const roll = (n) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };
const smooth = THREE.MathUtils.smoothstep;
const PLAIN = 'varying vec2 vUv; varying vec3 vP; void main() { vUv = uv; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const shader = (uniforms, fragmentShader, more = {}) => new THREE.ShaderMaterial({ uniforms: { ...look.shared, ...uniforms }, vertexShader: PLAIN, fragmentShader: `uniform sampler2D uNoise; uniform float uTime; varying vec2 vUv; varying vec3 vP;\n${fragmentShader}`, ...more });
const GLOWING = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };

// Løse ting i cockpiten. Tåka på romskipet skal ikke synes her.
function solid(colour, more) {
  const m = look.prop(colour, more);
  m.uniforms.uFog = { value: 0 };
  return m;
}

// kind er 0 for jorda, 1 for en stripete gasskjempe og 2 for en gold måne.
const planet = (kind = 0) => new THREE.ShaderMaterial({
  uniforms: look.shared,
  defines: { KIND: kind },
  vertexShader: `varying vec3 vN, vP, vV;
    void main() { vN = normalize(mat3(modelMatrix) * normal); vP = position; vec4 w = modelMatrix * vec4(position, 1.0); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `uniform sampler2D uNoise; uniform float uTime; varying vec3 vN, vP, vV;
    float n3(vec3 p, float s) { vec3 a = abs(normalize(p)); a /= a.x + a.y + a.z; return texture2D(uNoise, p.xy * s).r * a.z + texture2D(uNoise, p.yz * s + 0.3).r * a.x + texture2D(uNoise, p.zx * s + 0.6).r * a.y; }
    void main() {
      vec3 p = normalize(vP);
      float land = n3(p, 0.32) * 0.75 + n3(p, 1.1) * 0.3;
      vec3 c = mix(vec3(0.01, 0.06, 0.2), vec3(0.03, 0.2, 0.36), smoothstep(0.42, 0.56, land));
      c = mix(c, mix(vec3(0.07, 0.2, 0.05), vec3(0.32, 0.26, 0.13), smoothstep(0.6, 0.72, land)), smoothstep(0.555, 0.575, land));
      c = mix(c, vec3(0.85), smoothstep(0.8, 0.9, abs(p.y) + 0.12 * land));
      c = mix(c, vec3(0.95), 0.8 * smoothstep(0.52, 0.68, n3(p + vec3(uTime * 0.002, 0.0, 0.0), 0.62)));
      #if KIND == 1
        float band = p.y * 5.0 + 0.5 * n3(p, 0.5);
        c = mix(vec3(0.62, 0.3, 0.14), vec3(0.95, 0.72, 0.42), 0.5 + 0.5 * sin(band * 3.0)) * (0.7 + 0.5 * n3(p, 1.3));
      #elif KIND == 2
        c = vec3(0.36, 0.34, 0.33) * (0.45 + 0.9 * n3(p, 0.5)) * (0.7 + 0.6 * smoothstep(0.4, 0.6, n3(p, 1.7)));
      #endif
      float day = smoothstep(-0.15, 0.5, dot(vN, normalize(vec3(-0.6, 0.35, 0.7))));
      float rim = pow(1.0 - max(dot(vN, vV), 0.0), 2.5);
      c = c * (0.03 + 1.1 * day) + (KIND == 0 ? vec3(0.2, 0.5, 1.0) : KIND == 1 ? vec3(0.5, 0.25, 0.1) : vec3(0.0)) * rim * (0.1 + 0.9 * day);
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }`,
});

// Himmelen: tåker i lilla og turkis, og båndet av fjerne stjerner.
const nebula = () => shader({ uShow: { value: 0 } }, `uniform float uShow;
  void main() {
    vec3 w = normalize(vP);
    vec3 a = abs(w); a /= a.x + a.y + a.z;
    #define CLOUD(s, o) (texture2D(uNoise, w.xy * s + o).r * a.z + texture2D(uNoise, w.yz * s + o).g * a.x + texture2D(uNoise, w.zx * s + o).b * a.y)
    float one = CLOUD(0.35, 0.1), two = CLOUD(0.8, 0.4), fine = CLOUD(2.3, 0.7);
    float belt = exp(-14.0 * pow(dot(w, normalize(vec3(0.35, 0.86, 0.25))) + 0.12 * (one - 0.5), 2.0));
    float thick = smoothstep(0.38, 0.78, one * 0.6 + two * 0.4 + 0.22 * belt);
    vec3 c = mix(vec3(0.16, 0.03, 0.32), vec3(0.02, 0.24, 0.36), smoothstep(0.35, 0.65, two)) * thick;
    c += vec3(0.75, 0.2, 0.28) * pow(thick, 3.0) * smoothstep(0.45, 0.7, fine) * 0.8;
    c = c * c * 2.4 + c * 0.12;
    c += vec3(0.22, 0.18, 0.2) * belt * (0.25 + 0.75 * fine) * (1.0 - 0.75 * smoothstep(0.5, 0.62, two));
    gl_FragColor = vec4((c + vec3(0.002, 0.003, 0.008)) * uShow, 1.0);
    #include <colorspace_fragment>
  }`, { side: THREE.BackSide, depthWrite: false });

// En spiralgalakse, sett litt fra siden.
const spiral = () => shader({ uShow: { value: 0 } }, `uniform float uShow;
  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    if (r > 1.0) discard;
    float turn = atan(p.y, p.x) + 5.5 * pow(r, 0.55) + uTime * 0.012;
    vec2 q = vec2(cos(turn), sin(turn)) * r;
    float dust = texture2D(uNoise, q * 0.9 + 0.5).r, grain = texture2D(uNoise, p * 3.7).g;
    float arms = pow(0.5 + 0.5 * cos(turn * 2.0), 2.2) * (0.35 + 1.1 * dust);
    float lane = smoothstep(0.55, 0.75, texture2D(uNoise, q * 2.1).b);
    float fade = smoothstep(1.0, 0.15, r);
    vec3 c = mix(vec3(1.0, 0.72, 0.42), vec3(0.32, 0.5, 1.0), smoothstep(0.05, 0.55, r)) * arms * fade * (1.0 - 0.7 * lane);
    c += vec3(1.0, 0.3, 0.5) * arms * smoothstep(0.62, 0.72, grain) * fade * 1.2;
    c += vec3(1.0, 0.86, 0.62) * (1.6 * exp(-r * 13.0) + 0.45 * exp(-r * 4.5));
    gl_FragColor = vec4(c * 0.42 * uShow, 1.0);
    #include <colorspace_fragment>
  }`, { ...GLOWING, side: THREE.DoubleSide });

// Hangaren du skytes ut av. uAlong er hvor langt du har kommet, uOpen hvor åpen luka er.
const hangar = () => shader({ uAlong: { value: 0 }, uOn: { value: 0.15 }, uOpen: { value: 0 } }, `uniform float uAlong, uOn;
  void main() {
    float z = vP.z - uAlong;
    float side = fract(vUv.x * 8.0);
    float rib = smoothstep(0.06, 0.02, abs(fract(z / 4.0) - 0.5));
    float groove = smoothstep(0.1, 0.05, abs(fract(z * 0.8 + sin(floor(vUv.x * 8.0)) * 3.0) - 0.5)) * 0.4;
    float strip = smoothstep(0.045, 0.02, abs(side - 0.5));
    float cell = texture2D(uNoise, vec2(vUv.x * 3.0, z * 0.07)).r;
    vec3 c = vec3(0.028, 0.045, 0.042) * (0.4 + 1.2 * cell) * (1.0 - 0.6 * groove) + vec3(0.03, 0.05, 0.045) * rib;
    float pulse = 0.55 + 0.45 * sin(z * 0.35 + uTime * 2.0);
    c += vec3(0.1, 1.0, 0.5) * strip * pulse * uOn * (1.0 - rib);
    c += vec3(0.03, 0.2, 0.11) * uOn * smoothstep(0.35, 0.0, abs(side - 0.5));
    c *= mix(1.0, 0.25, smoothstep(10.0, 90.0, -vP.z));
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }`, { side: THREE.BackSide });

const hatch = () => shader({ uOpen: { value: 0 }, uOn: { value: 0.15 } }, `uniform float uOpen, uOn;
  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    // Seks blader som skrur seg fra hverandre.
    float a = atan(p.y, p.x) + uOpen * 1.2;
    float part = mod(a, 1.0472) - 0.5236;
    float edge = length(p) * cos(part);
    if (edge < uOpen * 0.95) discard;
    float seam = smoothstep(0.03, 0.0, abs(part) * length(p)) + smoothstep(0.035, 0.0, edge - uOpen * 0.95) * step(0.01, uOpen);
    vec3 c = vec3(0.03, 0.05, 0.046) * (0.5 + texture2D(uNoise, p * 0.7).r) + vec3(0.1, 1.0, 0.5) * seam * uOn * 0.8;
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }`);

// Hyperfart: lange lysstriper som suser forbi. Lysstyrken er jevn, så ingenting blinker.
const rush = () => shader({ uWarp: { value: 0 }, uAlong: { value: 0 } }, `uniform float uWarp, uAlong;
  void main() {
    float z = (vP.z - uAlong) * 0.006;
    float swirl = vUv.x + vP.z * 0.0012;
    float a = texture2D(uNoise, vec2(swirl * 3.0, z)).r, b = texture2D(uNoise, vec2(swirl * 9.0, z * 1.7)).g, d = texture2D(uNoise, vec2(swirl * 22.0, z * 0.8)).b;
    float streak = smoothstep(0.5, 0.85, b * 0.55 + d * 0.5);
    vec3 c = mix(vec3(0.02, 0.05, 0.3), vec3(0.12, 0.42, 1.0), smoothstep(0.35, 0.7, a)) * 0.55 + vec3(0.6, 0.85, 1.0) * streak * 0.9;
    c += vec3(0.5, 0.75, 1.0) * smoothstep(60.0, 190.0, -vP.z) * 0.9;
    gl_FragColor = vec4(c * uWarp, 1.0);
    #include <colorspace_fragment>
  }`, { ...GLOWING, side: THREE.BackSide });

// Stjernene er korte streker rundt deg. I hyperfart blir de lange.
function starfield() {
  const at = [];
  const end = [];
  const tint = [];
  for (let i = 0; i < 1100; i++) {
    const angle = roll(i) * Math.PI * 2;
    const r = 14 + 90 * Math.sqrt(roll(i + 0.4));
    const bright = 0.35 + 0.9 * roll(i + 0.8) ** 3;
    const warm = roll(i + 0.6);
    for (const e of [0, 1]) {
      at.push(Math.cos(angle) * r, Math.sin(angle) * r, roll(i + 0.2) * 300);
      end.push(e);
      tint.push(bright * (0.75 + 0.35 * warm), bright * 0.9, bright * (1.15 - 0.4 * warm));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('end', new THREE.Float32BufferAttribute(end, 1));
  g.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 3));
  const m = new THREE.LineSegments(g, new THREE.ShaderMaterial({
    uniforms: { uAlong: { value: 0 }, uWarp: { value: 0 }, uShow: { value: 0 } }, ...GLOWING,
    vertexShader: `attribute float end; attribute vec3 tint; uniform float uAlong, uWarp; varying vec3 vC;
      void main() {
        vec3 p = position;
        p.z = mod(p.z + uAlong, 300.0) - 250.0 - end * (0.35 + 70.0 * uWarp);
        vC = tint * smoothstep(-250.0, -190.0, p.z) * (1.0 - 0.5 * end * uWarp);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: 'uniform float uShow; varying vec3 vC; void main() { gl_FragColor = vec4(vC * uShow, 1.0);\n#include <colorspace_fragment>\n}',
  }));
  m.frustumCulled = false;
  return m;
}

function canvasTexture(w, h) {
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return { pen: canvas.getContext('2d'), map };
}

export class Finale {
  constructor(game) {
    this.game = game;
    this.part = 'knapper'; // knapper, tunnel, galakse, hyper, hjem og tekst
    this.time = 0;         // sekunder i denne delen
    this.speed = 0;
    this.along = 0;
    this.clock = 0;
    this.power = 0.15;     // lyset i cockpiten, opp til 1
    this.order = [0, 1, 2, 3].sort(() => Math.random() - 0.5);
    this.done = 0;
    this.ready = {};       // en hånd må slippe knappen før den kan trykke igjen
    // Poden bygges rundt hodet ditt der du er, så ingen flyttes. Resten av verden skjules.
    this.hidden = game.scene.children.filter((c) => c !== game.body && c.visible);
    for (const c of this.hidden) c.visible = false;
    this.group = new THREE.Group();
    this.group.position.copy(game.head);
    this.group.rotation.y = Math.atan2(-game.forward.x, -game.forward.z);
    game.scene.add(this.group);
    // Galaksen er mye lenger unna enn noe annet i spillet.
    this.far = game.camera.far;
    this.sight(700);
    this.space();
    this.cockpit();
    this.credits();
    for (const e of game.sound.emitters) game.sound.remove(e);
    this.click = () => { this.clicked = true; };
    addEventListener('mousedown', this.click);
    this.draw();
    game.say('Trykk på knappene i den\nrekkefølgen skjermen viser.', 7);
  }

  sight(far) {
    this.game.camera.far = far;
    this.game.camera.updateProjectionMatrix();
  }

  space() {
    const far = (m, order) => { m.frustumCulled = false; m.renderOrder = order; this.group.add(m); return m; };
    this.nebula = far(new THREE.Mesh(new THREE.SphereGeometry(400, 32, 20), nebula()), -20);
    this.spiral = far(new THREE.Mesh(new THREE.PlaneGeometry(330, 330), spiral()), -19);
    this.spiral.position.set(-70, 75, -290);
    this.spiral.rotation.set(-0.95, 0.35, 0.3);
    this.stars = far(starfield(), -18);
    this.glare = far(new THREE.Mesh(new THREE.CircleGeometry(34, 32), shader({ uWarp: { value: 0 } }, `uniform float uWarp;
      void main() {
        float r = length(vUv * 2.0 - 1.0);
        gl_FragColor = vec4(vec3(0.55, 0.78, 1.0) * (1.7 * smoothstep(1.0, 0.0, r) + 0.6 * smoothstep(0.3, 0.0, r)) * uWarp, 1.0);
        #include <colorspace_fragment>
      }`, GLOWING)), -6);
    this.glare.position.z = -355;
    this.rush = far(new THREE.Mesh(new THREE.CylinderGeometry(26, 26, 420, 40, 1, true).rotateX(Math.PI / 2).translate(0, 0, -150), rush()), -5);
    const ball = new THREE.SphereGeometry(1, 48, 32);
    this.giant = new THREE.Mesh(ball, planet(1));
    this.giant.rotation.z = 0.35;
    this.ring = new THREE.Mesh(new THREE.RingGeometry(1.35, 2.2, 72, 1).rotateX(-Math.PI / 2), shader({}, `void main() {
      float r = length(vP.xz);
      float bands = texture2D(uNoise, vec2(r * 1.7, 0.3)).r * 0.7 + texture2D(uNoise, vec2(r * 6.0, 0.7)).g * 0.4;
      float a = smoothstep(1.35, 1.45, r) * smoothstep(2.2, 2.05, r) * smoothstep(0.3, 0.75, bands);
      gl_FragColor = vec4(vec3(0.85, 0.66, 0.46) * (0.35 + bands), a * 0.85);
      #include <colorspace_fragment>
    }`, { transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    this.giant.add(this.ring);
    this.moon = new THREE.Mesh(ball, planet(2));
    this.earth = new THREE.Mesh(ball, planet(0));
    this.hangar = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 6.5, 130, 8, 1, true).rotateX(Math.PI / 2).translate(0, 0, -45), hangar());
    this.hatch = new THREE.Mesh(new THREE.CircleGeometry(6.6, 8), hatch());
    this.hatch.position.z = -60;
    this.group.add(this.giant, this.moon, this.earth, this.hangar, this.hatch);
    this.giant.visible = this.moon.visible = this.earth.visible = false;
  }

  cockpit() {
    const light = [0.16, 0.2, 0.21];
    this.lit = [];
    const material = (colour, more = {}) => { const m = solid(colour, { light, ...more }); this.lit.push(m); return m; };
    const metal = material('#8b9496', { shine: 0.8 });
    const dark = material('#23282b', { shine: 0.4 });
    const red = material('#a5382c', { shine: 0.6 });
    const white = material('#c9cdc8', { shine: 0.6 });
    const cab = new THREE.Group();
    this.group.add(cab);
    const add = (geometry, m, place = [0, 0, 0], turn = [0, 0, 0]) => {
      const mesh = new THREE.Mesh(geometry, m);
      mesh.position.set(...place);
      mesh.rotation.set(...turn);
      cab.add(mesh);
      return mesh;
    };
    const box = (w, h, d, m, place, turn) => add(new THREE.BoxGeometry(w, h, d), m, place, turn);
    // Stenger mellom to punkter, begge sider på én gang.
    const strut = (a, b, thick, m = metal) => {
      for (const s of a[0] || b[0] ? [-1, 1] : [1]) {
        const [p, q] = [new THREE.Vector3(a[0] * s, a[1], a[2]), new THREE.Vector3(b[0] * s, b[1], b[2])];
        const mesh = box(thick, thick * 0.7, p.distanceTo(q), m);
        mesh.position.copy(p).add(q).multiplyScalar(0.5);
        mesh.lookAt(this.group.localToWorld(q.clone()));
      }
    };
    this.group.updateMatrixWorld(true);
    // Glasstaket: en spiss front, to stolper på hver side og et kryss over hodet.
    strut([0.27, 0.3, -1.25], [0.6, -0.27, -0.95], 0.045);
    strut([0.27, 0.3, -1.25], [0.34, 0.62, -0.25], 0.045);
    strut([0.34, 0.62, -0.25], [0.8, -0.25, -0.1], 0.05);
    strut([0.34, 0.62, -0.25], [0.36, 0.55, 0.7], 0.05);
    strut([0.36, 0.55, 0.7], [0.8, -0.25, 0.7], 0.05);
    box(0.58, 0.035, 0.05, metal, [0, 0.3, -1.25]);
    box(0.72, 0.04, 0.06, metal, [0, 0.62, -0.25]);
    box(0.05, 0.03, 1.02, metal, [0, 0.47, -0.75], [0.31, 0, 0]);
    // Kantene rundt deg, ryggen og gulvet.
    for (const s of [-1, 1]) {
      box(0.16, 0.12, 1.75, white, [s * 0.8, -0.3, -0.05]);
      box(0.03, 0.02, 1.7, red, [s * 0.8, -0.235, -0.05]);
      box(0.08, 0.75, 1.75, dark, [s * 0.84, -0.7, -0.05]);
      box(0.34, 0.06, 0.8, dark, [s * 0.6, -0.5, -0.15], [0, 0, s * -0.25]);
      box(0.1, 0.5, 0.08, white, [s * 0.3, -0.1, 0.55]);
    }
    box(1.7, 1.3, 0.08, dark, [0, -0.3, 0.8]);
    box(0.5, 0.75, 0.14, material('#4a3a30', { shine: 0.2 }), [0, -0.35, 0.42], [-0.15, 0, 0]);
    box(1.7, 0.06, 1.8, dark, [0, -1.05, -0.1]);
    // Dashbordet. Toppen har en skygge over instrumentene, som i et jagerfly.
    box(1.32, 0.06, 0.34, dark, [0, -0.245, -0.98], [0.06, 0, 0]);
    box(1.26, 0.42, 0.05, material('#363e42'), [0, -0.42, -0.86], [-0.35, 0, 0]);
    box(1.2, 0.05, 0.3, material('#2b3135'), [0, -0.57, -0.64], [0.3, 0, 0]);
    // Skjermen i midten, og to små på sidene.
    this.screen = canvasTexture(512, 256);
    const glass = new THREE.MeshBasicMaterial({ map: this.screen.map });
    add(new THREE.PlaneGeometry(0.44, 0.22), glass, [0, -0.375, -0.825], [-0.35, 0, 0]);
    box(0.48, 0.26, 0.02, metal, [0, -0.38, -0.842], [-0.35, 0, 0]);
    this.radar = shader({ uOn: { value: 0.15 } }, `uniform float uOn;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        float ring = smoothstep(0.04, 0.0, abs(fract(r * 3.0) - 0.5) / 3.0) + smoothstep(0.02, 0.0, min(abs(p.x), abs(p.y)));
        float sweep = fract((atan(p.y, p.x) + uTime * 1.4) / 6.2831853);
        vec3 c = vec3(0.02, 0.05, 0.05) + vec3(0.2, 1.0, 0.55) * (ring * 0.35 + pow(sweep, 6.0) * 0.5) * step(r, 0.97);
        gl_FragColor = vec4(c * uOn, 1.0);
        #include <colorspace_fragment>
      }`);
    for (const s of [-1, 1]) {
      add(new THREE.CircleGeometry(0.095, 28), this.radar, [s * 0.38, -0.375, -0.825], [-0.35, 0, 0]);
      add(new THREE.TorusGeometry(0.1, 0.01, 6, 28), metal, [s * 0.38, -0.375, -0.825], [-0.35, 0, 0]);
    }
    // Små brytere og lamper på alle flatene.
    const pilots = COLOURS.map((c) => solid(c, { glow: 0.1, light }));
    this.pilots = pilots;
    const nub = new THREE.BoxGeometry(0.018, 0.014, 0.018);
    for (let i = 0; i < 44; i++) {
      const s = i % 2 ? 1 : -1;
      const row = Math.floor(i / 2);
      add(nub, pilots[Math.floor(roll(i + 3) * 4)], [s * (0.52 + 0.065 * (row % 3)), -0.455 + 0.016 * (row % 3), 0.12 - Math.floor(row / 3) * 0.085]);
    }
    // De fire store knappene.
    this.buttons = COLOURS.map((c, i) => {
      const place = new THREE.Vector3((i - 1.5) * 0.2, -0.525, -0.61);
      add(new THREE.CylinderGeometry(0.068, 0.074, 0.03, 24), metal, [place.x, place.y - 0.012, place.z], [0.3, 0, 0]);
      const m = solid(c, { glow: 0.2, light, shine: 1 });
      const mesh = add(new THREE.CylinderGeometry(0.052, 0.056, 0.05, 24), m, place.toArray(), [0.3, 0, 0]);
      return { mesh, material: m, place, down: 0 };
    });
    // Styrespaken, og snuta på poden foran vinduet.
    add(new THREE.CylinderGeometry(0.014, 0.02, 0.28, 10), dark, [0, -0.68, -0.38], [-0.2, 0, 0]);
    box(0.05, 0.11, 0.05, red, [0, -0.54, -0.41], [-0.2, 0, 0]);
    add(new THREE.CylinderGeometry(0.16, 0.62, 3.6, 6).rotateX(-Math.PI / 2).scale(1, 0.55, 1), white, [0, -0.62, -2.9]);
    box(0.14, 0.02, 2.6, red, [0, -0.35, -2.4], [-0.075, 0, 0]);
    // Fire vinger i kryss, med motorer som gløder.
    this.jets = solid('#6fb8ff', { glow: 0.1 });
    for (const s of [-1, 1]) for (const u of [-1, 1]) {
      box(3.2, 0.06, 0.9, white, [s * 2.5, u * 0.55 - 0.3, 0.7], [0, 0, s * u * 0.32]);
      box(0.5, 0.07, 0.92, red, [s * 3.4, u * 0.86 - 0.3, 0.7], [0, 0, s * u * 0.32]);
      add(new THREE.CylinderGeometry(0.05, 0.07, 2.2, 10).rotateX(Math.PI / 2), metal, [s * 4, u * 1.05 - 0.3, -0.1]);
      add(new THREE.SphereGeometry(0.07, 10, 8), this.jets, [s * 4, u * 1.05 - 0.3, -1.2]);
    }
  }

  // Rulleteksten går innover i rommet og blir borte langt der framme.
  credits() {
    const { pen, map } = canvasTexture(1024, 2048);
    pen.textAlign = 'center';
    pen.fillStyle = '#ffd76a';
    let y = 110;
    for (const [text, size] of TEXT) {
      pen.font = `800 ${size}px system-ui, sans-serif`;
      if (text) pen.fillText(text, 512, y);
      y += size * 1.45;
    }
    map.anisotropy = 4;
    this.crawl = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 11.6), new THREE.ShaderMaterial({
      uniforms: { uMap: { value: map } }, transparent: true, depthWrite: false,
      vertexShader: 'varying vec2 vUv; varying float vD; void main() { vUv = uv; vec4 v = modelViewMatrix * vec4(position, 1.0); vD = -v.z; gl_Position = projectionMatrix * v; }',
      fragmentShader: 'uniform sampler2D uMap; varying vec2 vUv; varying float vD; void main() { vec4 t = texture2D(uMap, vUv); gl_FragColor = vec4(t.rgb, t.a * smoothstep(22.0, 13.0, vD));\n#include <colorspace_fragment>\n}',
    }));
    this.crawl.rotation.x = -0.72;
    this.crawl.visible = false;
    this.group.add(this.crawl);
    this.crawlMap = map;
  }

  // Skjermen viser rekkefølgen, eller hvor du er på vei.
  draw() {
    const { pen, map } = this.screen;
    pen.fillStyle = '#04100d';
    pen.fillRect(0, 0, 512, 256);
    pen.textAlign = 'center';
    pen.fillStyle = '#7dffb8';
    pen.font = '700 40px system-ui, sans-serif';
    const title = { knapper: 'START', tunnel: 'HOLD DEG FAST', galakse: this.wait ? 'TRYKK GRØNN' : 'KURS: JORDA', hyper: 'HYPERFART', hjem: 'JORDA', tekst: 'HJEMME' }[this.part];
    pen.fillText(title, 256, 62);
    if (this.part === 'knapper') {
      this.order.forEach((c, i) => {
        const x = 94 + i * 108;
        pen.globalAlpha = i < this.done ? 0.22 : 1;
        pen.fillStyle = COLOURS[c];
        pen.beginPath();
        pen.arc(x, 150, 36, 0, 7);
        pen.fill();
        pen.globalAlpha = 1;
        if (i === this.done) {
          pen.strokeStyle = '#fff';
          pen.lineWidth = 6;
          pen.beginPath();
          pen.arc(x, 150, 47, 0, 7);
          pen.stroke();
        }
      });
    } else if (this.wait) {
      pen.fillStyle = COLOURS[3];
      pen.beginPath();
      pen.arc(256, 150, 50, 0, 7);
      pen.fill();
    } else {
      pen.strokeStyle = '#3ddc8c';
      pen.lineWidth = 4;
      for (const r of [26, 52, 78]) { pen.beginPath(); pen.arc(256, 160, r, 0, 7); pen.stroke(); }
    }
    map.needsUpdate = true;
  }

  // Hvilken knapp trykkes nå? Med hånden i brillene. På skjermen med tallene 1 til 4, eller ved å se på knappen og klikke.
  pressed() {
    const { game } = this;
    const near = (p, b) => p.distanceTo(b.mesh.getWorldPosition(new THREE.Vector3()));
    for (const [side, h] of Object.entries(game.hands())) {
      const gaps = this.buttons.map((b) => near(h.position, b));
      const best = gaps.indexOf(Math.min(...gaps));
      if (gaps[best] > REACH * 1.3) this.ready[side] = true;
      else if (gaps[best] < REACH && this.ready[side]) { this.ready[side] = false; return best; }
    }
    for (let i = 0; i < 4; i++) {
      const held = game.keys.has(`Digit${i + 1}`);
      if (held && !this.ready[`key${i}`]) { this.ready[`key${i}`] = true; return i; }
      if (!held) this.ready[`key${i}`] = false;
    }
    const clicked = this.clicked;
    this.clicked = false;
    if (clicked && !game.inVR) {
      const ray = new THREE.Ray(game.head.clone(), game.forward.clone());
      const gaps = this.buttons.map((b) => ray.distanceToPoint(b.mesh.getWorldPosition(new THREE.Vector3())));
      const best = gaps.indexOf(Math.min(...gaps));
      if (gaps[best] < 0.09) return best;
    }
    return -1;
  }

  wanted() { return this.part === 'knapper' ? this.order[this.done] : this.wait ? 3 : -1; }

  go(part) {
    this.part = part;
    this.time = 0;
    this.wait = false;
    this.draw();
  }

  push(i) {
    const { sound } = this.game;
    this.buttons[i].down = 1;
    if (i !== this.wanted()) { sound.once('metall'); return; }
    sound.once('knapp');
    this.idle = 0;
    if (this.part === 'galakse') {
      sound.once('hyper');
      this.go('hyper');
      return;
    }
    this.done++;
    this.power = Math.min(1, 0.15 + this.done * 0.29);
    if (this.done === 4) {
      sound.once('pod');
      this.go('tunnel');
    } else this.draw();
  }

  update(delta) {
    const { game } = this;
    this.time += delta;
    this.clock += delta;
    this.idle = (this.idle ?? 0) + delta;
    const i = this.pressed();
    const want = this.wanted();
    if (i >= 0) this.push(i);
    else if (want >= 0 && this.idle > PATIENCE) this.push(want);
    this.buttons.forEach((b, n) => {
      b.down = Math.max(0, b.down - delta * 3);
      b.mesh.position.y = b.place.y - 0.022 * Math.min(1, b.down * 1.5);
      // Venter du litt, begynner den riktige knappen å lyse.
      const hint = n === want && (this.idle > 6 || this.wait) ? 0.8 + 0.6 * Math.sin(this.clock * 4) : 0;
      b.material.uniforms.uGlow.value = 0.12 + 0.35 * this.power + hint + b.down;
    });

    const set = (mesh, name, value) => { mesh.material.uniforms[name].value = value; };
    const { part, time } = this; // leses etter trykket, for det kan ha startet en ny del
    this.shine = (this.shine ?? 0.15) + (this.power - (this.shine ?? 0.15)) * Math.min(1, delta * 3);
    for (const m of this.lit) m.uniforms.uLight.value.set(0.16, 0.2, 0.21).multiplyScalar(0.7 + 1.5 * this.shine);
    for (const m of this.pilots) m.uniforms.uGlow.value = 0.1 + 1.2 * this.shine;
    this.radar.uniforms.uOn.value = this.shine;
    this.jets.uniforms.uGlow.value = part === 'knapper' ? 0.8 * this.shine : 1.8;
    set(this.hangar, 'uOn', this.shine);
    set(this.hatch, 'uOn', this.shine);

    const warp = part === 'hyper' ? smooth(time, 0.3, 2.2) * (1 - smooth(time, HYPER - 1.6, HYPER)) : 0;
    const top = { knapper: 0, tunnel: 26, galakse: 7, hyper: 220, hjem: 3, tekst: 1 }[part];
    this.speed += (top - this.speed) * Math.min(1, delta * (part === 'tunnel' ? 0.6 : 1.6));
    this.along += this.speed * delta;
    set(this.hangar, 'uAlong', this.along);
    set(this.rush, 'uAlong', this.along * 2);
    set(this.rush, 'uWarp', warp);
    set(this.glare, 'uWarp', warp);
    this.rush.visible = this.glare.visible = warp > 0;
    set(this.stars, 'uAlong', this.along);
    set(this.stars, 'uWarp', warp);
    const outside = part === 'knapper' ? 0 : part === 'tunnel' ? smooth(time, 1, 3) : 1;
    set(this.stars, 'uShow', outside);
    set(this.nebula, 'uShow', outside * (1 - 0.92 * warp) * (part === 'hjem' || part === 'tekst' ? 0.4 : 1));
    set(this.spiral, 'uShow', part === 'hyper' ? 1 - smooth(time, 0, 1.5) : part === 'hjem' || part === 'tekst' ? 0 : outside);
    this.spiral.visible = this.spiral.material.uniforms.uShow.value > 0;

    if (part === 'tunnel') {
      set(this.hatch, 'uOpen', smooth(time, 0.2, 2.6));
      this.hangar.position.z = this.hatch.position.z = 0;
      this.hangar.position.z = Math.max(0, this.along - 45);
      this.hatch.position.z = -60 + this.along * 0.9;
      if (time > TUNNEL) { this.hangar.visible = this.hatch.visible = false; this.go('galakse'); }
    }
    if (part === 'galakse') {
      const t = time;
      this.giant.visible = this.moon.visible = true;
      this.giant.scale.setScalar(26);
      this.giant.position.set(62 - t * 0.4, -4, -150 + t * 5);
      this.moon.scale.setScalar(4);
      this.moon.position.set(-26, 8, -120 + t * 6);
      this.giant.rotation.y += delta * 0.03;
      if (t > GALAXY && !this.wait) {
        this.wait = true;
        this.idle = 0;
        this.draw();
        game.say('Trykk på den grønne knappen\nfor hyperfart.', 5);
      }
    }
    if (part === 'hyper') {
      if (time > 1.5) this.giant.visible = this.moon.visible = false;
      if (time > HYPER) this.go('hjem');
    }
    if (part === 'hjem' || part === 'tekst' || (part === 'hyper' && time > HYPER - 1.6)) {
      const t = part === 'hyper' ? 0 : part === 'hjem' ? time : HOME + time;
      const near = 1 - Math.exp(-t * 0.35);
      this.earth.visible = this.moon.visible = true;
      this.earth.scale.setScalar(3 + 27 * near + t * 0.12);
      this.earth.position.set(10 + 62 * near, 14 * near, -130);
      this.earth.rotation.y += delta * 0.02;
      this.moon.scale.setScalar(1 + 4 * near);
      this.moon.position.set(-62 * near - 4, 44 * near, -140);
      if (part === 'hjem' && t > HOME) this.go('tekst');
    }
    if (part === 'tekst') {
      this.crawl.visible = true;
      const s = -7.4 + time * 0.5;
      this.crawl.position.set(0, -1.5 + s * Math.cos(0.72), -5.5 - s * Math.sin(0.72));
      if (time > CREDITS - 2.5) {
        game.veil.visible = true;
        game.veil.material.opacity = Math.min(1, (time - CREDITS + 2.5) / 2);
      }
      if (time > CREDITS) game.finish();
    }
  }

  dispose() {
    removeEventListener('mousedown', this.click);
    this.sight(this.far);
    this.crawlMap.dispose();
    this.screen.map.dispose();
    this.group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
    this.game.scene.remove(this.group);
    for (const c of this.hidden) c.visible = true;
  }
}
