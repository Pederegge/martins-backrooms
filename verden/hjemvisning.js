// Første gang du er i lobbyen etter at du kom deg hjem, viser Mango hva du har åpnet: portalene, garderoben og veien til jungelen.
// Helt frivillig: går du din egen vei, tier Mango etter en stund, og den kommer ikke tilbake med det.
import * as THREE from 'three';
import { CELL } from './bane.js';
import { firstTime, knows } from './forklart.js';
import { hush, tell, telling } from './fortell.js';
import { wasHome } from './lagret.js';
import { leadTo } from './mangobur.js';
import { TOUR } from './plantegning.js';
import { gap } from './smaatt.js';

const SEEN = 'hjemvist';
const STOPS = { portaler: 'hjem-portaler', garderobe: 'hjem-garderobe' }; // stedene i omvisningen, i denne rekkefølgen
const [STARTS, ARRIVES, WAITS, HEIGHT] = [2, 3.4, 16, 1.35]; // sekunder før den begynner, så nær må du være, så lenge venter den, og så høyt flyr den
const SHORT = 2.2;           // så langt foran portalen til jungelen stopper dere

export const showsHome = () => wasHome() && !knows(SEEN);

export class HomeTour {
  constructor(quest) {
    const { game, lobby, bane } = quest;
    Object.assign(this, { quest, game, time: -STARTS, stop: 0, told: false, over: false });
    const at = (x, z, y = HEIGHT) => lobby.group.localToWorld(new THREE.Vector3(x, y, z));
    this.tour = Object.entries(STOPS).map(([name, story]) => { const { x, z, se } = TOUR.find((t) => t.name === name); return { story, at: at(x, z), see: at(se[0], se[2], se[1]) }; });
    const gate = bane.things.find((t) => t.type === 'portal' && t.to === 'jungel');
    if (gate) {
      const see = new THREE.Vector3((gate.x + 0.5) * CELL, HEIGHT, (gate.y + 0.5) * CELL);
      const room = at(TOUR[1].x, TOUR[1].z);
      const near = see.clone().add(this.tour[0].at.clone().sub(see).setY(0).setLength(SHORT));
      this.tour.push({ story: 'hjem-jungel', at: bane.wallsBetween(near.x, near.z, see.x, see.z) ? room : near, see });
    }
  }

  update(delta) {
    const { game, quest } = this;
    if (this.over || game.trip || quest.finale || game.seated) return;
    if (quest.lobby.where() === 'ute') { this.dispose(); return; }
    this.time += delta;
    if (this.time < 0) return;
    firstTime(SEEN);
    const { story, at, see } = this.tour[this.stop];
    if (this.told) { if (!telling(game)) this.next(); return; }
    leadTo(this, at, (this.show ??= new THREE.Vector3()).set(at.x + 0.45 * (see.x - at.x), HEIGHT, at.z + 0.45 * (see.z - at.z)));
    if (gap(game.head, at) > ARRIVES) { if (this.time > WAITS) this.dispose(); return; }
    this.told = true;
    tell(game, story);
  }

  next() {
    Object.assign(this, { stop: this.stop + 1, told: false, time: 0 });
    if (!this.tour[this.stop]) this.dispose();
  }

  dispose() {
    const { game } = this;
    this.over = true;
    if ([this.show, this.turn].includes(game.beckon)) game.beckon = null;
    if (telling(game)?.startsWith('hjem-')) hush(game);
  }
}
