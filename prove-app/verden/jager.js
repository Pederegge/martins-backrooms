// Romjageren: slik den står i hangaren på romskipet, og slik den ser ut rundt deg når du flyr hjem i den.
// Det er en stealth jet. Formen er laget i verktoy/fluktskip.py, i samme mål som cockpiten: øynene dine er i null, og nesa peker mot -z.
import * as THREE from 'three';
import * as look from './flater.js';
import { baked, loadBaked } from './metall.js';
import { loadCockpit } from './cockpit.js';
import { Trails, Vapour, plume } from './vingestriper.js';

const WING = [2.45, -0.7, 1.2]; // hengslet til vingene, det samme som HINGE i fluktskip.py
const FOLDED = 1.45;             // så langt opp er de brettet, i radianer
const SPREAD = 0.02;             // og så mye peker de opp når den flyr
const NOZZLE = [1.12, -0.1, 4.75]; // dysene er flate, så ilden er bred og lav
const FLAT = [1.75, 0.5, 1];
export const GROUND = 1.75;             // fra øynene ned til bakken den står på

export const loadFighter = (renderer) => loadBaked('stealthjet', renderer, true);

// Lyset i rommet der den står: det som er i lufta, lampene over den, og blanke flater som speiler dem.
const HALL = /* glsl */`
  uniform vec3 uAmbient;
  vec3 light(vec3 at, vec3 n, vec3 v, vec3 base, vec3 f0, float rough) {
    vec3 air = uAmbient + 0.05;
    vec3 c = base * air * (0.6 + 0.45 * n.y);
    c += spill(vec3(2.0, 3.6, 1.5), air * 1.7 * vec3(0.9, 1.0, 1.05), 0.03, n, v, base, f0, rough);
    c += spill(vec3(-2.5, 2.4, -2.0), air * 1.2, 0.03, n, v, base, f0, rough);
    vec3 r = reflect(-v, n);
    c += f0 * (1.0 - 0.8 * rough) * air * (0.25 + 1.6 * smoothstep(0.3, 0.9, r.y) * (0.6 + 0.4 * step(0.4, fract(r.x * 2.0))));
    return c;
  }`;

// Lyset ute: det som er rundt, og én sterk lampe eller sol. uWay peker mot den.
const OUTSIDE = /* glsl */`
  uniform vec3 uAir, uSunny, uWay;
  vec3 light(vec3 at, vec3 n, vec3 v, vec3 base, vec3 f0, float rough) {
    vec3 c = base * uAir * (0.75 + 0.35 * n.y);
    c += spill(normalize(uWay), uSunny, 0.0, n, v, base, f0, rough);
    vec3 r = reflect(-v, n);
    c += f0 * (1.0 - 0.8 * rough) * uAir * (0.4 + 2.0 * smoothstep(0.2, 0.9, r.y));
    float gloss = smoothstep(0.3, 0.12, rough);
    c += gloss * (f0 + 0.04) * (uSunny * (smoothstep(0.1, 0.16, r.y) * smoothstep(0.5, 0.2, r.y) * 0.55 + 0.5 * smoothstep(0.55, 0.6, r.y + 0.15 * r.x)) + uAir * 2.0);
    return c + uAir * 0.35 * pow(1.0 - max(dot(n, v), 0.0), 4.0) * (1.0 - rough);
  }`;

const signs = (text, tint, uniforms) => new THREE.ShaderMaterial({
  uniforms: { ...uniforms, uSigns: { value: text } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D uSigns; uniform vec3 ${tint}; varying vec2 vUv; void main() { vec4 c = texture2D(uSigns, vUv); gl_FragColor = vec4(c.rgb * (${tint} * 1.6 + 0.05), c.a * 0.9);\n#include <colorspace_fragment>\n}`,
});

// Setter sammen kroppen og vingene. Svarer med hengslene til vingene.
function assemble(group, parts, metal, lamp, names) {
  const add = (name, material, parent = group) => { const m = new THREE.Mesh(parts[name].geometry, material); parent.add(m); return m; };
  for (const name of names) add(name, metal);
  const lights = (name, parent) => { const m = add(name, lamp, parent); if (!m.geometry.attributes.normal) m.geometry.computeVertexNormals(); };
  lights('lampe');
  return [-1, 1].map((s) => {
    const hinge = new THREE.Group();
    hinge.position.set(s * WING[0], WING[1], WING[2]);
    hinge.userData.side = s;
    group.add(hinge);
    add(s < 0 ? 'vinge-v' : 'vinge-h', metal, hinge);
    lights(s < 0 ? 'vingelys-v' : 'vingelys-h', hinge);
    return hinge;
  });
}

const fold = (wings, much) => { for (const w of wings) w.rotation.z = w.userData.side * THREE.MathUtils.lerp(SPREAD, FOLDED, much); };

// Slik den står i hangaren, på tre bein og med vingene brettet opp. Lampene blir grønne når den har strøm.
export function fighterModel(lamp, renderer) {
  const model = new THREE.Group();
  const body = new THREE.Group();
  body.position.y = GROUND;
  body.rotation.y = Math.PI;
  model.add(body);
  loadFighter(renderer).then(({ parts, maps, text }) => {
    const metal = baked(maps, {}, HALL);
    fold(assemble(body, parts, metal, lamp, ['skrog', 'understell']), 1);
    model.canopy = new THREE.Mesh(parts.glass.geometry, metal);
    model.canopy.visible = !model.cabin.visible; // kalesjen er åpen mens dere setter dere inn
    body.add(model.canopy);
    body.add(new THREE.Mesh(parts.skilt.geometry, signs(text, 'uAmbient', look.shared)));
  }).catch((error) => console.error(error));
  // Setet, pultene og veggene inni. De vises bare i filmen der dere setter dere, se tilskipet.js.
  model.cabin = new THREE.Group();
  model.cabin.visible = false;
  model.open = () => { model.cabin.visible = true; if (model.canopy) model.canopy.visible = false; };
  body.add(model.cabin);
  loadCockpit(renderer).then(({ parts, maps }) => { model.cabin.add(new THREE.Mesh(parts.skall.geometry, baked(maps, {}, HALL))); }).catch((error) => console.error(error));
  return model;
}

// Jageren rundt deg mens du flyr. Den henger på cockpiten.
export class Fighter {
  // seen er sant når den ses utenfra. Da er kalesjen med.
  constructor(game, parent, { seen = false } = {}) {
    this.uniforms = { uCab: { value: new THREE.Matrix4() }, uAir: { value: new THREE.Vector3(0.1, 0.15, 0.13) }, uSunny: { value: new THREE.Vector3(0.5, 0.6, 0.55) }, uWay: { value: new THREE.Vector3(0.2, 1, 0.3) } };
    this.root = new THREE.Group();
    parent.add(this.root);
    this.trails = new Trails(this.root);
    this.vapour = new Vapour(this.root);
    this.much = 1; // 1 når vingene er brettet opp
    this.wings = [];
    this.lamps = look.prop('#6fc4ff', { glow: 0.3 });
    this.lamps.uniforms.uFog = { value: 0 };
    loadFighter(game.renderer).then(({ parts, maps, text }) => {
      if (this.gone) return;
      // Formene er de samme som på kartet, så de kopieres før filmen kaster sine.
      const own = Object.fromEntries(Object.entries(parts).map(([name, o]) => [name, { geometry: o.geometry.clone() }]));
      this.wings = assemble(this.root, own, baked(maps, this.uniforms, OUTSIDE, { frame: true }), this.lamps, seen ? ['skrog', 'glass'] : ['skrog']);
      this.root.add(new THREE.Mesh(own.skilt.geometry, signs(text, 'uAir', this.uniforms)));
      this.flames();
      for (const w of this.wings) {
        const p = w.children[0].geometry.attributes.position;
        let far = 0;
        for (let i = 1; i < p.count; i++) if (Math.abs(p.getX(i)) > Math.abs(p.getX(far)) + 1e-4) far = i;
        w.userData.tip = new THREE.Vector3().fromBufferAttribute(p, far);
      }
      fold(this.wings, this.much);
      game.cold = true;
    }).catch((error) => console.error(error));
  }

  // Ilden bak motorene.
  flames() {
    this.fire = { uTime: look.shared.uTime, uMuch: { value: 0 } };
    for (const s of [-1, 1]) {
      const m = plume(this.fire);
      m.position.set(s * NOZZLE[0], NOZZLE[1], NOZZLE[2]);
      m.scale.set(...FLAT);
      this.root.add(m);
    }
  }

  // Vingespissene sett fra setet.
  tips() { return this.wings.map((w) => w.userData.tip.clone().applyEuler(w.rotation).add(w.position)); }

  // wings går fra 0 (brettet opp) til 1 (slått ut), thrust er hvor hardt motorene går, og way er retningen til sola sett fra cockpiten.
  update(cab, { wings, thrust, air, sun, way }) {
    this.uniforms.uCab.value.copy(cab);
    this.uniforms.uAir.value.set(...air);
    this.uniforms.uSunny.value.set(...sun);
    this.uniforms.uWay.value.copy(way);
    this.much = 1 - wings;
    fold(this.wings, this.much);
    this.lamps.uniforms.uGlow.value = 0.25 + thrust;
    if (this.fire) this.fire.uMuch.value = thrust;
  }

  dispose() { this.gone = true; }
}
