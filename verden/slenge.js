// Tau, lianer og ringer man kan slenge seg i. Hold inne knappen på siden av kontrolleren for å gripe, og slipp for å fly videre.
// På skjerm holder man V inne og slipper den. Kroppen henger i hånden som en pendel, og du får fart dit du ser.
import * as THREE from 'three';
import * as look from './flater.js';

const GRAVITY = 9.8;
const REACH = 0.34;        // så nær tauet må hånden være for å få tak, i meter
const PUMP = 2.3;          // så mye fart du får dit du ser, i meter i sekundet for hvert sekund
const HIGHEST = 0.42;      // så høyt opp svinger du av deg selv, som en del av lengden på tauet
const DRAG = 0.1;          // så mye av farten du mister i lufta
const FLING = 1.12;        // farten du har med deg når du slipper
const HOP = 1.3;           // og det lille ekstra oppover
const PULL = 0.55;         // så mye av rykket i armen som blir med når du slipper
const SWIFT = 8;           // fortere enn dette slenger du deg aldri
const AGAIN = 0.35;        // sekunder før den samme hånden kan ta det samme tauet igjen
const SETTLE = 2.5;        // sekunder før et tau du slapp, henger som før
const RAIL = 4.6;          // farten på en ring som går langs en skinne
const SPIN = 1.95;         // så fort går tauene som snurrer på det meste, i radianer i sekundet. Det er en runde på drøyt tre sekunder
const WIND_UP = 0.42;      // og så mye fortere går det for hvert sekund du henger i dem
const TILT = 1.0;          // så langt ut står tauene da, i radianer
const HURLED = 11;         // farten du kan ha når du slipper et av dem
const TIP = 2.4;           // så nær må du være før du får vite hvordan man griper
const HAND = [0.42, 0.34]; // på skjerm: så langt foran og over øynene er hånden

const WIND = 'susing';      // sløyfa som brukes til lufta forbi ørene

const clamp = THREE.MathUtils.clamp;
const smooth = THREE.MathUtils.smoothstep;
const hand = new THREE.Vector3();
const spot = new THREE.Vector3();
const out = new THREE.Vector3();
const move = new THREE.Vector3();
const flat = new THREE.Vector3();
let known = false; // du har fått det til én gang

// En kjetting av ordentlige ledd, annethvert på tvers. Den er én høy langs y, og bredden er 1, så den bøyer seg som tauet.
function chain(count = 56) {
  const links = [];
  for (let i = 0; i < count; i++) {
    const link = new THREE.TorusGeometry(1, 0.32, 5, 9);
    const at = link.attributes.position;
    for (let k = 0; k < at.count; k++) at.setY(k, (i + 0.5 + at.getY(k) * 0.5) / count);
    if (i % 2) link.rotateY(Math.PI / 2);
    links.push(link);
  }
  return look.join(links);
}

// Lufta forbi ørene når du slenger deg. Den stiger med farten og dør ut når du lander.
class Rush {
  update(game, delta, speed, side) {
    const { sound } = game;
    const much = smooth(speed, 2.2, SWIFT);
    this.level = (this.level ?? 0) + (much - (this.level ?? 0)) * Math.min(1, delta * (much > (this.level ?? 0) ? 6 : 3.5));
    // Et svakt sus i hånden du henger i, sterkest nederst i svingen der det går fortest.
    this.beat = (this.beat ?? 0) - delta;
    if (side && much > 0.1 && this.beat < 0) { this.beat = 0.07; game.shudder?.(0.05 + 0.22 * much * much, 30, side); }
    if (!sound) return;
    if (this.sound !== sound) { this.held?.stop(); this.held = null; this.sound = sound; }
    if (this.level < 0.02) { if (this.held && (this.quiet = (this.quiet ?? 0) + delta) > 2) { this.held.stop(); this.held = null; } if (this.held) this.held.set({ level: 0 }); return; }
    this.quiet = 0;
    const ahead = [game.head.x + game.forward.x * 0.7, game.head.y + 0.1, game.head.z + game.forward.z * 0.7];
    this.held ??= sound.hold(WIND, ahead, { reach: 3 });
    this.held.set({ level: 0.9 * this.level ** 1.4, rate: 0.85 + 0.5 * this.level, at: ahead });
  }

  stop() { this.held?.stop(); this.held = null; }
}

// Tauet tegnes fra festet, gjennom hånden din og ned til enden. Alle tauene tegnes i én omgang.
function ropes(material, count, links = false) {
  const rows = 14;
  const sides = 6;
  const base = links ? chain() : new THREE.CylinderGeometry(1, 1, 1, sides, rows, true).translate(0, 0.5, 0);
  const g = new THREE.InstancedBufferGeometry();
  g.index = base.index;
  g.setAttribute('position', base.attributes.position);
  if (links) g.setAttribute('normal', base.attributes.normal);
  else g.setAttribute('uv', base.attributes.uv);
  for (const name of ['top', 'knee', 'end']) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4));
  g.instanceCount = count;
  // Materialene inne og ute heter det samme på hver sin måte.
  const [names, give] = material.uniforms.uColour
    ? ['varying vec3 vNormal2, vWorld, vAt, vOwn;', 'vNormal2 = vOwn = vN; vWorld = vP; vAt = vec3(position.x * 0.1, t * end.w, position.z * 0.1);']
    : ['varying vec3 vN, vP, vTint; varying vec2 vUv;', 'vTint = vec3(1.0); vUv = vec2(uv.x * 0.5, t * end.w * 0.8);'];
  material.vertexShader = /* glsl */`
    attribute vec4 top, knee, end; ${names}
    void main() {
      ${material.uniforms.uColour ? 'vec3 vN, vP;' : ''}
      float t = 1.0 - position.y, k = knee.w;                 // 0 ved festet og 1 i enden
      float up = t < k ? t / max(k, 0.001) : (t - k) / max(1.0 - k, 0.001);
      vec3 a = t < k ? top.xyz : knee.xyz, b = t < k ? knee.xyz : end.xyz;
      vec3 way = normalize(b - a + vec3(0.0, -0.0001, 0.0));
      vec3 u = normalize(cross(way, vec3(0.31, 0.02, 0.95))), w = cross(way, u);
      vN = u * position.x + w * position.z;
      vP = mix(a, b, up) + vN * top.w * ${links ? '1.0' : '(1.0 + 0.16 * sin(t * end.w * 9.0))'};
      ${links ? 'vN = u * normal.x + w * normal.z - way * normal.y;' : ''}
      ${give}
      gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
    }`;
  const mesh = new THREE.Mesh(g, material);
  mesh.frustumCulled = false;
  return mesh;
}

// Kjettingen og ringen inne i gangene og på romskipet, i det samme lyset som tingene der.
export function indoors(light = [0.42, 0.44, 0.42]) {
  const material = look.prop('#9a938a', { light, shine: 0.9 });
  material.vertexShader = /* glsl */`
    attribute vec4 place, turn; varying vec3 vNormal2, vWorld, vAt, vOwn;
    vec3 spin(vec3 p) { return p + 2.0 * cross(turn.xyz, cross(turn.xyz, p) + turn.w * p); }
    void main() {
      vAt = position; vOwn = normal; vNormal2 = spin(normal); vWorld = spin(position) + place.xyz;
      gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
    }`;
  return { links: true, rope: look.prop('#8a8078', { light, shine: 0.9 }), grip: { geometry: new THREE.TorusGeometry(0.13, 0.028, 8, 18).translate(0, -0.1, 0), material } };
}

// Masta tauene snurrer rundt. Den får fart når noen henger i et av tauene, og stanser rolig igjen med et tau inn mot brygga.
class Wheel {
  constructor({ many }) { Object.assign(this, { many, angle: Math.PI, speed: 0 }); }

  update(delta, ridden) {
    if (ridden) this.speed = Math.min(SPIN, this.speed + WIND_UP * delta);
    else {
      this.speed *= Math.exp(-0.45 * delta);
      const part = (Math.PI * 2) / this.many;
      const off = ((((this.angle - Math.PI) % part) + part) % part);
      if (this.speed < 0.3) this.speed = off < 0.02 || off > part - 0.02 ? 0 : Math.max(0.08, Math.min(0.3, (part - off) * 0.6));
    }
    this.angle += this.speed * delta;
  }

  // Hvor skrått tauene står. De løfter seg mykt når farten kommer.
  get tilt() { return TILT * smooth(this.speed, 0.15, SPIN); }
}

export class Slings {
  // list er tauene: { x, y, z, long, wide, way, phase, thick, rail }. x, y og z er festet, og long er lengden, alt i meter.
  // wide er hvor langt til hver side det svinger av seg selv, way er veien som [x, z], og phase når på runden det begynner.
  // rail er stedet festet går til når noen henger i det, som [x, y, z], og toss er farten du får med deg når du slipper der.
  // lift og land er en liane som drar deg opp til et dekk og setter deg av, og carry er farten. lean er hvor langt ut til siden tauet henger klart.
  // wheel er en mast tauene snurrer rundt: { arm, many }, og turn er hvor på runden. Med arm er det selve armen, og den holder man ikke i.
  // rope er materialet på tauene, og links gjør dem til kjettinger. grip er det man holder i nederst: { geometry, material }.
  constructor(game, group, list, { rope, grip = null, links = false, grabbed = null }) {
    this.game = game;
    this.links = links;
    this.grabbed = grabbed; // det som drysser når du griper, kalles med stedet og tauet
    this.rush = new Rush();
    this.time = 0;
    this.held = null;     // det du henger i nå: { sling, side, long, speed }
    this.hands = { L: {}, R: {} };
    this.list = list.map((s) => ({
      wide: 0, way: [0, 1], phase: 0, thick: 0.035, ...s,
      home: new THREE.Vector3(s.x, s.y, s.z), top: new THREE.Vector3(s.x, s.y, s.z), end: new THREE.Vector3(s.x, s.y - s.long, s.z), speed: new THREE.Vector3(), free: SETTLE, gone: 0,
      ...(s.rail && { rail: new THREE.Vector3(...s.rail) }),
    }));
    this.wheels = new Map();
    for (const s of this.list) if (s.wheel && !this.wheels.has(s.wheel)) this.wheels.set(s.wheel, new Wheel(s.wheel));
    this.mesh = ropes(rope, this.list.length, links);
    group.add(this.mesh);
    if (grip) {
      const g = new THREE.InstancedBufferGeometry();
      g.index = grip.geometry.index;
      for (const [name, a] of Object.entries(grip.geometry.attributes)) g.setAttribute(name, a);
      g.setAttribute('place', new THREE.InstancedBufferAttribute(new Float32Array(this.list.length * 4), 4));
      g.setAttribute('turn', new THREE.InstancedBufferAttribute(new Float32Array(this.list.length * 4), 4));
      g.setAttribute('tone', new THREE.InstancedBufferAttribute(new Float32Array(this.list.length).fill(1), 1));
      g.instanceCount = this.list.length;
      this.grips = new THREE.Mesh(g, grip.material);
      this.grips.frustumCulled = false;
      group.add(this.grips);
    }
    this.draw();
  }

  get hanging() { return Boolean(this.held); }

  // Der enden på tauet er når ingen holder i det.
  rest(s, into) {
    if (s.wheel) { const { tilt } = this.wheels.get(s.wheel); return this.spoke(s, s.arm ? 0 : Math.sin(tilt) * s.long, s.arm ? 0.3 : Math.cos(tilt) * s.long, into); }
    if (s.lean) return into.set(s.top.x + s.lean[0], s.top.y - Math.sqrt(s.long * s.long - s.lean[0] ** 2 - s.lean[1] ** 2), s.top.z + s.lean[1]);
    const off = s.wide * Math.sin(this.time * Math.sqrt(GRAVITY / s.long) + s.phase);
    return into.set(s.top.x + s.way[0] * off, s.top.y - Math.sqrt(Math.max(0, s.long * s.long - off * off)), s.top.z + s.way[1] * off);
  }

  // Et sted på et av tauene som snurrer: så langt utenfor armen det er festet i, og så langt under den.
  spoke(s, out, down, into) {
    const a = this.wheels.get(s.wheel).angle + s.turn;
    const far = s.wheel.arm + out;
    return into.set(s.home.x + Math.cos(a) * far, s.home.y - down, s.home.z + Math.sin(a) * far);
  }

  // Tauene lever sitt eget liv når ingen holder i dem.
  sway(delta) {
    this.time += delta;
    for (const [key, wheel] of this.wheels) wheel.update(delta, this.held?.sling.wheel === key);
    for (const s of this.list) {
      if (s.wheel && !s.arm) this.spoke(s, 0, 0.3, s.top);
      if (this.held?.sling === s) continue;
      if (s.rail) s.top.lerp(s.home, s.gone > 1.5 ? 1 - Math.exp(-1.6 * delta) : 0);
      s.gone += delta;
      this.rest(s, spot);
      if (s.free >= SETTLE || s.arm) { s.end.copy(spot); continue; }
      s.free += delta;
      s.speed.y -= GRAVITY * delta;
      s.speed.multiplyScalar(Math.exp(-0.7 * delta));
      s.end.addScaledVector(s.speed, delta);
      out.copy(s.end).sub(s.top);
      if (out.length() > s.long) {
        out.normalize();
        s.end.copy(s.top).addScaledVector(out, s.long);
        s.speed.addScaledVector(out, -Math.max(0, s.speed.dot(out)));
      }
      s.end.lerp(spot, smooth(s.free, 0.4, SETTLE));
    }
  }

  // Tauet hånden er inntil, og hvor langt nede på det.
  find(at, but = null) {
    let best = null;
    for (const s of this.list) {
      if (s === but || s.arm) continue;
      out.copy(s.end).sub(s.top);
      const long = out.length();
      const down = clamp(spot.copy(at).sub(s.top).dot(out) / (long * long), 0.12, 1);
      const far = spot.copy(s.top).addScaledVector(out, down).distanceTo(at);
      if (far < (best?.far ?? REACH)) best = { sling: s, far, long: down * long };
    }
    return best;
  }

  // Hendene og om de griper, akkurat nå.
  *grasping() {
    const { game } = this;
    if (game.inVR) {
      const hands = game.hands();
      for (const side of ['L', 'R']) yield [side, hands[side]?.position ?? null, game.holding(side)];
      return;
    }
    const level = Math.hypot(game.forward.x, game.forward.z) || 1;
    hand.copy(game.head);
    hand.x += (game.forward.x / level) * HAND[0];
    hand.z += (game.forward.z / level) * HAND[0];
    hand.y += HAND[1];
    yield ['R', hand, game.keys.has('KeyV')];
  }

  // Svarer med hvor kroppen skal flyttes, eller null når du ikke henger i noe.
  update(delta, still) {
    const { game } = this;
    const { velocity, flung } = game.arms;
    this.rush.update(game, delta, still ? 0 : this.held ? this.held.speed.length() : flung ? Math.hypot(velocity.x, velocity.y, velocity.z) : 0, this.held?.side);
    if (still) { this.drop(false); return null; }
    this.sway(delta);
    let active = null;
    for (const [side, at, grips] of this.grasping()) {
      const h = this.hands[side];
      h.wait = Math.max(0, (h.wait ?? 0) - delta);
      if (!at || !grips) {
        if (this.held?.side === side) { this.other(side); }
        h.sling = null;
        h.at = null;
        continue;
      }
      if (!h.sling) {
        const found = this.find(at, h.wait > 0 ? h.last : null);
        if (found) this.grab(side, found, at);
      }
      if (this.held?.side === side) active = at.clone();
    }
    if (!this.held || !active) { this.hint(); return null; }
    return this.swing(delta, active);
  }

  grab(side, { sling, long }, at) {
    const { game } = this;
    const h = this.hands[side];
    Object.assign(h, { sling, last: sling, long });
    const speed = this.held?.speed ?? new THREE.Vector3(game.arms.velocity.x, game.inVR ? game.arms.velocity.y : -(game.fallSpeed || 0), game.arms.velocity.z);
    if (!this.held && !game.inVR && game.gliding) { speed.x += game.gliding.x; speed.z += game.gliding.z; }
    if (this.held && this.held.sling !== sling) this.leave(this.held.sling);
    this.held = { sling, side, long: Math.max(0.2, Math.min(long, sling.long)), speed: speed.clampLength(0, SWIFT), arm: new THREE.Vector3(), from: at.clone().sub(game.head), gone: 0 };
    known = true;
    const hard = smooth(speed.length(), 1, SWIFT); // jo fortere du kommer, jo hardere rykker det
    game.sound?.from(this.links ? 'kjetting' : 'knirk', at.toArray(), { level: 0.45 + 0.4 * hard, rate: this.links ? 1.15 : 1.5, reach: 2 });
    this.grabbed?.(at, sling, hard);
    game.shudder?.(0.45 + 0.4 * hard, 45 + 60 * hard, side);
  }

  // Tauet du slapp, svinger videre av seg selv.
  leave(sling) { sling.speed.copy(this.held.speed).multiplyScalar(0.7); sling.free = 0; sling.gone = 0; }

  // Den ene hånden slapp. Holder den andre fortsatt i noe, henger du i den.
  other(side) {
    const rest = side === 'L' ? 'R' : 'L';
    const h = this.hands[rest];
    this.hands[side].wait = AGAIN;
    if (h.sling && this.game.inVR && this.game.holding(rest)) {
      const at = this.game.hands()[rest]?.position;
      if (at) {
        if (h.sling !== this.held.sling) this.leave(this.held.sling);
        Object.assign(this.held, { sling: h.sling, side: rest, long: h.long, from: at.clone().sub(this.game.head) });
        return;
      }
    }
    this.drop();
  }

  // Slipper, og flyr videre med farten du hadde.
  drop(flying = true) {
    if (!this.held) return;
    const { game, held } = this;
    this.leave(held.sling);
    this.hands[held.side].wait = AGAIN;
    this.hands.L.sling = this.hands.R.sling = null;
    this.held = null;
    if (!flying) return;
    const { speed, arm } = held;
    if (held.sling.rail) speed.clampLength(0, held.sling.lift ? 0.8 : 3); // en taubane slipper deg av rolig
    speed.multiplyScalar(FLING).addScaledVector(arm.clampLength(0, 3), -PULL);
    if (held.sling.toss) { speed.x += held.sling.toss[0]; speed.z += held.sling.toss[1]; } // og inn over dekket øverst
    speed.y += HOP;
    speed.clampLength(0, held.sling.wheel ? HURLED : SWIFT);
    game.arms.velocity.copy(speed);
    game.arms.flung = Math.hypot(speed.x, speed.z);
    if (!game.inVR) { game.gliding = { x: speed.x, z: speed.z }; game.fallSpeed = -speed.y || -0.01; }
    game.sound?.from('armslag', game.head.toArray(), { level: 0.5, rate: 0.8, reach: 2 });
    game.shudder?.(0.3, 60, held.side);
  }

  swing(delta, at) {
    const { game, held } = this;
    const { sling, speed } = held;
    held.gone += delta;
    // Hvor fort din egen hånd går, sett fra hodet. Et rykk i det du slipper, blir med deg ut i lufta.
    out.copy(at).sub(game.head);
    held.arm.lerp(spot.copy(out).sub(held.from).divideScalar(Math.max(delta, 0.001)).clampLength(0, 6), 0.3);
    held.from.copy(out);
    if (!game.inVR) held.long = clamp(held.long + (game.keys.has('KeyC') - (game.keys.has('ShiftLeft') || game.keys.has('ShiftRight'))) * 1.2 * delta, 0.3, sling.long);
    if (sling.wheel) return this.whirl(delta, at);
    if (sling.rail) {
      out.copy(sling.rail).sub(sling.top);
      // En løfteliane setter deg av selv når den er oppe.
      if (sling.land && out.length() < 0.05 && (held.up = (held.up ?? 0) + delta) > 0.25) { this.drop(); return null; }
      const step = Math.min(out.length(), (sling.carry ?? RAIL) * Math.min(1, held.gone * 1.4) * delta);
      if (step > 0.0001) sling.top.addScaledVector(out.normalize(), step);
    }
    // Du får fart dit du ser, så lenge du er på vei den veien. Bakover går det av seg selv.
    flat.set(game.forward.x, 0, game.forward.z).normalize();
    const lift = (held.long - (sling.top.y - at.y)) / held.long;
    if (!sling.rail && speed.dot(flat) > -0.25 && lift < HIGHEST) speed.addScaledVector(flat, PUMP * delta);
    speed.y -= GRAVITY * delta;
    speed.multiplyScalar(Math.exp(-(sling.rail ? 1.4 : DRAG) * delta));
    // Hånden kan ikke komme lenger fra festet enn tauet rekker.
    spot.copy(at).addScaledVector(speed, delta);
    out.copy(spot).sub(sling.top);
    if (out.length() > held.long) {
      out.normalize();
      spot.copy(sling.top).addScaledVector(out, held.long);
      speed.addScaledVector(out, -Math.max(0, speed.dot(out)));
    }
    move.copy(spot).sub(at).clampLength(0, (SWIFT + 4) * delta);
    this.knee = spot.clone();
    // Resten av tauet henger rett ned under hånden, med et lite etterslep.
    out.copy(spot).addScaledVector(speed, -0.05).setY(spot.y - Math.max(0, sling.long - held.long));
    sling.end.lerp(out, Math.min(1, delta * 14));
    return move;
  }

  // Rundt og rundt. Kroppen følger tauet, men du snus aldri selv, for det er det man blir kvalm av.
  whirl(delta, at) {
    const { held, held: { sling, speed } } = this;
    const { tilt, speed: turning } = this.wheels.get(sling.wheel);
    const [out_, down] = [Math.sin(tilt) * held.long, 0.3 + Math.cos(tilt) * held.long];
    this.spoke(sling, out_, down, spot);
    this.knee = spot.clone();
    // Hånden din er sjelden akkurat der tauet er når du griper. Det siste stykket glir på plass.
    held.slip ??= at.clone().sub(spot);
    held.slip.multiplyScalar(Math.exp(-3 * delta));
    move.copy(spot).add(held.slip).sub(at).clampLength(0, 20 * delta);
    // Farten du flyr av gårde med når du slipper: rett fram i ringen, og litt opp.
    const a = this.wheels.get(sling.wheel).angle + sling.turn;
    const fast = turning * (sling.wheel.arm + out_);
    speed.set(-Math.sin(a) * fast, 0.25 * fast, Math.cos(a) * fast);
    this.spoke(sling, Math.sin(tilt) * sling.long, 0.3 + Math.cos(tilt) * sling.long, sling.end);
    return move;
  }

  // Du traff noe. Da stopper svingen den veien.
  bump(x, z) {
    if (!this.held || this.held.sling.wheel) return;
    if (x) this.held.speed.x *= -0.2;
    if (z) this.held.speed.z *= -0.2;
  }

  // Beina dine tok i bakken. Da faller du ikke mer.
  land() { if (this.held) this.held.speed.y = Math.max(0, this.held.speed.y); }

  // Første gang du kommer bort til et tau, får du vite hvordan man griper.
  hint() {
    const { game } = this;
    if (known || this.tips >= 2 || this.told > this.time || game.note.visible || game.quest?.help?.lead || game.quest?.chapter?.cards?.open || game.feeling?.hunted) return;
    if (!this.list.some((s) => Math.hypot(s.end.x - game.head.x, s.end.z - game.head.z) < TIP && Math.abs(s.end.y - game.head.y) < 2.5)) return;
    this.told = this.time + 14;
    this.tips = (this.tips ?? 0) + 1;
    game.say(game.inVR ? 'Squeeze your pointer finger\nto grab. Let go to fly!' : 'Hold SPACE to grab.\nLet go to fly!', 5);
  }

  draw() {
    const { top, knee, end } = this.mesh.geometry.attributes;
    this.list.forEach((s, i) => {
      const mine = this.held?.sling === s;
      top.setXYZW(i, s.top.x, s.top.y, s.top.z, s.thick);
      const part = mine ? clamp(this.held.long / s.long, 0.05, 0.98) : 0.5;
      if (mine && this.knee) spot.copy(this.knee);
      else spot.copy(s.top).lerp(s.end, 0.5);
      knee.setXYZW(i, spot.x, spot.y, spot.z, part);
      end.setXYZW(i, s.end.x, s.end.y, s.end.z, s.long);
      if (!this.grips) return;
      const { place, turn } = this.grips.geometry.attributes;
      const q = new THREE.Quaternion().setFromUnitVectors(THREE.Object3D.DEFAULT_UP, out.copy(spot).sub(s.end).lengthSq() > 1e-4 ? out.normalize() : out.set(0, 1, 0));
      place.setXYZW(i, s.end.x, s.end.y, s.end.z, 1);
      turn.setXYZW(i, q.x, q.y, q.z, q.w);
    });
    for (const a of [top, knee, end]) a.needsUpdate = true;
    if (this.grips) for (const name of ['place', 'turn']) this.grips.geometry.attributes[name].needsUpdate = true;
  }

  dispose() { this.rush.stop(); if (this.game.slings === this) this.game.slings = null; }
}

