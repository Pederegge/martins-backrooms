// Veien fra lobbyen og inn i historien. Første gang sitter Mango i bur, og du må slippe den ut, se mangobur.js. Den viser deg til døra.
// Når kraftfeltet der går av, skinner døra, og Kiki roper langt der ute. Du ser henne ikke før du nesten er ved porten, se jaktkiki.js.
// Blir du stående, sier Mango ifra og flyr bort til døra. Ute i gangen forteller Mango hva dere må gjøre. Blomsten til Kiki ligger lenger inne, se etterlatt.js.
// Har du sluppet ut Mango før, er den fri og venter ved porten når du kommer, og sier at den har sett spor. Der venter den ellers også, til du går ut.
// Lyset er borte når du er ute, og kommer ikke igjen når du har funnet noe.
import * as THREE from 'three';
import { CELL } from './bane.js';
import { tell, telling } from './fortell.js';
import { GoldTrail } from './gullspor.js';
import { firstTime, knows } from './forklart.js';
import { MangoCage, POST } from './mangobur.js';
import { HomeTour, showsHome } from './hjemvisning.js';
import { askAll } from './flokk.js';
import { freeMango, mangoFree, storyBegins, storyBegun, wasHome } from './lagret.js';
import { STORY, WAKE } from './plantegning.js';
import { pool, rays, shineAround, specks } from './portaler.js';
import { gap } from './smaatt.js';

const EVERY = [5, 8];     // sekunder mellom ropene
const OUT = 4.5;          // så langt utenfor døra roper hun, i meter
const REMINDS = [14, 34]; // er du fortsatt her etter så lenge, sier Mango det igjen og flyr dit
const LATER = 1.2;        // så lenge er du ute i gangen før Mango forteller, i sekunder
const GOES = 1.7;         // så nær døra er du når du har spilt historien før og er på vei ut igjen
const [GREETS, CLUES, HASTY] = [0.9, 4, 2.2]; // sekunder før Mango sier noe om sporene, hvor mange utgaver det er, og så nær døra er du når den ikke rekker det
const CLUE = 'chimps.spor-nr';
const AGAIN = 'runde-2';  // det Mango forklarer den første gangen du spiller historien igjen
const THIN = 0.06;

// Et nytt nummer hver gang, så Mango ikke sier det samme to ganger på rad.
function clue() {
  let n = 0;
  try { n = (Number(localStorage.getItem(CLUE)) || 0) % CLUES; localStorage.setItem(CLUE, n + 1); } catch { /* da blir det den første */ }
  return `spor-${n}`;
}

export class StartWay {
  constructor(quest) {
    const { lobby } = quest;
    Object.assign(this, { quest, game: quest.game, lobby, time: 0, wait: 2.5, told: 0, done: false });
    const at = lobby.gate.localToWorld(new THREE.Vector3(0, 1.15, 0.25));
    this.out = lobby.gate.localToWorld(new THREE.Vector3(0, 1.4, -OUT)).toArray();
    this.door = lobby.gate.localToWorld(new THREE.Vector3(0, 1.35, 0.35));
    this.shine = shineAround([at.x, at.y, at.z, 0.3], 0.02, [0.95, 0.66, 0.24], { rays: rays(), pool: pool(), specks: specks() });
    quest.group.add(this.shine);
    this.trail = new GoldTrail(lobby.group);
    this.begins = storyBegins();
    this.post = Object.assign(lobby.gate.localToWorld(new THREE.Vector3(...POST)), { stays: true });
    this.cage = quest.game.mate && !mangoFree() ? new MangoCage(quest, this.post) : null;
    this.home = !this.cage && !this.begins && showsHome() ? new HomeTour(quest) : null;
    this.thick = quest.field?.material.uniforms.uStrength.value ?? 0.55;
    this.first = Boolean(quest.dusk || this.cage || this.begins);
    if (this.first) { this.shine.visible = false; this.thin(true); }
  }

  // Historien er fullført, og du er her for å gjøre noe annet: Mango er fri, og det er ikke noe stengt felt i døra.
  release() {
    if (!this.cage && !this.begins) return;
    freeMango();
    storyBegun();
    this.begins = false;
    this.cage?.dispose();
    this.cage = null;
    this.thin(false);
    this.lobby.pals?.load().catch((error) => { console.error(error); }); // og vennene er her igjen
    Object.assign(this, { first: false, home: showsHome() ? new HomeTour(this.quest) : null });
  }

  // Alle er hjemme, men nå går du inn i historien en gang til. Da er vennene borte igjen.
  again() {
    askAll([]); // vennene blir tatt, og er ikke med deg lenger
    this.home?.dispose();
    this.home = null;
    this.first = true;
    this.thin(true);
  }

  // Ute i gangen forteller Mango hva dere må gjøre. Aldri mens noe jager deg.
  explain(delta) {
    const { game, quest } = this;
    if (quest.key) this.briefed = true; // nøkkelen er laget, så du vet det alt
    if (this.briefed || game.trip || quest.finale || telling(game)) return;
    this.outside = (this.outside ?? 0) + delta;
    if (this.outside < LATER) return;
    this.briefed = true;
    tell(game, 'nokkel');
  }

  update(delta) {
    const { game, lobby, quest } = this;
    this.trail.update(delta, !this.done && !quest.finale && !(this.cage && !this.cage.opened) && !(this.home && !this.home.over));
    this.cage?.update(delta);
    this.home?.update(delta);
    if (this.done) { if (this.first) this.explain(delta); return; }
    if (lobby.where() === 'ute' || quest.carried.size) { this.finish(); return; }
    if (this.begins && !this.cage && !quest.finale && !game.trip) this.clues(delta);
    if (this.cage && !this.cage.opened) return; // Mango har ikke vist deg døra ennå
    if (this.home && !this.home.over) return; // og nå viser den deg det du har åpnet
    if (!this.first && !this.cage && wasHome() && !quest.finale && !game.trip && gap(game.head, this.door) < GOES) this.again();
    this.shine.visible = true;
    this.time += delta;
    this.waits(true);
    if (game.seated) return;
    if (this.time > REMINDS[this.told] && !game.note.visible && !telling(game)) { this.told++; game.say(wasHome() && !this.first ? 'Play the story again?\nOut that door!' : 'Over here!\nI found tracks.', 5); }
    this.wait -= delta;
    if (this.wait > 0) return;
    this.wait = EVERY[0] + (EVERY[1] - EVERY[0]) * Math.random();
    quest.calls?.beckon(this.out);
  }

  // Mango venter ved porten.
  waits(on) {
    const { game } = this;
    if (on) game.beckon ??= this.post; else if (game.beckon === this.post) game.beckon = null;
  }

  // Historien begynner på nytt, og Mango er der alt når du våkner.
  clues(delta) {
    const { game } = this;
    if (this.greet === undefined) { this.greet = 0; game.mate?.waitAt(this.post); this.waits(true); }
    this.greet += delta;
    if (this.hinted || this.greet < GREETS) return;
    const hasty = gap(game.head, this.door) <= HASTY;
    if (!hasty && this.news === undefined && wasHome() && !knows(AGAIN)) { this.news = tell(game, AGAIN) > 0; return; }
    if (this.news && telling(game) === AGAIN) return;
    if (this.news && !hasty) firstTime(AGAIN); // løp du ut før den var ferdig, kommer det igjen neste gang
    this.hinted = true;
    if (!hasty) tell(game, clue());
  }

  // Nå er du på vei, og da får du vite hva du leter etter.
  finish() {
    if (this.done) return;
    this.done = true;
    storyBegun();
    this.waits(false);
    this.cage?.finish();
    if (!this.quest.carried.size && !this.first) this.game.say('Find the 4 key pieces.', 5);
    this.dim();
  }

  // Mango har noe å fortelle først. Så lenge venter alt annet som vil si noe.
  get tells() { return this.first && this.done && (!this.briefed || telling(this.game) !== null); }

  // Der du kommer på beina første gang.
  get stands() {
    if (this.cage || !this.begins) return this.cage?.stands;
    const [from, to] = [WAKE, STORY].map(({ x, z }) => this.lobby.group.localToWorld(new THREE.Vector3(x, 0, z)));
    return { x: from.x / CELL - 0.5, y: from.z / CELL - 0.5, turn: Math.atan2(to.x - from.x, from.z - to.z) / (Math.PI / 2) };
  }

  // Det du ikke kan gå gjennom.
  get fences() { return this.cage?.fences ?? []; }

  // Det grønne feltet i døra er nesten borte til du er ute, så du ser hvem som er på den andre siden.
  thin(on) {
    const strength = this.quest.field?.material.uniforms.uStrength;
    if (strength) strength.value = on ? THIN : this.thick;
  }

  // Lyset som viser veien ut, er borte.
  dim() {
    if (this.first) this.thin(false);
    this.waits(false);
    this.clear(this.shine);
  }

  dispose() {
    this.trail.dispose();
    this.home?.dispose();
    if (!this.done) this.dim();
    this.done = true;
    this.cage?.dispose();
    this.cage = null;
  }

  clear(...things) {
    for (const o of things) {
      o.removeFromParent();
      o.traverse((m) => { m.geometry?.dispose(); m.material?.dispose(); });
    }
  }
}
