// Tavla med valg, som både startmenyen (startmeny.js) og pausemenyen (pausemeny.js) er laget av. Den tegner knappene, finner ut hva du peker på, og har sidene begge deler:
// vanskelighetsgraden og innstillingene.
// Du peker på en knapp og trykker av, eller velger med stikka og A. På skjerm: mus, eller W og S og Enter.
import * as THREE from 'three';
import { SETTINGS, settingName, stepSetting } from './innstillinger.js';
import { canvasTexture } from './kosmos.js';
import { LEVELS, level, rules, setLevel } from './nivaa.js';
import { EFFORT } from './satser.js';

const MOST = 7;                            // så mange knapper er det plass til
export const [TOP, ROW, GAP] = [140, 100, 10]; // punkter
const DOTS = 768;
export const TALL = TOP + MOST * ROW + 30;
export const WIDE = 1.05;                  // meter
export const HIGH = (WIDE * TALL) / DOTS;
const DOWN = 0.6;                          // så mye må stikka bikkes
const FONT = 'ui-rounded, system-ui, sans-serif';

const [spot, side, point, away] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3()];
const FORWARD = new THREE.Vector3(0, 0, -1);

export class MenuBoard {
  constructor(game) {
    Object.assign(this, { game, at: 0, list: [], page: 'root', open: false, held: {} });
    const { pen, map } = canvasTexture(DOTS, TALL);
    Object.assign(this, { pen, map });
    const paint = (geometry, more, order) => {
      const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false, ...more }));
      mesh.renderOrder = order;
      mesh.frustumCulled = false;
      mesh.visible = false;
      return mesh;
    };
    this.mesh = paint(new THREE.PlaneGeometry(WIDE, HIGH), { map }, 991);
    this.dot = paint(new THREE.CircleGeometry(0.012, 16), { color: 0xffd257 }, 993);
    this.dot.position.z = 0.004;
    this.mesh.add(this.dot);
    // En tynn stråle fra hver hånd i brillene, så du ser hva du peker på.
    const ray = new THREE.CylinderGeometry(0.0015, 0.004, 1, 6).rotateX(-Math.PI / 2).translate(0, 0, -0.5);
    this.rays = { L: paint(ray, { color: 0xffd257, opacity: 0.55 }, 992), R: paint(ray, { color: 0xffd257, opacity: 0.55 }, 992) };
  }

  // Sidene. En knapp har name, about og run. page er siden den åpner, og stay er at menyen blir stående. mark er den som gjelder nå, og note står til høyre.
  root() { return []; }

  titles() { return { levels: 'DIFFICULTY', settings: 'SETTINGS' }; }

  levels() {
    return [
      ...LEVELS.map(({ id, name, about }) => ({ id, name, about, note: `points x${EFFORT[id]}`, mark: id === level(), stay: true, run: () => { setLevel(id); this.turn('root', 'levels'); } })),
      { name: 'BACK', about: '', stay: true, run: () => this.turn('root', 'levels') },
    ];
  }

  settings() {
    const list = SETTINGS.filter((s) => (this.game.inVR ? !s.screen : !s.vr)).map(({ id, name }) => ({ name, about: settingName(id), stay: true, run: () => { stepSetting(id); this.tried(id); } }));
    return [...list, { name: 'BACK', about: '', stay: true, run: () => this.turn('root', 'settings') }];
  }

  // De to knappene som er like i begge menyene.
  extras() { return [{ name: 'DIFFICULTY', about: rules().name, page: 'levels' }, { name: 'SETTINGS', about: 'Music, sounds and more', page: 'settings' }]; }

  // Kalles når du har stilt på noe.
  tried() {}

  // Bytter side. from er siden du kom fra, og da er det knappen til den som lyser.
  turn(page, from = null) {
    this.page = page;
    this.list = this[page]();
    const pointed = !this.held.pointing && this.seen >= 0 && this.seen < this.list.length;
    this.at = pointed ? this.seen : Math.max(0, this.list.findIndex((l) => (from ? l.page === from : l.mark)));
    this.draw();
  }

  // Viser tavla. mesh skal alt stå der den hører hjemme.
  raise() {
    this.open = this.mesh.visible = true;
    Object.assign(this.held, { fire: true, stick: true, pointing: false }); // det som er nede fra før, teller ikke
    this.seen = -1;
    this.game.scene.add(...Object.values(this.rays));
    this.turn('root');
  }

  lower() {
    this.open = this.mesh.visible = false;
    this.mesh.removeFromParent();
    for (const ray of Object.values(this.rays)) { ray.visible = false; ray.removeFromParent(); }
  }

  // Knappen en stråle treffer, eller -1. from er stedet og way er retningen.
  hit(from, way) {
    const { mesh, dot } = this;
    mesh.getWorldQuaternion(side).invert();
    const p = mesh.worldToLocal(point.copy(from));
    const d = away.copy(way).applyQuaternion(side);
    dot.visible = false;
    if (d.z > -0.05 || p.z < 0) return -1;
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

  move(by) {
    this.held.pointing = true; // tastene og stikka gjelder til du peker på noe annet
    this.look((this.at + by + this.list.length) % this.list.length);
  }

  // Det du peker på, i, når det ikke er hendene som peker.
  sees(i) {
    if (i === this.seen) return;
    this.seen = i;
    this.held.pointing = false;
    this.look(i);
  }

  // Menyen går bort før valget gjøres.
  leave() { this.lower(); }

  choose(i = this.at) {
    const row = this.open && this.list[i];
    if (!row) return;
    this.game.sound?.once('knapp');
    if (row.page) { this.turn(row.page); return; }
    if (!row.stay) { this.leave(); row.run(); return; }
    const { page } = this;
    row.run();
    if (this.open && this.page === page) { this.list = this[page](); this.draw(); }
  }

  // Hendene i brillene, hvert bilde.
  point() {
    const { game } = this;
    let [fire, stick, seen, shown] = [false, 0, -1, null];
    const hands = game.hands();
    for (const ray of Object.values(this.rays)) ray.visible = false;
    for (const s of game.renderer.xr.getSession?.()?.inputSources ?? []) {
      const pad = s.gamepad;
      if (!pad) continue;
      const which = s.handedness === 'left' ? 'L' : 'R';
      const hand = hands[which];
      const i = hand ? this.hit(hand.position, hand.direction) : -1;
      const ray = this.rays[which];
      if (hand) {
        ray.visible = true;
        ray.position.copy(hand.position);
        ray.quaternion.setFromUnitVectors(FORWARD, spot.copy(hand.direction).normalize());
        ray.scale.z = this.dot.visible ? this.mesh.localToWorld(spot.copy(this.dot.position)).distanceTo(hand.position) : 0.6;
      }
      const down = Boolean(pad.buttons[0]?.pressed || pad.buttons[4]?.pressed);
      if (i >= 0 && (seen < 0 || down)) { seen = i; shown = this.dot.position.clone(); }
      fire ||= down;
      if (Math.abs(pad.axes[3] ?? 0) > DOWN) stick = Math.sign(pad.axes[3]);
    }
    this.dot.visible = Boolean(shown);
    if (shown) this.dot.position.copy(shown);
    if (stick && !this.held.stick) this.move(stick);
    else if (!stick && !this.held.pointing) this.look(seen);
    this.held.pointing = stick ? true : seen !== this.seen ? false : this.held.pointing; // stikka bestemmer til du peker på noe annet
    this.seen = seen;
    this.held.stick = Boolean(stick);
    const pressed = fire && !this.held.fire;
    this.held.fire = fire;
    if (pressed) this.choose();
  }

  // Knappen under musa. e er et klikk eller en bevegelse.
  under(e) {
    const { game } = this;
    const { left, top, width, height } = game.renderer.domElement.getBoundingClientRect();
    const way = new THREE.Vector3(((e.clientX - left) / width) * 2 - 1, 1 - ((e.clientY - top) / height) * 2, 0.5).unproject(game.camera).sub(game.head).normalize();
    return this.hit(game.head, way);
  }

  // Et klikk på skjerm. Er musa fri, gjelder stedet du klikket, ellers det du ser på.
  click(e) {
    if (!e) { this.choose(); return; } // den som lyser. Når menyen åpner, er det den første, selv om du ser litt lavere
    const i = this.under(e);
    this.sees(i);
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

  // Så langt ned på tavla knappene går, i punkter.
  get end() { return TOP + this.list.length * ROW + 22; }

  draw() {
    const { pen, map, list, at } = this;
    pen.clearRect(0, 0, DOTS, TALL);
    pen.fillStyle = 'rgba(18, 26, 20, 0.92)';
    pen.strokeStyle = '#ffd257';
    pen.lineWidth = 8;
    pen.beginPath();
    pen.roundRect(8, 8, DOTS - 16, this.end - 8, 44);
    pen.fill();
    pen.stroke();
    pen.textBaseline = 'middle';
    pen.textAlign = 'center';
    pen.fillStyle = '#ffd257';
    pen.font = `800 68px ${FONT}`;
    pen.fillText(this.titles()[this.page], DOTS / 2, 80);
    list.forEach(({ name, about, note, mark }, i) => {
      const y = TOP + i * ROW;
      const on = i === at;
      pen.fillStyle = on ? '#ffd257' : 'rgba(255, 255, 255, 0.1)';
      pen.beginPath();
      pen.roundRect(40, y, DOTS - 80, ROW - GAP, 24);
      pen.fill();
      if (mark && !on) { pen.lineWidth = 5; pen.stroke(); }
      pen.textAlign = 'left';
      pen.fillStyle = on ? '#1a2016' : '#ffffff';
      pen.font = `800 42px ${FONT}`;
      pen.fillText(name, 72, y + (about ? 33 : (ROW - GAP) / 2 + 2));
      pen.fillStyle = on ? '#4a4220' : '#b9c4b6';
      pen.font = `600 28px ${FONT}`;
      if (about) pen.fillText(about, 72, y + 69);
      pen.textAlign = 'right';
      if (note) pen.fillText(note, DOTS - 72, y + 33);
    });
    map.needsUpdate = true;
  }

  dispose() {
    this.lower();
    for (const o of [this.mesh, this.dot, this.rays.L, this.rays.R]) { o.geometry.dispose(); o.material.dispose(); }
    this.map.dispose();
  }
}
