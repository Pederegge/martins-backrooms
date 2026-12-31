// Cockpiten i romjageren. Den løfter seg opp rundt deg, kalesjen smeller igjen, og så må alt slås på i riktig rekkefølge:
// nøkkelen vris, spakene skyves fram, knappene trykkes, og til slutt den store.
import * as THREE from 'three';
import * as look from './flater.js';
import { canvasTexture, solid } from './kosmos.js';
import { baked, LIT, loadBaked } from './metall.js';
import { LAMP, WARN } from './teknikk.js';

const REACH = 0.2;       // så nær må hånden være for å få tak. Her har man det travelt
const LOOSE = 0.34;      // og så langt unna før den slipper
const PRESS = 0.13;      // så nær for å trykke
const TWIST = 1.0;       // så mye må nøkkelen vris, i radianer
const SLOW = 1.3;        // holder du bare i den så lenge, går den rundt av seg selv
const [BACK, AHEAD] = [0.65, -0.75]; // spaken heller mot deg, og så fram
const STICK = [0.17, -0.7, -0.4]; // der stikka er festet, og så langt opp er det til håndtaket
const GRIP = 0.3;
const THROW = 0.13;      // så langt må hånden flyttes for full styring
export const WINDOW = { width: 1.6, height: 0.8, at: [0, 0.2, -1.2] };

const HINGE = [0, 0.3, 0.95]; // der kalesjen svinger, det samme som i skip.py

// Buen i kalesjen, den samme som i skip.py. a går fra 0 på høyre side til pi på venstre.
const arch = (a, out = 0) => [Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.8 * (0.96 + out), -0.13 + Math.abs(Math.sin(a)) ** 0.8 * (0.95 + out)];

export const loadCockpit = (renderer) => loadBaked('cockpit', renderer, true);

const FLAT_VERTEX = /* glsl */`
  uniform mat4 uCab; varying vec2 vUv; varying vec3 vP, vV;
  void main() {
    vUv = uv;
    vP = (uCab * modelMatrix * vec4(position, 1.0)).xyz;
    vV = (uCab * vec4(cameraPosition, 1.0)).xyz - vP;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;
const { clamp, lerp: mix, smoothstep: smooth } = THREE.MathUtils;

// Lyset i cockpiten: skjermene, en lampe i taket, varsellampene og det som er utenfor ruta.
const LIGHTS = /* glsl */`
  uniform vec3 uOutside; uniform float uPower, uAlarm, uDim;
  vec3 light(vec3 at, vec3 n, vec3 v, vec3 base, vec3 f0, float rough) {
    vec3 c = base * (vec3(0.05, 0.055, 0.06) * (0.75 + 0.25 * n.y));
    // Ruta er en stor, myk lampe.
    vec3 to = vec3(clamp(at.x, -0.7, 0.7), clamp(at.y, -0.1, 0.5), -1.25) - at;
    c += spill(to, uOutside * 2.4, 0.5, n, v, base, f0, max(rough, 0.45));
    c += spill(vec3(0.0, -0.3, -0.62) - at, vec3(0.2, 0.36, 0.3) * uPower * (0.5 + 0.5 * step(at.z, -0.5)), 4.0, n, v, base, f0, max(rough, 0.4));
    c += spill(vec3(0.0, 0.74, -0.42) - at, vec3(1.9, 1.75, 1.45) * (0.1 + 0.9 * uPower), 1.5, n, v, base, f0, rough);
    c += spill(vec3(0.0, 0.7, 0.45) - at, vec3(0.62, 0.72, 0.8) * (0.25 + 0.75 * uPower), 1.6, n, v, base, f0, rough);
    c += spill(vec3(-0.72, 0.6, 0.1) - at, vec3(3.0, 0.16, 0.07) * uAlarm, 1.3, n, v, base, f0, rough);
    c += spill(vec3(0.72, 0.6, 0.1) - at, vec3(3.0, 0.16, 0.07) * uAlarm, 1.3, n, v, base, f0, rough);
    // Blankt metall speiler et mørkt rom med ruta foran og lys oppe.
    vec3 r = reflect(-v, n);
    float front = smoothstep(0.45, 0.95, -r.z) * smoothstep(-0.5, 0.1, r.y), above = smoothstep(0.6, 0.95, r.y);
    c += f0 * (1.0 - 0.75 * rough) * (0.05 + uOutside * 2.2 * front + vec3(0.8, 0.76, 0.66) * above * (0.1 + 0.6 * uPower) + vec3(0.7, 0.03, 0.01) * uAlarm * smoothstep(0.2, 0.8, abs(r.x)));
    return c * uDim * 1.35;
  }`;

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
    this.joystick();
    this.pointer();
    this.furnish().catch((error) => console.error(error));
  }

  mesh(geometry, material, place = [0, 0, 0], turn = [0, 0, 0], parent = this.root) {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(...place);
    m.rotation.set(...turn);
    parent.add(m);
    return m;
  }

  // Formene og bildene er laget i Blender. De er som regel lastet lenge før du setter deg i jageren.
  async furnish() {
    const { parts, maps, text } = await loadCockpit(this.game.renderer);
    if (this.gone) return;
    const metal = (more) => baked(maps, { ...this.uniforms, ...more }, LIGHTS, { frame: true });
    this.body = metal();
    const add = (name, material, parent = this.root) => { const m = new THREE.Mesh(parts[name].geometry, material); parent.add(m); return m; };
    add('skall', this.body);
    add('kalesje', this.body, this.lid);
    for (const c of this.list) {
      c.look = metal({ ...c.light.uniforms, uTint: { value: 0 } });
      add(c.part, c.look, c.body);
    }
    add('skilt', new THREE.ShaderMaterial({
      uniforms: { ...this.uniforms, uSigns: { value: text } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      vertexShader: FLAT_VERTEX,
      fragmentShader: /* glsl */`
        uniform sampler2D uSigns; varying vec2 vUv; varying vec3 vP, vV;
        ${LIT}
        ${LIGHTS}
        void main() {
          vec4 sign = texture2D(uSigns, vUv);
          if (sign.a < 0.02) discard;
          vec3 n = normalize(cross(dFdx(vP), dFdy(vP)));
          vec3 c = light(vP, n, normalize(vV), sign.rgb * 0.8, vec3(0.03), 0.6) + sign.rgb * uPower * uDim * 0.3; // skriften er lyst opp bakfra
          gl_FragColor = vec4(c / (1.0 + 0.22 * c), sign.a);
          #include <colorspace_fragment>
        }`,
    }));
    // Varsellysene. u er fargen og v er når hvert av dem blinker. De fleste står stille.
    add('lamper', new THREE.ShaderMaterial({
      uniforms: { ...look.shared, ...this.uniforms }, vertexShader: FLAT_VERTEX,
      fragmentShader: /* glsl */`
        uniform float uTime; varying vec2 vUv; varying vec3 vP, vV;
        ${LIT}
        ${LIGHTS}
        void main() {
          vec3 n = normalize(cross(dFdx(vP), dFdy(vP)));
          float k = floor(vUv.x * 8.0), p = fract(vUv.y * 0.999), wild = uAlarm * step(0.4, p);
          vec3 tint = k < 0.5 ? vec3(0.5, 0.11, 0.06) : k < 1.5 ? vec3(0.5, 0.33, 0.16) : k < 2.5 ? vec3(0.46, 0.47, 0.44) : vec3(0.42, 0.36, 0.25);
          float on = step(0.45, fract(p * 7.3)), slow = smoothstep(0.35, 0.65, 0.5 + 0.5 * sin(uTime * (1.2 + 2.0 * p) + p * 40.0));
          if (fract(p * 13.7) < 0.22) on = slow;
          if (k < 1.5) on = max(on * 0.4, wild);
          vec3 c = light(vP, n, normalize(vV), tint * 0.16 + 0.015, vec3(0.05), 0.25) + tint * on * uPower * uDim * 0.85;
          gl_FragColor = vec4(c / (1.0 + 0.22 * c), 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    const dials = Object.entries(parts).filter(([name]) => name.startsWith('viser'));
    const needle = new THREE.Shape([[-0.035, -0.2], [0.035, -0.2], [0.012, 0.78], [-0.012, 0.78]].map(([x, y]) => new THREE.Vector2(x, y)));
    const needles = new THREE.InstancedMesh(look.join([new THREE.ShapeGeometry(needle), new THREE.CircleGeometry(0.1, 14).translate(0, 0, 0.02)]), new THREE.ShaderMaterial({
      uniforms: { ...look.shared, ...this.uniforms },
      vertexShader: /* glsl */`
        uniform float uTime, uPower, uAlarm;
        void main() {
          float i = float(gl_InstanceID);
          float a = 2.356 - uPower * (1.6 + 1.1 * fract(i * 0.37)) - uAlarm * 0.35 * fract(i * 0.71) - 0.03 * sin(uTime * (3.0 + i)) - 0.05 * sin(uTime * 0.7 + i * 2.0) * uPower;
          float c = cos(a), s = sin(a);
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(mat2(c, s, -s, c) * position.xy, position.z, 1.0);
        }`,
      fragmentShader: 'uniform float uPower, uDim; void main() { gl_FragColor = vec4(vec3(0.75, 0.3, 0.1) * (0.12 + 0.7 * uPower) * uDim, 1.0);\n#include <colorspace_fragment>\n}',
    }), dials.length);
    dials.forEach(([, o], i) => needles.setMatrixAt(i, o.matrix));
    needles.frustumCulled = false;
    this.root.add(needles);
  }

  shell() {
    // Kalesjen med glass. Den står åpen til du sitter der.
    this.lid = new THREE.Group();
    this.lid.position.set(...HINGE);
    this.root.add(this.lid);
    this.window = new THREE.Group();
    this.window.position.set(...WINDOW.at);
    this.root.add(this.window);
    const steps = 24;
    const spots = [];
    const index = [];
    for (const z of [0.76, -1.12]) for (let i = 0; i <= steps; i++) { const [x, y] = arch((i / steps) * Math.PI, -0.005); spots.push(x - HINGE[0], y - HINGE[1], z - HINGE[2]); }
    for (let i = 0; i < steps; i++) index.push(i, i + 1, i + steps + 1, i + 1, i + steps + 2, i + steps + 1);
    const dome = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(spots, 3)).setIndex(index);
    dome.computeVertexNormals();
    this.glass = new THREE.ShaderMaterial({
      uniforms: { ...this.uniforms }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: 'varying vec3 vN, vV, vO; void main() { vec4 v = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -v.xyz; vO = position; gl_Position = projectionMatrix * v; }',
      fragmentShader: /* glsl */`uniform vec3 uOutside; uniform float uAlarm, uPower; varying vec3 vN, vV, vO;
        void main() {
          float edge = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 3.0);
          float streak = smoothstep(0.02, 0.0, abs(fract(vO.z * 0.55 + vO.y * 0.5) - 0.5) - 0.07) * 0.6 + smoothstep(0.01, 0.0, abs(fract(vO.z * 0.55 + vO.y * 0.5 + 0.17) - 0.5) - 0.015);
          vec3 c = (uOutside * 0.5 + 0.02) * (0.7 * edge + 0.06 * streak) + vec3(0.12, 0.01, 0.0) * uAlarm * edge;
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    this.lid.add(new THREE.Mesh(dome, this.glass));
    // Varsellampene sitter på det midterste spantet, med en lysstripe mellom.
    this.beacon = glowing('#ff2a18', 0);
    this.strip = glowing('#e8f2ff', 0.1);
    const onLid = (geometry, material, [x, y, z], turn) => this.mesh(geometry, material, [x - HINGE[0], y - HINGE[1], z - HINGE[2]], turn, this.lid);
    for (const s of [-1, 1]) onLid(new THREE.CylinderGeometry(0.024, 0.03, 0.05, 14), this.beacon, [s * 0.69, 0.56, -0.12], [0, 0, s * -0.8]);
    onLid(new THREE.BoxGeometry(0.42, 0.012, 0.022), this.strip, [0, 0.795, -0.12]);
    this.sight();
  }

  // Siktet på glasset foran deg. Det kommer fram når strømmen er på.
  sight() {
    this.hud = new THREE.ShaderMaterial({
      uniforms: { uTime: look.shared.uTime, uOn: { value: 0 }, uSpeed: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec2 vAt; void main() { vAt = (uv * 2.0 - 1.0) * vec2(1.7, 1.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */`uniform float uTime, uOn, uSpeed; varying vec2 vAt;
        float line(float d, float w) { float e = fwidth(d); return smoothstep(w + e, w, abs(d)); }
        void main() {
          vec2 p = vAt;
          float r = length(p), a = atan(p.y, p.x), v = 0.0;
          v += line(r - 0.3, 0.006) * step(0.35, abs(fract(a / 1.5708) - 0.5) + 0.12);
          v += line(r - 0.36, 0.012) * step(0.6, fract(a * 5.73 + uTime * 0.25)) * 0.5;
          v += line(p.y, 0.005) * step(0.08, abs(p.x)) * step(abs(p.x), 0.2) + line(p.x, 0.005) * step(0.08, abs(p.y)) * step(abs(p.y), 0.16);
          // Stiger på hver side, som ruller med farten.
          float side = abs(p.x) - 1.05, tick = fract(p.y * 9.0 + sign(p.x) * uTime * (0.15 + uSpeed));
          v += (line(side, 0.005) + line(tick - 0.5, 0.05) * step(0.0, side) * step(side, 0.09)) * step(abs(p.y), 0.55);
          v += line(p.y + 0.72, 0.005) * step(abs(p.x), 0.5) + line(fract(p.x * 8.0) - 0.5, 0.04) * step(abs(p.y + 0.69), 0.03) * step(abs(p.x), 0.5);
          gl_FragColor = vec4(vec3(0.25, 0.95, 0.75) * v * uOn * 0.55, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    this.mesh(new THREE.PlaneGeometry(1.36, 0.8), this.hud, [0, 0.24, -1.13]).renderOrder = 6;
  }

  // Skjermen er et gammelt bilderør med linjer, og glass som speiler litt.
  panel() {
    this.screen = canvasTexture(768, 400);
    this.screenLook = new THREE.ShaderMaterial({
      uniforms: { ...look.shared, uMap: { value: this.screen.map }, uOn: { value: 0.2 } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */`uniform sampler2D uMap; uniform float uTime, uOn; varying vec2 vUv;
        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          vec2 at = 0.5 + 0.5 * p * (1.0 + 0.03 * dot(p, p));
          vec3 c = texture2D(uMap, at).rgb, soft = texture2D(uMap, at, 3.5).rgb;
          float lines = 0.8 + 0.2 * sin(at.y * 420.0), roll = 1.0 + 0.05 * smoothstep(0.1, 0.0, abs(fract(at.y + uTime * 0.12) - 0.5));
          float edge = smoothstep(1.06, 0.9, max(abs(p.x), abs(p.y))) * (1.0 - 0.35 * dot(p, p) * 0.5);
          vec3 glass = vec3(0.022, 0.026, 0.026) * smoothstep(-0.5, 1.0, p.y + 0.4 * p.x);
          gl_FragColor = vec4((c * lines * roll + soft * 0.45) * edge * uOn + glass, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    this.mesh(new THREE.PlaneGeometry(0.515, 0.265), this.screenLook, [0, -0.373, -0.886], [-0.38, 0, 0]);
  }

  controls() {
    const list = this.list = [];
    // Hver del har sin egen glød. Formene kommer fra Blender og henges på body.
    const light = (colour) => ({ uniforms: { uColour: { value: new THREE.Color(colour) }, uGlow: { value: 0.2 } } });
    const group = (parent, place, tilt = 0) => { const g = new THREE.Group(); g.position.set(...place); g.rotation.x = tilt; parent.add(g); return g; };
    // Nøkkelen står i låsen til høyre for skjermen, stor nok til å gripe.
    const turning = group(group(this.root, [0.4, -0.37, -0.8], -0.38), [0, 0, 0]);
    list.push({ kind: 'key', part: 'nokkel', light: light(LAMP), body: turning, turning, spot: group(turning, [0, 0, 0.09]), value: 0, words: ['TURN', 'THE KEY'] });
    // To spaker, én på hver side.
    for (const s of [-1, 1]) {
      const pivot = group(this.root, [s * 0.775, -0.44, -0.42], BACK);
      list.push({ kind: 'lever', part: s < 0 ? 'spak-v' : 'spak-h', light: light(LAMP), body: pivot, pivot, spot: group(pivot, [0, 0.27, 0]), value: 0, words: ['PUSH THE LEVER', s < 0 ? 'ON YOUR LEFT' : 'ON YOUR RIGHT'] });
    }
    // Tre knapper med hver sin form og bokstav, og den store i midten som sender deg ut.
    for (const [x, z, name, words] of [[-0.42, -0.69, 'a', ['PRESS', 'A']], [-0.24, -0.69, 'b', ['PRESS', 'B']], [0.26, -0.69, 'c', ['PRESS', 'C']], [0.0, -0.66, 'start', ['HIT', 'LAUNCH']]]) {
      const home = new THREE.Vector3(x, -0.545 + (z + 0.7) * -0.33, z);
      const cap = group(this.root, home.toArray(), 0.32);
      list.push({ kind: 'button', name, part: `knapp-${name}`, light: light(name === 'start' ? WARN : LAMP), body: cap, spot: cap, home, value: 0, down: 0, words });
    }
    for (const c of list) c.hold = {};
  }

  // Stikka du styrer med. Den ligger nede i gulvet til du er ute av tunnelen, så den ikke er i veien for knappene.
  joystick() {
    const [steel, rubber] = [solid('#6d6f70', { shine: 0.9 }), solid('#17181a', { shine: 0.35 })];
    const stick = this.stick = { root: new THREE.Group(), pivot: new THREE.Group(), grip: new THREE.Group(), lamp: glowing(LAMP, 0.1), up: 0, x: 0, y: 0, hold: null };
    stick.root.position.set(...STICK);
    stick.root.visible = false;
    this.root.add(stick.root);
    stick.root.add(stick.pivot);
    stick.pivot.add(stick.grip);
    stick.grip.position.y = GRIP;
    const add = (parent, geometry, material, place = [0, 0, 0], turn = [0, 0, 0]) => this.mesh(geometry, material, place, turn, parent);
    const round = (points, n = 20) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), n);
    add(stick.root, round([[0.085, -0.06], [0.085, 0], [0.07, 0.012], [0, 0.012]]), steel);
    add(stick.pivot, round([[0.062, 0.005], [0.052, 0.02], [0.056, 0.03], [0.043, 0.046], [0.047, 0.056], [0.034, 0.072], [0.036, 0.082], [0.022, 0.1]]), rubber); // belgen
    add(stick.pivot, new THREE.CylinderGeometry(0.013, 0.015, 0.2, 14), steel, [0, 0.17, 0]);
    // Håndtaket er bredest nederst og smalner av der fingrene går rundt.
    add(stick.grip, round([[0, -0.062], [0.034, -0.062], [0.036, -0.052], [0.026, -0.04], [0.024, -0.02], [0.0265, 0], [0.0235, 0.02], [0.027, 0.042], [0.03, 0.062], [0.027, 0.078], [0.016, 0.086], [0, 0.087]], 22), rubber);
    for (const y of [-0.012, 0.008, 0.028]) add(stick.grip, new THREE.TorusGeometry(0.0255, 0.0022, 6, 22), rubber, [0, y, 0], [Math.PI / 2, 0, 0]);
    add(stick.grip, new THREE.BoxGeometry(0.012, 0.034, 0.016), steel, [0, 0.034, -0.03], [0.25, 0, 0]);
    add(stick.grip, new THREE.CylinderGeometry(0.009, 0.0105, 0.008, 16), stick.lamp, [0, 0.0885, 0]);
    // Jorda i siktet: fire hjørner som følger den på glasset.
    this.mark = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.26), new THREE.ShaderMaterial({
      uniforms: { uTime: look.shared.uTime, uOn: { value: 0 }, uLock: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec2 vAt; void main() { vAt = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */`uniform float uTime, uOn, uLock; varying vec2 vAt;
        float line(float d, float w) { float e = fwidth(d); return smoothstep(w + e, w, abs(d)); }
        void main() {
          float size = mix(0.8, 0.42, uLock) + 0.04 * sin(uTime * 4.0) * (1.0 - uLock);
          vec2 p = abs(vAt);
          float v = (line(p.x - size, 0.022) * step(p.y, size + 0.022) + line(p.y - size, 0.022) * step(p.x, size + 0.022)) * step(size * 0.55, min(p.x, p.y));
          // Ringen fylles mens du holder jorda i siktet.
          float turn = atan(vAt.x, vAt.y) / 6.2831853 + 0.5;
          v += line(length(vAt) - size * 0.82, 0.018) * step(turn, uLock) * 0.9;
          gl_FragColor = vec4(mix(vec3(0.25, 0.95, 0.75), vec3(1.0, 0.9, 0.7), step(1.0, uLock)) * v * uOn * 0.8, 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    this.mark.position.z = -1.12;
    this.mark.renderOrder = 7;
    this.mark.visible = false;
    this.root.add(this.mark);
  }

  // Hvor stikka står, fra -1 til 1. x er mot høyre, og y er opp: stikka mot deg løfter nesen.
  steer(delta) {
    const { game, stick } = this;
    let want = null;
    const rest = this.root.worldToLocal(stick.grip.getWorldPosition(new THREE.Vector3()));
    const hands = game.hands();
    const near = (h) => this.root.worldToLocal(h.position.clone());
    if (stick.hold) {
      const h = hands[stick.hold.side];
      const at = h && near(h);
      if (!at || at.distanceTo(rest) > LOOSE) stick.hold = null;
      else want = { x: (at.x - stick.hold.from.x) / THROW, y: (at.z - stick.hold.from.z) / THROW };
    } else if (game.inVR && stick.up > 0.9) {
      for (const [side, h] of Object.entries(hands)) {
        const at = near(h);
        if (at.distanceTo(rest) > 0.15) continue;
        stick.hold = { side, from: at };
        game.sound.once('metall');
        game.shudder?.(0.4, 60);
        break;
      }
    }
    // Tommelstikkene virker også, når ingen holder i stikka. De går samme vei som den: dras de mot deg, går nesa opp. På skjermen er det tastene.
    if (game.inVR) {
      if (!stick.hold) for (const s of game.renderer.xr.getSession?.()?.inputSources ?? []) {
        const [x, y] = [s.gamepad?.axes[2] ?? 0, s.gamepad?.axes[3] ?? 0];
        if (Math.hypot(x, y) > 0.18) want = { x, y };
      }
    } else {
      const down = (...codes) => Number(codes.some((c) => game.keys.has(c)));
      const [x, y] = [down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft'), down('KeyW', 'ArrowUp') - down('KeyS', 'ArrowDown')];
      if (x || y) want = { x, y };
    }
    const held = Boolean(want);
    const dead = (v) => { const a = Math.abs(v); return a < 0.12 ? 0 : Math.sign(v) * Math.min(1, (a - 0.12) / 0.88); };
    const ease = Math.min(1, delta * (stick.hold ? 18 : 7));
    stick.x += ((want ? dead(want.x) : 0) - stick.x) * ease;
    stick.y += ((want ? dead(want.y) : 0) - stick.y) * ease;
    return { x: stick.x, y: stick.y, held };
  }

  // Viser hvor jorda er på glasset, sett fra der hodet ditt er. way er retningen i cockpiten, og much er hvor nær den er å låse seg.
  aim(way, much) {
    this.mark.visible = Boolean(way);
    if (!way) return;
    const eye = this.root.worldToLocal(this.game.head.clone());
    const reach = (this.mark.position.z - eye.z) / Math.min(way.z, -0.2);
    this.mark.position.x = clamp(eye.x + way.x * reach, -0.62, 0.62);
    this.mark.position.y = clamp(eye.y + way.y * reach, -0.12, 0.56);
    this.mark.material.uniforms.uLock.value = much;
    this.mark.material.uniforms.uOn.value = this.hud.uniforms.uOn.value;
  }

  // Et svakt arbeidslys over det du skal ta i, så du finner det i mørket.
  pointer() {
    this.hint = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.3), new THREE.ShaderMaterial({
      uniforms: { uMuch: { value: 0 }, uTint: { value: new THREE.Color(LAMP) } }, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec2 vAt; void main() { vAt = uv * 2.0 - 1.0; gl_Position = projectionMatrix * (modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0) + vec4(position.xy, 0.0, 0.0)); }',
      fragmentShader: 'uniform float uMuch; uniform vec3 uTint; varying vec2 vAt; void main() { gl_FragColor = vec4(uTint * uMuch * pow(max(0.0, 1.0 - length(vAt)), 2.0), 1.0);\n#include <colorspace_fragment>\n}',
    }));
    this.hint.renderOrder = 950;
    this.hint.frustumCulled = false;
    this.hint.visible = false;
    this.root.add(this.hint);
  }

  // Skjermen: hva du skal gjøre nå, og hvor langt du er kommet. icon er et lite bilde ved siden av.
  draw(words, { icon = null, done = 0, of = 0, colour = '#7dffb8', label = null } = {}) {
    const { pen, map } = this.screen;
    pen.fillStyle = '#020806';
    pen.fillRect(0, 0, 768, 400);
    pen.strokeStyle = pen.fillStyle = colour;
    pen.textBaseline = 'middle';
    // Øverst og nederst går det små linjer som på en gammel datamaskin.
    pen.globalAlpha = 0.6;
    pen.font = '600 24px ui-monospace, "Droid Sans Mono", Menlo, monospace';
    pen.textAlign = 'left';
    pen.fillText('FIGHTER 03', 30, 34);
    pen.textAlign = 'right';
    pen.fillText(label ?? (of ? `START SEQ ${Math.min(done + 1, of)}/${of}` : 'SYS CHECK'), 738, 34);
    pen.fillRect(24, 56, 720, 3);
    pen.globalAlpha = 1;
    pen.textAlign = 'center';
    const middle = icon ? 500 : 384;
    pen.font = '700 72px ui-monospace, "Droid Sans Mono", Menlo, monospace';
    words.forEach((w, i) => pen.fillText(w, middle, 180 + (i - (words.length - 1) / 2) * 88, icon ? 470 : 700));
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
      // Knappen sett ovenfra, med den samme formen som på pulten.
      const sides = { a: 4, c: 6 }[icon] ?? 48;
      const turn = icon === 'a' ? Math.PI / 4 : 0;
      const outline = (r) => { pen.beginPath(); for (let i = 0; i <= sides; i++) pen.lineTo(140 + r * Math.cos(turn + (i / sides) * 6.2832), 165 + r * Math.sin(turn + (i / sides) * 6.2832)); };
      pen.lineWidth = 8;
      outline(icon === 'a' ? 98 : 78);
      pen.stroke();
      if (icon === 'start') { outline(50); pen.fill(); } else { pen.font = '700 96px ui-monospace, "Droid Sans Mono", Menlo, monospace'; pen.fillText(icon.toUpperCase(), 140, 171); }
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
    this.over = null;
    if (!game.inVR) {
      const ray = new THREE.Ray(game.head.clone(), game.forward.clone());
      const gaps = list.map((c) => ray.distanceToPoint(at(c)) - (c === wanted ? 0.12 : 0)); // den som skal tas i nå, er lettest å treffe
      const best = gaps.indexOf(Math.min(...gaps));
      if (gaps[best] < 0.11) this.over = list[best];
    }
    if (!game.inVR && (this.mouse || clicked || game.keys.has('Space') || game.keys.has('KeyE'))) {
      aimed = this.over;
      // Spaken flytter seg når du skyver den. Har du først tatt i den, holder du den til du slipper knappen.
      if (this.gripped === wanted && wanted?.kind === 'lever') aimed = wanted;
    }
    // Heter knappen det samme som en på håndkontrollen, virker den også.
    if (game.pad?.active && wanted?.kind === 'button' && game.keys.has({ a: 'Space', b: 'KeyC', c: 'KeyR', start: 'Space' }[wanted.name])) aimed = wanted;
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
  update(delta, { power, alarm = 0, wanted = null, waited = 0, open = 0, sight = 0, speed = 0, stick = 0 }) {
    this.clock += delta;
    const s = this.stick;
    s.up += clamp(stick - s.up, -delta, delta);
    s.root.visible = s.up > 0;
    s.root.position.y = STICK[1] - 0.42 * (1 - smooth(s.up, 0, 1));
    s.pivot.rotation.set(s.y * 0.36, 0, -s.x * 0.36);
    s.lamp.uniforms.uGlow.value = s.hold ? 0.5 : 0.35 + 0.25 * Math.sin(this.clock * 5);
    this.root.updateWorldMatrix(true, true);
    const { uCab, uPower, uAlarm, uDim } = this.uniforms;
    uCab.value.copy(this.root.matrixWorld).invert();
    uPower.value += (power - uPower.value) * Math.min(1, delta * 3);
    // Alarmlyset går rolig opp og ned, litt over én gang i sekundet.
    uAlarm.value = alarm * (0.5 - 0.5 * Math.cos(this.clock * 6.6)) ** 1.5;
    this.dip = Math.max(0, this.dip - delta * 3.2);
    uDim.value = 1 - 0.75 * this.dip;
    this.beacon.uniforms.uGlow.value = 0.05 + 1.6 * uAlarm.value;
    this.screenLook.uniforms.uOn.value = (0.25 + 0.95 * smooth(uPower.value, 0, 0.3)) * uDim.value;
    this.strip.uniforms.uGlow.value = (0.1 + 0.9 * uPower.value) * uDim.value;
    this.lid.rotation.x = 1.15 * open;
    const { uOn, uSpeed } = this.hud.uniforms;
    uOn.value += (sight - uOn.value) * Math.min(1, delta * 2);
    uSpeed.value = speed;
    for (const c of this.list) {
      const now = c === wanted;
      const pulse = now ? 0.75 + 0.6 * Math.sin(this.clock * 5) : 0;
      c.light.uniforms.uGlow.value = Math.max(0.03 + 0.12 * uPower.value + (c.value >= 1 ? 0.4 : 0), pulse) * (0.4 + 0.6 * uDim.value);
      if (c.kind === 'key') c.turning.rotation.z = -Math.min(1, c.value) * 1.5;
      else if (c.kind === 'lever') c.pivot.rotation.x = mix(BACK, AHEAD, clamp(c.value, 0, 1));
      else {
        c.down = Math.max(0, c.down - delta * 3);
        c.spot.position.y = c.home.y - 0.026 * Math.min(1, c.down * 1.5);
      }
    }
    this.hint.visible = Boolean(wanted) && waited > 0.6;
    if (this.hint.visible) {
      this.root.worldToLocal(wanted.spot.getWorldPosition(this.hint.position));
      this.hint.material.uniforms.uMuch.value = Math.min(1, waited - 0.6) * (0.28 + 0.16 * Math.sin(this.clock * 5));
    }
  }

  // Romvesenet slo mot ruta.
  hit(hard) { this.dip = Math.max(this.dip, 0.55 + 0.45 * hard); }

  dispose() {
    this.gone = true;
    removeEventListener('mousedown', this.click);
    removeEventListener('mouseup', this.lift);
    this.screen.map.dispose();
  }
}
