// Pausemenyen. Den kommer når lyset skrus på, for da står alt stille: Y i brillene, L, P eller Esc på skjerm. Ved siden av står arket med knappene.
// Hvordan man velger, står i menytavle.js.
import * as THREE from 'three';
import { CELL } from './bane.js';
import { KeySheet } from './kontrollbilde.js';
import { PLACES } from './lagret.js';
import { DOTS, HIGH, MenuBoard, MOST, TALL, WIDE } from './menytavle.js';
import { isMode } from './moduser.js';
import { PeoplePages } from './folkmeny.js';
import { PHONE, basket } from './felleskurv.js';
import { happened } from './hendt.js';
import { nextGood, points } from './oppgaver.js';
import { update } from './utgave.js';
import { words } from './samtykke-tavle.js';
import { PALE, SUN, write as writes } from './tavlestil.js';
import { opinionRows, reasonRows, reportingOpen, wishRows } from './varsel.js';

const AWAY = 1.35;                  // så langt foran deg, i meter
const [SHEET, BESIDE] = [1.3, 0.06]; // på skjerm: hvor bredt arket med tastene er, og lufta mellom det og menyen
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
    this.sheet.mesh.renderOrder = 991; // foran sløret, også midt i en film
    this.mesh.add(this.sheet.mesh);
  }

  // Midt i en film, et fall eller en skremsel er det bare å vente som går an.
  get busy() {
    const { game } = this;
    return Boolean(game.trip || game.scare || game.stuck || game.travelling || game.quest?.finale || game.quest?.dead);
  }

  // Ut av en modus skal du alltid komme, også når runden er slutt eller noe har tak i deg. Bare ikke når du alt er på vei et sted.
  get leaves() { const { game } = this; return !game.trip && !game.travelling && !game.scare; }

  titles() { return { root: 'PAUSE', tv: 'GO ON TV?', galt: this.answer || 'WHAT HAPPENED?', mening: 'IS THIS PLACE FUN?', endre: this.answer || 'WHAT SHOULD WE CHANGE?', ...this.people.titles(), ...super.titles() }; }

  // Poengene dine, og det neste du kan spare til i butikken, står under overskriften.
  get high() { return this.page === 'root' ? 58 : super.high; }
  paint(write) {
    if (this.page === 'tv') this.asked();
    if (this.page === 'tale') this.people.voicePage.paint(write);
    if (this.page !== 'root') return;
    const [next, crew] = [nextGood(), basket()];
    write(`\u2605 ${points()} points${crew && !crew.alone ? `  \u00b7  Friends' basket ${crew.have}/${crew.full}` : next ? `  \u00b7  ${next.left ? `${next.name} in ${next.left}` : `Get the ${next.name}!`}` : ''}`, DOTS / 2, 114, 30, '#ffffff');
  }

  // Noen på mobil eller Mac vil være produsent. Spørsmålet kommer først når menyen åpnes, og sier hva det er. Se tvsjef.js.
  get asks() { return Boolean(this.game.together?.tv?.waiting); }
  raise() { super.raise(); if (this.asks) this.turn('tv'); }
  tv() {
    const { tv } = this.game.together;
    const half = (x) => [x, 640, 339, 110];
    return [
      { name: 'YES!', big: true, box: half(40), run: () => tv.letIn() },
      { name: 'NOT NOW', big: true, box: half(389), run: () => tv.refuse() },
    ];
  }
  asked() {
    const { pen } = this;
    let y = words(pen, 'A friend on a phone wants to be your PRODUCER.', 150, 40, { colour: SUN }) + 16;
    for (const line of ['They send in monsters, and they help you survive.', 'They see what you see. They never hear you.', `You both win! Each round with a producer puts ${PHONE} extra in your fruit basket. A full basket gives points.`]) {
      writes(pen, '\u2022', 48, y, 36, SUN);
      y = words(pen, line, y, 35, { x: 80, room: 636, colour: PALE }) + 16;
    }
  }

  // De du er sammen med: demp, blokker eller meld fra der du står.
  folk() { return this.people.list(); }
  tale() { return this.people.voicePage.rows(); }
  person() { return this.people.person(); }
  grunn() { return this.people.reasons(); }

  root() {
    const { game } = this;
    const { bane, quest } = game;
    const list = [{ name: 'CONTINUE', about: 'Keep playing', run: () => {} }, ...(game.together.room.old ? [{ name: 'UPDATE GAME', about: 'Restart with the new version', stay: true, run: update }] : []), ...this.people.button()];
    const { key } = bane;
    const out = key && key !== 'martins-kart' ? { name: 'LEAVE', about: PLACES[key] ? 'To the lobby. You can come back here' : 'Back to the lobby', run: () => this.lobby() } : null;
    if (this.busy) return this.rest(out && isMode(key) && this.leaves ? [list[0], out, ...list.slice(1)] : list);
    if (out) list.splice(1, 0, out);
    // Midt i en øvelse er det den du vil ut av først.
    const task = quest.chapter?.running;
    if (task) list.push({ name: `STOP ${task.name}`, about: 'Go and play', run: () => task.stop() });
    list.push({ name: "I'M STUCK", about: 'Back to a safe spot', run: () => this.free() });
    if (key !== 'duell') list.push({ name: 'RESTART', about: isMode(key) || !key ? 'Start again from the beginning' : 'Back to the start, keep your things', run: () => this.again() });
    if (key === 'martins-kart' && quest.parked) list.push({ name: 'GO BACK', about: PLACES[quest.parked.map], run: () => game.startTrip('kart', { to: quest.parked.map, dark: true }) });
    return this.rest(list);
  }

  // Knappen for å si hva du synes, eller at noe er feil, er med når det er på, og det er plass til den.
  rest(list) {
    let all = [...list, ...this.extras()];
    if (all.length > MOST) all = all.filter((b) => b.name !== 'RESTART'); // midt i en øvelse, med venner og en ny utgave
    if (reportingOpen() && all.length < MOST) { this.answer = ''; all.push({ name: 'TELL US', about: 'Is it fun? Is something wrong?', page: 'mening' }); }
    return all;
  }
  // Ingen svar lyser fra start, så to raske trykk ikke sier noe du ikke mente.
  turn(page, from = null) {
    super.turn(page, from);
    if (['mening', 'endre'].includes(page) && !from && (this.held.pointing || this.seen < 0)) this.look(this.list.length - 1);
  }

  mening() {
    return [
      ...opinionRows((going) => { this.answer = ''; this.turn('endre'); this.tells(going, 'endre', ''); }),
      { name: 'SOMETHING WENT WRONG', about: 'Tell us. No name is sent', page: 'galt' },
      { name: 'BACK', about: '', stay: true, run: () => this.turn('root', 'mening') },
    ];
  }
  endre() { return [...wishRows((going) => { this.answer = 'Sending …'; this.tells(going, 'endre', 'Sent. Thank you!'); }), { name: 'DONE', about: '', stay: true, run: () => { this.answer = ''; this.turn('root', 'mening'); } }]; }

  // Viser i overskriften om meldingen kom fram. going er sendingen, og words er det som står når den gjorde det.
  tells(going, page, words) {
    going.then((ok) => { this.answer = ok ? words : 'That did not send'; if (this.open && this.page === page) this.draw(); });
  }

  galt() { return [...reasonRows((answer) => { this.answer = answer; if (this.open && this.page === 'galt') this.draw(); }), { name: 'BACK', about: '', stay: true, run: () => { this.answer = ''; this.turn('mening', 'galt'); } }]; }

  // Kalles når lyset skrus på og av.
  show(on) {
    const { game, mesh } = this;
    if (!on) { this.lower(); return; }
    game.scene.add(mesh);
    this.sheet.show(Boolean(game.inVR), game.keyRows?.());
    if (!game.inVR) { this.raise(); this.flat(); return; }
    this.sheet.mesh.position.set(1.14, 0.02, 0.5); // på skrå mot deg, til høyre for menyen
    this.sheet.mesh.rotation.y = -0.8;
    this.sheet.mesh.scale.setScalar(1);
    mesh.scale.setScalar(1);
    aim.set(game.forward.x, 0, game.forward.z);
    if (aim.lengthSq() < 0.01) aim.set(0, 0, -1);
    aim.normalize();
    mesh.position.copy(game.head).addScaledVector(aim, AWAY);
    mesh.position.y -= 0.06;
    mesh.rotation.set(0, Math.atan2(-aim.x, -aim.z), 0);
    mesh.updateMatrixWorld(true);
    this.raise();
  }

  // På skjerm står menyen og arket rett foran kameraet, like store uansett vindu, og musa er fri til å peke med.
  flat() {
    const { mesh, sheet, game: { camera } } = this;
    camera.updateMatrixWorld();
    const tall = 2 * AWAY * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const wide = tall * camera.aspect;
    const both = wide > 1.25 * tall; // i et smalt vindu er det ikke plass til arket
    const whole = WIDE + (both ? BESIDE + SHEET : 0);
    const size = Math.min((0.94 * wide) / whole, (0.86 * tall) / HIGH);
    mesh.scale.setScalar(size);
    mesh.position.set(((WIDE - whole) / 2) * size, -(0.5 - this.end / 2 / TALL) * HIGH * size, -AWAY).applyMatrix4(camera.matrixWorld);
    mesh.quaternion.setFromRotationMatrix(camera.matrixWorld);
    sheet.mesh.visible = both;
    sheet.mesh.rotation.y = 0;
    sheet.mesh.scale.setScalar(SHEET / sheet.wide);
    sheet.mesh.position.set((WIDE + SHEET) / 2 + BESIDE, 0.5 * (HIGH - (SHEET * sheet.high) / sheet.wide), 0);
    mesh.updateMatrixWorld(true);
  }

  hover(e) { if (this.open) this.sees(this.under(e)); }

  // Esc går ett steg tilbake, og ut av pausen fra den første siden.
  key(code) {
    if (this.open && this.page === 'tale' && this.people.voicePage.key(code)) return true;
    if (code !== 'Escape' || !this.open) return super.key(code);
    if (performance.now() - this.game.shifted < 300) return true; // samme trykk som åpnet den
    const back = this.list.findIndex((l) => l.name === 'BACK');
    this.choose(back >= 0 ? back : 0);
    return true;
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
    if (this.page === 'tv' && !this.asks) this.turn('root'); // den som spurte, er borte
    this.people.update();
    if (!game.inVR) { this.flat(); return; }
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
    happened('fast');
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
    if (isMode(bane.key)) { this.forget(); game.startTrip('kart', { ...bane.start(), ...game.together.convoy.same(bane.key), to: bane.key, dark: true }); return; }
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
