// Den svære gongen i paviljongen på toppen av jungelen. I starten av historien vil vennene at du skal slå på den, og det er lyden av den som kaller på UFO-en.
// Når du er ferdig med spillet, henger den der ennå. Da må du slå ordentlig, så historien ikke begynner på nytt uten at du vil det.
// Hva som skjer etter slaget, står i toppen.js og i heime.js.
import * as THREE from 'three';
import * as look from './flater.js';
import { Pile } from './ruinlys.js';

export const GONG = { x: 59.7, z: 28.7, h: 40, high: 1.62, r: 1.18, turn: Math.atan2(-3.7, -3.3) }; // vendt inn mot midten av paviljongen
const [THICK, NEAR] = [0.34, 2.9];       // så nær skiva må hånden være, og så nær må du stå for å slå på skjerm
const [TAP, HARD] = [0.7, 2.6];          // farten på hånden, i meter i sekundet: et lite slag, og et ordentlig
const [RINGS, REST, AGAIN] = [5, 0.9, 5]; // sekunder den svinger, før den kan slås igjen, og så lenge har du på det andre slaget på skjerm
const [WIDE, DEEP] = [1.55, 0.4];        // så stort er stativet, så du ikke går gjennom det
const V = (...a) => new THREE.Vector3(...a);

// Skiva: mørk bronse med en blank kul i midten, ringer utenpå hverandre og nagler langs kanten.
function disc() {
  const pile = new Pile();
  const shape = [[0, 0.2], [0.1, 0.19], [0.2, 0.13], [0.25, 0.07], [0.3, 0.05], [0.33, 0.075], [0.37, 0.05], [0.66, 0.045], [0.7, 0.075], [0.75, 0.045], [1.02, 0.03], [1.08, 0.06], [1.15, 0.03], [1.18, -0.12], [1.1, -0.12], [1.07, -0.02], [0, 0]];
  pile.add(new THREE.LatheGeometry(shape.map(([x, y]) => new THREE.Vector2(x, y)), 48).rotateX(Math.PI / 2), new THREE.Matrix4(), [1, 1, 1], 0.6);
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    pile.rod([Math.cos(a) * 0.88, Math.sin(a) * 0.88, 0.02], [Math.cos(a) * 0.88, Math.sin(a) * 0.88, 0.075], 0.038, [1.7, 1.35, 0.8], 8);
  }
  return pile.mesh(look.prop('#a8642a', { glow: 0.14, light: [0.95, 0.58, 0.28], shine: 2.2 }));
}

// Stativet: to røde stolper med gylne ringer, en bjelke som krummer seg opp i endene, og tau ned til skiva.
function frame(wood) {
  const pile = new Pile();
  const { r, high } = GONG;
  const [RED, GOLD] = [[1.5, 0.36, 0.24], [2.5, 1.6, 0.5]];
  const top = high + r + 0.3;
  for (const s of [-1, 1]) {
    const x = s * (r + 0.24);
    pile.tube([x, -0.05, 0], [x, 0.24, 0], 0.24, [0.9, 0.7, 0.5], 12, 0.2);
    pile.tube([x, 0.2, 0], [x, top + 0.12, 0], 0.125, RED, 12, 0.1);
    for (const y of [0.3, 1.1, 1.9, top - 0.16]) pile.tube([x, y, 0], [x, y + 0.1, 0], 0.155, GOLD, 12);
    for (const d of [-1, 1]) pile.rod([x, 0.75, 0], [x, 0.02, d * 0.42], 0.055, RED, 8);
    pile.tube([0, top, 0], [s * 1.35, top + 0.03, 0], 0.105, RED, 12);
    pile.tube([s * 1.32, top + 0.02, 0], [s * 1.75, top + 0.24, 0], 0.1, RED, 12, 0.05);
    pile.rod([s * 1.74, top + 0.23, 0], [s * 1.84, top + 0.34, 0], 0.065, GOLD, 10);
    pile.rod([s * 0.55, top, 0], [s * 0.55, high + Math.sqrt(1.1 - 0.55 ** 2), 0], 0.024, [1.4, 1.2, 0.8], 6);
  }
  return pile.mesh(wood);
}

export class BigGong {
  constructor(chapter) {
    const { game, bane, top } = chapter;
    Object.assign(this, { chapter, game, time: 0, ringing: 0, rest: 0, force: 0, call: 0, last: {}, onHit: null });
    this.group = new THREE.Group();
    this.group.position.set(GONG.x, GONG.h, GONG.z);
    this.group.rotation.y = GONG.turn;
    this.disc = disc();
    this.disc.position.y = GONG.high;
    this.group.add(this.disc, frame(bane.scenery.mats.wood));
    // Det lyseblå er det samme som på veien opp hit: her skal du.
    this.glow = new THREE.Mesh(new THREE.TorusGeometry(GONG.r + 0.07, 0.035, 8, 48), new THREE.MeshBasicMaterial({ color: '#6fd3ff', transparent: true, depthWrite: false, fog: false, opacity: 0 }));
    this.glow.position.set(0, GONG.high, 0.08);
    // Bølgene av lyd etter slaget.
    this.waves = new THREE.InstancedMesh(new THREE.TorusGeometry(1, 0.018, 6, 48), new THREE.MeshBasicMaterial({ color: '#ffd9a0', transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }), 4);
    this.waves.position.set(0, GONG.high, 0.1);
    this.waves.frustumCulled = false;
    this.glow.visible = this.waves.visible = false;
    this.group.add(this.glow, this.waves);
    top.group.add(this.group);
  }

  get place() { return V(GONG.x, GONG.h + GONG.high, GONG.z); }

  get near() { const { head } = this.game; return this.chapter.top.open && Math.abs(head.y - GONG.h - 1) < 1.6 && Math.hypot(head.x - GONG.x, head.z - GONG.z) < NEAR; }

  // Et punkt sett fra skiva: til siden, opp og ut fra den.
  local(p) {
    const [s, c] = [Math.sin(GONG.turn), Math.cos(GONG.turn)];
    const [x, z] = [p.x - GONG.x, p.z - GONG.z];
    return V(x * c - z * s, p.y - GONG.h - GONG.high, x * s + z * c);
  }

  // force er fra 0 til 1. by er vennen som slo, hvis det ikke var du.
  hit(force, by = null) {
    if (this.rest > 0) return;
    const { game } = this;
    const at = this.place.toArray();
    Object.assign(this, { rest: REST, ringing: RINGS, force, side: Math.sign(this.local(game.head).z) || 1 });
    game.sound?.from('metall', at, { level: 0.5 + 1.3 * force, rate: 0.3, reach: 16 });
    game.sound?.from('metall', at, { level: 0.3 + 0.8 * force, rate: 0.452, reach: 16 });
    if (force > 0.5) game.sound?.from('metall', at, { level: 1.1 * force, rate: 0.2, reach: 26 });
    if (!by) game.shudder?.(0.3 + 0.7 * force, 120 + 360 * force);
    if (force > 0.5) this.chapter.top.look.bits.burst({ x: GONG.x, y: GONG.h + 2.6, z: GONG.z }, 20, 1.4, 1.6);
    this.onHit?.(force, by);
  }

  // På skjerm: står du ved den, slår du med samme knapp som ellers. Det andre slaget er det harde.
  press() {
    if (this.game.inVR || this.game.trip || !this.near) return false;
    this.hit(this.easy || this.time - (this.tapped ?? -99) < AGAIN ? 1 : 0.3);
    this.tapped = this.time;
    return true;
  }

  update(delta) {
    const { game, group } = this;
    this.time += delta;
    this.rest = Math.max(0, this.rest - delta);
    if (!this.chapter.top.open) return;
    this.ringing = Math.max(0, this.ringing - delta);
    const swing = this.force * (this.ringing / RINGS) ** 1.8;
    this.disc.rotation.x = -(this.side ?? 1) * 0.3 * swing * Math.sin((RINGS - this.ringing) * 6.5) + 0.012 * Math.sin(this.time * 0.8);
    this.disc.position.x = 0.012 * swing * Math.sin(this.time * 90);
    // Bølgene brer seg utover.
    const gone = RINGS - this.ringing;
    this.waves.visible = this.ringing > 0 && this.force > 0.5 && gone < 3;
    if (this.waves.visible) {
      const m = new THREE.Matrix4();
      for (let i = 0; i < 4; i++) { const t = gone - i * 0.28; const wide = t > 0 ? GONG.r + 5.5 * t : 0.001; this.waves.setMatrixAt(i, m.makeScale(wide, wide, 1)); }
      this.waves.instanceMatrix.needsUpdate = true;
      this.waves.material.opacity = 0.55 * Math.max(0, 1 - gone / 2.6);
    }
    this.call = Math.max(0, Math.min(1, this.call + (this.wanted ? delta : -2 * delta)));
    this.glow.visible = this.call > 0;
    this.glow.material.opacity = this.call * (0.65 + 0.35 * Math.sin(this.time * 5));
    this.glow.scale.setScalar(1 + 0.045 * (1 + Math.sin(this.time * 5)));
    if (group.visible && !game.trip) { this.stop(); this.feel(delta); }
  }

  // Slår hendene på den?
  feel(delta) {
    const { game } = this;
    if (!game.inVR || !this.near) { this.last = {}; return; }
    for (const [side, hand] of Object.entries(game.hands())) {
      if (!hand) continue;
      const p = hand.position.clone().sub(game.head);  // hånden mot hodet, så det ikke teller at du går
      const was = this.last[side];
      const speed = was ? p.distanceTo(was) / Math.max(delta, 0.001) : 0;
      this.last[side] = p;
      const at = this.local(hand.position);
      if (Math.abs(at.z) > THICK || Math.hypot(at.x, at.y) > GONG.r + 0.1 || speed < TAP) continue;
      this.hit(speed > (this.easy ? TAP : HARD) ? 1 : 0.3);
    }
  }

  // Du går ikke gjennom den.
  stop() {
    const { game } = this;
    const at = this.local(game.head);
    if (Math.abs(at.x) > WIDE || Math.abs(at.z) > DEEP || Math.abs(game.head.y - GONG.h - 1) > 1.8) return;
    const out = (Math.sign(at.z) || 1) * DEEP - at.z;
    game.body.position.x += Math.sin(GONG.turn) * out;
    game.body.position.z += Math.cos(GONG.turn) * out;
    game.body.updateMatrixWorld(true);
    game.head.setFromMatrixPosition(game.camera.matrixWorld);
  }

  dispose() { this.group.removeFromParent(); this.group.traverse((m) => m.geometry?.dispose()); }
}
