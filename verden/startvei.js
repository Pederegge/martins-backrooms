// Veien fra lobbyen og inn i historien. Første gang sitter Mango i bur, og du må slippe den ut, se mangobur.js. Den viser deg til døra.
// Når kraftfeltet der går av, skinner døra, og Kiki roper langt der ute. Du ser henne ikke før du nesten er ved porten, se jaktkiki.js.
// Blir du stående, sier Mango ifra og flyr bort til døra. Rett utenfor ligger blomsten hun hadde i håret, og der forteller Mango hva dere må gjøre.
// Har du sluppet ut Mango før, er den fri og venter ved porten når du kommer, og sier at den har sett spor. Der venter den ellers også, til du går ut.
// Lyset er borte når du er ute, og kommer ikke igjen når du har funnet noe.
import * as THREE from 'three';
import * as look from './flater.js';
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
import { lying } from './pynt.js';
import { gap } from './smaatt.js';

const EVERY = [5, 8];     // sekunder mellom ropene
const OUT = 4.5;          // så langt utenfor døra roper hun, i meter
const REMINDS = [14, 34]; // er du fortsatt her etter så lenge, sier Mango det igjen og flyr dit
const [LIES, ASIDE] = [3.6, 1.15];        // så langt utenfor døra og så langt til siden ligger blomsten, i meter
const [NEAR, LATER, BIG] = [3.2, 5, 2.3]; // så nær må du være før Mango ser den, så lenge venter han ellers, og så stor er den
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
    if (this.first) this.leave();
    if (this.cage) this.flower.visible = this.gleam.visible = false; // det er ingenting å se bak feltet
    if (this.first) { this.shine.visible = false; this.thin(true); }
  }

  // Historien er fullført, og du er her for å gjøre noe annet: Mango er fri, og det er ingen blomst og ikke noe stengt felt i døra.
  release() {
    if (!this.cage && !this.begins) return;
    freeMango();
    storyBegun();
    this.begins = false;
    this.cage?.dispose();
    this.cage = null;
    this.thin(false);
    this.lobby.pals?.load().catch((error) => { console.error(error); }); // og vennene er her igjen
    for (const o of [this.flower, this.gleam]) o?.removeFromParent();
    Object.assign(this, { flower: null, gleam: null, first: false, home: showsHome() ? new HomeTour(this.quest) : null });
  }

  // Alle er hjemme, men nå går du inn i historien en gang til. Da er vennene borte igjen, og blomsten til Kiki ligger der ute.
  again() {
    askAll([]); // vennene blir tatt, og er ikke med deg lenger
    this.home?.dispose();
    this.home = null;
    this.first = true;
    this.leave();
    this.thin(true);
  }

  // Blomsten hennes, i et svakt, varmt skjær på gulvet.
  leave() {
    const at = this.lobby.gate.localToWorld(new THREE.Vector3(ASIDE, 0, -LIES));
    const door = this.lobby.gate.localToWorld(new THREE.Vector3(0, 0, 0));
    this.flower = lying('flower', BIG);
    this.flower.children[0].material.uniforms?.uLamp?.value.set(1.4, 1.1, 0.8); // et lite, varmt lys rett over
    this.flower.children[0].material.uniforms?.uLampAt?.value.set(at.x, 0.7, at.z);
    this.flower.position.set(at.x, 0.1, at.z);
    this.flower.rotation.set(0.75, Math.atan2(door.x - at.x, door.z - at.z), 0, 'YXZ'); // den lener seg mot døra, så du ser hva det er
    this.gleam = look.billboards([{ place: [at.x, 0.02, at.z, 0.3], size: [2.4, 2.4], tint: [1.6, 0.85, 0.45, 0] }], pool());
    this.quest.group.add(this.flower, this.gleam);
  }

  // Ute i gangen: først blomsten, så hva dere må gjøre. Aldri mens noe jager deg.
  explain(delta) {
    const { game, quest } = this;
    if (quest.key) this.part = 2; // nøkkelen er laget, så du vet det alt
    if (this.part === 2 || game.trip || quest.finale || (!this.part && telling(game))) return;
    this.outside = (this.outside ?? 0) + delta;
    if (!this.part) {
      if (gap(game.head, this.flower.position) > NEAR && this.outside < LATER) return;
      this.part = 1;
      tell(game, 'kiki-ting');
      game.sound?.from('apeop-kiki', [this.flower.position.x, 1, this.flower.position.z], { level: 0.35, rate: 1.05, reach: 3 }); // som et minne om henne
      game.shudder?.(0.3, 80);
    } else if (!telling(game)) { this.part = 2; tell(game, 'nokkel'); }
  }

  update(delta) {
    const { game, lobby, quest } = this;
    this.trail.update(delta, !this.done && !quest.finale && !(this.cage && !this.cage.opened) && !(this.home && !this.home.over));
    this.cage?.update(delta);
    this.home?.update(delta);
    if (this.done) { if (this.flower) this.explain(delta); return; }
    if (lobby.where() === 'ute' || quest.carried.size) { this.finish(); return; }
    if (this.begins && !this.cage && !quest.finale && !game.trip) this.clues(delta);
    if (this.cage && !this.cage.opened) return; // Mango har ikke vist deg døra ennå
    if (this.home && !this.home.over) return; // og nå viser den deg det du har åpnet
    if (!this.first && !this.cage && wasHome() && !quest.finale && !game.trip && gap(game.head, this.door) < GOES) this.again();
    if (this.flower) this.flower.visible = this.gleam.visible = true;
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
    if (this.flower) this.flower.visible = this.gleam.visible = true;
    this.cage?.finish();
    if (!this.quest.carried.size && !this.flower) this.game.say('Find the 4 key pieces.', 5);
    this.dim();
  }

  // Mango har noe å fortelle først. Så lenge venter alt annet som vil si noe.
  get tells() { return Boolean(this.flower) && (this.part !== 2 || telling(this.game) !== null); }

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

  // Lyset som viser veien ut, er borte. Blomsten blir liggende.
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
    if (this.flower) this.clear(this.flower, this.gleam);
    this.flower = null;
  }

  clear(...things) {
    for (const o of things) {
      o.removeFromParent();
      o.traverse((m) => { m.geometry?.dispose(); m.material?.dispose(); });
    }
  }
}
