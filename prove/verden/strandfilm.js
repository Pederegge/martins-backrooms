// Du er skylt i land og vet ikke hvor du er. Ett sammenhengende stykke film: lyset slipper inn i øynene, en liten ape på en stor, tom strand, noe som kommer,
// deg selv under bladene, og lastebilen som kjører forbi rett foran deg med Pip i bur. Så ser du hva som må gjøres. Den første delen av scenen er havstormens, se storm.js.
// Kameraet står alltid stille, det er mørkt mellom bildene, og det sies nesten ingenting.
import * as THREE from 'three';
import { FRIENDS } from './apeliv.js';
import { Cuts } from './klipp.js';
import { portrait } from './naerbilde.js';
import { FilmSound } from './filmspraak.js';
import { POST } from './kommandoplass.js';
import { Arrival } from './lastebil.js';
import { outside } from './vakter.js';

const PATIENCE = 6;                  // så lenge ventes det på at apen er hentet
const SHORE = { x: 33, z: 53 };      // der du ligger
const BUSH = { x: 30.6, z: 50.4 };   // og busken du gjemmer deg i
const TIDE = { x: 32.4, z: 55.9 };   // vannkanten
const GATE = { x: 44, z: 42 };       // porten bilen kjører gjennom
const SLAM = 3.7;                    // sekunder ut i bildet, da smeller den igjen
const THIEF = 3;                     // vakten som går rundt kommandoplassen, i ROUTES
const CARRIES = 1.35;                // meter i sekundet når han bærer laptopen inn
const SILENT = 2.8;                  // så lenge er motoren død, med Pip rett foran deg
const smooth = THREE.MathUtils.smoothstep;
const V = (...a) => new THREE.Vector3(...a);

// Flytter apen bortover bakken med hendene, slik den går.
function goes(f, delta, from, to, much) {
  const { me } = f;
  if (!me) return;
  const [x, z] = [from.x + (to.x - from.x) * much, from.z + (to.z - from.z) * much];
  me.y = f.game.bane.groundAt(x, z);
  Object.assign(me.chimp, { x, z, heading: Math.atan2(to.x - from.x, to.z - from.z) });
}

// Hvert bilde: hvor lenge det varer, hva som skjer når det begynner, og i hvert bilde etterpå.
const SHOTS = {
  // Bare bølger og pust. Så lyset, i en smal stripe, og så helt.
  lids: { long: 6.6, go(f) {
    const { x, z } = SHORE;
    const { bane } = f.game;
    f.stand(x, z, { x: x - 5, z: z - 8 }, 0.5);
    f.raise(bane.groundAt(x, z) + 0.28);
    f.hear('bolge', { x, z: z + 5 }, 0.5, 9);
  }, play(f, t) {
    if (f.at(2.4)) f.hear('gisp', f.game.head, 0.8, 5);
    if (f.at(3.1)) f.hear('bolge', { x: SHORE.x, z: SHORE.z + 4 }, 0.5, 9);
    const open = 0.4 * smooth(t, 1.6, 2.3) * (1 - smooth(t, 2.7, 3.1)) + smooth(t, 3.6, 5);
    f.dip = Math.max(f.dip, 1 - open);
  } },
  // En liten ape i vannkanten, og ingenting annet.
  washed: { long: 8, go(f) {
    const { bane } = f.game;
    const { x, z } = TIDE;
    f.me = f.hero({ x, z, heading: Math.PI + 0.35 });
    f.stand(x + 2.6, z - 4.6, { x: x - 0.2, z }, -0.1);
    f.raise(bane.groundAt(x + 2.6, z - 4.6) + 1.15);
    f.hear('bolge', TIDE, 0.5, 9);
  }, play(f, t, delta) {
    if (f.at(1.9)) f.hear('gisp', f.me ?? f.game.head, 0.9, 9);
    f.me?.washed(delta, t, [2, 2.8], 3.6);
    if (f.at(5.4)) f.think('Where am I?', 2);
  } },
  // Bak ham: leiren, piggtråden og lyset som leter. Du hører motoren før du ser noe.
  camp: { long: 5.6, go(f) {
    const { bane } = f.game;
    const { x, z } = SHORE;
    f.me = f.hero({ x: x - 0.6, z: z - 1.8, heading: Math.PI + 0.25 });
    f.stand(x + 0.7, z + 0.9, { x: x - 2.4, z: z - 11 }, 0.05);
    f.raise(bane.groundAt(x, z) + 0.85);
    f.truck();
    f.motor(9, 0.35);
  }, play(f, t, delta) {
    if (!f.me) return;
    f.motor(9 - t, 0.35 + 0.1 * t);
    f.tones = { drone: 0.6 * smooth(t, 2.4, 5) };
    f.me.to = t > 2.6 ? V(f.me.x - 9, f.me.y + 0.6, f.me.z - 3) : V(f.me.x - 2, f.me.y + 2.6, f.me.z - 9);
    f.me.pose(delta, { mood: t > 2.6 ? 'horror' : 'scared' });
    if (f.at(2.6)) f.think('Someone is coming!', 2);
  } },
  // Han løper til busken og drar bladene over seg.
  hides: { long: 4.4, go(f) {
    const { bane, sound } = f.game;
    const { x, z } = BUSH;
    f.me = f.hero({ x: x + 2.6, z: z + 1.2 });
    f.stand(x + 1.8, z - 1.9, { x: x + 0.5, z: z + 0.2 }, -0.12);
    f.raise(bane.groundAt(x + 1.8, z - 1.9) + 0.6);
    f.leaves = true;
    sound.prepare('blader');
  }, play(f, t, delta) {
    const { bush } = f.island;
    const y = f.game.bane.groundAt(BUSH.x, BUSH.z);
    const in_ = smooth(t, 0.2, 1.7);
    f.motor(6 - t, 0.75);
    f.tones = { drone: 0.7, rise: 0.4 * smooth(t, 1.5, 4.4), pulse: 1.3 };
    if (f.me) { goes(f, delta, { x: BUSH.x + 2.6, z: BUSH.z + 1.2 }, BUSH, in_); f.me.pose(delta, { moving: in_ < 1, mood: 'horror' }); }
    // Bladene løftes og faller ned over ham.
    const up = smooth(t, 1.1, 1.6) * (1 - smooth(t, 2.0, 2.35));
    bush.position.set(BUSH.x, y + 0.75 * up, BUSH.z);
    if (f.at(1.2) || f.at(2.2)) f.hear('blader', BUSH, 1.3, 6);
    // Frontlysene sveiper over busken.
    if (t > 2.4) { f.arrival.along = 0.02 + 0.05 * smooth(t, 2.4, 4.4); f.drives(delta, true); }
  } },
  // Dine egne øyne, under bladene. Bilen kommer, og i buret bak sitter Pip.
  passes: { long: 8.6, go(f) {
    const { bane } = f.game;
    const { x, z } = BUSH;
    f.stand(x, z, { x: x - 1.2, z: z - 6 }, 0.02);
    const floor = bane.groundAt(x, z);
    f.raise(floor + 0.72);
    f.island.bush.position.set(x, floor + 0.5, z);
    f.island.bush.rotation.set(0, 0.1, 0);
    f.leaves = true;
    f.arrival.along = 0.1;
    f.arrival.speed = 1.5;
    f.arrival.stares = true;
    f.arrival.said = new Set(['roper', 'ropte', 'tut']);
  }, play(f, t, delta) {
    // Motoren hoster og dør med buret rett foran deg. Da er det helt stille, og Pip ser på deg.
    const { arrival, stalled } = f;
    const { pip } = arrival;
    if (stalled === undefined && pip && pip.x > BUSH.x - 0.75) { f.stalled = t; f.tone.still(SILENT); f.hear('motorhost', arrival, 1, 5); }
    const dead = f.stalled !== undefined && t < f.stalled + SILENT;
    if (dead) arrival.speed = 0;
    f.drives(delta, dead);
    if (f.at(1.2)) f.game.shudder?.(0.35, 1400);
    f.tones = f.stalled === undefined ? { drone: 0.7, rise: 0.4 + 0.2 * t / 4, pulse: 1.6 } : dead ? {} : { drone: 0.8, rise: 0.8, pulse: 2 };
    if (f.stalled === undefined) return;
    if (dead) f.motor(0, 0);
    if (!f.known && t > f.stalled + 0.9) { f.known = true; f.tone.play('sjimp-klynk2', f.tone.out, 0.7); }
    if (!f.starts && !dead) { f.starts = true; f.hear('motorhost', arrival, 0.9, 5); f.game.shudder?.(0.35, 900); }
    // Du kjenner ham igjen, men sier det ikke før det er mørkt.
    if (!f.named && t > f.stalled + SILENT + 1.4) { f.named = true; f.think('PIP!', 1.6); }
  } },
  // Porten slår igjen bak dem: først sakte, så fortere og fortere, og så smeller det i jern så støvet står.
  gate: { long: 6.6, go(f) {
    const { bane } = f.game;
    f.leaves = false;
    f.stand(46.6, 48.2, { x: 44, z: 40 }, 0.02);
    f.raise(bane.groundAt(46.6, 48.2) + 0.7);
    f.arrival.along = 0.63;
    f.arrival.speed = 3;
    f.arrival.stares = false;
  }, play(f, t, delta) {
    if (t < SLAM) f.drives(delta);
    const { pip } = f.arrival;
    if (f.at(1) && pip) f.hear('sjimp-skrik', pip, 1, 8);
    if (f.arrival.along > 0.97) f.arrival.along = 0.97;
    f.tones = t < SLAM ? { drone: 0.7, rise: 0.8, pulse: 2 } : {};
    const gate = f.island.gates[0].doors[1];
    if (t < SLAM + 0.7) {
      // Den spretter litt tilbake når den treffer.
      const open = t < SLAM ? 1 - Math.max(0, t - SLAM + 1) ** 2.6 : 0.07 * Math.abs(Math.sin((t - SLAM) * 13)) * Math.exp(-(t - SLAM) * 7);
      if (t > SLAM - 1) for (const { hinge, s } of gate.leaves) hinge.rotation.y = -s * 1.65 * open;
    }
    if (f.at(SLAM - 1)) f.hear('knirk', GATE, 1.2, 8);
    if (f.at(SLAM)) {
      f.arrival.motor.set({ level: 0 });
      f.tone.brass(0.8);
      f.hear('porttung', GATE, 2.4, 12);
      f.game.sound.from('metall', [GATE.x, 1.4, GATE.z], { level: 1.8, rate: 0.55, reach: 12 });
      f.hear('skrogslag', GATE, 1.6, 12);
      f.game.sound.punch?.(1);
      f.game.shudder?.(1, 420);
      const y = f.game.bane.groundAt(GATE.x, GATE.z);
      for (let i = -2; i <= 2; i++) f.game.world.puffs.puff(GATE.x + i * 0.75, y + 0.15, GATE.z + 0.3, 1, 1.5, 0.2 * i, 0.5, 0.6);
    }
    if (f.at(SLAM + 0.4)) f.think('Three gates in the way.', 2.2);
    if (f.at(SLAM + 0.75)) { f.arrival.dispose(); f.hear('kjetting', GATE, 1.3, 8); }
  } },
  // Inne i kommandoplassen. En vakt kommer inn med laptopen til Pip, setter den på pulten og prøver et passord. Nå vet du hvor den er.
  robs: { long: 6.4, go(f) {
    const { island, game: { bane } } = f;
    const { desk, door } = POST;
    const guard = f.thief = island.guards[THIEF] ?? island.guards[0];
    if (guard) { guard.reset(); Object.assign(guard, { x: door.x, z: door.z - 0.9 }); guard.figure.play('Gå', { speed: 1.1 }); }
    f.case = island.theft.laptop;
    f.case.open(0);
    f.stand(desk.x - 2, desk.z + 1.75, { x: desk.x - 0.45, z: desk.z - 0.4 }, 0);
    f.raise(bane.groundAt(desk.x - 2, desk.z + 1.75) + 1.2);
  }, play(f, t, delta) {
    const { thief: g, island: { theft } } = f;
    const { desk, door } = POST;
    const { group } = f.case;
    f.tones = { drone: 0.6, pulse: 1 };
    theft.show(true);
    if (!g) return;
    const way = [[door.x, door.z - 0.9], [door.x + 0.1, door.z + 1], [desk.x - 0.8, desk.z - 0.62]];
    let left = CARRIES * t;
    let at = way[0];
    let to = way[1];
    for (let i = 1; i < way.length; i++) { const far = Math.hypot(way[i][0] - way[i - 1][0], way[i][1] - way[i - 1][1]); to = way[i]; const k = Math.min(1, left / far); at = [0, 1].map((n) => way[i - 1][n] + (way[i][n] - way[i - 1][n]) * k); if (k < 1) break; left -= far; }
    const there = at[0] === way[2][0] && at[1] === way[2][1];
    const want = there ? Math.atan2(desk.x - at[0], desk.z + 0.1 - at[1]) : Math.atan2(to[0] - at[0], to[1] - at[1]);
    g.heading += Math.atan2(Math.sin(want - g.heading), Math.cos(want - g.heading)) * Math.min(1, delta * 7);
    if (t < 0.05) g.heading = want;
    Object.assign(g, { x: at[0], z: at[1] });
    g.time += delta;
    g.going = !there;
    g.root.visible = true;
    g.place(delta);
    if (there && !f.came) { f.came = t; g.figure.play('Stå'); }
    const put = f.came ? smooth(t, f.came + 0.1, f.came + 0.7) : 0;
    // Under armen på vei inn, og så ned på pulten.
    const hand = g.figure.bones.HåndL.getWorldPosition(V(0, 0, 0));
    const held = V(g.x + 0.3 * Math.cos(g.heading) + 0.34 * Math.sin(g.heading), hand.y + 0.12, g.z - 0.3 * Math.sin(g.heading) + 0.34 * Math.cos(g.heading));
    group.position.lerpVectors(held, theft.at, put);
    group.rotation.set((1 - put) * Math.PI / 2, THREE.MathUtils.lerp(g.heading - Math.PI / 2, -Math.PI / 2, put), 0, 'YXZ');
    if (f.came && f.at(f.came + 0.7)) { f.hear('stot', theft.at, 1, 4); f.game.shudder?.(0.4, 90); }
    if (f.came) f.case.open(smooth(t, f.came + 0.9, f.came + 1.5));
    if (f.came && f.at(f.came + 1.6)) f.hear('klikker', theft.at, 0.9, 4);
    if (f.at(1)) f.think('They took Pip’s laptop!', 2.6);
  }, end(f) { f.came = null; f.island.theft.rests(); f.island.theft.show(false); if (f.thief) { f.thief.reset(); f.thief.place(0); } } },
  // Bare ansiktet hans. Først redd, og så ikke.
  vows: { long: 4.6, go(f) {
    const { bane } = f.game;
    const { x, z } = BUSH;
    f.me = f.hero({ x, z, heading: Math.PI });
    f.stand(x + 0.45, z - 1.5, { x, z }, -0.08);
    f.raise(bane.groundAt(x, z) + 0.62);
    f.island.bush.position.y = bane.groundAt(x, z) + 1;
    f.leaves = true;
  }, play(f, t, delta) {
    if (!f.me) return;
    f.tones = { drone: 0.5 * smooth(t, 1.4, 3), pulse: 1 };
    f.me.to = V(f.me.x + 5, f.me.y + 0.9, f.me.z - 8);
    f.me.pose(delta, { mood: t < 2 ? 'sad' : 'brave', roll: 0.06 * (1 - smooth(t, 1.6, 2.4)) });
    if (f.at(2.2)) f.think('We are getting\nhim out.', 2.1);
  } },
  // Pip, tett på, rett foran åpningen mellom to stenger. Brillene har du. Han hører noe, og bestemmer seg.
  cage: portrait({ long: 4.8, far: [1.08, 0.92], turn: 0, high: 0.1, who(f) {
    const { cage, friends } = f.island;
    friends.caged = true;
    if (f.mate) f.island.shivers(f.mate);
    cage.lock.group.visible = false; // først når du står der selv
    const [s, c] = [Math.sin(cage.heading), Math.cos(cage.heading)];
    const y = f.mate?.chimp.ground;
    return f.hero({ x: cage.x + 0.18 * s, z: cage.z + 0.18 * c, y, heading: cage.heading, who: { ...FRIENDS[2], wears: null, also: null }, light: outside });
  }, beats: [
    [0, { mood: 'scared', to: (f) => f.star.at(-2.5, 0.2, 2) }],
    [1, { mood: 'sad', to: (f) => f.star.at(0.2, 0.1, 1.5) }],
    [2.4, { roll: 0.16, to: (f) => f.star.at(1.4, 1.1, 3) }],
    [3.9, { roll: 0.04, mood: 'brave' }],
  ], more: (f, t) => {
    const cold = 0.012 * Math.sin(t * 38) * (0.6 + 0.4 * Math.sin(t * 3)); // han skjelver
    return { high: Math.abs(cold), hands: { L: f.star.at(0.22 + cold, 0.44, 0.26), R: f.star.at(-0.22 + cold, 0.4, 0.26) } };
  }, play(f) {
    f.tones = {};
    f.mate.chimp.root.visible = false; // den ekte Pip sitter bak ham
    if (f.at(0.1)) f.hear('kjetting', f.mate, 1.2, 4);
    if (f.at(1)) f.mate.cry('sjimp-klynk2', 1.6);
  }, end(f) { f.mate.chimp.root.visible = true; } }),
  // En vakt sett bakfra. Kortet henger i beltet, og så går han videre.
  key: { long: 5, go(f) {
    const { key: { on: guard, home }, game: { bane } } = f;
    if (guard) { guard.reset(); guard.wait = 1.9; f.island.belts(0.01, home, true); }
    const [s, c] = guard ? [Math.sin(guard.heading), Math.cos(guard.heading)] : [0, -1];
    const at = { x: home.x - 1.5 * s, z: home.z - 1.5 * c };
    f.stand(at.x, at.z, home, -0.1);
    f.raise(bane.groundAt(at.x, at.z) + 1.15);
  }, play(f, t, delta) {
    const { key: { on: guard, home } } = f;
    guard?.update(delta, { x: 0, y: 0, z: 999 });
    f.island.belts(delta, home, true);
    if (f.at(0.5)) f.think('The guards have the cards.', 2.8);
  } },
};

export class ShoreFilm extends Cuts {
  // names er bildene som skal vises, i rekkefølge.
  constructor(game, island, names, done) {
    super(game, names.map((name) => SHOTS[name]), done);
    Object.assign(this, { island, waited: 0, leaves: false }); // leaves er om busken er med i bildet
    island.world.door.visible = false; // portalen skjønner du ikke hva er ennå
    island.theft.show(false); // kommandoplassen er bak murene herfra, og vises bare i sitt eget bilde
    this.key = game.quest.items.find((i) => i.kind === 'nokkel' && i.id === 0);
    game.sound.prepare('gisp', 'kjetting', 'sjimp-skrik', 'sjimp-klynk2', 'bolge', 'blader', 'motorhost', 'porttung', 'metall', 'skrogslag', 'knirk');
    this.tone = new FilmSound(game.sound);
    island.sheathe();
  }

  // Lastebilen, som kjøres av filmen.
  truck() { this.arrival ??= new Arrival(this.island); }

  // Motoren høres fra venstre, så mange meter bak der bilen begynner.
  motor(far, level) { const { arrival: a } = this; a.motor.set({ level, rate: 0.8, at: [a.x - far, 1, a.z] }); }

  drives(delta, still = false) {
    const { arrival: a, game } = this;
    if (a.over) return;
    a.time += delta;
    if (!a.truck.root.visible) { a.truck.root.visible = true; game.cold = true; }
    if (still) a.speed = 0;
    a.drive(delta, { x: a.x - 3, z: a.z + 3 }); // ingen står i veien, og den kjører sakte
    a.carry(delta, game.head);
  }

  play(delta) {
    super.play(delta);
    this.island.screens(this.game.head); // vaktene bak murene tegnes ikke her heller
    this.tone.update(delta, this.tones); // bunnen, tonen som stiger, og pulsen i bildet vi er i
  }

  get mood() { return { tension: 0.15, hunted: false }; }

  // Mørkt til apen og vaktene er der.
  ready(delta) {
    [this.mate] = this.island.friends?.mates ?? [];
    if (this.mate && this.island.guards.length && this.file !== undefined) { this.island.blind(this.mate); return true; }
    this.waited += delta;
    if (this.waited > PATIENCE) this.finish();
    return false;
  }

  dispose() {
    if (!this.over) this.mate?.leave();
    this.arrival?.dispose();
    this.tone.dispose();
    this.island.world.door.visible = true;
    this.island.cage.lock.group.visible = true;
    super.dispose();
  }
}
