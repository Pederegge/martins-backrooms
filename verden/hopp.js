// Teksten nederst om at du kan hoppe over introen: hold A inne, eller Enter på skjermen, til ringen er full.
// Man lærer å bruke hendene her, og da er det lett å komme borti A. Derfor holder det ikke med et trykk.
import { named } from './handkontroll.js';
import * as THREE from 'three';
import { padsDown } from './film.js';
import { canvasTexture } from './kosmos.js';

const HOLD = 1.1;               // sekunder knappen må holdes
const LOOKS = 2.5;              // så lenge står teksten tydelig etter at du slapp for tidlig
const [FAINT, CLEAR] = [0.65, 1];

export class SkipHint {
  // later er sekunder før teksten kommer, og shown så lenge den står. what er det du hopper over. Knappen virker hele tiden.
  constructor(game, { later = 4, shown = 40, what = ' intro' } = {}) {
    Object.assign(this, { game, later, shown, what, time: 0, held: 0, left: 0, down: true, drawn: -1 }); // down: knappen som startet spillet, kan være nede ennå
    const { pen, map } = canvasTexture(640, 64);
    Object.assign(this, { pen, map });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.072), new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0, depthTest: false, depthWrite: false }));
    this.mesh.position.set(0, -0.68, -1.5);
    this.mesh.rotation.x = -0.4;
    if (!game.inVR) { this.mesh.position.set(0, 0.96, -1.5); this.mesh.rotation.x = 0; } // på skjerm står snakkeboblene nederst
    if (game.inVR) this.mesh.scale.setScalar(1.35); // i brillene er synsfeltet større, og da blir den ellers for liten
    this.mesh.renderOrder = 979;
    this.mesh.frustumCulled = false;
    game.camera.add(this.mesh);
    this.write();
  }

  // full er hvor mye av ringen som er fylt, fra 0 til 1.
  write(full = 0) {
    const { pen, game } = this;
    const text = `Hold ${game.inVR ? 'A' : named('ENTER')} to skip${this.what}`;
    pen.clearRect(0, 0, 640, 64);
    pen.font = '600 36px ui-rounded, system-ui, sans-serif';
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.lineJoin = 'round';
    const at = 320 - pen.measureText(text).width / 2 - 12;
    const ring = (much, wide, colour) => { pen.beginPath(); pen.arc(at, 32, 18, -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI * much); pen.lineWidth = wide; pen.strokeStyle = colour; pen.stroke(); };
    ring(1, 12, 'rgba(8, 14, 10, 0.75)');
    ring(1, 5, 'rgba(255, 255, 255, 0.35)');
    if (full) ring(full, 7, '#ffd257');
    pen.lineWidth = 7;
    pen.strokeStyle = 'rgba(8, 14, 10, 0.75)';
    pen.fillStyle = '#ffffff';
    pen.strokeText(text, 345, 32);
    pen.fillText(text, 345, 32);
    this.drawn = full;
    this.map.needsUpdate = true;
  }

  // Svarer ja når du har holdt knappen inne lenge nok.
  update(delta) {
    if (!this.quiet) this.time += delta; // quiet: ikke vis teksten nå
    this.left -= delta;
    const down = padsDown(this.game);
    if (!down) this.down = false;
    this.held = down && !this.down ? this.held + delta : 0;
    if (this.held > 0) this.left = LOOKS;
    const full = Math.min(1, this.held / HOLD);
    if (full !== this.drawn) this.write(full);
    const want = this.left > 0 ? CLEAR : !this.quiet && this.time > this.later && this.time < this.later + this.shown ? FAINT : 0;
    const { material } = this.mesh;
    material.opacity += (want - material.opacity) * Math.min(1, delta * (this.left > 0 ? 12 : 3));
    this.mesh.visible = material.opacity > 0.02;
    return this.held >= HOLD;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.map.dispose();
  }
}
