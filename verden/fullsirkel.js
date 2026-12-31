// Slutten: de fire er hjemme, i paviljongen på toppen av trærne, i den samme solnedgangen som da UFO-en kom.
// Bo og Pip slår hendene sammen, Bo gir deg skjerfet sitt, og Kiki gir deg blomsten og legger hodet på skulderen din. Midt i det blir det stille, akkurat som den gangen.
// Alle ser opp, men det er bare et stjerneskudd. Til slutt sitter dere fire på rekke, der det sto en tom plass i det første bildet. Bak dere blinker den lille lampa på gongen.
// Scenen startes av villdag.js når dere er kommet hjem, og går rett over i spillet igjen.
import * as THREE from 'three';
import { LONG, STILL, Suite, framed } from '../monstre/produsent.js';
import { FRIENDS } from './apeliv.js';
import { evenLight } from './helt.js';
import { glide } from './filmspraak.js';
import { Cuts } from './klipp.js';
import { LastLight } from './kveldslys.js';
import { load } from './lyd.js';
import { wear } from './pynt.js';
import { FACING, MIDDLE, SEATS, SOFT, SUN, seat, spot } from './sitteplass.js';
import { DECKS } from './toppkart.js';

const [BO, KIKI, PIP] = FRIENDS;
const FLOOR = DECKS[4][4];
const [EVENING, FROM] = [4, 20];           // solnedgangen i HOURS i toppdogn.js, og hvor langt den er kommet. Sola går ned i det siste bildet
const GOLD = evenLight([0.34, 0.24, 0.2], [0.34, 0.24, 0.16], [-0.1, -0.05, -0.02]);
const RIM = evenLight([0.62, 0.42, 0.28], [0.5, 0.34, 0.2], [-0.12, -0.06, -0.02]); // når du ser dem fra siden med sola på
const LEANS = -0.42;                       // så skjevt holder Kiki hodet når det ligger mot skulderen din
const smooth = THREE.MathUtils.smoothstep;
const V = (...a) => new THREE.Vector3(...a);

const high = (p, y) => V(p.x, FLOOR + y, p.z);

// Øynene dine: hvor de er, hva de ser mot, og hvor høyt over gulvet.
function eyes(f, at, to, y, tilt) { f.stand(at.x, at.z, to, tilt); f.raise(FLOOR + y); }

// En av dem, på plassen sin.
function sits(f, name, light = GOLD, more = {}) {
  const who = { kiki: KIKI, bo: BO, pip: PIP }[name] ?? null;
  const h = f.hero({ ...seat(name), y: FLOOR + SOFT, heading: FACING, who, light, ...more });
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

const PAIR = 0.4; // Bo og Pip er litt snudd mot hverandre

const breathe = (t, i) => 0.012 * Math.sin(1.5 * t + 1.7 * i);

// Et helt annet sted sitter noen og ser på det samme som deg. Bare hånden på armlenet vises, se monstre/produsent.js. Ingen sier hvem det er.
// Rommet står langt over jungelen mens det varer, og alt annet er skjult. I brillene er bildet helt stille.
const AWAY = 400;
const SEES = ['arena-1', 'bum-3', 'jungelen-2', 'ruinbyen-2', 'oya-1', 'kopiene-1', 'basseng-1', 'gule-1', 'villmark-1', 'betong-1', 'romning-1', 'bunker-1'].map((n) => `/verden/bilder/bane-${n}.webp`);
const READY = false; // klippet av hånden er ikke med før Peder har valgt vinkelen (30.12.2026)
const HAND = { long: LONG, still: true, go(f) {
  const { game, suite, light: { audio } } = f;
  const from = game.inVR ? { at: STILL.eye, to: STILL.ahead } : framed(0);
  suite.group.position.set(MIDDLE.x - from.at[0], AWAY, MIDDLE.z - from.at[2]);
  game.scene.add(suite.group);
  const { position: o } = suite.group;
  f.stand(o.x + from.at[0], o.z + from.at[2], { x: o.x + from.to[0], z: o.z + from.to[2] }, 0);
  f.raise(o.y + from.at[1]);
  f.apart = { hidden: game.scene.children.filter((c) => c !== suite.group && c !== game.body && !c.isLight && c.visible), sky: game.scene.background };
  game.scene.background = null;
  // Bare klippet høres.
  audio.mute(true, 0.1);
  if (audio.context) load(audio.context, 'produsent-hand-2').then((buffer) => { if (f.shot !== HAND) return; f.tune = new AudioBufferSourceNode(audio.context, { buffer }); f.tune.connect(game.sound.talk); /* filmlyden er slutt nå, se ENDS i kveldslys.js */ f.tune.start(0, Math.max(0, f.t || 0)); }).catch((error) => { console.error(error); });
}, play(f, t, delta) {
  const { game, suite } = f;
  for (const c of f.apart.hidden) c.visible = false;
  if (!game.inVR) {
    const { to, lens } = framed(t);
    const at = V(...to).add(suite.group.position);
    f.watch = () => at;
    f.zoom(lens);
    f.follow(1);
  }
  suite.update(delta, game.head);
  f.light.audio.update(0);
}, end(f) {
  for (const c of f.apart?.hidden ?? []) c.visible = true;
  if (f.apart) f.game.scene.background = f.apart.sky;
  f.apart = null;
  f.tune?.stop();
  f.tune = f.watch = null;
  f.suite?.dispose();
  f.suite = null;
  f.light.audio.mute(false);
} };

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
  // Pip rekker opp hånda, og Bo slår til. De klarte det.
  { long: 5, lens: 52, go(f) {
    f.bo = sits(f, 'bo', RIM, { heading: FACING + PAIR });
    f.pip = sits(f, 'pip', RIM, { heading: FACING - PAIR });
    const [a, b] = [seat('bo'), seat('pip')];
    const mid = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
    eyes(f, { x: mid.x + 1.6 * SUN.x, z: mid.z + 1.6 * SUN.z }, mid, 0.86, -0.06); // fra kanten, med sola bak deg
    f.moves(0, 0, 0.08);
  }, play(f, t, delta) {
    const { pip, bo } = f;
    if (!pip || !bo) return;
    const hit = 2.3;
    const up = smooth(t, 0.9, 1.5) * (1 - smooth(t, 3.1, 3.7)), meet = smooth(t, 1.7, hit) * (1 - smooth(t, hit + 0.25, hit + 0.8));
    // De møtes midt mellom seg og litt foran, mot deg, så du ser begge hendene. Hver bruker hånda som er nærmest den andre (Peder 31.12.2026: Bo krysset armene).
    const [mine, his] = [pip.at(0.3, 0.95, 0.34), bo.at(-0.4, 0.62, 0.36)];
    const mid = V(0, 0, 0).lerpVectors(bo.at(0, 0, 0), pip.at(0, 0, 0), 0.56).add(V(0.36 * SUN.x, 0, 0.36 * SUN.z)).setY(FLOOR + 0.82);
    pip.to = t < 0.7 ? high(spot(1, 40), 5) : bo.at(0, 0.75, 0);
    bo.to = t < 1.2 ? high(spot(1, 40), 5) : pip.at(0, 0.75, 0);
    const joy = t > hit;
    pip.pose(delta, { high: breathe(t, 2) + (joy ? 0.05 * Math.abs(Math.sin((t - hit) * 7)) * (1 - smooth(t, 3.6, 4.6)) : 0), mood: joy ? 'laugh' : 'happy', hands: { L: pip.at(0.2, 0.28, 0.24).lerp(mine, up).lerp(mid, meet), R: pip.at(-0.2, 0.28, 0.24) } });
    bo.pose(delta, { high: breathe(t, 0), mood: joy ? 'happy' : 'calm', hands: { R: bo.at(-0.34, 0.16, 0.24).lerp(his, smooth(t, 1.3, 1.8) * (1 - smooth(t, 3.1, 3.7))).lerp(mid, meet), L: bo.at(0.36, 0.14, 0.18) } });
    if (f.at(hit)) { f.hear('klapp', bo.chimp, 0.9, 4); f.game.shudder?.(0.3, 120); }
    if (f.at(hit + 0.2)) f.think('“We did it!”', 1.8);
  } },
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
    const wide = bo.at(1, 0, 0).sub(bo.at(0, 0, 0)).normalize().multiplyScalar(0.15); // hver hånd på sin side, så armene ikke krysser
    const hand = (s) => from.clone().lerp(neck, over * 0.8).addScaledVector(wide, s).add(V(0, 0.14 * Math.sin(Math.PI * over), 0));
    const lean = me.at(-0.3, 0.44, -0.02);
    bo.pose(delta, { high: breathe(t, 0), mood: 'happy', hands: { L: hand(1).lerp(lean, rest), R: hand(-1).lerp(bo.at(-0.3, 0.2, 0.3), rest) } });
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
  { long: 14.5, go(f) {
    const at = spot(-0.62, 0.72);
    f.kiki = f.hero({ ...at, y: FLOOR, heading: Math.atan2(MIDDLE.x - at.x, MIDDLE.z - at.z), who: KIKI, light: RIM });
    f.flower = f.kiki?.chimp.worn;
    eyes(f, MIDDLE, spot(-0.24, 1), 0.86 + SOFT / 2, -0.24);
  }, play(f, t, delta) {
    const { kiki, flower, game } = f;
    if (!kiki) return;
    const [take, gives, leans] = [smooth(t, 1, 1.8), smooth(t, 2, 3.2), smooth(t, 7.9, 9.9)];
    // Først rekker hun deg blomsten fra håret. Så setter hun den i håret ditt, og seg selv inntil deg.
    const [lays, lets] = [smooth(t, 4.5, 6.7), smooth(t, 7, 8)];
    const bends = lays * (1 - lets); // hun lener seg fram og strekker seg opp mens hun setter den fast
    const side = spot(-0.62 + 0.04 * leans + 0.1 * bends, 0.72 - 0.12 * leans - 0.06 * bends);
    Object.assign(kiki.chimp, { x: side.x, z: side.z });
    const you = Math.atan2(MIDDLE.x - side.x, MIDDLE.z - side.z);
    kiki.chimp.heading = you + 0.45 * leans * Math.atan2(Math.sin(FACING - you), Math.cos(FACING - you)); // så du ser ansiktet hennes fra siden
    kiki.to = leans > 0.4 ? high(spot(1.4, 1.5), 0.55) : bends > 0.25 ? V(game.head.x, game.head.y + 0.16, game.head.z) : game.head; // hun ser på håret ditt mens hun setter den fast
    const ear = kiki.at(0.22, 0.86, 0.12);
    const out = kiki.at(0.06, 0.5, 0.5);
    // Opp forbi øynene dine og inn i pelsen over pannen, på siden der hun sitter.
    const eye = game.head;
    const front = V(side.x - eye.x, 0, side.z - eye.z).normalize();
    const hair = V(eye.x + 0.2 * front.x, eye.y + 0.27, eye.z + 0.2 * front.z);
    const palm = kiki.at(0.2, 0.3, 0.2).lerp(ear, take).lerp(out, gives).lerp(hair, lays);
    palm.addScaledVector(front, 0.14 * Math.sin(Math.PI * lays)); // aldri for nær øynene
    kiki.pose(delta, { high: breathe(t, 1) + 0.1 * bends, roll: (LEANS + 0.1) * leans, mood: t < 2 ? 'happy' : 'cosy', hands: { L: palm.clone().lerp(kiki.at(0.2, 0.2, 0.3), lets), R: kiki.at(-0.16, 0.25, 0.25) } });
    kiki.chimp.closed = t > 10.6;
    if (flower && t > 1.8) {
      if (flower.parent !== game.world.group) game.world.group.attach(flower);
      flower.visible = lets === 0; // så sitter den i håret ditt, der du ikke ser den
      flower.position.copy(palm).add(V(0, 0.07 - 0.02 * lays, 0));
      flower.rotation.set(-0.35 + 0.5 * lays, FACING + Math.PI + 0.35, 0.2); // så du ser rett inn i den
      if (f.at(6.7)) game.shudder?.(0.35, 120);
    }
    if (f.at(1)) f.hear('sjimp-klynk2', kiki.chimp, 0.6, 3);
    if (f.at(3.2)) f.think('“You came for me.”', 2.6);
    if (f.at(9.7)) game.shudder?.(0.2, 500);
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
  HAND,
  // Bak dem står gongen der ennå. En liten lampe på stolpen blinker rolig, og langt borte er det noen som jubler. Ingen av dem ser det, og ingen sier noe.
  { long: 8, still: true, lens: 58, go(f) {
    f.all = row(f, GOLD, ['kiki', 'me', 'bo', 'pip'], { scarf: true, flower: true });
    const { kiki, me } = f.all;
    if (kiki) { const p = spot(-0.5, 0); Object.assign(kiki, p); Object.assign(kiki.chimp, p); }
    if (me) me.to = null;
    eyes(f, spot(0.95, -5.5), spot(1, 0), 1.3, 0.05);
    f.moves(0, 0, 0.05);
    f.scene.gong.lit = true;
  }, play(f, t, delta) {
    for (const [i, h] of Object.values(f.all).entries()) h?.pose(delta, { high: breathe(t, i), roll: h === f.all.kiki ? LEANS : 0, mood: 'cosy' });
    f.scene.gong.blink(delta);
    if (f.at(2.6)) f.scene.gong.cheer(0.4);
  } },
];

export class FullCircle extends Cuts {
  // scene er den store jungelen, se villdag.js. done kalles i mørket når den er slutt.
  constructor(game, scene, done) {
    super(game, SHOTS.filter((s) => READY || s !== HAND), done);
    Object.assign(this, { scene, extra: [] });
    game.sound.prepare('sjimp-glad', 'sjimp-klynk2', 'blader', 'klapp', 'publikum-bra');
    scene.top.jump(EVENING, FROM);
    scene.top.hold(false);
    if (READY) game.sound.prepare('produsent-hand-2');
    if (READY) Suite.load(SEES, '/verden/bilder/produsent-hjemme.webp').then((files) => { if (!this.over) this.suite = new Suite(files); }).catch((error) => { console.error(error); }); // mangler det, hoppes bildet over
    this.light = new LastLight(game, scene.top.both); // sola, stjerneskuddet, stillheten og melodien
  }

  play(delta) {
    if (this.shots[1] === HAND && !this.suite && this.time - this.from > this.shot.long - 0.1) { this.shots.splice(1, 1); this.long -= HAND.long; }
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

  dispose() { super.dispose(); this.suite?.dispose(); this.light.dispose(); this.scene.top.hold(true); }
}
