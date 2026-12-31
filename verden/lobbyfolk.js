// Apene som fyller lobbyen når du har fullført historien: noen sjonglerer, noen danser foran scenen, og en bærer frukt fram og tilbake forbi portalene.
// De er av det lette slaget, se mylder.js, så hele flokken koster noen få tegnekall. De to du kan leke med, står i lobbyaper.js.
// Stedene er i lobbyens egne mål, se plantegning.js. Ingen står foran en portal, foran TV-en eller i veien til historien.
import * as THREE from 'three';
import { wasHome } from './lagret.js';
import { Throng, loadThrong } from './mylder.js';
import { BACKDOOR, OPENING } from './plantegning.js';

const { atan2, hypot, max, random } = Math;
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
const SIZES = { orang: 1.08, gibbon: 0.96, loeve: 1 };

export const folkComes = () => wasHome();
// Der det står noen i stua, for de andre apene.
export const folkBoxes = () => (folkComes() ? LOUNGE.map(({ x, z }) => ({ x: [x - WIDE / 2, x + WIDE / 2], z: [z - WIDE / 2, z + WIDE / 2] })) : []);

export class LobbyFolk {
  constructor(lobby) {
    Object.assign(this, { lobby, game: lobby.game, spot: new THREE.Vector3() });
    this.load().catch((error) => console.warn('lobbyfolk', error)); // da er det bare de to andre
  }

  async load() {
    const data = await loadThrong();
    if (this.gone) return;
    const { game, lobby: { group } } = this;
    const turned = group.rotation.y;
    const at = (x, z) => group.localToWorld(new THREE.Vector3(x, 0, z)).toArray();
    const people = [...LOUNGE, ...HALL].map((p) => ({ ...p, size: SIZES[p.kind], at: at(p.x, p.z), face: p.face + turned }));
    people.push({ kind: 'loeve', clip: 'baere', path: PATH.map(([x, z]) => at(x, z)), speed: 0.8, size: SIZES.loeve });
    this.throng = new Throng(data, people, game.figureLight, FEW);
    game.world.group.add(this.throng.group);
    const { furniture } = game.bane;
    if (furniture && !furniture.folk) {
      furniture.folk = true;
      furniture.add([...LOUNGE, ...HALL].map(({ x, z }) => { const [wx, , wz] = at(x, z); return { x: wx, z: wz, turn: turned, wide: WIDE, deep: WIDE, high: HIGH, open: true }; }));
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
      p.quiet = max(0, (p.quiet ?? 0) - delta);
      if (gap < GREETS && !p.quiet && p.clip !== 'sove') this.cry(p);
      if (gap < GREETS) p.quiet = 6;
    }
    throng.update(delta, head, game.forward);
  }

  cry(p) {
    this.game.sound?.from(random() < 0.7 ? 'sjimp-glad' : 'sjimp-klynk2', [p.x, 0.7, p.z], { level: 0.3, rate: 1.05 + 0.3 * random(), reach: 3 });
  }

  dispose() {
    this.gone = true;
    this.throng?.dispose();
  }
}
