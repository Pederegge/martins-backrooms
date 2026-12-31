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
  // pace er hvor mye som gjøres i hvert bilde.
  constructor(game, drawn = new WeakSet(), pace = PACE) {
    Object.assign(this, { game, drawn, pace });
    this.near = false; // jungelen er klar
    this.done = false; // alt er klart
    game.arrivals.reset(); // ellers ville alt i lobbyen telt som nytt
  }

  // Kalles for hvert bilde når introen er laget. Svarer med sant når alt er klart.
  update(now) {
    if (this.done) return true;
    const { game } = this;
    this.work ??= this.around();
    if (!this.near) {
      if (this.work.update(now)) {
        this.near = true;
        this.work = this.round(this.unseen);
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

  // I en film et annet sted: først det som er med i filmen, i mørket, og så lobbyen mens du ser på. Dette er den første delen, og den kan komme flere ganger.
  // unseen er det filmen har laget, men aldri viser.
  first(unseen = []) {
    this.work?.stop();
    Object.assign(this, { unseen, near: false, done: false, work: this.around() });
    return { update: (now) => { this.update(now); return this.near; }, stop: () => this.stop(), more: () => false };
  }

  // Alt unntatt lobbyen.
  around() {
    const { world, monsters } = this.game;
    return this.round([...(this.unseen ?? []), world.group, ...(monsters ?? []).map((m) => m.root)]);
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

  round(skip) { return Object.assign(new Readying(this.game, null, { pace: this.pace, skip }), { drawn: this.drawn }); }

  more() { return false; }

  stop() { this.work?.stop(); }
}
