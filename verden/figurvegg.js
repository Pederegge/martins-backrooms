// Galleriet i Gun Ape PvP: tavla der du velger hvem du er før runden. Du sikter på et bilde og skyter det, så er du den.
// De du ikke har ennå, er bare en skygge, og sikter du på dem, står det hva som skal til. Hvem som er med og hva de krever, bestemmes i figurer.js.
// Figuren er bare utseende: alle er like store, like raske og tåler det samme.
import * as THREE from 'three';
import { GOLD, Sign } from './duellting.js';
import { choicesFor, choose, chosen, onChange, paint } from './figurer.js';
import { DIM, ON, blank, write } from './teknikk.js';

const DOTS = 620;                       // punkter for hver meter
const [WIDE, HIGH] = [1.44, 1.5];
const [W, H] = [WIDE, HIGH].map((m) => Math.round(m * DOTS));
const [TOP, EDGE] = [196, 20];          // plass til navnet øverst, og til kanten
const LOCKED = '#ffb070';

export class Gallery extends Sign {
  // friends() er vennene på banen: { figure, name, tone }.
  constructor(game, group, friends) {
    super(group, { size: [WIDE, HIGH], dots: [W, H] });
    Object.assign(this, { game, friends, at: null, picked: null, wide: WIDE, list: [], drawn: '' });
    this.off = onChange(() => { this.list = []; });
  }

  // Så mange bilder det er i bredden, så alle får plass og blir så store som mulig.
  layout() {
    if (!this.list.length) this.list = choicesFor('duell');
    const n = this.list.length;
    let best = null;
    for (let across = 2; across <= 10; across++) {
      const down = Math.ceil(n / across);
      const size = Math.min((W - 2 * EDGE) / across, (H - TOP - EDGE) / down / 1.06);
      if (!best || size > best.size) best = { across, size };
    }
    return best;
  }

  // Hjørnet av bilde nummer i.
  corner(i, { across, size }) {
    const left = (W - across * size) / 2;
    return [left + (i % across) * size, TOP + Math.floor(i / across) * size * 1.06];
  }

  // Hvilket bilde peker strålen på? Svarer med plassen i lista, -1 for tavla utenom bildene, og null når den peker et annet sted.
  under(from, way) {
    const { root } = this;
    if (!this.open) return null;
    root.updateMatrixWorld(true);
    const back = root.matrixWorld.clone().invert();
    const p = from.clone().applyMatrix4(back);
    const d = way.clone().transformDirection(back);
    if (d.z > -0.05 || p.z < 0) return null;
    p.addScaledVector(d, -p.z / d.z);
    if (Math.abs(p.x) > WIDE / 2 || Math.abs(p.y) > HIGH / 2) return null;
    const [x, y] = [(p.x / WIDE + 0.5) * W, (0.5 - p.y / HIGH) * H];
    const grid = this.layout();
    const i = this.list.findIndex((_, k) => { const [a, b] = this.corner(k, grid); return x >= a && x < a + grid.size && y >= b && y < b + grid.size * 1.06; });
    return i;
  }

  // Midten av bildet du peker på, så ringen i siktet legger seg der.
  get spot() {
    if (!(this.at >= 0) || this.at === null) return null;
    const grid = this.layout();
    const [x, y] = this.corner(this.at, grid);
    return { position: this.root.localToWorld(new THREE.Vector3(((x + grid.size / 2) / W - 0.5) * WIDE, (0.5 - (y + grid.size / 2) / H) * HIGH, 0)), radius: (grid.size / DOTS) * 0.5 };
  }

  look(from, way) { this.at = this.under(from, way); }

  // Du skjøt på bilde i. Svarer med figuren når du ble den, og nei når den er låst eller du bommet på bildene.
  take(i) {
    const f = this.list[i];
    if (!f) return null;
    this.hit = 0.35;
    if (!f.open || !choose(this.game, f.id)) { this.no = 1; return null; }
    this.yes = 1;
    return f;
  }

  update(delta) {
    super.update(delta);
    this.yes = Math.max(0, (this.yes ?? 0) - delta * 2);
    this.no = Math.max(0, (this.no ?? 0) - delta * 1.4);
    if (this.root.visible) this.draw();
  }

  draw() {
    const { pen, at } = this;
    const grid = this.layout();
    const me = chosen();
    const mine = this.list.find((f) => f.id === me) ?? this.list[0];
    const friends = this.friends();
    const seen = [at, mine?.id, this.no > 0, this.yes > 0, this.game.inVR, ...friends.flatMap((f) => [f.figure, f.name]), ...this.list.map((f) => f.open)].join();
    if (seen === this.drawn) return;
    blank(pen, W, H, '255, 201, 77');
    const on = this.list[at] ?? null;
    const locked = on && !on.open;
    write(pen, locked ? 'LOCKED' : on && on !== mine ? 'BE THIS ONE?' : 'YOU ARE', W / 2, 40, 36, locked ? LOCKED : DIM, { align: 'center', weight: 800 });
    write(pen, (on ?? mine)?.name.toUpperCase() ?? '', W / 2, 98, 74, locked ? LOCKED : on && on !== mine ? '#ffffff' : GOLD, { align: 'center', weight: 900, room: W - 60 });
    write(pen, locked ? on.hint.toUpperCase() : 'SHOOT A PICTURE TO CHANGE', W / 2, 158, 34, locked ? '#ffffff' : '#7fd8ff', { align: 'center', weight: 800, room: W - 60 });
    let all = true;
    this.list.forEach((f, i) => {
      const [x, y] = this.corner(i, grid);
      const { size } = grid;
      const gap = size * 0.035;
      const [a, b, w] = [x + gap, y + gap, size - 2 * gap];
      const lit = i === at;
      const who = friends.filter((o) => o.figure === f.id);
      pen.fillStyle = f === mine ? '#4a3a10' : lit ? '#2c4a44' : f.open ? '#15302a' : '#0d1a18';
      pen.beginPath(); pen.roundRect(a, b, w, w, size * 0.08); pen.fill();
      const inner = size * 0.8;
      all = paint(pen, f.id, x + (size - inner) / 2, b + size * 0.01, inner, { open: f.open }) && all;
      write(pen, f.open ? f.name.toUpperCase() : '?', x + size / 2, b + w - size * 0.075, f.open ? size * 0.12 : size * 0.16, f === mine ? GOLD : f.open ? ON : '#6f8c84', { align: 'center', weight: 900, room: w - size * 0.08 });
      pen.lineWidth = size * (lit || f === mine ? 0.035 : 0.012);
      pen.strokeStyle = lit && this.no > 0 ? '#ff5a48' : lit ? '#ffffff' : f === mine ? GOLD : '#33564c';
      pen.beginPath(); pen.roundRect(a, b, w, w, size * 0.08); pen.stroke();
      // Vennene som er denne, står øverst med fargen sin.
      who.forEach((o, k) => {
        pen.fillStyle = o.tone;
        pen.beginPath(); pen.roundRect(a + size * 0.04, b + size * (0.04 + 0.15 * k), w - size * 0.08, size * 0.13, size * 0.04); pen.fill();
        write(pen, o.name.toUpperCase(), x + size / 2, b + size * (0.11 + 0.15 * k), size * 0.1, '#0b1512', { align: 'center', weight: 900, room: w - size * 0.14 });
      });
    });
    this.map.needsUpdate = true;
    if (all) this.drawn = seen; // bildene kan være på vei
  }

  dispose() { this.off(); super.dispose(); }
}
