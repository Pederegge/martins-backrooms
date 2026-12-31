// Dere ser skuddene til hverandre når dere slåss på samme lag. Hos vennene er de bare lys og piler som flyr, og de treffer ingen der.
// Det er den som skjøt, som avgjør hva skuddet gjør. Gun Ape PvP og Sandbox sender skuddene sine selv, se duellnett.js.
import * as THREE from 'three';
import { LOADS } from '../monstre/ladninger.js';
import { placeOf } from './gjest.js';
import { air } from './ruinlys.js';

const MANY = 28;            // så mange som kan være i lufta samtidig
const MOST = 16;            // og så mange du kan sende i sekundet
const FALLS = { pil: 5, spyd: 5 }; // hvor fort de faller, som i bue.js og duell.js
const LOOKS = { kule: [0.05, 0.12, 0.62, 1], stor: [0.12, 0.12, 0.62, 1], pil: [0.03, 1, 0.72, 0.3], spyd: [0.035, 1, 0.8, 0.5], rakett: [0.13, 1, 0.45, 0.12] }; // bredden og fargen
const LONG = { kule: 1.3, stor: 2.2, pil: 1.4, spyd: 1.1, rakett: 3 };
const short = (v) => Math.round(v * 100) / 100;
const list = (v) => [short(v.x), short(v.y), short(v.z)];
const spot = (l, most) => (Array.isArray(l) && l.length === 3 && l.every((n) => Number.isFinite(n) && Math.abs(n) < most) ? new THREE.Vector3(...l) : null);
const V = (...n) => new THREE.Vector3(...n);

export class SeenShots {
  constructor(together) {
    Object.assign(this, { together, flying: [], bolts: new Map(), told: new WeakSet(), room: together.room, budget: MOST });
    this.room.hear('syn', (d, seat) => this.heard(d, seat));
  }

  // En strek av lys som alltid snur flatsiden mot deg, og en pil eller et spyd inni.
  build(scene) {
    if (this.mesh) { if (this.mesh.parent !== scene) scene.add(this.mesh, this.rods); return; }
    const quad = new THREE.InstancedBufferGeometry();
    quad.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3));
    quad.setIndex([0, 1, 2, 0, 2, 3]);
    const add = (name, size) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MANY * size), size); a.setUsage(THREE.DynamicDrawUsage); quad.setAttribute(name, a); return a; };
    this.parts = { from: add('from', 3), tail: add('tail', 3), look: add('look', 4) };
    quad.instanceCount = 0;
    this.mesh = new THREE.Mesh(quad, new THREE.ShaderMaterial({
      uniforms: { uTime: air.uTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: /* glsl */`
        attribute vec3 from, tail; attribute vec4 look; varying vec2 vAt; varying vec3 vColour; varying float vNear;
        void main() {
          vec3 along = normalize(tail + 1e-5), view = normalize(from - cameraPosition), side = normalize(cross(along, view) + 1e-5);
          float w = look.x * 2.4;
          vec3 p = from - along * w * (1.0 - position.y) + tail * position.y + side * position.x * w * (1.0 - 0.6 * position.y);
          vAt = vec2(position.x, position.y); vColour = look.yzw;
          vNear = smoothstep(0.25, 1.2, distance(from, cameraPosition));
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */`
        varying vec2 vAt; varying vec3 vColour; varying float vNear;
        void main() {
          float across = 1.0 - abs(vAt.x), head = smoothstep(0.0, 0.08, vAt.y) * pow(1.0 - vAt.y, 1.6);
          float glow = across * across * head, core = smoothstep(0.62, 1.0, across) * head;
          gl_FragColor = vec4(vColour * glow * 1.3 + vec3(core * 0.9), vNear);
          gl_FragColor.rgb *= vNear;
          #include <colorspace_fragment>
        }`,
    }));
    this.rods = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.014, 0.02, 1, 6).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#7a5230' }), MANY);
    this.rods.count = 0;
    Object.assign(this.mesh, { frustumCulled: false, renderOrder: 5 });
    this.rods.frustumCulled = false;
    scene.add(this.mesh, this.rods);
  }

  // --- Dine skudd ---

  tell(k, at, way, speed, load) {
    if (this.budget < 1) return;
    this.budget--;
    this.room.tell('syn', { k, p: list(at), v: list(way.clone().normalize().multiplyScalar(speed)), l: load ?? undefined });
  }

  watch(game) {
    for (const o of game.blaster?.bolts ?? []) {
      if (!o.live) { this.bolts.delete(o); continue; }
      const seen = this.bolts.get(o);
      this.bolts.set(o, o.gone);
      if ((seen === undefined || o.gone < seen) && o.mine) this.tell(o.heavy ? 'stor' : 'kule', o.at.clone().addScaledVector(o.way, -o.gone), o.way, o.speed, o.load);
    }
    const once = (f, ...said) => { if (this.told.has(f)) return; this.told.add(f); this.tell(...said); };
    const { chapter } = game.quest ?? {};
    for (const bow of [game.bow, chapter?.archery?.bow]) for (const f of bow?.flying ?? []) once(f, 'pil', f.at, f.speed, f.speed.length());
    for (const f of game.launcher?.flying ?? []) once(f, 'rakett', f.mesh.position, f.way, f.speed ?? 20);
    for (const t of game.loose?.things ?? []) if (t.thrown && t.mine) once(t, 'spyd', t.hold.position, t.speed, t.speed.length()); else if (!t.thrown) this.told.delete(t);
  }

  // --- Vennenes ---

  heard(d, seat) {
    const { game, guests } = this.together;
    const guest = guests.get(seat);
    const [at, speed] = [spot(d?.p, 2000), spot(d?.v, 90)];
    if (!guest?.shown || !at || !speed || speed.lengthSq() < 1 || !LOOKS[d.k] || guest.map !== placeOf(game.bane) || !game.scene) return;
    if (this.flying.length >= MANY) this.flying.shift();
    const colour = Object.hasOwn(LOADS, d.l ?? '') ? LOADS[d.l].colour : null;
    this.flying.push({ k: d.k, at, speed, from: at.clone(), left: 3, colour });
    if (d.k === 'kule' || d.k === 'stor') { game.hitVoice?.(at)?.once('plasma', d.k === 'stor' ? 0.8 : 0.5, undefined, d.k === 'stor' ? 0.75 : 1); return; }
    const sound = { pil: ['kast', 0.8, 1.35], spyd: ['kast', 0.9, 0.8], rakett: ['kast', 1, 0.6] }[d.k];
    game.sound?.from(sound[0], at.toArray(), { level: sound[1], rate: sound[2], reach: 6 });
  }

  // Traff det en vegg, gulvet eller et monster?
  meets(game, f, was) {
    const { bane } = game;
    const { at } = f;
    const floor = bane.floorUnder?.(at.x, at.z, was.y) ?? bane.groundAt?.(at.x, at.z) ?? 0;
    if (at.y < floor + 0.03 || bane.wallsBetween?.(was.x, was.z, at.x, at.z)) return true;
    return f.from.distanceToSquared(at) > 1 && (game.monsters ?? []).some((m) => m.away <= 0 && m.hunter && Math.hypot(m.hunter.x - at.x, m.hunter.z - at.z) < 0.55 && at.y < floor + 2.6);
  }

  update(delta) {
    const { game } = this.together;
    this.budget = Math.min(MOST, this.budget + MOST * delta);
    const own = game.quest?.chapter?.throws; // modusen sier fra om skuddene sine selv
    if (!this.room.alone && this.room.inside && !own && game.running) this.watch(game);
    if (!this.flying.length) { if (this.mesh) this.mesh.visible = this.rods.visible = false; return; }
    this.build(game.scene);
    let [n, rods] = [0, 0];
    const turn = new THREE.Matrix4();
    for (const f of [...this.flying]) {
      const was = f.at.clone();
      f.speed.y -= (FALLS[f.k] ?? 0) * delta;
      f.at.addScaledVector(f.speed, delta);
      f.left -= delta;
      const met = this.meets(game, f, was);
      if (met || f.left < 0) {
        this.flying.splice(this.flying.indexOf(f), 1);
        if (met) game.spark?.(was, f.k === 'rakett' ? 30 : f.k === 'stor' ? 16 : 7);
        if (met && f.k === 'rakett') { game.launcher?.blasts?.burst(was, 2.2, false, game.bane.groundAt?.(was.x, was.z) ?? 0); game.sound?.from('eksplosjon', was.toArray(), { level: 1.6, reach: 9 }); }
        continue;
      }
      const [wide, ...tone] = LOOKS[f.k];
      const way = f.speed.clone().normalize();
      const { from, tail, look } = this.parts;
      from.setXYZ(n, ...f.at.toArray());
      tail.setXYZ(n, ...way.clone().multiplyScalar(-Math.min(LONG[f.k], f.from.distanceTo(f.at) + 0.05)).toArray());
      look.setXYZW(n++, wide, ...(f.colour ?? tone));
      if (f.k !== 'kule' && f.k !== 'stor') {
        const long = f.k === 'spyd' ? 1.5 : 0.75;
        turn.compose(f.at.clone().addScaledVector(way, -long / 2), new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), way), V(f.k === 'rakett' ? 3 : 1, f.k === 'rakett' ? 3 : 1, long));
        this.rods.setMatrixAt(rods++, turn);
      }
    }
    for (const a of Object.values(this.parts)) a.needsUpdate = true;
    this.rods.instanceMatrix.needsUpdate = true;
    this.mesh.geometry.instanceCount = n;
    this.rods.count = rods;
    this.mesh.visible = n > 0;
    this.rods.visible = rods > 0;
  }
}
