// Datamaskinen i rommet bak speilet. Den har to knapper: navneskiltet over den som eier spillet, og å fly.
import * as THREE from 'three';
import { HELPER, MAKER } from './kallenavn.js';
import { Buttons } from './knapper.js';
import { DIM, LAMP, ON, blank, piece, write } from './teknikk.js';

const LIGHT = [0.38, 0.44, 0.52];
const TAG = 'chimps.owner';
const WHO = [MAKER, HELPER]; // hvem skiltet kan vise. Lagret som 1 og 2, og 0 er av
const ABOVE = 0.54;   // så høyt over øynene henger skiltet, over hårtusten

// Skiltet «OWNER» over hodet. Det synes i speilet. Vennene ser OWNER under navnet ditt, se gjest.js.
export class NameTag {
  constructor(scene) {
    const canvas = Object.assign(document.createElement('canvas'), { width: 512, height: 224 });
    const pen = canvas.getContext('2d');
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.lineJoin = 'round';
    this.line = (text, y, size, colour) => {
      pen.font = `900 ${size}px system-ui, sans-serif`;
      pen.lineWidth = size * 0.2;
      pen.strokeStyle = 'rgba(8, 5, 2, .9)';
      pen.strokeText(text, 256, y);
      pen.fillStyle = colour;
      pen.fillText(text, 256, y);
    };
    this.pen = pen;
    this.map = new THREE.CanvasTexture(canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.27), new THREE.MeshBasicMaterial({ map: this.map, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
    this.mesh.visible = false;
    scene.add(this.mesh);
    this.set(Number(localStorage.getItem(TAG)) || 0, false);
  }

  // which er 0 for av, 1 eller true for den første i WHO, og 2 for den andre.
  set(which, keep = true) {
    this.which = Number(which) <= WHO.length ? Number(which) : 0;
    if (keep) localStorage.setItem(TAG, String(this.which));
    if (!this.on) return;
    this.pen.clearRect(0, 0, 512, 224);
    this.line('OWNER', 70, 104, '#ffbe3c');
    this.line(this.name, 172, 68, '#f3eee2');
    this.map.needsUpdate = true;
  }

  get on() { return this.which > 0; }

  get name() { return WHO[this.which - 1] ?? ''; }

  // Fra av, gjennom navnene og tilbake til av.
  next() { this.set((this.which + 1) % (WHO.length + 1)); }

  // Viser skiltet over hodet for ett bilde. I et speil snus det, så det går an å lese. top er hvor høyt over øynene hatten eller monsteret går.
  show(head, camera, mirrored, top = 0) {
    this.mesh.position.set(head.x, head.y + Math.max(ABOVE, top + 0.17), head.z);
    this.mesh.quaternion.copy(camera.quaternion);
    this.mesh.scale.x = mirrored ? -1 : 1;
    this.mesh.visible = true;
  }

  hide() { this.mesh.visible = false; }
}

export class OwnerComputer {
  // g er stedet ved veggen: x bortover veggen, y opp og z ut i rommet.
  constructor(game, g) {
    this.game = game;
    g.add(piece('kontroll', 'datamaskin', { light: LIGHT }));
    const canvas = Object.assign(document.createElement('canvas'), { width: 640, height: 448 });
    this.pen = canvas.getContext('2d');
    this.map = new THREE.CanvasTexture(canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.434), new THREE.MeshBasicMaterial({ map: this.map }));
    screen.position.set(0, 0.98, 0.367);
    g.add(screen);
    this.buttons = new Buttons(game, [0, 1].map((i) => {
      const mesh = piece('kontroll', 'knapp', { colour: LAMP, glow: 0.4, lit: 0, light: LIGHT });
      const { material } = mesh;
      const place = new THREE.Vector3(0.18 + i * 0.24, 0.67, 0.51);
      mesh.position.copy(place);
      g.add(mesh);
      return { mesh, material, place, down: 0 };
    }));
    this.draw();
  }

  get state() { return [this.game.tag.on, this.game.flying]; }

  draw() {
    const { pen } = this;
    blank(pen, 640, 448);
    write(pen, 'STAFF ONLY', 34, 48, 36, ON, { weight: 700 });
    write(pen, 'T-04', 606, 48, 26, DIM, { align: 'right' });
    pen.fillStyle = DIM;
    pen.fillRect(34, 80, 572, 2);
    ['NAME TAG', 'FLY'].forEach((name, i) => {
      const y = 158 + i * 112;
      const on = this.state[i];
      pen.strokeStyle = on ? ON : DIM;
      pen.lineWidth = 2;
      pen.strokeRect(34, y - 44, 572, 88);
      write(pen, `${i + 1}`, 60, y + 2, 30, DIM);
      write(pen, i === 0 && on ? this.game.tag.name.toUpperCase() : name, 104, y + 2, 46, ON, { weight: 700, room: 360 });
      pen.fillStyle = on ? ON : '#0d1a14';
      pen.fillRect(478, y - 28, 108, 56);
      write(pen, on ? 'ON' : 'OFF', 532, y + 2, 36, on ? '#030605' : '#6b7d72', { align: 'center', weight: 700 });
    });
    write(pen, 'USER: MARTIN', 34, 392, 28);
    write(pen, 'ACCESS: OWNER', 606, 392, 28, DIM, { align: 'right' });
    this.map.needsUpdate = true;
  }

  press(i) {
    const { game } = this;
    this.buttons.list[i].down = 1;
    game.sound.once('knapp');
    if (i === 0) {
      game.tag.next();
      game.say(game.tag.on ? `You are the OWNER.\nYour name is ${game.tag.name}.` : 'Name tag off.', 4);
    } else {
      game.flying = !game.flying;
      game.say(!game.flying ? '' : game.inVR ? 'Look up and push the stick.' : 'SPACE up, C down.', 5);
    }
    this.draw();
  }

  update(delta, near) {
    const i = near ? this.buttons.read() : -1;
    if (!near) this.buttons.clicked = false;
    if (i >= 0) this.press(i);
    this.buttons.spring(delta);
    this.buttons.list.forEach((b, k) => { b.material.uniforms.uGlow.value = (this.state[k] ? 0.9 : 0.35) + b.down; });
  }

  dispose() {
    this.buttons.dispose();
    this.map.dispose();
  }
}
