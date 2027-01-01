// Evnene spilleren kan finne. Noen må slås på, andre virker av seg selv.
import { named } from '../verden/handkontroll.js';
import * as THREE from 'three';

// colour er fargen på minnekortet, time er hvor lenge evnen virker, og rest er hvor lenge den må hvile etterpå, i sekunder.
// Rekkefølgen er den du finner dem i. De to første må være noe du slår på selv, for med det andre kortet lærer du å bytte.
export const SKILLS = {
  fart: { colour: '#ffd23d', name: 'Super Speed', about: 'Run!', time: 15, rest: 40 },
  armer: { colour: '#ff6a3d', name: 'Giant Arms', about: 'Punch them!', time: 15, rest: 45 },
  sjokk: { colour: '#4db8ff', name: 'Shock Skin', about: 'Saves you from one bite.', passive: true, time: 0, rest: 75 },
  usynlig: { colour: '#d9e6ff', name: 'Invisible', about: 'They cannot see you.', time: 8, rest: 45 },
  brol: { colour: '#ff3d5a', name: 'Giant Roar', about: 'It scares them.', time: 1, rest: 50 },
  frys: { colour: '#5fffe6', name: 'Time Freeze', about: 'They freeze.', time: 6, rest: 60 },
  radar: { colour: '#b46bff', name: 'Alien Sight', about: 'See through walls.', time: 12, rest: 35 },
};

export class Skills {
  constructor() {
    this.owned = new Map(); // navnet på evnen, og hvor lenge den har igjen av virkning og hvile
    this.chosen = null;
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 192;
    this.pen = canvas.getContext('2d');
    this.map = new THREE.CanvasTexture(canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.panel = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.06), new THREE.MeshBasicMaterial({ map: this.map, transparent: true, depthTest: false, depthWrite: false }));
    this.panel.renderOrder = 900;
    this.panel.visible = false;
    this.shown = '';
    this.busy = false; // sant når knappen går til noe annet akkurat nå, som en stol på soldekket
  }

  // Hvilket kort du finner. Uten navn får du det neste du ikke har. waiting er kort du har funnet, men ikke satt inn.
  // Svarer med null når du har alle.
  pick(id, waiting = []) {
    const free = (k) => !this.owned.has(k) && !waiting.includes(k);
    return SKILLS[id] && free(id) ? id : Object.keys(SKILLS).find(free) ?? null;
  }

  // Har du alle, blir de klare med en gang.
  refresh() { for (const s of this.owned.values()) s.rest = 0; }

  // Kortet er satt inn. Nå kan evnen brukes.
  earn(id) {
    this.owned.set(id, { left: 0, rest: 0 });
    if (!SKILLS[id].passive) this.chosen = id;
  }

  // Bare disse er igjen, og de er klare.
  keep(ids) {
    for (const id of [...this.owned.keys()]) if (!ids.includes(id)) this.owned.delete(id);
    this.refresh();
    if (!this.owned.has(this.chosen)) { this.chosen = null; this.next(); }
  }

  clear() {
    this.owned.clear();
    this.chosen = null;
  }

  next() {
    const list = [...this.owned.keys()].filter((id) => !SKILLS[id].passive);
    if (list.length) this.chosen = list[(list.indexOf(this.chosen) + 1) % list.length];
  }

  ready(id) {
    const s = this.owned.get(id);
    return Boolean(s) && s.left <= 0 && s.rest <= 0;
  }

  active(id) { return (this.owned.get(id)?.left ?? 0) > 0; }

  // Svarer med navnet på evnen hvis den ble slått på.
  use(id = this.chosen) {
    if (!id || !this.ready(id)) return null;
    const s = this.owned.get(id);
    s.left = SKILLS[id].time;
    s.rest = SKILLS[id].rest;
    return id;
  }

  update(delta) {
    for (const s of this.owned.values()) {
      if (s.left > 0) s.left -= delta;
      else if (s.rest > 0) s.rest -= delta;
    }
    this.draw();
  }

  draw() {
    this.panel.visible = this.owned.size > 0;
    if (!this.panel.visible) return;
    const state = (id) => {
      const s = this.owned.get(id);
      if (s.left > 0) return `active, ${Math.ceil(s.left)} s`;
      return s.rest > 0 ? `resting, ${Math.ceil(s.rest)} s` : this.how && !this.busy && id !== 'sjokk' ? `press ${this.how === 'F' ? named('F') : this.how}` : 'ready';
    };
    const lines = [];
    const more = this.how === 'F' && [...this.owned.keys()].filter((id) => !SKILLS[id].passive).length > 1 ? `   ${named('G')}: next` : ''; // på skjerm. I brillene står det på armbåndet
    if (this.chosen) lines.push([SKILLS[this.chosen].name, state(this.chosen) + more, this.ready(this.chosen) || this.active(this.chosen)]);
    if (this.owned.has('sjokk')) lines.push([SKILLS.sjokk.name, state('sjokk'), this.ready('sjokk')]);
    const text = JSON.stringify(lines);
    if (text === this.shown) return;
    this.shown = text;
    const { pen } = this;
    pen.clearRect(0, 0, 512, 192);
    lines.forEach(([name, about, on], i) => {
      const y = i * 96;
      pen.fillStyle = 'rgba(3, 6, 5, 0.86)';
      pen.fillRect(0, y, 512, 90);
      pen.fillStyle = 'rgba(125, 255, 184, 0.04)';
      for (let k = 0; k < 90; k += 4) pen.fillRect(0, y + k, 512, 1);
      pen.fillStyle = on ? '#7dffb8' : '#ff7a5a';
      pen.fillRect(0, y, 6, 90);
      pen.font = '700 38px ui-monospace, "Roboto Mono", monospace';
      pen.fillText(name.toUpperCase(), 24, y + 42);
      pen.font = '500 26px ui-monospace, "Roboto Mono", monospace';
      pen.globalAlpha = 0.75;
      pen.fillText(about.toUpperCase(), 24, y + 76);
      pen.globalAlpha = 1;
    });
    this.map.needsUpdate = true;
  }

  dispose() {
    this.map.dispose();
    this.panel.geometry.dispose();
    this.panel.material.dispose();
  }
}
