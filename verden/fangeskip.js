// Kiki på avstand. Et romskip glir over takene i ruinbyen med et bur hengende under seg. Hun ser deg og vinker med hele kroppen, og så forsvinner det i skyene.
// Klapper du to ganger, svarer hun. Det skjer én gang.
import * as THREE from 'three';
import { Chimp, bodyOf, loadApes } from './ape.js';
import { FRIENDS } from './apeliv.js';
import * as look from './flater.js';
import { Pile } from './ruinlys.js';
import { HIGH, Ufo } from './ufo.js';

const [CROSS, RISES, GONE] = [15, 15, 21]; // sekunder over byen, når det begynner å stige, og når det er borte
const UP = 9;                // så mye høyere enn i jungelen, så husene ikke står i veien
const HANGS = 12;            // så langt under skipet henger buret, i meter
const BIG = 3;               // Kiki og buret er større enn i virkeligheten, ellers ser du ikke at det er henne
const [WIDE, TALL] = [1.3, 1.5];
const CALLS = [2.5, 9];      // når hun synger
const smooth = THREE.MathUtils.smoothstep;
const mix = THREE.MathUtils.lerp;

export class PrisonShip {
  // up er hvor høyt over jungelhøyden det flyr, near hvor stor del av avstanden det er til det, mood hvordan hun har det, og shine fargen Kiki lyser i selv der det ikke er noe annet lys.
  constructor(game, parent, iron, { up = UP, near = 1, shine = null, mood = 'happy' } = {}) {
    Object.assign(this, { game, up, glow: shine, mood, time: 0, calls: [...CALLS] });
    this.group = new THREE.Group();
    parent.add(this.group);
    this.ufo = new Ufo(this.group);
    const { head, forward: f } = game;
    const l = Math.hypot(f.x, f.z) || 1;
    const [x, z] = [f.x / l, f.z / l];
    // Tvers over det du ser på, fra den ene siden til den andre.
    this.from = new THREE.Vector2(head.x + near * (38 * x - 26 * z), head.z + near * (38 * z + 26 * x));
    this.to = new THREE.Vector2(head.x + near * (25 * x + 13 * z), head.z + near * (25 * z - 13 * x));
    this.cage = new THREE.Group();
    this.cage.scale.setScalar(BIG);
    const box = new Pile();
    const [w, rust] = [WIDE / 2, [1.0, 0.72, 0.52]];
    for (const [ax, az, bx, bz] of [[-w, -w, w, -w], [w, -w, w, w], [w, w, -w, w], [-w, w, -w, -w]]) {
      for (let i = 0; i < 6; i++) { const p = [mix(ax, bx, i / 6), mix(az, bz, i / 6)]; box.rod([p[0], 0, p[1]], [p[0], TALL, p[1]], i ? 0.016 : 0.034, rust, 5); }
      for (const h of [0.04, TALL]) box.rod([ax, h, az], [bx, h, bz], 0.03, rust, 5);
      box.rod([ax, TALL, az], [0, TALL + 0.7, 0], 0.02, rust, 5);
    }
    for (let i = 1; i < 6; i++) box.rod([mix(-w, w, i / 6), 0.03, -w], [mix(-w, w, i / 6), 0.03, w], 0.018, rust, 5); // gulvet er også stenger, så du ser henne nedenfra
    box.rod([0, TALL + 0.7, 0], [0, (HANGS - 0.4) / BIG, 0], 0.018, rust, 5);
    this.cage.add(box.mesh(iron));
    this.group.add(this.cage);
    // Skipet lyser ned på buret, så du ser hvem det er.
    const light = { at: (px, py, pz, nx, ny) => new Float32Array(10).map((_, i) => (i < 3 ? [0.34, 0.4, 0.38][i] + [0.36, 0.46, 0.42][i] * (0.5 + 0.5 * ny) : 0)) };
    this.shine = look.billboards([{ place: [0, TALL * 0.55, 0, 0], size: [4.4, 4.4], tint: [0.5, 0.85, 0.7, 0] }], look.halo());
    this.cage.add(this.shine);
    game.sound.prepare('apeop-kiki', 'ufo', 'klapp-2');
    loadApes().then((file) => {
      if (this.over) return;
      this.kiki = new Chimp(bodyOf(file, FRIENDS[1]), light, this.group, { x: 0, z: 0, heading: 0, whole: true });
      // Blomsten har hun mistet på veien, så håret er tomt til hun er fri.
      if (this.glow) this.kiki.figure.uniforms.uAura.value.set(...this.glow);
      game.cold = true;
    }).catch((error) => console.error(error));
    this.spot = this.from.clone();
  }

  update(delta) {
    const { game, kiki, cage } = this;
    if (this.over || !kiki) return;
    const { head, sound } = game;
    const before = this.time;
    const t = this.time += delta;
    this.spot.lerpVectors(this.from, this.to, smooth(t, -4, CROSS + 5));
    if (this.rush) this.spot.addScaledVector(new THREE.Vector2().subVectors(this.to, this.from).normalize(), this.rush); // i film kan det fly sin vei med en gang
    const down = this.up + 34 * (1 - smooth(t, 0, 3.5)) + 130 * smooth(t, RISES, GONE) ** 2; // ut av skyene, og inn i dem igjen
    this.ufo.update(t, { spot: this.spot, ground: 0, come: 1, beam: 0, head });
    this.ufo.ufo.position.y += down;
    this.ufo.halo.position.y += down;
    const swing = 0.07 * Math.sin(t * 1.1) + 0.05 * Math.sin(t * 5.2) * (this.happy ?? 0);
    cage.position.set(this.spot.x + HANGS * swing, HIGH + down - HANGS, this.spot.y);
    cage.rotation.z = swing;
    const at = cage.position;
    if (before === 0) sound.from('ufo', [at.x, at.y, at.z], { level: 0.9, reach: 20 });
    if (this.calls.length && t > this.calls[0]) { this.calls.shift(); sound.from('apeop-kiki', [mix(head.x, at.x, 0.5), at.y * 0.6, mix(head.z, at.z, 0.5)], { level: 1.5, reach: 14 }); }
    // Ser du på henne, kjenner du henne igjen.
    const way = new THREE.Vector3().subVectors(at, head).normalize();
    if (!this.seen && t > 2.5 && way.dot(game.forward) > 0.86) { this.seen = true; game.say('Kiki!', 2.5); }
    if (game.quest.claps.twice && t < RISES + 2) this.clap = 0;
    const [ax, az] = [head.x - at.x, head.z - at.z].map((c) => (0.22 * BIG * c) / Math.hypot(head.x - at.x, head.z - at.z)); // helt ute ved stengene
    Object.assign(kiki, { x: at.x + ax, z: at.z + az, ground: at.y + 0.05 * BIG, heading: Math.atan2(head.x - at.x, head.z - at.z) });
    this.happy = this.seen ? 1 : 0.4;
    const jump = 0.16 * Math.abs(Math.sin(t * 6.4)) * this.happy;
    kiki.ground += jump * BIG;
    const spot = (x, y, z) => kiki.spot(x * BIG, y * BIG, z * BIG);
    let hand = (s) => spot(s * (0.3 + 0.12 * Math.sin(t * 9 + (s > 0 ? 0 : 0.6))), 1.0, 0.16);
    if (this.clap !== undefined) {
      const c = (this.clap += delta) - 0.7;
      if (c >= 0 && !this.answered) { this.answered = true; sound.from('klapp-2', [mix(head.x, at.x, 0.5), at.y * 0.6, mix(head.z, at.z, 0.5)], { level: 1.8, reach: 14 }); }
      hand = (s) => spot(s * (0.03 + 0.35 * Math.min(1, Math.abs(c) * 3)), 0.6, 0.34);
      if (c > 0.8) { this.clap = undefined; this.answered = false; }
    }
    kiki.update(delta, head, { look: head, mood: this.mood, hands: { L: hand(1), R: hand(-1) } });
    kiki.root.scale.setScalar(FRIENDS[1].size * BIG);
    if (t > GONE) this.dispose();
  }

  dispose() {
    if (this.over) return;
    this.over = true;
    this.kiki?.dispose();
    this.group.removeFromParent();
    this.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
  }
}
