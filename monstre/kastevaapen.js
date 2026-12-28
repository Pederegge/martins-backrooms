// Det monstrene du styrer, kan kaste: en kule av lava, en stein, et nett og et spyd. I brillene ligger det i hånden din til du slenger den fram.
// Lavaen lager en glødende pytt der den lander. Den er bare til å se på, og brenner ingen.
import * as THREE from 'three';
import * as look from '../verden/flater.js';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { Rocks, rockShape } from './stein.js';

// size er radien i meter, weight hvor fort det faller, far hvor langt smellet når, og force hvor hardt det treffer.
export const THINGS = {
  lava: { size: 0.17, weight: 7, far: 1.4, force: 2.5, sound: 'nedslag', rate: 0.7 },
  stein: { size: 0.2, weight: 9, far: 1.1, force: 2.5, sound: 'smell', rate: 1.1 },
  nett: { size: 0.13, weight: 3.5, far: 1.4, force: 1, sound: 'plask', rate: 1.4 },
  spyd: { size: 0.12, weight: 3, far: 0.6, force: 3, sound: 'dunk', rate: 1.3 },
};
const SPEED = [6.5, 14];   // så fort går et kast, fra det svakeste til det hardeste
const THROW = 1.7;         // så fort må hånden gå før det er et kast
const HELD = 5;            // så lenge kan du holde på det før det går av seg selv
const AIMS = 0.35;         // så langt til siden for blikket, i radianer, hjelpes kastet mot den du ser på
const REACH = 14;          // og så langt unna, i meter
const POOL = 3.5;          // så lenge gløder pytten
const LIVES = 4;           // og så lenge kan noe fly

const UP = new THREE.Vector3(0, 1, 0);
const [a, b] = [new THREE.Vector3(), new THREE.Vector3()];

// Kulen av lava: mørk skorpe som sprekker opp, og glør der den er åpen.
const lava = () => new THREE.ShaderMaterial({
  uniforms: look.shared,
  vertexShader: /* glsl */`
    varying vec3 vAt, vN, vWorld;
    void main() { vAt = position; vN = normalize(mat3(modelMatrix) * normal); vWorld = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D uNoise; varying vec3 vAt, vN, vWorld;
    ${look.FINISH}
    void main() {
      float n = texture2D(uNoise, vAt.xy * 0.45 + vAt.z * 0.31 + uTime * 0.02).g;
      float crack = smoothstep(0.13, 0.0, abs(n - 0.5));
      float rim = pow(1.0 - abs(dot(normalize(vWorld - cameraPosition), vN)), 2.0);
      vec3 c = mix(vec3(0.07, 0.03, 0.02), mix(vec3(1.0, 0.2, 0.03), vec3(1.0, 0.78, 0.28), crack), clamp(crack + 0.25 + 0.5 * rim, 0.0, 1.0));
      gl_FragColor = vec4(finish(c), 1.0);
      #include <colorspace_fragment>
    }`,
});

const shapes = {
  lava: () => [rockShape(), lava()],
  stein: () => [rockShape(), look.prop('#6f665a', { light: [0.72, 0.58, 0.42], shine: 0.1 })],
  nett: () => [mergeGeometries([0, 1, 2, 3, 4].map((i) => new THREE.TorusGeometry(1 - 0.08 * i, 0.1, 5, 14).rotateX(i * 1.3).rotateY(i * 0.9))), look.prop('#f0eee6', { light: [0.8, 0.8, 0.76], shine: 0.2 })],
  spyd: () => [mergeGeometries([new THREE.CylinderGeometry(0.14, 0.14, 9, 7), new THREE.ConeGeometry(0.42, 1.8, 7).translate(0, 5.4, 0)].map((g) => g.rotateX(Math.PI / 2))), look.prop('#8d7452', { light: [0.6, 0.5, 0.38], shine: 0.2 })],
};

// Bare selve tingen, slik en venn holder den. Den som viser den, setter størrelsen.
export const throwable = (kind) => new THREE.Mesh(...shapes[kind]());

export class Throws {
  // land(sted, ting, kast) kalles når noe du kastet, treffer. Det en venn kastet, bare synes.
  constructor(game, land) { Object.assign(this, { game, land, flying: [], held: null, meshes: {}, free: {} }); }

  mesh(kind) {
    const spare = (this.free[kind] ??= []).pop();
    if (spare) { this.game.scene.add(spare); return spare; }
    this.meshes[kind] ??= shapes[kind]();
    const mesh = new THREE.Mesh(...this.meshes[kind]);
    mesh.scale.setScalar(THINGS[kind].size);
    this.game.scene.add(mesh);
    return mesh;
  }

  // Tar det fram i høyre hånd. gone kalles når du slipper det. På skjerm går kastet av seg selv.
  take(kind, gone) {
    this.drop();
    this.held = { kind, gone, mesh: this.mesh(kind), time: 0, best: 0, last: null, way: new THREE.Vector3() };
  }

  drop() {
    if (!this.held) return;
    this.put(this.held);
    this.held = null;
  }

  put({ kind, mesh }) { mesh.removeFromParent(); this.free[kind].push(mesh); }

  // Slenger det fram. way er retningen, og much hvor hardt, fra 0 til 1.
  fling(way = this.game.forward, much = 0.55) {
    const { held, game } = this;
    if (!held) return;
    this.held = null;
    const from = held.mesh.position;
    const pace = SPEED[0] + (SPEED[1] - SPEED[0]) * much;
    const speed = this.toward(held.kind, from, pace)
      // Kastet hjelpes litt mot det du ser på, og litt opp, så det rekker fram.
      ?? a.copy(way).normalize().lerp(b.copy(game.forward), 0.45).normalize().addScaledVector(UP, 0.16).normalize().multiplyScalar(pace);
    this.fly(held.kind, from, speed, true, held.mesh);
    held.gone?.();
    game.flat('sving', 0.8, 0.8);
    game.shudder(0.7, 90, 'R');
  }

  // Ser du mot noen som er nær nok, går kastet mot dem. Svarer null når det ikke er noen der.
  toward(kind, from, pace) {
    const { head, forward } = this.game;
    let [best, most] = [null, AIMS];
    for (const { at, hidden } of this.preys?.() ?? []) {
      if (hidden) continue; // da ville kastet røpet hvor den er
      a.copy(at).sub(head);
      const far = a.length();
      const off = Math.acos(THREE.MathUtils.clamp(a.setY(0).normalize().dot(b.copy(forward).setY(0).normalize()), -1, 1));
      if (far < REACH && off < most) [best, most] = [at, off];
    }
    if (!best) return null;
    const speed = best.clone().sub(from);
    const time = Math.max(0.05, Math.hypot(speed.x, speed.z) / pace);
    speed.divideScalar(time).y += 0.5 * THINGS[kind].weight * time;
    return speed;
  }

  fly(kind, from, speed, mine, mesh = this.mesh(kind)) {
    mesh.position.copy(from);
    this.flying.push({ kind, mesh, mine, time: 0, speed: speed.clone() });
  }

  carry(delta) {
    const { held, game } = this;
    held.time += delta;
    const hand = game.hands().R;
    const grown = Math.min(1, held.time / 0.25);
    held.mesh.scale.setScalar(THINGS[held.kind].size * grown);
    if (!hand) {
      a.set(-game.forward.z, 0, game.forward.x).normalize();
      held.mesh.position.copy(game.head).addScaledVector(game.forward, 0.6).addScaledVector(a, 0.28).y -= 0.12 - 0.12 * grown;
      this.turn(held.mesh, held.kind, game.forward, delta);
      if (held.time > 0.3) this.fling(game.forward, 0.65);
      return;
    }
    held.mesh.position.copy(hand.position).addScaledVector(hand.direction, 0.1 + THINGS[held.kind].size);
    this.turn(held.mesh, held.kind, hand.direction, delta);
    // Farten måles i forhold til hodet, så det ikke går av når du bare løper.
    const now = hand.position.clone().sub(game.head);
    if (held.last && delta > 0) {
      const speed = now.clone().sub(held.last).divideScalar(delta);
      held.way.lerp(speed, 0.5);
      const fast = held.way.length();
      const ahead = held.way.dot(game.forward) > 0.3 * fast; // hånden trekkes bakover før et kast, og da skal det bli liggende
      if (ahead && fast > held.best) { held.best = fast; held.aim = held.way.clone(); }
      if (held.best > THROW && fast < 0.8 * held.best) { this.fling(held.aim, Math.min(1, (held.best - THROW) / 3)); return; }
    }
    held.last = now;
    if (held.time > HELD) this.fling(hand.direction, 0.4);
  }

  turn(mesh, kind, way, delta) {
    if (kind === 'spyd') mesh.quaternion.setFromUnitVectors(b.set(0, 0, 1), a.copy(way).normalize());
    else { mesh.rotation.x += delta * 5; mesh.rotation.z += delta * 3; }
  }

  update(delta) {
    const { game } = this;
    if (this.bane !== game.bane) { this.clear(); this.bane = game.bane; }
    if (this.held) this.carry(delta);
    for (const f of [...this.flying]) {
      const { mesh, speed, kind } = f;
      const { weight, size } = THINGS[kind];
      const from = b.copy(mesh.position).clone();
      f.time += delta;
      speed.y -= weight * delta;
      mesh.position.addScaledVector(speed, delta);
      this.turn(mesh, kind, speed, delta);
      const p = mesh.position;
      const floor = game.bane.floorUnder?.(p.x, p.z, from.y) ?? game.bane.groundAt?.(p.x, p.z) ?? 0;
      const wall = game.bane.wallsBetween?.(from.x, from.z, p.x, p.z) > 0;
      if (wall) p.set(from.x, p.y, from.z);
      if (kind === 'lava' && Math.random() < delta * 25) game.spark(p, 1);
      if (!wall && p.y > floor + size * 0.6 && f.time < LIVES && !(f.mine && this.touches?.(p))) continue;
      this.flying.splice(this.flying.indexOf(f), 1);
      this.crash(f, p.clone(), floor);
      this.put(f);
    }
    this.pools?.update(delta);
  }

  crash({ kind, mine }, at, floor) {
    const { game } = this;
    const { sound, rate } = THINGS[kind];
    game.hitVoice(at)?.once(sound, 1, undefined, rate);
    if (kind !== 'nett') game.crowd.onDust?.(at, 0.5);
    if (kind === 'lava') {
      game.spark(at, 34);
      this.pools ??= new Rocks(game.scene);
      if (at.y < floor + 1.2) this.pools.mark(at.x, at.z, 0.75, 0.01, floor, false, POOL);
    }
    if (mine) this.land(at, THINGS[kind]);
  }

  clear() {
    this.drop();
    for (const f of this.flying.splice(0)) this.put(f);
    this.pools?.dispose();
    this.pools = null;
  }
}
