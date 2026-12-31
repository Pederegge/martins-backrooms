// Kølla til den svære gongen: skaft av tre med snor rundt grepet, og et mykt, rundt hode av filt. Den henger på en krok på stativet.
// I starten av historien finner Pip den og gir den til deg. Etterpå henger den der, og i brillene tar du den med grepsknappen.
// Den hopper aldri fra et sted til et annet: hver gang noen andre tar den, glir den dit. Hva som skjer når den treffer, står i storgong.js.
import * as THREE from 'three';
import { CLOTH, PLAIN, Pile } from './ruinlys.js';

const V = (...a) => new THREE.Vector3(...a);
const [UP, SMOOTH] = [V(0, 1, 0), THREE.MathUtils.smoothstep];
const [LONG, GRIP, HEAD] = [0.6, 0.09, 0.54]; // hele kølla, der hånden holder, og midten av hodet
const REACH = 0.3;                       // så nær må hånden være for å ta den
const [LIFT, BLOW, SWING] = [0.2, 0.32, 0.8]; // slaget på skjerm: løftet, treffet, og når den er tilbake
const FALLS = 9.8;

function shape(wood) {
  const pile = new Pile();
  const [HANDLE, CORD, FELT, GOLD] = [[1.5, 0.95, 0.55], [2.4, 0.55, 0.35], [2.7, 2.15, 1.5], [2.5, 1.6, 0.5]];
  const turned = (points, kind, tint, uv = 1) => { // rundt skaftet, med mønsteret i riktig størrelse
    const g = new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), 20);
    const at = g.attributes.uv;
    for (let i = 0; i < at.count; i++) at.setXY(i, at.getX(i) * 0.3 * uv, at.getY(i) * 0.3 * uv);
    pile.as(kind).add(g, new THREE.Matrix4(), tint);
  };
  turned([[0, 0], [0.018, 0.002], [0.024, 0.014], [0.021, 0.03], [0.016, 0.05], [0.0155, 0.3], [0.019, 0.46], [0.019, 0.5]], PLAIN, HANDLE);
  for (let i = 0; i < 9; i++) turned([[0.0165, 0.052 + i * 0.012], [0.0215, 0.058 + i * 0.012], [0.0165, 0.064 + i * 0.012]], CLOTH, CORD.map((c) => c * (i % 2 ? 0.86 : 1))); // snora i grepet
  turned([[0.018, 0.435], [0.027, 0.44], [0.028, 0.455], [0.018, 0.462]], PLAIN, GOLD);
  turned([[0, 0.455], [0.05, 0.458], [0.082, 0.474], [0.098, 0.505], [0.101, HEAD], [0.096, 0.575], [0.076, 0.602], [0.04, 0.614], [0, 0.616]], CLOTH, FELT, 2);
  turned([[0.1, 0.524], [0.106, 0.53], [0.107, 0.548], [0.1, 0.556]], CLOTH, CORD, 2); // båndet rundt hodet
  const loop = new THREE.TorusGeometry(0.03, 0.005, 6, 18).translate(0, -0.026, 0);
  pile.as(CLOTH).add(loop, new THREE.Matrix4(), CORD);
  const mesh = pile.mesh(wood);
  mesh.frustumCulled = true;
  return mesh;
}

export class Mallet {
  // hook er kroken på stativet, der snora henger.
  constructor(gong, parent, wood, hook) {
    Object.assign(this, { gong, game: gong.game, hook, state: 'krok', side: 'R', k: 1, need: 1, swing: null, tip: V(), at: hook.clone(), turn: new THREE.Quaternion(), offers: 0, down: {} });
    this.from = { at: V(), turn: new THREE.Quaternion() };
    this.mesh = shape(wood);
    parent.add(this.mesh);
    this.settle(this.pose());
    this.place();
  }

  get held() { return this.state === 'hånd'; }

  get free() { return ['krok', 'gulv'].includes(this.state); }

  // Der den skal være nå, og hvilken vei den peker.
  pose() {
    const { state, game } = this;
    if (state === 'krok') return { at: this.hook, way: V(0, -1, 0), slip: -0.05 };
    if (state === 'venn') return { ...this.carrier(), slip: GRIP };
    if (state !== 'hånd') return null;
    if (game.inVR) {
      const h = game.hands()[this.side];
      return h ? { at: h.position.clone().addScaledVector(h.direction, 0.05), way: h.direction.clone().addScaledVector(h.up ?? UP, 0.45).normalize(), slip: GRIP } : null;
    }
    // På skjerm er den nede til høyre. I slaget løftes den, og så går den rett fram.
    const t = this.swing ?? -1;
    const [up, hit] = [SMOOTH(t, 0, LIFT) * (1 - SMOOTH(t, LIFT, BLOW)), SMOOTH(t, LIFT, BLOW) * (1 - SMOOTH(t, BLOW + 0.08, SWING))];
    const far = THREE.MathUtils.clamp(this.gong.place.setY(game.head.y).distanceTo(game.head) - 0.6, 0.85, 1.25); // så langt fram hånden går, så den når skiva
    const [at, to] = [V(0.25, -0.25, -0.5), V(0.13, 0.1, -0.95)];
    at.lerp(V(0.34, -0.08, -0.45), up).lerp(V(0.12, -0.12, -far), hit);
    to.lerp(V(0.46, 0.5, -0.2), up).lerp(V(0.02, 0.1, -far - 0.65), hit);
    const { matrixWorld } = game.camera;
    at.applyMatrix4(matrixWorld);
    return { at, way: to.applyMatrix4(matrixWorld).sub(at).normalize(), slip: GRIP };
  }

  settle(p) {
    this.turn.setFromUnitVectors(UP, p.way);
    this.at.copy(p.at).addScaledVector(p.way, -p.slip);
  }

  place() {
    this.mesh.position.copy(this.at);
    this.mesh.quaternion.copy(this.turn);
    this.tip.set(0, HEAD, 0).applyQuaternion(this.turn).add(this.at);
  }

  // Noen andre har den fra nå av, og den glir dit på så mange sekunder.
  go(state, seconds = 0.35) {
    this.from.at.copy(this.at);
    this.from.turn.copy(this.turn);
    Object.assign(this, { state, k: 0, need: seconds });
    if (state !== 'hånd') this.swing = null;
  }

  // Vennen som bærer den. hand svarer med stedet for hånden.
  carry(hand) { this.carrier = hand; this.go('venn', 0.3); this.click(); }

  take(side = 'R') {
    this.side = side;
    this.go('hånd', 0.22);
    this.click();
    const { game } = this;
    game.shudder?.(0.45, 90, game.inVR ? side : null);
  }

  click() { this.game.sound?.from('kokos', this.at.toArray(), { level: 0.35, rate: 1.7, reach: 3 }); }

  hang() { this.go('krok', 0.5); }

  // Du slipper den når du må løpe.
  drop() {
    if (this.free || this.state === 'faller') return;
    Object.assign(this, { state: 'faller', swing: null, speed: V(0, 0.6, 0), spin: 0 });
    this.from.turn.copy(this.turn);
    const way = UP.clone().applyQuaternion(this.turn).setY(0);
    this.flat = new THREE.Quaternion().setFromUnitVectors(UP, (way.lengthSq() > 0.01 ? way : V(1, 0, 0)).normalize());
  }

  // Er en hånd nær nok til å ta den?
  reaches(hand) {
    const end = V(0, LONG, 0).applyQuaternion(this.turn).add(this.at);
    return new THREE.Line3(this.at, end).closestPointToPoint(hand.position, true, V()).distanceTo(hand.position) < REACH;
  }

  // Slaget på skjerm. Henger den på kroken, tar du den først. done kalles når den treffer.
  strike(done) {
    if (this.swing !== null || this.state === 'venn' || this.state === 'faller') return;
    this.back = this.free;
    if (this.free) this.take();
    Object.assign(this, { swing: this.back ? -0.24 : 0, done });
  }

  update(delta, floor) {
    const { game } = this;
    if (this.swing !== null) {
      this.swing += delta;
      if (this.done && this.swing >= BLOW) { const { done } = this; this.done = null; done(); }
      if (this.swing > SWING) { this.swing = null; if (this.back) this.hang(); }
    }
    if (this.state === 'faller') {
      this.speed.y -= FALLS * delta;
      this.at.addScaledVector(this.speed, delta);
      this.spin = Math.min(1, this.spin + delta * 3);
      this.turn.slerpQuaternions(this.from.turn, this.flat, SMOOTH(this.spin, 0, 1));
      if (this.at.y < floor + 0.1) { this.at.y = floor + 0.1; this.turn.copy(this.flat); this.state = 'gulv'; game.sound?.from('stot', this.at.toArray(), { level: 0.5, rate: 1.5, reach: 5 }); }
    } else {
      const p = this.pose();
      this.k = Math.min(1, this.k + delta / this.need);
      if (p) this.settle(p);
      if (p && this.k < 1) { const k = SMOOTH(this.k, 0, 1); this.at.lerpVectors(this.from.at, this.at, k); this.turn.slerpQuaternions(this.from.turn, this.turn.clone(), k); }
    }
    this.place();
    game.club = this.held && !game.inVR && this.k > 0.5 ? { at: V(0, GRIP, 0).applyQuaternion(this.turn).add(this.at), way: UP.clone().applyQuaternion(this.turn) } : null; // neven på skjerm, se skjermhender.js
    this.mesh.visible = this.gong.group.visible && !(this.held && (game.trip || game.quest?.finale)); // hendene er ikke med i filmene
  }

  // I brillene: klemmer du rundt den, har du den. Slipper du, går den tilbake på kroken. keeps er sant i starten, da blir den i hånden.
  grab({ keeps = false, busy = () => false } = {}) {
    const { game } = this;
    if (!game.inVR) return;
    for (const [side, hand] of Object.entries(game.hands())) {
      const now = Boolean(hand && game.holding?.(side));
      if (now && !this.down[side] && this.free && !busy(side) && this.reaches(hand)) this.take(side);
      this.down[side] = now;
    }
    if (this.held && !keeps && !this.down[this.side]) this.hang();
  }

  dispose() { this.game.club = null; this.mesh.removeFromParent(); this.mesh.geometry.dispose(); }
}
