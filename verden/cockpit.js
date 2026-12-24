// Cockpiten i nødpoden. Du går inn bakfra, luka smeller igjen, og så må alt slås på i riktig rekkefølge:
// nøkkelen vris, spakene skyves fram, knappene trykkes, og til slutt den store.
import * as THREE from 'three';
import * as look from './flater.js';
import { canvasTexture, shader } from './kosmos.js';

const REACH = 0.2;       // så nær må hånden være for å få tak. Her har man det travelt
const LOOSE = 0.34;      // og så langt unna før den slipper
const PRESS = 0.13;      // så nær for å trykke
const TWIST = 1.0;       // så mye må nøkkelen vris, i radianer
const SLOW = 1.3;        // holder du bare i den så lenge, går den rundt av seg selv
const [BACK, AHEAD] = [0.65, -0.75]; // spaken heller mot deg, og så fram
export const WINDOW = { width: 1.6, height: 0.8, at: [0, 0.2, -1.2] };

const roll = (n) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };
const { clamp, lerp: mix, smoothstep: smooth } = THREE.MathUtils;

// Malt metall med riper og plater, opplyst av skjermene, alarmen og det som er utenfor.
function metal(colour, shared, { shine = 0.5, worn = 1 } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { ...look.shared, ...shared, uColour: { value: new THREE.Color(colour) }, uShine: { value: shine }, uWorn: { value: worn } },
    vertexShader: /* glsl */`
      uniform mat4 uCab; varying vec3 vP, vN, vV;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vP = (uCab * w).xyz;
        vN = mat3(uCab) * mat3(modelMatrix) * normal;
        vV = (uCab * vec4(cameraPosition, 1.0)).xyz - vP;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform vec3 uColour, uOutside; uniform float uShine, uWorn, uPower, uAlarm, uDim;
      varying vec3 vP, vN, vV;
      vec3 lamp(vec3 at, vec3 colour, vec3 n, vec3 v, float size) {
        vec3 to = at - vP; float d2 = dot(to, to); vec3 l = to / sqrt(d2);
        return colour * (max(dot(n, l) * 0.8 + 0.2, 0.0) + uShine * 1.6 * pow(max(dot(reflect(-l, n), v), 0.0), 22.0)) / (1.0 + d2 * size);
      }
      void main() {
        vec3 n = normalize(vN), v = normalize(vV);
        if (dot(n, v) < 0.0) n = -n;
        vec3 a = abs(n);
        vec2 q = a.y > a.x && a.y > a.z ? vP.xz : a.x > a.z ? vP.zy : vP.xy;
        float grime = texture2D(uNoise, q * 0.9).r, fine = texture2D(uNoise, q * vec2(1.4, 9.0)).g;
        vec2 cell = abs(fract(q * 3.1 + 0.25) - 0.5);
        float seam = smoothstep(0.012, 0.004, 0.5 - max(cell.x, cell.y));
        float bolt = smoothstep(0.03, 0.018, length(abs(cell - 0.44)));
        vec3 c = uColour * (0.55 + 0.75 * grime) * mix(1.0, 0.8 + 0.4 * fine, uWorn);
        c = mix(c, vec3(0.42, 0.43, 0.43), uWorn * smoothstep(0.72, 0.8, texture2D(uNoise, q * vec2(3.0, 17.0)).b * 0.6 + grime * 0.45) * 0.28);
        c *= 1.0 - 0.6 * seam * uWorn; c += bolt * 0.05 * uWorn;
        vec3 l = vec3(0.05, 0.06, 0.07) + uOutside * max(0.25 + 0.75 * dot(n, normalize(vec3(0.0, 0.35, -1.0))), 0.0);
        l += lamp(vec3(0.0, -0.18, -0.55), vec3(0.22, 0.62, 0.5) * uPower, n, v, 3.0);
        l += lamp(vec3(0.0, 0.66, -0.35), vec3(0.75, 0.78, 0.7) * uPower * 0.85, n, v, 2.2);
        l += lamp(vec3(-0.7, 0.6, 0.1), vec3(1.5, 0.08, 0.04) * uAlarm, n, v, 1.4) + lamp(vec3(0.7, 0.6, 0.1), vec3(1.5, 0.08, 0.04) * uAlarm, n, v, 1.4);
        c *= l * uDim * 1.5;
        gl_FragColor = vec4(c / (1.0 + 0.25 * c), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

// Lamper og lysende deler. uGlow er hvor sterkt de lyser.
const glowing = (colour, glow = 0.2) => new THREE.ShaderMaterial({
  uniforms: { uColour: { value: new THREE.Color(colour) }, uGlow: { value: glow } },
  vertexShader: 'varying vec3 vN, vV; void main() { vec4 v = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -v.xyz; gl_Position = projectionMatrix * v; }',
  fragmentShader: `uniform vec3 uColour; uniform float uGlow; varying vec3 vN, vV;
    void main() {
      float face = abs(dot(normalize(vN), normalize(vV)));
      vec3 c = uColour * (0.12 + uGlow * (0.45 + 0.75 * face)) + vec3(1.0) * uGlow * 0.22 * pow(face, 6.0);
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }`,
});

export class Cockpit {
  constructor(game, group) {
    this.game = game;
    this.root = new THREE.Group();
    group.add(this.root);
    this.uniforms = { uCab: { value: new THREE.Matrix4() }, uPower: { value: 0.05 }, uAlarm: { value: 0 }, uDim: { value: 1 }, uOutside: { value: new THREE.Vector3(0.03, 0.06, 0.05) } };
    this.clock = 0;
    this.dip = 0;
    this.clicked = false;
    this.mouse = false;
    this.click = () => { this.clicked = this.mouse = true; };
    this.lift = () => { this.mouse = false; };
    addEventListener('mousedown', this.click);
    addEventListener('mouseup', this.lift);
    this.shell();
    this.panel();
    this.controls();
    this.pointer();
  }

  mesh(geometry, material, place = [0, 0, 0], turn = [0, 0, 0], parent = this.root) {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(...place);
    m.rotation.set(...turn);
    parent.add(m);
    return m;
  }

  // Alt som står stille, samles til én form for hver farge.
  shell() {
    const paint = (colour, more) => metal(colour, this.uniforms, more);
    const looks = this.looks = { frame: paint('#7f8a8d', { shine: 1 }), dark: paint('#2a3034', { shine: 0.4 }), white: paint('#c4c7c0', { shine: 0.7 }), red: paint('#a2301f', { shine: 0.6 }), seat: paint('#4b3426', { shine: 0.25, worn: 0.3 }), rubber: paint('#111315', { shine: 0.5, worn: 0 }) };
    for (const m of Object.values(looks)) m.side = THREE.DoubleSide;
    const lists = Object.fromEntries(Object.keys(looks).map((k) => [k, []]));
    const spot = new THREE.Object3D();
    const put = (kind, geometry, place, turn = [0, 0, 0]) => {
      spot.position.set(...place);
      spot.rotation.set(...turn);
      spot.updateMatrix();
      lists[kind].push(geometry.applyMatrix4(spot.matrix));
    };
    const box = (kind, w, h, d, place, turn) => put(kind, new THREE.BoxGeometry(w, h, d), place, turn);
    const pipe = (kind, r, points) => put(kind, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), 24, r, 7), [0, 0, 0]);
    const { width, height, at: [, wy, wz] } = WINDOW;
    // Frontruta sitter i en tykk ramme. Rundt den er det tett, så ingenting stikker fram.
    for (const s of [-1, 1]) {
      box('frame', 0.11, height + 0.2, 0.16, [s * (width / 2 + 0.05), wy, wz + 0.04]);
      box('rubber', 0.025, height, 0.05, [s * (width / 2 - 0.012), wy, wz + 0.03]);
      box('dark', 0.34, height + 0.5, 0.05, [s * (width / 2 + 0.24), wy, wz + 0.02], [0, s * -0.5, 0]);
    }
    for (const s of [-1, 1]) {
      box('frame', width + 0.2, 0.11, 0.16, [0, wy + s * (height / 2 + 0.05), wz + 0.04]);
      box('rubber', width, 0.025, 0.05, [0, wy + s * (height / 2 - 0.012), wz + 0.03]);
    }
    for (let i = 0; i < 9; i++) for (const s of [-1, 1]) put('dark', new THREE.CylinderGeometry(0.014, 0.014, 0.02, 6), [(i - 4) * 0.2, wy + s * (height / 2 + 0.05), wz + 0.125], [Math.PI / 2, 0, 0]);
    // Taket har et langt vindu, og sidene har ett hver.
    for (const s of [-1, 1]) {
      box('dark', 0.55, 0.05, 2.1, [s * 0.72, 0.76, -0.2], [0, 0, s * -0.32]);
      box('frame', 0.06, 0.07, 2.1, [s * 0.46, 0.835, -0.2]);
      box('frame', 0.07, 0.13, 2.1, [s * 0.97, 0.62, -0.2]);
      box('frame', 0.09, 0.1, 2.1, [s * 0.99, -0.12, -0.2]);
      for (const z of [-0.98, -0.02, 0.8]) box('frame', 0.09, 0.78, 0.1, [s * 0.98, 0.25, z]);
      box('dark', 0.07, 0.95, 2.1, [s * 1.0, -0.62, -0.2]);
      box('red', 0.012, 0.035, 2.0, [s * 0.94, -0.12, -0.2]);
      // Sidekonsollene med rør og ledninger under.
      box('white', 0.3, 0.05, 1.15, [s * 0.76, -0.46, -0.28]);
      box('dark', 0.26, 0.5, 1.1, [s * 0.78, -0.73, -0.28]);
      box('red', 0.02, 0.055, 1.15, [s * 0.605, -0.46, -0.28]);
      pipe('rubber', 0.018, [[s * 0.92, -0.2, 0.75], [s * 0.93, 0.1, 0.72], [s * 0.86, 0.5, 0.68], [s * 0.55, 0.76, 0.5], [s * 0.4, 0.78, -0.6]]);
      pipe('red', 0.012, [[s * 0.92, -0.3, 0.6], [s * 0.9, 0.2, 0.74], [s * 0.8, 0.6, 0.6], [s * 0.5, 0.79, 0.2], [s * 0.43, 0.8, -0.9]]);
      box('seat', 0.09, 0.34, 0.1, [s * 0.3, -0.3, 0.42]);
      // Vingene utenfor, med motorer ytterst.
      for (const u of [-1, 1]) {
        box('white', 3.2, 0.06, 0.9, [s * 2.7, u * 0.55 - 0.1, 0.9], [0, 0, s * u * 0.32]);
        box('red', 0.5, 0.07, 0.92, [s * 3.6, u * 0.86 - 0.1, 0.9], [0, 0, s * u * 0.32]);
        put('frame', new THREE.CylinderGeometry(0.05, 0.07, 2.2, 10), [s * 4.2, u * 1.05 - 0.1, 0.1], [Math.PI / 2, 0, 0]);
      }
    }
    for (const z of [-0.98, -0.3, 0.4]) box('frame', 1.0, 0.05, 0.07, [0, 0.845, z]);
    box('dark', 2.1, 0.06, 2.2, [0, -1.08, -0.15]);
    box('seat', 0.56, 0.78, 0.14, [0, -0.5, 0.46], [-0.15, 0, 0]);
    box('seat', 0.56, 0.1, 0.5, [0, -0.72, 0.2]);
    // Dashbordet med en skygge over instrumentene.
    box('dark', 1.86, 0.05, 0.3, [0, -0.235, -1.0], [0.08, 0, 0]);
    box('dark', 1.86, 0.42, 0.05, [0, -0.41, -0.93], [-0.38, 0, 0]);
    box('white', 1.2, 0.05, 0.3, [0, -0.58, -0.7], [0.32, 0, 0]);
    box('dark', 1.2, 0.5, 0.06, [0, -0.84, -0.78]);
    box('frame', 0.56, 0.31, 0.03, [0, -0.38, -0.905], [-0.38, 0, 0]);
    // Snuta foran ruta.
    put('white', new THREE.CylinderGeometry(0.16, 0.62, 3.4, 8).scale(1, 1, 0.5), [0, -0.72, -3.0], [-Math.PI / 2, 0, 0]);
    box('red', 0.14, 0.02, 2.5, [0, -0.45, -2.5], [-0.075, 0, 0]);
    // Rammen rundt luka bak.
    for (const s of [-1, 1]) box('frame', 0.12, 2.0, 0.16, [s * 0.96, -0.12, 0.9]);
    for (const y of [0.86, -1.08]) box('frame', 2.04, 0.12, 0.16, [0, y, 0.9]);
    for (const [kind, list] of Object.entries(lists)) this.root.add(new THREE.Mesh(look.join(list), looks[kind]));
    // Luka er to halvdeler som smeller sammen.
    this.doors = [-1, 1].map((s) => {
      const g = new THREE.Group();
      this.mesh(new THREE.BoxGeometry(0.93, 1.9, 0.09), looks.dark, [0, 0, 0], [0, 0, 0], g);
      this.mesh(new THREE.BoxGeometry(0.05, 1.9, 0.12), looks.red, [s * -0.44, 0, 0], [0, 0, 0], g);
      for (const y of [-0.55, 0, 0.55]) this.mesh(new THREE.BoxGeometry(0.7, 0.08, 0.14), looks.frame, [0, y, 0], [0, 0, 0], g);
      g.position.set(s * 0.46, -0.11, 0.9);
      g.userData.side = s;
      this.root.add(g);
      return g;
    });
    this.window = new THREE.Group();
    this.window.position.set(...WINDOW.at);
    this.root.add(this.window);
    this.jets = glowing('#6fb8ff', 0.1);
    for (const s of [-1, 1]) for (const u of [-1, 1]) this.mesh(new THREE.SphereGeometry(0.07, 10, 8), this.jets, [s * 4.2, u * 1.05 - 0.1, -1.0]);
    // Varsellampene som går rundt.
    this.beacon = glowing('#ff2a18', 0);
    for (const s of [-1, 1]) this.mesh(new THREE.SphereGeometry(0.045, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), this.beacon, [s * 0.72, 0.7, 0.1], [Math.PI, 0, s * 0.32]);
  }

  // Skjermene og de små lampene.
  panel() {
    this.screen = canvasTexture(768, 400);
    this.screenLook = new THREE.MeshBasicMaterial({ map: this.screen.map, color: 0x333333 });
    this.mesh(new THREE.PlaneGeometry(0.5, 0.26), this.screenLook, [0, -0.373, -0.886], [-0.38, 0, 0]);
    this.dials = shader({ uOn: this.uniforms.uPower, uAlarm: this.uniforms.uAlarm }, `uniform float uOn, uAlarm;
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p), a = atan(p.y, p.x);
        float tick = smoothstep(0.7, 0.72, r) * smoothstep(0.9, 0.88, r) * step(0.75, fract(a * 6.366 * 0.8));
        float want = -0.9 + 0.35 * sin(uTime * 1.7) + 0.2 * sin(uTime * 5.3) + uOn * 2.4;
        float needle = smoothstep(0.035, 0.012, abs(sin(a - 2.4 + want)) * r) * step(0.0, cos(a - 2.4 + want)) * step(r, 0.78);
        vec3 c = vec3(0.012, 0.02, 0.02) + mix(vec3(0.3, 1.0, 0.75), vec3(1.0, 0.25, 0.1), uAlarm * 0.8) * tick * (0.15 + uOn) + vec3(1.0, 0.45, 0.15) * needle * (0.2 + uOn);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`);
    for (const [x, y, r] of [[-0.4, -0.35, 0.075], [-0.58, -0.36, 0.06], [-0.74, -0.35, 0.075], [0.62, -0.35, 0.075], [0.8, -0.36, 0.06]]) {
      const z = -0.925 - (y + 0.41) * -0.4 + 0.03;
      this.mesh(new THREE.CircleGeometry(r, 28), this.dials, [x, y, z], [-0.38, 0, 0]);
      this.mesh(new THREE.TorusGeometry(r, 0.009, 6, 28), this.looks.frame, [x, y, z], [-0.38, 0, 0]);
    }
    this.pilots = ['#ffb02e', '#3affa0', '#ff3a28', '#39a8ff'].map((c) => glowing(c, 0));
    const nubs = this.pilots.map(() => []);
    const spot = new THREE.Object3D();
    for (let i = 0; i < 84; i++) {
      const s = i % 2 ? 1 : -1;
      const row = Math.floor(i / 2);
      spot.position.set(s * (0.66 + 0.045 * (row % 5)), -0.43, 0.22 - Math.floor(row / 5) * 0.055);
      if (Math.abs(spot.position.z + 0.42) < 0.17) continue; // der spakene står
      spot.updateMatrix();
      nubs[Math.floor(roll(i + 3) * 4)].push(new THREE.BoxGeometry(0.02, 0.016, 0.016).applyMatrix4(spot.matrix));
    }
    nubs.forEach((list, i) => this.root.add(new THREE.Mesh(look.join(list), this.pilots[i])));
  }

  controls() {
    const { looks } = this;
    const list = this.list = [];
    // Nøkkelen står i låsen til høyre for skjermen, stor nok til å gripe.
    {
      const g = new THREE.Group();
      g.position.set(0.4, -0.37, -0.8);
      g.rotation.x = -0.38;
      const light = glowing('#ffc83a', 0.5);
      this.mesh(new THREE.CylinderGeometry(0.062, 0.07, 0.05, 24).rotateX(Math.PI / 2), looks.frame, [0, 0, -0.04], [0, 0, 0], g);
      const turning = new THREE.Group();
      this.mesh(new THREE.BoxGeometry(0.022, 0.03, 0.1), looks.frame, [0, 0, 0.02], [0, 0, 0], turning);
      this.mesh(new THREE.TorusGeometry(0.042, 0.014, 8, 22), light, [0, 0, 0.1], [0, Math.PI / 2, 0], turning);
      this.mesh(new THREE.BoxGeometry(0.014, 0.05, 0.05), light, [0, 0, 0.1], [0, 0, 0], turning);
      g.add(turning);
      this.root.add(g);
      list.push({ kind: 'key', light, turning, spot: turning.children[1], value: 0, words: ['TURN', 'THE KEY'] });
    }
    // To tykke spaker, én på hver side.
    for (const s of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(s * 0.72, -0.44, -0.42);
      const light = glowing('#ff9b2e', 0.4);
      this.mesh(new THREE.CylinderGeometry(0.013, 0.018, 0.24, 10), looks.frame, [0, 0.12, 0], [0, 0, 0], pivot);
      const grip = this.mesh(new THREE.CapsuleGeometry(0.03, 0.085, 5, 14), light, [0, 0.27, 0], [0, 0, Math.PI / 2], pivot);
      this.mesh(new THREE.BoxGeometry(0.11, 0.03, 0.3), looks.dark, [s * 0.72, -0.43, -0.42]);
      pivot.rotation.x = BACK;
      this.root.add(pivot);
      list.push({ kind: 'lever', light, pivot, spot: grip, value: 0, words: ['PUSH THE LEVER', s < 0 ? 'ON YOUR LEFT' : 'ON YOUR RIGHT'] });
    }
    // Tre knapper på rad, og den store som sender deg ut.
    for (const [x, z, r, colour, words] of [[-0.42, -0.69, 0.05, '#3aa0ff', ['PRESS', 'BLUE']], [-0.24, -0.69, 0.05, '#ffd23a', ['PRESS', 'YELLOW']], [0.26, -0.69, 0.05, '#3dff86', ['PRESS', 'GREEN']], [0.0, -0.66, 0.085, '#ff3020', ['HIT THE BIG', 'RED BUTTON!']]]) {
      const place = new THREE.Vector3(x, -0.545 + (z + 0.7) * -0.33, z);
      const light = glowing(colour, 0.25);
      this.mesh(new THREE.CylinderGeometry(r * 1.28, r * 1.4, 0.03, 28), looks.frame, [place.x, place.y - 0.008, place.z], [0.32, 0, 0]);
      const cap = this.mesh(new THREE.CylinderGeometry(r, r * 1.05, 0.055, 28), light, place.toArray(), [0.32, 0, 0]);
      list.push({ kind: 'button', light, spot: cap, home: place, value: 0, down: 0, words });
    }
    for (const c of list) c.hold = {};
  }

  // Pilen som henger over det du skal ta i.
  pointer() {
    this.arrow = new THREE.Group();
    this.arrowLook = new THREE.MeshBasicMaterial({ color: 0xffe04a, transparent: true, depthTest: false });
    const cone = this.mesh(new THREE.ConeGeometry(0.028, 0.06, 4), this.arrowLook, [0, 0.03, 0], [Math.PI, 0, 0], this.arrow);
    cone.renderOrder = 950;
    this.root.add(this.arrow);
    this.arrow.visible = false;
  }

  // Skjermen: hva du skal gjøre nå, og hvor langt du er kommet. icon er et lite bilde ved siden av.
  draw(words, { icon = null, done = 0, of = 0, colour = '#7dffb8' } = {}) {
    const { pen, map } = this.screen;
    pen.fillStyle = '#03110d';
    pen.fillRect(0, 0, 768, 400);
    pen.strokeStyle = pen.fillStyle = colour;
    pen.lineWidth = 6;
    pen.strokeRect(12, 12, 744, 376);
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    const middle = icon ? 500 : 384;
    pen.font = '800 74px system-ui, sans-serif';
    words.forEach((w, i) => pen.fillText(w, middle, 165 + (i - (words.length - 1) / 2) * 88, icon ? 470 : 700));
    pen.lineWidth = 16;
    pen.lineCap = 'round';
    const arrow = (x, y, a) => { pen.save(); pen.translate(x, y); pen.rotate(a); pen.beginPath(); pen.moveTo(-26, -26); pen.lineTo(0, 0); pen.lineTo(-26, 26); pen.stroke(); pen.restore(); };
    if (icon === 'key') {
      pen.beginPath(); pen.arc(140, 165, 74, -2.6, 0.5); pen.stroke();
      arrow(203, 206, 2.0);
      pen.fillRect(126, 110, 28, 100);
    } else if (icon === 'lever') {
      pen.fillRect(70, 230, 140, 24);
      pen.beginPath(); pen.moveTo(140, 230); pen.lineTo(100, 130); pen.stroke();
      pen.beginPath(); pen.arc(98, 116, 26, 0, 7); pen.fill();
      pen.beginPath(); pen.moveTo(140, 90); pen.lineTo(215, 90); pen.stroke();
      arrow(222, 90, 0);
    } else if (icon) {
      pen.fillStyle = icon;
      pen.beginPath(); pen.arc(140, 165, 74, 0, 7); pen.fill();
      pen.fillStyle = colour;
    }
    for (let i = 0; i < of; i++) {
      pen.globalAlpha = i < done ? 1 : 0.22;
      pen.fillRect(48 + (i * 672) / of, 316, 672 / of - 14, 38);
    }
    pen.globalAlpha = 1;
    map.needsUpdate = true;
  }

  // Lar deg ta i bryteren wanted. Svarer { done, touched }: done når den er slått på, og touched er en annen knapp du kom borti.
  read(delta, wanted) {
    const { game, list } = this;
    const hands = Object.entries(game.hands());
    const clicked = this.clicked;
    this.clicked = false;
    const at = (c) => c.spot.getWorldPosition(new THREE.Vector3());
    let done = false;
    let touched = null;
    // På skjermen ser du på den og holder knappen på musa inne, eller trykker mellomrom.
    let aimed = null;
    if (!game.inVR && (this.mouse || clicked || game.keys.has('Space') || game.keys.has('KeyE'))) {
      const ray = new THREE.Ray(game.head.clone(), game.forward.clone());
      const gaps = list.map((c) => ray.distanceToPoint(at(c)));
      const best = gaps.indexOf(Math.min(...gaps));
      if (gaps[best] < 0.11) aimed = list[best];
      // Spaken flytter seg når du skyver den. Har du først tatt i den, holder du den til du slipper knappen.
      if (this.gripped === wanted && wanted?.kind === 'lever') aimed = wanted;
    }
    this.gripped = aimed;
    for (const c of list) {
      const spot = at(c);
      let turned = false;
      for (const [side, h] of hands) {
        const tip = h.position.clone().addScaledVector(h.direction, 0.09);
        const gap = Math.min(spot.distanceTo(h.position), spot.distanceTo(tip));
        const hold = c.hold[side];
        if (c.kind === 'button') {
          if (gap > PRESS * 1.35) c.hold[side] = false;
          else if (gap < PRESS && !hold) {
            c.hold[side] = true;
            // Er to knapper like nær, gjelder den som skal trykkes.
            if (c === wanted) done = true;
            else if (!wanted || at(wanted).distanceTo(h.position) > gap + 0.05) touched = c;
            if (c === wanted || touched === c) c.down = 1;
          }
          continue;
        }
        if (hold ? gap > LOOSE : gap > REACH) { c.hold[side] = null; continue; }
        const up = h.up ?? new THREE.Vector3(0, 1, 0);
        if (!hold) { c.hold[side] = { up: up.clone(), from: h.position.clone() }; if (c === wanted) game.sound.once('metall'); }
        if (c !== wanted) continue;
        turned = true;
        if (c.kind === 'key') {
          const twist = up.angleTo(c.hold[side].up);
          c.value = Math.max(c.value, twist / TWIST, 0) + delta / SLOW;
        } else {
          // Spaken følger hånden framover.
          const local = c.pivot.parent.worldToLocal(h.position.clone()).sub(c.pivot.position);
          const angle = Math.atan2(local.z, Math.max(0.05, local.y));
          c.value = Math.max(c.value, Math.min(c.value + delta * 5, (BACK - angle) / (BACK - AHEAD)));
        }
      }
      if (c === wanted && aimed === c) {
        if (c.kind === 'button') { done = true; c.down = 1; } else { c.value += delta / 0.55; turned = true; }
      } else if (aimed === c && clicked && c.kind === 'button') { touched = c; c.down = 1; }
      if (c === wanted && c.kind !== 'button') {
        if (!turned && c.value < 1) c.value = Math.max(0, c.value - delta * 0.6); // slipper du for tidlig, glir den tilbake
        if (c.value >= 0.94) { c.value = 1; done = true; }
      }
    }
    return { done, touched };
  }

  // Får det til å skje av seg selv, når det har gått for lang tid.
  finish(c) { c.value = 1; if (c.kind === 'button') c.down = 1; }

  // power og alarm går fra 0 til 1. wanted er det som skal tas i nå.
  update(delta, { power, alarm = 0, wanted = null, waited = 0, doors = 0 }) {
    this.clock += delta;
    this.root.updateWorldMatrix(true, true);
    const { uCab, uPower, uAlarm, uDim } = this.uniforms;
    uCab.value.copy(this.root.matrixWorld).invert();
    uPower.value += (power - uPower.value) * Math.min(1, delta * 3);
    // Alarmlyset går rolig opp og ned, litt over én gang i sekundet.
    uAlarm.value = alarm * (0.5 - 0.5 * Math.cos(this.clock * 6.6)) ** 1.5;
    this.dip = Math.max(0, this.dip - delta * 3.2);
    uDim.value = 1 - 0.75 * this.dip;
    this.beacon.uniforms.uGlow.value = 0.05 + 1.6 * uAlarm.value;
    this.screenLook.color.setScalar((0.25 + 0.75 * smooth(uPower.value, 0, 0.3)) * uDim.value);
    this.pilots.forEach((m, i) => { m.uniforms.uGlow.value = (0.05 + 1.1 * uPower.value) * (0.65 + 0.35 * Math.sin(this.clock * (1.1 + 0.4 * i) + i * 2)) * uDim.value; });
    for (const d of this.doors) d.position.x = d.userData.side * mix(0.46, 1.5, doors);
    for (const c of this.list) {
      const now = c === wanted;
      const pulse = now ? 0.75 + 0.6 * Math.sin(this.clock * 5) : 0;
      c.light.uniforms.uGlow.value = Math.max(0.1 + 0.3 * uPower.value + (c.value >= 1 ? 0.4 : 0), pulse) * (0.4 + 0.6 * uDim.value);
      if (c.kind === 'key') c.turning.rotation.z = -Math.min(1, c.value) * 1.5;
      else if (c.kind === 'lever') c.pivot.rotation.x = mix(BACK, AHEAD, clamp(c.value, 0, 1));
      else {
        c.down = Math.max(0, c.down - delta * 3);
        c.spot.position.y = c.home.y - 0.026 * Math.min(1, c.down * 1.5);
      }
    }
    this.arrow.visible = Boolean(wanted) && waited > 0.6;
    if (this.arrow.visible) {
      this.root.worldToLocal(wanted.spot.getWorldPosition(this.arrow.position));
      this.arrow.position.y += 0.09 + 0.02 * Math.sin(this.clock * 6);
      this.arrow.rotation.y = this.clock * 2;
    }
  }

  // Romvesenet slo mot ruta.
  hit(hard) { this.dip = Math.max(this.dip, 0.55 + 0.45 * hard); }

  dispose() {
    removeEventListener('mousedown', this.click);
    removeEventListener('mouseup', this.lift);
    this.screen.map.dispose();
  }
}
