// Pip tar fram den gamle radioen når dere har vært hjemme en stund, og roper på UFO-en med vilje. Først da kommer det en ny, når du klatrer opp på stubben.
// Mangler det noen, er det dem Pip vil ha tilbake. Er ikke Pip med hjem, skjer det ikke noe her.
import * as THREE from 'three';
import { keepsake } from './pynt.js';
import { gap } from './smaatt.js';

const PIP = 2;
const AWAY = 2.3;                                   // så langt foran deg setter Pip den fra seg, i meter
const PATIENCE = 9;                                 // kommer ikke Pip fram, går det videre likevel
const [TUNES, CALLS, HEARD, OVER] = [2.4, 2.6, 6.2, 9.4]; // sekunder: Pip skrur, roper, noen svarer, og det er over

export class PipRadio {
  // place er stedet i jungelen, se wood() i hjemkomst.js. lost er vennene som ikke kom hjem.
  constructor(game, group, place, lost) {
    Object.assign(this, { game, place, lost, time: 0, walked: 0, on: false, done: false });
    this.root = keepsake('radio', 0.5);
    this.root.visible = false;
    group.add(this.root);
    game.sound.prepare('skurr', 'ping', 'apeop-pip');
  }

  who(mates) { return mates.find((m) => m.who.id === PIP); }

  // Foran deg, der det er plass til Pip også.
  put() {
    const { game: { head, forward }, place, root } = this;
    const ahead = Math.atan2(forward.x, forward.z);
    const spot = (a) => ({ x: head.x + AWAY * Math.sin(a), z: head.z + AWAY * Math.cos(a) });
    const a = [0, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3, 2, -2, 3].map((d) => ahead + d).find((d) => { const p = spot(d); return place.free(p.x, p.z) && place.free(p.x + 0.6 * Math.sin(d), p.z + 0.6 * Math.cos(d)); }) ?? ahead;
    const at = this.at = spot(a);
    root.position.set(at.x, place.ground(at.x, at.z), at.z);
    root.rotation.y = a + Math.PI + 0.3;
    this.knob = root.position.clone().add(new THREE.Vector3(0, 0.2, 0));
    // Pip sitter bak radioen, så du ser begge, og de andre på hver side.
    const by = (far, side) => ({ x: at.x + far * Math.sin(a) + side * Math.cos(a), z: at.z + far * Math.cos(a) - side * Math.sin(a) });
    this.seats = { [PIP]: by(0.6, 0.1), 0: by(0.9, -1.5), 1: by(0.7, 1.3) };
  }

  // Det de gjør imens, eller null.
  wish(m) {
    if (!this.on || this.done) return null;
    const seat = { ...this.seats[m.who.id], close: 0.3, speed: 3 };
    return m.who.id === PIP ? { ...seat, act: 'unpick', more: { at: this.knob } } : { ...seat, act: 'sit' };
  }

  // Svarer med sant når Pip er ferdig, eller når det ikke er noen Pip.
  update(delta, mates) {
    const { game, root } = this;
    if (this.done) return true;
    const pip = this.who(mates);
    if (!pip) return this.done = true;
    if (!this.on) {
      this.put();
      this.on = root.visible = true;
      for (const m of mates) m.leave();
      this.noise = game.sound.hold('skurr', root.position.toArray(), { reach: 3 });
      this.noise.set({ level: 0 });
    }
    if (!this.time && gap(pip, this.at) > 1.5) { this.walked += delta; if (this.walked < PATIENCE) return false; }
    const before = this.time;
    const t = this.time += delta;
    const at = (when) => before <= when && t > when;
    const talks = t > CALLS && t < CALLS + 2.8;
    root.rotation.z = 0.04 * Math.sin(t * 31) * (talks || t > HEARD ? 1 : 0.3);
    this.noise.set({ level: talks ? 0.3 : t > OVER - 0.6 ? 0 : 0.9 * Math.min(1, t) });
    if (at(CALLS)) {
      const names = this.lost.map((f) => f.name).join(' and ');
      game.sound.from('apeop-pip', root.position.toArray(), { level: 0.8, reach: 4 });
      game.say(names ? `“Hey, you up there!\nGive us ${names}!”` : '“Hello up there!\nWant to play again?”', 3);
    }
    // Noen svarer, langt der oppe.
    for (const k of [0, 0.5, 1]) if (at(HEARD + k)) game.sound.from('ping', root.position.toArray(), { level: 0.7, rate: 0.8 + 0.25 * k, reach: 4 });
    if (at(HEARD + 1.3)) { const text = 'Pip! They heard you!'; if (game.mate) game.mate.must = text; game.say(text, 2.2); }
    if (t < OVER) return false;
    for (const m of mates) m.leave();
    pip.begin('hop', { length: 2 });
    this.stop();
    return true;
  }

  stop() { this.done = true; this.noise?.stop(); this.noise = null; }
}
