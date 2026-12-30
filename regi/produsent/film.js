// Klippet med hånden til Produsenten, som en film klippebordet kan åpne. Stolen står i null og ser mot +Z, så alle tallene er målt fra den.
import * as THREE from 'three';
import { Cuts } from '../../verden/klipp.js';
import { fovOf } from '../felles.js';
import * as P from './scene.js';

const HERE = new URL('./', import.meta.url).href;
const FEEDS = ['romskip-1', 'bum-3', 'arena-1', 'ruinbyen-2', 'oya-1', 'kopiene-1', 'basseng-1', 'gule-1', 'villmark-1', 'betong-1', 'romning-1', 'bunker-1'].map((n) => new URL(`../../verden/bilder/bane-${n}.webp`, import.meta.url).href);
export const { LONG } = P;
export const SPOTS = { Hånden: P.HAND, Skjermen: [0, 1.80, 2.80] };

// Slik begynner det, etter det Peder ba om 30.12: høyre side av stolen, tett på, og kameraet tracker rolig bakover til hånden kommer inn. Så skifter fokus dit.
// Hvert punkt er sekundet, der kameraet står og det det ser mot.
const key = (t, [x, y, z], to, fov) => ({ t, x, y, z, yaw: Math.atan2(x - to[0], z - to[2]), pitch: Math.atan2(to[1] - y, Math.hypot(to[0] - x, to[2] - z)), roll: 0, fov });
const setup = (long, keys, at, over) => ({ take: 0, in: 0, out: long, join: 'dark', cam: { keys, follow: null, soft: true, vr: 'glide' },
  focus: { stop: 2, keys: [{ t: 0, at: [...SPOTS.Skjermen], over: 0 }, { t: at, at: [...SPOTS.Hånden], over }] } });
export const clip = (long) => setup(long, [key(0, [-0.66, 1.28, 0.95], [0.02, 1.78, 2.85], fovOf(45)), key(8, [-0.92, 1.12, 0.02], [-0.36, 0.86, 0.90], fovOf(45))], 5, 1.4);
// Oppsettet som lå ute før. Er det det som er lagret i nettleseren, er ingenting endret, og det nye vises i stedet.
export const before = (long) => setup(long, [0, 9.6].map((t) => { const { at, to, lens } = P.framed(t); return key(t, at, to, lens); }), 5.4, 1.4);

const spot = (p) => ({ at: () => new THREE.Vector3(...p), chimp: { x: p[0], z: p[2], heading: 0 } });

export class HandFilm extends Cuts {
  constructor(game, suite) {
    super(game, [{ long: LONG, still: true, lens: P.framed(0).lens, go: (f) => {
      Object.assign(f.director?.named ?? {}, Object.fromEntries(Object.entries(SPOTS).map(([n, p]) => [n, spot(p)])));
      f.want = 0;
      f.look(0);
    }, play: (f, t) => { f.want = Math.min(t, LONG); f.look(f.want); } }], () => {});
    Object.assign(this, { suite, want: 0 });
  }

  // Kalles rett før bildet tegnes. Det spoles mange skritt om gangen, og da skal scenen og opptaket av apene bare stilles én gang.
  // soft er hvor uskarpe skjermene skal være i brillene, fra 0 til 1.
  sets(soft) {
    const { suite, want, game: { head } } = this;
    const on = want - suite.time;
    const { held } = this.director;
    if (!held && on >= 0 && on < 0.2) { this.runs = true; if (on) suite.update(on, head); } else if (Math.abs(on) > 0.0005 || this.runs !== false) { this.runs = false; suite.seek(want); suite.update(0, head); } // også når avspillingen stopper, for da skal apene stå
    suite.own.uBlur.value = soft;
  }

  look(t) {
    const { game: { body, camera, head } } = this;
    const { at, to } = P.framed(t);
    const [x, y, z] = [to[0] - at[0], to[1] - at[1], to[2] - at[2]];
    body.rotation.set(0, 0, 0);
    camera.rotation.set(Math.atan2(y, Math.hypot(x, z)), Math.atan2(-x, -z), 0);
    this.settle();
    body.position.add(new THREE.Vector3(...at)).sub(head);
    this.game.low = body.position.y;
    this.settle();
  }
}

export async function start(game) {
  // Banen er bare der for at spillet skal gå. Ingenting av den er i bildet.
  for (const o of [...game.scene.children]) if (o !== game.body && !o.isLight) { o.visible = false; Object.defineProperty(o, 'visible', { get: () => false, set() {} }); }
  for (const o of [...game.body.children]) if (o !== game.camera) { o.visible = false; Object.defineProperty(o, 'visible', { get: () => false, set() {} }); }
  for (const o of [game.words, game.note]) o?.scale.setScalar(0.0001);
  game.say = () => {};
  game.scene.background = null;
  const suite = new P.Suite(await P.Suite.load(FEEDS, `${HERE}produsent-hjemme.webm`), { free: true });
  game.scene.add(suite.group);
  return new HandFilm(game, suite);
}
