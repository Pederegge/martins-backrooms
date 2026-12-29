// Mange andre på samme sted, som i den åpne lobbyen. De nærmeste er slik de alltid har vært. De lenger unna har færre flater og ingen strek,
// og kroppen regnes ut sjeldnere. De du ikke kan se, koster nesten ingenting. Er dere fire eller færre, gjelder ingenting av dette.
import * as THREE from 'three';
import { OneCall } from './ettkall.js';

const FEW = 3;             // så mange andre er det ikke noe å spare på
const CLOSEST = 2;         // de aller nærmeste har alt på seg
const NAMED = 10;          // og så mange har navnet over hodet, for i en tett flokk dekker de hverandre
const INKED = 4;           // og bare så mange har strek rundt kroppen
const FULL = 6;            // de nærmeste, som regnes ut i hvert bilde
const PLAIN = [[4.4, 7, 12], [2.2, 5.5, 10]]; // meter. Lenger unna enn dette tegnes den i ett kall, og så med enda færre flater. Først de aller nærmeste, så resten
const SLACK = 0.8;         // og så mye nærmere må den komme før den får flatene tilbake
const SKIMS = 9;           // de neste FULL regnes ut i annethvert bilde når de er nærmere enn dette, og resten i hvert fjerde
const BESIDE = 2.5;        // meter. Så nær regnes alle som synlige
const EDGE = 0.2;          // så langt ut til siden regnes noe som synlig. Brillene ser omtrent til 0.5

const [way, eye] = [new THREE.Vector3(), new THREE.Vector3()];

// Hvor mye som er med på figuren: 0 er alt, 1 er uten streken rundt klærne, og 2, 3 og 4 er i ett kall med færre og færre flater, se ettkall.js.
export function lighten(body, less) {
  body.joined ??= OneCall.of(body) ?? false;
  body.joined && body.joined.show(less > 1 ? less - 2 : null);
  if (less < 2) body.root.traverse((o) => { if (o.isMesh && o.userData.pynt && o.material.side === THREE.BackSide) o.visible = less < 1; });
}

// Sier til hver av de andre hvordan den skal vises i dette bildet: seen er om du kan se den, turn om kroppen skal regnes ut nå, less hvor mye som er med på den, inked om den kan ha strek, og named om navnet er over hodet.
export class Many {
  constructor(game) { Object.assign(this, { game, frame: 0 }); }

  sort(guests) {
    this.frame++;
    const few = guests.size <= FEW;
    const list = [];
    const { head, forward, quest } = this.game;
    const mirrored = !few && [quest?.lobby?.mirror, quest?.lobby?.wardrobe?.mirror].some((m) => m?.seen?.(this.game)); // speilet ser dem som er bak deg
    eye.copy(head);
    for (const g of guests.values()) {
      const far = g.far = way.copy(g.head).sub(eye).length();
      const seen = few || mirrored || far < BESIDE || way.dot(forward) / far > EDGE - 0.4 / far;
      g.fresh = seen && g.seen === false; // kommer den inn i bildet, skal den stå riktig med en gang
      g.seen = seen;
      if (seen) list.push(g);
    }
    if (!few) list.sort((a, b) => a.far - b.far);
    list.forEach((g, i) => {
      const tier = few ? 0 : PLAIN[i < CLOSEST ? 0 : 1].filter((d, k) => g.far > d - (g.less > k + 1 ? SLACK : 0)).length;
      g.less = few ? 0 : tier ? tier + 1 : i < CLOSEST ? 0 : 1;
      g.inked = few || i < INKED;
      g.named = few || i < NAMED;
      const each = few || i < FULL ? 1 : i < 2 * FULL && g.far < SKIMS ? 2 : 4;
      g.turn = g.fresh || (this.frame + g.seat) % each === 0;
    });
  }
}
