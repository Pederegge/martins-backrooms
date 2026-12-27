// Slutten: de fire er hjemme, i paviljongen på toppen av trærne, i den samme solnedgangen som da UFO-en kom.
// Pip er ikke redd lenger, Bo gir deg skjerfet sitt, og Kiki gir deg blomsten og legger hodet på skulderen din. Midt i det blir det stille, akkurat som den gangen.
// Alle ser opp, men det er bare et stjerneskudd. Til slutt sitter dere fire på rekke, der det sto en tom plass i det første bildet.
// Scenen startes av villdag.js når dere er kommet hjem, og går rett over i spillet igjen.
import * as THREE from 'three';
import { FRIENDS } from './apeliv.js';
import { evenLight } from './helt.js';
import { glide } from './filmspraak.js';
import { Cuts } from './klipp.js';
import { LastLight } from './kveldslys.js';
import { keepsake, wear } from './pynt.js';
import { SET } from './toppdogn.js';
import { PAVILION } from './toppbygg.js';

const [BO, KIKI, PIP] = FRIENDS;
const FLOOR = PAVILION.high;
const MIDDLE = { x: 55.95, z: 22.97 };       // der du sitter
const flat = Math.hypot(SET[0], SET[2]);
const SUN = { x: SET[0] / flat, z: SET[2] / flat }; // dit dere ser
const FACING = Math.atan2(SUN.x, SUN.z);
const SEATS = { kiki: [-0.74, 0], me: [0, 0], bo: [1.02, 0.05], pip: [1.86, 0.1] }; // så langt til høyre for deg, og så langt fram
const [EVENING, FROM] = [4, 20];           // solnedgangen i HOURS i toppdogn.js, og hvor langt den er kommet. Sola går ned i det siste bildet
const GOLD = evenLight([0.34, 0.24, 0.2], [0.34, 0.24, 0.16], [-0.1, -0.05, -0.02]);
const RIM = evenLight([0.62, 0.42, 0.28], [0.5, 0.34, 0.2], [-0.12, -0.06, -0.02]); // når du ser dem fra siden med sola på
const LEANS = -0.42;                       // så skjevt holder Kiki hodet når det ligger mot skulderen din
const smooth = THREE.MathUtils.smoothstep;
const V = (...a) => new THREE.Vector3(...a);

// Et sted sett fra deg: så langt til høyre, og så langt fram mot sola.
const spot = (right, ahead = 0) => ({ x: MIDDLE.x - SUN.z * right + SUN.x * ahead, z: MIDDLE.z + SUN.x * right + SUN.z * ahead });
const seat = (name) => spot(...SEATS[name]);
const high = (p, y) => V(p.x, FLOOR + y, p.z);

// Øynene dine: hvor de er, hva de ser mot, og hvor høyt over gulvet.
function eyes(f, at, to, y, tilt) { f.stand(at.x, at.z, to, tilt); f.raise(FLOOR + y); }

// En av dem, på plassen sin.
function sits(f, name, light = GOLD, more = {}) {
  const who = { kiki: KIKI, bo: BO, pip: PIP }[name] ?? null;
  const h = f.hero({ ...seat(name), y: FLOOR, heading: FACING, who, light, ...more });
  if (h) h.to = high(spot(0, 40), 5);
  return h;
}

// Alle på rekke. gifts er sant når du har fått skjerfet, og blomst når du har fått blomsten.
function row(f, light, names, { scarf = false, flower = false } = {}) {
  const all = Object.fromEntries(names.map((n) => [n, sits(f, n, light)]));
  if (scarf && all.bo) f.gives(all.bo, all.me, 'scarf');
  if (flower && all.kiki) f.gives(all.kiki, all.me, 'flower');
  return all;
}

const breathe = (t, i) => 0.012 * Math.sin(1.5 * t + 1.7 * i);

const SHOTS = [
  // Fire plasser. Tre små rygger mot sola, og en som er åpen.
  { long: 7, still: true, go(f) {
    f.all = row(f, GOLD, ['kiki', 'bo', 'pip']);
    eyes(f, spot(0.4, -3.7), spot(0.45, 0), 1.2, -0.02);
  }, play(f, t, delta) {
    glide(f, V(SUN.x, 0, SUN.z), delta, 0.07);
    const { kiki, bo, pip } = f.all;
    // Kiki ser seg tilbake etter deg, og klapper på plassen ved siden av seg.
    const back = smooth(t, 2.6, 3.4);
    if (kiki) {
      kiki.to = back > 0.5 ? f.game.head : high(spot(-1, 30), 5);
      kiki.chimp.heading = FACING - 1.5 * back;
      const pat = back * Math.max(0, Math.sin((t - 3.4) * 6)) * 0.1;
      kiki.pose(delta, { high: breathe(t, 1), mood: 'happy', hands: back > 0.5 ? { R: kiki.at(-0.15, 0.1 + pat, 0.5) } : null });
    }
    bo?.pose(delta, { high: breathe(t, 0), mood: 'cosy' });
    pip?.pose(delta, { high: breathe(t, 2), mood: 'cosy' });
  } },
  // Pip slår av radioen. Det er ingen å lytte etter lenger.
  { long: 5, go(f) {
    const at = seat('pip');
    f.pip = sits(f, 'pip', RIM, { heading: FACING + Math.PI + 0.5 });
    f.bo = sits(f, 'bo', RIM);
    f.radio = keepsake('radio', 0.9);
    const by = spot(SEATS.pip[0] + 0.42, 0.0);
    f.radio.position.set(by.x, FLOOR, by.z);
    f.radio.rotation.y = FACING + Math.PI + 0.3;
    f.game.world.group.add(f.radio);
    f.noise = f.game.sound.hold('skurr', [by.x, FLOOR + 0.2, by.z], { reach: 3 });
    eyes(f, spot(SEATS.pip[0] + 0.2, -1.25), at, 0.62, -0.06);
  }, play(f, t, delta) {
    const { pip, bo } = f;
    f.noise.set({ level: t < 1.3 ? 0.35 : 0 });
    if (f.at(1.3)) f.hear('ping', f.radio.position, 0.5, 4);
    bo?.pose(delta, { high: breathe(t, 0), mood: 'cosy' });
    if (pip) {
      const press = smooth(t, 0.4, 1.2) * (1 - smooth(t, 1.5, 2.1));
      const knob = f.radio.position.clone().setY(FLOOR + 0.24);
      pip.to = t < 1.7 ? knob : V(f.game.head.x - 0.2, f.game.head.y, f.game.head.z);
      const near = pip.at(0.2, 0.32, 0.2).lerp(knob, press);
      pip.pose(delta, { high: breathe(t, 2), mood: t < 1.7 ? 'calm' : 'happy', hands: { L: near, R: pip.at(-0.2, 0.3, 0.2) } });
    }
    if (f.at(2.2)) f.think('“I’m not scared\nanymore.”', 2.4);
  }, end(f) { f.noise?.stop(); f.radio?.removeFromParent(); } },
  // Bo legger skjerfet sitt om halsen din.
  { long: 5, go(f) {
    f.all = row(f, RIM, ['me', 'bo']);
    const { me, bo } = f.all;
    if (me && bo) { f.scarf = f.worn(me, 'scarf'); f.scarf.visible = false; f.his = bo.chimp.worn; }
    eyes(f, spot(0.45, 2.05), spot(0.5, 0), 0.82, -0.1);
  }, play(f, t, delta) {
    const { me, bo } = f.all;
    if (!me || !bo) return;
    const over = smooth(t, 0.9, 2.1);
    const rest = smooth(t, 2.6, 3.3);
    bo.chimp.heading = FACING + 0.75 * smooth(t, 0.2, 0.9);
    me.chimp.heading = FACING - 0.55 * smooth(t, 0.5, 1.2);
    me.to = bo.at(0, 0.8, 0);
    bo.to = me.at(0, 0.7, 0);
    if (over >= 0.98) { f.scarf.visible = true; f.his.visible = false; }
    const neck = me.at(0, 0.5, 0.04);
    const from = bo.at(0.16, 0.66, 0.3);
    const hand = (up) => from.clone().lerp(neck, over * 0.8).add(V(0, up + 0.14 * Math.sin(Math.PI * over), 0));
    const lean = me.at(-0.3, 0.44, -0.02);
    bo.pose(delta, { high: breathe(t, 0), mood: 'happy', hands: { L: hand(0.02).lerp(lean, rest), R: hand(-0.05).lerp(bo.at(-0.3, 0.2, 0.3), rest) } });
    me.pose(delta, { high: breathe(t, 3), mood: t < 1.8 ? 'calm' : 'happy' });
    if (f.at(1.6)) f.hear('blader', me.chimp, 0.5, 3);
    if (f.at(2.4)) f.think('“I knew you\nwould come.”', 2.3);
  } },
  // Så blir det helt stille, slik det ble den gangen. Alle ser opp.
  { long: 5, go(f) {
    f.all = row(f, GOLD, ['kiki', 'me', 'bo', 'pip'], { scarf: true });
    eyes(f, spot(0.6, -2.5), spot(0.5, 0), 0.72, 0.24);
  }, play(f, t, delta) {
    const names = ['kiki', 'me', 'bo', 'pip'];
    const sky = high(spot(-2, 14), 13);
    const laugh = t > 3;
    for (const [i, n] of names.entries()) {
      const h = f.all[n];
      if (!h) continue;
      const up = t > 0.7 + 0.12 * i && !laugh;
      h.to = up ? sky : laugh ? (i % 2 ? f.all[names[i - 1]] : f.all[names[i + 1]])?.at(0, 0.7, 0) : high(spot(0, 40), 5);
      const hop = laugh ? 0.07 * Math.abs(Math.sin((t - 3) * 7 + i)) * (1 - smooth(t, 4.2, 5)) : 0;
      h.pose(delta, { high: breathe(t, i) + hop, mood: up ? (t < 1.6 ? 'horror' : 'calm') : laugh ? 'laugh' : 'cosy' });
    }
    if (f.at(3.1)) f.hear('sjimp-glad', seat('kiki'), 0.9, 5);
    if (f.at(3.4)) f.hear('sjimp-glad', seat('pip'), 0.7, 5);
  } },
  // Dine egne øyne. Kiki har spart noe til deg.
  { long: 13, go(f) {
    const at = spot(-0.62, 0.72);
    f.kiki = f.hero({ ...at, y: FLOOR, heading: Math.atan2(MIDDLE.x - at.x, MIDDLE.z - at.z), who: KIKI, light: RIM });
    f.flower = f.kiki?.chimp.worn;
    eyes(f, MIDDLE, spot(-0.34, 1), 0.86, -0.1);
  }, play(f, t, delta) {
    const { kiki, flower, game } = f;
    if (!kiki) return;
    const [take, gives, leans] = [smooth(t, 1, 1.8), smooth(t, 2, 3.2), smooth(t, 6.6, 8.6)];
    // Først rekker hun deg blomsten fra håret. Så setter hun seg inntil deg.
    const side = spot(-0.62 + 0.04 * leans, 0.72 - 0.12 * leans);
    Object.assign(kiki.chimp, { x: side.x, z: side.z });
    const you = Math.atan2(MIDDLE.x - side.x, MIDDLE.z - side.z);
    kiki.chimp.heading = you + 0.45 * leans * Math.atan2(Math.sin(FACING - you), Math.cos(FACING - you)); // så du ser ansiktet hennes fra siden
    kiki.to = leans > 0.4 ? high(spot(1.4, 1.5), 0.55) : game.head;
    const ear = kiki.at(0.22, 0.86, 0.12);
    const out = kiki.at(0.06, 0.5, 0.5);
    const palm = kiki.at(0.2, 0.3, 0.2).lerp(ear, take).lerp(out, gives);
    kiki.pose(delta, { high: breathe(t, 1), roll: (LEANS + 0.1) * leans, mood: t < 2 ? 'happy' : 'cosy', hands: { L: palm.clone().lerp(kiki.at(0.2, 0.2, 0.3), smooth(t, 5, 6)), R: kiki.at(-0.16, 0.25, 0.25) } });
    kiki.chimp.closed = t > 9.2;
    if (flower && t > 1.8) {
      if (flower.parent !== game.world.group) game.world.group.attach(flower);
      // Og så ligger den på plankene foran deg.
      const mine = high(spot(0.3, 1.5), 0.06);
      flower.position.copy(palm.clone().add(V(0, 0.07, 0)).lerp(mine, smooth(t, 4.4, 5.6)));
      flower.rotation.set(-0.35 - 0.75 * smooth(t, 4.4, 5.6), FACING + Math.PI + 0.35 - 0.2 * smooth(t, 4.4, 5.6), 0.2); // så du ser rett inn i den
      if (f.at(5)) game.shudder?.(0.35, 120);
    }
    if (f.at(1)) f.hear('sjimp-klynk2', kiki.chimp, 0.6, 3);
    if (f.at(3.2)) f.think('“You came for me.”', 2.6);
    if (f.at(8.4)) game.shudder?.(0.2, 500);
  }, end(f) { f.flower?.removeFromParent(); f.flower?.material.dispose(); } },
  // Det første bildet igjen. Nå er plassen din ikke tom lenger.
  { long: 10, still: true, go(f) {
    f.all = row(f, GOLD, ['kiki', 'me', 'bo', 'pip'], { scarf: true, flower: true });
    const { kiki, me } = f.all;
    if (kiki) { const p = spot(-0.5, 0); Object.assign(kiki, p); Object.assign(kiki.chimp, p); }
    if (me) me.to = null;
    eyes(f, spot(0.4, -3.7), spot(0.45, 0), 1.2, -0.02);
  }, play(f, t, delta) {
    glide(f, V(SUN.x, 0, SUN.z), delta, 0.06);
    for (const [i, h] of Object.values(f.all).entries()) h?.pose(delta, { high: breathe(t, i), roll: h === f.all.kiki ? LEANS : 0, mood: 'cosy' });
    if (f.at(5.2)) f.think('Home.', 2.6);
  } },
];

export class FullCircle extends Cuts {
  // scene er den store jungelen, se villdag.js. done kalles i mørket når den er slutt.
  constructor(game, scene, done) {
    super(game, SHOTS, done);
    Object.assign(this, { scene, extra: [] });
    game.sound.prepare('sjimp-glad', 'sjimp-klynk2', 'blader', 'ping', 'skurr');
    scene.top.jump(EVENING, FROM);
    scene.top.hold(false);
    this.light = new LastLight(game, scene.top.both); // sola, stjerneskuddet, stillheten og melodien
  }

  play(delta) {
    super.play(delta);
    this.scene.top.tick(delta); // sola går ned mens dere ser på
    this.light.update(delta, this.time);
    this.light.sound(this.time);
  }

  get mood() { return { tension: 0, heat: 1, hunted: false, theme: 'tretopp' }; }

  // Noe du har fått av en venn, slik du har det på deg.
  worn(me, kind) { const mesh = wear(me.chimp, kind); this.extra.push(mesh); return mesh; }

  gives(from, me, kind) { if (from.chimp.worn) from.chimp.worn.visible = false; if (me) this.worn(me, kind); }

  clean() { super.clean(); for (const m of this.extra.splice(0)) m.material.dispose(); }

  dispose() { super.dispose(); this.light.dispose(); this.scene.top.hold(true); }
}
