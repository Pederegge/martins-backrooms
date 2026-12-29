// Når noe sprenger ute i rommet: glohete biter, ild som velter seg, og den store smellen når romskipet deres ryker.
// Den store går i tre deler: det brenner og skjelver, så går alt på én gang, og til slutt en ring av ild som suser forbi dere.
import * as THREE from 'three';
import { GLOWING } from './kosmos.js';
import { shared } from './flater.js';

const SHAKES = 1.7;          // så lenge brenner det før det smeller
const RING = [2.6, 210];     // sekunder ringen vokser, og hvor stor den blir, i meter
const LASTS = 6.5;           // og så lenge er det noe igjen å se
const PIECES = 90;           // biter av skroget, i tillegg til de åtte store
const SPARKS = 700;
const POPS = 7;              // små smeller mens det brenner

const smooth = THREE.MathUtils.smoothstep;
const [v, w, size] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
const [place, tumble, turn] = [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Quaternion()];

// Biter av stein og metall, med skarpe kanter, lys fra sola og glør i sprekkene. hot er hvor varm hver av dem er, fra 0 til 1.
export function shards(count, uSun) {
  const g = new THREE.DodecahedronGeometry(1, 0);
  const at = g.attributes.position;
  for (let i = 0; i < at.count; i++) { // samme hjørne flyttes likt, så biten henger sammen
    v.fromBufferAttribute(at, i);
    const k = 0.62 + 0.55 * Math.abs(Math.sin(v.x * 7.1 + v.y * 11.3 + v.z * 5.7));
    at.setXYZ(i, v.x * k * 1.35, v.y * k * 0.6, v.z * k);
  }
  const hot = new THREE.InstancedBufferAttribute(new Float32Array(count), 1);
  hot.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('hot', hot);
  const m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({
    uniforms: { ...shared, uSun },
    vertexShader: /* glsl */`
      attribute float hot; varying vec3 vOwn, vP, vTint; varying float vHot;
      void main() { vOwn = position; vHot = hot; vTint = instanceColor; vec4 p = modelMatrix * instanceMatrix * vec4(position, 1.0); vP = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform vec3 uSun; varying vec3 vOwn, vP, vTint; varying float vHot;
      void main() {
        vec3 n = normalize(cross(dFdx(vP), dFdy(vP)));
        float grain = texture2D(uNoise, vOwn.xy * 0.45 + vOwn.z * 0.3).r;
        vec3 c = vTint * (0.5 + 0.9 * grain) * (vec3(0.1, 0.12, 0.17) + vec3(1.9, 1.7, 1.45) * max(dot(n, normalize(uSun)), 0.0));
        float ember = smoothstep(0.75 - 0.75 * vHot, 1.0 - 0.6 * vHot, grain + 0.3 * vHot) * vHot;
        c += (vec3(1.0, 0.2, 0.03) * 1.6 + vec3(1.0, 0.75, 0.35) * vHot * vHot * 1.5) * ember;
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  }), count);
  for (let i = 0; i < count; i++) m.setColorAt(i, new THREE.Color(1, 1, 1));
  m.frustumCulled = false;
  return m;
}

// Ild som velter utover og løser seg opp. at er fra midten ut til kanten, age fra 0 til 1, og seed gjør hver av dem ulik.
export const FIRE = /* glsl */`
  vec3 blaze(vec2 at, float age, float seed) {
    float r = length(at), a = atan(at.y, at.x);
    float big = texture2D(uNoise, at * (0.42 - 0.2 * age) + seed).r, fine = texture2D(uNoise, at * 1.15 - normalize(at + 0.001) * age * 0.35 + seed * 1.7).r;
    float lumps = big * 0.65 + fine * 0.35;
    float body = smoothstep(0.98, 0.35, r + (lumps - 0.5) * 0.9);
    float left = smoothstep(age * 1.05 - 0.12, age * 1.05 + 0.2, lumps + 0.32 * (1.0 - r));
    float heat = clamp(body * left * (1.02 - 0.75 * age) + 0.5 * exp(-r * r * 12.0) * pow(1.0 - age, 3.0), 0.0, 1.4);
    vec3 c = vec3(0.8, 0.1, 0.015) * smoothstep(0.0, 0.5, heat) + vec3(0.35, 0.34, 0.04) * smoothstep(0.3, 0.85, heat) + vec3(0.2, 0.4, 0.3) * smoothstep(0.85, 1.35, heat);
    float rays = pow(max(texture2D(uNoise, vec2(a * 0.95 + seed, 0.3)).r - 0.35, 0.0) * 1.7, 3.0) * exp(-r * 2.2) * smoothstep(1.0, 0.6, r);
    return c * smoothstep(1.0, 0.8, r) + vec3(1.0, 0.7, 0.4) * rays * pow(1.0 - age, 3.0) * 2.0;
  }`;

// Står alltid vendt mot deg. Størrelsen er skalaen på formen.
export const facing = (uniforms, fragmentShader) => new THREE.ShaderMaterial({
  uniforms: { ...shared, ...uniforms }, ...GLOWING,
  vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy; vec4 p = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); p.xy += position.xy * length(modelMatrix[0].xyz); gl_Position = projectionMatrix * p; }',
  fragmentShader: `uniform sampler2D uNoise; uniform float uTime; varying vec2 vAt;\n${fragmentShader}`,
});

export class Doom {
  // hull er de åtte delene av skipet, scale hvor stor smellen er, og drawn hvor mye større enn formene sine skipet er tegnet.
  constructor(game, flight, { hull, scale, sun, drawn = scale }) {
    Object.assign(this, { game, flight, hull, scale, apart: scale / drawn, age: -1, at: new THREE.Vector3(), pace: new THREE.Vector3(), popped: 0 });
    this.root = new THREE.Group();
    this.root.visible = false;
    flight.field.add(this.root);
    const add = (geometry, material, order) => { const m = new THREE.Mesh(geometry, material); Object.assign(m, { frustumCulled: false, renderOrder: order }); this.root.add(m); return m; };
    const quad = new THREE.PlaneGeometry(2, 2);
    this.fire = add(quad, facing({ uAge: { value: 0 }, uSeed: { value: 0.31 } }, `uniform float uAge, uSeed; ${FIRE}
      void main() { gl_FragColor = vec4(blaze(vAt, uAge, uSeed) * 0.85, 1.0);
      #include <colorspace_fragment>
      }`), -4);
    // Lyset som bryter ut av skipet før det går, og det hvite glimtet når det går.
    this.glare = add(quad, facing({ uMuch: { value: 0 }, uWhite: { value: 0 } }, `uniform float uMuch, uWhite;
      void main() {
        float r = length(vAt), a = atan(vAt.y, vAt.x);
        float spikes = pow(texture2D(uNoise, vec2(a * 0.64 + uTime * 0.05, 0.7)).r * 1.35, 5.0) + pow(texture2D(uNoise, vec2(a * 1.27 - uTime * 0.08, 0.2)).g * 1.2, 6.0);
        vec3 c = vec3(1.0, 0.55, 0.2) * spikes * exp(-r * 2.8) * uMuch * 1.3 + vec3(1.0, 0.8, 0.55) * exp(-r * r * 60.0) * uMuch;
        c += vec3(1.0, 0.92, 0.8) * (exp(-r * r * 11.0) * 0.4 + exp(-abs(vAt.y) * 26.0) * (1.0 - r) * 1.2) * uWhite;
        gl_FragColor = vec4(c * smoothstep(1.0, 0.75, r), 1.0);
        #include <colorspace_fragment>
      }`), -3);
    // Ringen ligger flatt ut fra skipet, litt på skrå, og passerer dere.
    this.ring = add(new THREE.RingGeometry(0.62, 1, 96, 12), new THREE.ShaderMaterial({ uniforms: { ...shared, uAge: { value: 0 } }, ...GLOWING, side: THREE.DoubleSide,
      vertexShader: 'varying vec3 vP; varying float vFar; void main() { vP = position; vec4 p = modelViewMatrix * vec4(position, 1.0); vFar = length(p.xyz); gl_Position = projectionMatrix * p; }',
      // Nær cockpiten er den borte, så den aldri går gjennom hodet på noen.
      fragmentShader: `uniform sampler2D uNoise; uniform float uTime, uAge; varying vec3 vP; varying float vFar;
      void main() {
        float r = length(vP.xy), a = atan(vP.y, vP.x);
        float rag = texture2D(uNoise, vec2(a * 1.59, uTime * 0.05)).r, fine = texture2D(uNoise, vec2(a * 6.37, r * 2.0 - uTime * 0.3)).r;
        float edge = smoothstep(1.0, 0.985, r) * exp(-(1.0 - r) * 26.0), tail = smoothstep(0.62, 0.98, r) * (0.25 + fine) * rag;
        gl_FragColor = vec4((vec3(1.0, 0.9, 0.75) * edge * 1.6 + vec3(1.0, 0.42, 0.12) * tail * 0.85 * smoothstep(0.02, 0.2, uAge) + vec3(0.25, 0.5, 1.0) * edge * 0.6) * pow(1.0 - uAge, 1.3) * smoothstep(9.0, 34.0, vFar), 1.0);
        #include <colorspace_fragment>
      }` }), -5);
    this.ring.rotation.set(-Math.PI / 2 + 0.3, 0.16, 0, 'YXZ');
    // Gnistene regnes ut i skjermkortet: hver har sin fart, og de bremser aldri helt.
    const g = new THREE.BufferGeometry();
    const [way, kind] = [new Float32Array(SPARKS * 3), new Float32Array(SPARKS * 2)];
    for (let i = 0; i < SPARKS; i++) {
      v.randomDirection().multiplyScalar(10 + 85 * Math.random() ** 2).toArray(way, i * 3);
      kind.set([0.5 + 0.5 * Math.random(), Math.random()], i * 2);
    }
    g.setAttribute('position', new THREE.BufferAttribute(way, 3));
    g.setAttribute('kind', new THREE.BufferAttribute(kind, 2));
    this.sparks = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: { uAge: { value: 0 } }, ...GLOWING,
      vertexShader: `uniform float uAge; attribute vec2 kind; varying float vLeft;
        void main() {
          vLeft = max(0.0, 1.0 - uAge / (${(LASTS - SHAKES).toFixed(1)} * kind.x)) * (0.65 + 0.35 * sin(uAge * 30.0 * kind.y + kind.y * 40.0));
          vec4 p = modelViewMatrix * vec4(position * (1.0 - exp(-uAge * 0.55)) * 1.8, 1.0);
          gl_Position = projectionMatrix * p;
          gl_PointSize = clamp((0.25 + 0.5 * kind.y) * projectionMatrix[1][1] * 620.0 / max(1.0, -p.z), 1.5, 22.0);
        }`,
      fragmentShader: `varying float vLeft; void main() { float r = length(gl_PointCoord * 2.0 - 1.0); gl_FragColor = vec4((vec3(1.0, 0.35, 0.06) * max(0.0, 1.0 - r) + vec3(1.0, 0.85, 0.6) * exp(-r * r * 12.0)) * vLeft * 1.4, 1.0);\n#include <colorspace_fragment>\n}`,
    }));
    Object.assign(this.sparks, { frustumCulled: false, renderOrder: -4 });
    this.root.add(this.sparks);
    this.bits = shards(PIECES, sun);
    this.bits.renderOrder = -8;
    this.root.add(this.bits);
    game.sound.prepare?.('eksplosjon', 'torden', 'kast');
  }

  get on() { return this.age >= 0; }

  // Skipet er skutt i stykker. ship er { at, pace, model }.
  begin(ship) {
    Object.assign(this, { ship, age: 0, popped: 0, blown: false, passed: false });
    this.root.visible = true;
    for (const m of this.root.children) m.visible = false;
    this.sound('torden', 1.6, 1.3);
  }

  sound(name, level, rate, near = 12) {
    const { game, flight } = this;
    game.sound.from(name, flight.field.localToWorld((this.ship?.at ?? this.at).clone()).setLength(near).toArray(), { level, rate, reach: 14 });
  }

  // Alt går på én gang.
  blow() {
    const { game, ship, flight, hull, scale } = this;
    this.blown = true;
    this.at.copy(ship.at);
    this.pace.copy(flight.way).multiplyScalar(0.72 * flight.speed); // det som er igjen, driver sakte mot dere
    for (const m of this.root.children) m.visible = true;
    this.glare.scale.setScalar(110 + 19 * scale);
    // De åtte delene av skroget slites fra hverandre, og snurrer hver sin vei.
    this.parts = Array.from({ length: hull.count }, (_, i) => {
      const a = ((i + 0.5) * Math.PI) / 4;
      return { a: (i * Math.PI) / 4, way: new THREE.Vector3(Math.cos(a), 0.7 * (Math.random() - 0.5), -Math.sin(a)).multiplyScalar((5 + 7 * Math.random()) * this.apart), axis: new THREE.Vector3().randomDirection(), spin: 0.6 + 1.8 * Math.random() };
    });
    // Noen av bitene kommer rett mot dere, og suser tett forbi.
    this.pieces = Array.from({ length: PIECES }, (_, i) => {
      const way = v.randomDirection().multiplyScalar(9 + 34 * Math.random()).clone();
      if (i % 6 === 0) way.copy(flight.at).sub(this.at).normalize().multiplyScalar(26 + 16 * Math.random()).add(w.randomDirection().multiplyScalar(5.5));
      this.bits.setColorAt(i, new THREE.Color(0.24, 0.25, 0.29).multiplyScalar(0.6 + 0.8 * Math.random()));
      return { at: way.clone().multiplyScalar(0.06 * scale * Math.random()), way, axis: new THREE.Vector3().randomDirection(), spin: 2 + 6 * Math.random(), size: (0.25 + 1.1 * Math.random() ** 2) * scale * 0.55, cools: 1.5 + 3.5 * Math.random() };
    });
    this.bits.instanceColor.needsUpdate = true;
    this.sound('eksplosjon', 3.6, 0.42, 5);
    this.sound('eksplosjon', 2.4, 0.8);
    this.sound('torden', 2.4, 0.7);
    game.flat?.('uhyre', 0.7, 0.75); // den som satt inni
    game.shudder?.(1, 900);
  }

  // Svarer med «smell» i det øyeblikket det går, «ring» når ringen når dere, og «ferdig» når alt er borte.
  update(delta) {
    if (!this.on) return null;
    const { ship, game, hull, flight, glare, fire, ring, sparks, bits } = this;
    this.age += delta;
    if (!this.blown) {
      // Det brenner, ryker og skjelver, og lyset inni finner veien ut.
      const k = this.age / SHAKES;
      this.root.position.copy(ship.at);
      glare.visible = true;
      glare.scale.setScalar((12 + 19 * k * k) * this.scale);
      glare.material.uniforms.uMuch.value = k * (0.75 + 0.25 * Math.sin(this.age * 43));
      glare.material.uniforms.uWhite.value = 0;
      if (this.age > (SHAKES * (this.popped + 0.5)) / POPS) {
        this.popped++;
        this.onPop?.(v.randomDirection().multiply(w.set(9, 2, 9)).multiplyScalar(0.7 * this.scale).add(ship.at).clone(), 4 + 4 * Math.random());
        this.sound('eksplosjon', 1.1, 1 + 0.4 * Math.random());
        game.shudder?.(0.5, 90);
      }
      if (this.age < SHAKES) return null;
      this.blow();
      return 'smell';
    }
    const t = this.age - SHAKES;
    this.at.addScaledVector(this.pace, delta);
    this.root.position.copy(this.at);
    glare.material.uniforms.uMuch.value = Math.max(0, 1 - t * 0.8);
    glare.material.uniforms.uWhite.value = 0.8 * Math.exp(-t * 5) * smooth(t, 0, 0.05);
    fire.material.uniforms.uAge.value = Math.min(1, t / 3.4);
    fire.scale.setScalar(this.scale * (7 + 15 * (1 - Math.exp(-t * 1.5))));
    fire.visible = t < 3.4;
    glare.visible = t < 1.8;
    const grown = Math.min(1, t / RING[0]);
    ring.scale.setScalar(4 + RING[1] * grown ** 0.8);
    ring.material.uniforms.uAge.value = grown;
    ring.visible = grown < 1;
    sparks.material.uniforms.uAge.value = t;
    this.parts.forEach((p, i) => {
      const s = 1 - smooth(t, LASTS - SHAKES - 1.2, LASTS - SHAKES);
      place.makeRotationY(p.a).premultiply(tumble.makeRotationAxis(p.axis, p.spin * t));
      hull.setMatrixAt(i, place.scale(size.setScalar(Math.max(0.001, s))).setPosition(p.way.x * t, p.way.y * t, p.way.z * t));
    });
    hull.instanceMatrix.needsUpdate = true;
    const { hot } = bits.geometry.attributes;
    this.pieces.forEach((p, i) => {
      p.at.addScaledVector(p.way, delta);
      hot.setX(i, Math.max(0, 1 - t / p.cools));
      bits.setMatrixAt(i, place.compose(p.at, turn.setFromAxisAngle(p.axis, p.spin * t), size.setScalar(p.size * (1 - smooth(t, LASTS - SHAKES - 1, LASTS - SHAKES)))));
    });
    hot.needsUpdate = bits.instanceMatrix.needsUpdate = true;
    if (!this.passed && ring.scale.x > this.at.distanceTo(flight.at)) {
      this.passed = true;
      this.sound('kast', 2.6, 0.4, 2);
      this.sound('eksplosjon', 1.6, 0.6, 3);
      game.shudder?.(1, 700);
      return 'ring';
    }
    if (this.age < LASTS) return null;
    this.age = -1;
    this.root.visible = false;
    return 'ferdig';
  }

  dispose() {
    this.root.removeFromParent();
    for (const m of this.root.children) { m.geometry.dispose(); m.material.dispose(); m.dispose?.(); }
  }
}
