// Teksten nederst for den som er helt ny: du kan hoppe over introen med A, eller Enter på skjermen.
// Man lærer å bruke hendene her, og da er det lett å komme borti A. Derfor må den trykkes to ganger.
import * as THREE from 'three';
import { padsDown } from './film.js';
import { canvasTexture } from './kosmos.js';

const [LATER, SHOWN] = [4, 40]; // sekunder før teksten kommer, og så lenge den står. Knappen virker etterpå også
const SURE = 3;                 // så lenge har du på deg til å trykke igjen
const [FAINT, CLEAR] = [0.65, 1];

export class SkipHint {
  constructor(game) {
    Object.assign(this, { game, time: 0, left: 0, down: true, asked: false }); // down: knappen som startet spillet, kan være nede ennå
    const { pen, map } = canvasTexture(640, 64);
    Object.assign(this, { pen, map });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.072), new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0, depthTest: false, depthWrite: false }));
    this.mesh.position.set(0, -0.68, -1.5);
    this.mesh.rotation.x = -0.4;
    if (game.inVR) this.mesh.scale.setScalar(1.35); // i brillene er synsfeltet større, og da blir den ellers for liten
    this.mesh.renderOrder = 979;
    this.mesh.frustumCulled = false;
    game.camera.add(this.mesh);
    this.write();
  }

  write() {
    const { pen, game, asked } = this;
    const button = game.inVR ? 'A' : 'Enter';
    pen.clearRect(0, 0, 640, 64);
    pen.font = '600 36px ui-rounded, system-ui, sans-serif';
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.lineWidth = 7;
    pen.lineJoin = 'round';
    pen.strokeStyle = 'rgba(8, 14, 10, 0.75)';
    pen.fillStyle = '#ffffff';
    const text = asked ? `Press ${button} again to skip` : `Press ${button} to skip intro`;
    pen.strokeText(text, 320, 32);
    pen.fillText(text, 320, 32);
    this.map.needsUpdate = true;
  }

  // Svarer ja når du har trykket to ganger.
  update(delta) {
    this.time += delta;
    this.left -= delta;
    const down = padsDown(this.game);
    const pressed = down && !this.down;
    this.down = down;
    if (pressed && this.asked) return true;
    if (pressed) this.left = SURE;
    const asked = this.left > 0;
    if (asked !== this.asked) { this.asked = asked; this.write(); }
    const want = asked ? CLEAR : this.time > LATER && this.time < LATER + SHOWN ? FAINT : 0;
    const { material } = this.mesh;
    material.opacity += (want - material.opacity) * Math.min(1, delta * (asked ? 12 : 3));
    this.mesh.visible = material.opacity > 0.02;
    return false;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.map.dispose();
  }
}
