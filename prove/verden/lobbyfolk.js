// Apene som fyller lobbyen når du har fullført historien: noen sjonglerer, noen danser foran scenen, og en bærer frukt fram og tilbake forbi portalene.
// De er av det lette slaget, se mylder.js, så hele flokken koster noen få tegnekall. De to du kan leke med, står i lobbyaper.js.
// Før det er det bare fire her, og de har nok med sitt: to bryter, en spiser, og en banker på det som ikke er ferdig. De hilser ikke. Kommer du helt bort,
// ser den kanskje opp og sier noe kort, og så snur den seg vekk igjen (Peder 31.12.2026).
// Stedene er i lobbyens egne mål, se plantegning.js. Ingen står foran en portal, foran TV-en eller i veien til historien.
import * as THREE from 'three';
import { telling } from './fortell.js';
import { wasHome } from './lagret.js';
import { Throng, loadThrong } from './mylder.js';
import { BACKDOOR, OPENING } from './plantegning.js';
import { grounded } from './underskygge.js';
import { mutterAt } from './venneprat.js';

const { atan2, cos, hypot, max, min, random, sin } = Math;
const FEW = { near: 2.8, most: 2, reach: 26, behind: [1.8, 0.1, 5, 0.35] }; // lettere enn i jungelen, for lobbyen er tung fra før
const GREETS = 2.2;                 // så nær må du være før de hilser
const [WIDE, HIGH] = [0.5, 0.8];    // så mye plass de tar på gulvet
const stands = (kind, clip, x, z, [tx, tz], more = {}) => ({ kind, clip, x, z, face: atan2(tx - x, tz - z), greets: GREETS, ...more });

const LOUNGE = [
  stands('orang', 'sjonglere', -2.35, 9.9, [1.6, 7]),
  stands('gibbon', 'rop', 1.0, 12.95, [0.3, 15.9]),            // heier på dem som spiller TV-spill
  stands('gibbon', 'balanse', 4.3, 16.9, [0, 12]),
  stands('orang', 'sove', -2.45, 17.3, [1, 15], { greets: 0 }),
];
const HALL = [
  stands('loeve', 'klapp', 7.3, 2.2, [9.3, 5]),                // ser på bordtennis
  stands('loeve', 'dans', 8.35, 12.3, [6.4, 13.4]),
  stands('gibbon', 'hopp', 8.35, 15.2, [6.4, 14]),
  stands('loeve', 'rop', 8.9, 16.1, [6.4, 14]),
  stands('gibbon', 'haandstaa', 10.2, -1.5, [8, 3]),
  stands('gibbon', 'spise', 8.5, 8.6, [10, 6]),
];
const PATH = [[11.1, -1.8], [11.3, 3], [11.2, 7], [11.4, 12], [11.1, 17]];
const SIZES = { orang: 1.08, gibbon: 0.96, loeve: 1, mandrill: 1.1, saki: 0.98 };

// De fire som er her før historien er fullført. says er det de kan si, i tur og orden, og stays er for dem som ikke kan snu seg vekk fra det de gjør.
const loner = (...a) => stands(...a.slice(0, 5), { greets: 0, ...a[5] });
const STRANGERS = {
  lounge: [loner('mandrill', 'spise', -2.35, 8.6, [1.6, 7.6], { says: ['You are standing in my light.', 'New guy. Great.', 'Get your own banana.'] })],
  hall: [
    loner('orang', 'bryte', 7.1, 1.1, [8.3, 1.1], { stays: true, says: ['Not now. I am winning.', 'Ask him who won yesterday.'] }),
    loner('gibbon', 'bryte', 8.3, 1.1, [7.1, 1.1], { stays: true, phase: 0.5, says: ['He bites. Just so you know.', 'Move. You are in the ring.'] }),
    loner('saki', 'hamre', 12.1, 13.98, [12.9, 13.98], { says: ['Not finished. Obviously.', 'That was my best nail.', 'The other doors work. Try one.'] }),
  ],
};
const [NOTICES, LOOKS, SULKS] = [1.7, 1.9, [22, 40]]; // så nær må du være før de ser opp, så lenge ser de på deg, og så lenge bryr de seg ikke etterpå
const SPEAKS = 0.45;                // så ofte sier de noe
const wrap = (a) => atan2(sin(a), cos(a));

const crew = () => (wasHome() ? { lounge: LOUNGE, hall: HALL } : STRANGERS);
// Der det står noen i stua, for de andre apene.
export const folkBoxes = () => crew().lounge.map(({ x, z }) => ({ x: [x - WIDE / 2, x + WIDE / 2], z: [z - WIDE / 2, z + WIDE / 2] }));

export class LobbyFolk {
  constructor(lobby) {
    Object.assign(this, { lobby, game: lobby.game, spot: new THREE.Vector3(), mouth: new THREE.Object3D() });
    this.load().catch((error) => console.warn('lobbyfolk', error)); // da er det bare de to andre
  }

  async load() {
    const data = await loadThrong();
    if (this.gone) return;
    const { game, lobby: { group } } = this;
    const turned = group.rotation.y;
    const at = (x, z) => group.localToWorld(new THREE.Vector3(x, 0, z)).toArray();
    const { lounge, hall } = crew();
    const all = [...lounge, ...hall];
    const people = all.map((p) => ({ ...p, size: SIZES[p.kind], at: at(p.x, p.z), face: p.face + turned }));
    if (wasHome()) people.push({ kind: 'loeve', clip: 'baere', path: PATH.map(([x, z]) => at(x, z)), speed: 0.8, size: SIZES.loeve });
    this.throng = new Throng(data, people, game.figureLight, FEW);
    this.throng.group.add(grounded(all.map(({ x, z }) => ({ at: at(x, z), wide: [0.2, 0.2], turn: 0, soft: 0.34, much: 0.6 }))));
    game.world.group.add(this.throng.group, this.mouth);
    const { furniture } = game.bane;
    if (furniture && !furniture.folk) {
      furniture.folk = true;
      furniture.add(all.map(({ x, z }) => { const [wx, , wz] = at(x, z); return { x: wx, z: wz, turn: turned, wide: WIDE, deep: WIDE, high: HIGH, open: true }; }));
    }
    game.cold = true;
  }

  // Veggen mellom stua og hallen har bare to åpninger. Den som er bak den, tegnes ikke.
  behind(a, b) {
    const { x } = OPENING;
    if ((a.x < x) === (b.x < x)) return false;
    const z = a.z + ((b.z - a.z) * (x - a.x)) / (b.x - a.x);
    return ![OPENING, BACKDOOR].some(({ z: [from, to] }) => z > from - 0.6 && z < to + 0.6);
  }

  update(delta) {
    const { throng, game, lobby } = this;
    if (!throng) return;
    throng.group.visible = lobby.group.visible;
    if (!lobby.group.visible) return;
    const { head } = game;
    const you = lobby.group.worldToLocal(head.clone());
    for (const p of throng.people) {
      p.away = this.behind(you, lobby.group.worldToLocal(this.spot.set(p.x, p.h, p.z)));
      const gap = hypot(p.x - head.x, p.z - head.z);
      if (p.path) { // den som går, stopper for deg
        const stops = gap < 1.5;
        p.pace ??= p.speed;
        p.speed = stops ? 0 : p.pace;
      }
      if (p.says) { this.ignore(p, gap, delta); continue; }
      p.quiet = max(0, (p.quiet ?? 0) - delta);
      if (gap < GREETS && !p.quiet && p.clip !== 'sove') this.cry(p);
      if (gap < GREETS) p.quiet = 6;
    }
    throng.update(delta, head, game.forward);
  }

  // Den ser så vidt opp, sier kanskje noe, og går tilbake til sitt.
  ignore(p, gap, delta) {
    const { game } = this;
    const { head } = game;
    p.quiet = max(0, (p.quiet ?? 0) - delta);
    p.looks = max(0, (p.looks ?? 0) - delta);
    if (gap < NOTICES && !p.quiet) {
      p.looks = LOOKS;
      p.quiet = SULKS[0] + (SULKS[1] - SULKS[0]) * random();
      if (random() < SPEAKS && !telling(game) && !game.note?.visible) this.mutter(p);
    }
    if (p.stays) return;
    p.rate = p.looks ? 0.12 : 1; // den stopper nesten opp i det den holder på med
    p.turn += wrap((p.looks ? atan2(head.x - p.x, head.z - p.z) : p.face) - p.turn) * min(1, delta * 5);
  }

  mutter(p) {
    const text = p.says[(p.said = ((p.said ?? -1) + 1) % p.says.length)];
    this.mouth.position.set(p.x, p.h, p.z);
    this.mouth.scale.setScalar(p.size);
    mutterAt(this.mouth, text, 3);
    this.game.sound?.from('sjimp-klynk2', [p.x, 0.7, p.z], { level: 0.2, rate: 0.62 + 0.1 * random(), reach: 2 });
  }

  cry(p) {
    this.game.sound?.from(random() < 0.7 ? 'sjimp-glad' : 'sjimp-klynk2', [p.x, 0.7, p.z], { level: 0.3, rate: 1.05 + 0.3 * random(), reach: 3 });
  }

  dispose() {
    this.gone = true;
    this.throng?.dispose();
    this.mouth.removeFromParent();
  }
}
