// Skytterne i arenaen. Hver har sitt våpen, og hvert våpen må møtes på sin måte:
// skjelettet med buen skyter fort og langt, vakten med pistolen tømmer skjoldet, bamsen med rakettkasteren må ikke få være i fred, og steinen fra lavamonsteret går over både skjold og søyler.
// De holder avstand, sikter så du ser det, og bare én sikter om gangen. Søyler og fiender som kommer i veien, stopper skuddet.
import * as THREE from 'three';
import { bendArm, setWorld } from './kropp.js';
import { passes } from './blaster.js';
import { rules } from '../verden/nivaa.js';
import { shared } from '../verden/flater.js';
import { Flame, aimGun } from './flamme.js';
import { LONGEST, REST, arrow, boneBow, boulder, launcher, pistol, rocket } from './skyttervaapen.js';

// aims: så lenge sikter den. locks: så lenge før skuddet følger den deg ikke lenger, og da kan du gå til siden. rests: ventetid etterpå. near og far: så nær og så langt unna kan den skyte.
// keeps: meter fra deg den helst står. speed: meter i sekundet. hits: så nær må det gå. weighs: så mye teller det på skjoldet. lane: så mye plass trengs forbi de andre.
export const WEAPONS = {
  bue: { aims: 1.7, locks: 0.32, rests: [3.4, 4.8], near: 3, far: 16, keeps: [10.5, 9, 7.5], speed: 14, hits: 0.24, weighs: 1, lane: 0.45, size: 1.12, again: 1.1, glow: [0.45, 0.8, 1.25], tail: [0.35, 0.7, 1], says: 'Archer!\nHide or block!', sounds: ['knirk', 1.1, true] },
  plasma: { aims: 1.35, locks: 0.28, rests: [4.2, 5.6], near: 2, far: 12, keeps: [7.5, 6.4, 5.2], speed: 7.5, hits: 0.3, weighs: 0.7, lane: 0.55, size: 1.5, again: 0.5, shots: 3, gap: 0.24, glow: [1.1, 0.7, 0.55], says: 'Plasma guard!\nMove or block!', sounds: ['lad', 0.8] },
  rakett: { aims: 2.2, locks: 0.25, rests: [6.4, 8], near: 3.4, far: 17, keeps: [10, 8.5, 7], speed: 5.6, hits: 0.34, weighs: 3, lane: 0.6, size: 0.74, again: 2.2, turns: 0.55, wide: 2.1, glow: [1.2, 0.9, 0.7], tail: [1, 0.5, 0.14], says: 'Rocket!\nRun or hide!', sounds: ['lad', 0.55] },
  stein: { aims: 1.7, locks: 0.3, rests: [5, 6.4], near: 2.4, far: 14, keeps: [8.5, 7, 5.8], flies: 1.35, wide: 1.15, pool: 3.2, size: 0.27, again: 1.4, over: true, glow: [1.25, 0.75, 0.5], tail: [1, 0.36, 0.08], says: 'Lava rock!\nKeep moving!', sounds: ['uhyre', 1.5] },
  // The Fire Maker. burns: så lenge spruter den, reach: så langt når ilden, turns: så fort følger den deg, i radianer i sekundet.
  flamme: { aims: 1.5, locks: 0.2, rests: [3.4, 4.6], near: 0.9, far: 5.6, keeps: [4.4, 3.9, 3.4], burns: 2.3, reach: 5.6, turns: 0.16, weighs: 0.7, lane: 0.45, again: 0.9, open: 1.5, glow: [1.3, 0.75, 0.4], says: 'Flamethrower!\nCircle or block!', sounds: ['lad', 0.5] },
};
const FIRST = [1.6, 2.8];      // sekunder fra den er oppe til den sikter første gang
const BETWEEN = 1.5;           // sekunder mellom to skudd, også når de er flere
const [STEP, STALE] = [0.35, 2.2]; // hvor mye den flytter seg om gangen i radianer, og hvor lenge den venter bak en søyle før den går et annet sted
const [FALLS, LIES, MOST] = [0.9, 5, 4]; // så mye pila faller, så lenge sitter den der den traff, og så mange får sitte
const [POST, HOLDS] = [4, 6000]; // så nær må du for at en som er satt ut, flytter seg, og så mange tusendels sekunder den venter når den ikke ser deg
const BURNS = 0.75;            // så lenge kan du stå i lavaen
const SINGED = 0.5;            // og så lenge i ilden fra flammekasteren
const [at, way, side, elbow, hand, b, c] = Array.from({ length: 7 }, () => new THREE.Vector3());
const [turn, face] = [new THREE.Quaternion(), new THREE.Quaternion()];
const aim = new THREE.Matrix4();
const [UP, AHEAD, ZERO] = [new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, -1), new THREE.Vector3()];
const between = ([a, z]) => a + Math.random() * (z - a);
const ease = (k) => k * k * (3 - 2 * k);
const points = (q, to) => q.setFromRotationMatrix(aim.lookAt(ZERO, to, UP)); // minus z peker den veien

// Vakten uten spydet han ellers har i hånden.
const forms = new WeakMap();
function bareOf(mesh) {
  const whole = mesh.userData.whole ??= mesh.geometry;
  if (forms.has(whole)) return forms.get(whole);
  const { index, attributes } = whole;
  const bone = mesh.skeleton.bones.findIndex((o) => o.name === 'HåndR');
  const rest = [];
  for (let i = 0; i < index.count; i += 3) if (attributes.skinIndex.getX(index.getX(i)) !== bone) rest.push(index.getX(i), index.getX(i + 1), index.getX(i + 2));
  const bare = new THREE.BufferGeometry().setIndex(rest);
  for (const [name, list] of Object.entries(attributes)) bare.setAttribute(name, list);
  Object.assign(bare, { boundingSphere: whole.boundingSphere, boundingBox: whole.boundingBox });
  const form = { whole, bare };
  forms.set(whole, form);
  return form;
}

const MAKE = {
  bue: boneBow, plasma: pistol, rakett: launcher,
  stein: () => { const root = boulder(); return { root, dispose() {} }; },
  flamme: () => ({ root: new THREE.Group(), dispose() {} }), // den er en del av figuren
};

// Fire ting i ett kall: glørne i sanden fra den som sikter og til deg, glimtet i det den sikter med, lyset etter det som flyr, og gløden på det.
class Sight {
  constructor(scene) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 1, 2, 3].flatMap((k) => [-1, 0, k, 1, 0, k, 1, 1, k, -1, 1, k])), 3));
    g.setIndex([0, 1, 2, 3].flatMap((k) => [0, 1, 2, 0, 2, 3].map((i) => i + 4 * k)));
    this.uniforms = { uTime: { value: 0 }, uFrom: { value: new THREE.Vector3() }, uTo: { value: new THREE.Vector3() }, uTip: { value: new THREE.Vector3() }, uOn: { value: 0 }, uLock: { value: 0 }, uHead: { value: new THREE.Vector3() }, uTail: { value: new THREE.Vector3() }, uFly: { value: 0 }, uTint: { value: new THREE.Color() }, uAim: { value: new THREE.Color(1, 1, 1) } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */`
        uniform vec3 uFrom, uTo, uTip, uHead, uTail; uniform float uOn, uLock, uFly; varying vec2 vAt; varying float vPart, vLong;
        void main() {
          vAt = position.xy; vPart = position.z; vLong = distance(uFrom, uTo);
          vec4 at;
          if (vPart < 0.5) {
            vec3 along = uTo - uFrom, out3 = normalize(vec3(-along.z, 0.0, along.x));
            at = viewMatrix * vec4(uFrom + along * position.y * step(0.001, uOn) + out3 * position.x * 0.17 * step(0.001, uOn), 1.0);
          } else if (vPart < 1.5) {
            at = viewMatrix * vec4(uTip, 1.0);
            at.xy += vec2(position.x, position.y * 2.0 - 1.0) * (0.16 + 0.2 * uLock) * step(0.001, uOn);
            at.xyz *= 0.97;
          } else if (vPart > 2.5) {
            at = viewMatrix * vec4(uHead, 1.0);
            at.xy += vec2(position.x, position.y * 2.0 - 1.0) * 0.3 * step(0.001, uFly);
            at.xyz *= 0.97;
          } else {
            vec4 a = viewMatrix * vec4(uTail, 1.0), z = viewMatrix * vec4(uHead, 1.0);
            vec2 flat2 = z.xy / max(0.1, -z.z) - a.xy / max(0.1, -a.z);
            vec2 out2 = length(flat2) > 0.0001 ? normalize(vec2(-flat2.y, flat2.x)) : vec2(1.0, 0.0);
            at = mix(a, z, position.y);
            at.xy += out2 * position.x * 0.07 * step(0.001, uFly);
          }
          gl_Position = projectionMatrix * at;
        }`,
      fragmentShader: /* glsl */`
        uniform float uTime, uOn, uLock, uFly; uniform vec3 uTint, uAim; varying vec2 vAt; varying float vPart, vLong;
        void main() {
          vec3 light = vec3(0.0);
          if (vPart < 0.5) {
            float m = vAt.y * vLong;                                    // meter ut fra den som sikter
            float grown = smoothstep(0.0, 0.45, uOn) * vLong;           // glørne tar seg fram mot deg
            float ends = smoothstep(0.4, 1.4, m) * smoothstep(vLong, vLong - 1.2, m) * smoothstep(grown + 0.05, grown - 0.5, m);
            float x = vAt.x + 0.16 * sin(m * 5.3) + 0.1 * sin(m * 13.7 + 1.0); // en sprekk i sanden, ikke en strek med linjal
            float core = smoothstep(0.13 + 0.1 * uLock, 0.0, abs(x));
            float heat = exp(-abs(x) * 3.6) * smoothstep(1.0, 0.5, abs(vAt.x));
            float run = pow(0.5 + 0.5 * sin(m * 4.2 - uTime * 9.0), 3.0); // lyset løper mot deg, uten å blinke
            vec2 grid = vec2(vAt.x * 6.0, m * 30.0), cell = floor(grid);
            float odd = fract(sin(dot(cell, vec2(12.9, 78.2))) * 43758.5);
            float ember = step(0.8, odd) * smoothstep(0.42, 0.1, length(fract(grid) - 0.5)) * smoothstep(0.9, 0.2, abs(vAt.x));
            light = ends * (vec3(1.0, 0.5, 0.16) * core * (0.25 + 0.5 * run + 0.7 * uLock) + mix(vec3(0.8, 0.2, 0.03), vec3(1.0, 0.1, 0.02), uLock) * (heat * (0.12 + 0.2 * uOn + 0.35 * uLock) + ember * (0.25 + 0.35 * run)));
          } else if (vPart < 1.5) {
            vec2 p = vec2(vAt.x, vAt.y * 2.0 - 1.0);
            float r = length(p);
            float star = exp(-abs(p.x) * 26.0) * exp(-abs(p.y) * 3.2) + exp(-abs(p.y) * 26.0) * exp(-abs(p.x) * 3.2);
            light = (vec3(1.0, 0.42, 0.1) * exp(-r * 5.0) * 0.9 + vec3(1.0, 0.86, 0.6) * star * (0.35 + 0.9 * uLock)) * smoothstep(1.0, 0.55, r) * uOn;
          } else if (vPart > 2.5) {
            float r = length(vec2(vAt.x, vAt.y * 2.0 - 1.0));
            light = (uTint * exp(-r * 5.5) * 0.8 + vec3(1.0, 0.8, 0.5) * exp(-r * 22.0) * 0.9) * smoothstep(1.0, 0.5, r) * uFly;
          } else {
            float w = 1.0 - abs(vAt.x);
            light = uTint * w * w * pow(vAt.y, 1.6) * 0.8 * uFly;
          }
          if (vPart < 1.5) light *= uAim;
          gl_FragColor = vec4(light, 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }
}

export class Shooters {
  constructor(game) { Object.assign(this, { game, flying: [], stuck: [], rest: 0, sight: null, hands: new Map(), spare: {}, hot: 0 }); }

  // Nytt sted eller ny runde.
  reset() {
    for (const s of [...this.flying, ...this.stuck]) this.away(s);
    this.flying.length = this.stuck.length = this.rest = this.hot = 0;
    this.quench();
    for (const o of this.hands.values()) this.forget(o);
    this.hands.clear();
    if (this.sight) this.sight.mesh.visible = false;
  }

  forget(o) {
    this.untank(o);
    o.model.root.removeFromParent();
    o.model.dispose();
    if (o.form) o.mesh.geometry = o.form.whole;
  }

  // Et skudd som er brukt, legges til side til neste gang.
  away(s) {
    s.mesh.removeFromParent();
    if (s.target) this.game.targets = this.game.targets.filter((t) => t !== s.target);
    (this.spare[s.arm] ??= []).push(s.mesh);
  }

  // Våpenet i hendene på m.
  heldBy(m) {
    const arm = m.kind.throws;
    const had = this.hands.get(m);
    if (had?.figure === m.figure && had.arm === arm) return had;
    if (had) this.forget(had);
    const mesh = m.figure.meshes.find((o) => /spyd/i.test(o.name));
    const model = MAKE[arm]();
    model.root.visible = false;
    this.game.scene.add(model.root);
    if (arm === 'rakett' || arm === 'flamme') this.game.readyBazooka(); // røyken og ilden er de samme
    const o = { figure: m.figure, arm, how: WEAPONS[arm], model, mesh, form: mesh ? bareOf(mesh) : null, raise: 0, aims: 0, near: 0, kick: 0, gone: 0, blind: 0, left: 0, wait: 0, to: new THREE.Vector3(), tip: new THREE.Vector3() };
    if (o.form) mesh.geometry = o.form.bare;
    this.hands.set(m, o);
    return o;
  }

  // Kan den se den den er etter, uten at en av de andre står i veien? Steinen går over alt.
  clear(m, how, eye, others = true) {
    if (how.over) return true;
    const { x, z } = m.hunter;
    if (m.hunter.bane.wallsBetween(x, z, eye.x, eye.z)) return false;
    return !others || !this.inLane(m, at.set(x, 0, z), b.set(eye.x, 0, eye.z), how.lane, true);
  }

  // spare er at den som står helt inntil den som siktes på, ikke teller.
  inLane(m, from, to, lane, spare = false) {
    return this.game.monsters.find((o) => o !== m && o.root.visible && o.away <= 0 && o.sunk < 0.4 && o.tip === null && passes(from, to, c.set(o.hunter.x, from.y, o.hunter.z)) < lane * o.kind.size && !(spare && Math.hypot(o.hunter.x - to.x, o.hunter.z - to.z) < 0.9)) ?? null;
  }

  // Når flokken er flyttet og før bildet tegnes.
  update(delta) {
    const { game } = this;
    this.delta = delta;
    this.rest = Math.max(0, this.rest - delta);
    let aimer = null;
    for (const m of game.monsters) {
      let o = this.hands.get(m);
      if (o && !(m.kind.throws === o.arm && m.figure === o.figure)) { this.forget(o); this.hands.delete(m); o = null; } // den er blitt til en annen
      if (!m.kind.throws) continue;
      o ??= this.heldBy(m);
      this.think(delta, m, o);
      this.hold(delta, m, o);
      if (o.aims > 0) aimer = o;
    }
    this.fly(delta);
    this.scorch(delta);
    this.fire(delta);
    for (const s of [...this.stuck]) {
      s.left -= delta;
      s.mesh.scale.setScalar(s.big * Math.min(1, Math.max(0.01, s.left * 2.5)));
      if (s.left <= 0) { this.stuck = this.stuck.filter((o) => o !== s); this.away(s); }
    }
    this.show(delta, aimer);
  }

  // Står du i lavaen en av dem har kastet, tar den deg.
  scorch(delta) {
    const { game } = this;
    this.hot = this.lava && !game.laidDown && game.crowd.rocks.burns({ x: game.head.x, z: game.head.z }) ? this.hot + delta : 0;
    if (this.lava && (this.lava.left -= delta) < 0) this.lava = null;
    if (this.hot > BURNS) { this.hot = 0; game.flat('sjokk', 0.7); this.strikes(this.lava?.m); }
  }

  get wears() { return WEAPONS.plasma.weighs; }

  // Kula fra pistolen traff en av de andre på veien.
  meets(bolt, from) {
    const met = this.inLane(bolt.who, from, bolt.at, 0.42);
    if (!met || met.twin || bolt.ghost || bolt.at.y > met.root.position.y + 1.85 * met.kind.size) return false;
    met.voice.once('plasmatreff', 0.8);
    if (!met.kind.title && !met.blocks(from.x, from.z)) this.game.throwOff(met);
    return true;
  }

  // Det traff deg.
  strikes(m) {
    const { game } = this;
    if (!m || game.scare || game.trip) return;
    game.shudder(1, 320);
    game.taken(m, undefined);
  }

  think(delta, m, o) {
    const { game } = this;
    const { hunter } = m;
    const { how } = o;
    o.gone = Math.max(0, o.gone - delta);
    o.kick = Math.max(0, o.kick - delta * 3.2);
    const up = m.root.visible && m.sunk === 0 && m.away <= 0 && m.tip === null && !m.entry;
    const stop = (wait) => { if (o.aims || o.left) { hunter.held = false; m.reload = wait; } m.aims = o.aims = o.left = 0; o.burn = undefined; o.locked = false; };
    if (o.left && !m.twin && up && !(hunter.stun > 0)) { this.volley(delta, m, o); return; }
    if (!up || m.twin) { if (!m.twin) { stop(0); m.reload = between(FIRST); } else if (o.left) this.volley(delta, m, o); m.aims = o.aims; return; }
    const eye = m.prey?.eye ?? game.head;
    const far = Math.hypot(hunter.x - eye.x, hunter.z - eye.z);
    if (hunter.stun > 0 || m.frozen || game.skills.active('usynlig')) { stop(2.2); return; } // traff du den mens den siktet, må den begynne på nytt
    const seen = this.clear(m, how, eye, !o.aims);
    o.blind = seen ? 0 : o.blind + delta;
    if (!o.aims) {
      m.reload -= delta;
      if (m.reload > 0 || o.gone > 0 || !seen || far < how.near || far > how.far || hunter.state !== 'jager' || this.rest > 0) return;
      // Bare én sikter om gangen, og den begynner ikke mens noen slår eller mens du er ør.
      if (game.dazed > 0 || [...this.hands.values()].some((h) => h.aims > 0 || h.left > 0) || game.monsters.some((n) => n.windup > 0 && !n.twin)) return;
      if (how.sounds[2]) game.sound?.from(how.sounds[0], [hunter.x, 1.2, hunter.z], { level: 1, rate: how.sounds[1], reach: 5 }); else m.voice.once(how.sounds[0], 1, undefined, how.sounds[1]);
      if (!m.prey) game.advise(`skytter-${o.arm}`, how.says, 2.5);
      o.to.copy(eye);
    }
    o.aims += delta;
    m.aims = o.aims;
    const long = how.aims * rules().warning;
    hunter.held = true;
    const locked = long - o.aims < how.locks;
    if (locked && !o.locked) m.voice.once('klikk', 0.9, undefined, 0.6);
    o.locked = locked;
    if (!locked) o.to.copy(eye).setY(eye.y - (o.arm === 'plasma' ? 0.05 : 0.16));
    o.near = Math.min(1, o.aims / long);
    this.faces(delta, m, o);
    if (far < how.near * 0.6) { stop(1.5); return; } // du kom helt bort til den
    if (o.aims < long) return;
    this.rest = BETWEEN;
    m.reload = between(how.rests) * rules().pause;
    game.crowd.onThrow?.(m, o.to);
    this.release(m, o, false);
  }

  faces(delta, { hunter }, o) {
    const off = Math.atan2(o.to.x - hunter.x, o.to.z - hunter.z) - hunter.turn;
    hunter.turn += Math.atan2(Math.sin(off), Math.cos(off)) * Math.min(1, delta * 10);
  }

  // Skuddet går. ghost er at det bare vises, fordi det går etter en venn over nett.
  release(m, o, ghost) {
    Object.assign(o, { aims: 0, locked: false, ghost, left: o.how.shots ?? 1, wait: 0 });
    m.aims = 0;
    this.volley(0, m, o);
  }

  // Pistolen skyter flere ganger på rad, mot det samme stedet. Går du til siden, bommer alle.
  volley(delta, m, o) {
    if (o.how.burns) { this.blaze(delta, m, o); return; }
    this.faces(delta, m, o);
    o.wait -= delta;
    if (o.wait > 0) return;
    this.shoot(m, o);
    o.left--;
    o.wait = o.how.gap ?? 0;
    if (o.left > 0) return;
    o.gone = o.how.again;
    if (!m.twin) m.hunter.held = false;
  }

  shoot(m, o) {
    const { game } = this;
    const { arm, how, ghost } = o;
    o.kick = 1;
    const from = o.tip.clone();
    if (arm === 'plasma') {
      game.spark(from, 6);
      game.blaster.send(from, way.copy(o.to).sub(from), false, how.speed, 0.17, 0, { who: m, ghost, costs: true });
      m.voice.once('plasma', 1, undefined, 0.75);
      return;
    }
    const mesh = this.spare[arm]?.pop() ?? { bue: arrow, rakett: rocket, stein: boulder }[arm]();
    const big = (arm === 'stein' ? how.size : arm === 'rakett' ? 1.7 : how.size) * (arm === 'stein' ? m.kind.size : 1);
    mesh.scale.setScalar(big);
    mesh.visible = true;
    mesh.position.copy(from);
    const s = { arm, how, mesh, big, m, ghost, left: 4, flew: 0, back: false, speed: way.copy(o.to).sub(from).setLength(how.speed ?? 1).clone() };
    if (arm === 'bue') { s.speed.y += 0.5 * FALLS * o.to.distanceTo(from) / how.speed; game.sound?.from('kast', from.toArray(), { level: 0.9, rate: 1.7, reach: 6 }); }
    if (arm === 'rakett') {
      // Den kan skytes ned i lufta.
      if (!ghost) game.targets = [...game.targets, s.target = { position: mesh.position, radius: 0.3, hit: () => { s.shot = true; } }];
      game.sound?.from('bazooka', from.toArray(), { level: 0.9, rate: 0.85, reach: 6 });
      this.smoke(from, 5, 1);
    }
    if (arm === 'stein') {
      const { bane } = game;
      const floor = bane.groundAt?.(o.to.x, o.to.z) ?? 0;
      Object.assign(s, { from: from.clone(), goal: new THREE.Vector3(o.to.x, floor, o.to.z), left: how.flies * Math.max(1, rules().warning) });
      s.whole = s.left;
      if (!ghost) game.crowd.mark(s.goal.x, s.goal.z, how.wide, s.left, false, how.pool); // merket går også til vennene
      game.sound?.from('kast', from.toArray(), { level: 1, rate: 0.6, reach: 6 });
    }
    game.scene.add(mesh);
    this.flying.push(s);
    this.aimed(s);
  }

  // --- Flammekasteren ---

  // Ilden står ut i et par sekunder og følger deg sakte. Går du rundt den, kommer den ikke etter. Skjoldet og søylene stopper den.
  blaze(delta, m, o) {
    const { game } = this;
    const { how, ghost } = o;
    const { bane, kite } = game;
    if (o.burn === undefined) Object.assign(o, { burn: how.burns, heat: 0, held: 0, felt: 0, singed: new Set() });
    o.burn -= delta;
    const eye = m.prey?.eye ?? game.head;
    const { x, z } = m.hunter;
    // Siktet dreier, men ikke så fort som du kan gå.
    const now = Math.atan2(o.to.x - x, o.to.z - z);
    const off = Math.atan2(eye.x - x, eye.z - z) - now;
    const turned = now + THREE.MathUtils.clamp(Math.atan2(Math.sin(off), Math.cos(off)), -how.turns * delta, how.turns * delta);
    o.to.set(x + Math.sin(turned) * 4, THREE.MathUtils.damp(o.to.y, eye.y - 0.2, 2, delta), z + Math.cos(turned) * 4);
    this.faces(delta, m, o);
    // Hvor langt den kommer før noe står i veien.
    const from = o.tip.clone();
    const along = (o.along ?? way.copy(o.to).sub(from).normalize()).clone();
    let long = 0.4;
    while (long < how.reach && !bane.wallsBetween(from.x, from.z, from.x + along.x * long, from.z + along.z * long) && bane.isInside(from.x + along.x * long, from.z + along.z * long)) long += 0.3;
    const end = from.clone().addScaledVector(along, Math.min(long, how.reach));
    let blocked = false;
    if (!ghost && !m.prey && kite.stops(from, end, passes, 0.12)) {
      blocked = true;
      long = Math.min(long, from.distanceTo(kite.middle) + 0.1);
      if ((o.held -= delta) <= 0) {
        o.held = 0.8;
        if (game.shielded(kite.middle.clone(), how.weighs)) { this.end(m, o); game.throwOff(m); m.reload = Math.max(m.reload, 3); return; } // løftet akkurat i tide: ilden slår tilbake
      }
    }
    o.long = long;
    if (!ghost) {
      // Du kjenner varmen før den tar deg.
      const d = c.copy(game.head).setY(game.head.y - 0.25).sub(from);
      const out = d.dot(along);
      const in_ = !blocked && !m.prey && !game.laidDown && out > 0 && out < long && how.burns - o.burn > out / 14 && d.addScaledVector(along, -out).length() < 0.14 + 0.13 * out;
      o.heat = Math.max(0, o.heat + (in_ ? delta : -2 * delta));
      if (in_ && (o.felt -= delta) <= 0) { o.felt = 0.12; game.shudder(0.45, 90); }
      if (o.heat > SINGED) { this.end(m, o); game.flat('damp', 0.9); this.strikes(m); return; }
      // De andre som står i den, mister balansen.
      for (const n of game.monsters) {
        if (n === m || n.twin || o.singed.has(n) || !n.root.visible || n.away > 0 || n.sunk > 0.4 || n.tip !== null || n.kind.title) continue;
        const [dx, dz] = [n.hunter.x - from.x, n.hunter.z - from.z];
        const far = dx * along.x + dz * along.z;
        if (far < 0.3 || far > long || Math.abs(dx * along.z - dz * along.x) > 0.25 + 0.15 * far) continue;
        o.singed.add(n);
        game.spark(c.set(n.hunter.x, n.root.position.y + 1.1 * n.kind.size, n.hunter.z), 24);
        game.throwOff(n);
      }
    }
    if (o.burn <= 0) this.end(m, o, true);
  }

  // Den er tom. tired er at den må hente seg inn, og da står den åpen.
  end(m, o, tired = false) {
    this.quench(o);
    o.gone = o.how.again;
    if (m.twin) return;
    m.hunter.held = false;
    if (o.ghost || !o.long) return;
    const [x, z] = [o.tip.x + o.along.x * Math.min(3, 0.7 * o.long), o.tip.z + o.along.z * Math.min(3, 0.7 * o.long)];
    this.game.world?.arena?.crater(x, z, 0.9);
    if (tired) m.expose(o.how.open);
  }

  quench(o = null) { for (const h of o ? [o] : this.hands.values()) { h.left = 0; h.burn = undefined; } if (!o) { this.flame?.clear(); this.roar?.stop(); this.roar = null; if (this.glows) shared.uBlast.value.w = this.glows = 0; } }

  // Ilden slik den ser ut. Mens den sikter, er det bare en liten flamme som vokser.
  fire(delta) {
    let who = null;
    for (const o of this.hands.values()) if (o.how.burns && o.along && ((o.burn !== undefined && o.left) || o.aims > 0)) { who = o; if (o.left) break; }
    if (!who && !this.flame?.mesh.visible && !this.glows) return;
    const { game } = this;
    this.flame ??= new Flame(game.scene, { most: shared.uFine.value ? 76 : 44 });
    if (!this.flame.mesh.parent) game.scene.add(this.flame.mesh);
    const full = Boolean(who?.left);
    const power = who ? (full ? 1 : 0.06 + 0.2 * who.near) : 0;
    const floor = who ? game.bane.groundAt?.(who.tip.x, who.tip.z) ?? 0 : 0;
    this.flame.update(delta, who?.tip, who?.along, power, full ? who.how.reach * 0.9 : 0.5, floor, game.head, full ? who.long - 0.25 : Infinity);
    // Lyset på sanden og på alle rundt.
    const shines = full ? 0.42 + 0.05 * Math.sin(this.flame.time * 11) : who ? 0.05 * who.near : 0;
    this.glows = Math.max(0, THREE.MathUtils.damp(this.glows ?? 0, shines, full ? 9 : 5, delta) - 0.0004);
    if (who) this.warm = (this.warm ?? new THREE.Vector3()).copy(who.tip).addScaledVector(who.along, full ? 1.5 : 0.2).setY(floor + 1.1);
    if (this.warm) shared.uBlast.value.set(this.warm.x, this.warm.y, this.warm.z, this.glows);
    if (full && !this.roar) { this.roar = game.sound?.hold('flammekaster', who.tip.toArray(), { reach: 5 }) ?? null; game.sound?.from('bazooka', who.tip.toArray(), { level: 0.7, rate: 0.6, reach: 5 }); }
    if (full) this.roar?.set({ level: 1.5, rate: 1, at: who.tip.toArray() });
    else if (this.roar) { this.roar.stop(); this.roar = null; }
  }

  flammePose(o, m, { bones, k, ahead }) {
    const { figure: { meshes } } = m;
    const point = way.copy(o.to).addScaledVector(UP, o.left ? 0.05 * Math.sin(m.time * 37) : 0).clone();
    o.along = aimGun(meshes[0], bones, point, k, ahead, o.tip, o.tank ??= new THREE.Vector3());
    if (m.twin || m.sunk > 0.2 || m.away > 0) { this.untank(o); return; }
    if (o.target) return;
    // Tanken er det svake punktet. Går den i lufta, tar den med seg alle som står nær.
    this.game.targets = [...this.game.targets, o.target = { position: o.tank, radius: 0.15 * m.kind.size, hit: () => this.bursts(m, o) }];
  }

  untank(o) { if (o.target) this.game.targets = this.game.targets.filter((t) => t !== o.target); o.target = null; }

  bursts(m, o) {
    if (!o.target) return;
    const { game } = this;
    const p = o.tank.clone();
    this.untank(o);
    this.end(m, o);
    const { launcher: own, bane } = game;
    if (own) { own.blasts.burst(p, 1.7, false, bane.groundAt?.(p.x, p.z) ?? 0); own.lent = 3; }
    this.smoke(p, 7, 2);
    game.world?.arena?.crater(p.x, p.z, 1.3);
    game.world?.arena?.react?.('stor');
    m.health = Math.min(m.health, 0.5);
    game.explode(p);
  }

  // En venn over nett har den etter seg. Her vises bare skuddet.
  copy(m, to) {
    if (!m.kind.throws) return;
    const o = this.heldBy(m);
    if (o.gone > 0 || o.left > 0) return;
    o.to.copy(to);
    this.release(m, o, true);
  }

  aimed(s) { if (s.arm === 'stein') s.mesh.rotation.x += 0.12; else points(s.mesh.quaternion, way.copy(s.speed).normalize()); }

  smoke(p, n, wide) {
    const { launcher: own } = this.game;
    if (!own) return;
    own.lent = 2.5;
    for (let i = 0; i < n; i++) own.puffs.puff(p.x + (Math.random() - 0.5) * 0.2 * wide, p.y, p.z + (Math.random() - 0.5) * 0.2 * wide, 0.5 * wide, 1 + 0.4 * Math.random(), (Math.random() - 0.5) * wide, 0.3 + 0.4 * Math.random(), (Math.random() - 0.5) * wide);
  }

  // --- Armene. Etter at figuren er flyttet ---

  hold(delta, m, o) {
    const { figure: { bones, meshes }, hunter } = m;
    const { model: { root }, arm } = o;
    const shown = Boolean(meshes[0]?.visible) && m.root.visible && m.sunk < 0.9;
    root.visible = shown;
    if (!shown) { this.untank(o); return; }
    const busy = o.aims > 0 || o.left > 0 || o.kick > 0;
    o.raise += ((busy ? 1 : 0) - o.raise) * (1 - Math.exp(-(busy ? 7 : 4) * delta));
    m.root.updateWorldMatrix(true, true);
    const s = m.root.scale.y * (m.kind.size ?? 1) / (m.root.scale.y || 1);
    const k = ease(Math.min(1, o.raise));
    const shoulder = bones.OverarmR.getWorldPosition(at).clone();
    const ahead = b.set(Math.sin(hunter.turn), 0, Math.cos(hunter.turn)).clone();
    const out = side.set(-Math.cos(hunter.turn), 0, Math.sin(hunter.turn)).clone(); // ut til høyre for den
    const to = busy || o.raise > 0.3 ? way.copy(o.to).sub(shoulder).normalize().clone() : ahead.clone();
    if (m.tip !== null) { this.lies(o, m, s); return; } // den faller, og våpenet er med i hånden
    o.fell = null;
    this[`${arm}Pose`](o, m, { bones, s, k, shoulder, ahead, out, to });
    root.updateMatrixWorld(true);
  }

  // Den som faller, mister våpenet. Det velter ned i sanden og synker sammen med den.
  lies(o, m, s) {
    const { root } = o.model;
    if (o.arm === 'flamme') { this.untank(o); return; }
    if (o.arm === 'stein') { root.visible = false; return; }
    o.fell ??= { at: root.position.clone(), turn: root.quaternion.clone(), age: 0, flat: points(new THREE.Quaternion(), way.copy(AHEAD).applyQuaternion(root.quaternion).setY(0.02).normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(AHEAD, o.arm === 'rakett' ? 0.4 : 1.5)) };
    const { at: was, turn: had, flat } = o.fell;
    o.fell.age += this.delta;
    const k = Math.min(1, o.fell.age / 0.55);
    const floor = (this.game.bane.groundAt?.(was.x, was.z) ?? 0) + (o.arm === 'rakett' ? 0.02 : 0.05) * s;
    root.position.set(was.x + 0.25 * k * s, THREE.MathUtils.lerp(was.y, floor, k * k) - 0.5 * m.sunk, was.z);
    root.quaternion.copy(had).slerp(flat, k);
    root.visible = m.sunk < 0.6;
  }

  buePose(o, m, { bones, s, k, ahead, out, to }) {
    const { model } = o;
    const { root } = model;
    // Den står med siden til når den sikter, som en bueskytter.
    if (k > 0.02 && bones.Rygg) {
      const kept = bones.Hode?.getWorldQuaternion(face).clone();
      setWorld(bones.Rygg, bones.Rygg.getWorldQuaternion(turn).premultiply(new THREE.Quaternion().setFromAxisAngle(UP, -0.85 * k)));
      if (kept) setWorld(bones.Hode, kept);
      m.root.updateWorldMatrix(true, true);
    }
    const big = o.how.size * s;
    const left = bones.OverarmL.getWorldPosition(c).clone();
    // Venstre arm holder buen rett fram. I ro henger den ned ved siden.
    const spot = left.clone().addScaledVector(to, 0.52 * s).addScaledVector(UP, -0.02 * s);
    const calm = left.clone().addScaledVector(ahead, 0.3 * s).addScaledVector(out, -0.12 * s).addScaledVector(UP, -0.34 * s);
    spot.lerpVectors(calm, spot, k);
    elbow.copy(out).multiplyScalar(-0.5).addScaledVector(UP, -0.7).normalize();
    bendArm(bones, 'L', { position: spot.clone(), direction: way.copy(to).lerp(UP, 0.15).normalize().clone(), elbow: elbow.clone() }, m.hunter.turn);
    m.root.updateWorldMatrix(true, true);
    bones.HåndL.getWorldPosition(root.position).addScaledVector(to, 0.05 * s);
    points(turn, way.copy(ahead).addScaledVector(UP, -0.75).addScaledVector(out, 0.25).normalize());
    points(face, way.copy(o.to).sub(root.position).normalize());
    root.quaternion.copy(turn).slerp(face, k);
    root.rotateZ(-0.18 - 0.5 * (1 - k));
    root.scale.setScalar(big);
    // Strengen dras mens den sikter, og er framme igjen med en gang den slippes.
    const pull = o.aims > 0 ? ease(Math.min(1, Math.max(0, (o.near - 0.12) / 0.55))) : 0;
    o.drawn = o.aims > 0 ? pull : Math.max(0, (o.drawn ?? 0) - 0.4);
    const shiver = o.aims > 0 && o.near > 0.6 ? 0.012 * Math.sin(m.time * 31) : 0;
    model.pose(o.drawn + shiver, o.gone <= 0.45);
    root.updateMatrixWorld(true);
    // Høyre hånd tar pila på strengen.
    const string = c.set(0.01, 0.05, REST + LONGEST * o.drawn + 0.02).applyMatrix4(root.matrixWorld).clone();
    const rest = bones.HåndR.getWorldPosition(hand).clone();
    const reach = o.gone > 0.45 ? bones.OverarmR.getWorldPosition(way).clone().addScaledVector(UP, 0.18 * s).addScaledVector(ahead, -0.12 * s) : string; // etter skuddet henter den en ny i koggeret
    o.grab = (o.grab ?? 0) + (((o.gone > 0 || o.aims > 0) ? 1 : 0) - (o.grab ?? 0)) * 0.22;
    (o.fetch ??= reach.clone()).lerp(reach, o.aims > 0 ? 0.5 : 0.2);
    elbow.copy(out).multiplyScalar(0.8).addScaledVector(UP, 0.25).addScaledVector(to, -0.5).normalize();
    bendArm(bones, 'R', { position: rest.lerp(o.fetch, o.grab), direction: way.copy(to).clone(), elbow: elbow.clone() }, m.hunter.turn);
    o.tip.set(0.012, 0.05, -0.3).applyMatrix4(root.matrixWorld);
  }

  plasmaPose(o, m, { bones, s, k, shoulder, ahead, out, to }) {
    const { root, charge } = o.model;
    const low = 0.62 * (1 - k);
    const point = way.copy(to).addScaledVector(UP, -low + 0.22 * o.kick * k).normalize().clone();
    const spot = shoulder.clone().addScaledVector(point, (0.5 - 0.09 * o.kick) * s).addScaledVector(out, -0.06 * s * k).addScaledVector(UP, 0.03 * s * k);
    elbow.copy(out).multiplyScalar(0.7).addScaledVector(UP, -0.8).normalize();
    bendArm(bones, 'R', { position: spot, direction: point.clone(), elbow: elbow.clone() }, m.hunter.turn);
    m.root.updateWorldMatrix(true, true);
    bones.HåndR.getWorldPosition(root.position).addScaledVector(point, 0.05 * s);
    points(root.quaternion, point);
    root.scale.setScalar(o.how.size * s);
    root.updateMatrixWorld(true);
    if (k > 0.05) { // den andre hånden støtter under
      elbow.copy(out).multiplyScalar(-0.6).addScaledVector(UP, -0.8).normalize();
      const under = c.set(-0.02, -0.02, -0.09).applyMatrix4(root.matrixWorld).clone();
      bendArm(bones, 'L', { position: bones.HåndL.getWorldPosition(hand).clone().lerp(under, k), direction: point.clone(), elbow: elbow.clone() }, m.hunter.turn);
    }
    charge(o.aims > 0 ? o.near : 0, o.kick, m.time);
    o.tip.set(0, 0.03, -0.36).applyMatrix4(root.matrixWorld);
  }

  rakettPose(o, m, { bones, s, k, shoulder, ahead, out, to }) {
    const { root } = o.model;
    // Røret ligger på skulderen. I ro peker det opp.
    const point = way.copy(ahead).multiplyScalar(0.8).addScaledVector(UP, 0.6).normalize().lerp(to, k).addScaledVector(UP, 0.16 * o.kick).normalize().clone();
    const big = o.how.size * s;
    const pad = shoulder.clone().addScaledVector(out, 0.07 * s).addScaledVector(UP, 0.03 * s);
    points(root.quaternion, point);
    root.scale.setScalar(big);
    root.position.copy(pad).sub(c.set(0, 0.03, 0.2 - 0.14 * o.kick).multiplyScalar(big).applyQuaternion(root.quaternion));
    root.updateMatrixWorld(true);
    const grip = c.set(0, 0.0, 0).applyMatrix4(root.matrixWorld).clone();
    const front = b.set(0, 0.0, -0.24).applyMatrix4(root.matrixWorld).clone();
    elbow.copy(out).multiplyScalar(0.7).addScaledVector(UP, -0.8).normalize();
    bendArm(bones, 'R', { position: grip, direction: way.copy(point).addScaledVector(UP, 0.4).normalize().clone(), elbow: elbow.clone() }, m.hunter.turn, 1, true); // armene er korte, så de strekkes uten å bli tykkere
    elbow.copy(out).multiplyScalar(-0.7).addScaledVector(UP, -0.8).normalize();
    bendArm(bones, 'L', { position: front, direction: way.copy(point).addScaledVector(UP, 0.4).normalize().clone(), elbow: elbow.clone() }, m.hunter.turn, 1, true);
    o.tip.set(0, 0.13, -0.72).applyMatrix4(root.matrixWorld);
  }

  // Begge hendene graver opp en klump av lava, løfter den over hodet og slenger den.
  steinPose(o, m, { bones, s, k, ahead, out }) {
    const { root } = o.model;
    const has = o.aims > 0 ? Math.min(1, o.near * 2.6) : 0;
    root.visible = has > 0.02;
    if (k < 0.02) return;
    const chest = bones.Bryst.getWorldPosition(c).clone();
    const swing = o.aims > 0 ? 0 : 1 - Math.max(0, o.kick * 1.3 - 0.3);
    const up = o.aims > 0 ? ease(Math.min(1, Math.max(0, (o.near - 0.2) / 0.45))) : 1;
    // Fra lavt foran, opp bak hodet, og fram når den kaster.
    const low = chest.clone().addScaledVector(ahead, 0.6 * s).addScaledVector(UP, -0.5 * s);
    const high = chest.clone().addScaledVector(ahead, (0.02 - 0.14 * (o.near > 0.75 ? 1 : 0)) * s).addScaledVector(UP, 0.86 * s);
    const flung = chest.clone().addScaledVector(ahead, 0.75 * s).addScaledVector(UP, 0.12 * s);
    const middle = o.aims > 0 ? low.lerp(high, up).addScaledVector(ahead, 0.32 * s * Math.sin(Math.PI * up)) : high.lerp(flung, ease(swing));
    middle.x += o.aims > 0 ? 0.008 * Math.sin(m.time * 27) : 0;
    const wide = o.how.size * s * 0.85;
    for (const [name, sign] of [['R', 1], ['L', -1]]) {
      const palm = middle.clone().addScaledVector(out, sign * wide);
      const now = bones[`Hånd${name}`].getWorldPosition(hand).clone().lerp(palm, k);
      elbow.copy(out).multiplyScalar(sign).addScaledVector(UP, -0.2).normalize();
      bendArm(bones, name, { position: now, direction: way.copy(UP).addScaledVector(out, -0.5 * sign).addScaledVector(ahead, 0.4).normalize().clone(), elbow: elbow.clone() }, m.hunter.turn);
    }
    root.position.copy(middle);
    root.rotation.set(m.time * 0.3, 1, 0.4);
    root.scale.setScalar(o.how.size * s * (0.3 + 0.7 * has));
    o.tip.copy(middle);
  }

  // --- Det som flyr ---

  fly(delta) {
    const { game } = this;
    const { head, bane } = game;
    for (const s of [...this.flying]) {
      if (!this.flying.includes(s)) continue;
      s.left -= delta;
      s.flew += delta;
      const { mesh, how, speed, m } = s;
      const from = mesh.position.clone();
      if (s.arm === 'stein') { this.lob(delta, s); continue; }
      if (s.arm === 'bue') speed.y -= FALLS * delta;
      if (s.arm === 'rakett') {
        // Den svinger litt etter deg, men ikke så fort at du ikke kommer unna.
        const goal = s.back ? c.set(m.hunter.x, m.root.position.y + 0.9 * m.kind.size, m.hunter.z) : c.copy(head).setY(head.y - 0.25);
        if (s.flew > 0.25) {
          way.copy(goal).sub(from).normalize();
          const angle = speed.angleTo(way);
          const step = how.turns * (s.back ? 6 : 1) * delta;
          if (angle > 0.01 && (s.back || angle < 1.3)) speed.applyAxisAngle(b.crossVectors(speed, way).normalize(), Math.min(angle, step));
        }
        speed.setLength(how.speed * (s.back ? 2 : Math.min(1.15, 0.55 + s.flew)));
        if ((s.puff = (s.puff ?? 0) - delta) < 0) { s.puff = 0.05; this.smoke(from, 1, 0.8); }
      }
      mesh.position.addScaledVector(speed, delta);
      this.aimed(s);
      const now = mesh.position;
      const big = s.arm === 'rakett' ? 0.14 : 0.05;
      if (s.shot) { this.bang(s, now); continue; }
      const gone = () => { this.flying = this.flying.filter((o) => o !== s); };
      if (!s.ghost && !s.back) {
        if (game.sword.swinging && game.sword.root.visible && game.sword.distance(now) < 0.42 + big) {
          game.marks.mark('parert', now.clone(), { big: 1.2 });
          game.shudder(1, 140, 'R');
          game.flat('avvæpnet', 0.8);
          game.spark(now, 26);
          if (s.arm === 'rakett') { this.back(s); continue; } // en rakett kan slås tilbake som en ball
          gone(); this.away(s);
          continue;
        }
        if (game.kite.stops(from, now, passes, big)) {
          mesh.position.copy(from);
          const clean = game.shielded(now.clone(), how.weighs);
          if (clean) this.back(s);
          else if (s.arm === 'rakett') this.bang(s, from, true);
          else { gone(); this.away(s); }
          continue;
        }
        if (passes(from, now, head) < how.hits || passes(from, now, c.set(head.x, head.y - 0.32, head.z)) < how.hits) {
          game.spark(now, 30);
          if (s.arm === 'rakett') this.bang(s, now); else { gone(); this.away(s); game.flat('nedslag', 0.9); this.strikes(m); }
          continue;
        }
      }
      // En av de andre kom i veien, eller den som skjøt, får sitt eget skudd igjen.
      const met = s.flew > 0.05 || s.back ? this.inLane(s.back ? null : m, from, now, 0.42) : null;
      if (met && !met.twin && !s.ghost && met.kind.size * 1.85 > now.y - met.root.position.y) {
        if (s.arm === 'rakett') { this.bang(s, now); continue; }
        met.voice.once('slag', 1);
        if (s.back) game.thump(now, 0.3, 3, new Set());
        else { game.spark(now, 24); if (!met.kind.title && !met.blocks(from.x, from.z)) game.throwOff(met); }
        gone(); this.away(s);
        continue;
      }
      const floor = (bane.groundAt?.(now.x, now.z) ?? 0) + 0.03;
      const wall = bane.wallsBetween(from.x, from.z, now.x, now.z) || !bane.isInside(now.x, now.z);
      if (!wall && now.y >= floor && s.left > 0) continue;
      if (s.arm === 'rakett') { mesh.position.copy(from); this.bang(s, from); continue; }
      // Pila blir stående og dirre litt.
      gone();
      game.spark(from, wall ? 14 : 5);
      game.hitVoice(from)?.once('dunk', 0.6, undefined, 1.6);
      if (!wall) game.crowd.onDust({ x: now.x, z: now.z }, 0.3);
      if (s.left <= 0) { this.away(s); continue; }
      s.left = LIES;
      this.stuck.push(s);
      if (this.stuck.length > MOST) this.away(this.stuck.shift());
    }
  }

  // Tilbake dit det kom fra.
  back(s) {
    const { m, mesh } = s;
    Object.assign(s, { back: true, left: 3, flew: 0 });
    const alive = m.away <= 0 && m.tip === null;
    if (alive) s.speed.set(m.hunter.x, m.root.position.y + 1.0 * m.kind.size, m.hunter.z).sub(mesh.position); else s.speed.negate();
    s.speed.setLength(s.how.speed * (s.arm === 'rakett' ? 2 : 1));
    if (s.arm === 'bue') s.speed.y += 0.3;
    if (s.target) { this.game.targets = this.game.targets.filter((t) => t !== s.target); s.target = null; }
  }

  // Raketten smeller. Alle som står nær får det, også de andre fiendene. Bak en søyle eller et skjold er du trygg.
  bang(s, where, blocked = false) {
    const { game } = this;
    const p = where.clone();
    this.flying = this.flying.filter((o) => o !== s);
    this.away(s);
    const { launcher: own, bane, head } = game;
    if (own) { own.blasts.burst(p, 1.9, false, bane.groundAt?.(p.x, p.z) ?? 0); own.lent = 3; }
    this.smoke(p, 7, 2.2);
    game.world?.arena?.crater(p.x, p.z, 1.4);
    if (s.ghost) { game.sound?.from('eksplosjon', p.toArray(), { level: 2, reach: 7 }); return; }
    game.explode(p);
    const gap = Math.hypot(p.x - head.x, p.z - head.z);
    if (blocked || s.back || s.shot || gap > s.how.wide || bane.wallsBetween(p.x, p.z, head.x, head.z)) return;
    if (game.kite.stops(p, head, passes, 0.1)) { game.shielded(game.kite.middle.clone(), 2); return; }
    this.strikes(s.m);
  }

  // Steinen går i en høy bue og lander der merket er.
  lob(delta, s) {
    const { game } = this;
    const { mesh, from, goal, how, m } = s;
    const k = Math.min(1, 1 - s.left / s.whole);
    mesh.position.lerpVectors(from, goal, k);
    mesh.position.y += (2.6 + 0.16 * from.distanceTo(goal)) * 4 * k * (1 - k);
    s.speed.copy(goal).sub(from).setY(4 * (1 - 2 * k)).setLength(6);
    mesh.rotation.x += 5 * delta;
    mesh.rotation.z += 2 * delta;
    if (s.left > 0) return;
    this.flying = this.flying.filter((o) => o !== s);
    this.away(s);
    game.crowd.onDust({ x: goal.x, z: goal.z }, 1);
    game.spark(goal.clone().setY(goal.y + 0.15), 40);
    game.sound?.from('sandbrudd', [goal.x, 0.3, goal.z], { level: 1.1, rate: 1.2, reach: 5 });
    if (s.ghost) return;
    this.lava = { m, left: how.pool };
    const { head } = game;
    const gap = Math.hypot(goal.x - head.x, goal.z - head.z);
    game.shudder(Math.max(0, 1 - gap / 6), 240);
    for (const o of game.monsters) {
      if (o === m || o.twin || !o.root.visible || o.away > 0 || o.sunk > 0.4 || o.kind.title || Math.hypot(o.hunter.x - goal.x, o.hunter.z - goal.z) > how.wide * 0.9) continue;
      game.throwOff(o);
    }
    if (gap < how.wide * 0.85) { game.flat('nedslag', 0.9); this.strikes(m); }
  }

  show(delta, aimer) {
    const t = this.flying.at(-1);
    if (!aimer && !t) { if (this.sight) this.sight.mesh.visible = false; return; }
    this.sight ??= new Sight(this.game.scene);
    const { mesh, uniforms: u } = this.sight;
    if (!mesh.parent) this.game.scene.add(mesh);
    mesh.visible = true;
    u.uTime.value += delta;
    u.uOn.value = aimer ? Math.min(1, 0.02 + aimer.near) : 0;
    u.uLock.value = THREE.MathUtils.damp(u.uLock.value, aimer?.locked ? 1 : 0, 18, delta);
    if (aimer) {
      u.uAim.value.setRGB(...aimer.how.glow);
      u.uTip.value.copy(aimer.tip);
      const { bane } = this.game;
      const floor = (x, z) => (bane.groundAt?.(x, z) ?? 0) + 0.035;
      const { x, z } = aimer.figure.spot ?? aimer.tip;
      way.set(aimer.to.x - x, 0, aimer.to.z - z);
      const far = way.length();
      way.normalize();
      // Står det en søyle i veien, stopper streken der. Steinen går over.
      let end = 0.6;
      while (end < far - 0.35 && (aimer.how.over || !bane.wallsBetween(x, z, x + way.x * end, z + way.z * end))) end += 0.25;
      const [ex, ez] = [x + way.x * end, z + way.z * end];
      u.uFrom.value.set(x, floor(x, z), z);
      u.uTo.value.set(ex, floor(ex, ez), ez);
    }
    u.uFly.value = t ? (t.arm === 'bue' ? 0.5 : 1) : 0;
    if (t) {
      way.copy(t.speed).normalize();
      const tail = t.arm === 'rakett' ? -0.32 : t.arm === 'bue' ? 0.42 : 0;
      u.uHead.value.copy(t.mesh.position).addScaledVector(way, tail);
      u.uTail.value.copy(t.mesh.position).addScaledVector(way, tail - Math.min(t.arm === 'bue' ? 2.6 : 1.3, 0.2 + t.flew * 6));
      u.uTint.value.setRGB(...t.how.tail);
    }
  }

  // En som blir felt, slutter å sikte.
  fell(m) {
    const o = this.hands.get(m);
    if (!o) return;
    o.aims = o.left = m.aims = 0;
    o.burn = undefined;
    this.untank(o);
  }

  // Et sted langt nok unna, der den ser deg. Svarer med stedet.
  place(m, player) {
    const { hunter } = m;
    const o = this.hands.get(m);
    const { keeps, over } = WEAPONS[m.kind.throws];
    const [dx, dz] = [hunter.x - player.x, hunter.z - player.z];
    const far = Math.hypot(dx, dz);
    // Produsenten kan ha satt den på et bestemt sted. Der blir den til du kommer nær, eller til den ikke ser deg derfra. Se verden/tvarena.js.
    if (m.post && far < POST) m.post = null;
    if (m.post) {
      const { post } = m;
      post.lost = over || !hunter.bane.wallsBetween(post.x, post.z, player.x, player.z) ? 0 : post.lost || performance.now();
      if (post.lost && performance.now() - post.lost > HOLDS) m.post = null;
      else if (hunter.clear(post.x, post.z) && Math.hypot(post.x - player.x, post.z - player.z) < WEAPONS[m.kind.throws].far) return { x: post.x, z: post.z };
    }
    if (far > keeps[2] - 0.8 && far < keeps[0] + 1.5 && !((o?.blind ?? 0) > STALE)) return { x: hunter.x, z: hunter.z };
    if (m.spot && (m.spotted ?? 0) > performance.now() && hunter.clear(m.spot.x, m.spot.z)) return m.spot;
    const now = Math.atan2(dx, dz);
    let best = null;
    for (const keep of keeps) for (let i = 0; i <= 8; i++) for (const s of i ? [-1, 1] : [1]) {
      const a = now + s * i * STEP;
      const p = { x: player.x + Math.sin(a) * keep, z: player.z + Math.cos(a) * keep };
      if (!hunter.bane.isInside(p.x, p.z) || !hunter.clear(p.x, p.z) || (!over && hunter.bane.wallsBetween(p.x, p.z, player.x, player.z))) continue;
      const cost = i * 0.6 + (keeps[0] - keep) * 0.5 + Math.random() * 0.3;
      if (!best || cost < best.cost) best = { ...p, cost };
    }
    m.spot = best;
    m.spotted = performance.now() + 1500;
    return best ?? { x: hunter.x, z: hunter.z };
  }
}
