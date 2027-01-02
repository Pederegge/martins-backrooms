// Tyngden i treffene med sverdet i The Colosseum. Et lett, et tungt og et perfekt slag kjennes ulikt, og stein, metall, pels, skall og hud svarer hver på sin måte.
// Monsteret fryser og rykker, aldri bildet i brillene. Hvert grep kan slås av for seg, så man kan se hva det gjør.
import * as THREE from 'three';
import { wayOf } from './treff.js';

// hold er hvor lenge monsteret står bom stille, much hvor langt kroppen kastes, og push hvor mange meter det skyves den veien bladet gikk.
// jolt er støtene i hånden, se JOLTS i skrekkspill.js. shake er ristingen på skjermen, i meter.
export const GRADES = {
  lett: { hold: 0.06, much: 0.8, push: 0, debris: 0.5, mark: 'lett', jolt: 'lett', shake: 0 },
  tungt: { hold: 0.12, much: 1.7, push: 0.25, debris: 1, mark: 'tungt', jolt: 'tungt', shake: 0.011, ring: 1 },
  perfekt: { hold: 0.16, much: 2, push: 0.35, debris: 1.35, mark: 'perfekt', jolt: 'perfekt', shake: 0.015, ring: 1.3 },
};
// Lydene for hvert stoff: [navn, styrke, tonehøyde]. ring er hvor mye stålet i slaget klinger med.
const SOUNDS = {
  stein: { with: ['treff-stein', 0.8, 0.92], ring: 0.9 },
  metall: { with: ['treff-metall', 0.7, 1], ring: 1 },
  skall: { with: ['treff-stein', 0.6, 1.3], ring: 0.7 },
  pels: { with: ['treff-pels', 0.85, 1], ring: 0.35 },
  slim: { with: ['klask', 0.8, 0.8], ring: 0.35 },
  dod: { with: ['kroppsfall', 0.9, 1.4], ring: 0.5 },
};
const SHAKES = 0.17; // sekunder det rister på skjermen

// Hva bladet traff. Et skjold og et panser er hardere enn det som er bak.
export function matterOf(m, blocked) {
  if (blocked) return 'metall';
  if (m.armour > 0) return 'skall';
  const kin = m.figure.form?.kin;
  return SOUNDS[kin] ? kin : 'dod';
}

export const gradeOf = (force, perfect, dull) => (perfect && !dull ? 'perfekt' : force > 1.35 ? 'tungt' : 'lett');

export class Blows {
  constructor(game) {
    this.game = game;
    Object.assign(this, { react: true, burst: true, sand: true, sound: true, shake: true });
    this.rattle = { left: 0, much: 0, time: 0 };
  }

  // Veien slaget går gjennom kroppen. På skjermen er det bevegelsen som bestemmer, for bladet flytter seg for fort til å måles.
  pathOf(sword, was) {
    if (!(sword.swing > 0)) return wayOf(sword, was).clone();
    const { aside = 0, stab } = sword.screen.move ?? {}, { forward } = this.game;
    const way = new THREE.Vector3(-forward.z * aside, 0, forward.x * aside).addScaledVector(forward, stab ? 1 : 0.25);
    if (Math.abs(aside) < 0.5 && !stab) way.y = -1; // ovenfra
    return way.normalize();
  }

  // Stedet på kroppen som vender mot deg. Bladet når borti før det synes, særlig på skjermen, og da skal ikke gnistene stå i lufta ved siden av.
  skinOf(m, at) {
    const { head } = this.game, { size } = m.kind, { x, z } = m.root.position, out = at.clone();
    const [dx, dz] = [at.x - x, at.z - z], far = Math.hypot(dx, dz) || 1, near = Math.min(far, 0.16 * size);
    const [hx, hz] = [head.x - x, head.z - z], gap = Math.hypot(hx, hz) || 1;
    out.x = x + dx / far * near + hx / gap * 0.2 * size;
    out.z = z + dz / far * near + hz / gap * 0.2 * size;
    const chest = m.figure.bones.Bryst?.getWorldPosition(new THREE.Vector3()).y ?? m.root.position.y + size;
    out.y = THREE.MathUtils.clamp(at.y, chest - 0.3 * size, chest + 0.35 * size);
    return out;
  }

  // Et treff. way er veien bladet gikk, og at er stedet det traff. Kalles etter at slaget er regnet ut, så kroppen vet om den lever.
  land(m, met, way, { grade, matter, dull, force }) {
    const how = GRADES[grade], { game } = this, { size } = m.kind;
    const at = this.skinOf(m, met);
    const calm = game.inVR ? 0.75 : 1; // alt er nærmere og større i brillene, så der skal det være mindre av det
    const stands = m.root.position.y < 0.3 + (game.bane.groundAt?.(m.root.position.x, m.root.position.z) ?? 0);
    if (this.react) m.reel(way, how.much * (dull ? 0.45 : 1) / Math.max(1, size ** 0.7), dull ? 0.05 : how.hold, dull ? 0 : how.push / Math.max(1, size ** 2));
    if (this.burst) {
      game.marks.mark(dull ? 'matt' : how.mark, at, { way: game.sword.thrust ? undefined : way, big: calm * Math.sqrt(size) });
      game.traces.spray(game.world, game.bane, at, way, matter, calm * how.debris);
      if (grade === 'perfekt') game.glint(at, 10);
    }
    if (this.sand && how.ring && !dull && stands) {
      const { x, z } = m.root.position, y = game.bane.groundAt?.(x, z) ?? 0, wide = how.ring * Math.sqrt(size);
      game.world.arena?.crater(x, z, 0.95 * wide);
      game.traces.wave(game.world, x, y, z, wide, way, game.inVR ? 0.3 : 0.62); // i brillene skal du se gjennom støvet
      game.marks.mark('sandring', new THREE.Vector3(x, y + 0.07, z), { way: new THREE.Vector3(1, 0, 0), big: wide });
    }
    if (this.sound) this.ringOut(at, matter, grade, dull, force, size);
    if (this.shake && how.shake && !game.inVR) Object.assign(this.rattle, { left: SHAKES, much: how.shake * (dull ? 0.5 : 1), time: 0 });
  }

  // Alt i samme øyeblikk: smellet, stoffet som svarer, og støtet i hånden.
  ringOut(at, matter, grade, dull, force, size) {
    const { game } = this, voice = game.hitVoice(at), sounds = SOUNDS[matter], [name, loud, pitch] = sounds.with;
    const light = grade === 'lett', big = THREE.MathUtils.clamp((force - 1) / 1.3, 0, 1), low = size > 1.3 ? 0.9 : 1;
    if (light) voice?.once(dull ? 'dunk' : 'hogg', 0.6 + 0.2 * big, undefined, 1.06 * low);
    else {
      voice?.once('ambolt', (dull ? 0.5 : 0.95) * sounds.ring, undefined, (1 - 0.1 * big) * low);
      voice?.once('smell-tung', grade === 'perfekt' ? 1 : 0.9, undefined, low); // toppen kommer etter få millisekunder, så smellet og støtet i hånden er ett
      voice?.once('smell', grade === 'perfekt' ? 0.5 : 0.4, undefined, 1.45 * low); // trykket du kjenner i magen
      if (grade === 'tungt') voice?.once('hogg', 0.8, undefined, 0.8 * low);
    }
    if (name === 'kroppsfall') game.sound?.from(name, at.toArray(), { level: loud * (light ? 0.5 : 1), rate: pitch * low, reach: 3 });
    else voice?.once(name, loud * (light ? 0.5 : 1), undefined, pitch * low);
    if (grade === 'perfekt') { game.chinged = undefined; game.ching(at, 1); } else if (!dull) game.ching(at, light ? 0.5 : 0.9);
    game.jolt(GRADES[grade].jolt, 'R');
  }

  // Tegner bildet litt forskjøvet etter et tungt treff. Bare på skjermen: i brillene ville det gjort deg kvalm.
  drawn(draw) {
    const { rattle, game: { inVR, camera } } = this;
    if (inVR || !(rattle.left > 0)) { draw(); return; }
    const k = rattle.much * (rattle.left / SHAKES) ** 2, t = rattle.time;
    const [x, y, roll] = [k * Math.sin(t * 95), k * Math.sin(t * 78 + 1.3), 0.7 * k * Math.sin(t * 66 + 0.6)];
    const was = camera.position.clone(), turned = camera.quaternion.clone();
    camera.translateX(x);
    camera.translateY(y);
    camera.rotateZ(roll);
    camera.updateMatrixWorld(true);
    try { draw(); } finally { camera.position.copy(was); camera.quaternion.copy(turned); camera.updateMatrixWorld(true); }
  }

  update(delta) { this.rattle.left = Math.max(0, this.rattle.left - delta); this.rattle.time += delta; }
}
