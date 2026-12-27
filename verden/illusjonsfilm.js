// Når arenaen er vunnet: Kiki er løs og løper til deg, og for første gang siden solnedgangen er dere fire sammen.
// Så ser Pip det de andre ikke har sett: lyset på himmelen blinker. Himmelen, murene og sanden forsvinner etter tur, se illusjon.js,
// og bak står alle stedene du har vært, som kulisser. Taket er åpent, og de som har sett på hele tiden, bøyer seg inn og griper etter dere. Filmen slutter i hånda.
import * as THREE from 'three';
import { FRIENDS } from './apeliv.js';
import { Giants } from './arrest.js';
import { FilmSound, glide } from './filmspraak.js';
import { evenLight } from './helt.js';
import { GROUND, SKY, WALLS } from './illusjon.js';
import { Cuts } from './klipp.js';
import { Backdrops } from './kulisser.js';
import { keepsake } from './pynt.js';

const [BO, KIKI, PIP] = FRIENDS;
const HERE = { x: 33, z: 40.5 };          // der dere står, på sanden foran dammen
const RUNS = 6.5;                         // så langt løper Kiki
const WARM = evenLight([0.4, 0.36, 0.32], [0.5, 0.44, 0.36], [0.08, 0.06, 0.03]);
const COLD = evenLight([0.24, 0.34, 0.34], [0.3, 0.42, 0.42], [0.05, 0.1, 0.09]); // når bare hangaren er igjen
const smooth = THREE.MathUtils.smoothstep;
const V = (...a) => new THREE.Vector3(...a);
const at = (x, z) => ({ x: HERE.x + x, z: HERE.z + z });

// De fire, tett sammen. to er det de ser på.
const HUDDLE = { me: [0, 0, 0], kiki: [-0.62, 0.05, KIKI], bo: [0.85, 0.35, BO], pip: [-1.2, 0.02, PIP] };
function huddle(f, light, heading = Math.PI) {
  const all = {};
  for (const [name, [x, z, who]] of Object.entries(HUDDLE)) all[name] = f.hero({ ...at(x, z), heading, who: who || null, light });
  return all;
}
const each = (f, see) => Object.entries(f.all).forEach(([name, h], i) => { if (h) see(h, name, i); });
const breathe = (t, i) => 0.012 * Math.sin(1.6 * t + 1.9 * i);

const SHOTS = [
  // En stor, tom arena, og Kiki som løper alt hun kan.
  { long: 4.6, go(f) {
    f.me = f.hero({ ...HERE, heading: -Math.PI / 2, light: WARM });
    f.kiki = f.hero({ ...at(-RUNS, 0), heading: Math.PI / 2, who: KIKI, light: WARM });
    f.stand(HERE.x - 1.4, HERE.z + 5.2, at(-2.2, 0), -0.02);
    f.raise(f.floor + 0.9);
  }, play(f, t, delta) {
    const { me, kiki } = f;
    if (!me || !kiki) return;
    const run = smooth(t, 0.3, 2.9);
    const leap = THREE.MathUtils.clamp((t - 2.45) / 0.55, 0, 1);
    kiki.chimp.x = HERE.x - RUNS + (RUNS - 0.55) * run;
    kiki.to = me.at(0, 0.7, 0);
    me.to = kiki.at(0, 0.7, 0);
    const open = (h, s, much) => h.at(s * (0.2 + 0.4 * much), 0.4 + 0.3 * much, 0.35);
    kiki.pose(delta, { moving: t > 0.3 && t < 2.45, high: 0.5 * Math.sin(Math.PI * leap), mood: 'laugh', hands: t > 2.4 ? { L: open(kiki, 1, 1 - leap), R: open(kiki, -1, 1 - leap) } : null });
    const arms = smooth(t, 1.2, 1.9);
    const back = 0.16 * Math.exp(-(((t - 3.05) / 0.2) ** 2)); // han rygger av kraften
    me.chimp.x = HERE.x + back;
    me.pose(delta, { mood: 'happy', hands: { L: open(me, 1, arms * (1 - leap)), R: open(me, -1, arms * (1 - leap)) } });
    if (f.at(0.5)) f.hear('sjimp-glad', kiki.chimp, 1.4, 9);
    if (f.at(2.95)) { f.game.shudder?.(0.4, 200); f.hear('kroppsfall', me.chimp, 0.4, 5); }
  } },
  // Tett. Hun slipper ikke. De to andre kommer og legger armene rundt dere.
  { long: 6.6, go(f) {
    f.all = {
      me: f.hero({ ...HERE, heading: -Math.PI / 2 + 0.1, light: WARM }), kiki: f.hero({ ...at(-0.44, 0.24), heading: Math.PI / 2 + 0.1, who: KIKI, light: WARM }),
      bo: f.hero({ ...at(0.5, -2.2), heading: 0, who: BO, light: WARM }), pip: f.hero({ ...at(-2.3, 0.7), heading: Math.PI / 2, who: PIP, light: WARM }),
    };
    f.stand(HERE.x - 0.22, HERE.z + 1.75, at(-0.24, 0), -0.08);
    f.raise(f.floor + 0.72);
  }, play(f, t, delta) {
    const { me, kiki, bo, pip } = f.all;
    if (!me || !kiki) return;
    const squeeze = 0.015 * Math.sin(t * 2.2);
    kiki.chimp.closed = t > 0.8;
    me.chimp.closed = t > 1.6 && t < 5.6;
    const around = (h, who, s, y) => who.at(s * 0.16, y, -0.16 + squeeze);
    kiki.pose(delta, { high: 0.03 + breathe(t, 1), nod: V(0.12, 0.5, 0.2), mood: 'cosy', hands: { L: around(kiki, me, -1, 0.5), R: around(kiki, me, 1, 0.42) } });
    me.pose(delta, { high: breathe(t, 0), nod: V(0.12, 0.45, 0.2), mood: 'cosy', hands: { L: around(me, kiki, -1, 0.4), R: around(me, kiki, 1, 0.48) } });
    const come = smooth(t, 2, 3.4);
    bo.chimp.z = HERE.z - 2.2 + 1.45 * come;
    bo.to = me.at(0, 0.7, 0);
    bo.pose(delta, { moving: come > 0 && come < 1, mood: 'happy', hands: come > 0.9 ? { L: me.at(0.1, 0.62, -0.1), R: kiki.at(0.16, 0.6, -0.05) } : null });
    const hop = smooth(t, 2.6, 3.9);
    Object.assign(pip.chimp, { x: HERE.x - 2.3 + 1.42 * hop, z: HERE.z + 0.7 - 0.4 * hop });
    pip.to = kiki.at(0, 0.7, 0);
    pip.pose(delta, { moving: hop > 0 && hop < 1, mood: 'laugh', hands: hop > 0.95 ? { L: kiki.at(-0.1, 0.4, -0.18), R: pip.at(-0.2, 0.5, 0.35) } : null });
    if (f.at(1.2)) f.think('“You found me!”', 2.2);
    if (f.at(3.6)) f.hear('sjimp-glad', pip.chimp, 0.8, 5);
    if (f.at(3.4)) f.game.shudder?.(0.2, 500);
  } },
  // Pip er den som ser det. Radioen fanger opp noe som ikke skal være der, og alt blir stille.
  { long: 5, go(f) {
    f.pip = f.hero({ ...at(0.2, -1.3), heading: 0.25, who: PIP, light: WARM });
    f.radio = keepsake('radio', 0.8);
    f.radio.position.set(HERE.x + 0.45, f.floor + 0.02, HERE.z - 0.92);
    f.radio.rotation.y = -0.2;
    f.game.world.group.add(f.radio);
    f.noise = f.game.sound.hold('skurr', f.radio.position.toArray(), { reach: 4 });
    f.stand(HERE.x + 0.45, HERE.z + 0.12, at(0.28, -1.3), 0.02);
    f.raise(f.floor + 0.52);
  }, play(f, t, delta) {
    const { pip } = f;
    f.noise.set({ level: t < 2.2 ? 0.25 + 0.2 * t : 0 });
    if (f.at(2.2)) f.tone.still(3.4);
    if (!pip) return;
    pip.to = t < 1.7 ? f.radio.position : V(pip.x - 1.4, f.floor + 5, pip.z + 4);
    pip.pose(delta, { high: breathe(t, 2), mood: t < 1.7 ? 'calm' : 'scared', hands: { L: pip.at(0.2, 0.3, 0.32), R: t < 1.9 ? pip.at(-0.2, 0.28, 0.22) : pip.at(-0.17, 0.62, 0.2) } });
    if (f.at(2.7)) f.think('“None of this\nis real.”', 2.1);
  }, end(f) { f.noise?.stop(); f.radio?.removeFromParent(); } },
  // Himmelen går i stykker over dere.
  { long: 5.6, go(f) {
    f.all = huddle(f, WARM);
    each(f, (h) => { h.to = V(HERE.x - 1, f.floor + 14, HERE.z - 16); });
    f.stand(HERE.x + 0.3, HERE.z + 3.1, at(0.2, 0), 0.26);
    f.raise(f.floor + 0.62);
  }, play(f, t, delta) {
    if (f.at(0.7)) { f.illusion.drop(SKY); f.tone.brass(1); f.game.sound.once('feltav'); f.game.shudder?.(0.8, 700); }
    f.tones = { drone: smooth(t, 0.7, 2), rise: 0.3 * smooth(t, 2, 5) };
    each(f, (h, _, i) => h.pose(delta, { high: breathe(t, i), mood: t > 0.9 ? 'horror' : 'scared' }));
  } },
  // Så murene. Bak dem står alle stedene du har vært.
  { long: 7, still: true, go(f) {
    f.all = huddle(f, COLD);
    f.illusion.drop(SKY);
    f.stand(HERE.x + 1.2, HERE.z + 7.5, at(0, -4), 0.05);
    f.raise(f.floor + 1.9);
  }, play(f, t, delta) {
    glide(f, V(-0.1, 0, -1), delta, 0.08);
    if (f.at(0.5)) { f.illusion.drop(WALLS); f.sets.show(); f.game.sound.once('ras'); f.game.shudder?.(0.5, 900); }
    f.tones = { drone: 1, rise: 0.4 };
    each(f, (h, _, i) => { h.to = V(HERE.x + 12 * Math.sin(t * 0.7 + 0.3 * i), f.floor + 4, HERE.z - 20); h.pose(delta, { high: breathe(t, i), mood: 'scared' }); });
    if (f.at(3.9)) f.think('It was all a stage.', 2.4);
  } },
  // Gulvet under dere, og de som har sett på.
  { long: 6.4, go(f) {
    f.all = huddle(f, COLD);
    f.illusion.drop(SKY);
    f.illusion.drop(WALLS);
    f.sets.show();
    f.giants.show();
    f.stand(HERE.x + 0.4, HERE.z + 6.4, at(0, -4), 0.2);
    f.raise(f.floor + 0.9);
  }, play(f, t, delta) {
    if (f.at(0.3)) { f.illusion.drop(GROUND); f.game.sound.once('feltav'); }
    if (f.at(1.4)) { f.game.flat?.('uhyre', 1); f.game.shudder?.(1, 1200); }
    f.tones = { drone: 1, rise: 0.4 + 0.5 * smooth(t, 1, 6), pulse: 1.2 + 0.2 * t };
    f.lean(delta, smooth(t, 1.2, 4.4), 0.25 * smooth(t, 3.6, 6.4));
    each(f, (h, name, i) => {
      h.to = V(HERE.x + (i - 1.5) * 5, f.floor + 13, HERE.z - 14);
      const back = name === 'bo' ? 0 : 0.5 * smooth(t, 3, 5);
      h.chimp.z = h.z + back;
      h.pose(delta, { high: breathe(t, i), moving: back > 0 && back < 0.5, mood: name === 'bo' && t > 3 ? 'brave' : 'horror', hands: name === 'bo' && t > 3 ? { L: h.at(0.62, 0.7, 0.2), R: h.at(-0.62, 0.7, 0.2) } : null });
    });
    if (f.at(4)) { f.hear('sjimp-rop', f.all.bo?.chimp ?? HERE, 1.4, 9); f.think('“RUN! To the ship!”', 2); }
  } },
  // En hånd, og så ingenting.
  { long: 3, go(f) {
    f.illusion.drop(SKY);
    f.illusion.drop(WALLS);
    f.illusion.drop(GROUND);
    f.sets.show();
    f.giants.show();
    f.stand(HERE.x, HERE.z, at(0, -5), 0.42);
    f.raise(f.floor + 0.8);
  }, play(f, t, delta) {
    f.tones = { drone: 1, rise: 1, pulse: 3 };
    f.lean(delta, 1, 0.3 + 0.7 * smooth(t, 0, 2.6) ** 1.5);
    if (f.at(0.3)) f.game.shudder?.(1, 2300);
    f.dip = smooth(t, 2.35, 2.5);
    if (f.at(2.5)) f.tone.cut();
  } },
];

export class IllusionFilm extends Cuts {
  // group er det som hører til banen, og done kalles i mørket.
  constructor(game, group, done) {
    super(game, SHOTS, done);
    this.illusion = game.world.arena.illusion;
    this.floor = game.bane.groundAt(HERE.x, HERE.z);
    this.tone = new FilmSound(game.sound);
    this.stage = new THREE.Group();
    group.add(this.stage);
    this.sets = new Backdrops(this.stage);
    this.giants = new Giants(this.stage, game, 3);
    this.hid = [...game.quest.friends.mates.map((m) => m.chimp.root), game.quest.fight?.max?.root].filter((o) => o?.visible);
    for (const o of this.hid) o.visible = false; // de er med i bildene i stedet
    game.sound.prepare('sjimp-glad', 'kroppsfall', 'skurr', 'feltav', 'ras', 'spak', 'sjimp-rop');
  }

  get mood() { return { tension: 0.2, hunted: false }; }

  // Kjempene reiser seg bak kulissene og bøyer seg inn over dere. near er hvor nær den midterste er, fra 0 til 1.
  lean(delta, up, near) {
    const { floor } = this;
    this.giants.update(delta, (i) => {
      const a = Math.PI + [0, 0.62, -0.66][i];
      const far = i ? 25 : 25 - 11 * near;
      return { x: HERE.x + far * Math.sin(a), z: HERE.z + far * Math.cos(a), y: floor - 22 * (1 - up) - (i ? 0 : 3 * near), size: 10, lean: 0.35 + (i ? 0.15 : 0.55) * near, to: HERE, reach: i ? 0.4 : near };
    });
  }

  play(delta) {
    super.play(delta);
    this.sets.update(delta, this.game);
    this.tone.update(delta, this.tones);
  }

  dispose() {
    if (this.over) return;
    super.dispose();
    this.tone.dispose();
    this.sets.dispose();
    this.giants.dispose();
    this.stage.removeFromParent();
    this.stage.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
    for (const o of this.hid) o.visible = true;
  }
}
