// Pausemenyen. Den kommer når lyset skrus på, for da står alt stille: Y i brillene, L, P eller Esc på skjerm. Ved siden av står arket med knappene.
// Du peker på en knapp og trykker av, eller velger med stikka og A. På skjerm: mus, eller W og S og Enter.
import * as THREE from 'three';
import { CELL } from './bane.js';
import { KeySheet } from './kontrollbilde.js';
import { canvasTexture } from './kosmos.js';
import { PLACES } from './lagret.js';
import { isMode } from './moduser.js';

const [WIDE, HIGH] = [1.05, 0.98];  // meter
const [DOTS, TALL] = [768, 717];
const [TOP, ROW, GAP] = [150, 110, 12]; // punkter
const AWAY = 1.35;                  // så langt foran deg, i meter
const LEAN = 0.5;                   // så skrått opp eller ned kan den stå på skjerm
const APART = 1.2;                  // så langt går du mellom hvert trygge sted som huskes
const BACK = 3.5;                   // så langt unna må det trygge stedet være
const KEPT = 24;
const TRIED = 5;                    // sekunder du går mot noe før du får vite om menyen
const DOWN = 0.6;                   // så mye må stikka bikkes

const [aim, side] = [new THREE.Vector3(), new THREE.Quaternion()];

export class PauseMenu {
  constructor(game) {
    Object.assign(this, { game, at: 0, list: [], crumbs: [], open: false, held: {} });
    const { pen, map } = canvasTexture(DOTS, TALL);
    Object.assign(this, { pen, map });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(WIDE, HIGH), new THREE.MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
    this.mesh.renderOrder = 990;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.dot = new THREE.Mesh(new THREE.CircleGeometry(0.012, 16), new THREE.MeshBasicMaterial({ color: 0xffd257, depthTest: false, depthWrite: false, toneMapped: false }));
    this.dot.renderOrder = 991;
    this.dot.position.z = 0.004;
    this.sheet = new KeySheet();
    this.sheet.mesh.position.set(1.14, 0.02, 0.5); // på skrå mot deg, til høyre for menyen
    this.sheet.mesh.rotation.y = -0.8;
    this.mesh.add(this.dot, this.sheet.mesh);
  }

  // Midt i en film, et fall eller en skremsel er det bare å vente som går an.
  get busy() {
    const { game } = this;
    return Boolean(game.trip || game.scare || game.stuck || game.travelling || game.quest?.finale || game.quest?.dead);
  }

  choices() {
    const { game } = this;
    const { bane, quest } = game;
    const list = [{ name: 'CONTINUE', about: 'Keep playing', run: () => {} }];
    if (this.busy) return list;
    const { key } = bane;
    // Midt i en øvelse er det den du vil ut av først.
    const task = quest.chapter?.running;
    if (task) list.push({ name: `STOP ${task.name}`, about: 'Go and play', run: () => task.stop() });
    list.push({ name: "I'M STUCK", about: 'Back to a safe spot', run: () => this.free() });
    if (key !== 'duell') list.push({ name: 'RESTART', about: isMode(key) || !key ? 'Start again from the beginning' : 'Back to the start, keep your things', run: () => this.again() });
    if (key === 'martins-kart' && quest.parked) list.push({ name: 'GO BACK', about: PLACES[quest.parked.map], run: () => game.startTrip('kart', { to: quest.parked.map, dark: true }) });
    else if (key && key !== 'martins-kart') list.push({ name: 'LOBBY', about: PLACES[key] ? 'You can come back here' : 'Hats, games and friends', run: () => this.lobby() });
    return list;
  }

  // Kalles når lyset skrus på og av.
  show(on) {
    const { game, mesh } = this;
    this.open = on;
    mesh.visible = on;
    if (!on) { mesh.removeFromParent(); return; }
    this.list = this.choices();
    this.at = 0;
    Object.assign(this.held, { fire: true, stick: true, pointing: false }); // det som er nede fra før, teller ikke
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
    this.seen = game.inVR ? -1 : this.hit(game.head, game.forward);
    this.draw();
  }

  // Knappen en stråle treffer, eller -1. from er stedet og way er retningen.
  hit(from, way) {
    const { mesh, dot } = this;
    side.copy(mesh.quaternion).invert();
    const p = aim.copy(from).sub(mesh.position).applyQuaternion(side);
    const d = way.clone().applyQuaternion(side);
    dot.visible = false;
    if (d.z > -0.05) return -1;
    p.addScaledVector(d, -p.z / d.z);
    if (Math.abs(p.x) > WIDE / 2 || Math.abs(p.y) > HIGH / 2) return -1;
    dot.visible = true;
    dot.position.x = p.x;
    dot.position.y = p.y;
    const y = (0.5 - p.y / HIGH) * TALL - TOP;
    const i = Math.floor(y / ROW);
    return y >= 0 && i < this.list.length ? i : -1;
  }

  look(i) {
    if (i < 0 || i === this.at) return;
    this.at = i;
    this.draw();
  }

  move(by) { this.look((this.at + by + this.list.length) % this.list.length); }

  choose(i = this.at) {
    if (!this.open || i < 0) return;
    const { run } = this.list[i];
    this.game.sound?.once('knapp');
    this.game.setLight(false);
    run();
  }

  // Hvert bilde mens menyen er oppe.
  update() {
    const { game } = this;
    if (!this.open) return;
    if (!game.inVR) {
      const i = this.hit(game.head, game.forward);
      if (i !== this.seen) this.look(i); // tastene gjelder til du ser på noe annet
      this.seen = i;
      return;
    }
    let [fire, stick, seen] = [false, 0, -1];
    const hands = game.hands();
    for (const s of game.renderer.xr.getSession?.()?.inputSources ?? []) {
      const pad = s.gamepad;
      if (!pad) continue;
      const hand = hands[s.handedness === 'left' ? 'L' : 'R'];
      const i = hand ? this.hit(hand.position, hand.direction) : -1;
      const down = Boolean(pad.buttons[0]?.pressed || pad.buttons[4]?.pressed);
      if (i >= 0 && (seen < 0 || down)) seen = i;
      fire ||= down;
      if (Math.abs(pad.axes[3] ?? 0) > DOWN) stick = Math.sign(pad.axes[3]);
    }
    if (stick && !this.held.stick) this.move(stick);
    else if (!stick && !this.held.pointing) this.look(seen);
    this.held.pointing = stick ? true : seen !== this.seen ? false : this.held.pointing; // stikka bestemmer til du peker på noe annet
    this.seen = seen;
    this.held.stick = Boolean(stick);
    if (fire && !this.held.fire) { this.choose(); return; }
    this.held.fire = fire;
  }

  // Et klikk på skjerm. Er musa fri, gjelder stedet du klikket, ellers det du ser på.
  click(e) {
    const { game } = this;
    if (!e) { this.choose(); return; } // den som lyser. Når menyen åpner, er det CONTINUE, selv om du ser litt lavere
    const { left, top, width, height } = game.renderer.domElement.getBoundingClientRect();
    const way = new THREE.Vector3(((e.clientX - left) / width) * 2 - 1, 1 - ((e.clientY - top) / height) * 2, 0.5).unproject(game.camera).sub(game.head).normalize();
    const i = this.hit(game.head, way);
    this.look(i);
    this.choose(i);
  }

  // Tastene på skjerm. Svarer ja når menyen tok den.
  key(code) {
    if (!this.open) return false;
    if (code === 'KeyW' || code === 'ArrowUp') this.move(-1);
    else if (code === 'KeyS' || code === 'ArrowDown') this.move(1);
    else if (code === 'Enter' || code === 'Space') this.choose();
    else if (/^Digit[1-9]$/.test(code) && +code.at(-1) <= this.list.length) this.choose(+code.at(-1) - 1);
    else return !['KeyL', 'KeyP'].includes(code);
    return true;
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

  draw() {
    const { pen, map, list, at } = this;
    pen.clearRect(0, 0, DOTS, TALL);
    pen.fillStyle = 'rgba(18, 26, 20, 0.92)';
    pen.strokeStyle = '#ffd257';
    pen.lineWidth = 8;
    pen.beginPath();
    const end = TOP + list.length * ROW + 22;
    pen.roundRect(8, 8, DOTS - 16, end, 44);
    pen.fill();
    pen.stroke();
    pen.textBaseline = 'middle';
    pen.textAlign = 'center';
    pen.fillStyle = '#ffd257';
    pen.font = '800 72px ui-rounded, system-ui, sans-serif';
    pen.fillText('PAUSE', DOTS / 2, 84);
    list.forEach(({ name, about }, i) => {
      const y = TOP + i * ROW;
      const on = i === at;
      pen.fillStyle = on ? '#ffd257' : 'rgba(255, 255, 255, 0.1)';
      pen.beginPath();
      pen.roundRect(40, y, DOTS - 80, ROW - GAP, 26);
      pen.fill();
      pen.textAlign = 'left';
      pen.fillStyle = on ? '#1a2016' : '#ffffff';
      pen.font = '800 44px ui-rounded, system-ui, sans-serif';
      pen.fillText(name, 74, y + 40);
      pen.fillStyle = on ? '#4a4220' : '#b9c4b6';
      pen.font = '600 28px ui-rounded, system-ui, sans-serif';
      pen.fillText(about, 74, y + 79);
    });
    map.needsUpdate = true;
  }
}
