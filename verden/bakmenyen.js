// Startmenyen vises med en gang, og resten gjøres klart i skjermkortet bak den, litt for hvert bilde.
// Før ble hele lobbyen tegnet før menyen kunne vises. I brillene var det helt tomt så lenge.
// Først kommer jungelen du begynner i, og så lobbyen. Går du dit før den er klar, ventes det på resten i mørket.
import { shared } from './flater.js';
import { Readying } from './klargjoring.js';

const PACE = 2;       // menyen er lett å tegne, så det er plass til litt mer i hvert bilde
const SOON = 1500;    // så mange millisekunder til får jungelen når du har valgt en ny tur
const LONGEST = 8000; // så mange millisekunder venter vi i mørket, og så går det videre uansett

export class BehindMenu {
  // drawn er det som alt er gjort klart, når du kom hit gjennom en portal.
  constructor(game, drawn = new WeakSet()) {
    Object.assign(this, { game, drawn });
    this.near = false; // jungelen er klar
    this.done = false; // alt er klart
    game.arrivals.reset(); // ellers ville alt i lobbyen telt som nytt
  }

  // Kalles for hvert bilde når introen er laget. Svarer med sant når alt er klart.
  update(now) {
    if (this.done) return true;
    const { game } = this;
    this.work ??= this.round([game.world.group, ...(game.monsters ?? []).map((m) => m.root)]);
    if (!this.near) {
      if (this.work.update(now)) {
        this.near = true;
        this.work = this.round();
        if (!this.hurried) this.work.holds = Infinity; // ingen venter på dette ennå
        game.warmed = game.world; // det som kommer til fra nå av, tas litt om gangen
        game.arrivals.reset();
      }
      return false;
    }
    if (!this.work.update(now)) return false;
    game.pictures.tidy(game.scene, shared);
    this.done = true;
    return true;
  }

  // Du har valgt en ny tur, og den begynner i jungelen. Svarer med sant når den kan vises.
  soon() {
    if (!this.near && this.work && !this.asked) { this.asked = true; this.limit(SOON); }
    return this.near;
  }

  // Du skal til lobbyen, og venter i mørket. Da gjøres alt i én runde.
  hurry() {
    this.hurried = true;
    if (this.work) this.limit(this.near ? LONGEST : 0);
  }

  limit(holds) { Object.assign(this.work, { holds, began: undefined }); }

  round(skip) { return Object.assign(new Readying(this.game, null, { pace: PACE, skip }), { drawn: this.drawn }); }

  more() { return false; }

  stop() { this.work?.stop(); }
}
