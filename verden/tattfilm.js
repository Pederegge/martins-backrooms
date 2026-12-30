// Vaktene på øya har tatt deg. Første gang ser du det utenfra: de står over deg med spydene, og så kastes du ut i sanden igjen og porten smeller.
// Skjer det flere ganger, er det bare det første bildet. Etterpå begynner du der, se oykapittel.js.
import { formOf } from '../monstre/livsform.js';
import * as THREE from 'three';
import { Figure } from '../monstre/figur.js';
import { evenLight } from './helt.js';
import { Cuts } from './klipp.js';
import { clear } from './snik.js';
import { loadGuards } from './vakter.js';

const COLD = evenLight([0.13, 0.15, 0.2], [0.3, 0.32, 0.38], [0.1, 0.07, 0.03]);
const POINTS = [0.66, 0.05];   // hvor i støtet de holder spydet, i sekunder
const THROWN = 0.35;           // sekunder ut i det andre bildet: du kommer flygende
const TURNS = 1.9;             // og vakten snur og går
const PACE = 1.1;
const SPACE = [[-1.7, 2], [0.9, 2.2], [0, 1.2], [0, 2.6], [0.3, -0.9], [0.6, -1.9]]; // steder som må være åpne rundt deg: til høyre og fram
const smooth = THREE.MathUtils.smoothstep;
const V = (...a) => new THREE.Vector3(...a);

// En vakt i bildet. at er hvor den står fra deg: til høyre og fram.
function guard(f, file, { x, z, heading }) {
  const g = new Figure(file, f.game.figureLight, { own: true, form: formOf('vakt') });
  g.uniforms.uSkin.value = 0.6;
  g.uniforms.uAura?.value.set(0.015, 0.013, 0.014); // så du ser mer enn omrisset i mørket
  g.root.position.set(x, f.bane.groundAt(x, z), z);
  g.root.rotation.y = heading;
  f.game.world.group.add(g.root);
  g.play('Stå', { fade: 0 });
  f.squad.push(g);
  return g;
}

// Et sted sett fra p i retningen way: så langt til høyre, og så langt fram.
const from = (p, way, right, ahead) => ({ x: p.x - Math.cos(way) * right + Math.sin(way) * ahead, z: p.z + Math.sin(way) * right + Math.cos(way) * ahead });

const SHOTS = [
  // Lavt i sanden bak deg. To vakter står over deg, og lyset er bak dem.
  { long: 2.6, go(f) {
    const { here, face: way } = f;
    f.me = f.hero({ ...here, heading: way, light: COLD });
    if (f.soldier) for (const [i, right] of [-1.5, 0.55].entries()) {
      const p = from(here, way, right, 1.75 + 0.2 * i);
      const g = guard(f, f.soldier, { ...p, heading: Math.atan2(here.x - p.x, here.z - p.z) });
      g.play('Angrep', { once: true, fade: 0, speed: 0 });
      g.late = i * 1.3;
    }
    const eye = from(here, way, 0.55, -1.7);
    f.stand(eye.x, eye.z, from(here, way, 0, 1.2), 0.16);
    f.raise(f.bane.groundAt(eye.x, eye.z) + 0.5);
  }, play(f, t, delta) {
    const { me, squad } = f;
    for (const g of squad) if (g.now) g.now.time = POINTS[0] + POINTS[1] * Math.sin(t * 5 + g.late);
    if (me) {
      const [a, b] = [-1, 1].map((s) => me.at(0.3 * s, 0.6 + 0.35 * smooth(t, 0.5, 0.9), 0.3));
      me.to = V(from(f.here, f.face, 0, 1.8).x, me.y + 2, from(f.here, f.face, 0, 1.8).z);
      me.pose(delta, { high: 0.01 * Math.sin(t * 30), mood: 'horror', hands: { L: b, R: a } }); // hendene i været
    }
    if (f.at(0.15)) { f.hear('metall', f.here, 1.1, 7); f.game.shudder?.(0.6, 200); }
    if (f.at(0.5)) f.think('“Got you!”', 1.7);
  } },
  // Der du begynner igjen. Du kastes i sanden, og vakten går.
  { long: 3.6, go(f) {
    const { there, out } = f;
    f.me = f.hero({ ...there, heading: out, light: COLD });
    if (f.me) f.me.chimp.root.visible = false;
    if (f.soldier) f.last = guard(f, f.soldier, { ...from(there, out, 0.5, -1.5), heading: out });
    const eye = from(there, out, 1.5, 3.4);
    f.stand(eye.x, eye.z, from(there, out, 0, 0.4), 0.02);
    f.raise(f.bane.groundAt(eye.x, eye.z) + 0.75);
  }, play(f, t, delta) {
    const { me, last } = f;
    me?.tumble(delta, t + 0.7 - THROWN, 1.6);
    if (f.at(THROWN + 0.6)) { f.hear('kroppsfall-2', f.there, 1, 6); f.game.shudder?.(0.7, 160); }
    if (f.at(0.9)) f.think('“Stay out!”', 1.7);
    if (last) {
      const turn = smooth(t, TURNS, TURNS + 0.5);
      if (f.at(TURNS + 0.2)) last.play('Gå', { fade: 0.3 });
      last.root.rotation.y = f.out + Math.PI * turn;
      if (t > TURNS + 0.4) { last.root.position.x -= Math.sin(f.out) * PACE * delta; last.root.position.z -= Math.cos(f.out) * PACE * delta; last.root.position.y = f.bane.groundAt(last.root.position.x, last.root.position.z); }
    }
    if (f.at(2.9)) f.hear('metall', from(f.there, f.out, 0, -4), 1.6, 12);
  } },
];

export class CaughtFilm extends Cuts {
  // there er stedet du begynner igjen, i meter, og out veien du kastes, i radianer. short er sant når du har sett det før. hide er det som ikke skal være med.
  constructor(game, { there, out, short = false, hide = [] }, done) {
    super(game, short ? SHOTS.slice(0, 1) : SHOTS, done, { clear: true });
    const { head, forward, bane } = game;
    Object.assign(this, { bane, there, out, squad: [], here: { x: head.x, z: head.z } });
    this.face = this.room(Math.atan2(forward.x, forward.z));
    this.hid = hide.filter((o) => o.visible);
    for (const o of this.hid) o.visible = false;
    loadGuards().then(({ f: file }) => { this.soldier = file; }).catch((error) => { console.error(error); this.soldier = null; }); // uten dem ser du bare deg selv
    game.sound.prepare('metall', 'kroppsfall-2');
  }

  // Den veien der det er plass til vaktene foran deg og kameraet bak, helst dit du så. Er det for trangt der du er, flyttes bildet litt.
  room(way) {
    const { bane } = this;
    const start = this.here;
    let best = { fits: -1 };
    for (const [far, sides] of [[0, 1], [1.2, 8], [2.5, 8], [4, 12]]) for (let i = 0; i < sides; i++) {
      const here = from(start, way + i * 2 * Math.PI / sides, 0, far);
      if (far && !bane.clearAt(here.x, here.z, 0.5)) continue;
      const eye = { ...here, y: bane.groundAt(here.x, here.z) + 0.5 };
      for (const turn of [0, 1, -1, 2, -2, 3, -3, 4]) {
        const a = way + turn * Math.PI / 4;
        const fits = SPACE.filter(([right, ahead]) => { const p = from(here, a, right, ahead); return bane.clearAt(p.x, p.z, 0.4) && clear(bane, { ...p, y: eye.y }, eye); }).length;
        if (fits > best.fits) best = { fits, here, a };
        if (fits === SPACE.length) { this.here = here; return a; }
      }
    }
    this.here = best.here;
    return best.a;
  }

  ready() { return super.ready() && this.soldier !== undefined; }

  play(delta) { super.play(delta); for (const g of this.squad) g.update(delta, this.game.head); }

  clean() { super.clean(); for (const g of this.squad.splice(0)) g.dispose(); this.last = this.me = null; }

  get mood() { return { tension: 0.7, hunted: false }; }

  dispose() { if (this.over) return; super.dispose(); for (const o of this.hid) o.visible = true; }
}
