// Spydkasteren i arenaen: den holder avstand, sikter så du ser det, og kaster. Søylene, skjoldet og andre fiender som kommer i veien, stopper spydet, og så er det ditt.
// Kroppen er vaktens. Spydet er skilt ut fra figuren og tegnes for seg, så det kan ligge i hånden, fly og bli liggende. Det som ligger, tas opp og kastes i duell.js.
import * as THREE from 'three';
import { litMaterial } from './figur.js';
import { bendArm } from './kropp.js';
import { passes } from './blaster.js';
import { rules } from '../verden/nivaa.js';

export const THROW = {
  first: [1.6, 2.6],  // sekunder fra den er oppe til den sikter første gang
  aims: 1.5,          // så lenge sikter den
  locks: 0.3,         // så lenge før kastet følger den deg ikke lenger. Da kan du hoppe til siden
  rests: [4.2, 5.6],  // og så lenge venter den etterpå
  between: 1.6,       // sekunder mellom to spyd, også når de er to
  near: 2.8,          // står du nærmere enn dette, får den ikke kastet
  far: 13,
  speed: 10,          // meter i sekundet
  hits: 0.26,         // så nær hodet eller brystet må det gå
  weighs: 2,          // så mye teller det på skjoldet
};
const [DRAWS, SWINGS] = [1.3, 0.16];   // sekunder etter kastet før den har et nytt, og så lang tid tar selve kastet
const [KEEPS, STEP, STALE] = [[9, 7.5, 6], 0.35, 2.2]; // meter fra deg den helst står, hvor mye den flytter seg om gangen i radianer, og hvor lenge den venter bak en søyle før den går et annet sted
const LANE = 0.55;                      // så mye plass trenger spydet forbi de andre
const DROP = 0.9;                       // så mye faller det i lufta, i meter i sekundet i andre
const [at, way, side, elbow, hand, b, c] = Array.from({ length: 7 }, () => new THREE.Vector3());
const [turn, face, size] = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Vector3()];
const [UP, AHEAD] = [new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)];
const between = ([a, z]) => a + Math.random() * (z - a);
const ease = (k) => k * k * (3 - 2 * k);

// Spydet som egen form, midt i og med odden mot pluss z, og resten av det som sitter i samme form. grip er hvor det ligger i knokkelen for hånden.
const forms = new WeakMap();
function splitOf(mesh) {
  const whole = mesh.userData.whole ??= mesh.geometry;
  if (forms.has(whole)) return forms.get(whole);
  const { index, attributes } = whole;
  const bone = mesh.skeleton.bones.findIndex((o) => o.name === 'HåndR');
  const [own, rest] = [[], []];
  for (let i = 0; i < index.count; i += 3) {
    const three = [0, 1, 2].map((k) => index.getX(i + k));
    (attributes.skinIndex.getX(three[0]) === bone ? own : rest).push(...three);
  }
  const bare = new THREE.BufferGeometry().setIndex(rest);
  for (const [name, points] of Object.entries(attributes)) bare.setAttribute(name, points);
  Object.assign(bare, { boundingSphere: whole.boundingSphere, boundingBox: whole.boundingBox });
  const spear = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'uv', 'color', 'lag']) {
    const old = attributes[name];
    if (!old) continue;
    const out = new Float32Array(own.length * old.itemSize);
    own.forEach((k, i) => { for (let n = 0; n < old.itemSize; n++) out[i * old.itemSize + n] = old.getComponent(k, n); });
    spear.setAttribute(name, new THREE.BufferAttribute(out, old.itemSize));
  }
  spear.applyMatrix4(mesh.bindMatrix).applyMatrix4(mesh.skeleton.boneInverses[bone]);
  const p = spear.attributes.position;
  const middle = new THREE.Box3().setFromBufferAttribute(p).getCenter(new THREE.Vector3());
  const tip = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) if (c.fromBufferAttribute(p, i).lengthSq() > tip.lengthSq()) tip.copy(c); // odden er lengst fra hånden
  const long = tip.distanceTo(middle);
  const lies = new THREE.Quaternion().setFromUnitVectors(AHEAD, tip.sub(middle).normalize());
  spear.translate(-middle.x, -middle.y, -middle.z).applyQuaternion(lies.clone().invert());
  const form = { whole, bare, spear, middle, lies, long, ahead: middle.dot(b.copy(AHEAD).applyQuaternion(lies)) };
  forms.set(whole, form);
  return form;
}

// Fire ting i ett kall: glørne i sanden fra den som sikter og til deg, glimtet i odden, lyset etter spydet som flyr, og gløden på det.
class Sight {
  constructor(scene) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 1, 2, 3].flatMap((k) => [-1, 0, k, 1, 0, k, 1, 1, k, -1, 1, k])), 3));
    g.setIndex([0, 1, 2, 3].flatMap((k) => [0, 1, 2, 0, 2, 3].map((i) => i + 4 * k)));
    this.uniforms = { uTime: { value: 0 }, uFrom: { value: new THREE.Vector3() }, uTo: { value: new THREE.Vector3() }, uTip: { value: new THREE.Vector3() }, uOn: { value: 0 }, uLock: { value: 0 }, uHead: { value: new THREE.Vector3() }, uTail: { value: new THREE.Vector3() }, uFly: { value: 0 }, uTint: { value: new THREE.Color() } };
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
        uniform float uTime, uOn, uLock, uFly; uniform vec3 uTint; varying vec2 vAt; varying float vPart, vLong;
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

export class Throwers {
  constructor(game) { Object.assign(this, { game, flying: [], rest: 0, sight: null, hands: new Map() }); }

  // Nytt sted eller ny runde.
  reset() {
    for (const s of this.flying) this.game.loose.drop(s);
    this.flying.length = this.rest = 0;
    for (const o of this.hands.values()) this.forget(o);
    this.hands.clear();
    if (this.sight) this.sight.mesh.visible = false;
  }

  forget(o) { o.spear.removeFromParent(); o.spear.material.dispose(); }

  // Spydet i hånden til m. Det får det samme lyset som figuren.
  heldBy(m) {
    const had = this.hands.get(m);
    if (had?.figure === m.figure) return had;
    if (had) this.forget(had);
    const mesh = m.figure.meshes.find((o) => /spyd/i.test(o.name));
    if (!mesh) return null;
    const form = splitOf(mesh);
    const spear = new THREE.Mesh(form.spear, this.steel(m.figure, mesh, form));
    this.game.scene.add(spear);
    const o = { figure: m.figure, mesh, form, spear, raise: 0, aims: 0, swing: 0, gone: 0, blind: 0, to: new THREE.Vector3() };
    this.hands.set(m, o);
    return o;
  }

  steel({ uniforms }, mesh, form) {
    const own = { ...uniforms, uCut: { value: 0 }, uFront: { value: 0 }, uAura: { value: new THREE.Vector3() }, uFade: { value: 0 } };
    const m = litMaterial(mesh.userData.original, own, null, form.spear.attributes.lag ? mesh.userData.kin ?? null : null);
    // Da kan duell.js få det til å lyse på gulvet og løse seg opp. Stålet skal fortsatt se ut som stål, så lyset er dempet.
    const soft = { set: (r, g, b) => own.uAura.value.set(0.16 * r, 0.16 * g, 0.16 * b) };
    m.uniforms = { uAura: { value: soft }, uFade: own.uFade };
    m.userData.own = own;
    return m;
  }

  // Lyset i spydet og hvor mye av det som er løst opp.
  tint(spear, red, fade) {
    const { uAura, uFade } = spear.material.userData.own;
    uAura.value.set(red, 0.3 * red, 0.05 * red);
    uFade.value = fade;
  }

  // Kan den se den den er etter, uten at en av de andre står i veien?
  clear(m, eye, others = true) {
    const { x, z } = m.hunter;
    if (m.hunter.bane.wallsBetween(x, z, eye.x, eye.z)) return false;
    return !others || !this.inLane(m, at.set(x, 0, z), b.set(eye.x, 0, eye.z), true);
  }

  // spare er at den som står helt inntil den som siktes på, ikke teller.
  inLane(m, from, to, spare = false) {
    return this.game.monsters.find((o) => o !== m && o.root.visible && o.away <= 0 && o.sunk < 0.4 && o.tip === null && passes(from, to, c.set(o.hunter.x, from.y, o.hunter.z)) < LANE * o.kind.size && !(spare && Math.hypot(o.hunter.x - to.x, o.hunter.z - to.z) < 0.9)) ?? null;
  }

  // Når flokken er flyttet og før bildet tegnes.
  update(delta) {
    const { game } = this;
    this.rest = Math.max(0, this.rest - delta);
    let aimer = null;
    for (const m of game.monsters) {
      const o = m.kind.throws ? this.heldBy(m) : this.hands.get(m);
      if (!o) continue;
      const own = m.kind.throws && m.figure === o.figure;
      if (o.mesh.geometry !== (own ? o.form.bare : o.form.whole)) o.mesh.geometry = own ? o.form.bare : o.form.whole; // vakten bruker den samme figuren
      if (!own) { o.spear.visible = false; o.aims = 0; continue; }
      this.think(delta, m, o);
      this.hold(delta, m, o);
      if (o.aims > 0) aimer = o;
    }
    this.fly(delta);
    this.show(delta, aimer);
  }

  think(delta, m, o) {
    const { game } = this;
    const { hunter } = m;
    o.gone = Math.max(0, o.gone - delta);
    o.swing = Math.max(0, o.swing - delta);
    const up = m.root.visible && m.sunk === 0 && m.away <= 0 && m.tip === null && !m.entry;
    if (!up || m.twin) { if (!m.twin) { o.aims = 0; m.reload = between(THROW.first); } m.aims = o.aims; return; }
    const eye = m.prey?.eye ?? game.head;
    const far = Math.hypot(hunter.x - eye.x, hunter.z - eye.z);
    if (hunter.stun > 0 || m.frozen || game.skills.active('usynlig')) {
      if (o.aims) { hunter.held = false; m.reload = 2.2; } // traff du den mens den siktet, må den begynne på nytt
      m.aims = o.aims = 0;
      return;
    }
    const seen = this.clear(m, eye, !o.aims);
    o.blind = seen ? 0 : o.blind + delta;
    if (!o.aims) {
      m.reload -= delta;
      if (m.reload > 0 || o.gone > 0 || !seen || far < THROW.near || far > THROW.far || hunter.state !== 'jager' || this.rest > 0) return;
      // Bare én sikter om gangen, og den begynner ikke mens noen slår eller mens du er ør.
      if (game.dazed > 0 || [...this.hands.values()].some((h) => h.aims > 0) || game.monsters.some((n) => n.windup > 0 && !n.twin)) return;
      m.voice.once('sug', 1, undefined, 0.75);
      if (!m.prey) game.advise('spydkast', 'Spear!\nHide or block!', 2.5);
      o.to.copy(eye);
    }
    o.aims += delta;
    m.aims = o.aims;
    const long = THROW.aims * rules().warning;
    hunter.held = true;
    const locked = long - o.aims < THROW.locks;
    if (locked && !o.locked) m.voice.once('klikk', 0.9, undefined, 0.6);
    o.locked = locked;
    if (!locked) o.to.copy(eye).setY(eye.y - 0.16);
    o.near = Math.min(1, o.aims / long);
    const off = Math.atan2(o.to.x - hunter.x, o.to.z - hunter.z) - hunter.turn;
    hunter.turn += Math.atan2(Math.sin(off), Math.cos(off)) * Math.min(1, delta * 10);
    if (far < THROW.near * 0.7) { o.aims = m.aims = 0; hunter.held = false; m.reload = 1.5; return; } // du kom helt bort til den
    if (o.aims < long) return;
    this.throw(m, o);
  }

  // Armen: den løftes bak hodet mens den sikter, og svinges fram i kastet. Etter at figuren er flyttet.
  hold(delta, m, o) {
    const { figure: { bones, meshes }, hunter } = m;
    const busy = o.aims > 0 || o.swing > 0;
    o.raise += ((busy ? 1 : 0) - o.raise) * (1 - Math.exp(-(busy ? 6 : 5) * delta));
    m.root.updateWorldMatrix(true, true);
    const palm = bones.HåndR;
    const swung = o.swing > 0 ? 1 - o.swing / SWINGS : 0;
    const k = o.raise < 0.02 ? 0 : ease(Math.min(1, o.raise));
    if (k) {
      const s = m.root.scale.y;
      way.copy(o.to).sub(bones.OverarmR.getWorldPosition(at)).normalize();
      side.set(-Math.cos(hunter.turn), 0, Math.sin(hunter.turn));
      const back = o.swing > 0 ? THREE.MathUtils.lerp(-0.3, 0.5, swung) : -0.22 - 0.1 * (o.near ?? 0);
      const tremble = o.aims > 0 ? 0.006 * Math.sin(m.time * 23) : 0;
      const target = at.clone().addScaledVector(way, back * s).addScaledVector(side, 0.16 * s).addScaledVector(UP, (o.swing > 0 ? 0.34 - 0.18 * swung : 0.32) * s + tremble);
      palm.getWorldPosition(hand).lerp(target, k);
      elbow.copy(side).multiplyScalar(0.8).addScaledVector(way, -0.5).addScaledVector(UP, 0.2).normalize();
      bendArm(bones, 'R', { position: hand.clone(), direction: b.copy(way).lerp(UP, 0.35).normalize().clone(), elbow: elbow.clone() }, hunter.turn);
      // Den andre armen peker på deg. Da ser du på omrisset hvem den er etter.
      if (o.aims > 0 || o.raise > 0.4) {
        const point = bones.OverarmL.getWorldPosition(b).clone().addScaledVector(way, 0.55 * s);
        bendArm(bones, 'L', { position: bones.HåndL.getWorldPosition(c).clone().lerp(point, k), direction: way.clone() }, hunter.turn);
      }
      m.root.updateWorldMatrix(true, true);
    }
    const { spear, form } = o;
    const shown = Boolean(meshes[0]?.visible) && m.root.visible && o.gone < 0.5;
    spear.visible = shown;
    if (!shown) return;
    palm.matrixWorld.decompose(hand, turn, size);
    const scale = m.kind.size;
    const loose = turn.clone().multiply(form.lies);
    const rests = c.copy(form.middle).multiplyScalar(scale).applyQuaternion(turn).add(hand).clone();
    if (k) {
      face.setFromUnitVectors(AHEAD, way.copy(o.to).sub(hand).normalize());
      spear.quaternion.copy(loose).slerp(face, k);
      spear.position.copy(rests).lerp(hand.addScaledVector(way, form.ahead * 0.55 * scale), k);
    } else { spear.quaternion.copy(loose); spear.position.copy(rests); }
    spear.scale.setScalar(scale);
    this.tint(spear, o.aims > 0 ? (o.locked ? 0.75 : 0.1 + 0.35 * o.near) : 0, Math.min(1, o.gone * 2));
  }

  tipOf(o) { return b.copy(AHEAD).applyQuaternion(o.spear.quaternion).multiplyScalar(o.form.long * o.spear.scale.x).add(o.spear.position); }

  throw(m, o) {
    const { game } = this;
    this.rest = THROW.between;
    m.reload = between(THROW.rests) * rules().pause;
    m.hunter.held = false;
    game.crowd.onThrow?.(m, o.to);
    this.send(m, o, o.to, false);
  }

  // Spydet slippes. ghost er at det bare vises, fordi det går etter en venn over nett.
  send(m, o, to, ghost) {
    const { game } = this;
    Object.assign(o, { aims: 0, swing: SWINGS, gone: DRAWS, locked: false });
    m.aims = 0;
    const { spear, form } = o;
    const own = new THREE.Mesh(form.spear, this.steel(o.figure, o.mesh, form)); // det i hånden er det neste han trekker
    this.tint(own, 0.5, 0);
    const hold = new THREE.Group();
    own.scale.setScalar(spear.scale.x);
    hold.add(own);
    hold.position.copy(spear.position);
    game.scene.add(hold);
    const gap = way.copy(to).sub(hold.position).length();
    const time = gap / THROW.speed;
    const speed = way.clone().setLength(THROW.speed);
    speed.y += 0.5 * DROP * time;
    hold.quaternion.setFromUnitVectors(AHEAD, b.copy(speed).normalize());
    const t = { hold, bane: game.bane, tip: form.long * spear.scale.x, owner: null, back: own.quaternion.clone(), age: 0, down: false, long: true, mine: true, thrown: true, enemy: m, ghost, speed, left: 2.4, flew: 0, axis: new THREE.Vector3(speed.z, 0.2, -speed.x).normalize(),
      onLand: (p) => game.sound?.from('metall', p.toArray(), { level: 0.3, rate: 1.3, reach: 2 }) };
    this.flying.push(t);
    game.sound?.from('kast', hold.position.toArray(), { level: 1, rate: 0.8, reach: 5 });
  }

  // En venn over nett har den etter seg. Her vises bare kastet.
  copy(m, to) {
    const o = m.kind.throws && this.heldBy(m);
    if (!o || o.gone > 0) return;
    o.to.copy(to);
    this.send(m, o, o.to, true);
  }

  // Det blir liggende, og nå kan du ta det.
  land(t, bounce) {
    const { game } = this;
    this.flying = this.flying.filter((o) => o !== t);
    if (t.ghost) { t.hold.removeFromParent(); t.hold.traverse((o) => o.material?.dispose()); return; }
    this.tint(t.hold.children[0], 0, 0);
    Object.assign(t, { enemy: null, thrown: false, age: 0 });
    if (bounce) Object.assign(t, { down: false, speed: b.copy(t.speed).multiplyScalar(-0.16).setY(2.4).clone() });
    else Object.assign(t, { down: true, flat: t.hold.quaternion.clone() });
    game.loose.things.push(t);
    game.loose.orphan({}); // aldri mer enn ett på gulvet
  }

  // Tilbake dit det kom fra, og nå er det ditt kast.
  back(t) {
    const { game } = this;
    const m = t.enemy;
    this.flying = this.flying.filter((o) => o !== t);
    Object.assign(t, { enemy: null });
    game.loose.things.push(t);
    const alive = m.away <= 0 && m.tip === null;
    const goal = alive ? new THREE.Vector3(m.hunter.x, m.root.position.y + 0.9 * m.kind.size, m.hunter.z) : null;
    game.loose.launch(t, goal ? goal.clone().sub(t.hold.position).setLength(13) : t.speed.clone().negate(), goal ? [goal] : []);
  }

  fly(delta) {
    const { game } = this;
    for (const t of [...this.flying]) {
      const { hold, speed, bane } = t;
      const m = t.enemy;
      t.left -= delta;
      t.flew += delta;
      const from = hold.position.clone();
      speed.y -= DROP * delta;
      hold.position.addScaledVector(speed, delta);
      hold.quaternion.setFromUnitVectors(AHEAD, b.copy(speed).normalize());
      // Det er odden som treffer.
      const ahead = b.copy(speed).setLength(t.tip * 0.85).clone();
      const [was, now] = [from.clone().add(ahead), hold.position.clone().add(ahead)];
      if (!t.ghost) {
        if (game.sword.swinging && game.sword.root.visible && game.sword.distance(now) < 0.45) {
          game.spark(now, 26);
          game.marks.mark('blokkert', now, { big: 1.1 });
          game.flat('avvæpnet', 0.8);
          game.shudder(1, 120, 'R');
          this.land(t, true);
          continue;
        }
        if (game.kite.stops(was, now, passes, 0.06)) {
          if (game.shielded(now.clone(), THROW.weighs)) { hold.position.copy(from); this.back(t); } else { hold.position.copy(from); this.land(t, true); }
          continue;
        }
        const { head } = game;
        if (passes(was, now, head) < THROW.hits || passes(was, now, c.set(head.x, head.y - 0.32, head.z)) < THROW.hits) {
          game.spark(now, 30);
          game.shudder(1, 320);
          game.flat('nedslag', 0.9);
          this.land(t, true);
          game.taken(m, undefined);
          return;
        }
      }
      // En av de andre kom i veien. Den mister balansen, og spydet blir sittende.
      const met = t.flew > 0.05 ? this.inLane(m, was, now) : null;
      if (met && !met.twin && met.kind.size * 1.75 > now.y - met.root.position.y) {
        game.spark(now, 24);
        met.voice.once('slag', 1);
        if (t.ghost) { this.land(t); continue; }
        if (!met.kind.title && !met.blocks(from.x, from.z)) game.throwOff(met);
        this.flying = this.flying.filter((o) => o !== t);
        game.loose.things.push(t);
        t.enemy = null;
        if (!game.loose.stick(t, met, now, b.copy(speed).normalize().clone())) { game.loose.things.pop(); this.land(t, true); }
        continue;
      }
      const floor = (bane.groundAt?.(now.x, now.z) ?? 0) + 0.04;
      const wall = bane.wallsBetween(was.x, was.z, now.x, now.z) || !bane.isInside(now.x, now.z);
      if (wall || now.y < floor || t.left <= 0) {
        hold.position.copy(from);
        game.spark(was, wall ? 16 : 6);
        game.sound?.from(wall ? 'skrogslag' : 'sandbrudd', was.toArray(), { level: wall ? 0.5 : 0.35, rate: 1.7, reach: 4 });
        if (!wall) game.crowd.onDust({ x: was.x, z: was.z }, 0.5);
        this.land(t, wall && from.y > floor + 1.7);
      }
    }
  }

  show(delta, aimer) {
    const t = this.flying.at(-1);
    if (!aimer && !t) { if (this.sight) this.sight.mesh.visible = false; return; }
    this.sight ??= new Sight(this.game.scene);
    const { mesh, uniforms: u } = this.sight;
    if (!mesh.parent) this.game.scene.add(mesh);
    mesh.visible = true;
    u.uTime.value += delta;
    u.uOn.value = aimer ? Math.min(1, 0.02 + (aimer.near ?? 0)) : 0;
    u.uLock.value = THREE.MathUtils.damp(u.uLock.value, aimer?.locked ? 1 : 0, 18, delta);
    if (aimer) {
      u.uTip.value.copy(this.tipOf(aimer));
      const { bane } = this.game;
      const floor = (x, z) => (bane.groundAt?.(x, z) ?? 0) + 0.035;
      const { x, z } = aimer.figure.spot ?? aimer.spear.position;
      way.set(aimer.to.x - x, 0, aimer.to.z - z);
      const far = way.length();
      way.normalize();
      // Står det en søyle i veien, stopper streken der.
      let end = 0.6;
      while (end < far - 0.35 && !bane.wallsBetween(x, z, x + way.x * end, z + way.z * end)) end += 0.25;
      const [ex, ez] = [x + way.x * end, z + way.z * end];
      u.uFrom.value.set(x, floor(x, z), z);
      u.uTo.value.set(ex, floor(ex, ez), ez);
    }
    u.uFly.value = t ? 1 : 0;
    if (t) {
      way.copy(t.speed).normalize();
      u.uHead.value.copy(t.hold.position).addScaledVector(way, t.tip * 0.95);
      u.uTail.value.copy(t.hold.position).addScaledVector(way, -Math.min(2.6, 0.4 + t.flew * THROW.speed));
      u.uTint.value.setRGB(1, 0.34, 0.08);
    }
  }

  // En som blir felt, slipper spydet, og da kan du ta det.
  fell(m) {
    const o = this.hands.get(m);
    if (!o || !m.kind.throws) return;
    o.aims = m.aims = 0;
    if (o.gone > 0.5 || !o.spear.visible || this.game.loose.spare) return;
    const { spear } = o;
    this.send(m, o, spear.position.clone().add(b.set(m.hunter.x - this.game.head.x, 0, m.hunter.z - this.game.head.z)), false);
    const t = this.flying.at(-1);
    t.hold.position.copy(spear.position);
    t.hold.quaternion.copy(spear.quaternion);
    this.land(t, true);
    t.speed.set(t.speed.x * -0.8, 2.6, t.speed.z * -0.8);
  }

  // Et sted langt nok unna, der den ser deg. Svarer med stedet, eller null når den står bra.
  place(m, player) {
    const { hunter } = m;
    const o = this.hands.get(m);
    const [dx, dz] = [hunter.x - player.x, hunter.z - player.z];
    const far = Math.hypot(dx, dz);
    if (far > KEEPS[2] - 0.8 && far < KEEPS[0] + 1.5 && !((o?.blind ?? 0) > STALE)) return { x: hunter.x, z: hunter.z };
    if (m.spot && (m.spotted ?? 0) > performance.now() && hunter.clear(m.spot.x, m.spot.z)) return m.spot;
    const now = Math.atan2(dx, dz);
    let best = null;
    for (const keep of KEEPS) for (let i = 0; i <= 8; i++) for (const s of i ? [-1, 1] : [1]) {
      const a = now + s * i * STEP;
      const p = { x: player.x + Math.sin(a) * keep, z: player.z + Math.cos(a) * keep };
      if (!hunter.bane.isInside(p.x, p.z) || !hunter.clear(p.x, p.z) || hunter.bane.wallsBetween(p.x, p.z, player.x, player.z)) continue;
      const cost = i * 0.6 + (KEEPS[0] - keep) * 0.5 + Math.random() * 0.3;
      if (!best || cost < best.cost) best = { ...p, cost };
    }
    m.spot = best;
    m.spotted = performance.now() + 1500;
    return best ?? { x: hunter.x, z: hunter.z };
  }
}
