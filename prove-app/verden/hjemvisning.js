// Første gang du er i lobbyen etter at du kom deg hjem, viser Mango hva du har åpnet: portalene med korte klipp fra modusene, garderoben og veien til jungelen.
// Helt frivillig: går du din egen vei, tier Mango etter en stund, og den kommer ikke tilbake med det.
import * as THREE from 'three';
import { CELL } from './bane.js';
import { firstTime, knows } from './forklart.js';
import { hush, tell, telling } from './fortell.js';
import { wasHome } from './lagret.js';
import { flutter, leadTo } from './mangobur.js';
import { TOUR } from './plantegning.js';
import { unreleased } from './laaser.js';
import { gap } from './smaatt.js';
import { Showing, TOURED } from './visning.js';

const SEEN = 'hjemvist';
const STOPS = { portaler: 'hjem-portaler', garderobe: 'hjem-garderobe' }; // stedene i omvisningen, i denne rekkefølgen
const [STARTS, ARRIVES, WAITS, HEIGHT] = [2, 3.4, 16, 1.35]; // sekunder før den begynner, så nær må du være, så lenge venter den, og så høyt flyr den
const [SCREEN, UP, ASIDE] = [2.7, 0.45, 1.75]; // så langt foran deg åpner skjermen med klippene seg, så mye høyere enn øynene dine er midten, og så langt til siden flyr Mango
const SHORT = 2.2;           // så langt foran portalen til jungelen stopper dere

export const showsHome = () => wasHome() && !knows(SEEN);

export class HomeTour {
  constructor(quest) {
    const { game, lobby, bane } = quest;
    Object.assign(this, { quest, game, time: -STARTS, stop: 0, told: false, over: false, showing: new Showing(game, TOURED.filter((name) => !unreleased(name))) });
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
    this.showing.update(delta);
    this.time += delta;
    if (this.time < 0) return;
    firstTime(SEEN);
    const { story, at, see } = this.tour[this.stop];
    if (this.told) {
      game.beckon = flutter(this.mid, this.show, this.time);
      if (!telling(game) && !(this.stop === 0 && this.shows())) this.next();
      return;
    }
    if (this.show) this.show.stays = false;
    leadTo(this, at, (this.show ??= new THREE.Vector3()).set(at.x + 0.45 * (see.x - at.x), HEIGHT, at.z + 0.45 * (see.z - at.z)));
    if (gap(game.head, at) > ARRIVES) { if (this.time > WAITS) this.dispose(); return; }
    this.told = true;
    this.mid = this.show.clone();
    tell(game, story);
  }

  // Neste klipp fra modusene, så lenge du står der og ser. Svarer nei når det ikke er flere.
  shows() {
    const { at, see } = this.tour[this.stop], { head } = this.game;
    if (gap(head, at) > ARRIVES + 1) this.showing.left.length = 0;
    this.screen ??= head.clone().add(see.clone().sub(head).setY(0).setLength(SCREEN)).setY(head.y + UP);
    const name = this.showing.next(this.screen, head);
    const turn = Math.atan2(see.x - head.x, see.z - head.z);
    this.mid.set(this.screen.x - ASIDE * Math.cos(turn), this.screen.y - 0.1, this.screen.z + ASIDE * Math.sin(turn)); // ved siden av skjermen
    if (name) tell(this.game, `klipp-${name}`);
    return Boolean(name);
  }

  next() {
    Object.assign(this, { stop: this.stop + 1, told: false, time: 0 });
    if (!this.tour[this.stop]) this.dispose();
  }

  dispose() {
    const { game } = this;
    this.over = true;
    this.showing.dispose();
    if ([this.show, this.turn].includes(game.beckon)) game.beckon = null;
    if (/^(hjem|klipp)-/.test(telling(game) ?? '')) hush(game);
  }
}
