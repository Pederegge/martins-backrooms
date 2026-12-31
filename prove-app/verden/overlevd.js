// Tavla over tribunen i historien. Den forklarer ingenting: en ape med bein er krysset ut, en uten er ringet inn, og en klokke teller hvor lenge du har klart deg.
// Under går streken din forbi strekene til dem som var her før deg.
import * as style from './tavlestil.js';
import { clock } from './smaatt.js';

const [W, H] = [640, 320];
const [WIDE, HIGH] = [2.6, 1.3];
const BIG = 8 / WIDE;
const BEFORE = [55, 130, 235]; // så mange sekunder klarte de andre seg
const LEAST = 300;             // sekunder streken har plass til, og så krymper alle når du er kommet lenger
const TONE = style.ICE;

export class Survived {
  constructor(quest) {
    const { illusion } = quest.game.world.arena;
    Object.assign(this, { quest, illusion, time: 0, drawn: -1, passed: 0, open: 0 });
    this.board = style.mounted([WIDE, HIGH], [W, H], TONE);
    const { root } = this.board;
    root.scale.set(BIG, 0.001, BIG);
    root.position.copy(illusion.spot).y += 2.5;
    root.rotation.y = illusion.turn;
    quest.game.world.group.add(root);
    illusion.fallers.push(root); // i filmen går ikke update, og da blir den borte sammen med murene
    this.draw();
  }

  // alive er sant til den siste er slått. Så lenge går klokka.
  update(delta, alive) {
    const { root } = this.board;
    const gone = this.illusion.uBreak.value > 0 || Boolean(this.quest.finale);
    this.open = Math.max(0, Math.min(1, this.open + (gone ? -delta * 3 : delta * 1.2)));
    root.visible = this.open > 0;
    root.scale.y = BIG * Math.max(0.001, this.open * this.open * (3 - 2 * this.open)); // den slås på og av som en gammel skjerm
    if (!alive || gone) return;
    this.time += delta;
    if (Math.floor(this.time) === this.drawn) return;
    this.draw();
    if (this.passed < BEFORE.length && this.time > BEFORE[this.passed]) { this.passed++; this.quest.game.world.arena.react('felt'); } // du er kommet lenger enn en av dem
  }

  draw() {
    const { pen, map } = this.board;
    this.drawn = Math.floor(this.time);
    style.backdrop(pen, W, H, TONE);
    ape(pen, 88, 28, 112, { legs: true, colour: style.SOFT });
    line(pen, 38, 34, 138, 150, style.RED, 9);
    line(pen, 138, 34, 38, 150, style.RED, 9);
    ape(pen, 88, 190, 112, { legs: false, colour: style.LEAF });
    pen.beginPath();
    pen.arc(88, 232, 66, 0, 2 * Math.PI);
    Object.assign(pen, { strokeStyle: style.LEAF, lineWidth: 5 });
    pen.stroke();
    style.write(pen, 'ACE THE APE', 398, 34, 38, style.LEAF, { align: 'center', weight: 900, room: 400 }); // de vet hvem du er
    style.write(pen, clock(this.time), 398, 100, 80, style.PALE, { align: 'center', weight: 900, room: 400 });
    const [from, room, most] = [244, 350, Math.max(LEAST, this.time * 1.12)];
    [...BEFORE.map((s) => [s, style.SOFT]).reverse(), [this.time, style.LEAF, true]].sort((a, b) => b[0] - a[0]).forEach(([s, colour, you], i) => {
      const [y, to] = [158 + i * 42, from + room * (s / most)];
      head(pen, 208, y, 17, colour);
      line(pen, from, y, from + room, y, 'rgba(147, 180, 196, .18)', 5);
      line(pen, from, y, Math.max(from + 1, to), y, colour, you ? 9 : 5);
      if (you) { pen.beginPath(); pen.arc(to, y, 10, 0, 2 * Math.PI); pen.fillStyle = style.PALE; pen.fill(); } else for (const k of [-1, 1]) line(pen, to - 8, y - 8 * k, to + 8, y + 8 * k, style.RED, 5);
    });
    map.needsUpdate = true;
  }

  dispose() {
    const { fallers } = this.illusion;
    fallers.splice(fallers.indexOf(this.board.root), 1);
    this.board.root.removeFromParent();
    this.board.map.dispose();
    this.board.root.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
  }
}

function line(pen, x, y, u, v, colour, wide) {
  pen.beginPath();
  pen.moveTo(x, y);
  pen.lineTo(u, v);
  Object.assign(pen, { strokeStyle: colour, lineWidth: wide, lineCap: 'round' });
  pen.stroke();
}

// Hodet til en ape som et skilt: runde ører og en liten topp.
function head(pen, x, y, r, colour) {
  pen.fillStyle = colour;
  pen.beginPath();
  for (const [a, b, c] of [[0, 0, r], [-r * 1.05, 0, r * 0.46], [r * 1.05, 0, r * 0.46], [0, -r * 0.85, r * 0.36]]) { pen.moveTo(x + a + c, y + b); pen.arc(x + a, y + b, c, 0, 2 * Math.PI); }
  pen.fill();
}

// En hel ape, med eller uten bein. x er midten, y toppen og h høyden med bein.
function ape(pen, x, y, h, { legs, colour }) {
  head(pen, x, y + h * 0.17, h * 0.15, colour);
  pen.beginPath();
  pen.ellipse(x, y + h * 0.48, h * 0.13, h * 0.18, 0, 0, 2 * Math.PI);
  pen.fill();
  for (const s of [-1, 1]) {
    line(pen, x + s * h * 0.1, y + h * 0.38, x + s * h * 0.26, y + h * (legs ? 0.56 : 0.68), colour, h * 0.075);
    if (legs) { line(pen, x + s * h * 0.07, y + h * 0.62, x + s * h * 0.12, y + h * 0.95, colour, h * 0.085); line(pen, x + s * h * 0.12, y + h * 0.95, x + s * h * 0.2, y + h * 0.95, colour, h * 0.085); }
  }
}
