// Når arenaen er vunnet, og dere fire er sammen igjen. Klemmen kom da Kiki ble fri, se kikifri.js.
// Nå ser Pip det de andre ikke har sett: lyset på himmelen blinker. Himmelen, murene og sanden forsvinner etter tur, se illusjon.js,
// og bak står øya du kom fra, som kulisse. Taket er åpent, og de som har sett på hele tiden, bøyer seg inn og griper etter dere. Filmen slutter i hånda.
import { formOf } from '../monstre/livsform.js';
import * as THREE from 'three';
import { FRIENDS } from './apeliv.js';
import { Giants } from './arrest.js';
import { FilmSound, glide } from './filmspraak.js';
import * as look from './flater.js';
import { evenLight } from './helt.js';
import { GROUND, SKY, WALLS } from './illusjon.js';
import { Cuts } from './klipp.js';
import { Backdrops } from './kulisser.js';
import { keepsake } from './pynt.js';
import { loadGuards } from './vakter.js';
import { Figure } from '../monstre/figur.js';

const [BO, KIKI, PIP] = FRIENDS;
const HERE = { x: 33, z: 40.5 };          // der dere står, på sanden foran dammen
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
const out = (side, on) => ({ x: HERE.x - 6 + on, z: HERE.z + side }); // veien dere flykter: bort langs sanden, foran dammen
const each = (f, see) => Object.entries(f.all).forEach(([name, h], i) => { if (h) see(h, name, i); });
const breathe = (t, i) => 0.012 * Math.sin(1.6 * t + 1.9 * i);

const SHOTS = [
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
    if (f.at(2.2)) { f.broken = true; f.tone.still(3.4, 'room'); } // musikken går over i den til UFO-en
    if (!pip) return;
    pip.to = t < 1.7 ? f.radio.position : V(pip.x - 1.4, f.floor + 5, pip.z + 4);
    pip.pose(delta, { high: breathe(t, 2), mood: t < 1.7 ? 'calm' : 'scared', hands: { L: pip.at(0.2, 0.3, 0.32), R: t < 1.9 ? pip.at(-0.2, 0.28, 0.22) : pip.at(-0.17, 0.62, 0.2) } });
    if (f.at(2.7)) f.think('“I broke their machine.\nNone of this is real!”', 2.2);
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
  // Så murene. Bak dem står øya du kom fra, malt på et lerret.
  { long: 5.6, still: true, go(f) {
    f.all = huddle(f, COLD);
    f.illusion.drop(SKY);
    f.stand(HERE.x + 1.2, HERE.z + 7.5, at(0, -4), 0.05);
    f.raise(f.floor + 1.9);
  }, play(f, t, delta) {
    glide(f, V(-0.1, 0, -1), delta, 0.08);
    if (f.at(0.5)) { f.illusion.drop(WALLS); f.sets.show(); f.game.sound.once('ras'); f.game.shudder?.(0.5, 900); }
    f.tones = { drone: 1, rise: 0.4 };
    each(f, (h, _, i) => { h.to = V(HERE.x + 12 * Math.sin(t * 0.7 + 0.3 * i), f.floor + 4, HERE.z - 20); h.pose(delta, { high: breathe(t, i), mood: 'scared' }); });
    if (f.at(2.4)) f.think('“That is the island!\nIt was painted?!”', 1.6);
    if (f.at(4.1)) f.think('“They were watching.”', 1.5);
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
    if (f.at(0.9)) f.think('“The whole time?”', 1.9);
    if (f.at(4)) { f.hear('sjimp-rop', f.all.bo?.chimp ?? HERE, 1.4, 9); f.think('“RUN! Follow me!”', 2); }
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
    if (f.at(2.5)) f.tone.still(0.8);
  } },
  // Hånda griper bare sand. Dere løper for livet rett mot kameraet, og den slår ned bak dere.
  { long: 4.4, still: true, go(f) {
    broken(f);
    f.behind = -Math.PI / 2;
    f.runs = runners(f, 0.5, FLEES);
    const eye = out(0.2, 4.4);
    f.stand(eye.x, eye.z, out(0.2, 0), 0.03);
    f.raise(f.floor + 0.8);
    f.moves(0, 0, -FLEES);
  }, play(f, t, delta) {
    f.tones = { drone: 1, rise: 0.6 + 0.3 * smooth(t, 2, 4), pulse: 3 };
    f.lean(delta, 1, 0.55 + 0.45 * smooth(t, 1, 1.7) - 0.3 * smooth(t, 2.6, 4));
    run(f, t, delta);
    f.claws(t, delta, [[1.1, 0, -0.7], [2.3, 1, 1.1], [3.5, 0, -0.4]], 0.75);
    for (const s of [1.1, 2.3, 3.5]) if (f.at(s)) { f.game.sound.once('ras'); f.game.shudder?.(1, 500); }
    if (f.at(0.5)) f.hear('sjimp-skrik', f.runs[0]?.chimp ?? HERE, 1.2, 9);
  } },
  // Sett bakfra: fire små aper, og en åpning med lys. Så er dere ute.
  { long: 3.8, still: true, go(f) {
    broken(f);
    f.behind = -Math.PI / 2;
    f.runs = runners(f, 11.5, FLEES);
    f.gap.visible = true;
    const eye = out(0.1, 9);
    f.stand(eye.x, eye.z, out(0.1, 20), 0.04);
    f.raise(f.floor + 1.1);
    f.moves(0, 0, 1.4);
  }, play(f, t, delta) {
    f.tones = { drone: 0.9 * (1 - smooth(t, 2.6, 3.6)), pulse: 3 };
    f.lean(delta, 1, 0.2);
    run(f, t, delta);
    f.claws(t, delta, [[1.2, 0, 2.6], [2.5, 1, 3.6]], 1.25);
    for (const s of [1.2, 2.5]) if (f.at(s)) { f.game.sound.once('ras'); f.game.shudder?.(1, 500); }
    if (f.at(0.6)) f.think('“We are out! GO!”', 1.8);
    if (f.at(3.7)) f.tone.cut();
  } },
];

const BIG = 7;     // så mange ganger større enn en vakt er hendene
const FLEES = 2.7; // meter i sekundet

// Alt er i stykker, og de store står over dere.
function broken(f) {
  for (const part of [SKY, WALLS, GROUND]) f.illusion.drop(part);
  f.sets.show();
  f.giants.show();
}

// De fire på vei ut, mot den kanten kameraet kommer fra. Kiki er først, og Bo er bakerst og passer på.
function runners(f, ahead, pace) {
  return [[0, 0.5, null], [-0.75, 1, KIKI], [0.8, -0.35, BO], [-1.5, -0.1, PIP]].map(([x, z, who], i) => {
    const h = f.hero({ ...out(x, z + ahead), heading: Math.PI / 2, who, light: COLD });
    return h && Object.assign(h, { pace: pace * [1, 1.03, 0.98, 1.01][i], step: [11, 12.5, 9, 15][i] });
  });
}

function run(f, t, delta) {
  for (const [i, h] of f.runs.entries()) {
    if (!h) continue;
    const bounce = Math.abs(Math.sin(t * h.step * 0.5 + i));
    Object.assign(h.chimp, { x: h.x + h.pace * t, z: h.z + 0.06 * Math.sin(t * h.step * 0.5 + i) });
    const back = t > 0.9 + 0.5 * i && t < 1.5 + 0.5 * i; // de ser seg tilbake etter tur
    h.to = back ? h.at(i % 2 ? 1.5 : -1.5, 1.2, 0.4) : h.at(0, 0.7, 5);
    h.pose(delta * 1.7, { moving: true, high: 0.09 * bounce, roll: 0.09 * Math.sin(t * h.step * 0.5 + i), mood: i === 2 ? 'brave' : back ? 'horror' : 'scared' });
  }
}

// Trekantene til venstre arm, resten er borte. Filen deles, så dette er en egen kopi.
function armOf({ geometry, skeleton }) {
  const mine = new Set(skeleton.bones.flatMap((b, i) => (['OverarmL', 'UnderarmL', 'HåndL', 'TuppL'].includes(b.name) ? [i] : [])));
  const { skinIndex, skinWeight } = geometry.attributes;
  const held = (v) => { let sum = 0; for (let k = 0; k < 4; k++) if (mine.has(skinIndex.getComponent(v, k))) sum += skinWeight.getComponent(v, k); return sum > 0.5; };
  const g = geometry.clone();
  const at = geometry.index;
  const left = [];
  for (let i = 0; i < at.count; i += 3) { const t = [at.getX(i), at.getX(i + 1), at.getX(i + 2)]; if (t.some(held)) left.push(...t); }
  g.setIndex(left);
  return g;
}

// Bøyer et ledd om aksen på tvers av veien dere løper. Pluss er framover.
function bends(bone, angle) {
  if (!bone) return;
  bone.parent.getWorldQuaternion(turned).invert();
  bone.quaternion.premultiply(bent.setFromAxisAngle(across.set(0, 0, 1).applyQuaternion(turned), angle));
  bone.updateWorldMatrix(false, true);
}
const [turned, bent, across] = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Vector3()];
const mix = THREE.MathUtils.lerp;

const TAPED = 25.6; // så mange sekunder er tatt opp. Flukten etterpå vises levende

export class IllusionFilm extends Cuts {
  // group er det som hører til banen, og done kalles i mørket.
  constructor(game, group, done) {
    super(game, SHOTS, done); // opptaket i opptak/illusjon.webm viser den gamle utgaven. Et nytt settes inn igjen med { reel, until: TAPED }
    this.illusion = game.world.arena.illusion;
    this.floor = game.bane.groundAt(HERE.x, HERE.z);
    this.tone = new FilmSound(game.sound);
    Object.assign(this, { broken: false, turned: 0 }); // broken er sann fra Pip ser at ingenting er ekte
    for (const theme of ['ufo', 'flukt']) game.sound.score?.heart?.(theme); // flukten er neste film, og den skal begynne med en gang
    this.stage = new THREE.Group();
    group.add(this.stage);
    this.sets = new Backdrops(this.stage);
    this.giants = new Giants(this.stage, game, 3);
    loadGuards().then(({ f }) => this.arms(f)).catch((error) => console.error(error));
    // Åpningen dere løper mot: hvitt lys på den andre siden av hangaren.
    this.gap = look.billboards([{ place: [HERE.x + 19, this.floor + 2.2, HERE.z, 0], size: [5, 6], tint: [1.5, 1.7, 1.7, 1] }, { place: [HERE.x + 18.5, this.floor + 2.2, HERE.z, 0], size: [18, 14], tint: [0.4, 0.8, 0.85, 1] }], look.halo());
    this.gap.visible = false;
    this.stage.add(this.gap);
    this.hid = [...game.quest.friends.mates.map((m) => m.chimp.root), game.quest.fight?.max?.root].filter((o) => o?.visible);
    for (const o of this.hid) o.visible = false; // de er med i bildene i stedet
    game.sound.prepare('skurr', 'feltav', 'ras', 'spak', 'sjimp-rop');
  }

  // Seieren spiller til Pip ser det. Så er det musikken til dem som sto bak hele tiden, og den stiger til hånden er over dere.
  get mood() { return !this.broken ? { tension: 0.2, hunted: false } : { tension: 0.6 * smooth(this.turned, 6, 18), hunted: false, theme: 'ufo', turns: true }; }

  // Kjempene reiser seg bak kulissene og bøyer seg inn over dere. near er hvor nær den midterste er, fra 0 til 1.
  lean(delta, up, near) {
    const { floor } = this;
    this.giants.update(delta, (i) => {
      const a = (this.behind ?? Math.PI) + [0, 0.62, -0.66][i];
      const far = i ? 25 : 25 - 11 * near;
      return { x: HERE.x + far * Math.sin(a), z: HERE.z + far * Math.cos(a), y: floor - 22 * (1 - up) - (i ? 0 : 3 * near), size: 10, lean: 0.35 + (i ? 0.15 : 0.55) * near, to: HERE, reach: i ? 0.4 : near };
    });
  }

  // To store hender til flukten. De store selv har bare hode og tentakler, så armene er en vakts, mange ganger så stor.
  arms(file) {
    if (this.over) return;
    this.reach = [0, 1].map(() => {
      const figure = new Figure(file, COLD, { own: true, form: formOf('vakt') });
      figure.uniforms.uSkin.value = 0.6;
      figure.uniforms.uAura?.value.set(0.012, 0.016, 0.016);
      // Bare armen. Med kroppen på så du mest frakken og beina, og ingen skjønte at det var en hånd.
      for (const m of figure.meshes) { m.visible = m.name === 'Kropp'; if (m.visible) m.geometry = m.geometry.index ? armOf(m) : m.geometry; }
      figure.root.scale.setScalar(BIG);
      figure.root.visible = false;
      figure.spot = V(HERE.x, this.floor, HERE.z); // roten er langt unna hånden
      this.stage.add(figure.root);
      return figure;
    });
  }

  // De to hendene leter etter dere mens dere løper: de kommer ned, famler fra side til side, griper etter den bakerste, lukker seg rundt ingenting, og leter videre (Peder 31.12.2026).
  // slams er når den griper, hvilken hånd det er, og hvor langt til siden.
  claws(t, delta, slams, tilt) {
    const { runs, floor } = this;
    const last = Math.min(...runs.filter(Boolean).map((h) => h.chimp.x));
    this.reach?.forEach((figure, who) => {
      const own = slams.filter((s) => s[1] === who);
      const [when, , side] = own.find((s) => t < s[0] + 0.9) ?? own.at(-1);
      const k = t - when;
      const { root, bones } = figure;
      const down = smooth(k, -0.24, 0) * (1 - smooth(k, 0.3, 0.8));
      const here = smooth(t, own[0][0] - 1.3, own[0][0] - 0.75); // første gang kommer den langt ovenfra
      const shut = smooth(k, -0.06, 0.12) * (1 - smooth(k, 0.55, 0.95));
      const gropes = 1 - smooth(k, -0.4, -0.15) + smooth(k, 0.7, 1.1);
      root.visible = true;
      figure.play('Stå', { speed: 0.4 });
      figure.update(delta, this.game.head); // bare move() ga dem aldri lys, og da var de helt svarte
      root.position.set(0, 0, 0);
      root.rotation.set(tilt, Math.PI / 2, 0, 'YXZ'); // de lener seg inn ovenfra
      for (const name of ['OverarmL', 'UnderarmL']) bones[name]?.rotateX(-0.35 * (1 - down));
      root.updateWorldMatrix(true, true);
      // Hånda er åpen med fingrene framover når den leter, og knytter seg når den griper.
      bends(bones.HåndL, mix(0.55 + 0.25 * Math.sin(t * 5 + 2 * who) * gropes, -0.25, shut));
      bends(bones.TuppL, mix(0.35 + 0.3 * Math.sin(t * 7 + who) * gropes, -1.5, shut));
      const palm = (bones.TuppL ?? bones.HåndL).getWorldPosition(V());
      root.position.set(last - 0.95 - 0.9 * (1 - down), floor + 0.45 + 1.5 * (1 - down) + 3.5 * (1 - here) + 0.35 * shut * (1 - down), HERE.z + side + 0.85 * gropes * Math.sin(t * 4.2 + 1.5 * who)).sub(palm);
    });
  }

  play(delta) {
    super.play(delta);
    this.sets.update(delta, this.game);
    this.tone.update(delta, this.tones);
    if (this.broken) this.turned += delta;
  }

  dispose() {
    if (this.over) return;
    super.dispose();
    this.tone.dispose();
    this.sets.dispose();
    this.giants.dispose();
    for (const figure of this.reach ?? []) { for (const m of figure.meshes) if (m.visible) m.geometry.dispose(); figure.dispose(); }
    this.stage.removeFromParent();
    this.stage.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
    for (const o of this.hid) o.visible = true;
  }
}
