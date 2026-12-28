// Pausemenyen. Den kommer når lyset skrus på, for da står alt stille: Y i brillene, L, P eller Esc på skjerm. Ved siden av står arket med knappene.
// Hvordan man velger, står i menytavle.js.
import * as THREE from 'three';
import { CELL } from './bane.js';
import { KeySheet } from './kontrollbilde.js';
import { PLACES } from './lagret.js';
import { DOTS, HIGH, MenuBoard, MOST, ROW, TALL, TOP } from './menytavle.js';
import { isMode } from './moduser.js';
import { PeoplePages } from './folkmeny.js';
import { nextGood, points } from './oppgaver.js';
import { reasonRows, reportingOpen } from './varsel.js';

const AWAY = 1.35;                  // så langt foran deg, i meter
const LEAN = 0.5;                   // så skrått opp eller ned kan den stå på skjerm
const APART = 1.2;                  // så langt går du mellom hvert trygge sted som huskes
const BACK = 3.5;                   // så langt unna må det trygge stedet være
const KEPT = 24;
const TRIED = 5;                    // sekunder du går mot noe før du får vite om menyen
const SETTLES = 12;                 // og så lenge venter det på stranda i starten av historien

const aim = new THREE.Vector3();

export class PauseMenu extends MenuBoard {
  constructor(game) {
    super(game);
    this.crumbs = [];
    this.people = new PeoplePages(this);
    this.sheet = new KeySheet();
    this.sheet.mesh.position.set(1.14, 0.02, 0.5); // på skrå mot deg, til høyre for menyen
    this.sheet.mesh.rotation.y = -0.8;
    this.mesh.add(this.sheet.mesh);
  }

  // Midt i en film, et fall eller en skremsel er det bare å vente som går an.
  get busy() {
    const { game } = this;
    return Boolean(game.trip || game.scare || game.stuck || game.travelling || game.quest?.finale || game.quest?.dead);
  }

  titles() { return { root: 'PAUSE', galt: this.answer || 'WHAT HAPPENED?', ...this.people.titles(), ...super.titles() }; }

  // Poengene dine, og det neste du kan spare til i butikken, står under overskriften.
  get high() { return this.page === 'root' ? 58 : super.high; }
  paint(write) {
    if (this.page !== 'root') return;
    const next = nextGood();
    write(`\u2605 ${points()} points${next ? `  \u00b7  ${next.name} in ${next.left}` : ''}`, DOTS / 2, 114, 30, '#ffffff');
  }

  // De du er sammen med: demp, blokker eller meld fra der du står.
  folk() { return this.people.list(); }
  person() { return this.people.person(); }
  grunn() { return this.people.reasons(); }

  root() {
    const { game } = this;
    const { bane, quest } = game;
    const list = [{ name: 'CONTINUE', about: 'Keep playing', run: () => {} }, ...this.people.button()];
    if (this.busy) return this.rest(list);
    const { key } = bane;
    // Midt i en øvelse er det den du vil ut av først.
    const task = quest.chapter?.running;
    if (task) list.push({ name: `STOP ${task.name}`, about: 'Go and play', run: () => task.stop() });
    list.push({ name: "I'M STUCK", about: 'Back to a safe spot', run: () => this.free() });
    if (key !== 'duell') list.push({ name: 'RESTART', about: isMode(key) || !key ? 'Start again from the beginning' : 'Back to the start, keep your things', run: () => this.again() });
    if (key === 'martins-kart' && quest.parked) list.push({ name: 'GO BACK', about: PLACES[quest.parked.map], run: () => game.startTrip('kart', { to: quest.parked.map, dark: true }) });
    else if (key && key !== 'martins-kart') list.push({ name: 'LOBBY', about: PLACES[key] ? 'You can come back here' : 'Hats, games and friends', run: () => this.lobby() });
    return this.rest(list);
  }

  // Knappen for å si fra om feil er med når det er på, og det er plass til den.
  rest(list) {
    const all = [...list, ...this.extras()];
    if (reportingOpen() && all.length < MOST) { this.answer = ''; all.push({ name: 'SOMETHING WENT WRONG', about: 'Tell us. No name is sent', page: 'galt' }); }
    return all;
  }
  galt() { return [...reasonRows((answer) => { this.answer = answer; if (this.open && this.page === 'galt') this.draw(); }), { name: 'BACK', about: '', stay: true, run: () => { this.answer = ''; this.turn('root', 'galt'); } }]; }

  // Kalles når lyset skrus på og av.
  show(on) {
    const { game, mesh } = this;
    if (!on) { this.lower(); return; }
    game.scene.add(mesh);
    this.sheet.show(Boolean(game.inVR));
    aim.set(game.forward.x, 0, game.forward.z);
    if (aim.lengthSq() < 0.01) aim.set(0, 0, -1);
    aim.normalize();
    mesh.position.copy(game.head).addScaledVector(aim, AWAY);
    // På skjerm er blikket pekeren. Da åpner menyen med den første knappen midt i bildet, så den som lyser, er den du ser på.
    const { x, y, z } = game.forward;
    mesh.position.y += game.inVR ? -0.06 : AWAY * THREE.MathUtils.clamp(y / (Math.hypot(x, z) || 1), -LEAN, LEAN) - (0.5 - (TOP + ROW / 2) / TALL) * HIGH;
    mesh.rotation.set(0, Math.atan2(-aim.x, -aim.z), 0);
    mesh.updateMatrixWorld(true);
    this.raise();
    if (!game.inVR) this.seen = this.hit(game.head, game.forward);
  }

  leave() { this.game.setLight(false); }

  // Alt er stille i pausen, så du får høre litt av det du stiller på.
  tried(id) {
    if (id === 'music' || id === 'sound') this.game.sound?.taste(id);
    if (id === 'rumble') this.game.shudder?.(0.6, 120);
  }

  // Hvert bilde mens menyen er oppe.
  update() {
    const { game } = this;
    if (!this.open) return;
    this.people.update();
    if (!game.inVR) {
      this.sees(this.hit(game.head, game.forward));
      return;
    }
    this.point();
  }

  // Husker de siste stedene der du sto støtt.
  walked({ x, z }) {
    const { crumbs, game: { body } } = this;
    const last = crumbs.at(-1);
    if (last && Math.hypot(last.x - x, last.z - z) < APART) return;
    crumbs.push({ x, z, low: body.position.y });
    if (crumbs.length > KEPT) crumbs.shift();
  }

  // Prøver du å gå uten å komme noen vei, sier Mango hvordan du kommer løs.
  pushes(delta, tries, moved) {
    const { game } = this;
    if (game.stuck || game.quest?.chapter?.story?.time < SETTLES) { this.held.up = 0; return; } // du bæres, eller er nettopp kommet, og da er det andre ting å høre på
    this.held.up = tries && moved < 0.15 * delta ? (this.held.up ?? 0) + delta : Math.max(0, (this.held.up ?? 0) - 2 * delta);
    if (this.held.up < TRIED || game.scare || game.trip) return;
    this.held.up = -30;
    game.say(`Stuck? ${game.inVR ? 'Press Y' : 'Press P'}\nand pick I'M STUCK.`, 6);
  }

  forget() { this.crumbs.length = 0; }

  // Tilbake til det siste stedet et stykke unna. Velger du det en gang til, kommer du lenger tilbake.
  free() {
    const { game, crumbs } = this;
    const { x, z } = game.head;
    let spot = null;
    while (crumbs.length && !spot) { const c = crumbs.pop(); if (Math.hypot(c.x - x, c.z - z) >= BACK) spot = c; }
    if (!spot) { this.home(); return; }
    const turn = Math.atan2(-game.forward.x, -game.forward.z);
    game.quest.chapter?.calm?.(); // det som jager deg, mister deg av syne
    game.startTrip('hjem', { x: spot.x / CELL - 0.5, y: spot.z / CELL - 0.5, turn: -turn / (Math.PI / 2), again: true });
  }

  home() {
    const { game } = this;
    this.forget();
    game.startTrip('hjem', { turn: 0, ...(game.quest.chapter?.begins ?? game.quest.chapter?.begin ?? game.bane.start()), again: true });
  }

  // Banen begynner på nytt. I historien er det som når du mister et liv, men det koster ingenting.
  again() {
    const { game: { bane, quest }, game } = this;
    if (isMode(bane.key)) { this.forget(); game.startTrip('kart', { ...bane.start(), to: bane.key, dark: true }); return; }
    quest.retry();
    this.home();
  }

  lobby() {
    const { game: { bane, quest }, game } = this;
    this.forget();
    if (bane.key === 'martins-kart') { this.home(); return; }
    if (quest.single) { game.startTrip('kart', { to: 'martins-kart', again: true, dark: true }); return; }
    if (PLACES[bane.key]) quest.parked = { map: bane.key, midway: quest.fight?.kept ?? null };
    game.startTrip('kart', { to: 'martins-kart', dark: true });
  }
}
