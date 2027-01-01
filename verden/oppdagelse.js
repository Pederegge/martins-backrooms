// Alle bølgene i arenaen er slått. Pip har sett på himmelen hele kampen, og den har ikke rørt seg. Han kaster en kokosnøtt på himmelen for å prøve, og den er en skjerm.
// Så tar han fram laptopen sin og kobler den i muren. Etterpå må han hacke seg inn, se hacking.js. Han finner det ut selv, og ingenting ligger klart til ham (Peder 30.12.2026).
import * as THREE from 'three';
import { FRIENDS } from './apeliv.js';
import { FilmSound } from './filmspraak.js';
import * as look from './flater.js';
import { evenLight } from './helt.js';
import { Cuts } from './klipp.js';
import { keyed, portrait } from './naerbilde.js';
import { RIG } from './hacking.js';
import { Laptop, typing } from './laptop.js';
import { BAD, ON, blank, write } from './teknikk.js';

const [BO, , PIP] = FRIENDS;
const PLACE = { x: 33, z: 18.02 };         // inntil muren, se hacking.js
const HERE = { x: 32.4, z: 21.6 };         // der Pip står og ser opp
const HIT = { x: 35.4, y: 12, z: 15 };   // der nøtta treffer himmelen
const [THROWS, LANDS] = [1.15, 1.75];      // sekunder ut i bildet
const WARM = evenLight([0.36, 0.32, 0.3], [0.44, 0.4, 0.34], [0.08, 0.06, 0.03]);
const HUM = keyed(Math.PI - 0.5, [0.3, 0.75, 0.5], [0.26, 0.24, 0.25], [0.2, 0.18, 0.16]); // lyset fra skjermen
const smooth = THREE.MathUtils.smoothstep;
const V = (...a) => new THREE.Vector3(...a);

const SHOTS = [
  // Alle er glade, men Pip ser opp og tenker.
  portrait({ long: 3.7, far: [1, 0.85], turn: 24, who: (f) => f.hero({ ...HERE, heading: Math.PI + 0.5, who: PIP, light: WARM }), beats: [
    [0, { mood: 'happy', to: (f) => f.star.at(2.5, 0.9, 4) }],
    [0.7, { mood: 'calm', roll: 0.12, to: (f) => f.star.at(-1.5, 3.4, 4) }],
    [2.3, { mood: 'busy', roll: -0.14, to: (f) => f.star.at(1.2, 3.2, 4) }],
  ], play(f, t) {
    f.tones = { drone: 0.5 * smooth(t, 0.8, 2) };
    if (f.at(0.9)) { f.tone.still(1.2); f.think('“That sky never moves.\nNot once!”', 2.5); }
  } }),
  // Han prøver det han tror. Nøtta stopper midt i himmelen, og bildet flimrer.
  { long: 4.6, go(f) {
    const { bane } = f.game;
    f.pip = f.hero({ ...HERE, heading: Math.PI + 0.1, who: PIP, light: WARM });
    f.stand(HERE.x - 0.9, HERE.z + 3.6, { x: 34.2, z: 15 }, 0.36);
    f.raise(bane.groundAt(HERE.x, HERE.z) + 0.85);
    f.moves(0, 0, 0.15);
    f.nut.visible = true;
  }, play(f, t, delta) {
    const { pip, nut } = f;
    f.tones = { drone: 0.6, rise: 0.5 * (1 - smooth(t, LANDS - 0.1, LANDS)), ...(t > LANDS && { pulse: 1.5 }) };
    const up = smooth(t, 0.2, 0.75);
    const down = smooth(t, THROWS - 0.12, THROWS + 0.1);
    if (pip) {
      pip.to = t < 3.2 ? V(HIT.x, HIT.y, HIT.z) : null;
      const hand = pip.at(-0.24, 0.55 + 0.75 * up - 0.5 * down, -0.12 * up + 0.5 * down);
      pip.pose(delta, { mood: t < LANDS ? 'busy' : 'happy', high: 0.1 * Math.max(0, Math.sin(Math.PI * smooth(t, THROWS - 0.2, THROWS + 0.25))), hands: { R: hand, L: pip.at(0.26, 0.45, 0.15) } });
      if (t < THROWS) { nut.position.copy(hand).y += 0.07; f.thrown = nut.position.clone(); }
    }
    if (t >= THROWS && f.thrown) {
      const u = Math.min(1, (t - THROWS) / (LANDS - THROWS));
      if (u < 1) nut.position.lerpVectors(f.thrown, HIT, u).y += 0.7 * Math.sin(Math.PI * u);
      else { const s = t - LANDS; nut.position.set(HIT.x - 0.5 * s, Math.max(f.floor + 0.08, HIT.y - 4.9 * s * s), HIT.z + 1.1 * Math.min(s, 1.1)); }
      nut.rotation.x += delta * 9 * (t < LANDS + 1 ? 1 : 0);
    }
    if (f.at(THROWS)) f.hear('kast', HERE, 0.8, 8);
    if (f.at(LANDS)) {
      const at = V(HIT.x, HIT.y, HIT.z);
      f.hear('holo', at, 1.8, 14);
      f.hear('feltav', at, 1.2, 14);
      f.game.spark?.(at, 60);
      f.game.shudder?.(0.6, 300);
      f.tone.brass(0.7);
    }
    // Hullet åpner seg, og lukker seg nesten igjen.
    const s = t - LANDS;
    f.game.world.arena?.illusion.glitch(s < 0 ? 0 : 0.5 * Math.exp(-0.8 * s) * (0.75 + 0.25 * Math.sin(s * 11)) + 0.02);
    if (f.at(LANDS + 0.5)) f.think('“The sky is\na SCREEN!”', 2);
  }, end(f) { f.nut.visible = false; f.game.world.arena?.illusion.glitch(0); } },
  // Han slår opp laptopen, og den lyser opp ansiktet hans.
  { long: 4.6, go(f) {
    f.rig.visible = true;
    f.laptop.open(0);
    f.pip = f.hero({ x: PLACE.x - 0.05, z: PLACE.z + 1.02, heading: Math.PI, who: PIP, light: HUM });
    f.bo = f.hero({ x: PLACE.x - 1.6, z: PLACE.z + 1.5, heading: 2, who: BO, light: WARM });
    f.stand(PLACE.x + 1.15, PLACE.z + 1.5, { x: PLACE.x - 0.12, z: PLACE.z + 0.78 }, -0.08);
    f.raise(f.floor + 1.02);
  }, play(f, t, delta) {
    const { pip, bo, laptop } = f;
    const open = smooth(t, 0.35, 1.05);
    f.tones = { drone: 0.6, pulse: 1.5 };
    laptop.open(open);
    if (f.at(0.35)) f.hear('spak', PLACE, 0.7, 6);
    if (f.at(1)) f.hear('holo', PLACE, 1, 6);
    const keys = typing(V(PLACE.x, f.floor + RIG.y, PLACE.z + RIG.z), t);
    // Han slår opp lokket med den ene hånda, og så tar han tastene.
    const lift = 1 - smooth(t, 0.95, 1.3);
    if (lift > 0) for (const [side, s] of [['L', -1], ['R', 1]]) keys[side].addScaledVector(V(0.1 * s, 0.05 + (side === 'R' ? 0.3 * open : 0), side === 'R' ? 0.1 - 0.16 * open : 0.12), lift);
    if (pip) {
      const looks = t > 1.8 && t < 3.3;
      pip.to = looks ? V(PLACE.x + 1.15, f.floor + 0.95, PLACE.z + 1.5) : V(PLACE.x, f.floor + 0.88, PLACE.z + 0.3);
      pip.pose(delta, { mood: looks ? 'happy' : 'brave', hands: keys });
    }
    if (bo) { bo.to = pip?.at(0, 0.7, 0) ?? null; bo.pose(delta, { mood: t > 2 ? 'happy' : 'calm' }); }
    if (open === 1 && Math.floor(t * 8) !== f.taps) { f.taps = Math.floor(t * 8); f.hear('knapp', PLACE, 0.4, 4); }
    if (f.at(1.6)) f.think('“This place is fake.\nI can break it!”', 2.6);
  } },
];

export class FindFilm extends Cuts {
  // group er det som hører til banen. done kalles i mørket.
  constructor(game, group, done) {
    super(game, SHOTS, done, { clear: true });
    this.floor = game.bane.groundAt(PLACE.x, PLACE.z + 0.6);
    this.tone = new FilmSound(game.sound);
    this.rig = new THREE.Group();
    this.rig.position.set(PLACE.x, game.bane.groundAt(PLACE.x, PLACE.z + RIG.z), PLACE.z);
    const canvas = Object.assign(document.createElement('canvas'), { width: 512, height: 358 });
    const pen = canvas.getContext('2d');
    blank(pen, 512, 358);
    write(pen, 'SKY.LIVE', 256, 120, 74, ON, { align: 'center', weight: 800 });
    write(pen, 'BREAK IT?', 256, 246, 60, BAD, { align: 'center', weight: 800 });
    this.map = new THREE.CanvasTexture(canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.laptop = new Laptop(this.map, RIG);
    this.laptop.group.position.set(0, RIG.y, RIG.z);
    this.rig.add(this.laptop.group);
    this.rig.visible = false;
    this.nut = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13, 2), look.prop('#5b3a22', { light: [0.5, 0.46, 0.38], shine: 0.2 }));
    this.nut.visible = false;
    group.add(this.rig, this.nut);
    this.hid = [...game.quest.friends?.mates.map((m) => m.chimp.root) ?? [], ...(game.monsters ?? []).map((m) => m.root)].filter((o) => o?.visible);
    for (const o of this.hid) o.visible = false; // de er med i bildene i stedet
    game.sound.prepare?.('holo', 'feltav', 'spak', 'kast', 'knapp');
  }

  get mood() { return { tension: 0.3, hunted: false }; }

  play(delta) { super.play(delta); this.tone.update(delta, this.tones); }

  dispose() {
    if (this.over) return;
    super.dispose();
    this.tone.dispose();
    this.game.world.arena?.illusion.glitch(0);
    this.laptop.dispose();
    this.map.dispose();
    this.rig.removeFromParent();
    this.nut.removeFromParent();
    this.nut.geometry.dispose();
    this.nut.material.dispose();
    for (const o of this.hid) o.visible = true;
  }
}
