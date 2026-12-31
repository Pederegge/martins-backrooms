// Hinderløypa man bygger selv. Klokka går fra du forlater startporten, og stopper i målporten når du har vært gjennom alle ringene.
// Den beste tiden huskes så lenge porten, ringene og målet står der de sto.
import * as THREE from 'three';
import { clock } from './moduser.js';
import { TESTING } from './tester.js';

const STORE = `chimps.egenloype${TESTING ? '.test' : ''}`;
const WIDE = 0.95;     // så nær midten av porten eller ringen må du være
const [LOW, HIGH] = [-0.2, 2.6];
const LONGEST = 600;   // sekunder før runden stopper av seg selv
const STAY = 7;        // sekunder tiden blir stående etterpå

const exact = (s) => `${clock(s)}.${Math.floor((s * 10) % 10)}`;
const read = () => { try { const s = JSON.parse(localStorage.getItem(STORE)); return s && typeof s === 'object' ? s : null; } catch { return null; } };

export class Course {
  constructor(chapter, hut) {
    Object.assign(this, { chapter, hut, game: chapter.game, on: false, time: 0, passed: new Set(), told: null, left: 0, at: null });
    const mesh = new THREE.InstancedMesh(new THREE.TorusGeometry(0.72, 0.03, 6, 30), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), 40);
    mesh.frustumCulled = false;
    mesh.count = 0;
    chapter.group.add(mesh);
    this.glow = Object.assign(mesh, { visible: false });
  }

  get lines() { return this.on ? [this.rings.length ? `Ring ${this.passed.size} of ${this.rings.length}` : 'Your course', clock(this.time)] : this.told; }

  of(kind) { return [...this.hut.parts.values()].filter((p) => p[0] === kind); }

  inside(part) {
    const { head } = this.game;
    const [x, y, z] = part.pose.at;
    return Math.hypot(head.x - x, head.z - z) < WIDE && head.y > y + LOW && head.y < y + HIGH;
  }

  // Løypa kjennes igjen på hvor delene står.
  get mark() { return ['start', 'ring', 'mal'].flatMap((k) => this.of(k).map((p) => p.slice(0, 4).join())).sort().join(' '); }

  show() {
    const m = new THREE.Matrix4();
    const tint = new THREE.Color();
    const rings = this.on ? this.rings.slice(0, 40) : [];
    rings.forEach((p, i) => {
      const [x, y, z] = p.pose.at;
      this.glow.setMatrixAt(i, m.makeRotationY(p.pose.turn).setPosition(x, y + 1.12, z));
      this.glow.setColorAt(i, tint.set(this.passed.has(p) ? '#2a6a34' : '#ffd23c'));
    });
    this.glow.count = rings.length;
    this.glow.visible = rings.length > 0;
    this.glow.instanceMatrix.needsUpdate = true;
    if (this.glow.instanceColor) this.glow.instanceColor.needsUpdate = true;
  }

  begin() {
    const { game } = this;
    Object.assign(this, { on: true, time: 0, passed: new Set(), rings: this.of('ring'), told: null, sig: this.mark });
    const best = read();
    game.say(best?.mark === this.sig ? `Go! Beat ${exact(best.time)}` : 'Go!', 2);
    game.sound?.once('ping');
    game.shudder?.(0.6, 120);
    this.show();
  }

  stop() { this.on = false; this.show(); }

  finish() {
    const { game } = this;
    const time = Math.round(this.time * 100) / 100;
    const old = read();
    const known = old?.mark === this.sig;
    const better = !known || time < old.time;
    if (better) try { localStorage.setItem(STORE, JSON.stringify({ mark: this.sig, time })); } catch { /* da huskes den ikke */ }
    this.stop();
    this.told = [known && better ? 'NEW BEST!' : 'Your course', exact(time)];
    this.left = STAY;
    game.say(known && better ? `New best! ${exact(time)}` : `Finished! ${exact(time)}`, 4);
    game.sound?.once('jubel');
    game.shudder?.(1, 300);
    game.world.puffs?.ring(game.head.x, game.head.y + 0.4, game.head.z, 0.9, { many: 10, size: 0.35, seconds: 1.3, up: 1 });
    this.chapter.tag?.life.cheer(game.head, 30);
  }

  update(delta) {
    const { game } = this;
    if (this.told && (this.left -= delta) < 0) this.told = null;
    if (game.trip) return;
    // Bygger du om mens klokka går, gjelder ikke runden.
    if (this.on && (this.time += delta) > LONGEST) this.stop();
    const gates = this.of('start');
    const start = gates.find((p) => this.inside(p));
    if (start) { this.at = start; if (this.on && this.time > 2) this.stop(); return; }
    if (this.at) { // du gikk ut av startporten
      this.at = null;
      if (this.of('mal').length) this.begin();
      else if (!this.asked) { this.asked = true; game.say('Build a Finish too.\nThen race!', 3); }
      return;
    }
    if (!this.on) return;
    for (const p of this.rings) if (!this.passed.has(p) && this.inside(p)) {
      this.passed.add(p);
      game.sound?.once('ping');
      game.shudder?.(0.5, 90);
      this.show();
    }
    if (!this.of('mal').some((p) => this.inside(p))) { this.late = false; return; }
    if (this.mark !== this.sig) { this.stop(); return; }
    const rest = this.rings.length - this.passed.size;
    if (!rest) this.finish();
    else if (!this.late) { this.late = true; game.say(rest === 1 ? 'One ring left!' : `${rest} rings left!`, 2); }
  }
}
