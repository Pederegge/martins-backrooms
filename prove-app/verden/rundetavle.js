// Poengene for runden du nettopp spilte: hva den ga, summen din, og hvor langt det er til det neste nivået.
// Kortet kommer når runden er slutt, og stopper ingenting. Går du ut av modusen, kommer det store regnskapet i mørket i stedet, se regnskap.js.
// I brillene henger det litt under blikket og følger rolig etter når du snur deg. På skjerm står det nederst i bildet.
import * as THREE from 'three';
import { canvasTexture } from './kosmos.js';
import { roundDue, roundSeen } from './oppgaver.js';
import { ICE, pane, slot } from './lysramme.js';
import { GOLD, LEAF, CREAM, climb, climbs, count, knock, ladder, titleOf, words } from './regnskap.js';
import { basket } from './felleskurv.js';
import { newPlace } from './navn.js';
import { METALS, nextCup } from './pokaler.js';

const [W, H] = [1024, 560];
const WIDE = 1.08;                       // meter
const [AWAY, LOW] = [1.35, 0.6];        // så langt foran deg og under øynene det henger i brillene
const FLAT = [0.5, 0.36];                // på skjerm: meter foran kameraet, og hvor stor del av høyden kortet får
const [LOOSE, SWING] = [0.35, 4];        // så mye kan du snu deg før det kommer etter, i radianer, og hvor fort
const [IN, OUT] = [0.25, 0.35];
const [FIRST, COUNTS, POUR, LONG] = [0.35, 0.7, 1.1, 8]; // sekunder: når tellingen begynner, hvor lenge den varer, hvor lenge poengene renner over, og alt sammen
const ENOUGH = 3;                        // har det vært framme så lenge, er det sett
const TICK = 0.07;
const { clamp } = THREE.MathUtils;

export class RoundCard {
  constructor(game) { this.game = game; }

  // Ikke i mørket, i filmer, i pausen eller mens du sitter foran TV-en.
  get free() {
    const { game } = this;
    return game.running && !game.trip && !game.travelling && !game.quest?.finale && !game.scare && !game.light && !game.seated && !game.starts?.open;
  }

  update(delta) {
    const due = roundDue();
    if (!this.sum && (!due || !this.free)) return;
    if (due && due !== this.sum) this.show(due);
    if (!due && this.time < ENOUGH) { this.hide(); return; } // det store regnskapet tok over
    if (!this.free) { this.mesh.visible = false; if (this.game.trip) this.hide(); return; }
    this.time += delta;
    if (this.time > ENOUGH) roundSeen(this.sum);
    if (this.time > LONG) { this.hide(); return; }
    this.mesh.visible = true;
    this.mesh.material.opacity = Math.min(1, this.time / IN, (LONG - this.time) / OUT);
    this.hang(delta);
    this.listen(delta);
    if (this.time < FIRST + COUNTS + POUR + 0.6 || !this.done) this.draw();
  }

  show(sum) {
    if (!this.mesh) {
      Object.assign(this, canvasTexture(W, H));
      this.map.anisotropy = 4;
      this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, H / W), new THREE.MeshBasicMaterial({ map: this.map, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false }));
      Object.assign(this.mesh, { renderOrder: 899, frustumCulled: false });
    }
    this.game.scene.add(this.mesh);
    Object.assign(this, { sum, time: 0, ticked: 0, rung: false, turn: null, done: false, place: newPlace() });
  }

  hide() {
    this.sum = null;
    if (this.mesh) { this.mesh.visible = false; this.mesh.removeFromParent(); }
  }

  // Der kortet er, så teksten og Mango kan holde seg unna, se plass.js.
  get sight() { return this.sum && this.mesh.visible ? [this.mesh.position, this.mesh.scale.x / 2, (this.mesh.scale.x * H) / W / 2] : null; }

  hang(delta) {
    const { mesh, game: { head, forward, camera, inVR } } = this;
    if (!inVR) {
      const high = 2 * FLAT[0] * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const wide = Math.min((high * FLAT[1] * W) / H, 0.9 * high * camera.aspect);
      mesh.scale.setScalar(wide);
      camera.updateMatrixWorld();
      mesh.position.set(0, -high * 0.48 + (wide * H) / W / 2, -FLAT[0]).applyMatrix4(camera.matrixWorld);
      camera.getWorldQuaternion(mesh.quaternion);
      return;
    }
    const now = Math.atan2(forward.x, forward.z);
    this.turn ??= now;
    const off = Math.atan2(Math.sin(now - this.turn), Math.cos(now - this.turn));
    const past = Math.abs(off) - LOOSE;
    if (past > 0) this.turn += Math.sign(off) * past * (1 - Math.exp(-delta * SWING));
    mesh.scale.setScalar(WIDE);
    mesh.position.set(head.x + Math.sin(this.turn) * AWAY, head.y - LOW, head.z + Math.cos(this.turn) * AWAY);
    mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(head, mesh.position, THREE.Object3D.DEFAULT_UP));
  }

  listen(delta) {
    const { time, sum, game: { sound } } = this;
    this.ticked -= delta;
    const pour = (time - FIRST - COUNTS) / POUR;
    if (this.ticked <= 0 && time > FIRST && pour < 1) { this.ticked = TICK; knock(sound, pour < 0 ? 12 : ladder(pour) + 5, pour < 0 ? 0.07 : 0.1, 0.06); }
    if (pour < 1 || this.rung) return;
    this.rung = true;
    [0, 4, 7, ...(climbs(sum) ? [12, 16] : [])].forEach((step, i) => knock(sound, step + 5, 0.16, 0.4 + 0.1 * i, i * 0.1));
    this.game.shudder?.(0.4, 120);
  }

  draw() {
    const { pen, sum, time } = this;
    const pour = clamp((time - FIRST - COUNTS) / POUR, 0, 1);
    const swell = 1 + 0.2 * Math.max(0, 1 - Math.abs(time - FIRST - COUNTS) * 5);
    pane(pen, W, H);
    const { name, text } = titleOf(sum);
    words(pen, name, 60, 82, 50, CREAM, 'left', 900);
    const small = [text, this.place && `NUMBER ${this.place} ON THE LIST`].filter(Boolean).join('  \u00b7  ');
    if (small) words(pen, small, 60, 134, 32, LEAF, 'left', 900);
    slot(pen, 56, 172, 410, 176, ICE);
    slot(pen, 490, 172, 478, 176, GOLD, 0.2);
    words(pen, `+${count(sum.points, (time - FIRST) / COUNTS)}`, 86, 262, 116 * swell, CREAM, 'left', 360);
    words(pen, 'YOUR POINTS', 940, 206, 34, GOLD, 'right', 400);
    words(pen, (sum.total - sum.points + Math.round(sum.points * pour)).toLocaleString('en'), 940, 286, 92 * (1 + 0.15 * Math.max(0, 1 - Math.abs(pour - 1) * 6)), GOLD, 'right', 420);
    if (climb(pen, sum, pour, { x: 56, y: 426, wide: W - 112, size: 48 })) words(pen, 'NEW RANK!', W / 2, 500, 38, LEAF, 'center'); else this.foot(sum);
    this.map.needsUpdate = true;
    this.done = pour >= 1;
  }

  // Nederst: pokalen du nettopp tok, eller den neste du kan ta. Kurven du fyller sammen med vennene eller apene, står til høyre.
  foot(sum) {
    const { pen } = this;
    const [won, next, crew] = [METALS[(sum.cup ?? 0) - 1], nextCup(sum.key), basket()];
    const room = crew ? 560 : W - 120;
    if (won) words(pen, `${won.name.toUpperCase()} TROPHY!`, 60, 502, 38, won.tint, 'left', room);
    else if (next) words(pen, `${next.name.toUpperCase()}: ${next.hint.replace(/^[A-Z][\w ]+: ./, (s) => s.slice(-1).toUpperCase())}`, 60, 502, 30, next.tint, 'left', room);
    if (crew) words(pen, `BASKET ${crew.have}/${crew.full}`, W - 60, 502, 30, GOLD, 'right', 320);
  }
}
