// Hinderløypa på tid. Slå på gongen, så går klokka. Følg prikkene innom alle ringene og tilbake, og slå på gongen igjen.
// Et lys flyr foran deg langs veien og venter på deg. Y stopper runden når som helst, eller du slår på gongen du begynte ved.
// Faller du ned på bakken, begynner du igjen ved den siste ringen, og klokka går videre. Den beste runden din løper sammen med deg som en gjennomsiktig ape.
import * as THREE from 'three';
import { CELL } from './bane.js';
import { Chimp, loadApes } from './ape.js';
import { enter, topOf } from './toppliste.js';
import { clock } from './moduser.js';
import { TESTING } from './tester.js';
import { outside } from './vakter.js';
import { PAD, RUNS, VINES } from './villloype.js';
import { GONG_HIGH, gongDisc } from './villloypebygg.js';
import { ground } from './villmark.js';

const STORE = `chimps.loype${TESTING ? '.test' : ''}`;
const [HIT, NEAR] = [0.5, 1.9];    // så nær gongen må hånden være for å slå, og så nær må du stå for at A skal gjøre det
const EASE = 0.7;                  // sekunder på bakken før du settes tilbake
const HEARD = 30;                        // så nær plassen hentes låta
const LONGEST = 300;               // sekunder før runden stopper av seg selv
const BEAT = 0.12;                 // sekunder mellom hvert sted gjenferdet husker
const MOST = 1400;                 // så mange steder huskes høyst
const APART = 0.55;                // meter mellom prikkene
const SEEN = 46;                   // lenger unna tegnes ikke ringene og prikkene
const REST = 3;                    // sekunder etter målet før gongen kan slås igjen
const RING = 1.05;
const LEAD = 6;                    // så mange prikker foran deg flyr lyset som viser vei
const SHOWN = 26;                  // og så mange prikker foran deg er tent
const REACH = 34;                  // så langt fram letes det etter hvor du er kommet
const CLOSE = 5;                   // meter fra veien før lyset regner deg som på den

export const exact = (s) => `${clock(s)}.${Math.floor((s * 10) % 10)}`;
const v = new THREE.Vector3();
const V = (...a) => new THREE.Vector3(...a);
const middle = (p) => V((p.x0 + p.x1) / 2, p.h0, (p.z0 + p.z1) / 2);
const inside = (p, { x, z }, more = 0) => x > p.x0 - more && x < p.x1 + more && z > p.z0 - more && z < p.z1 + more;

function read() {
  try { const s = JSON.parse(localStorage.getItem(STORE)); return s && typeof s === 'object' ? s : {}; } catch { return {}; }
}
const bestOf = (key) => { const b = read()[key]; return b?.time > 0 && Array.isArray(b.path) && b.path.every(Array.isArray) && Array.isArray(b.splits) ? b : null; };

// Prikkene langs veien: { at, leg }, der leg er hvilken ring de fører til. De går i bue mellom soppene og henger under tauene.
function trail({ line, gates }) {
  const out = [];
  let leg = 0;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [V(...line[i - 1]), V(...line[i])];
    const flat = Math.hypot(b.x - a.x, b.z - a.z);
    const last = i === line.length - 1;
    const same = gates.concat(PAD).some((p) => inside(p, a, 0.1) && inside(p, b, 0.1));
    const rope = !last && !same && flat > 5 && VINES.some((v) => !v.rail && Math.min(a.z, b.z) < v.z && Math.max(a.z, b.z) > v.z && Math.abs(v.x - a.x) < 1.2);
    const up = same || rope ? 0 : last ? -0.4 : 0.9 + Math.max(0, 0.12 * (flat - 3));
    const swings = rope ? Math.max(1, Math.round(flat / 5.5)) : 0;
    const many = Math.max(1, Math.round(flat / APART));
    for (let k = 0; k < many; k++) {
      const t = k / many;
      const at = a.clone().lerp(b, t);
      at.y += rope ? 1.3 - 0.75 * Math.abs(Math.sin(Math.PI * t * swings)) : last ? 2.1 * Math.sin(Math.PI * Math.min(0.5, t * 2)) : same ? 0.35 : 0.35 + up * 4 * t * (1 - t);
      if (leg < gates.length && inside(gates[leg], at)) leg++;
      out.push({ at, leg });
    }
  }
  return out;
}

export class Race {
  constructor(chapter) {
    const { game, bane } = chapter;
    Object.assign(this, { chapter, game, bane, on: null, time: 0, passed: 0, landed: 0, clock: 0, rest: 0, left: 0, ring: [0, 0], last: {}, record: [] });
    this.group = new THREE.Group();
    chapter.group.add(this.group);
    this.trails = RUNS.map(trail);
    this.discs = RUNS.map(({ gong }, i) => {
      const disc = gongDisc(!i);
      disc.position.set(gong.x, PAD.h0 + GONG_HIGH, gong.z);
      disc.rotation.set(0, gong.turn, 0, 'YXZ');
      this.group.add(disc);
      return disc;
    });
    const glow = (geometry, many, more) => {
      const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, ...more }), many);
      mesh.frustumCulled = false;
      this.group.add(mesh);
      return mesh;
    };
    this.dots = glow(new THREE.OctahedronGeometry(0.085, 0), Math.max(...this.trails.map((t) => t.length)), { opacity: 0.85 });
    this.rings = glow(new THREE.TorusGeometry(RING, 0.055, 7, 36), Math.max(...RUNS.map((r) => r.gates.length)), { opacity: 0.8 });
    // Lyset som flyr foran deg.
    this.lead = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    this.lead.visible = false;
    this.group.add(this.lead);
    this.makeBoard();
    this.show();
  }

  get lines() {
    const { on } = this;
    if (!on) return this.told ?? null;
    return [this.note ?? on.name, this.time < 60 ? `${Math.floor(this.time)}` : `${Math.floor(this.time / 60)}:${String(Math.floor(this.time % 60)).padStart(2, '0')}`];
  }

  // Gongen du står ved, eller ingen.
  get near() {
    const { head, forward, inVR } = this.game;
    if (head.y < PAD.h0 + 0.2) return null;
    // På skjerm må du se på den, og kan stå litt lenger unna.
    const seen = (dx, dz) => (dx * forward.x + dz * forward.z) / (Math.hypot(dx, dz) * Math.hypot(forward.x, forward.z) || 1) > 0.7;
    return RUNS.find(({ gong }) => Math.hypot(head.x - gong.x, head.z - gong.z) < (inVR ? NEAR : 2.8) && (inVR || seen(gong.x - head.x, gong.z - head.z))) ?? null;
  }

  get done() { return Boolean(this.on) && this.passed === this.on.gates.length; }

  // Løpet slik låta i loypelaat.js trenger det. På plassen er det { near: true }, så den er hentet når du slår på gongen.
  get song() {
    if (this.on) return { time: this.time, last: this.done };
    if (this.told) return { won: true };
    const { head } = this.game;
    return Math.hypot(head.x - 76, head.z - PAD.z1) < HEARD ? { near: true } : null;
  }

  // Hvor ivrig musikken er: den stiger for hver ring.
  get heat() { return this.on ? 0.4 + (0.6 * this.passed) / this.on.gates.length : 0; }

  // Du slo på en av gongene.
  strike(run) {
    const i = RUNS.indexOf(run);
    if (this.ring[i] > 1.4 || this.rest > 0) return;
    const { game } = this;
    this.ring[i] = 2.2;
    const at = [run.gong.x, PAD.h0 + GONG_HIGH, run.gong.z];
    game.sound?.from('metall', at, { level: 1.2, rate: i ? 0.62 : 0.5, reach: 9 });
    game.shudder?.(0.9, 220);
    game.world.puffs?.ring(...at, 0.7, { many: 6, size: 0.3, seconds: 0.8, up: 0.2 });
    if (this.on === run && this.done) this.finish();
    else if (this.on === run && this.time > 4) this.stop('Stopped. Hit the gong\nto try again.');
    else if (this.chapter.tag?.on) game.say('Finish the game first.', 2.5);
    else this.start(run);
  }

  start(run) {
    const { game } = this;
    this.stop();
    if (this.chapter.hut?.on) this.chapter.hut.toggle();
    this.best = bestOf(run.key);
    const top = topOf(run.key)[0]?.time;
    Object.assign(this, { on: run, time: 0, passed: 0, landed: 0, record: [], beat: 0, splits: [], note: null, noted: 0, told: null, gate: PAD, along: 0 });
    this.lead.position.copy(this.trails[RUNS.indexOf(run)][0].at);
    this.lead.material.color.set(run.colour);
    game.say(`${top ? `Go! Beat ${exact(top)}` : 'Go! Follow the light.'}\n${game.inVR ? 'Y' : 'P'} to stop.`, 4);
    if (this.best) this.haunt();
    this.show();
  }

  // Runden er over uten at den teller.
  stop(words = '') {
    if (!this.on) return;
    this.on = null;
    this.told = null;
    this.lead.visible = false;
    if (this.ghost) this.ghost.root.visible = false;
    if (words) this.game.say(words, 2);
    this.show();
  }

  finish() {
    const { game, on, best } = this;
    const time = Math.round(this.time * 100) / 100;
    const better = !best || time < best.time;
    if (better) {
      const path = this.record.slice(0, MOST);
      try { localStorage.setItem(STORE, JSON.stringify({ ...read(), [on.key]: { time, path, splits: this.splits } })); } catch { /* da huskes den ikke */ }
    }
    this.stop();
    const place = enter(on.key, { time });
    this.told = [better && best ? 'NEW BEST!' : on.name, exact(time)];
    this.left = 7;
    this.rest = REST;
    game.say(better && best ? `New best! ${exact(time)}` : place === 1 ? `Fastest of all! ${exact(time)}` : `Finished! ${exact(time)}`, 4);
    game.sound?.once('jubel');
    game.shudder?.(1, 350);
    for (const x of [74.4, 76, 77.6]) game.world.puffs?.ring(x, PAD.h0 + 1.8, 99.8, 0.8, { many: 9, size: 0.35, seconds: 1.4, up: 1.2 });
    this.chapter.tag?.life.cheer(game.head, 30);
    this.draw();
  }

  // Prikkene og ringene som er framme nå. Når ingen løper, vises bare begynnelsen av begge rundene.
  show() {
    const m = new THREE.Matrix4();
    const tint = new THREE.Color();
    let n = 0;
    const most = this.dots.instanceMatrix.count;
    RUNS.forEach((run, i) => {
      if (this.on && this.on !== run) return;
      for (const [k, { at, leg }] of this.trails[i].entries()) {
        if (n >= most || (this.on ? k <= this.along || k > this.along + SHOWN : leg > 0)) continue;
        this.dots.setMatrixAt(n, m.makeTranslation(at.x, at.y, at.z));
        this.dots.setColorAt(n++, tint.set(run.colour).multiplyScalar(!this.on ? 1 : 1 - 0.75 * ((k - this.along) / SHOWN)));
      }
    });
    this.dots.count = n;
    this.dots.instanceMatrix.needsUpdate = true;
    if (this.dots.instanceColor) this.dots.instanceColor.needsUpdate = true;
    this.rings.count = this.on?.gates.length ?? 0;
    this.rings.visible = this.rings.count > 0;
    this.on?.gates.forEach((p, i) => {
      const at = middle(p);
      const from = i ? middle(this.on.gates[i - 1]) : middle(PAD);
      const turn = Math.atan2(at.x - from.x, at.z - from.z);
      this.rings.setMatrixAt(i, m.makeRotationY(turn).setPosition(at.x, at.y + RING + 0.12, at.z));
      this.rings.setColorAt(i, tint.set(this.on.colour).multiplyScalar(i < this.passed ? 0.12 : i === this.passed ? 1 : 0.4));
    });
    this.rings.instanceMatrix.needsUpdate = true;
    if (this.rings.instanceColor) this.rings.instanceColor.needsUpdate = true;
  }

  // Det du skal sprette til fra denne soppen, eller null når du ikke løper.
  after(spring, targets) {
    const line = this.on?.line;
    const i = line?.findIndex(([x, , z]) => x === spring.x && z === spring.z) ?? -1;
    if (i < 0) return null;
    const [x, , z] = line[i + 1];
    return targets.find((t) => Math.hypot(t.x - x, t.z - z) < 1.2) ?? null;
  }

  // Du kom innom ringen.
  pass() {
    const { game, best } = this;
    const p = this.on.gates[this.passed++];
    this.gate = p;
    this.splits.push(Math.round(this.time * 100) / 100);
    const than = best?.splits[this.passed - 1];
    if (than) { const off = this.time - than; this.note = `${off < 0 ? '-' : '+'}${Math.abs(off).toFixed(1)}`; this.noted = 3; }
    const at = middle(p);
    game.sound?.from('kokos', [at.x, at.y + 1, at.z], { level: 1, rate: 1 + 0.07 * this.passed, reach: 6 });
    game.world.puffs?.ring(at.x, at.y + 1, at.z, 0.9, { many: 7, size: 0.3, seconds: 0.8, up: 0.5 });
    game.shudder?.(0.5, 90);
    if (this.done) game.say('Back to the gong!', 2.5);
    this.show();
  }

  // Veien til den neste ringen, på skjerm. Se skjermsikte.js.
  get beacon() {
    const gate = this.on?.gates[this.passed];
    if (!gate || this.game.inVR || this.game.trip) return null;
    const at = middle(gate);
    return { x: at.x, y: at.y + 1.2, z: at.z, name: 'Ring' };
  }

  // Tilbake til den siste ringen, vendt mot den neste.
  back() {
    const { game, chapter, gate } = this;
    this.landed = 0;
    const at = middle(gate);
    const line = this.trails[RUNS.indexOf(this.on)];
    const next = line.find((d) => d.leg === this.passed && !inside(gate, d.at, 0.4))?.at ?? middle(PAD);
    chapter.safe = { x: at.x, z: at.z, h: gate.h0 };
    chapter.fall();
    if (!game.inVR) game.say('Missed it!\nBack to the last ring.', 2.5);
    if (game.trip) game.trip.target.turn = -Math.atan2(at.x - next.x, at.z - next.z) / (Math.PI / 2);
  }

  update(delta) {
    const { game } = this;
    const { head } = game;
    this.clock += delta;
    this.rest = Math.max(0, this.rest - delta);
    if (this.left > 0 && (this.left -= delta) <= 0) this.told = null;
    const far = Math.hypot(head.x - 76, head.z - 116);
    this.group.visible = far < SEEN;
    if (this.group.visible) { this.swing(delta); this.dots.material.opacity = 0.65 + 0.25 * Math.sin(this.clock * 4); }
    if (!this.on) return;
    if (this.chapter.tag?.on) { this.stop(); return; }
    this.time += delta;
    if (this.noted > 0 && (this.noted -= delta) <= 0) this.note = null;
    if (this.time > LONGEST) { this.stop('Time is up.\nHit the gong to try again.'); return; }
    if ((this.beat -= delta) <= 0) { this.beat += BEAT; this.remember(); }
    this.follow(delta);
    if (game.trip) return;
    this.guide(delta);
    const { gates } = this.on;
    // Spratt du forbi en ring og rett til den neste, teller begge.
    const over = gates[this.passed + 1];
    if (over && inside(over, head, 0.35) && head.y > over.h0 + 0.35 && head.y < over.h0 + 3) this.pass();
    const next = gates[this.passed];
    if (next && inside(next, head, 0.35) && head.y > next.h0 + 0.35 && head.y < next.h0 + 3) this.pass();
    const base = this.bane.groundAt(head.x, head.z);
    const down = !game.slings?.hanging && !game.arms.climbing && game.low <= game.baseAt(head.x, head.z) + 0.05 && base < ground.at(head.x, head.z) + 0.12 && (this.passed > 0 || head.z > PAD.z1);
    this.landed = down ? this.landed + delta : 0;
    if (this.landed > EASE) this.back();
  }

  // Finner hvor langt du er kommet på veien, slukker prikkene bak deg og flyr lyset videre. Er du utenfor veien, venter det.
  guide(delta) {
    const { head } = this.game;
    const line = this.trails[RUNS.indexOf(this.on)];
    let [best, near] = [this.along, CLOSE];
    for (let k = Math.max(0, this.along - 8); k < Math.min(line.length, this.along + REACH); k++) {
      if (line[k].leg > this.passed + 1) break;
      const { at } = line[k];
      const far = Math.hypot(at.x - head.x, (at.y - head.y) * 0.7, at.z - head.z) + 0.04 * Math.abs(k - this.along);
      if (far < near) [best, near] = [k, far];
    }
    if (best !== this.along) { this.along = best; this.show(); }
    // Den stopper ved ringen du skal innom, til du har vært der.
    let k = Math.min(line.length - 1, this.along + LEAD);
    while (k > 0 && line[k].leg > this.passed && line[k - 1].leg > this.passed) k--;
    const { lead } = this;
    const { at } = line[k];
    lead.visible = true;
    lead.position.lerp(v.copy(at).setY(at.y + 0.35 + 0.12 * Math.sin(this.clock * 5)), 1 - Math.exp(-5 * delta));
    lead.rotation.y += 4 * delta;
    lead.scale.setScalar(1 + 0.25 * Math.sin(this.clock * 7));
  }

  // Gongene: de svinger etter et slag, og hånden slår når den går fort nok.
  swing(delta) {
    const { game } = this;
    this.discs.forEach((disc, i) => {
      this.ring[i] = Math.max(0, this.ring[i] - delta);
      disc.rotation.x = 0.18 * Math.sin(this.ring[i] * 13) * (this.ring[i] / 2.2) ** 1.5;
    });
    if (!game.inVR || !this.near) { this.last = {}; return; }
    for (const [side, h] of Object.entries(game.hands())) {
      const was = this.last[side];
      this.last[side] = h?.position.clone();
      if (!h || !was || h.position.distanceTo(was) / Math.max(delta, 0.001) < 1) continue;
      const run = RUNS.find((_, i) => this.discs[i].position.distanceTo(h.position) < HIT);
      if (run) this.strike(run);
    }
  }

  // --- Gjenferdet ---

  // Tall i centimeter: øynene, retningen i hundredels radianer, og hendene sett fra øynene.
  remember() {
    const { game } = this;
    if (this.record.length >= MOST) return;
    const { head, forward } = game;
    const row = [head.x, head.y, head.z, Math.atan2(forward.x, forward.z)];
    const hands = game.inVR ? game.hands() : {};
    for (const side of ['L', 'R']) { const p = hands[side]?.position; row.push(...(p ? [p.x - head.x, p.y - head.y, p.z - head.z] : [0, 0, 0])); }
    this.record.push(row.map((n) => Math.round(n * 100)));
  }

  haunt() {
    if (this.ghost) { this.ghost.root.visible = true; return; }
    if (this.calling) return;
    this.calling = true;
    loadApes().then((file) => {
      if (this.gone) return;
      const ghost = new Chimp(file, outside, this.group, { x: 76, z: 100, heading: 0 });
      // Bare omrisset lyser, så du ser gjennom den.
      const veil = new THREE.MeshLambertMaterial({ color: 0x000000, emissive: 0x3fa8c4, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
      veil.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'float edge = 1.0 - abs(dot(normalize(vViewPosition), normalize(normal))); outgoingLight = emissive * (0.05 + 0.6 * edge * edge);\n#include <opaque_fragment>'); };
      ghost.root.traverse((o) => { if (o.isMesh) { o.material = veil; o.renderOrder = 14; } });
      this.veil = veil;
      this.ghost = ghost;
      ghost.root.visible = Boolean(this.on && this.best);
    }).catch((error) => { console.warn(error); });
  }

  follow(delta) {
    const { ghost, best } = this;
    if (!ghost || !best) return;
    const at = this.time / BEAT;
    const i = Math.floor(at);
    const [a, b] = [best.path[i], best.path[i + 1]];
    ghost.root.visible = Boolean(a && b);
    if (!a || !b) return;
    const jump = Math.hypot(a[0] - b[0], a[2] - b[2]) > 200; // satt tilbake til en ring
    const t = jump ? 0 : at - i;
    const mix = (k) => (a[k] + (b[k] - a[k]) * t) / 100;
    const [x, y, z] = [mix(0), mix(1), mix(2)];
    const turn = ((b[3] - a[3] + 942) % 628) - 314;
    Object.assign(ghost, { x, z, ground: y - 0.78, heading: (a[3] + turn * t) / 100 });
    const hand = (k) => (a[k] || a[k + 1] ? V(x + mix(k), y + mix(k + 1), z + mix(k + 2)) : null);
    const [L, R] = [hand(4), hand(7)];
    ghost.update(delta, this.game.head, { hands: L && R ? { L, R } : null });
  }

  // --- Tavla ved plassen ---

  makeBoard() {
    const canvas = Object.assign(document.createElement('canvas'), { width: 512, height: 384 });
    this.pen = canvas.getContext('2d');
    this.map = new THREE.CanvasTexture(canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.map.anisotropy = 4;
    this.board = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.275), new THREE.MeshBasicMaterial({ map: this.map, color: new THREE.Color(0.8, 0.8, 0.8), side: THREE.DoubleSide }));
    this.board.position.set(76, PAD.h0 + 2.75, 97.7);
    this.group.add(this.board);
    this.draw();
  }

  draw() {
    const { pen } = this;
    pen.fillStyle = '#5f3a1d';
    pen.fillRect(0, 0, 512, 384);
    for (let i = 0; i < 40; i++) { pen.fillStyle = `rgba(${i % 2 ? '20,8,0' : '255,220,170'},.06)`; pen.fillRect(0, (i * 53) % 384, 512, 3 + (i % 5)); }
    pen.strokeStyle = '#c98f4b';
    pen.lineWidth = 12;
    pen.strokeRect(6, 6, 500, 372);
    pen.textBaseline = 'middle';
    const write = (words, x, y, size, colour, align = 'left') => { pen.font = `900 ${size}px ui-rounded, system-ui, sans-serif`; pen.textAlign = align; pen.fillStyle = colour; pen.fillText(words, x, y); };
    RUNS.forEach((run, i) => {
      const x = 28 + i * 240;
      write(run.name, x + 108, 46, 36, run.colour, 'center');
      write(i ? 'high and hard' : 'low and easy', x + 108, 84, 24, '#e7cfa6', 'center');
      const rows = topOf(run.key);
      for (let k = 0; k < 4; k++) {
        const y = 138 + k * 58;
        write(`${k + 1}`, x, y, 32, '#c98f4b');
        write(rows[k]?.who ?? '---', x + 34, y, 34, rows[k] ? '#fff1cf' : '#8d6a45');
        if (rows[k]) write(exact(rows[k].time), x + 222, y, 32, '#fff1cf', 'right');
      }
    });
    this.map.needsUpdate = true;
  }

  dispose() {
    this.gone = true;
    this.ghost?.dispose();
    this.veil?.dispose();
    this.group.removeFromParent();
    for (const m of [...this.discs, this.dots, this.rings, this.lead, this.board]) { m.geometry.dispose(); m.material.dispose(); }
    this.map.dispose();
  }
}

