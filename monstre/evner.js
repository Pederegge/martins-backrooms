// Evnene spilleren kan finne. Noen må slås på, andre virker av seg selv.
import * as THREE from 'three';

// time er hvor lenge evnen virker, og rest er hvor lenge den må hvile etterpå, i sekunder.
export const SKILLS = {
  fart: { name: 'Superfart', about: 'Du drar deg mye fortere fram i 15 sekunder.', time: 15, rest: 40 },
  sjokk: { name: 'Sjokkskinn', about: 'Biter et monster deg, får det støt, og du slipper unna.', passive: true, time: 0, rest: 75 },
  armer: { name: 'Kjempearmer', about: 'Armene blir store. Slå til et monster, så flyr det bakover.', time: 15, rest: 45 },
  usynlig: { name: 'Usynlig', about: 'Monstrene ser deg ikke i 8 sekunder.', time: 8, rest: 45 },
  brol: { name: 'Kjempebrøl', about: 'Alle monstre i nærheten blir redde og stikker.', time: 1, rest: 50 },
  frys: { name: 'Tidsfrys', about: 'Alle monstre står bom stille i 6 sekunder.', time: 6, rest: 60 },
  radar: { name: 'Romvesensyn', about: 'Du ser monstrene gjennom veggene i 12 sekunder.', time: 12, rest: 35 },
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
  }

  // Uten navn får du den neste du ikke har. Svarer med navnet på evnen, eller null når du har alle.
  earn(id) {
    const got = SKILLS[id] && !this.owned.has(id) ? id : Object.keys(SKILLS).find((k) => !this.owned.has(k));
    if (!got) {
      for (const s of this.owned.values()) s.rest = 0; // har du alle, blir de klare med en gang
      return null;
    }
    this.owned.set(got, { left: 0, rest: 0 });
    if (!SKILLS[got].passive) this.chosen = got;
    return got;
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
      if (s.left > 0) return `virker, ${Math.ceil(s.left)} s`;
      return s.rest > 0 ? `hviler, ${Math.ceil(s.rest)} s` : 'klar';
    };
    const lines = [];
    if (this.chosen) lines.push([SKILLS[this.chosen].name, state(this.chosen), this.ready(this.chosen) || this.active(this.chosen)]);
    if (this.owned.has('sjokk')) lines.push([SKILLS.sjokk.name, state('sjokk'), this.ready('sjokk')]);
    const text = JSON.stringify(lines);
    if (text === this.shown) return;
    this.shown = text;
    const { pen } = this;
    pen.clearRect(0, 0, 512, 192);
    pen.fillStyle = 'rgba(4, 16, 12, 0.78)';
    pen.fillRect(0, 0, 512, lines.length * 96);
    lines.forEach(([name, about, on], i) => {
      pen.fillStyle = on ? '#7dffb0' : '#6b8579';
      pen.font = '700 42px ui-rounded, system-ui, sans-serif';
      pen.fillText(name, 20, i * 96 + 44);
      pen.font = '400 32px ui-rounded, system-ui, sans-serif';
      pen.fillText(about, 20, i * 96 + 82);
    });
    this.map.needsUpdate = true;
  }

  dispose() {
    this.map.dispose();
    this.panel.geometry.dispose();
    this.panel.material.dispose();
  }
}
