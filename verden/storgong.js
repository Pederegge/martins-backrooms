// Den svære gongen i paviljongen på toppen av jungelen. I starten av historien vil vennene at du skal slå på den, og det er lyden av den som kaller på UFO-en.
// Når du er ferdig med spillet, henger den der ennå. Da må du slå ordentlig, så historien ikke begynner på nytt uten at du vil det.
// Hva som skjer etter slaget, står i toppen.js, og lyden og lyset i gongkall.js.
import * as THREE from 'three';
import * as look from './flater.js';
import { GongCall } from './gongkall.js';
import { Pile } from './ruinlys.js';

export const GONG = { x: 59.5, z: 22.9, h: 40, high: 1.6, r: 1.18, turn: Math.atan2(-0.56, 0.83) }; // vendt slik at du ser mot fjellet bak når du slår
const [THICK, NEAR] = [0.34, 2.9];       // så nær skiva må hånden være, og så nær må du stå for å slå på skjerm
const [TAP, HARD] = [0.7, 2.6];          // farten på hånden, i meter i sekundet: et lite slag, og et ordentlig
const [RINGS, REST] = [5, 0.9];          // sekunder den svinger, og før den kan slås igjen
const HEARD = 0.5;                       // hardere enn dette høres den over hele skogen
const [WIDE, DEEP] = [1.55, 0.4];        // så stort er stativet, så du ikke går gjennom det
const V = (...a) => new THREE.Vector3(...a);

// Skiva: mørk bronse med en blank kul i midten, gylne ringer, en sol med stråler og nagler langs kanten. Begge sidene er like.
function disc() {
  const pile = new Pile();
  const [DARK, GOLD, PALE] = [[0.42, 0.26, 0.2], [1.35, 0.95, 0.42], [1.7, 1.35, 0.7]];
  const band = (points, tint) => { for (const turn of [0, Math.PI]) pile.add(new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), 48).rotateX(Math.PI / 2).rotateY(turn), new THREE.Matrix4(), tint, 0.6); };
  band([[0.3, 0.03], [1.12, 0.03]], DARK);
  band([[0, 0.2], [0.1, 0.19], [0.2, 0.13], [0.26, 0.05]], PALE);
  band([[0.26, 0.05], [0.3, 0.075], [0.34, 0.03]], GOLD);
  band([[0.7, 0.03], [0.73, 0.06], [0.77, 0.06], [0.8, 0.03]], GOLD);
  band([[1.05, 0.03], [1.08, 0.085], [1.16, 0.085], [1.18, 0]], GOLD);
  for (const s of [-1, 1]) for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const at = (e, k = 0) => [Math.cos(a + k) * e, Math.sin(a + k) * e, 0.036 * s];
    if (i % 2) pile.rod([Math.cos(a) * 0.92, Math.sin(a) * 0.92, 0.02 * s], [Math.cos(a) * 0.92, Math.sin(a) * 0.92, 0.075 * s], 0.036, PALE, 8);
    else { const tip = at(0.64); const [p, q] = s > 0 ? [at(0.37, -0.1), at(0.37, 0.1)] : [at(0.37, 0.1), at(0.37, -0.1)]; pile.quad(p, tip, tip, q, GOLD); }
  }
  const bronze = look.prop('#d08c48', { light: [1.25, 0.95, 0.68], shine: 0.9 });
  bronze.vertexShader = bronze.vertexShader.replace('void main() {', 'attribute vec3 tint; varying vec3 vTint; void main() { vTint = tint;');
  bronze.fragmentShader = bronze.fragmentShader.replace('void main() {', 'varying vec3 vTint; void main() {').replace('gl_FragColor = vec4(finish(c, vWorld, uLight), 1.0)', 'gl_FragColor = vec4(finish(c * vTint, vWorld, uLight), 1.0)');
  return pile.mesh(bronze);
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
    Object.assign(this, { chapter, game, time: 0, ringing: 0, rest: 0, force: 0, shine: 0, last: {}, onHit: null });
    this.group = new THREE.Group();
    this.group.position.set(GONG.x, GONG.h, GONG.z);
    this.group.rotation.y = GONG.turn;
    this.disc = disc();
    this.disc.position.y = GONG.high;
    this.group.add(this.disc, frame(bane.scenery.mats.wood));
    // Det lyseblå er det samme som på veien opp hit: her skal du.
    this.glow = new THREE.Mesh(new THREE.TorusGeometry(GONG.r + 0.07, 0.035, 8, 48), new THREE.MeshBasicMaterial({ color: '#6fd3ff', transparent: true, depthWrite: false, fog: false, opacity: 0 }));
    this.glow.position.set(0, GONG.high, 0.08);
    this.glow.visible = false;
    this.group.add(this.glow);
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
    if (this.answer?.on) force = Math.min(force, HEARD); // noe svarer alt, så flere slag klinger bare litt
    const at = this.place.toArray();
    Object.assign(this, { rest: REST, ringing: RINGS, force, side: Math.sign(this.local(game.head).z) || 1 });
    if (force > HEARD) {
      (this.answer ??= new GongCall(game, this.chapter.top.both, this.place)).strike(force, Boolean(this.easy));
      this.chapter.top.look.bits.burst({ x: GONG.x, y: GONG.h + 2.6, z: GONG.z }, 20, 1.4, 1.6);
    } else {
      game.sound?.from('metall', at, { level: 0.7, rate: 0.36, reach: 12 });
      if (!by) game.shudder?.(0.4, 160);
    }
    this.onHit?.(force, by);
  }

  // På skjerm: står du ved den, er ett trykk på F et ordentlig slag. I starten holder det også å klikke, men ikke etterpå, for da er det lett å gjøre uten å mene det.
  press(click = false) {
    if (this.game.inVR || this.game.trip || !this.near || (click && !this.easy)) return false;
    this.hit(1);
    return true;
  }

  update(delta) {
    const { game, group } = this;
    this.time += delta;
    this.answer?.update(delta);
    if (this.chapter.top.open && this.time > 0.5) this.answer ??= new GongCall(game, this.chapter.top.both, this.place); // lages nå, så slaget ikke hakker
    this.rest = Math.max(0, this.rest - delta);
    if (!this.chapter.top.open) return;
    this.ringing = Math.max(0, this.ringing - delta);
    const swing = this.force * (this.ringing / RINGS) ** 1.3;
    this.disc.rotation.x = -(this.side ?? 1) * 0.5 * swing * Math.sin((RINGS - this.ringing) * 6.5) + 0.012 * Math.sin(this.time * 0.8);
    this.disc.position.x = 0.012 * swing * Math.sin(this.time * 90);
    this.shine = Math.max(0, Math.min(1, this.shine + (this.wanted ? delta : -2 * delta)));
    this.glow.visible = this.shine > 0;
    this.glow.material.opacity = this.shine * (0.65 + 0.35 * Math.sin(this.time * 5));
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
    if (this.easy && !game.inVR && Math.abs(at.x) < GONG.r) this.press(); // du går rett på den
    const out = (Math.sign(at.z) || 1) * DEEP - at.z;
    game.body.position.x += Math.sin(GONG.turn) * out;
    game.body.position.z += Math.cos(GONG.turn) * out;
    game.body.updateMatrixWorld(true);
    game.head.setFromMatrixPosition(game.camera.matrixWorld);
  }

  // Svaret har klunget ut over skogen. Det som svarte, kan komme.
  get answered() { return !this.answer?.on || this.answer.answered; }

  // Alt er stille igjen, og den kan slås på nytt.
  hush() { this.answer?.dispose(); this.answer = null; this.rest = REST; }

  dispose() { this.answer?.dispose(); this.group.removeFromParent(); this.group.traverse((m) => m.geometry?.dispose()); }
}
