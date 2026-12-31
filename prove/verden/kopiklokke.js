// Klokka hos kopiene. Den samme tiden som på armen, men stor og rød på veggen over burene og i hallen, så du ikke kan unngå å se den.
// Når den når null, slipper romvesenene kopiene løs, én om gangen, til Bo er fri. Alarmen går hvert minutt på veien dit, og Pip maser.
import * as THREE from 'three';
import * as look from './flater.js';
import { CELL } from './bane.js';
import { canvasTexture } from './kosmos.js';
import { clock } from './moduser.js';
import { gap } from './smaatt.js';
import { BAD, MONO } from './teknikk.js';
import { talk } from './venneprat.js';

const [W, H] = [768, 256];
const [WIDE, UP] = [1.86, 2.2];         // meter bred, og så høyt over gulvet er midten
const [OFF, DEEP] = [0.26, 0.22];       // ut fra veggen, utenfor ribbene på den, og så tykk er kassen
// Rutene de henger i: midt på veggen mellom burene i hvert rom, og bak porten i hallen. turn er veien de ser, og det siste er størrelsen.
const WALLS = [[4.5, 17, 0, 1], [30, 9.5, -Math.PI / 2, 1], [15.5, 3, 0, 1], [14.5, 18, 0, 1.35]];
const SHOUTS = [[180, '3 minutes!\nHurry!'], [120, '2 minutes!\nFaster!'], [60, '1 minute!\nWhere is Bo?'], [20, 'Quick! Quick!']]; // det Pip roper når så mange sekunder er igjen
const TELLS = 5.5;                      // sekunder etter at du kom til det første rommet, og Pip sier hva klokka er
const AGAIN = 22;                       // sekunder mellom hver kopi som kommer ut når tiden er ute
const LOOSE = 2;                        // men aldri flere enn dette ute på en gang

export class CopyClock {
  constructor(chapter) {
    Object.assign(this, { chapter, game: chapter.game, wait: 0, time: 0, told: 0, last: null, shown: '' });
    const { pen, map } = canvasTexture(W, H);
    Object.assign(this, { pen, map });
    this.stuff = new THREE.MeshBasicMaterial({ map, fog: false });
    this.group = new THREE.Group();
    this.steel = look.prop('#2a2d2f', { light: [0.5, 0.45, 0.45], shine: 0.8 });
    for (const [x, y, turn, big] of WALLS) {
      const [wide, high] = [WIDE * big, (WIDE * big * H) / W];
      const put = (g, off) => g.rotateY(turn).translate(x * CELL + off * Math.sin(turn), UP, y * CELL + off * Math.cos(turn));
      this.group.add(new THREE.Mesh(put(new THREE.PlaneGeometry(wide, high), OFF), this.stuff), new THREE.Mesh(put(new THREE.BoxGeometry(wide + 0.06, high + 0.06, DEEP), OFF - DEEP / 2 - 0.004), this.steel));
    }
    chapter.group.add(this.group);
  }

  get left() { const { quest } = this.chapter; return quest.left + quest.slack; }

  draw(text, title, hot) {
    const key = `${text}|${title}|${hot}`;
    if (key === this.shown) return;
    this.shown = key;
    const { pen } = this;
    pen.fillStyle = hot ? '#5c0d08' : '#140504';
    pen.fillRect(0, 0, W, H);
    Object.assign(pen, { strokeStyle: hot ? '#ffd0c0' : '#a8301c', lineWidth: 12, textAlign: 'center', textBaseline: 'middle', fillStyle: hot ? '#ffd0c0' : BAD });
    pen.strokeRect(6, 6, W - 12, H - 12);
    pen.font = `800 46px ${MONO}`;
    pen.fillText(title, W / 2, 48);
    pen.font = `800 ${text.length > 5 ? 104 : 164}px ${MONO}`;
    pen.fillText(text, W / 2, 162);
    this.map.needsUpdate = true;
  }

  update(delta) {
    const { chapter, game } = this;
    const { quest } = chapter;
    this.group.visible = !chapter.free && Boolean(quest.timed);
    if (!this.group.visible) return;
    this.time += delta;
    const { left } = this;
    // I det siste minuttet blinker den, og hele tiden når tiden er ute.
    this.angry = Math.max(0, (this.angry ?? 0) - delta); // etter et feil valg
    const hot = (left <= 60 || this.angry > 0) && this.time % 1 < 0.5;
    if (left > 0) this.draw(clock(Math.ceil(left)), this.angry > 0 ? 'WRONG BO  -30 SEC' : 'COPIES GET OUT IN', hot); else this.draw('THEY ARE OUT', 'WARNING', hot);
    if (game.trip || game.scare || quest.finale) return;
    const pip = chapter.friends.mates[0];
    // Pip forklarer den i det første rommet.
    if (chapter.rooms.some((r) => r.met) && this.told < TELLS && (this.told += delta) >= TELLS) talk(game, pip, 'See that clock?\nAt zero they all get out!', 'redd');
    const passed = SHOUTS.find(([at]) => this.last > at && left <= at);
    this.last = left;
    if (passed && left > 0) {
      if (passed[0] !== 60) game.sound.once('alarm'); // ved det siste minuttet går den alt, se spend i oppdrag.js
      game.shudder?.(0.5, 250);
      talk(game, pip, passed[1], 'redd');
    }
    if (left > 0) { this.wait = 1.5; return; }
    this.wait -= delta;
    if (this.wait > 0 || chapter.hunters.length >= LOOSE) return;
    this.wait = AGAIN;
    this.release();
  }

  // Den kopien som er lengst unna deg i rommet du leter i, så du rekker å løpe.
  release() {
    const { chapter, game: { head } } = this;
    const room = chapter.rooms.filter((r) => !r.done).sort((a, b) => a.i - b.i)[0];
    const shut = room?.booths.filter((b) => !b.real && b.ape && !b.open) ?? [];
    if (shut.length) chapter.lift(shut.reduce((a, b) => (gap(b.middle, head) > gap(a.middle, head) ? b : a)));
  }

  dispose() {
    for (const { geometry } of this.group.children) geometry.dispose();
    this.stuff.dispose();
    this.steel.dispose();
    this.map.dispose();
  }
}
