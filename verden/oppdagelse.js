// Alle bølgene i arenaen er slått. Pip hører at noe summer under sanden, og finner datamaskinen som styrer hele stedet. Etterpå må han hacke den, se hacking.js.
import * as THREE from 'three';
import { FRIENDS } from './apeliv.js';
import { FilmSound } from './filmspraak.js';
import * as look from './flater.js';
import { evenLight } from './helt.js';
import { Cuts } from './klipp.js';
import { keyed, portrait } from './naerbilde.js';
import { piece } from './teknikk.js';

const [BO, , PIP] = FRIENDS;
const PLACE = { x: 33, z: 18.02 };         // der maskinen kommer opp, se hacking.js
const HERE = { x: 32.4, z: 21.6 };         // der Pip står når han hører den
const DEEP = 1.6;                          // så langt nede i sanden begynner den
const WARM = evenLight([0.36, 0.32, 0.3], [0.44, 0.4, 0.34], [0.08, 0.06, 0.03]);
const HUM = keyed(Math.PI - 0.5, [0.3, 0.75, 0.5], [0.26, 0.24, 0.25], [0.2, 0.18, 0.16]); // det grønne lyset fra maskinen
const smooth = THREE.MathUtils.smoothstep;
const V = (...a) => new THREE.Vector3(...a);

const SHOTS = [
  // Han ser seg om. Så hører han det.
  portrait({ long: 3.6, far: [1, 0.85], turn: 24, who: (f) => f.hero({ ...HERE, heading: Math.PI + 0.5, who: PIP, light: WARM }), beats: [
    [0, { mood: 'calm', to: (f) => f.star.at(2.5, 0.9, 4) }],
    [1, { mood: 'scared', roll: 0.2, to: (f) => f.star.at(-1, 0.4, 3) }],
    [2.1, { mood: 'busy', roll: 0, to: (f) => V(PLACE.x, f.floor, PLACE.z) }],
  ], play(f, t) {
    f.tones = { drone: 0.5 * smooth(t, 0.8, 2) };
    if (f.at(0.8)) f.hear('holo', { ...PLACE, y: f.floor }, 1, 6);
    if (f.at(1)) f.tone.still(1.2);
  } }),
  // Sanden sprekker, og den reiser seg ved muren.
  { long: 4.8, go(f) {
    const { bane } = f.game;
    f.pip = f.hero({ ...HERE, heading: Math.PI + 0.1, who: PIP, light: HUM });
    f.stand(HERE.x - 1.4, HERE.z + 2.4, PLACE, -0.02);
    f.raise(bane.groundAt(HERE.x, HERE.z) + 0.85);
    f.moves(0, 0, 0.2);
    f.desk.visible = true;
  }, play(f, t, delta) {
    const up = smooth(t, 0.7, 2.9);
    f.desk.position.y = f.floor - DEEP * (1 - up);
    f.tones = { drone: 0.7, rise: 0.6 * (1 - smooth(t, 2.6, 3)), pulse: 1 };
    if (f.at(0.7)) { f.hear('ras', PLACE, 1.3, 10); f.game.shudder?.(0.5, 1800); }
    if (f.at(2.9)) { f.hear('spak', PLACE, 1, 8); f.tone.brass(0.7); }
    const { pip } = f;
    if (pip) {
      const back = 0.5 * smooth(t, 0.8, 1.2);
      Object.assign(pip.chimp, { z: HERE.z + back });
      pip.to = V(PLACE.x, f.desk.position.y + 1.1, PLACE.z);
      pip.pose(delta, { moving: t > 0.8 && t < 1.2, high: 0.12 * Math.exp(-(((t - 0.85) / 0.12) ** 2)), mood: t < 2.6 ? 'horror' : 'busy' });
    }
    if (f.at(2.6)) f.think('“A computer?\nIn a gladiator arena?”', 2);
  } },
  // Han skjønner det, og snur seg mot dere.
  portrait({ long: 4, far: [1.05, 0.85], turn: 22, who(f) {
    f.desk.position.y = f.floor;
    f.desk.visible = true;
    const pip = f.hero({ x: PLACE.x - 0.25, z: PLACE.z + 1.5, heading: -0.25, who: PIP, light: HUM });
    f.bo = f.hero({ x: PLACE.x - 2.4, z: PLACE.z + 2, heading: 0.9, who: BO, light: WARM });
    return pip;
  }, beats: [
    [0, { mood: 'busy', to: (f) => f.star.at(1.6, 0.35, 0.9) }],
    [1, { to: (f) => f.star.at(0.3, 1, 5) }],
    [1.3, { mood: 'happy' }],
    [2.6, { mood: 'brave' }],
  ], play(f, t, delta) {
    f.tones = { drone: 0.6, pulse: 1.5 };
    if (f.bo) { f.bo.to = f.star?.at(0, 0.7, 0) ?? null; f.bo.pose(delta, { mood: 'calm' }); }
    if (f.at(0.8)) f.think('“This place is fake.\nI can break it!”', 2.6);
  } }),
];

export class FindFilm extends Cuts {
  // group er det som hører til banen. done kalles i mørket.
  constructor(game, group, done) {
    super(game, SHOTS, done, { clear: true });
    this.floor = game.bane.groundAt(PLACE.x, PLACE.z + 0.6);
    this.tone = new FilmSound(game.sound);
    this.desk = new THREE.Group();
    this.desk.position.set(PLACE.x, this.floor - DEEP, PLACE.z);
    const body = piece('kontroll', 'datamaskin', { light: [0.62, 0.62, 0.56] });
    if (body.children[0]) body.children[0].visible = false; // skiltene hører til den i lobbyen
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.434), new THREE.MeshBasicMaterial({ color: '#2fe08a', fog: false }));
    screen.position.set(0, 0.98, 0.367);
    this.halo = look.billboards([{ place: [0, 1.2, 0.5, 0], size: [5, 5], tint: [0.2, 1.3, 0.65, 2] }], look.halo());
    this.screen = screen;
    this.desk.add(body, screen, this.halo);
    this.desk.visible = false;
    group.add(this.desk);
    this.hid = [...game.quest.friends?.mates.map((m) => m.chimp.root) ?? [], ...(game.monsters ?? []).map((m) => m.root)].filter((o) => o?.visible);
    for (const o of this.hid) o.visible = false; // de er med i bildene i stedet
    game.sound.prepare?.('holo', 'ras', 'spak');
  }

  get mood() { return { tension: 0.3, hunted: false }; }

  play(delta) { super.play(delta); this.tone.update(delta, this.tones); }

  dispose() {
    if (this.over) return;
    super.dispose();
    this.tone.dispose();
    this.desk.removeFromParent();
    this.screen.geometry.dispose();
    this.screen.material.dispose();
    this.halo.geometry.dispose();
    for (const o of this.hid) o.visible = true;
  }
}
