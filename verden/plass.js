// Finner et sted til teksten og Mango der de ikke dekker noe du skal se: klokka på armen, ansiktet til en venn, deg selv i speilet, TV-en og kontrolleren som viser knappen.
import * as THREE from 'three';
import { onStage } from './ape.js';

const DEEP = 1.5;                    // teksten henger så langt foran øynene. Alt måles som om det var der
const [FACES, MIRRORS] = [4, 4];     // meter. Lenger unna er de så små at det ikke gjør noe
const HEAD = 0.8;                    // så høyt over føttene er ansiktet på en ape i vanlig størrelse
const FACE = 0.22;                   // halve bredden på et ansikt
const [BIRD, TALL] = [0.1, 0.3];     // halve bredden på Mango, og hvor høyt den stikker opp over teksten
const COVERED = 0.15;                // så stor del av tingen må være dekket før det teller
const [SOON, STAYS] = [0.12, 0.9];   // sekunder den må være dekket før teksten flytter seg, og så lenge den blir der den kom
const SEATED = [0, -0.6];            // i sofaen: under TV-en
const HIGH = [0, 0.24];
const LOW = -0.42;                   // er det opptatt der oppe, går den ned dit

const [p, q] = [new THREE.Vector3(), new THREE.Vector3()];
const overlap = (a, b) => Math.max(0, Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0] - a[2], b[0] - b[2])) * Math.max(0, Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1] - a[3], b[1] - b[3]));

export class Room {
  constructor(game) { Object.assign(this, { game, at: null, hidden: 0, since: 0, left: 0 }); }

  // Der noe er i bildet: midten, halve bredden og halve høyden. at er stedet i verden.
  seen(at, wide, high) {
    p.copy(at).applyMatrix4(this.game.camera.matrixWorldInverse);
    if (p.z > -0.12) return null;
    const k = DEEP / -p.z;
    return [p.x * k, p.y * k, wide * k, high * k];
  }

  sights() {
    const { game } = this;
    const { quest, head } = game;
    const list = [];
    if (game.inVR && quest?.panel?.visible) list.push(this.seen(quest.panel.position, 0.065, 0.045));
    for (const { root } of onStage()) {
      if (!root.visible || !root.parent || root.getWorldPosition(q).distanceTo(head) > FACES) continue;
      const big = root.scale.y;
      q.y += HEAD * big;
      list.push(this.seen(q, FACE * big, FACE * big));
    }
    for (const mirror of quest?.lobby?.mirrors ?? []) {
      const { eye, away } = mirror.look(game);
      if (away < 0.06 || away > MIRRORS || Math.abs(eye.x - mirror.centre.x) > mirror.half[0]) continue;
      eye.z -= 2 * away; // der du står i speilet
      eye.y -= 0.3;
      list.push(this.seen(mirror.room.localToWorld(eye), 0.28, 0.5));
    }
    const card = quest?.outfit?.round?.sight; // poengene for runden, se rundetavle.js
    if (card) list.push(this.seen(...card));
    const desk = quest?.lobby?.shop?.sight; // pulten i butikken
    if (desk) list.push(this.seen(...desk));
    const sign = quest?.chapter?.scoreSign; // tavla med klokka i mesterskapet
    if (sign) list.push(this.seen(...sign));
    for (const at of game.keyshow?.places() ?? []) list.push(this.seen(at, 0.09, 0.14));
    return list.filter(Boolean);
  }

  // Hvor mye som er dekket når teksten står her.
  covers([x, y], sights) {
    const { box: [wide, high], perch, who } = this.game.mate;
    const words = [x, y, wide, high];
    const bird = who === 'fugl' ? [x + perch[0], y + high + TALL / 2, BIRD, TALL / 2] : null;
    let sum = 0;
    for (const s of sights) {
      const part = Math.max(overlap(words, s), bird ? overlap(bird, s) : 0) / Math.min(4 * s[2] * s[3], 4 * wide * high);
      if (part > COVERED) sum += part;
    }
    return sum;
  }

  // home er der teksten står ellers. Svarer der den skal stå nå.
  choose(delta, home) {
    const { game } = this;
    if (game.seated) return this.at = SEATED;
    const fresh = game.noteLeft > this.left + 0.01; // en ny beskjed
    this.left = game.noteLeft;
    this.since += delta;
    if (fresh) this.at = null;
    const sights = this.sights();
    this.hidden = this.at && this.covers(this.at, sights) ? this.hidden + delta : 0;
    if (this.at && (this.hidden < SOON || this.since < STAYS)) return this.at;
    const side = Math.min(0.85, game.mate.box[0] + 0.28);
    const [low, up] = [LOW, Math.max(home[1], HIGH[1])];
    const spots = [home, [-side, up], [side, up], [0, low], [-side, low], [side, low], [0, -0.52]].filter(([x]) => game.inVR || Math.abs(x) + game.mate.box[0] < DEEP * Math.tan(game.camera.fov * Math.PI / 360) * game.camera.aspect);
    if (game.keyshow?.showing) spots.unshift(HIGH); // hendene er oftest nederst i bildet
    let [best, least] = [this.at ?? home, this.at ? this.covers(this.at, sights) * 0.7 : Infinity];
    for (const spot of spots) {
      const cost = this.covers(spot, sights);
      if (cost < least - 0.001) [best, least] = [spot, cost];
    }
    if (best !== this.at) this.since = 0;
    this.hidden = 0;
    return this.at = best;
  }
}
