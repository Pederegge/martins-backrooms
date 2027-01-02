// Det som skjer der hendene treffer: støv fra teppet, strå fra gresset, sand som spruter, flis fra murene og gnister fra metall.
// I sanden blir avtrykket av hånden liggende. Alt støv tegnes i én omgang, og alle avtrykkene i én.
import * as THREE from 'three';
import { shared } from './flater.js';
import { underlagAt } from './underlag.js';

const MANY = 190;    // korn i lufta på en gang
const PRINTS = 48;   // avtrykk som ligger igjen før det eldste blir borte
// grains er korn som spruter, og puffs er myke skyer. fall er hvor tungt det er, size er i meter.
const KINDS = {
  teppe: { puffs: 5, grains: 3, tint: [0.62, 0.52, 0.3], fall: 0.5, size: 0.007 },
  gress: { puffs: 1, grains: 9, tint: [0.3, 0.5, 0.14], fall: 3.4, size: 0.013 },
  sand: { puffs: 5, grains: 16, tint: [0.72, 0.56, 0.36], fall: 7, size: 0.008 },
  grus: { puffs: 5, grains: 8, tint: [0.5, 0.48, 0.45], fall: 7, size: 0.011 },
  betong: { puffs: 4, grains: 4, tint: [0.55, 0.55, 0.54], fall: 6, size: 0.007 },
  tre: { puffs: 2, grains: 7, tint: [0.42, 0.28, 0.16], fall: 5, size: 0.011 },
  metall: { puffs: 0, grains: 6, tint: [2.6, 1.3, 0.4], fall: 7, size: 0.005, bright: true, hard: 0.65 },
};
// Det som fyker av et monster når bladet treffer. fast er farten i meter i sekundet, drag hvor mye lufta bremser kornene, og last hvor lenge de varer.
const SPLASH = {
  stein: { puffs: 6, grains: 20, tint: [0.56, 0.54, 0.52], fall: 9, size: 0.02, form: 1, fast: 3.4, last: 0.8 },
  metall: { puffs: 0, grains: 30, tint: [3.0, 1.7, 0.6], fall: 6, size: 0.009, fast: 5.5, last: 0.42, bright: true },
  skall: { puffs: 2, grains: 18, tint: [0.72, 0.64, 0.5], fall: 8, size: 0.015, form: 1, fast: 3.6, last: 0.8 },
  pels: { puffs: 1, grains: 30, tint: [0.62, 0.48, 0.34], fall: 1.3, size: 0.022, form: 2, fast: 3.2, last: 1.4, drag: 3.2 },
  slim: { puffs: 0, grains: 18, tint: [0.42, 0.5, 0.44], fall: 9, size: 0.013, fast: 3, last: 0.7 },
  dod: { puffs: 5, grains: 16, tint: [0.5, 0.4, 0.28], fall: 6, size: 0.009, form: 1, fast: 3, last: 0.7 },
};

export class Traces {
  constructor(scene) {
    this.grains = Array.from({ length: MANY }, () => ({ at: new THREE.Vector3(), speed: new THREE.Vector3(), left: 0, life: 1, size: 0, grow: 0, fall: 0, floor: 0 }));
    this.next = 0;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MANY * 3), 3));
    g.setAttribute('tint', new THREE.BufferAttribute(new Float32Array(MANY * 4), 4));
    g.setAttribute('size', new THREE.BufferAttribute(new Float32Array(MANY), 1));
    g.setAttribute('form', new THREE.BufferAttribute(new Float32Array(MANY * 2), 2)); // 0 rund, 1 flis og 2 hår, og hvordan den er dreid
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      vertexShader: /* glsl */`
        attribute vec4 tint; attribute float size; attribute vec2 form; varying vec4 vTint; varying vec2 vForm;
        void main() {
          vForm = form;
          vec4 at = modelViewMatrix * vec4(position, 1.0);
          vTint = tint * vec4(1.0, 1.0, 1.0, smoothstep(0.12, 0.5, -at.z)); // borte helt inntil øynene
          gl_Position = tint.a > 0.0 ? projectionMatrix * at : vec4(0.0, 0.0, 9.0, 1.0);
          // Skyene er flate kort. De legges litt nærmere øyet, ellers skjærer bakken en rett strek gjennom dem.
          vec4 near = projectionMatrix * vec4(at.xyz * (1.0 - min(0.3, max(0.0, size - 0.03) * 2.2 / length(at.xyz))), 1.0);
          if (tint.a > 0.0) gl_Position.z = near.z / near.w * gl_Position.w;
          gl_PointSize = min(150.0, size * 1500.0 / max(0.2, -at.z));
        }`,
      fragmentShader: /* glsl */`
        varying vec4 vTint; varying vec2 vForm;
        void main() {
          vec2 p = gl_PointCoord * 2.0 - 1.0;
          float r = length(p), much = 1.0 - smoothstep(0.1, 1.0, r), light = 1.0;
          if (vForm.x > 0.5) {
            p = mat2(cos(vForm.y), sin(vForm.y), -sin(vForm.y), cos(vForm.y)) * p;
            if (vForm.x < 1.5) { // en kantet flis med én lys og én mørk side
              much = step(max(max(abs(p.x * 0.8 + p.y * 0.5) * 1.5, abs(p.y - p.x * 0.3) * 1.25), (p.x + p.y) * 1.3), 0.8);
              light = mix(0.5, 1.25, step(0.1, p.y * 0.8 - p.x * 0.6));
            } else { // et hårstrå
              much = smoothstep(0.17, 0.06, abs(p.y + 0.5 * p.x * p.x - 0.2)) * smoothstep(0.95, 0.6, abs(p.x));
            }
          }
          gl_FragColor = vec4(vTint.rgb * light, vTint.a * much);
          #include <colorspace_fragment>
        }`,
    }));
    Object.assign(this.points, { frustumCulled: false, visible: false, renderOrder: 5 });

    // Avtrykket: håndflaten og fem fingre, litt lysere i kanten der sanden er skjøvet opp.
    const flat = new THREE.PlaneGeometry(0.3, 0.3).rotateX(-Math.PI / 2);
    this.prints = new THREE.InstancedMesh(flat, new THREE.ShaderMaterial({
      uniforms: { uFog: shared.uFog }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      vertexShader: 'attribute float side; uniform float uFog; varying vec2 vAt; varying float vSeen; void main() { vAt = (uv - 0.5) * 2.0 * vec2(side, 1.0); vec4 w = instanceMatrix * vec4(position, 1.0); vSeen = exp(-pow(distance(w.xyz, cameraPosition) * uFog, 1.35)); gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: /* glsl */`
        varying vec2 vAt; varying float vSeen;
        float limb(vec2 a, vec2 b, float r) { vec2 p = vAt - a, d = b - a; return length(p - d * clamp(dot(p, d) / dot(d, d), 0.0, 1.0)) - r; }
        void main() {
          float d = length((vAt - vec2(0.0, -0.32)) / vec2(1.0, 1.1)) - 0.27;
          d = min(d, limb(vec2(-0.19, -0.1), vec2(-0.3, 0.45), 0.075));
          d = min(d, limb(vec2(-0.06, -0.05), vec2(-0.09, 0.62), 0.08));
          d = min(d, limb(vec2(0.08, -0.05), vec2(0.12, 0.58), 0.08));
          d = min(d, limb(vec2(0.2, -0.12), vec2(0.31, 0.4), 0.07));
          d = min(d, limb(vec2(0.2, -0.42), vec2(0.52, -0.12), 0.08));
          float dent = smoothstep(0.03, -0.06, d), rim = smoothstep(0.0, 0.04, d) * smoothstep(0.13, 0.04, d);
          gl_FragColor = vec4(vec3(rim * 0.55), max(dent * 0.62, rim * 0.16) * vSeen);
        }`,
    }), PRINTS);
    flat.setAttribute('side', new THREE.InstancedBufferAttribute(new Float32Array(PRINTS).fill(1), 1));
    this.prints.frustumCulled = false;
    this.prints.count = 0;
    this.stamp = 0;
    scene.add(this.points, this.prints);
  }

  // Ny bane: ingenting ligger igjen.
  clear() {
    for (const g of this.grains) g.left = 0;
    this.prints.count = this.stamp = 0;
  }

  // side er hånden, at er stedet den traff, way er dit fingrene peker, og force går fra 0 til 1.
  touch(world, bane, side, at, way, force, { against = null, from = null, mark = true } = {}) {
    const name = underlagAt(bane, at.x, at.z, against);
    const kind = KINDS[name];
    if (!kind || force < (kind.hard ?? 0.25)) return;
    // Støvet har lyset der det er.
    const { uAmbient, uGain, uLevels } = shared;
    const l = kind.bright ? null : world.light?.at(at.x, at.y + 0.15, at.z, 0, 0, 0);
    const air = uAmbient.value.toArray();
    const fire = [1, 0.42, 0.1];
    const steady = (c) => l[c] * uLevels.value.x + l[3 + c] * uLevels.value.y + l[6 + c] * uLevels.value.z + l[9] * fire[c] * uLevels.value.w;
    const lit = air.map((a, c) => (kind.bright ? 1 : l ? 0.02 + a + steady(c) * uGain.value : 0.3));
    const out = from ? new THREE.Vector3(from.x - at.x, 0.2, from.z - at.z).normalize() : new THREE.Vector3(0, 1, 0);
    const wall = Boolean(against);
    const floor = wall ? bane.groundAt?.(at.x, at.z) ?? 0 : at.y - 0.05;
    const cast = (soft) => {
      const g = this.grains[this.next++ % MANY];
      const [a, r] = [Math.random() * Math.PI * 2, Math.random()];
      const fast = soft ? 0.25 + 0.5 * force * r : 0.5 + 1.7 * force * r;
      g.at.copy(at).add({ x: Math.cos(a) * 0.05, y: 0.02, z: Math.sin(a) * 0.05 });
      if (wall) g.speed.set(out.x * fast + Math.cos(a) * 0.35, 0.3 * r, out.z * fast + Math.sin(a) * 0.35);
      else g.speed.set(Math.cos(a) * fast, (soft ? 0.12 : 0.9 + r) * (0.5 + force), Math.sin(a) * fast);
      Object.assign(g, { life: soft ? 0.9 + 0.5 * r : 0.7, size: soft ? 0.05 + 0.04 * r : kind.size * (0.6 + 0.8 * r), grow: soft ? 0.16 + 0.12 * force : 0, fall: soft ? 0.05 : kind.fall, soft, floor, much: soft ? 0.12 + 0.14 * force : 0.95 });
      g.left = g.life;
      g.drag = g.form = g.turn = g.spin = 0;
      g.tint = kind.tint.map((c, i) => c * lit[i] * (0.75 + 0.5 * r));
    };
    for (let i = 0; i < kind.puffs * (0.4 + force); i++) cast(true);
    for (let i = 0; i < kind.grains * force; i++) cast(false);
    if (name === 'sand' && !wall && mark) this.press(bane, side, at, way);
  }

  // Lyset på støvet der det er.
  litAt(world, x, y, z) {
    const { uAmbient, uGain, uLevels } = shared, l = world.light?.at(x, y + 0.15, z, 0, 0, 0), v = uLevels.value;
    return uAmbient.value.toArray().map((a, c) => (l ? 0.02 + a + (l[c] * v.x + l[3 + c] * v.y + l[6 + c] * v.z + l[9] * [1, 0.42, 0.1][c] * v.w) * uGain.value : 0.3)).map((c) => Math.min(1, 0.32 + 1.8 * c)); // litt lysere enn det var, ellers forsvinner det mot mørk sand
  }

  toss(at, speed, kind, lit, soft, much) {
    const g = this.grains[this.next++ % MANY], r = Math.random();
    g.at.copy(at);
    g.speed.copy(speed);
    Object.assign(g, { life: (soft ? 0.7 : kind.last) * (0.7 + 0.6 * r), size: soft ? 0.09 + 0.07 * r : kind.size * (0.5 + 0.9 * r), grow: soft ? 0.34 : 0, fall: soft ? 0.05 : kind.fall, soft, drag: kind.drag ?? 0, form: soft ? 0 : kind.form ?? 0, turn: 6.28 * Math.random(), spin: 24 * (Math.random() - 0.5), much, tint: kind.tint.map((c, i) => c * (kind.bright ? 1 : lit[i]) * (0.55 + 0.5 * r)) });
    g.left = g.life;
    return g;
  }

  // Et slag i et monster. Det meste fyker videre den veien bladet gikk. much er hvor hardt det var.
  spray(world, bane, at, way, name, much = 1) {
    const kind = SPLASH[name] ?? SPLASH.dod, lit = this.litAt(world, at.x, at.y, at.z), floor = bane.groundAt?.(at.x, at.z) ?? 0;
    const go = new THREE.Vector3(), from = new THREE.Vector3();
    const some = () => Math.random() - 0.5;
    for (let i = 0; i < (kind.puffs + kind.grains) * much; i++) {
      const soft = i < kind.puffs * much, fast = kind.fast * (soft ? 0.3 : 0.35 + 0.9 * Math.random()) * (0.7 + 0.3 * much);
      go.set(way.x + 0.9 * some(), 0.5 * way.y + 0.35 + 0.8 * some(), way.z + 0.9 * some()).multiplyScalar(fast);
      this.toss(from.set(at.x + 0.12 * some(), at.y + 0.12 * some(), at.z + 0.12 * some()), go, kind, lit, soft, soft ? 0.26 : 1).floor = floor + 0.01;
    }
  }

  // Sanden som presses ut i en ring rundt føttene, og korn som hopper opp.
  wave(world, x, y, z, wide, way, thick = 0.62) {
    const kind = { ...KINDS.sand, size: 0.012, last: 0.75 }, lit = this.litAt(world, x, y, z), go = new THREE.Vector3(), from = new THREE.Vector3();
    for (let i = 0; i < 40; i++) {
      const soft = i < 18, a = (i / (soft ? 18 : 22)) * 2 * Math.PI + 0.3 * Math.random(), [s, c] = [Math.sin(a), Math.cos(a)];
      const fast = wide * (soft ? 2.6 : 1.1 + 1.3 * Math.random());
      from.set(x + 0.3 * wide * s, y + 0.05, z + 0.3 * wide * c);
      go.set(s * fast + 0.5 * way.x, soft ? 0.7 : 1.6 + 1.8 * Math.random(), c * fast + 0.5 * way.z);
      this.toss(from, go, kind, lit, soft, soft ? thick : 1).floor = y + 0.01;
    }
  }

  press(bane, side, at, way) {
    const height = (x, z) => bane.groundAt?.(x, z) ?? 0;
    const [x, y, z] = [at.x, height(at.x, at.z), at.z];
    if (Math.abs(at.y - y) > 0.25) return;
    const up = new THREE.Vector3(height(x - 0.1, z) - height(x + 0.1, z), 0.2, height(x, z - 0.1) - height(x, z + 0.1)).normalize();
    const back = new THREE.Vector3(-way.x, 0, -way.z);
    if (back.lengthSq() < 1e-3) back.set(0, 0, 1);
    back.addScaledVector(up, -back.dot(up)).normalize();
    const right = new THREE.Vector3().crossVectors(up, back);
    const k = this.stamp++ % PRINTS;
    this.prints.setMatrixAt(k, new THREE.Matrix4().makeBasis(right, up, back).setPosition(x + up.x * 0.012, y + 0.012, z + up.z * 0.012));
    this.prints.geometry.attributes.side.setX(k, side === 'L' ? -1 : 1);
    this.prints.geometry.attributes.side.needsUpdate = this.prints.instanceMatrix.needsUpdate = true;
    this.prints.count = Math.min(PRINTS, this.stamp);
  }

  update(delta) {
    this.prints.visible = this.prints.count > 0;
    const { position, tint, size, form } = this.points.geometry.attributes;
    let any = false;
    this.grains.forEach((g, i) => {
      if (g.left <= 0) { tint.setW(i, 0); return; }
      any = true;
      g.left -= delta;
      g.speed.y -= g.fall * delta;
      if (g.drag && !g.soft) g.speed.multiplyScalar(Math.exp(-g.drag * delta));
      if (g.soft) g.speed.multiplyScalar(Math.exp(-2.6 * delta)); // skyen bremses av lufta
      g.at.addScaledVector(g.speed, delta);
      if (g.at.y < g.floor && !g.soft) { g.at.y = g.floor; g.speed.set(0, 0, 0); }
      const t = Math.max(0, g.left / g.life);
      position.setXYZ(i, g.at.x, g.at.y, g.at.z);
      size.setX(i, g.size + g.grow * (1 - t));
      form.setXY(i, g.form, g.turn + g.spin * g.left);
      tint.setXYZW(i, ...g.tint, g.much * Math.min(1, t * (g.soft ? 1.2 : 4)));
    });
    if (any || this.points.visible) position.needsUpdate = tint.needsUpdate = size.needsUpdate = form.needsUpdate = true;
    this.points.visible = any;
  }
}
