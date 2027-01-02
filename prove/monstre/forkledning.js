// Når du har valgt et monster på tavla bak speilet, er du det. Armene følger dine egne hender, både foran deg og i speilet.
import * as THREE from 'three';
import { beast } from './dotter.js';
import { Figure } from './figur.js';
import { HELD as HOLDS, basis, bendArm, natural, setWorld, thinned } from './kropp.js';
import { Chains } from './motorsag.js';
import { formOf } from './livsform.js';
import { Shield } from './skjold.js';
import { Engine } from './stemme.js';

const SIDES = ['L', 'R'];
const NECK = ['Hals0', 'Hals1', 'Hals2', 'Hals3', 'Hals4', 'Hals5', 'Hals6'];
const HIDDEN = 0.0001;       // så liten blir hodet når du ser ut av det selv
const REACH = 0.62;          // så lang er armen din fra skulder til hånd, i meter, når spillet måler hvor langt du strekker deg
const TALLEST = 2.35;        // høyere enn dette blir de ikke i speilet, for der er det tak
const EYES = 0.75;           // så høyt er øynene til apen, og alt i spillet er laget for det
const BROW = 0.1;            // så langt over leddet i nakken er øynene på figuren, i meter
const PLAIN = [1, 1, 1];
const HELD = [0.27, 0.3, 0.4]; // på skjerm: så langt ut til siden, ned og fram fra øynene holder du hendene, i meter. De med tykke armer har sitt eget, hold i KINDS
const ARM = 0.06;            // så langt fra midten av armen, i meter på figuren, er det fortsatt arm og ikke vinge
const EDGE = 0.17;           // og så bred er kanten av vingen du ser selv
const SHORT = 0.74;          // i brillene er armene så lange i alt, i meter. Er de lengre, stikker albuene ut og armene brettes sammen foran ansiktet
const THICK = { arm: 0.085, hand: 0.105 }; // og så tykke, fra midten og ut. Tykke nok til at de er like dem i speilet, for Martin likte store armer
const NEAR = 0.17;           // nærmere øynene enn dette synes ikke kroppen din
const TWIST = 0.5;           // så mye av vridningen i håndleddet tar underarmen
const STRIDE = { Gå: 1.2, Løp: 3.0 }; // farten bevegelsene er laget for, for dem som ikke har sin egen
const SAWING = [1, 3.2];     // så fort svinger du armen når sagene begynner å ruse, og når de ikke ruser mer av det, i meter i sekundet
const SWUNG = 0.65;          // så mye gass gir det. Full gass er for evnen, ellers hyler de for hvert skritt du tar med armene
const MINE = 0.5;            // så høyt går dine egne sager, som du har rett ved ørene hele tiden
const SPIN = [5, 34];        // hvor fort sagbladet går når armen er i ro, og når du svinger den

const [a, b, axis] = Array.from({ length: 3 }, () => new THREE.Vector3());
const q = new THREE.Quaternion();
const frame = new THREE.Matrix4();
const up = new THREE.Vector3(0, 1, 0);

// På skjermen har du ingen hender. Da holder monsteret armene fram foran seg, og strekker dem når grab er 1.
export function heldOut(head, forward, time, { hold } = {}, grab = 0) {
  const [wide, low, ahead] = hold ?? HELD;
  const flat = new THREE.Vector3(forward.x, 0, forward.z).normalize();
  const near = hold ? 0.4 : 1; // tykke armer skal ikke samles midt i bildet
  const down = Math.max(0, -forward.y) * (hold ? 0.45 : 0.2); // ser du ned, går hendene til siden og bakover, så du ser hvor du går
  const out = {};
  for (const [side, m] of [['L', 1], ['R', -1]]) {
    const w = m * (wide - 0.1 * near * grab + 0.5 * down);
    const y = 0.02 * Math.sin(time * 1.7 + m) - low + 0.12 * near * grab;
    out[side] = { position: head.clone().addScaledVector(flat, ahead + 0.22 * grab - down).add(b.set(flat.z * w, y, -flat.x * w)), direction: flat.clone().add(b.set(0, 0.25, 0)).normalize(), up: new THREE.Vector3(0, 1, 0) };
  }
  return out;
}

export class Disguise {
  constructor(file, kind, light, name = '') {
    this.kind = kind;
    this.figure = new Figure(file, light, { own: true, wet: 1, form: formOf(kind.figure ?? name) });
    beast(this.figure, kind.figure ?? name);
    this.root = this.figure.root;
    this.root.visible = false;
    this.figure.uniforms.uWet.value = kind.wet ?? 1;
    this.figure.uniforms.uDried.value *= kind.dried ?? 1;
    this.figure.root.scale.setScalar(kind.fit ?? 1);
    for (const o of this.figure.meshes) {
      const [tint, glow] = [kind.tint?.[o.name], kind.glow?.[o.name]];
      if (tint) o.material.color.setRGB(...tint);
      if (glow) o.material.userData.glow.setRGB(...glow);
    }
    this.figure.rot?.set(kind.rots ? 0 : 1); // på tavla er THE TEDDY snill og ROTTEN TEDDY råtten, og slik er du også. Ingen av dem skifter underveis
    this.chains = Chains.in(this.figure) ? new Chains(this.figure) : null;
    if (this.figure.actions.Stå) this.figure.play('Stå'); // den største har ingen egne bevegelser
    this.figure.update(0, a.set(0, 0, 0));
    this.root.updateWorldMatrix(true, true);
    const { bones } = this.figure;
    this.neck = NECK.map((n) => bones[n]).filter(Boolean);
    // Slik armene er i ro. De bøyes herfra hver gang, så de aldri vrir seg rundt.
    this.rest = new Map(SIDES.flatMap((s) => [`Overarm${s}`, `Underarm${s}`, `Hånd${s}`]).filter((n) => bones[n]).map((n) => [bones[n], bones[n].quaternion.clone()]));
    const at = (n) => bones[n].getWorldPosition(new THREE.Vector3());
    this.armed = Boolean(bones.OverarmR && bones.UnderarmR && bones.HåndR); // ormen og romvesenet har ingen armer
    this.long = 1.65 * REACH;
    if (this.armed) {
      const [s, e, h] = ['OverarmR', 'UnderarmR', 'HåndR'].map(at);
      this.long = s.distanceTo(e) + e.distanceTo(h);
    }
    // De som går på to bein, har armer som passer til kroppen, og blir ikke strukket.
    this.upright = Boolean(kind.upright || (bones.LeggR && this.long < 0.9));
    // Høyden til det øverste på figuren, så den får plass i speilet.
    const box = new THREE.Box3();
    for (const o of this.figure.meshes) { o.computeBoundingBox?.(); box.union((o.boundingBox ?? o.geometry.boundingBox ?? new THREE.Box3()).clone().applyMatrix4(o.matrixWorld)); }
    this.size = Math.min(kind.size ?? 1, TALLEST / Math.max(0.3, box.max.y));
    this.tall = box.max.y * this.size * (kind.low ?? 1);
    // Så mye høyere enn apen ser du ut, så du ser ut av øynene og ikke magen.
    this.lift = Math.max(0, (kind.eye ?? at('Hode').y + BROW) * this.size * (kind.low ?? 1) - EYES);
    this.split();
    this.learn();
    if (kind.shield) {
      this.shield = new Shield(this.figure);
      this.root.add(this.shield.group);
      this.shield.wear(kind.shield, kind.shield);
    }
    this.blade = this.spin = 0;
    this.last = null;
  }

  // Trekantene i hodet og halsen legges bakerst, så de kan hoppes over når du ser ut av hodet selv.
  // Ellers blir kanten av halsen strukket som en vifte foran øynene på dem som har stor man eller lang hals.
  split() {
    const top = this.neck[0] ?? this.figure.bones.Hode;
    for (const o of this.figure.meshes) {
      const { geometry } = o;
      if (!o.isSkinnedMesh || !geometry.index) continue;
      if (geometry.userData.body === undefined) {
        const above = o.skeleton.bones.map((bone) => { for (let p = bone; p; p = p.parent) if (p === top) return true; return false; });
        // Bamsene har kragen i samme nett som øynene. Den sitter på brystet, men rett foran øynene dine.
        if (o.name.endsWith('Øyne')) o.skeleton.bones.forEach((bone, k) => { if (bone.name === 'Bryst') above[k] = true; });
        const { skinIndex, skinWeight } = geometry.attributes;
        const part = new Uint8Array(skinIndex.count);
        for (let i = 0; i < part.length; i++) for (let k = 0; k < 4; k++) if (above[skinIndex.getComponent(i, k)] && skinWeight.getComponent(i, k) > 0.02) part[i] = 1;
        const held = this.crop(o);
        if (this.kind.wings) this.sail(o, part);
        const { array } = geometry.index;
        const [body, rest] = [[], []];
        for (let i = 0; i < array.length; i += 3) {
          const three = [array[i], array[i + 1], array[i + 2]];
          (three.some((k) => part[k]) || three.every((k) => held[k] < 0.6) ? rest : body).push(...three);
        }
        array.set(body);
        array.set(rest, body.length);
        geometry.index.needsUpdate = true;
        geometry.userData.body = body.length;
      }
      // Andre figurer kan bruke samme nett, så det gjelder bare mens denne tegnes.
      o.onBeforeRender = () => { if (this.headless) o.geometry.setDrawRange(0, geometry.userData.body); };
      o.onAfterRender = () => o.geometry.setDrawRange(0, Infinity);
    }
  }

  // Husker hvordan armene er vridd når de holdes rett fram. Derfra vris de etter albuen og håndleddet ditt, så de aldri spretter rundt.
  learn() {
    if (!this.armed) return;
    const { bones } = this.figure;
    this.homes = {};
    this.root.updateWorldMatrix(true, true);
    const middle = SIDES.map((s) => bones[`Overarm${s}`].getWorldPosition(new THREE.Vector3())).reduce((x, y) => x.add(y)).multiplyScalar(0.5);
    for (const side of SIDES) {
      const m = side === 'L' ? 1 : -1;
      const hand = { position: middle.clone().add(b.set(0.3 * this.long * m, -0.2 * this.long, 0.6 * this.long)), direction: new THREE.Vector3(0, 0, 1), up: new THREE.Vector3(0, 1, 0) };
      bendArm(bones, side, hand, 0);
      const turns = this.frames(side, hand);
      const shaft = this.shaft(side);
      if (shaft) setWorld(bones[`Hånd${side}`], q.setFromAxisAngle(hand.direction, Math.atan2(shaft.x, shaft.y)).multiply(bones[`Hånd${side}`].getWorldQuaternion(new THREE.Quaternion())).clone());
      this.homes[side] = ['Overarm', 'Underarm', 'Hånd'].map((n, i) => turns[i].invert().multiply(bones[n + side].getWorldQuaternion(new THREE.Quaternion())));
    }
    for (const [bone, home] of this.rest) { bone.quaternion.copy(home); bone.scale.setScalar(1); }
    this.root.updateWorldMatrix(true, true);
  }

  // Holder hånden i et spyd, skal det peke dit tommelen din peker. Svarer med veien det peker nå, når hånden peker rett fram.
  shaft(side) {
    const palm = this.figure.bones[`Hånd${side}`];
    const from = palm.getWorldPosition(new THREE.Vector3());
    let best = null;
    let most = HOLDS;
    for (const o of this.figure.meshes) {
      const bone = o.skeleton?.bones.indexOf(palm) ?? -1;
      if (bone < 0) continue;
      const { position, skinIndex, skinWeight } = o.geometry.attributes;
      for (let i = 0; i < position.count; i++) for (let k = 0; k < 4; k++) {
        if (skinIndex.getComponent(i, k) !== bone || skinWeight.getComponent(i, k) < 0.9) continue;
        o.applyBoneTransform(i, a.fromBufferAttribute(position, i)).applyMatrix4(o.matrixWorld).sub(from);
        const far = Math.hypot(a.x, a.y);
        if (far > most) { most = far; best = a.clone(); }
      }
    }
    return best;
  }

  // Hvilken vei overarmen, underarmen og hånden er vendt nå: langs armen, og bort fra albuen.
  frames(side, hand) {
    const [s, e, h] = ['Overarm', 'Underarm', 'Hånd'].map((n) => this.figure.bones[n + side].getWorldPosition(new THREE.Vector3()));
    const [upper, lower] = [e.clone().sub(s).normalize(), h.clone().sub(e).normalize()];
    const away = s.clone().add(h).multiplyScalar(0.5).sub(e); // fra albuen og inn mot midten av armen
    if (away.lengthSq() < 1e-7) away.set(0, 1, 0);
    const square = (v, along) => v.addScaledVector(along, -v.dot(along)).normalize();
    const above = square(away.clone(), lower);
    const thumb = square((hand.up ?? above).clone(), hand.direction);
    if (thumb.lengthSq() < 0.5) thumb.copy(above);
    const twist = hand.up ? square(hand.up.clone(), lower) : above.clone();
    const angle = twist.lengthSq() < 0.5 ? 0 : Math.atan2(a.crossVectors(above, twist).dot(lower), above.dot(twist));
    return [basis(upper, square(away.clone(), upper), new THREE.Quaternion()), basis(lower, above.applyAxisAngle(lower, angle * TWIST), new THREE.Quaternion()), basis(hand.direction, thumb, new THREE.Quaternion())];
  }

  // Tynnere armer når du ser dem selv i brillene, og de ekte i speilet. size er hvor stor figuren er da.
  slim(on, size = 1) {
    if (on && !this.thin && this.armed) {
      this.thin = [];
      const done = new Map();
      for (const o of this.figure.meshes) {
        const { geometry, skeleton } = o;
        if (!skeleton || !geometry.attributes.skinIndex) continue;
        if (!done.has(geometry)) done.set(geometry, thinned(geometry, skeleton, { arm: THICK.arm / size, hand: THICK.hand / size }));
        const made = done.get(geometry);
        if (made) o.geometry = made.geometry;
      }
      this.thin = [...done.values()].filter(Boolean);
    }
    for (const { geometry, thin, full } of this.thin ?? []) geometry.setAttribute('position', on ? thin : full);
  }

  // Av din egen kropp ser du bare armene. Brystet og ryggen er hule, så ellers ser du ned i et hull med kant rundt når du ser ned,
  // og de lutende har dem rett foran øynene når de går.
  // Svarer med hvor mye hvert hjørne hører til armen, fra 0 til 1. Kanten mot skulderen klippes jevnt i figur.js.
  crop({ skeleton, geometry }) {
    const { skinIndex, skinWeight } = geometry.attributes;
    const held = new Float32Array(skinIndex.count).fill(this.armed ? 0 : 1);
    if (this.armed) {
      const arm = skeleton.bones.map((bone) => { for (let p = bone; p; p = p.parent) if (p.name.startsWith('Overarm')) return true; return false; });
      for (let i = 0; i < held.length; i++) for (let k = 0; k < 4; k++) if (arm[skinIndex.getComponent(i, k)]) held[i] += skinWeight.getComponent(i, k);
    }
    geometry.setAttribute('arm', new THREE.BufferAttribute(held, 1));
    return held;
  }

  // Huden på en vinge folder seg sammen rett foran øynene når du bøyer armen. Du ser armen selv, og en smal kant av vingen ut mot spissen.
  sail({ geometry, skeleton: { bones, boneInverses } }, part) {
    const at = (n) => new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().copy(boneInverses[bones.findIndex((o) => o.name === n)]).invert());
    const { position } = geometry.attributes;
    for (const side of SIDES) {
      const [s, e, h] = ['Overarm', 'Underarm', 'Hånd'].map((n) => at(n + side));
      const m = Math.sign(h.x);
      const tip = h.clone();
      for (let i = 0; i < part.length; i++) if (position.getX(i) * m > tip.x * m) tip.fromBufferAttribute(position, i);
      const lines = [[new THREE.Line3(s, e), ARM], [new THREE.Line3(e, h), ARM], [new THREE.Line3(h, tip), EDGE]];
      for (let i = 0; i < part.length; i++) {
        a.fromBufferAttribute(position, i);
        if (a.x * m > s.x * m && lines.every(([l, wide]) => l.closestPointToPoint(a, true, b).distanceTo(a) > wide)) part[i] = 1;
      }
    }
  }

  update(delta, { me, head, forward, hands, signs = null, on }) {
    this.time = (this.time ?? 0) + delta;
    this.real = Boolean(hands.L || hands.R);
    if (!this.real) hands = heldOut(head, forward, this.time, this.kind);
    // En gest på skjerm går ut fra der armene er.
    if (signs) hands = { ...hands, ...Object.fromEntries(Object.entries(signs).map(([side, h]) => [side, { ...h, position: hands[side].position.clone().lerp(h.position, h.on), direction: hands[side].direction.clone().lerp(h.direction, h.on).normalize(), up: hands[side].up.clone().lerp(h.up, h.on).normalize() }])) };
    Object.assign(this, { me, head, forward, hands });
    this.root.visible = this.on = on && me.root.visible;
    if (!this.on) return;
    me.root.visible = false;
    this.whirl(delta, head);
    this.wear();
    this.chains?.update(delta, this.gas);
    this.strap(delta);
  }

  // Slik en venn over nett ser ut for deg, stående på floor. eye er dine egne øyne.
  appear(delta, { me, head, forward, hands, floor, eye, on }) {
    Object.assign(this, { me, head, forward, hands });
    this.root.visible = this.on = on;
    me.root.visible = false;
    if (!on) return;
    this.whirl(delta, eye);
    this.show(floor);
    this.figure.spot = this.root.position;
    this.chains?.update(delta, this.gas);
    this.strap(delta);
  }

  // Skjoldet er spent på utsiden av venstre underarm og følger den. Det får ikke styre armen din, slik det gjør når de jager deg.
  strap(delta) {
    const { shield, root, figure: { bones }, forward } = this;
    if (!shield) return;
    shield.aside = 1;
    shield.update(delta, { root, bones, open: true, shown: true });
    const [from, to] = [bones.UnderarmL.getWorldPosition(new THREE.Vector3()), bones.HåndL.getWorldPosition(new THREE.Vector3())];
    const along = to.clone().sub(from).normalize();
    const out = new THREE.Vector3(forward.z, 0, -forward.x).normalize().multiplyScalar(0.8).add(b.set(forward.x, 0, forward.z).normalize().multiplyScalar(0.7));
    out.addScaledVector(along, -out.dot(along)).normalize();
    const { group } = shield;
    group.position.copy(root.worldToLocal(from.lerp(to, 0.5).addScaledVector(out, 0.1)));
    const high = new THREE.Vector3(0, 1, 0);
    high.addScaledVector(out, -high.dot(out)).normalize();
    group.quaternion.setFromRotationMatrix(frame.makeBasis(axis.crossVectors(high, out).normalize(), high, out)).premultiply(root.getWorldQuaternion(q).invert());
    group.updateWorldMatrix(false, true);
  }

  whirl(delta, eye) {
    const { hands, head } = this;
    this.unbend();
    this.tread();
    this.figure.update(delta, eye);
    // Bladet får full fart når du svinger sagarmen.
    const held = SIDES.map((side) => hands[side]?.position.clone().sub(head));
    const [swing, right] = held.map((hand, i) => (hand && this.last?.[i] && delta ? hand.distanceTo(this.last[i]) / delta : 0));
    this.last = held;
    this.rage = Math.max(0, (this.rage ?? 0) - delta); // evnen, se monsterevner.js
    const wild = swing > 1.2 || this.rage > 0;
    this.spin += ((wild ? SPIN[1] : SPIN[0]) - this.spin) * Math.min(1, delta * 3);
    this.blade = (this.blade + this.spin * delta) % (2 * Math.PI);
    this.sawHome ??= this.figure.bones.Sag?.quaternion.clone();
    this.figure.bones.Sag?.quaternion.copy(this.sawHome).multiply(q.setFromAxisAngle(axis.set(0, 1, 0), this.blade));
    this.gas = this.rage > 0 ? 1 : SWUNG * THREE.MathUtils.smoothstep(Math.max(swing, right), ...SAWING);
    this.disc = (this.disc ?? 0) + ((this.rage > 0 ? 1 : 0) - (this.disc ?? 0)) * (1 - Math.exp(-delta * 6));
  }

  // Lyden av sagene. De med motorsager har den på hele tiden, og de med sagblad bare når de bruker evnen. sound er lyden i rommet.
  // Er det en venn, er at hodet og walls hvor mange vegger det er mellom dere. Uten at er det deg selv, og da høres den midt i hodet.
  rev(sound, { at = null, walls = 0 } = {}) {
    if (!sound || !(this.chains || this.figure.bones.Sag)) return;
    if (this.saws?.sound !== sound) { // et nytt sted har sin egen lyd
      this.hush();
      if (!this.on) return;
      const { context, master } = sound;
      const [way, dull] = at ? [sound.way(at.toArray(), 2.5), new BiquadFilterNode(context, { type: 'lowpass', frequency: 18000 })] : [];
      dull?.connect(way);
      this.saws = { sound, way, dull, engine: new Engine(context, dull ?? master, master) };
    }
    const { way, dull, engine } = this.saws;
    const gas = this.chains?.gas ?? this.disc;
    if (this.on && (this.chains || gas > 0.03)) engine.run(gas, at ? 1 : MINE); else engine.rest();
    if (!at) return;
    const now = sound.context.currentTime;
    for (const axis of ['x', 'y', 'z']) way[`position${axis.toUpperCase()}`].setTargetAtTime(at[axis], now, 0.04);
    dull.frequency.setTargetAtTime([18000, 2000, 1200, 800][walls], now, 0.1);
  }

  bite() { this.saws?.engine.bite(); }

  hush() {
    this.saws?.engine.stop();
    this.saws?.way?.disconnect();
    this.saws = null;
  }

  // Beina går når du flytter deg, så føttene ikke glir bortover. Litt slingring ved overgangene, så den ikke skifter fram og tilbake.
  tread() {
    const { figure, me, size, kind } = this;
    const { actions } = figure;
    if (!actions.Stå || !actions.Gå) return;
    const { speed } = me;
    const gait = this.gait ?? 'Stå';
    this.gait = speed < (gait === 'Stå' ? 0.35 : 0.2) ? 'Stå' : actions.Løp && speed > (gait === 'Løp' ? 1.8 : 2.3) ? 'Løp' : 'Gå';
    const pace = { ...STRIDE, ...kind.stride }[this.gait];
    figure.play(this.gait, pace ? { speed: THREE.MathUtils.clamp(speed / pace / size, 0.5, 2.4) } : {});
  }

  // Slik du ser deg selv: armene fra dine egne skuldre, og ikke noe hode foran øynene.
  wear() {
    const { me, head } = this;
    const size = !this.armed ? Math.min(1, this.size) : this.real ? Math.min(this.upright ? 1 : Infinity, SHORT / this.long) : this.upright ? 1 : (1.65 * REACH) / this.long;
    if (this.real) this.slim(true, size);
    this.pose({ size, headless: true });
    this.figure.uniforms.uMine.value = NEAR;
    this.figure.uniforms.uHazeMix.value = 0;
    this.figure.uniforms.uTorch.value = 0.5;
    this.figure.spot = head;
    if (!this.armed) {
      // Uten armer og skuldre er det hodet som skal være der hodet ditt er.
      this.root.position.add(head).sub((this.neck[0] ?? this.figure.bones.Hode).getWorldPosition(a));
      this.root.updateWorldMatrix(true, true);
      return;
    }
    const mine = SIDES.map((s) => me.figure.bones[`Overarm${s}`].getWorldPosition(new THREE.Vector3()));
    const own = SIDES.map((s) => this.figure.bones[`Overarm${s}`].getWorldPosition(new THREE.Vector3()));
    this.root.position.add(mine[0].add(mine[1]).multiplyScalar(0.5)).sub(own[0].add(own[1]).multiplyScalar(0.5));
    this.root.updateWorldMatrix(true, true);
    this.arms((side) => this.hands[side].position);
  }

  // Slik du ser ut i speilet: hele monsteret i sin egen størrelse. Strekker du armene helt ut, gjør det også det.
  show(floor = null) {
    const { me, head, size } = this;
    this.slim(false);
    this.pose({ size, headless: false });
    this.figure.uniforms.uMine.value = 0;
    this.root.position.set(head.x, floor ?? 0, head.z);
    this.root.updateWorldMatrix(true, true);
    const more = (this.long * size) / ((this.upright ? 1 : 1.65) * REACH);
    this.arms((side) => {
      const from = me.figure.bones[`Overarm${side}`].getWorldPosition(a);
      const to = this.figure.bones[`Overarm${side}`].getWorldPosition(new THREE.Vector3());
      const shoulder = to.clone();
      to.addScaledVector(b.copy(this.hands[side].position).sub(from), more);
      if (this.upright) to.copy(natural(shoulder, to, this.long * size)); // de har korte armer, og skal ikke se ut som strikk
      to.y = Math.max(to.y, (floor ?? 0) + 0.05);
      return to;
    });
    this.nod();
    if (floor !== null) return; // lyset i speilet er sitt eget
    this.figure.uniforms.uHazeMix.value = 0;
    this.figure.uniforms.uTorch.value = 0.9;
  }

  pose({ size, headless }) {
    this.headless = headless;
    const { bones } = this.figure;
    const { low = 1, head = 1, skull = PLAIN, jaw = PLAIN } = this.kind;
    this.root.scale.set(size, headless ? size : size * low, size); // et trykket monster kan ikke bøye armene helt riktig, så det er det bare i speilet
    this.root.rotation.set(0, this.me.turn, 0);
    for (const [bone, home] of this.rest) { bone.quaternion.copy(home); bone.scale.setScalar(1); }
    const top = this.neck[0] ?? bones.Hode;
    bones.Hode.scale.set(...skull).multiplyScalar(head);
    bones.Kjeve?.scale.set(...jaw);
    if (headless) top.scale.setScalar(HIDDEN);
    else if (top !== bones.Hode) top.scale.setScalar(1);
    this.root.updateWorldMatrix(true, true);
  }

  arms(place) {
    if (!this.armed) return;
    const { bones } = this.figure;
    for (const side of SIDES) {
      const hand = this.hands[side];
      if (!hand) continue;
      bendArm(bones, side, { position: place(side), direction: hand.direction }, this.me.turn);
      const turns = this.frames(side, hand);
      ['Overarm', 'Underarm', 'Hånd'].forEach((n, i) => setWorld(bones[n + side], turns[i].multiply(this.homes[side][i])));
    }
  }

  // Hodet følger ditt eget, opp, ned og til siden. Har det lang hals, bøyer hele halsen seg.
  nod() {
    this.unbend();
    const { Hode } = this.figure.bones;
    const { forward } = this;
    const bend = [...this.neck, Hode];
    const off = Math.atan2(forward.x, forward.z) - this.me.turn;
    const side = Math.atan2(Math.sin(off), Math.cos(off)) / bend.length;
    const down = -Math.asin(THREE.MathUtils.clamp(forward.y, -0.9, 0.9)) * 0.7 / bend.length;
    this.kept = bend.map((bone) => [bone, bone.quaternion.clone()]);
    axis.set(Math.cos(this.me.turn), 0, -Math.sin(this.me.turn));
    for (const bone of bend) {
      const world = bone.getWorldQuaternion(new THREE.Quaternion());
      world.premultiply(q.setFromAxisAngle(axis, down)).premultiply(q.setFromAxisAngle(up, side));
      bone.quaternion.copy(bone.parent.getWorldQuaternion(q).invert().multiply(world));
      bone.updateWorldMatrix(false, true);
    }
  }

  // Retter ut nakken igjen. Titanen har ingen bevegelse som gjør det for oss, så ellers bøyes hodet litt mer for hvert bilde til det går rundt.
  unbend() {
    for (const [bone, home] of this.kept ?? []) bone.quaternion.copy(home);
    this.kept = null;
  }

  // Tilbake til slik du ser deg selv, etter at speilbildet er tegnet.
  back() {
    this.unbend();
    this.wear();
  }

  dispose() {
    this.gone = true;
    this.hush();
    for (const { geometry } of this.thin ?? []) geometry.dispose();
    this.figure.dispose();
  }
}
