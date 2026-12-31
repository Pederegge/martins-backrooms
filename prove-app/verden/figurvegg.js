// Galleriet i Gun Ape PvP: tavla der du velger hvem du er før runden. Du sikter på et bilde og skyter det, så er du den.
// De du ikke har ennå, er bare en skygge, og sikter du på dem, står det hva som skal til. Hvem som er med og hva de krever, bestemmes i figurer.js.
// Figuren er bare utseende: alle er like store, like raske og tåler det samme.
import * as THREE from 'three';
import { Sign } from './duellting.js';
import { choicesFor, choose, chosen, onChange, paint } from './figurer.js';
import * as style from './tavlestil.js';

const DOTS = 620;                       // punkter for hver meter
const [WIDE, HIGH] = [1.44, 1.5];
const [W, H] = [WIDE, HIGH].map((m) => Math.round(m * DOTS));
const [TOP, EDGE] = [196, 20];          // plass til navnet øverst, og til kanten

export class Gallery extends Sign {
  // friends() er vennene på banen: { figure, name, tone }.
  constructor(game, group, friends) {
    super(group, { size: [WIDE, HIGH], dots: [W, H], tone: style.ICE });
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
    style.backdrop(pen, W, H, this.tone);
    const on = this.list[at] ?? null;
    const locked = on && !on.open;
    const other = on && on !== mine;
    const top = locked ? style.RED : other ? style.ICE : style.SUN;
    style.write(pen, locked ? 'LOCKED' : other ? 'BE THIS ONE?' : 'YOU ARE', W / 2, 36, 34, locked ? style.RED : style.SOFT, { align: 'center' });
    style.headline(pen, (on ?? mine)?.name.toUpperCase() ?? '', W / 2, 92, 74, top, { room: W - 60 });
    style.chip(pen, locked ? on.hint.toUpperCase() : 'SHOOT ONE TO CHANGE', W / 2, 160, 34, locked ? style.PALE : style.ICE, { room: W - 40 });
    let all = true;
    this.list.forEach((f, i) => {
      const [x, y] = this.corner(i, grid);
      const { size } = grid;
      const gap = size * 0.035;
      const [a, b, w] = [x + gap, y + gap, size - 2 * gap];
      const lit = i === at;
      const tone = lit && this.no > 0 ? style.RED : lit ? style.PALE : f === mine ? style.SUN : style.ICE;
      style.panel(pen, a, b, w, w, { tone, lit: lit || f === mine, round: size * 0.09, edge: size * (lit || f === mine ? 0.035 : 0.012) });
      const inner = size * 0.72;
      const left = x + (size - inner) / 2;
      pen.save();
      pen.beginPath(); pen.roundRect(left, b + size * 0.03, inner, inner, size * 0.06); pen.clip();
      all = paint(pen, f.id, left, b + size * 0.03, inner, { open: f.open }) && all;
      pen.restore();
      if (f.open) style.write(pen, f.name.toUpperCase(), x + size / 2, b + w - size * 0.085, size * 0.12, f === mine ? style.SUN : style.PALE, { align: 'center', weight: 900, room: w - size * 0.08 });
      else style.lock(pen, x + size / 2, b + w - size * 0.12, size * 0.16, lit ? style.RED : style.SOFT);
      // Vennene som er denne, står øverst med fargen sin.
      friends.filter((o) => o.figure === f.id).forEach((o, k) => {
        pen.fillStyle = o.tone;
        pen.beginPath(); pen.roundRect(a + size * 0.04, b + size * (0.04 + 0.15 * k), w - size * 0.08, size * 0.13, size * 0.04); pen.fill();
        style.write(pen, o.name.toUpperCase(), x + size / 2, b + size * (0.11 + 0.15 * k), size * 0.1, '#0b1512', { align: 'center', weight: 900, room: w - size * 0.14 });
      });
    });
    this.map.needsUpdate = true;
    if (all) this.drawn = seen; // bildene kan være på vei
  }

  dispose() { this.off(); super.dispose(); }
}
