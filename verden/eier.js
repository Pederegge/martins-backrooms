// Datamaskinen i rommet bak speilet. Den har to knapper: navneskiltet over Martin, og å fly.
import * as THREE from 'three';
import * as look from './flater.js';
import { Buttons } from './knapper.js';

const RED = [0.55, 0.2, 0.16];
const TAG = 'chimps.owner';
const ABOVE = 0.42;   // så høyt over øynene henger skiltet

// Skiltet «OWNER» over hodet. Det synes i speilet, og kan sees av andre når flere kan spille sammen.
export class NameTag {
  constructor(scene) {
    const canvas = Object.assign(document.createElement('canvas'), { width: 512, height: 224 });
    const pen = canvas.getContext('2d');
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.lineJoin = 'round';
    const line = (text, y, size, colour) => {
      pen.font = `900 ${size}px system-ui, sans-serif`;
      pen.lineWidth = size * 0.2;
      pen.strokeStyle = 'rgba(8, 5, 2, .9)';
      pen.strokeText(text, 256, y);
      pen.fillStyle = colour;
      pen.fillText(text, 256, y);
    };
    line('OWNER', 70, 104, '#ffbe3c');
    line('Martin', 172, 68, '#f3eee2');
    this.map = new THREE.CanvasTexture(canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.27), new THREE.MeshBasicMaterial({ map: this.map, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
    this.mesh.visible = false;
    scene.add(this.mesh);
    this.on = localStorage.getItem(TAG) === '1';
  }

  set(on) {
    this.on = on;
    localStorage.setItem(TAG, on ? '1' : '0');
  }

  // Viser skiltet over hodet for ett bilde. I et speil snus det, så det går an å lese.
  show(head, camera, mirrored) {
    this.mesh.position.set(head.x, head.y + ABOVE, head.z);
    this.mesh.quaternion.copy(camera.quaternion);
    this.mesh.scale.x = mirrored ? -1 : 1;
    this.mesh.visible = true;
  }

  hide() { this.mesh.visible = false; }
}

export class OwnerComputer {
  // g er stedet ved veggen: x bortover veggen, y opp og z ut i rommet.
  constructor(game, g, box) {
    this.game = game;
    const metal = look.prop('#5a5f62', { light: RED, shine: 0.7 });
    const dark = look.prop('#1c2023', { light: RED, shine: 0.6 });
    // Pulten, skapet under, den tykke skjermen og et tastatur med slitte taster.
    box(metal, [1.2, 0.05, 0.62], [0, 0.6, 0.34]);
    box(dark, [0.34, 0.57, 0.5], [-0.4, 0.29, 0.3]);
    for (const y of [0.16, 0.34, 0.5]) box(metal, [0.28, 0.13, 0.02], [-0.4, y, 0.56]);
    for (const x of [0.2, 0.55]) box(dark, [0.05, 0.57, 0.5], [x, 0.29, 0.3]);
    box(metal, [0.74, 0.56, 0.3], [0, 0.98, 0.19]);
    box(dark, [0.68, 0.5, 0.04], [0, 0.98, 0.345]);
    box(dark, [0.3, 0.08, 0.24], [0, 0.66, 0.2]);
    box(dark, [0.46, 0.025, 0.15], [-0.28, 0.638, 0.52]);
    for (let i = 0; i < 44; i++) box(metal, [0.03, 0.014, 0.024], [-0.478 + (i % 11) * 0.0395, 0.656, 0.467 + Math.floor(i / 11) * 0.034]);
    box(dark, [0.5, 0.03, 0.19], [0.3, 0.64, 0.51]);
    const canvas = Object.assign(document.createElement('canvas'), { width: 640, height: 448 });
    this.pen = canvas.getContext('2d');
    this.map = new THREE.CanvasTexture(canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.434), new THREE.MeshBasicMaterial({ map: this.map }));
    screen.position.set(0, 0.98, 0.367);
    g.add(screen);
    this.buttons = new Buttons(game, ['#ffb23a', '#3aa0ff'].map((colour, i) => {
      const material = look.prop(colour, { glow: 0.4, light: RED, shine: 1 });
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.054, 0.045, 22), material);
      const place = new THREE.Vector3(0.18 + i * 0.24, 0.672, 0.51);
      mesh.position.copy(place);
      g.add(mesh);
      return { mesh, material, place, down: 0 };
    }));
    this.draw();
  }

  get state() { return [this.game.tag.on, this.game.flying]; }

  draw() {
    const { pen } = this;
    pen.fillStyle = '#031008';
    pen.fillRect(0, 0, 640, 448);
    pen.textBaseline = 'middle';
    pen.fillStyle = '#5dff9c';
    pen.font = '700 40px ui-monospace, "Droid Sans Mono", monospace';
    pen.fillText('STAFF ONLY', 34, 48);
    pen.fillRect(30, 80, 580, 4);
    ['NAME TAG', 'FLY'].forEach((name, i) => {
      const y = 158 + i * 118;
      const on = this.state[i];
      pen.globalAlpha = 0.14;
      pen.fillStyle = ['#ffb23a', '#3aa0ff'][i];
      pen.fillRect(30, y - 48, 580, 96);
      pen.globalAlpha = 1;
      pen.beginPath();
      pen.arc(78, y, 24, 0, 7);
      pen.fill();
      pen.fillStyle = '#d9ffe8';
      pen.font = '700 50px ui-monospace, "Droid Sans Mono", monospace';
      pen.fillText(name, 126, y + 2);
      pen.fillStyle = on ? '#5dff9c' : '#6b7d72';
      pen.textAlign = 'right';
      pen.fillText(on ? 'ON' : 'OFF', 588, y + 2);
      pen.textAlign = 'left';
    });
    pen.fillStyle = '#5dff9c';
    pen.font = '600 30px ui-monospace, "Droid Sans Mono", monospace';
    pen.fillText('USER: MARTIN', 34, 404);
    this.map.needsUpdate = true;
  }

  press(i) {
    const { game } = this;
    this.buttons.list[i].down = 1;
    game.sound.once('knapp');
    if (i === 0) {
      game.tag.set(!game.tag.on);
      game.say(game.tag.on ? 'You are the OWNER.\nLook in the mirror!' : 'Name tag off.', 4);
    } else {
      game.flying = !game.flying;
      game.say(!game.flying ? 'Back on the ground.' : game.inVR ? 'You can fly!\nLook up and push the stick.' : 'You can fly!\nLook up and walk. V up, C down.', 5);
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
