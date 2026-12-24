// Strømmen i ruinbyen: transformatoren som mangler to deler, delene, kablene på bakken og de store håndtakene.
// Du finner delene, setter dem på plass med hendene, slår på hovedbryteren, og så går det strøm til porten.
import * as THREE from 'three';
import * as look from './flater.js';
import { CABLES, PARTS, STATION, base } from './ruinby.js';
import { Pile, air } from './ruinlys.js';

const GRIP = 0.34;           // så nær håndtaket må hånden være
const [HIGH, LOW] = [1.18, 0.5]; // håndtaket oppe og nede, i meter over bakken
const SNAP = 0.42;           // så nær holderen må delen være før den går på plass
const RED = new THREE.Color('#ff3018');
const GREEN = new THREE.Color('#4dff8a');
const DARK = new THREE.Color('#3a2520');
const AMBER = new THREE.Color('#ffb03a');
const mix = THREE.MathUtils.lerp;

// En lysstripe opp i lufta, så du ser langt unna hvor noe er.
export function pillar(colour) {
  return new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.16, 34, 10, 1, true).translate(0, 18, 0), new THREE.ShaderMaterial({
    uniforms: { uTint: { value: colour.clone() }, uMuch: { value: 1 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vUv; varying vec3 vN, vV; void main() { vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -p.xyz; gl_Position = projectionMatrix * p; }',
    fragmentShader: `uniform vec3 uTint; uniform float uMuch; varying vec2 vUv; varying vec3 vN, vV;
      void main() { float e = abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(uTint * uMuch * 0.42 * e * e * pow(1.0 - vUv.y, 1.6) * smoothstep(1.5, 9.0, length(vV)), 1.0);
      #include <colorspace_fragment>
      }`,
  }));
}

// Et stort jernhåndtak på en betongsokkel. Det virker først når live er sant, og da får det en lampe og en lysstripe opp i lufta.
export class Lever {
  constructor(place, mats) {
    Object.assign(this, { place, value: 0, done: false, live: false, held: null });
    this.y = place.h || base.at(place.x, place.z);
    this.group = new THREE.Group();
    this.group.position.set(place.x, this.y, place.z);
    const box = new Pile();
    box.box([0, 0.3, 0], [0.9, 0.66, 0.6], { tint: [0.6, 0.56, 0.52], skew: 0.06, seed: place.x });
    const iron = new Pile();
    iron.box([0, 0.78, 0], [0.5, 0.34, 0.36], { tint: [0.95, 0.66, 0.3] });
    for (const s of [-1, 1]) iron.box([s * 0.16, 0.98, 0], [0.05, 0.3, 0.3], { tint: [0.6, 0.45, 0.35] });
    this.group.add(box.mesh(mats.concrete), iron.mesh(mats.gear));
    this.arm = new THREE.Group();
    this.arm.position.set(0, 0.86, 0);
    const rod = new Pile();
    rod.rod([0, 0, 0], [0, 0.42, 0], 0.03, [0.9, 0.85, 0.8], 8);
    this.arm.add(rod.mesh(mats.gear));
    this.red = look.prop('#ff3018', { glow: 0.7 });
    const grip = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.32, 4, 10).rotateZ(Math.PI / 2).translate(0, 0.44, 0), this.red);
    this.arm.add(grip);
    this.group.add(this.arm);
    this.beam = pillar(RED);
    this.group.add(this.beam);
    this.show();
  }

  // Midt på grepet, i verden.
  get grip() { return this.arm.localToWorld(new THREE.Vector3(0, 0.44, 0)); }

  show() {
    // Det dras ned mot deg, fra rett opp til litt under vannrett.
    this.arm.rotation.x = mix(-0.15, 1.95, this.value);
    const colour = this.done ? GREEN : this.live ? RED : DARK;
    this.red.uniforms.uColour.value.copy(colour);
    this.beam.material.uniforms.uTint.value.copy(colour);
    this.beam.material.uniforms.uMuch.value = this.done ? 0.35 : this.live ? 1 : 0;
  }

  // Svarer sant når det er dratt helt ned.
  update(delta, game) {
    if (this.done || !this.live) return false;
    const { grip } = this;
    let pulled = false;
    const far = grip.distanceTo(game.head);
    // Håndtaket snur seg mot deg, så du alltid drar mot deg selv.
    if (!this.value && far < 4 && !this.place.fixed) this.group.rotation.y = Math.atan2(game.head.x - this.place.x, game.head.z - this.place.z);
    if (game.inVR) {
      for (const [side, h] of Object.entries(game.hands())) {
        const palm = h.position.clone().addScaledVector(h.direction, 0.08);
        const gap = palm.distanceTo(grip);
        if (this.held === side ? gap > GRIP * 2.6 : gap > GRIP) { if (this.held === side) this.held = null; continue; }
        if (this.held !== side) { this.held = side; game.shudder(0.4, 40); game.sound.once('metall'); }
        const want = (HIGH + 0.1 - (palm.y - this.y)) / (HIGH - LOW);
        this.value = Math.max(this.value, Math.min(want, this.value + delta * 2.6));
        pulled = true;
      }
    } else if (far < 2.1) {
      const to = grip.clone().sub(game.head).normalize();
      if (game.keys.has('Space') || game.keys.has('Enter') || (game.mouseDown && to.dot(game.forward) > 0.8)) { this.value += delta / 0.8; pulled = true; }
    }
    if (!pulled) this.value = Math.max(0, this.value - delta * 1.2);
    if (this.value >= 0.8) { this.value = 1; this.done = true; }
    this.show();
    return this.done;
  }
}

// De to delene: en sikring av porselen og en spole av kobber. Midten er i origo, og de står opp.
const KINDS = ['sikring', 'spole'];
export const NAMES = { sikring: 'fuse', spole: 'copper coil' };
function partModel(kind, mats) {
  const root = new THREE.Group();
  const iron = new Pile();
  for (const s of [-1, 1]) iron.rod([0, s * 0.17, 0], [0, s * 0.2, 0], 0.075, [0.9, 0.85, 0.75], 12);
  iron.rod([0, -0.24, 0], [0, 0.24, 0], 0.02, [1, 0.9, 0.7], 8);
  root.add(iron.mesh(mats.gear));
  if (kind === 'sikring') {
    const shell = look.prop('#e9e2d0', { light: [0.8, 0.76, 0.7], shine: 0.7, glow: 0.12 });
    root.add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.33, 14), shell));
    for (let i = 0; i < 4; i++) root.add(new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.025, 14).translate(0, -0.12 + i * 0.08, 0), shell));
  } else {
    const copper = look.prop('#d9742e', { light: [0.9, 0.6, 0.4], shine: 0.9, glow: 0.16 });
    for (let i = 0; i < 6; i++) root.add(new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.024, 7, 16).rotateX(Math.PI / 2).translate(0, -0.13 + i * 0.052, 0), copper));
  }
  return root;
}

// En kabel på bakken. flow er hvor sterkt det blinker langs den. Pulsene går veien du skal.
function cable(points, bane) {
  const dense = [];
  points.forEach(([x, z], i) => {
    if (!i) { dense.push([x, z]); return; }
    const [a, b] = points[i - 1];
    const n = Math.ceil(Math.hypot(x - a, z - b));
    for (let k = 1; k <= n; k++) dense.push([a + ((x - a) * k) / n + 0.09 * Math.sin((z + k) * 1.3), b + ((z - b) * k) / n]);
  });
  const curve = new THREE.CatmullRomCurve3(dense.map(([x, z]) => new THREE.Vector3(x, bane.floorFor(x, z, base.at(x, z) + 1.6) + 0.05, z)));
  const long = curve.getLength();
  const uniforms = { uTime: air.uTime, uDim: air.uDim, uLong: { value: long }, uFlow: { value: 0 }, uTint: { value: AMBER.clone() }, uSoft: air.uSoft };
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, dense.length * 2, 0.04, 5), new THREE.ShaderMaterial({
    uniforms,
    vertexShader: 'varying float vAt, vUp; void main() { vAt = uv.x; vUp = normal.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTime, uLong, uFlow, uDim; uniform vec3 uTint, uSoft; varying float vAt, vUp;
      void main() {
        float at = fract((vAt * uLong - uTime * 5.0) / 9.0);
        float pulse = smoothstep(0.62, 0.97, at) * smoothstep(1.0, 0.97, at);
        gl_FragColor = vec4((uSoft * 0.5 * (0.6 + 0.4 * vUp) + uTint * uFlow * (0.12 + 1.1 * pulse)) * uDim, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  return { mesh, uniforms };
}

export class Power {
  constructor(game, bane, group, mats, spots) {
    Object.assign(this, { game, bane, mats });
    this.stage = 'deler';  // deler, bryter, på
    const { x, z } = STATION;
    this.y = base.at(x, z);
    // Transformatoren: et tungt stålskap med kjøleribber og to tomme holdere foran.
    const iron = new Pile();
    const y = this.y;
    iron.box([x, y + 0.12, z + 0.45], [2.9, 0.3, 1.3], { tint: [0.45, 0.42, 0.4] });
    iron.box([x, y + 1.05, z + 0.5], [2.3, 1.6, 0.9], { tint: [0.52, 0.66, 0.58], skew: 0.01 });
    for (let i = 0; i < 8; i++) for (const s of [-1, 1]) iron.box([x + s * 1.27, y + 1.0, z + 0.18 + i * 0.1], [0.26, 1.3, 0.035], { tint: [0.45, 0.56, 0.5] });
    for (const s of [-0.6, 0, 0.6]) {
      for (let k = 0; k < 4; k++) iron.rod([x + s, y + 1.86 + k * 0.1, z + 0.5], [x + s, y + 1.91 + k * 0.1, z + 0.5], 0.11 - 0.012 * k, [1.1, 0.7, 0.5], 10);
      iron.rod([x + s, y + 1.8, z + 0.5], [x + s, y + 2.4, z + 0.5], 0.03, [0.9, 0.85, 0.75], 6);
    }
    iron.box([x, y + 0.86, z + 0.03], [1.75, 0.72, 0.08], { tint: [0.2, 0.2, 0.21] });
    // Holderne er klemmer oppe og nede.
    this.sockets = KINDS.map((kind, i) => {
      const at = new THREE.Vector3(x - 0.45 + i * 0.9, y + 0.86, z - 0.12);
      for (const s of [-1, 1]) {
        iron.box([at.x, at.y + s * 0.27, at.z + 0.05], [0.2, 0.05, 0.24], { tint: [1, 0.9, 0.7] });
        for (const k of [-1, 1]) iron.box([at.x + k * 0.09, at.y + s * 0.22, at.z], [0.02, 0.1, 0.1], { tint: [1, 0.9, 0.7] });
      }
      return { kind, at, full: false };
    });
    group.add(iron.mesh(mats.gear));
    this.hint = look.billboards(this.sockets.map((s) => ({ place: [...s.at.toArray(), 0], size: [0.8, 0.8], tint: [1.5, 0.75, 0.2, 0] })), look.halo());
    this.lamps = this.sockets.map(({ at }) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff2a14 }));
      m.position.set(at.x, at.y + 0.46, at.z + 0.12);
      group.add(m);
      return m;
    });
    this.beam = pillar(AMBER);
    this.beam.position.set(x, y, z);
    group.add(this.hint, this.beam);
    this.main = new Lever({ x: x + 2.6, z: z - 0.2, h: 0 }, mats);
    group.add(this.main.group);
    // Delene ligger i gamle sikringsskap rundt i byen.
    this.parts = spots.map((place, i) => {
      const at = new THREE.Vector3(place.x, place.h || base.at(place.x, place.z), place.z);
      const box = new Pile();
      box.box([0, 0.24, 0], [0.8, 0.5, 0.56], { tint: [0.6, 0.56, 0.52], skew: 0.06, seed: place.x });
      const cabinet = new Pile();
      cabinet.box([0, 0.9, 0.2], [0.7, 0.8, 0.08], { tint: [0.52, 0.66, 0.58] });
      cabinet.box([-0.36, 0.9, 0.05], [0.05, 0.8, 0.36], { tint: [0.52, 0.66, 0.58] });
      cabinet.box([0.36, 0.9, 0.05], [0.05, 0.8, 0.36], { tint: [0.52, 0.66, 0.58] });
      cabinet.box([0, 1.31, 0.05], [0.8, 0.05, 0.4], { tint: [0.45, 0.56, 0.5] });
      const home = new THREE.Group();
      home.position.copy(at);
      const beam = pillar(AMBER);
      const mesh = partModel(KINDS[i], mats);
      mesh.position.copy(at).y += 0.82;
      const glow = look.billboards([{ place: [at.x, at.y + 0.82, at.z, 0], size: [1.5, 1.5], tint: [1.3, 0.7, 0.25, 0] }], look.halo());
      home.add(box.mesh(mats.concrete), cabinet.mesh(mats.gear), beam);
      group.add(home, mesh, glow);
      return { kind: KINDS[i], place, at, y: at.y, home, mesh, beam, glow, state: 'ligger', held: null };
    });
    this.cables = CABLES.map((points) => cable(points, bane));
    for (const c of this.cables) group.add(c.mesh);
    this.cables[0].uniforms.uFlow.value = 0.55;
    this.cables[1].uniforms.uTint.value.set('#59d8ff');
  }

  get found() { return this.parts.filter((p) => p.state !== 'ligger').length; }

  get placed() { return this.parts.filter((p) => p.state === 'inne').length; }

  // Svarer med det som skjedde: { what: 'funnet' | 'satt inn' | 'strøm', part }.
  update(delta, hands) {
    const { game } = this;
    const { head } = game;
    let event = null;
    let n = 0;
    for (const part of this.parts) {
      const { mesh } = part;
      if (part.state === 'ligger') {
        mesh.rotation.y += delta * 0.9;
        if (part.home.rotation.y === 0) part.home.rotation.y = 0.001 + Math.atan2(part.at.x - head.x, part.at.z - head.z);
        const near = game.inVR ? Object.values(hands).some((h) => h.position.distanceTo(mesh.position) < 0.55) : Math.hypot(head.x - part.at.x, head.z - part.at.z) < 1.5 && Math.abs(head.y - 0.75 - part.y) < 1.2;
        if (!near) continue;
        // Den blir i den hånden du tok den med, om den er ledig.
        const used = this.parts.find((p) => p !== part && p.state === 'med')?.side;
        const close = hands.R && (!hands.L || hands.R.position.distanceTo(mesh.position) < hands.L.position.distanceTo(mesh.position)) ? 'R' : 'L';
        part.side = used ? { L: 'R', R: 'L' }[used] : close;
        part.state = 'med';
        part.beam.visible = part.glow.visible = false;
        event = { what: 'funnet', part };
      } else if (part.state === 'med') {
        // I brillene er den i hånden. På skjermen ligger den nederst i bildet.
        const h = game.inVR ? hands[part.side] ?? hands.L ?? hands.R : null;
        n++;
        mesh.visible = !game.inVR || Boolean(h);
        if (h) { mesh.position.copy(h.position).addScaledVector(h.direction, 0.08); mesh.rotation.set(0, Math.atan2(h.direction.x, h.direction.z), 0); } else if (!game.inVR) {
          mesh.position.set(-0.36 - 0.2 * (n - 1), -0.3, -0.7).applyMatrix4(game.camera.matrixWorld);
          mesh.rotation.set(0, Math.atan2(game.forward.x, game.forward.z), 0.15);
        }
        const socket = this.sockets.find((s) => s.kind === part.kind);
        const reach = game.inVR ? h && mesh.position.distanceTo(socket.at) < SNAP : head.distanceTo(socket.at) < 2 && (game.keys.has('Space') || game.keys.has('Enter') || game.mouseDown) && !this.waits;
        if (!reach) continue;
        this.waits = 0.5;
        part.state = 'inne';
        socket.full = true;
        mesh.visible = true;
        mesh.position.copy(socket.at);
        mesh.rotation.set(0, 0, 0);
        this.lamps[KINDS.indexOf(part.kind)].material.color.set(0x4dff8a);
        event = { what: 'satt inn', part };
      }
    }
    this.waits = Math.max(0, (this.waits ?? 0) - delta);
    if (this.stage === 'deler' && this.placed === this.parts.length) { this.stage = 'bryter'; this.main.live = true; this.main.show(); }
    if (this.stage === 'bryter' && this.main.update(delta, game)) { this.stage = 'på'; event = { what: 'strøm' }; }
    this.beam.visible = this.stage === 'deler';
    this.hint.visible = this.stage === 'deler' && this.parts.some((p) => p.state === 'med');
    const [first, second] = this.cables.map((c) => c.uniforms.uFlow);
    const on = this.stage === 'på' ? 1 : 0;
    first.value += (0.55 * (1 - on) - first.value) * Math.min(1, delta * 2);
    second.value += (on - second.value) * Math.min(1, delta * 1.2);
    return event;
  }

  // Når noe annet tar over bildet, vises ikke det du bærer.
  sheathe() { for (const p of this.parts) if (p.state === 'med') p.mesh.visible = false; }
}

export { PARTS };
