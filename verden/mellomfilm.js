// De korte filmene når du kommer til en ny bane. Apen spør om det du selv lurer på: hvor er vi, hvem har vennene mine, og hva må jeg gjøre nå?
// Hver film har én ting som forandrer seg mellom vennene, og ender med det du skal lete etter. Hver av dem vises én gang, og alle kan hoppes over.
import * as THREE from 'three';
import { CELL, SEA } from './bane.js';
import { FRIENDS } from './apeliv.js';
import { PrisonShip } from './fangeskip.js';
import * as look from './flater.js';
import { evenLight } from './helt.js';
import { Cuts } from './klipp.js';
import { keyed, nods, portrait } from './naerbilde.js';
import { emerge, submerge } from './sjoport.js';
import { THEMES } from './tema.js';
import { loadGuards } from './vakter.js';
import { Figure, loadFigure } from '../monstre/figur.js';

// Der alle står når bøddelen venter, i filmen og i scenen etterpå.
export const BLOCK = { you: { x: 33, z: 45 }, headsman: { x: 33, z: 40.3 }, pip: { x: 33.4, z: 42.1 }, bo: { x: 31.2, z: 43 } };
let man = null;
export const loadHeadsman = () => (man ??= loadFigure('./figurer/boddel.glb').then((file) => ({ file, size: 1 })).catch(() => loadGuards().then(({ f: file }) => ({ file, size: 1.6 })))); // kommer han ikke, tar en vakt plassen
// Hudfargen hans er malt på, så han skal ikke bleknes slik monstrene blir.
export function dressHeadsman(file, light) {
  const f = new Figure(file, light, { own: true, wet: 0.15 });
  f.uniforms.uDried.value = 1;
  f.uniforms.uRim.value = 1.6; // så han skiller seg fra mørket bak
  return f;
}
// Kaldt lys som faller ned bak ham, så han står mørk og tydelig mot tribunen. Et kort som alltid vender mot deg.
export function shaft() {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), new THREE.ShaderMaterial({
    uniforms: { uShow: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      uniform float uShow; varying vec2 vUv;
      void main() {
        float wide = mix(1.0, 0.3, vUv.y); // smalner oppover
        float x = abs(vUv.x - 0.5) * 2.0 / wide;
        float a = pow(max(0.0, 1.0 - x * x), 1.6) * smoothstep(0.02, 0.3, vUv.y) * smoothstep(1.0, 0.55, vUv.y);
        gl_FragColor = vec4(vec3(0.34, 0.5, 0.72) * a * 0.38 * uShow, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  m.scale.set(4.6, 9, 1);
  m.renderOrder = 2;
  return m;
}

const PATIENCE = 5; // så lenge ventes det på apene
const STEP = 60 / 84; // vaktene går i takt med marsjen, se innmarsj i tema.js

const clear = (bane, x, z, from) => (bane.clearAt ? bane.clearAt(x, z, 0.35) : bane.isInside(x, z) && !bane.wallsBetween(x, z, from.x, from.z));

// Et sted å stå, så langt fra målet, der det ikke er noe i veien. want er veien det helst skal være fra.
function near(bane, at, far, want = 0) {
  for (const turn of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, 3.1]) for (const f of [far, far * 0.75, far * 0.5]) {
    const [x, z] = [at.x + Math.sin(want + turn) * f, at.z + Math.cos(want + turn) * f];
    if (clear(bane, x, z, at)) return [x, z];
  }
  return [at.x, at.z + far];
}
const smooth = THREE.MathUtils.smoothstep;
const middle = (t) => ({ x: (t.x + 0.5) * CELL, z: (t.y + 0.5) * CELL });
const gateOf = (bane) => middle(bane.things.find((t) => t.type === 'portal'));

// Kopiene stirrer på deg. Den ekte Bo ser en annen vei.
function sits(f, delta) {
  const { chapter } = f.game.quest;
  const [room] = chapter.rooms;
  room.group.visible = true;
  chapter.time += delta;
  for (const b of room.booths) chapter.sit(delta, room, b, {});
}

// Du tumler ut av portalen, sett utenfra. Er pals gitt, kommer de etter deg.
const comesOut = ({ long = 3.6, far = 3.6, high = 0.85, colour = 'gronn', pals = [], hum = 'portal' } = {}) => ({ long, go(f) {
  const { game } = f;
  const { x, z } = f.start;
  const heading = Math.atan2(f.start.forward.x, f.start.forward.z);
  const [s, c] = [Math.sin(heading), Math.cos(heading)];
  const y = game.bane.groundAt(x, z);
  f.door = f.doorway({ x, z, y, colour });
  f.outs = [null, ...pals].map((id, i) => f.hero({ x: x + i * 0.85 * c, z: z - i * 0.85 * s, y, heading, who: FRIENDS[id] }));
  f.stand(...near(game.bane, { x, z }, far, heading + 0.45), { x: x + 0.8 * s, z: z + 0.8 * c }, -0.1);
  f.raise(y + high);
}, play(f, t, delta) {
  if (pals.length) for (const m of f.game.quest.friends?.mates ?? []) m.chimp.root.visible = false; // den du ser komme ut, er den samme som står og venter
  if (f.at(0.4)) f.hear('port', f.game.head, 0.8, 6);
  if (f.at(1.6)) f.hear('kroppsfall', f.game.head, 0.7, 5);
  f.door.open = smooth(t, 0, 0.5) * (1 - smooth(t, 1.9 + 0.4 * pals.length, 2.5 + 0.4 * pals.length));
  for (const [i, h] of f.outs.entries()) h?.tumble(delta, t - 0.45 * i);
} });

// Vaktene fører dere inn, med spydene i ryggen. back er hvor langt bak der du skal stå dere begynner.
function parade(f, back) {
  const { game } = f;
  const heading = Math.atan2(f.start.forward.x, f.start.forward.z);
  const [s, c] = f.road = [Math.sin(heading), Math.cos(heading)];
  const { x, z } = f.start;
  const at = (side, ahead) => ({ x: x + side * c + (ahead - back) * s, z: z - side * s + (ahead - back) * c });
  f.floor = game.bane.groundAt(x, z);
  f.outs = [null, ...(game.quest.fight.friends?.ids ?? [])].map((id, i) => f.hero({ ...at([0, 1.05, -1.05][i], 0), y: f.floor, heading, who: FRIENDS[id] }));
  f.guards = [];
  const mine = f.crew = {};
  loadGuards().then(({ f: file }) => {
    if (f.crew !== mine || f.over) return;
    for (const [side, ahead] of [[-2.1, 0.9], [2.1, 0.9], [-1.7, -1.3], [1.7, -1.3]]) {
      const g = new Figure(file, game.figureLight, { own: true });
      g.uniforms.uSkin.value = 0.6;
      g.uniforms.uAura?.value.set(0.018, 0.014, 0.013);
      Object.assign(g, at(side, ahead));
      g.root.position.set(g.x, f.floor, g.z);
      g.root.rotation.y = heading;
      g.play('Gå');
      game.world.group.add(g.root);
      f.guards.push(g);
    }
  }).catch((error) => { console.error(error); });
}

// Alle går rett fram i takt, i meter i sekundet.
function march(f, t, delta, pace) {
  const [s, c] = f.road;
  const gone = pace * t;
  for (const m of f.game.quest.fight.friends?.mates ?? []) m.chimp.root.visible = false; // de sitter klare til kampen
  for (const [i, h] of f.outs.entries()) {
    if (!h) continue;
    Object.assign(h.chimp, { x: h.x + gone * s, z: h.z + gone * c });
    h.to = new THREE.Vector3(h.x + 9 * s + 5 * Math.sin(t * 1.1 + 2 * i), h.y + 3.5, h.z + 9 * c);
    h.pose(delta, { moving: true, mood: 'scared' });
  }
  for (const g of f.guards) {
    g.root.position.set(g.x + gone * s, f.game.bane.groundAt(g.x, g.z), g.z + gone * c);
    g.update(delta, f.game.head);
  }
  if (Math.floor(t / STEP) !== Math.floor((t - delta) / STEP)) f.hear('steg', f.start, 1, 8);
}

function fallOut(f) { f.crew = null; for (const g of f.guards ?? []) g.dispose(); f.guards = []; }

const MOON = evenLight([0.1, 0.15, 0.22], [0.3, 0.4, 0.52], [0.12, 0.16, 0.2]);

// Månen fra siden, så ansiktet hans får en mørk side ute i det store mørket.
const MOONLIT = keyed(2.2, [0.42, 0.52, 0.66], [0.1, 0.14, 0.2], [0.1, 0.13, 0.18]);
const DUSTY = keyed(2.1, [0.5, 0.42, 0.32], [0.2, 0.2, 0.22], [0.14, 0.14, 0.15]);

const LEAVES = 3.7; // sekunder før ufoen med Kiki skyter fart, i det første bildet av den

const ALARM = 4.2;  // sekunder ut i filmen på romskipet
const CHARGE = 2.3; // meter i sekundet når vaktene stormer

// Den lange gangen på romskipet, målt fra et sted lenger inne og fra der du begynner: hall(til siden, framover).
function hallOf(f) {
  const { x, z, forward: a } = f.start;
  f.floor = f.game.bane.groundAt(x, z);
  const from = (ahead) => (side, on) => ({ x: x + a.x * (ahead + on) - a.z * side, z: z + a.z * (ahead + on) + a.x * side });
  return [from(17), from(0)];
}

// Alarmen går midt i klemmen. Hun åpner øynene tett foran deg, ser forbi deg ned gangen, og bestemmer seg.
function startles(f, m, t, delta) {
  const { head } = f.game;
  const { forward: a } = f.start;
  m.chimp.closed = t < 0.1;
  const behind = new THREE.Vector3(head.x - 5 * a.x + 1.6 * a.z, head.y + 0.1, head.z - 5 * a.z - 1.6 * a.x);
  m.chimp.update(delta, head, { look: t < 0.4 ? head : behind, mood: t < 0.2 ? 'cosy' : t < 0.8 ? 'horror' : 'brave', hands: { L: m.at(0.3, 0.42, 0.34), R: m.at(-0.3, 0.42, 0.34) } });
}

// Vakter med spyd som løper mot kameraet. spots er [til siden, hvor langt unna] for hver av dem.
function patrol(f, hall, spots) {
  f.guards = [];
  const mine = f.crew = {};
  loadGuards().then(({ f: file }) => {
    if (f.crew !== mine || f.over) return;
    const { forward: a } = f.start;
    for (const [i, [side, far]] of spots.entries()) {
      const g = new Figure(file, f.game.figureLight, { own: true });
      g.uniforms.uSkin.value = 0.6;
      g.uniforms.uAura?.value.set(0.075, 0.022, 0.018); // rødt fra alarmen, så du ser dem i mørket
      g.uniforms.uRim.value = 1.4;
      g.at = hall(side, far);
      g.root.rotation.y = Math.atan2(-a.x, -a.z);
      g.play('Jakt', { fade: 0, speed: 0.9 });
      if (g.now) g.now.time = 0.27 * i; // ikke i takt
      f.game.world.group.add(g.root);
      f.guards.push(g);
    }
  }).catch((error) => { console.error(error); });
}

function storm(f, t, delta) {
  const { forward: a } = f.start;
  for (const g of f.guards) {
    g.root.position.set(g.at.x - a.x * CHARGE * t, f.floor, g.at.z - a.z * CHARGE * t);
    g.update(delta, f.game.head);
  }
  if (f.guards.length && Math.floor(t / 0.3) !== Math.floor((t - delta) / 0.3)) f.hear('steg', f.guards[0].root.position, 0.9, 9);
}

// Alle fire side om side i hallen, vendt mot skipet. ahead er hvor langt fram de står. Svarer med stedet bak dem, der du ser dem fra.
function lineup(f, ahead = 2.9) {
  const { bane, quest: { pod, friends } } = f.game;
  const [x, z] = near(bane, pod.position, 11, 0.8);
  const way = Math.atan2(pod.position.x - x, pod.position.z - z);
  const [s, c] = [Math.sin(way), Math.cos(way)];
  for (const m of friends?.mates ?? []) m.chimp.root.visible = false;
  f.ids = [null, ...(friends?.ids ?? [])];
  f.outs = f.ids.map((id, i) => { const side = (i - (f.ids.length - 1) / 2) * 1.05; return f.hero({ x: x + ahead * s - side * c, z: z + ahead * c + side * s, heading: way, who: FRIENDS[id] }); });
  return { x, z };
}
const mate = (f, id) => f.outs[f.ids.indexOf(id)];

// De ser mot skipet, alle unntatt den bildet handler om.
function stare(f, delta) {
  for (const h of f.outs) if (h && h !== f.star) { h.to = f.game.quest.pod.position; h.pose(delta, { mood: 'brave' }); }
}

const FILMS = {
  // Du mister sporet av Kiki, men hun lever.
  havet: [
    // Alene i det mørke vannet.
    { long: 2.6, go(f) {
      const { x, z } = f.start;
      const y = f.game.bane.groundAt(x, z); // vannflaten
      f.stand(x + 0.7, z - 2.2, { x, z }, -0.05);
      f.raise(y + 0.42);
      f.me = f.hero({ x, z, y: y - 0.42, heading: Math.PI - 0.6, light: MOON });
    }, play(f, t, delta) {
      if (!f.me) return;
      f.me.to = new THREE.Vector3(f.me.x + 2 + 3 * Math.sin(t * 1.3), f.me.y + 1.8, f.me.z - 4);
      f.me.float(delta, t);
    } },
    // Porten førte deg feil, og det var meningen. Skipet tar Kiki med seg bort fra deg, helt til det er borte i tåka.
    { long: 6.2, go(f) {
      const { game } = f;
      const { x, z } = f.start;
      f.stand(x, z, { x, z: z - 10 }, 0.2);
      f.raise(f.was.at.y + game.camera.position.y + 0.25);
      f.ship = new PrisonShip(game, game.scene, look.prop('#6b4632', { light: [0.6, 0.66, 0.68], glow: 0.25 }), { up: -12, near: 0.5, shine: [0.36, 0.06, 0.12] });
      f.ship.seen = true; // navnet hennes er det du som roper
      f.ship.from.set(x - 3, z - 13);
      f.ship.to.set(x + 9, z - 62);
      f.ship.time = 3.5; // den henger alt der når det blir lyst
    }, play(f, t, delta) {
      const { game } = f;
      f.ship.rush = 150 * smooth(t, LEAVES, LEAVES + 2.4) ** 2.5; // og så er den borte på et blunk
      f.ship.update(delta);
      if (f.at(LEAVES)) { game.sound.once('avgang'); game.shudder?.(0.7, 700); }
      if (f.at(0.7)) f.think('“Help me!”', 1.6);
      if (f.at(2.9)) f.think('Kiki! Come back!', 1.8);
    }, end(f) { f.ship.dispose(); } },
    // Ansiktet hans når det grønne lyset fra skipet dør ut. Han synker sammen, og så ser han opp igjen.
    portrait({ long: 3.4, far: [1.2, 0.85], turn: 25, who(f) {
      const { x, z } = f.start;
      return f.hero({ x, z, y: f.game.bane.groundAt(x, z) - 0.42, heading: Math.PI - 0.14, light: MOONLIT });
    }, beats: [
      [0, { mood: 'scared', to: (f) => new THREE.Vector3(f.start.x + 6, f.star.y + 7, f.start.z - 40) }],
      [1, { mood: 'sad' }],
      [1.5, { to: (f) => f.star.at(0.1, 0, 1.4) }],
      [2.2, { to: (f) => new THREE.Vector3(f.start.x + 5, f.star.y + 3.4, f.start.z - 40) }],
      [2.4, { mood: 'brave' }],
    ], more: (f, t) => f.star.treads(t), play(f, t) {
      const glow = 1 - smooth(t, 0.2, 1.2);
      f.star?.chimp.figure.uniforms.uAura.value.set(0.05 * glow, 0.2 * glow, 0.13 * glow);
    } }),
    // Og så er du alene. En liten ape i et hav uten kanter, og bildet trekker seg bort fra ham.
    { long: 4.4, go(f) {
      const { x, z } = f.start;
      const y = f.game.bane.groundAt(x, z);
      f.me = f.hero({ x, z, y: y - 0.42, heading: Math.PI + 0.3, light: MOON });
      f.stand(x + 1.6, z + 4.6, { x: x + 1.6, z: z - 6 }, -0.1);
      f.raise(y + 1.5);
      f.moves(0, 0, -0.2);
    }, play(f, t, delta) {
      if (f.me) { f.me.to = new THREE.Vector3(f.me.x + 4, f.me.y + 3, f.me.z - 30); f.me.float(delta, t); }
      if (f.at(1.2)) f.think('It was a trap.', 2.4);
    } },
    { long: 4.4, go(f) {
      const { bane } = f.game;
      const at = gateOf(bane);
      submerge(f, 'tang');
      f.stand(...near(bane, at, 9), at, 0.04);
      f.raise(bane.groundAt(at.x, at.z) - SEA + 2);
    }, play(f) { if (f.at(0.7)) f.think('Open this gate\nto save Kiki!', 3); }, end(f) { emerge(f); f.game.water.under = false; } },
  ],
  // Du tror du er hjemme. Det er du ikke, men Pip har vært her.
  bum: [
    comesOut({ colour: 'gronn' }),
    { long: 4.2, go(f) { const { x, z } = f.start; f.stand(x, z, { x: x + 1, z: z + 10 }, 0.12); }, play(f) { if (f.at(0.8)) f.think('Sun! Are we home?', 2.4); } },
  ],
  // Skjerfet til Bo ligger i støvet, så han har vært her. Ute på havet blinker det, og dit har de tatt dem.
  ruinbyen: [
    comesOut({ long: 3.4 }),
  ],
  // Fire Bo, og bare én av dem er vennen din.
  kopiene: [
    comesOut({ pals: [2], long: 3.4, colour: 'bla' }), // Pip er med deg nå
    // Først ser det ut som han sitter der helt alene.
    { long: 3.4, go(f) {
      const { booths } = f.game.quest.chapter.rooms[0];
      const { middle: c } = booths.find((b) => !b.real);
      f.stand(c.x, c.z + 2.9, c, -0.1);
    }, play(f, t, delta) {
      sits(f, delta);
      if (f.at(1.3)) f.think('Bo?', 1.6);
    } },
    { long: 5.2, go(f) {
      const { booths } = f.game.quest.chapter.rooms[0];
      const c = booths.reduce((s, b) => s.add(b.middle), new THREE.Vector3()).divideScalar(booths.length);
      f.stand(c.x, c.z + 7.4, c, -0.04);
    }, play(f, t, delta) {
      sits(f, delta);
      if (f.at(0.7)) f.think('And Bo? And Bo?', 2);
      if (f.at(2.8)) f.think('Which one is\nour friend?', 2.2);
    } },
    // Pip regner på det. Øynene hopper mellom de fire, og så ser han på deg.
    portrait({ long: 3, far: [1, 0.85], turn: 25, high: 0.12, who(f) {
      const { booths } = f.game.quest.chapter.rooms[0];
      f.bos = booths.map((b) => b.middle.clone().setY(b.middle.y + 0.8));
      const c = f.bos.reduce((s, b) => s.add(b), new THREE.Vector3()).divideScalar(f.bos.length);
      return f.hero({ x: c.x, z: c.z + 4.6, heading: Math.PI, who: FRIENDS[2] });
    }, beats: [
      [0, { mood: 'busy', to: (f) => f.bos[[0, 2, 1, 3][Math.floor(f.t / 0.35) % 4] % f.bos.length] }],
      [1.6, { mood: 'scared' }],
      [2, { to: (f) => f.star.at(-1.6, 1.3, 1.6) }],
      [2.2, { mood: 'brave' }],
    ], play(f, t, delta) { sits(f, delta); } }),
  ],
  // Dere føres inn i arenaen som gladiatorer. Publikum jubler, og Kiki henger i kjettinger over sverdet.
  arena: [
    // Bak dere, helt nede ved sanden: tre små aper mellom vakter med spyd, på vei inn i lyset.
    { long: 6, go(f) {
      parade(f, 0.7);
      const { x, z } = f.start;
      const [s, c] = f.road;
      f.stand(x - 3.6 * s + 0.5 * c, z - 3.6 * c - 0.5 * s, { x: x + 3 * s, z: z + 3 * c }, 0.02);
      f.raise(f.floor + 0.7);
    }, play(f, t, delta) {
      march(f, t, delta, 0.42);
      if (f.at(0.2)) f.hear('metall', f.start, 0.9, 7);
      if (f.at(3.2)) f.hear('horn', f.start, 0.8, 12);
    }, end: fallOut },
    // Fra tribunen: hele arenaen, og så små er dere.
    { long: 5.4, go(f) {
      parade(f, -1.5);
      const { x, z } = f.start;
      const [s, c] = f.road;
      f.stand(x + 8.5 * s + 6 * c, z + 8.5 * c - 6 * s, { x: x + 2.5 * s, z: z + 2.5 * c }, -0.25);
      f.raise(f.floor + 3.9);
      f.loud = true;
    }, play(f, t, delta) {
      march(f, t, delta, 0.42);
      if (f.at(0.3)) { f.game.world.arena?.cheer(9); f.game.world.arena?.react('stor'); f.game.sound.once('jubel'); f.game.shudder?.(0.5, 500); }
    }, end: fallOut },
    // Kiki, høyt over dere. Hun er redd, og hun ser etter dere.
    { long: 5.6, go(f) {
      const { offering } = f.game.quest.fight;
      offering.update(0.01);
      offering.phase = 'redd';
      const { x, z } = offering.cage.position;
      f.stand(x + 1.1, z + 3.9, { x, z }, 0.24);
      f.raise(f.floor + 2.2);
    }, play(f, t, delta) {
      const { offering } = f.game.quest.fight;
      offering.swing = 0.12;
      offering.update(delta);
      if (f.at(0.5)) f.hear('sjimp-skrik', offering.cage.position, 1.4, 12);
      if (f.at(0.9)) f.think('“Help me!”', 1.8);
      if (f.at(3.1)) f.think('Kiki! Hold on!', 2);
    }, end(f) { const { offering } = f.game.quest.fight; if (offering.phase === 'redd') offering.phase = 'henger'; } },
    // Lavt bak Pip: bøddelen står mot lyset og venter. Scenen etterpå begynner med alle på de samme stedene, se BLOCK.
    { long: 5.2, go(f) {
      f.floor = f.game.bane.groundAt(BLOCK.pip.x, BLOCK.pip.z);
      const place = (who, spot, more) => f.hero({ ...spot, y: f.floor, heading: Math.atan2(BLOCK.headsman.x - spot.x, BLOCK.headsman.z - spot.z), who, ...more });
      f.pip = place(FRIENDS[2], BLOCK.pip);
      f.bo = place(FRIENDS[0], BLOCK.bo);
      f.guards = [];
      const mine = f.crew = {};
      loadHeadsman().then(({ file, size }) => {
        if (f.crew !== mine || f.over) return;
        const h = f.headsman = dressHeadsman(file, f.game.figureLight);
        h.root.scale.setScalar(size);
        h.root.position.set(BLOCK.headsman.x, f.floor, BLOCK.headsman.z);
        h.root.rotation.y = 0; // mot deg
        h.play('Stå');
        f.game.world.group.add(h.root);
        f.guards.push(h);
      }).catch((error) => { console.error(error); });
      // Til venstre for Pip, så hele bøddelen synes ved siden av ham.
      const eye = { x: BLOCK.headsman.x - 0.35, z: BLOCK.pip.z + 1.45 };
      f.stand(eye.x, eye.z, BLOCK.headsman, 0.24);
      f.raise(f.floor + 0.42);
      const ray = f.ray = shaft();
      const away = Math.atan2(BLOCK.headsman.x - eye.x, BLOCK.headsman.z - eye.z);
      ray.position.set(BLOCK.headsman.x + 1.3 * Math.sin(away), f.floor - 0.1, BLOCK.headsman.z + 1.3 * Math.cos(away));
      ray.rotation.y = away + Math.PI;
      f.game.world.group.add(ray);
    }, play(f, t, delta) {
      const { headsman, pip, bo } = f;
      for (const m of f.game.quest.fight.friends?.mates ?? []) m.chimp.root.visible = false; // de er med i bildet i stedet
      const up = new THREE.Vector3(BLOCK.headsman.x, f.floor + 2.6 * smooth(t, 1, 2.2), BLOCK.headsman.z); // de ser oppover ham
      for (const h of [pip, bo]) if (h) { h.to = up; h.pose(delta, { high: h === pip ? -0.05 + 0.008 * Math.sin(t * 34) * smooth(t, 1.8, 2.4) : 0, mood: 'scared' }); }
      headsman?.update(delta, f.game.head);
      f.ray.material.uniforms.uShow.value = smooth(t, 0.2, 1.4);
      const grip = headsman?.bones.Grep;
      if (grip) {
        headsman.root.updateWorldMatrix(true, true);
        f.game.sword.taken = { position: grip.getWorldPosition(new THREE.Vector3()), quaternion: grip.getWorldQuaternion(new THREE.Quaternion()), size: 1.7, glow: 0.25 };
        f.game.sword.filmed = true;
        f.game.sword.ride(delta);
      }
      if (f.at(0.5)) f.hear('tungeskritt', BLOCK.headsman, 1.1, 9);
      if (f.at(1.9)) { f.hear('metall', BLOCK.headsman, 1.2, 9); f.game.shudder?.(0.3, 200); }
      if (f.at(2.8)) f.hear('sjimp-klynk', BLOCK.pip, 1, 6);
    }, end(f) {
      fallOut(f);
      f.headsman = null;
      Object.assign(f.game.sword, { taken: null, filmed: false });
      f.ray.removeFromParent();
      f.ray.geometry.dispose();
      f.ray.material.dispose();
    } },
  ],
  // Dere er sammen igjen. Så går alarmen, vaktene kommer, og Mango forklarer hvordan dere skal komme dere hjem.
  romskip: [
    { long: 6, go(f) {
      const { game } = f;
      const { x, z } = f.start;
      const mates = game.quest.friends?.mates ?? [];
      game.world.setAlarm(false); // stille til de oppdager dere
      f.stand(x, z, { x: x + f.start.forward.x, z: z + f.start.forward.z }, -0.1);
      const { forward: a } = f.start;
      for (const [i, m] of mates.entries()) {
        const side = (i - (mates.length - 1) / 2) * 0.95;
        Object.assign(m.chimp, { x: x + 2 * a.x - side * a.z, z: z + 2 * a.z + side * a.x });
        m.chimp.ground = game.bane.groundAt(m.x, m.z);
        m.begin(i === 1 || mates.length < 2 ? 'hop' : 'beat', { length: 2.4 });
      }
    }, play(f, t, delta) {
      const { quest: { friends }, head, sound, world } = f.game;
      const mates = friends?.mates ?? [];
      const hugs = mates[mates.length > 1 ? 1 : 0];
      for (const m of mates) {
        m.chimp.root.visible = true;
        if (m === hugs && t > ALARM) startles(f, m, t - ALARM, delta); else m.update(delta, head, m.act ? null : { x: m.x, z: m.z, act: 'sit' });
      }
      if (f.at(2)) hugs?.begin('seek'); // og en klem
      if (f.at(0.8)) f.think('All of us!', 2.2);
      if (f.at(ALARM)) { world.setAlarm(true); sound.once('alarm'); f.game.shudder?.(0.5, 500); }
    }, end(f) { f.game.world.setAlarm(true); } },
    // Lavt i gangen: vaktene kommer løpende rett mot deg med spydene.
    { long: 4.4, go(f) {
      const [hall] = f.halls = hallOf(f);
      patrol(f, hall, [[-1, 11.4], [0.85, 12.6], [-0.1, 14.2]]);
      f.stand(hall(0.1, 0).x, hall(0.1, 0).z, hall(0, 12), 0.1);
      f.raise(f.floor + 0.5);
    }, play(f, t, delta) {
      storm(f, t, delta);
      if (f.at(0.6)) f.think('“They got out!\nStop them!”', 2.4);
      if (f.at(1.9)) f.hear('sjimp-klynk', f.halls[0](0, -2), 0.6, 6);
    }, end: fallOut },
    // Ryggene deres, side om side, og skipet foran dere.
    { long: 3.4, go(f) {
      const { x, z } = lineup(f);
      f.stand(x, z, f.game.quest.pod.position, -0.02);
    }, play(f, t, delta) {
      stare(f, delta);
      if (f.at(0.5)) f.think('We steal that ship\nand fly home!', 2.5);
    } },
    // Bo vet hva som mangler. Han ser ned på Pip, og så nikker han.
    portrait({ long: 2.9, far: [1.2, 1.15], turn: 20, high: -0.15, who: (f) => (lineup(f, 0.6), mate(f, 0)), beats: [
      [0, { mood: 'calm', to: (f) => f.game.quest.pod.position }],
      [1.1, { to: (f) => mate(f, 2)?.at(0, 0.7, 0) }],
      [1.5, { mood: 'happy' }],
    ], play(f, t, delta) {
      stare(f, delta);
      if (f.star?.to) { f.star.to = f.star.to.clone(); f.star.to.y -= nods(t, 1.8); }
      if (f.at(0.4)) f.think('But it needs\n2 fuel cells.', 2);
    } }),
    // Og så du, i det røde lyset. Først redd, og så ikke.
    portrait({ long: 2.9, far: [1.2, 0.85], turn: 20, who: (f) => (lineup(f, 0.6), f.outs[0]), beats: [
      [0, { mood: 'scared', to: (f) => f.star.at(-2.5, 1, 6) }],
      [1, { to: (f) => f.outs[1]?.at(0, 0.7, 0) ?? null }],
      [1.5, { mood: 'brave' }],
      [2, { to: (f) => f.game.quest.pod.position }],
    ], play(f, t, delta) {
      stare(f, delta);
      const red = 0.05 + 0.04 * Math.sin(5 * t);
      f.star?.chimp.figure.uniforms.uAura.value.set(red, 0.2 * red, 0.15 * red);
    } }),
    // Bak ryggene deres der du begynner. Innerst i gangen kommer de.
    { long: 4, go(f) {
      const [, hall] = f.halls;
      const row = [null, ...(f.game.quest.friends?.ids ?? [])];
      const heading = Math.atan2(f.start.forward.x, f.start.forward.z);
      f.outs = row.map((id, i) => f.hero({ ...hall([0.95, -1.05, 1.75, -1.95][i], [0.6, 0.9, 1.1, 0.4][i]), heading, who: FRIENDS[id] }));
      patrol(f, hall, [[-0.45, 12.4], [0.6, 13.6], [0.05, 15.6]]);
      f.stand(hall(0, -2.4).x, hall(0, -2.4).z, hall(0, 12), 0);
      f.raise(f.floor + 1.3);
    }, play(f, t, delta) {
      storm(f, t, delta);
      const back = 0.25 * smooth(t, 0.7, 1.2);
      for (const h of f.outs) if (h) { h.to = f.guards[0]?.root.position.clone().setY(f.floor + 1.3) ?? null; h.pose(delta, { high: 0.12 * Math.sin(Math.PI * smooth(t, 0.6, 1)), spin: -0.3 * back, mood: 'scared' }); }
      if (f.at(0.7)) f.think('They have ships too.\nHurry!', 2.3);
    }, end: fallOut },
  ],
};

// Øya langt ute, med et lys som blinker.
const DEEP = 16; // så langt ned i havet går den
function isle(x, z) {
  const group = new THREE.Group();
  // Land som går ned i havet. Foten må langt under vannet, ellers svever øya over horisonten som et romskip.
  const [stone, leaf] = ['#7d7269', '#5a5b4c'].map((color) => new THREE.MeshBasicMaterial({ color, fog: false }));
  const hill = (px, wide, tall) => {
    const rock = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), stone);
    const p = rock.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) { const n = 1 + 0.07 * Math.sin(p.getX(i) * 11 + px) + 0.05 * Math.sin(p.getX(i) * 23 + 2 * px); p.setY(i, p.getY(i) * n); }
    rock.scale.set(wide, tall + DEEP, wide * 0.4);
    rock.position.set(px, -DEEP, 0);
    group.add(rock);
  };
  hill(-9, 26, 9); hill(8, 22, 14); hill(20, 17, 6);
  // Palmer, så du ser at det er en øy.
  for (const [px, y, tall, lean] of [[-22, 2, 7, -0.2], [-16, 5, 8, 0.12], [-6, 7, 6, -0.1], [18, 6, 8, 0.2], [24, 2, 6, -0.12]]) {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.4, tall, 5).translate(0, tall / 2, 0), stone);
    trunk.position.set(px, y, 3); trunk.rotation.z = lean;
    for (let i = 0; i < 7; i++) {
      const frond = new THREE.Mesh(new THREE.ConeGeometry(0.75, 4.2, 4).translate(0, 2.1, 0), leaf);
      frond.position.y = tall; frond.scale.z = 0.3; frond.rotation.z = -2.1 + i * 0.7;
      trunk.add(frond);
    }
    group.add(trunk);
  }
  const c = Object.assign(document.createElement('canvas'), { width: 64, height: 64 });
  const pen = c.getContext('2d');
  const glow = pen.createRadialGradient(32, 32, 1, 32, 32, 31);
  glow.addColorStop(0, '#fff'); glow.addColorStop(0.2, '#ffd08a'); glow.addColorStop(1, 'rgba(255,150,60,0)');
  pen.fillStyle = glow; pen.fillRect(0, 0, 64, 64);
  const lamp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  lamp.scale.setScalar(11);
  lamp.position.set(9, 13.5, 4);
  group.add(lamp);
  group.position.set(x, -0.5, z);
  group.userData.lamp = lamp;
  return group;
}

export const hasFilm = (key) => key in FILMS;

export class Between extends Cuts {
  // dark er sant når det alt er mørkt.
  constructor(game, key, done, { dark = false } = {}) {
    super(game, FILMS[key], done, { clear: !dark, reel: key === 'arena' ? 'arena-2' : undefined });
    Object.assign(this, { key, waited: 0 });
  }

  get indoors() { return this.key === 'romskip'; } // det bak veggene tegnes ikke, se skjerming.js

  get mood() {
    if (this.key === 'arena' && THEMES.innmarsj) return { tension: 0.3, hunted: false, theme: 'innmarsj', heat: this.loud ? 1 : 0 };
    return { tension: 0.1, hunted: false };
  }

  // Mørkt til apene er hentet.
  ready(delta) {
    const { chapter, fight, friends } = this.game.quest;
    this.waited += delta;
    if (this.waited > PATIENCE) return true;
    if (this.file === undefined) return false;
    if (chapter?.rooms) return chapter.rooms.every((r) => r.booths.every((b) => b.ape));
    if (fight?.offering) return Boolean(fight.offering.kiki);
    return !friends?.ids?.length || friends.mates.length > 0;
  }

  dispose() { this.ship?.dispose(); super.dispose(); }
}
