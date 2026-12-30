// De korte filmene når du kommer til en ny bane. Apen spør om det du selv lurer på: hvor er vi, hvem har vennene mine, og hva må jeg gjøre nå?
// Hver film har én ting som forandrer seg mellom vennene, og ender med det du skal lete etter. Hver av dem vises én gang, og alle kan hoppes over.
import { formOf } from '../monstre/livsform.js';
import * as THREE from 'three';
import { CELL } from './bane.js';
import { FRIENDS } from './apeliv.js';
import { PrisonShip } from './fangeskip.js';
import * as look from './flater.js';
import { evenLight } from './helt.js';
import { Cuts } from './klipp.js';
import { portrait } from './naerbilde.js';
import { emerge, seesGate, submerge } from './sjoport.js';
import { THEMES } from './tema.js';
import { loadGuards } from './vakter.js';
import { Figure, loadFigure } from '../monstre/figur.js';

// Der alle står når bøddelen venter, i filmen og i scenen etterpå.
export const BLOCK = { you: { x: 33, z: 45 }, headsman: { x: 33, z: 40.3 }, pip: { x: 33.4, z: 42.1 }, bo: { x: 31.2, z: 43 } };
let man = null;
export const loadHeadsman = () => (man ??= loadFigure('./figurer/boddel.glb').then((file) => ({ file, size: 1 })).catch(() => loadGuards().then(({ f: file }) => ({ file, size: 1.6 })))); // kommer han ikke, tar en vakt plassen
// Hudfargen hans er malt på, så han skal ikke bleknes slik monstrene blir.
export function dressHeadsman(file, light) {
  const f = new Figure(file, light, { own: true, wet: 0.15, form: formOf('boddel') });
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

// Hvem som går hvor, målt til siden og framover: du først, og de to andre litt bak, i hver sin takt.
const FILE = [[0, 0.3], [1, -0.5], [-0.95, -0.85]];
const RHYTHM = [[1, 0, 0.8], [0.84, 0.45, 0.05], [1.22, 0.2, 0.3]]; // hvor fort de går i gang, forsprang i sekunder, og hvor mye de ser seg om

// Vaktene fører dere inn, med spydene i ryggen. back er hvor langt bak der du skal stå dere begynner.
function parade(f, back) {
  const { game } = f;
  const heading = Math.atan2(f.start.forward.x, f.start.forward.z);
  const [s, c] = f.road = [Math.sin(heading), Math.cos(heading)];
  const { x, z } = f.start;
  const at = (side, ahead) => ({ x: x + side * c + (ahead - back) * s, z: z - side * s + (ahead - back) * c });
  f.floor = game.bane.groundAt(x, z);
  f.outs = [null, ...(game.quest.fight.friends?.ids ?? [])].map((id, i) => f.hero({ ...at(...FILE[i]), y: f.floor, heading, who: FRIENDS[id] }));
  f.guards = [];
  const mine = f.crew = {};
  loadGuards().then(({ f: file }) => {
    if (f.crew !== mine || f.over) return;
    for (const [side, ahead] of [[-2.1, 0.9], [2.1, 0.9], [-1.7, -1.3], [1.7, -1.3]]) {
      const g = new Figure(file, game.figureLight, { own: true, form: formOf('vakt') });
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

// Alle går rett fram, i meter i sekundet. Vaktene går i takt, og apene gjør det ikke.
function march(f, t, delta, pace, moods = ['scared', 'brave', 'horror']) {
  const [s, c] = f.road;
  const gone = pace * t;
  for (const m of f.game.quest.fight.friends?.mates ?? []) m.chimp.root.visible = false; // de sitter klare til kampen
  for (const [i, h] of f.outs.entries()) {
    if (!h) continue;
    const [rate, ahead, sway] = RHYTHM[i];
    if (!h.stepped) { h.stepped = true; for (let k = 0; k < 4; k++) h.pose(ahead / 4, { moving: true, mood: 'scared' }); }
    const lags = 0.1 * Math.sin(t * (1.1 + 0.3 * i) + 2 * i); // henger etter og tar igjen
    const aside = 0.05 * Math.sin(t * 1.4 * rate + i);
    Object.assign(h.chimp, { x: h.x + (gone + lags) * s + aside * c, z: h.z + (gone + lags) * c - aside * s });
    h.to = new THREE.Vector3(h.x + 9 * s + (3 + 4 * sway) * Math.sin(t * (0.8 + 0.35 * i) + 2.4 * i), h.y + [3.5, 1.2, 4.5][i], h.z + 9 * c);
    h.pose(delta * rate, { moving: true, mood: moods[i] });
  }
  for (const g of f.guards) {
    g.root.position.set(g.x + gone * s, f.game.bane.groundAt(g.x, g.z), g.z + gone * c);
    g.update(delta, f.game.head);
  }
  if (Math.floor(t / STEP) !== Math.floor((t - delta) / STEP)) f.hear('steg', f.start, 1, 8);
}

// Vakter som går mot heading fra hvert sitt sted.
function enlist(f, spots, heading) {
  const { game } = f;
  f.floor = game.bane.groundAt(f.start.x, f.start.z);
  f.guards = [];
  const mine = f.crew = {};
  loadGuards().then(({ f: file }) => {
    if (f.crew !== mine || f.over) return;
    for (const [i, at] of spots.entries()) {
      const g = new Figure(file, game.figureLight, { own: true, form: formOf('vakt') });
      g.uniforms.uSkin.value = 0.6;
      g.uniforms.uAura?.value.set(0.03, 0.022, 0.018);
      Object.assign(g, at);
      g.root.position.set(g.x, f.floor, g.z);
      g.root.rotation.y = heading;
      g.play('Gå');
      if (g.now) g.now.time = 0.5 * i;
      game.world.group.add(g.root);
      f.guards.push(g);
    }
  }).catch((error) => { console.error(error); });
}

// Kiki henger igjen som før.
function hangs({ game: { quest: { fight: { offering } } } }) { offering.acting = null; if (offering.phase === 'redd') offering.phase = 'henger'; }

function fallOut(f) { f.crew = null; for (const g of f.guards ?? []) g.dispose(); f.guards = []; }

const LEAVES = 3.7; // sekunder før ufoen med Kiki skyter fart, i det første bildet av den

const ALARM = 0.7;  // sekunder ut i det siste bildet på romskipet
const COMES = 1;    // og når vaktene begynner å løpe
const CHARGE = 2.5; // meter i sekundet når vaktene stormer, like fort som i banen, se skipsvakter.js

// Den lange gangen på romskipet, målt fra der du begynner: hall(til siden, framover).
function hallOf(f) {
  const { x, z, forward: a } = f.start;
  f.floor = f.game.bane.groundAt(x, z);
  return (side, on) => ({ x: x + a.x * on - a.z * side, z: z + a.z * on + a.x * side });
}

// Der venn nummer i sitter foran deg når dere er sammen igjen, og hvem av dem som gir deg en klem.
function seated({ start: { x, z, forward: a }, game: { quest: { friends } } }, i) {
  const side = (i - ((friends?.ids?.length ?? 1) - 1) / 2) * 0.95;
  return { x: x + 2 * a.x - side * a.z, z: z + 2 * a.z + side * a.x };
}
const hugger = ({ game: { quest: { friends } } }) => ((friends?.mates.length ?? 0) > 1 ? 1 : 0);

// Vakter med spyd som løper mot kameraet. spots er [til siden, hvor langt unna] for hver av dem.
function patrol(f, hall, spots) {
  f.guards = [];
  const mine = f.crew = {};
  loadGuards().then(({ f: file }) => {
    if (f.crew !== mine || f.over) return;
    const { forward: a } = f.start;
    for (const [i, [side, far]] of spots.entries()) {
      const g = new Figure(file, f.game.figureLight, { own: true, form: formOf('vakt') });
      g.uniforms.uSkin.value = 0.6;
      g.uniforms.uWet.value = 0.12;
      g.uniforms.uTorch.value = 0.8; // det samme lyset som i banen
      g.uniforms.uAura?.value.set(0.06, 0.02, 0.016); // og litt rødt fra alarmen, så du ser dem i mørket
      g.at = hall(side, far);
      g.root.rotation.y = Math.atan2(-a.x, -a.z);
      g.play('Jakt', { fade: 0, speed: CHARGE / 3.08 });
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

const FILMS = {
  // Du mister sporet av Kiki, men hun lever. Alt er sett med dine egne øyne: du ligger i vannflaten, og så dykker du.
  havet: [
    // Porten førte deg feil, og det var meningen. Skipet tar Kiki med seg bort fra deg, helt til det er borte i tåka. Da er du alene, og så synker du.
    { long: 10.4, still: true, go(f) {
      const { game } = f;
      const { x, z } = f.start;
      f.stand(x, z, { x, z: z - 10 }, 0.16);
      f.sea = game.bane.groundAt(x, z); // vannflaten
      f.raise(f.sea + 0.42);
      f.ship = new PrisonShip(game, game.scene, look.prop('#6b4632', { light: [0.6, 0.66, 0.68], glow: 0.25 }), { up: -12, near: 0.5, shine: [0.36, 0.06, 0.12] });
      f.ship.seen = true; // navnet hennes er det du som roper
      f.ship.from.set(x - 3, z - 13);
      f.ship.to.set(x + 9, z - 62);
      f.ship.time = 3.5; // den henger alt der når det blir lyst
      f.hear('gisp', game.head, 0.8, 5);
    }, play(f, t, delta) {
      const { game } = f;
      f.ship.rush = 150 * smooth(t, LEAVES, LEAVES + 2.4) ** 2.5; // og så er den borte på et blunk
      f.ship.update(delta);
      if (f.at(LEAVES)) { game.sound.once('avgang'); game.shudder?.(0.7, 700); }
      if (f.at(0.7)) f.think('“Help me!”', 1.6);
      if (f.at(2.9)) f.think('Kiki! Come back!', 1.8);
      if (f.at(6.6)) f.think('It was a trap.', 2);
      // Bølgene løfter deg litt. Til slutt lukker vannet seg over deg.
      const down = smooth(t, 8.6, 10.4);
      f.raise(f.sea + 0.42 + 0.05 * Math.sin(t * 1.5) - 1.5 * down);
      if (f.at(9)) { game.sound.once('bobler'); game.shudder?.(0.4, 500); }
      f.dip = Math.max(f.dip, smooth(t, 9.1, 9.6));
    }, end(f) { f.ship.dispose(); f.ship = null; } },
    // Under flaten, med lyset fra porten foran deg.
    { long: 4.8, go(f) {
      const { bane } = f.game;
      const at = gateOf(bane);
      submerge(f, 'tang');
      seesGate(f, at);
      bane.seaDoor?.update(0, at);
      f.moves(0, 0, 0.3);
    }, play(f) { if (f.at(0.7)) f.think('Open this gate\nto save Kiki!', 3); }, end(f) { emerge(f); f.game.water.under = false; } },
  ],
  // Du tror du er hjemme. Det er du ikke.
  bum: [
    comesOut({ colour: 'gronn' }),
    { long: 4.2, go(f) { const { x, z } = f.start; f.stand(x, z, { x: x + 1, z: z + 10 }, 0.12); }, play(f) { if (f.at(0.8)) f.think('Sun! Are we home?', 2.4); } },
  ],
  // Du ser byen først. Kjempen kommer i neste film, se portfilm.js, og skjerfet til Bo ligger foran deg etterpå, se etterlatt.js.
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
    { long: 6, tape: 0, go(f) {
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
    { long: 5.4, tape: 6, go(f) {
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
    // Helt nede i sanden: vaktene kommer gående rett mot deg, og forbi på hver sin side.
    { long: 3.4, lens: 62, go(f) {
      const heading = Math.atan2(f.start.forward.x, f.start.forward.z);
      const [s, c] = f.road = [Math.sin(heading), Math.cos(heading)];
      const [x, z] = [f.start.x + 4.2 * s, f.start.z + 4.2 * c]; // et stykke inn på sanden, så de har plass bak seg
      f.outs = [];
      enlist(f, [[-0.75, 4], [0.85, 4.9], [-0.1, 6]].map(([side, far]) => ({ x: x + side * c - far * s, z: z - side * s - far * c })), heading);
      f.stand(x, z, { x: x - 9 * s, z: z - 9 * c }, 0.22);
      f.raise(f.floor + 0.55);
    }, play(f, t, delta) {
      march(f, t, delta, 0.8);
      if (f.at(0.2)) f.hear('metall', f.start, 1, 7);
      if (f.at(1.5)) f.hear('tungeskritt', f.start, 0.8, 7);
    }, end: fallOut },
    // Kiki, høyt over dere. Hun er redd, og hun ser etter dere.
    { long: 3.4, lens: 50, go(f) {
      const { offering } = f.game.quest.fight;
      f.watch = () => offering.cage.position;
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
    }, end: hangs },
    // Så ser hun deg. Dere ser rett på hverandre, og hun blir ikke like redd.
    { long: 4.4, lens: 44, go(f) {
      const { offering } = f.game.quest.fight;
      const { start: { x, z } } = f;
      offering.phase = 'redd';
      offering.swing = 0.02;
      offering.acting = (k) => {
        const { t } = f;
        const eyes = t < 0.5 ? k.spot(2.2, -0.6, 2.4) : t < 0.95 ? k.spot(-1.6, -0.4, 2.6) : f.game.head;
        const ease = smooth(t, 1.8, 2.5);
        return { look: eyes, mood: t < 1.2 ? 'horror' : t < 2.1 ? 'sad' : 'brave', hands: { L: k.spot(0.42, 0.95 - 0.08 * ease, 0.1), R: k.spot(-0.42, 0.95, 0.1) } };
      };
      offering.update(0.01);
      const { position: p } = offering.cage;
      const way = Math.atan2(x - p.x, z - p.z) + 0.3;
      const far = f.game.inVR ? 1.15 : 1.3;
      f.stand(p.x + far * Math.sin(way), p.z + far * Math.cos(way), p, 0);
      f.raise(offering.high + 0.04 + 0.72 * FRIENDS[1].size);
      if (offering.kiki) offering.kiki.heading = way - 0.25;
      f.moves(0, 0, 0.05);
    }, play(f, t, delta) {
      f.game.quest.fight.offering.update(delta);
      if (f.at(1.7)) f.think('Kiki! Hold on!', 2.2);
      if (f.at(2.2)) f.hear('apeop-kiki', f.game.head, 0.6, 5);
    }, end: hangs },
    // Bo og Pip, tett på, mens de går. Bildet rygger foran dem. Pip er livredd, og Bo er det også, men han vil ikke vise det.
    { long: 3.8, lens: 48, go(f) {
      parade(f, 0.4);
      const { x, z } = f.start;
      const [s, c] = f.road;
      const eye = { x: x + 1.75 * s, z: z + 1.75 * c };
      f.stand(eye.x, eye.z, { x: x - 2 * s, z: z - 2 * c }, 0);
      f.raise(f.floor + 0.85);
      f.moves(0, 0, -0.42);
    }, play(f, t, delta) {
      march(f, t, delta, 0.42, ['sad', t < 2 ? 'scared' : 'brave', 'horror']);
      if (f.at(0.6)) f.think('“There are so many\nof them...”', 2.2);
      if (f.at(0.5)) f.hear('sjimp-klynk', f.game.head, 0.8, 5);
    }, end: fallOut },
    // Lavt bak Pip: bøddelen står mot lyset og venter. Scenen etterpå begynner med alle på de samme stedene, se BLOCK.
    { long: 5.2, tape: 17, go(f) {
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
  // Dere er sammen igjen, og Pip har funnet en vei hjem. Så går alarmen, og vaktene du ser komme, er de samme som du møter når filmen er slutt.
  romskip: [
    { long: 5, go(f) {
      const { game } = f;
      const { x, z, forward: a } = f.start;
      game.world.setAlarm(false); // stille til de oppdager dere
      f.stand(x, z, { x: x + a.x, z: z + a.z }, -0.1);
      for (const [i, m] of (game.quest.friends?.mates ?? []).entries()) {
        Object.assign(m.chimp, seated(f, i));
        m.chimp.ground = game.bane.groundAt(m.x, m.z);
        m.begin(i === hugger(f) ? 'hop' : 'beat', { length: 2.4 });
      }
    }, play(f, t, delta) {
      const mates = f.game.quest.friends?.mates ?? [];
      for (const m of mates) { m.chimp.root.visible = true; m.update(delta, f.game.head, m.act ? null : { x: m.x, z: m.z, act: 'sit' }); }
      if (f.at(2)) mates[hugger(f)]?.begin('seek'); // og en klem
      if (f.at(0.8)) f.think('All of us!', 2.2);
    } },
    // Pip, der han alt satt, med de andre ved siden av. Han leter i hodet, og så har han det.
    portrait({ long: 3.6, far: [1.15, 1], turn: 14, high: 0.05, who(f) {
      const { friends } = f.game.quest;
      const ids = friends?.ids ?? [];
      for (const m of friends?.mates ?? []) m.chimp.root.visible = false;
      const { forward: a } = f.start;
      f.outs = ids.map((id, i) => f.hero({ ...seated(f, i), heading: Math.atan2(-a.x, -a.z), who: FRIENDS[id] }));
      return f.outs[ids.indexOf(2)] ?? f.outs[0] ?? null;
    }, beats: [
      [0, { mood: 'busy', to: (f) => f.star.at(1.4, 1.5, 2) }],
      [0.7, { to: (f) => f.star.at(-1, 1.5, 2) }],
      [1.1, { mood: 'happy', to: (f) => f.game.head }],
    ], play(f, t, delta) {
      for (const h of f.outs) if (h && h !== f.star) { h.to = f.star?.at(0, 0.7, 0) ?? null; h.pose(delta, { mood: 'calm' }); }
      if (f.at(1.1)) { f.think('“I know where\nthey park a ship!”', 2.2); f.hear('apeop-pip', f.game.head, 0.5, 4); }
    } }),
    // Skipet, helt alene i hangaren.
    { long: 4.4, go(f) {
      const { bane, quest: { pod } } = f.game;
      const [x, z] = near(bane, pod.position, 7.5, 0.55);
      f.stand(x, z, pod.position, 0);
      f.raise(bane.groundAt(x, z) + 1.5);
      f.moves(0.22, 0, 0.3);
    }, play(f) { if (f.at(0.7)) f.think('“It is locked.\nI can hack it!”', 2.6); } },
    // Bak ryggene deres der du begynner. Alarmen går, og innerst i gangen kommer de.
    { long: 5, go(f) {
      const hall = hallOf(f);
      const heading = Math.atan2(f.start.forward.x, f.start.forward.z);
      f.outs = [null, ...(f.game.quest.friends?.ids ?? [])].map((id, i) => f.hero({ ...hall([0.95, -1.05, 1.75, -1.95][i], [0.6, 0.9, 1.1, 0.4][i]), heading, who: FRIENDS[id] }));
      patrol(f, hall, [[-0.3, 13], [-1.3, 14.2]]);
      f.stand(hall(0, -2.4).x, hall(0, -2.4).z, hall(0, 12), 0);
      f.raise(f.floor + 1.3);
    }, play(f, t, delta) {
      storm(f, Math.max(0, t - COMES), delta);
      if (f.at(ALARM)) { f.game.world.setAlarm(true); f.game.sound.once('alarm'); f.game.shudder?.(0.5, 500); }
      const jump = Math.sin(Math.PI * smooth(t, ALARM, ALARM + 0.4));
      for (const [i, h] of f.outs.entries()) if (h) { h.to = t > ALARM ? f.guards[0]?.root.position.clone().setY(f.floor + 1.3) ?? null : h.at([-1, 1, -1, 1][i], 0.7, 1); h.pose(delta, { high: 0.12 * jump, mood: t > ALARM ? 'scared' : 'happy' }); }
      if (f.at(1.6)) f.think('Guards!\nStay together!', 2.3);
    }, end(f) {
      f.game.world.setAlarm(true);
      f.game.quest.patrol?.comes(f.guards.map((g) => g.root.position.clone()), f.start);
      fallOut(f);
    } },
  ],
};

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
