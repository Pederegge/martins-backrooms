// Lekeboksen i Sandbox: panelet som kommer foran deg når du trykker X, eller G på skjerm. Her tar du fram leker og monstre, og bytter regler mens du spiller.
// Det pekes og trykkes slik som på panelet ved portalene, se portalpanel.js.
import * as THREE from 'three';
import { SKILLS } from '../monstre/evner.js';
import { onChange, paint } from './figurer.js';
import { MOODS, MOST, kinds } from './lekedyr.js';
import { KINDS } from './lekeplass.js';
import { GatePanel } from './portalpanel.js';
import * as style from './tavlestil.js';

const DOTS = [1024, 952];
const SIZE = [1.3, 1.21];    // meter
const STEPS = { PadUp: [0, -1], PadDown: [0, 1], PadLeft: [-1, 0], PadRight: [1, 0] }; // styrekrysset, se handkontroll.js
const OUT = 0.36;            // det samme som i portalpanel.js
const [WIDE, HIGH] = [240, 150];
const COLOUR = '#ff8fd0';
const TOYS = Object.keys(KINDS);
const POWERS = Object.keys(SKILLS);
const COLOURS = { ball: '#e2563f', beach: '#4aa3ea', huge: '#4aa3ea', bouncy: '#58cf7c', duck: '#ffd21f', hugeduck: '#ffd21f', banana: '#ffcf2a', hugebanana: '#ffcf2a' };

export class ToyBox extends GatePanel {
  constructor(range) {
    super({ game: range.game, go() {} }, { size: SIZE, dots: DOTS, tone: COLOUR });
    this.range = range;
    this.kind = this.gift = 0;
    range.group.add(this.mesh);
    this.offs = onChange(() => { if (this.gate) this.draw(); }); // bildene av monstrene kan komme litt senere
  }

  get open() { return Boolean(this.gate); }

  // Setter panelet opp rett foran deg, eller tar det bort.
  toggle() {
    const { game, mesh } = this;
    if (this.gate) { this.close(); return; }
    if (game.trip || game.light) return;
    const out = game.forward.clone().setY(0).normalize().negate();
    if (!out.lengthSq()) return;
    const far = Math.max(0.5, Math.min(game.inVR ? 0.85 : 1.5, game.roomAhead(out.clone().negate()) - 0.12));
    const at = game.head.clone().addScaledVector(out, -far);
    this.gate = { out, right: new THREE.Vector3(out.z, 0, -out.x), wall: at.clone().addScaledVector(out, -OUT) };
    this.age = 0;
    this.at = null;
    this.held.fire = true;
    this.near = {};
    this.shut = true; // knappen som åpnet det, er nede ennå
    game.noteLeft = 0; // beskjeden skal ikke stå foran
    this.lay();
    mesh.position.copy(at).setY(game.head.y + (game.inVR ? -0.04 : 0.04));
    mesh.rotation.y = Math.atan2(out.x, out.z);
    mesh.visible = true;
    mesh.scale.setScalar(0.01);
    mesh.updateMatrixWorld(true);
    game.sound.once('ping');
    this.draw();
  }

  close() {
    this.gate = null;
    this.mesh.visible = false;
  }

  // Alt som kan trykkes på: { id, x, y, w, h }.
  lay() {
    const { range } = this;
    const list = [];
    const x = (i) => 32 + i * (WIDE + 0);
    TOYS.forEach((id, i) => list.push({ id: `toy-${id}`, x: x(i % 4), y: 100 + Math.floor(i / 4) * HIGH, w: WIDE - 12, h: HIGH - 12, text: KINDS[id].name, dot: COLOURS[id], big: KINDS[id].big }));
    const monsters = kinds();
    this.beast = monsters[this.kind % monsters.length];
    list.push({ id: 'less', x: 32, y: 412, w: 92, h: 128, arrow: -1 }, { id: 'more', x: 380, y: 412, w: 92, h: 128, arrow: 1 });
    list.push({ id: 'beast', x: 134, y: 412, w: 236, h: 128, face: this.beast.id });
    list.push({ id: 'mood', x: 484, y: 412, w: 254, h: 128, text: range.beasts.mood.toUpperCase(), small: 'MONSTERS ARE', on: range.beasts.hungry });
    list.push({ id: 'clear', x: 750, y: 412, w: 242, h: 128, text: 'CLEAN UP' });
    const row = [['rules', range.bonks ? 'BONKS' : 'JUST PLAY', 'RULES', range.bonks], ['moon', range.moon ? 'MOON' : 'EARTH', 'JUMP LIKE ON', range.moon], ['apes', String(range.many), 'OTHER APES', range.many > 0], ['spam', range.spam ? 'ON' : 'OFF', 'UNLIMITED AMMO', range.spam], ['party', 'PARTY!', '', false]];
    const wide = [182, 182, 170, 232, 162];
    row.forEach(([id, text, small, on], i) => list.push({ id, x: 32 + wide.slice(0, i).reduce((sum, w) => sum + w + 8, 0), y: 556, w: wide[i], h: 128, text, small, on }));
    const gift = POWERS[this.gift];
    list.push({ id: 'before', x: 32, y: 700, w: 92, h: 128, arrow: -1 }, { id: 'power', x: 134, y: 700, w: 756, h: 128, text: SKILLS[gift].name.toUpperCase(), small: 'USE A POWER', ring: SKILLS[gift].colour }, { id: 'after', x: 900, y: 700, w: 92, h: 128, arrow: 1 });
    list.push({ id: 'back', x: 32, y: 844, w: 960, h: 84, text: 'CLOSE' });
    this.keys = list;
  }

  find(x, y) { return this.keys.find((k) => x >= k.x && x < k.x + k.w && y >= k.y && y < k.y + k.h)?.id ?? null; }

  look(it) {
    if (it === this.at) return;
    this.at = it;
    this.draw();
  }

  update(delta) {
    // X lukker det også. Spillet gir oss ikke knappen mens panelet er åpent.
    if (this.gate && this.game.inVR) {
      const down = [...this.game.renderer.xr.getSession?.()?.inputSources ?? []].some((s) => s.handedness === 'left' && s.gamepad?.buttons[4]?.pressed);
      if (down && !this.shut) { this.close(); this.waits = true; return; }
      this.shut = down;
    }
    this.waits = false;
    super.update(delta);
  }

  key(code) {
    if (!this.gate) return false;
    if (['KeyG', 'Backspace', 'KeyC'].includes(code)) { this.close(); return true; }
    if (code === 'Enter') { this.press(this.at === 'play' ? null : this.at); return true; }
    if (code === 'Space') return true;
    if (STEPS[code]) { this.step(...STEPS[code]); return true; }
    const n = /^Digit([1-8])$/.exec(code)?.[1];
    if (n) { this.press(`toy-${TOYS[n - 1]}`); return true; }
    return false;
  }

  // Styrekrysset: blikket går til det neste i den retningen.
  step(dx, dy) {
    const { camera, head, body } = this.game;
    const mid = (k) => [k.x + k.w / 2, k.y + k.h / 2];
    const now = this.keys.find((k) => k.id === this.at) ?? this.keys[0];
    const [x, y] = mid(now);
    let best = null;
    for (const k of this.keys) {
      const [kx, ky] = mid(k);
      const [along, aside] = [(kx - x) * dx + (ky - y) * dy, Math.abs((kx - x) * dy) + Math.abs((ky - y) * dx)];
      if (k !== now && along > 20 && (!best || along + 2 * aside < best.off)) best = { k, off: along + 2 * aside };
    }
    const [bx, by] = mid(best?.k ?? now);
    const to = this.mesh.localToWorld(new THREE.Vector3((bx / DOTS[0] - 0.5) * SIZE[0], (0.5 - by / DOTS[1]) * SIZE[1], 0)).sub(head).normalize();
    camera.rotation.set(Math.asin(to.y), Math.atan2(-to.x, -to.z) - body.rotation.y, 0, 'YXZ');
  }

  press(it) {
    const { game, range } = this;
    if (!this.gate || !it) return;
    game.sound.once('knapp');
    if (it === 'back') { this.close(); return; }
    if (it.startsWith('toy-')) range.gives(it.slice(4));
    if (it === 'less' || it === 'more') { const many = kinds().length; this.kind = (this.kind + (it === 'more' ? 1 : many - 1)) % many; }
    if (it === 'beast' && !range.beasts.add(this.beast.id)) game.say(`${MOST} monsters at a time.`, 2);
    if (it === 'before' || it === 'after') this.gift = (this.gift + (it === 'after' ? 1 : POWERS.length - 1)) % POWERS.length;
    if (it === 'power') range.power(POWERS[this.gift]);
    if (it === 'clear') range.tidy(true);
    if (it === 'party') range.party(true);
    if (it === 'mood') range.set({ mood: MOODS[(MOODS.indexOf(range.beasts.mood) + 1) % (game.together.room.open ? 2 : 3)] });
    if (it === 'rules') range.set({ bonks: !range.bonks });
    if (it === 'moon') range.set({ moon: !range.moon });
    if (it === 'spam') range.set({ spam: !range.spam });
    if (it === 'apes') range.set({ apes: (range.many + 1) % 4 });
    this.draw();
  }

  draw() {
    if (!this.gate) return;
    this.lay();
    const { pen, map, keys, at } = this;
    style.backdrop(pen, ...DOTS, COLOUR);
    style.headline(pen, 'TOY BOX', DOTS[0] / 2, 54, 72, COLOUR);
    for (const k of keys) {
      const lit = k.id === at;
      style.panel(pen, k.x, k.y, k.w, k.h, { tone: lit ? style.SUN : k.on ? COLOUR : style.ICE, lit: lit || k.on, round: 22 });
      const ink = lit ? style.SUN : style.PALE;
      const [x, y] = [k.x + k.w / 2, k.y + k.h / 2];
      if (k.arrow) this.arrow(x, y, k.arrow, ink);
      else if (k.face) { paint(pen, k.face, x - 46, k.y + 2, 92); style.write(pen, this.beast.name, x, k.y + 108, 28, ink, { align: 'center', room: k.w - 16 }); }
      else if (k.dot) {
        const r = k.big > 3 ? 42 : 24;
        this.ball(k.dot, x, k.y + 54, r);
        style.write(pen, k.text, x, k.y + 118, 27, ink, { align: 'center', room: k.w - 16 });
      } else {
        style.write(pen, k.text, x, k.small ? y + 14 : y, k.h < 100 ? 48 : 42, ink, { align: 'center', weight: 900, room: k.w - 20 });
        if (k.ring) for (const side of [-1, 1]) this.ball(k.ring, x + side * 310, y, 26);
        if (k.small) style.write(pen, k.small, x, y - 34, 25, lit ? style.SUN : style.SOFT, { align: 'center', weight: 700, room: k.w - 16 });
      }
    }
    map.needsUpdate = true;
  }

  // En rund ting med lys fra siden og skygge under.
  ball(colour, x, y, r) {
    const { pen } = this;
    pen.fillStyle = 'rgba(0, 0, 0, .4)';
    pen.beginPath(); pen.ellipse(x, y + r * 0.98, r * 0.8, r * 0.16, 0, 0, 7); pen.fill();
    const lamp = pen.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.05, x, y, r);
    lamp.addColorStop(0, '#ffffff');
    lamp.addColorStop(0.35, colour);
    lamp.addColorStop(1, `#${new THREE.Color(colour).multiplyScalar(0.32).getHexString()}`);
    pen.fillStyle = lamp;
    pen.beginPath(); pen.arc(x, y, r, 0, 7); pen.fill();
  }

  dispose() {
    this.offs();
    super.dispose();
    this.mesh.removeFromParent();
  }
}
