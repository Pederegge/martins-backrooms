// Å styre tingen du er i Be a thing: du ser den bakfra, og den går dit du skyver stikka. Den kan hoppe, og låses fast der den står.
// Kameraet står i samme høyde hele tiden og vipper aldri, og må det flytte seg langt på en gang, blir det mørkt et øyeblikk i stedet. Da blir ingen kvalm.
import * as THREE from 'three';
import { CELL } from './bane.js';
import { Furniture } from './moebler.js';
import { KINDS } from './ting.js';
import { between, clamp, wrap } from './smaatt.js';

const ARM = [1.45, 0.45]; // så langt bak tingen er du: det minste, og hvor mye mer for hver meter den er stor
const NEAREST = 0.3;     // og så nær når det er en vegg i veien
const EYES = 1.3;        // så høyt er øynene dine i brillene
const WALL = 0.13;       // halve tykkelsen av veggen, med panel
const ROOM = 0.28;       // så mye luft vil kameraet ha rundt seg
const GRAVITY = 11;
const ASKEW = 0.87;      // ser du så langt til siden mens du går, flytter kameraet seg bak tingen den veien
const SHUT = [0.11, 0.17, 0.4]; // blunket: mørkt, åpner seg, ferdig
const SETTLES = 0.22;    // sekunder fra du slipper stikka til tingen stiller seg pent

const V = new THREE.Vector3();

export class Steering {
  constructor(chapter) {
    Object.assign(this, { chapter, game: chapter.game, bane: chapter.bane, on: false, locked: false, blink: null, held: {}, vx: 0, vz: 0, air: 0, rise: 0, beat: 0, still: 0, askew: 0 });
    // En ring av lys på gulvet, så du finner igjen deg selv blant alt som er likt, og en stråle fra hånda dit du peker. Bare du ser dem.
    const glowing = (code) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uMuch: { value: 0 } }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: `uniform float uMuch; varying vec2 vUv; void main() { ${code} }` });
    this.ring = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), glowing('float r = length(vUv * 2.0 - 1.0); gl_FragColor = vec4(vec3(1.0, 0.66, 0.2) * uMuch * (smoothstep(0.7, 0.84, r) * smoothstep(1.0, 0.88, r) + 0.25 * smoothstep(1.0, 0.2, r)), 1.0);'));
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 1, 6, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5), glowing('gl_FragColor = vec4(vec3(1.0, 0.72, 0.3) * uMuch, 1.0);'));
    this.ring.renderOrder = this.beam.renderOrder = 7;
    this.beam.visible = this.ring.visible = false;
    chapter.group.add(this.ring, this.beam);
  }

  // Bildet blir mørkt et øyeblikk, og then skjer mens ingen ser det.
  wink(then) {
    if (this.blink && !this.blink.done) { const { then: first } = this.blink; this.blink.then = () => { first(); then(); }; return; }
    this.blink = { time: 0, then, done: false };
  }

  // Kameraet begynner på nytt rett bak tingen. way er veien du ser, som en vinkel, eller null for den veien hodet ditt peker.
  fresh(way = null) {
    const { game, chapter: { thing: t } } = this;
    if (!t) return;
    const seen = Math.atan2(-game.forward.x, -game.forward.z);
    if (way !== null) {
      if (game.inVR) game.body.rotation.y += wrap(way - seen);
      else game.camera.rotation.set(-0.14, way, 0);
    }
    Object.assign(this, { on: true, yaw: way ?? seen, turned: game.body.rotation.y, askew: 0, lost: 0, px: t.x, pz: t.z, tall: this.height(t) });
    (this.middle ??= new THREE.Vector3()).copy(game.camera.position);
    this.arm = this.clearance(this.yaw, this.reach(t));
  }

  reach(t) { return ARM[0] + ARM[1] * Math.max(t.wide, t.deep, t.high); }

  height(t) { return Math.max(EYES, t.high + 0.4); }

  stop() {
    Object.assign(this, { on: false, locked: false, vx: 0, vz: 0, air: 0, rise: 0 });
  }

  // Strålen fra hånda i brillene. to er midten av det du peker på, eller null.
  aim(from, way, to) {
    const { beam } = this;
    beam.visible = true;
    beam.position.copy(from);
    beam.scale.z = to ? from.distanceTo(to) : 0.7;
    beam.lookAt(to ?? V.copy(from).add(way));
    beam.material.uniforms.uMuch.value = to ? 0.75 : 0.2;
  }

  show(delta) {
    const { ring, chapter: { thing: t } } = this;
    ring.visible = Boolean(t);
    if (!t) return;
    const { uMuch } = ring.material.uniforms;
    uMuch.value += ((this.locked ? 0.16 : this.moving ? 0.34 : 0.26) - uMuch.value) * Math.min(1, delta * 6);
    ring.position.set(t.x, t.y + 0.022, t.z);
    ring.scale.setScalar(0.62 * Math.max(t.wide, t.deep) + 0.16);
  }

  dispose() {
    for (const m of [this.ring, this.beam]) { m.geometry.dispose(); m.material.dispose(); }
  }

  // Er tingen i bevegelse, så noen kan se det?
  get moving() { return Math.hypot(this.vx, this.vz) > 0.15 || this.air > 0.02; }

  // Svarer ja når det er denne som flytter deg. move er stikka eller tastene.
  steer(delta, move, fast) {
    const { game, chapter } = this;
    this.winking(delta);
    const { thing: t } = chapter;
    if (!t || chapter.state === 'hjem' || (game.trip && !game.trip.moved)) return false;
    if (!this.on) this.fresh();
    const way = Math.atan2(-game.forward.x, -game.forward.z);
    const busy = Boolean(game.trip);
    this.lock(busy);
    this.drive(t, delta, busy ? V.set(0, 0, 0) : V.set(move.x, move.y, 0), way, fast);
    this.follow(t, delta, way, move.lengthSq() > 0.05 && !busy);
    if (!busy && chapter.state !== 'slutt') game.lookForTrips(t.x, t.z);
    return true;
  }

  winking(delta) {
    const { game, blink } = this;
    if (!blink) return;
    blink.time += delta;
    const [shut, opens, done] = SHUT;
    if (blink.time >= shut && !blink.done) { blink.done = true; blink.then(); }
    const much = blink.time < shut ? blink.time / shut : 1 - (blink.time - opens) / (done - opens);
    if (blink.time >= done) this.blink = null;
    if (game.trip) return;
    game.veil.visible = Boolean(this.blink);
    game.veil.material.opacity = clamp(much, 0, 1);
  }

  // Grepet på en av kontrollerne låser tingen, og slipper den igjen. På skjermen er det C.
  lock(busy) {
    const { game, chapter } = this;
    const now = { L: game.inVR && game.gripping.L, R: game.inVR && game.gripping.R, C: !game.inVR && game.keys.has('KeyC') };
    for (const [k, pressed] of Object.entries(now)) {
      if (pressed && !this.held[k] && !busy && this.air < 0.02) {
        this.locked = !this.locked;
        this.vx = this.vz = 0;
        chapter.thing.goal = null;
        game.flat('klikk', this.locked ? 0.7 : 0.4);
        game.shudder?.(this.locked ? 0.7 : 0.3, 60);
      }
      this.held[k] = pressed;
    }
  }

  jump() {
    const { game, chapter: { thing: t } } = this;
    if (!t || this.locked || this.air > 0.02 || game.trip) return;
    this.rise = Math.sqrt(2 * GRAVITY * (KINDS[t.kind].big ? 0.32 : 0.92));
    this.air = 0.021;
    t.goal = null;
    t.squash = 0.14;
    game.sound.from('kast', [t.x, 0.3, t.z], { level: 0.4, rate: 1.3, reach: 2.5 });
  }

  drive(t, delta, move, way, fast) {
    const { game, chapter } = this;
    const push = Math.min(1, Math.hypot(move.x, move.y));
    let [wx, wz] = [0, 0];
    if (this.locked && !game.inVR && Math.abs(move.y) > 0.5) this.locked = false; // går du, slipper låsen
    if (this.locked) t.turn -= move.x * 2.4 * delta;
    else if (push > 0.05) {
      // Små ting er kjappe, og store er tunge.
      const top = clamp(2.35 - 0.7 * Math.max(t.wide, t.deep), 1.25, 2.1) * (fast ? 1.15 : 1);
      wx = (move.x * Math.cos(way) + move.y * Math.sin(way)) * top;
      wz = (move.y * Math.cos(way) - move.x * Math.sin(way)) * top;
    }
    const k = Math.min(1, delta * (push > 0.05 ? 7 : 11));
    this.vx += (wx - this.vx) * k;
    this.vz += (wz - this.vz) * k;
    const pace = Math.hypot(this.vx, this.vz);
    const bottom = t.y + this.air;
    const was = { x: t.x, z: t.z };
    if (pace > 0.02) {
      this.still = 0;
      t.goal = null;
      Object.assign(t, this.collide(t, t.x + this.vx * delta, t.z + this.vz * delta, bottom));
      if (push > 0.05) t.turn += wrap(Math.atan2(this.vx, this.vz) - t.turn) * Math.min(1, delta * 8);
    } else if ((this.still += delta) > SETTLES && !this.locked && !this.air) {
      if (this.still - delta <= SETTLES && t.y === 0) chapter.line();
      if (t.goal) { const s = Math.min(1, delta * 6); t.x += (t.goal.x - t.x) * s; t.z += (t.goal.z - t.z) * s; t.turn += wrap(t.goal.turn - t.turn) * s; }
    }
    // Hoppet. Det du er over, bærer deg når du kommer ned på det.
    if (this.air > 0) {
      this.rise -= GRAVITY * delta;
      this.air += this.rise * delta;
    }
    const under = this.floorAt(t, bottom);
    this.air += t.y - under;
    t.y = under;
    if (this.air > 0.02) this.aloft = true;
    else {
      if (this.aloft) {
        this.aloft = false;
        t.squash = 0.2;
        game.sound.from('stot', [t.x, 0.1, t.z], { level: 0.5, rate: 1.3, reach: 3 });
        game.shudder?.(0.35, 50);
      }
      this.air = this.rise = 0;
    }
    // Små, tunge hopp mens den går, og øyne som er åpne til den står stille igjen.
    const went = Math.hypot(t.x - was.x, t.z - was.z);
    const before = this.beat;
    this.beat = pace > 0.2 && !this.air ? before + went * 2.1 : Math.ceil(before - 0.001);
    t.hop = this.air + 0.045 * Math.abs(Math.sin(this.beat * Math.PI)) * Math.min(1, pace);
    if (Math.floor(this.beat) !== Math.floor(before) && pace > 0.2) game.sound.from('kokos', [t.x, 0.1, t.z], { level: 0.35, rate: between(0.72, 0.86), reach: 2.5 });
    if (t.grown >= 1) t.squash = Math.max(0, t.squash - delta * 0.7);
    t.lean = 0.05 * Math.sin(this.beat * Math.PI) * Math.min(1, pace);
    const wide = this.moving || this.still < 0.7;
    t.open += ((wide ? 1 : 0) - t.open) * Math.min(1, delta * 10);
  }

  // Skyver tingen ut fra vegger og møbler. Det som er lavere enn bunnen av den, er ikke i veien.
  collide(t, x, z, bottom = 0) {
    const { bane } = this;
    const reach = clamp(0.46 * Math.min(t.wide, t.deep), 0.1, 0.42);
    for (let round = 0; round < 2; round++) {
      if (bane.furniture) ({ x, z } = bane.furniture.push(x, z, reach, bottom + 0.06));
      const [cx, cz] = [Math.floor(x / CELL), Math.floor(z / CELL)];
      for (let j = cz - 1; j <= cz + 1; j++) for (let i = cx - 1; i <= cx + 2; i++) if (bane.edge(true, i, j)) ({ x, z } = away(x, z, i * CELL, j * CELL, i * CELL, (j + 1) * CELL, reach + WALL));
      for (let j = cz - 1; j <= cz + 2; j++) for (let i = cx - 1; i <= cx + 1; i++) if (bane.edge(false, i, j)) ({ x, z } = away(x, z, i * CELL, j * CELL, (i + 1) * CELL, j * CELL, reach + WALL));
    }
    return { x, z };
  }

  // Det høyeste under tingen som den kan stå på. Bare små ting kommer opp på noe.
  floorAt(t, bottom) {
    if (KINDS[t.kind].big) return 0;
    let high = 0;
    for (const b of this.bane.furniture?.around(t.x, t.z) ?? []) if (b.high > high && b.high < 1.2 && bottom > b.high - 0.07 && Furniture.distance(b, t.x, t.z) < 0.02) high = b.high;
    return high;
  }

  // Hvor langt bak tingen kameraet kan stå uten å havne i en vegg eller et høyt møbel.
  clearance(yaw, most) {
    const { bane, px, pz } = this;
    const [bx, bz] = [Math.sin(yaw), Math.cos(yaw)];
    let free = NEAREST;
    for (let d = NEAREST; d <= most + 0.001; d += 0.1) {
      const [x, z] = [px + bx * d, pz + bz * d];
      const [fx, fz] = [px + bx * (d + ROOM), pz + bz * (d + ROOM)];
      if (bane.wallsBetween(px, pz, fx, fz) || bane.wallsBetween(px, pz, x + bz * 0.22, z - bx * 0.22) || bane.wallsBetween(px, pz, x - bz * 0.22, z + bx * 0.22)) break;
      if (bane.furniture?.around(x, z).some((b) => b.high > this.tall - 0.25 && Furniture.distance(b, x, z) < 0.2)) break;
      free = d;
    }
    return free;
  }

  follow(t, delta, way, moving) {
    const { game } = this;
    const { body, camera } = game;
    // Snur du deg med stikka, går kameraet rundt tingen.
    if (game.inVR) this.yaw += wrap(body.rotation.y - this.turned); else this.yaw = way;
    this.turned = body.rotation.y;
    const k = Math.min(1, delta * (game.inVR ? 6 : 14));
    const [ox, oz] = [this.px, this.pz];
    this.px += (t.x - this.px) * k;
    this.pz += (t.z - this.pz) * k;
    const far = Math.hypot(t.x - this.px, t.z - this.pz);
    if (far > 1.2) Object.assign(this, { px: t.x, pz: t.z });
    const tall = this.height(t);
    if (game.inVR) {
      if (Math.abs(tall - this.tall) > 0.02 && !this.blink) this.wink(() => this.fresh());
      const free = this.clearance(this.yaw, this.reach(t));
      this.arm += clamp(free - this.arm, -2.4 * delta, 0.9 * delta);
      if (this.arm > free + ROOM && !this.blink) this.wink(() => { this.arm = this.clearance(this.yaw, this.reach(t)); });
      this.askew = moving && Math.abs(wrap(way - this.yaw)) > ASKEW ? this.askew + delta : 0;
      this.lost = this.bane.wallsBetween(this.px, this.pz, game.head.x, game.head.z) ? this.lost + delta : 0;
      if ((this.askew > 0.35 || this.lost > 0.3) && !this.blink) this.wink(() => this.fresh());
      const [sin, cos] = [Math.sin(body.rotation.y), Math.cos(body.rotation.y)];
      const { x: mx, z: mz } = this.middle;
      body.position.x = this.px + Math.sin(this.yaw) * this.arm - (mx * cos + mz * sin);
      body.position.z = this.pz + Math.cos(this.yaw) * this.arm - (mz * cos - mx * sin);
      game.low = this.tall - game.standing;
    } else {
      this.tall += (tall - this.tall) * Math.min(1, delta * 8);
      const pitch = camera.rotation.x;
      const long = this.reach(t) * Math.cos(pitch);
      const free = this.clearance(this.yaw, long);
      this.arm = free < this.arm ? free : Math.min(free, this.arm + 2.5 * delta);
      body.position.x = this.px + Math.sin(this.yaw) * this.arm - camera.position.x;
      body.position.z = this.pz + Math.cos(this.yaw) * this.arm - camera.position.z;
      game.low = clamp(this.tall - 0.05 + t.y * 0.6 - Math.sin(pitch) * this.reach(t) * 0.8, 0.35, 2.45) - camera.position.y;
    }
    body.position.y = game.low;
    game.fallSpeed = 0;
    game.gliding = null;
    game.reversing = false;
    game.dragged = game.inVR ? 0.55 * Math.min(1, Math.hypot(this.px - ox, this.pz - oz) / Math.max(delta, 0.001) / 1.6) : 0;
  }
}

// Skyver punktet bort fra streken fra a til b, til det er reach meter unna.
function away(x, z, ax, az, bx, bz, reach) {
  const [lx, lz] = [bx - ax, bz - az];
  const t = clamp(((x - ax) * lx + (z - az) * lz) / (lx * lx + lz * lz), 0, 1);
  const [ox, oz] = [x - ax - lx * t, z - az - lz * t];
  const d = Math.hypot(ox, oz);
  return d >= reach || d === 0 ? { x, z } : { x: x + ox / d * (reach - d), z: z + oz / d * (reach - d) };
}
