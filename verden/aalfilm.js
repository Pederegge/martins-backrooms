// Når du har tatt perlen til en ål: den løfter hodet, lysene langs kroppen og manetene rundt slukner, øynene blir røde, og så kommer den rett mot deg.
// Kameraet står helt stille. Det blir mørkt idet kjeften når fram, og da er du tilbake der du var, med ålen etter deg.
import * as THREE from 'three';
import { Glimpse } from './blikk.js';
import { hush } from './dypet.js';

const CLOSE = 1.9;                   // meter fra snuten til øynene dine når det blir mørkt
const AWAY = 7;                      // hvor langt unna kameraet står, i forhold til størrelsen på ålen
const LONG = { stir: 0.5, dark: 1.3, eyes: 2.3, roar: 3.3, go: 3.9 }; // sekunder: den rører på seg, blir mørk, ser på deg, brøler og kommer
const SHORT = { stir: 0.4, dark: 0.6, eyes: 1.1, roar: 1.8, go: 2.2 }; // når du har sett en av dem våkne
const FAST = 12;                     // meter i sekundet når den kommer
const { smoothstep: smooth } = THREE.MathUtils;

export class EelFilm extends Glimpse {
  constructor(game, eel, { short = false, dust }, done) {
    super(game, 9, done, { clear: true });
    Object.assign(this, { eel, dust, at: short ? SHORT : LONG, eye: new THREE.Vector3(), said: new Set() });
  }

  get mood() { return { tension: this.time > this.at.eyes ? 1 : 0.4, hunted: this.time > this.at.go }; }

  // Litt på skrå foran hodet, der det er fri sikt.
  arrive() {
    const { game, eel, eye } = this;
    game.note.visible = false;
    eel.root.visible = true;
    for (const other of game.eels) if (other !== eel) other.root.visible = false;
    const far = AWAY * eel.kind.size;
    const spots = [0.45, -0.45, 0.8, -0.8, 0.15, 1.2, -1.2, 1.7, -1.7, 2.4, -2.4, 3.1].flatMap((turn) => [1, 0.8, 0.65].map((k) => {
      const w = eel.turn + turn;
      const at = new THREE.Vector3(eel.at.x + Math.sin(w) * far * k, 0, eel.at.z + Math.cos(w) * far * k);
      at.y = eel.level(at, eel.at.y + 1.4 * eel.kind.size, 1);
      return at;
    }));
    eye.copy(spots.find((at) => eel.clear(eel.at, at.x, at.z) && eel.sees(at)) ?? spots[0]);
    const { body, camera, inVR } = game;
    this.stand(eye.x, eye.z, eel.at, 0.02);
    // Under vann står du ikke på bunnen.
    const high = eye.y - camera.position.clone().applyEuler(body.rotation).y;
    game.low = body.position.y = high;
    this.settle();
    if (!inVR) camera.lookAt(eel.at.x, eel.at.y + 0.9 * eel.kind.size, eel.at.z);
  }

  // En lyd eller et støt én gang, når tiden er kommet.
  once(name, act) { if (this.time >= this.at[name] && !this.said.has(name)) { this.said.add(name); act(); } }

  play(delta) {
    const { game, eel, eye, time: t, at } = this;
    const { voice } = eel;
    const from = () => eel.at.toArray();
    this.once('stir', () => { if (eel.guard) this.dust.at(eel.guard); game.sound.from('titanloft', from(), { level: 0.8, reach: 12 }); voice.once('dyp', 0.8, undefined, 0.45); });
    this.once('dark', () => game.sound.once('hjerte'));
    this.once('eyes', () => { game.sound.once('hjerte'); voice.once('dyp', 1, undefined, 0.6); game.shudder?.(0.35, 200); });
    this.once('roar', () => { voice.once('dyp', 1.5, undefined, 0.8); voice.once('brus', 1, undefined, 0.6); game.shudder?.(0.8, 600); });
    this.once('go', () => { voice.once('brus', 1.2); game.shudder?.(1, 900); });
    hush.value = 1 - 0.97 * smooth(t, at.stir, at.eyes - 0.2);
    const coming = t > at.go;
    eel.perform(delta, {
      to: eye,
      fast: coming ? FAST * smooth(t, at.go, at.go + 0.7) : 0.75 * smooth(t, at.stir, at.stir + 0.6) * (1 - smooth(t, at.eyes, at.roar)),
      bend: coming ? 2.5 : 1.1 * smooth(t, at.stir, at.dark),
      gape: Math.max(smooth(t, at.roar - 0.1, at.go), 0.1),
      mad: smooth(t, at.dark, at.eyes + 0.25),
      woken: smooth(t, at.eyes, at.eyes + 0.3),
      head: game.head,
    });
    if (coming && (eel.snout.distanceTo(eye) < CLOSE || t > at.go + 2.5)) { voice.once('glefs', 1, undefined, 0.7); this.finish(); }
  }
}
