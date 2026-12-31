// Spillene i lekeboksen i Sandbox: fotball med kjempeballen, den varme kokosnøtta og monsterjakta.
// Den som leder, holder styr på hvordan det står, og sier det til de andre. Alle tegner det selv. Navnene i now er slik de er på nettet, se wire() i fellesskap.js,
// så den som tar over når lederen går, bare fortsetter.
import * as THREE from 'three';
import { CELL } from './bane.js';
import { lightAt, lit } from './duellting.js';
import { MOST, kinds } from './lekedyr.js';
import { Pile, air } from './ruinlys.js';
import { clock as mmss } from './smaatt.js';
import { Drops } from './vann.js';

export const GAMES = {
  football: { name: 'FOOTBALL', about: 'First to 5 goals', tone: '#4ac8ff' },
  coconut: { name: 'HOT COCONUT', about: 'Pass it on before it blows!', tone: '#ff8a3c' },
  hunt: { name: 'MONSTER HUNT', about: 'Bonk 10 together', tone: '#a4e23c' },
};
export const TEAMS = [{ name: 'Pink', tone: '#ff4f9e' }, { name: 'Blue', tone: '#3fb4ff' }];

const WINS = 5;            // mål, og smell med kokosnøtta
const HUNTED = 10;         // monstre
const [HALF, LEAST] = [9, 3.6]; // fra midten av banen til målet, på det meste og det minste
const [WIDE, TALL, DEEP] = [2.7, 1.95, 0.85];
const NEAR = 15;           // er banen lenger unna enn dette, flyttes du dit
const FUSE = [13, 21];     // sekunder til den smeller
const TOUCH = 0.85;        // så nær må du være for å gi den videre
const COOLS = 1.1;         // sekunder før den kan gis videre igjen
const LIES = 2.2;          // sekunder en ape ligger etter smellet
const REST = 3;            // sekunder mellom mål, og mellom smell
const SAYS = 1;            // sekunder mellom hver gang lederen sier hvordan det står
const LOST = 6;            // hører vi ingenting på så lenge, er spillet slutt
const FULL = 4;            // så mange er det om å spille, med apene
const RINGS = 9;

const V = (...a) => new THREE.Vector3(...a);
const M = () => new THREE.Matrix4();
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const between = (a, b) => a + (b - a) * Math.random();
const short = (x) => Math.round(x * 100) / 100;
const human = (w) => /^s(\d|undefined|null)$/.test(w);

// Målet: stolper av tre med surret tau, et nett av tau, og puter i lagets farge. Åpningen er mot pluss z.
const tau = [1.75, 1.45, 0.95];
function goal(tint) {
  const p = new Pile();
  const wood = [1.7, 1.08, 0.6];
  const [w, h, d] = [WIDE / 2, TALL, DEEP];
  const smooth = (g) => { const { uv } = g.attributes; for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.31, 0.57); return g; };
  for (const s of [-1, 1]) {
    p.add(new THREE.CylinderGeometry(0.06, 0.075, h + 0.16, 12), M().makeTranslation(s * w, h / 2 + 0.06, 0), wood, 0.45);
    p.add(smooth(new THREE.CylinderGeometry(0.105, 0.105, 0.9, 16)), M().makeTranslation(s * w, 0.55, 0), tint);
    for (const y of [0.1, 1]) p.add(smooth(new THREE.TorusGeometry(0.1, 0.022, 7, 18).rotateX(Math.PI / 2)), M().makeTranslation(s * w, y, 0), tau);
    for (const y of [-0.045, 0, 0.045]) p.add(smooth(new THREE.TorusGeometry(0.074, 0.019, 7, 16).rotateX(Math.PI / 2)), M().makeTranslation(s * w, h - 0.06 + y, 0), tau);
    p.tube([s * w, h, 0], [s * w * 0.94, 0.03, -d], 0.035, wood, 8);
    p.add(smooth(new THREE.SphereGeometry(0.085, 14, 10)), M().makeTranslation(s * w, h + 0.16, 0), tint);
  }
  p.add(new THREE.CylinderGeometry(0.055, 0.055, 2 * w + 0.34, 12).rotateZ(Math.PI / 2), M().makeTranslation(0, h, 0), wood, 0.45);
  p.tube([-w * 0.94, 0.04, -d], [w * 0.94, 0.04, -d], 0.035, wood, 8);
  // Nettet henger litt slakt mellom tverrliggeren og bakken.
  const at = (u, v) => { const s = 1 - 0.06 * v; const sag = 0.1 * Math.sin(Math.PI * v) * (1 - 0.6 * Math.abs(u)); return [u * w * s, h * (1 - v) + 0.04 * v, -d * v - sag]; };
  const [across, down] = [12, 9];
  const rope = (a, b) => p.rod(a, b, 0.008, tau, 4);
  for (let i = 0; i <= across; i++) for (let k = 0; k < down; k += 3) rope(at((2 * i) / across - 1, k / down), at((2 * i) / across - 1, (k + 3) / down));
  for (let k = 1; k < down; k++) for (let i = 0; i < across; i += 4) rope(at((2 * i) / across - 1, k / down), at((2 * (i + 4)) / across - 1, k / down));
  for (const s of [-1, 1]) for (let i = 1; i < 6; i++) { const [x, y, z] = at(s, i / 6); rope([s * w, y, 0], [x, y, z]); if (i < 5) rope([s * w, y, z * 0.55], [s * w, 0.03, z * 0.55]); }
  return p.geometry();
}

// Kokosnøtta med de tre øynene, tau rundt og en lunte som brenner i enden.
const TIP = [0.075, 0.27, 0.02];
function bomb(p) {
  const shell = new THREE.SphereGeometry(0.15, 32, 20);
  const at = shell.attributes.position;
  const v = V();
  for (let i = 0; i < at.count; i++) { // furer og litt ujevnt, som på et skall
    v.fromBufferAttribute(at, i);
    const a = Math.atan2(v.x, v.z);
    v.multiplyScalar(1 - 0.045 * Math.abs(Math.cos(3.5 * a)) ** 8 + 0.012 * Math.sin(9 * a + 14 * v.y));
    at.setXYZ(i, v.x, v.y * 1.06, v.z);
  }
  shell.computeVertexNormals();
  p.add(shell, M(), [0.95, 0.52, 0.27], 1.4);
  const eye = (x, y, r) => { const z = Math.sqrt(0.0225 - x * x - y * y) - 0.012; p.add(new THREE.SphereGeometry(r, 14, 10).scale(1, 1.15, 0.7), M().makeTranslation(x, y, z), [0.1, 0.06, 0.05]); };
  eye(-0.052, 0.035, 0.026); eye(0.052, 0.035, 0.026); eye(0, -0.045, 0.031);
  p.add(new THREE.TorusGeometry(0.04, 0.014, 8, 20).rotateX(Math.PI / 2), M().makeTranslation(0, 0.155, 0), tau);
  const fuse = new THREE.CatmullRomCurve3([V(0, 0.14, 0), V(0.005, 0.2, 0), V(0.035, 0.245, 0.01), V(...TIP)]);
  p.add(new THREE.TubeGeometry(fuse, 12, 0.009, 7), M(), tau);
  p.add(new THREE.SphereGeometry(0.02, 12, 8), M().makeTranslation(...TIP), [4, 2.4, 0.6]);
}

// Ringene på bakken viser laget til hver, og hvem som har kokosnøtta.
const rings = () => {
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: { uTime: air.uTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vAt; varying vec3 vTone; void main() { vAt = uv * 2.0 - 1.0; vTone = instanceColor; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`uniform float uTime; varying vec2 vAt; varying vec3 vTone;
      void main() {
        float r = length(vAt), a = atan(vAt.x, vAt.y) * 3.0 + uTime * 1.6;
        float line = smoothstep(0.1, 0.0, abs(r - 0.82)) * (0.6 + 0.4 * smoothstep(-0.3, 0.3, sin(a))) + 0.22 * smoothstep(0.82, 0.35, r) * step(0.2, r);
        gl_FragColor = vec4(vTone * line, 1.0);
        #include <colorspace_fragment>
      }`,
  }), RINGS);
  mesh.setColorAt(0, new THREE.Color());
  Object.assign(mesh, { count: 0, frustumCulled: false, visible: false });
  return mesh;
};

export class Games {
  constructor(range) {
    Object.assign(this, { range, game: range.game, bane: range.bane, now: null, clock: 0, said: 0, heard: 0, goals: [], down: new Map(), tick: 0, wander: 0 });
    this.rings = rings();
    range.group.add(this.rings);
  }

  get leads() { return this.range.net.leads; }

  get kind() { return this.now?.k ?? null; }

  id(f) { return this.range.net.wire(f.id); }

  who(w) { return this.range.find(this.range.net.local(w)); }

  nameOf(w) { const id = this.range.net.local(w); return id === 'you' ? 'You' : this.range.match.get(id)?.name ?? 'Someone'; }

  // Vennene deler seg etter plassen sin i rommet, og apene fyller opp laget med færrest.
  get teams() {
    const [people, apes] = [[], []];
    for (const f of this.range.fighters) (human(this.id(f)) ? people : apes).push(this.id(f));
    const teams = new Map(people.map((w) => [w, (Number(w[1]) || 0) % 2]));
    let [pink, blue] = [0, 1].map((t) => [...teams.values()].filter((x) => x === t).length);
    for (const w of apes.sort()) { const t = pink <= blue ? 0 : 1; teams.set(w, t); if (t) blue++; else pink++; }
    return teams;
  }

  // --- Starte og stoppe ---

  // Noen valgte et spill i lekeboksen, eller stoppet det.
  ask(kind) { if (this.leads) this.begin(kind); else this.range.net.tell('ber', { k: kind ?? 0 }, this.range.net.boss); }

  asked(kind) { if (kind === 0) this.begin(null); else if (Object.hasOwn(GAMES, kind)) this.begin(kind); }

  begin(kind) {
    const { range } = this;
    if (this.now) this.end();
    if (!kind) return;
    const now = { k: kind, p: 'on', l: 0, t: 0 };
    const people = range.fighters.filter((f) => !f.bot).length;
    if (kind !== 'hunt' && range.many + people - range.net.pals.length < FULL) range.set({ apes: Math.min(3, FULL - 1) }); // for få til å spille
    if (kind === 'football') {
      now.c = this.pitch();
      if (!now.c) { this.game.say('No room here!', 1.8); return; }
      Object.assign(now, { s: [0, 0], l: 1.5, p: 'rest' });
    }
    if (kind === 'coconut') Object.assign(now, { p: 'rest', l: 2.5, i: null, b: {} });
    if (kind === 'hunt') { now.n = 0; this.was = range.beasts.mood; range.beasts.clear(); if (this.was === 'friendly') range.set({ mood: 'hungry' }); }
    this.share(now);
  }

  end() {
    const { range, now } = this;
    if (this.leads && now) {
      if (now.b && now.k === 'football') range.toys.remove(now.b, true);
      if (now.k === 'hunt') { range.beasts.clear(); if (this.was) range.set({ mood: this.was }); }
    }
    this.was = null;
    this.share(null);
  }

  share(now) {
    this.apply(now);
    this.said = SAYS;
    this.range.net.tell('spill', now ?? { k: 0 });
  }

  // Det lederen sier. Alt sjekkes, for det kommer utenfra.
  hears(d) {
    this.heard = this.clock;
    if (d.k === 0) { if (this.now) this.apply(null); return; }
    const fine = (x, most = 1e4) => Number.isFinite(x) && Math.abs(x) <= most;
    if (!Object.hasOwn(GAMES, d.k) || !['on', 'rest', 'over'].includes(d.p) || !fine(d.l) || !fine(d.t)) return;
    if (d.k === 'football' && !(Array.isArray(d.c) && d.c.length === 5 && d.c.every((x) => fine(x, 500)) && Array.isArray(d.s) && d.s.length === 2 && d.s.every((x) => fine(x, WINS)))) return;
    if (d.k === 'coconut' && !(d.b && typeof d.b === 'object' && Object.values(d.b).every((x) => fine(x, 99)) && (d.i === null || typeof d.i === 'string'))) return;
    if (d.k === 'hunt' && !fine(d.n, HUNTED)) return;
    this.apply({ k: d.k, p: d.p, l: d.l, t: d.t, c: d.c, s: d.s, i: d.i, b: d.b, n: d.n });
  }

  // Slik står det nå. Er noe nytt siden sist, ser og hører du det.
  apply(now) {
    const { range } = this;
    const before = this.now;
    this.now = now;
    if (String(before?.c) !== String(now?.c)) this.raise(now?.c);
    if (range.box?.open && before?.k !== now?.k) range.box.draw();
    if (!now) { if (before && before.p !== 'over') this.game.say('Game over!', 1.5); return; }
    if (before?.k !== now.k) { this.opens(now); return; }
    if (now.k === 'football') for (const t of [0, 1]) if (now.s[t] > before.s[t]) this.scored(t, now);
    if (now.k === 'coconut') {
      for (const [w, n] of Object.entries(now.b)) if (n > (before.b[w] ?? 0)) this.blows(w);
      if (now.i && now.i !== before.i) this.passed(now.i);
      if (now.p === 'over' && before.p !== 'over') this.podium(Object.fromEntries(range.fighters.map((f) => [this.id(f), -(now.b[this.id(f)] ?? 0)])));
    }
    if (now.k === 'hunt' && now.n > before.n) {
      range.fill();
      if (now.p === 'over') { this.cheer(); this.game.say(`All ${HUNTED} in ${mmss(now.t)}!`, 4); } else this.game.say(`${HUNTED - now.n} to go!`, 1.2);
    }
  }

  opens(now) {
    const { game } = this;
    game.sound.once('horn', 0.7);
    if (now.k === 'football') { const t = this.teams.get(this.id({ id: 'you' })) ?? 0; this.kickoff(t); game.say(`You are ${TEAMS[t].name}!\nShoot at the ${TEAMS[1 - t].name.toLowerCase()} goal!`, 3.5); }
    if (now.k === 'coconut') game.say('Hot coconut!\nTouch someone to pass it on.', 3.5);
    if (now.k === 'hunt') { this.range.fill(); game.say(`Monster hunt!\nBonk ${HUNTED} together.`, 3); }
  }

  // Ligger banen et stykke unna, settes du foran ditt eget mål.
  kickoff(t) {
    const { game, range, now } = this;
    const [x, , z, turn, half] = now.c;
    if (gap(game.head, { x, z }) < NEAR || game.trip || game.scare) return;
    const s = (t ? 1 : -1) * (half - 1.8);
    const side = 0.7 * ((game.together.room.seat ?? 0) % 4 > 1 ? 1 : -1);
    const at = { x: x + Math.sin(turn) * s + Math.cos(turn) * side, z: z + Math.cos(turn) * s - Math.sin(turn) * side };
    range.puffs.puff(game.head.x, game.head.y, game.head.z, 0.6, 0.8, 0, 0.4, 0);
    const look = Math.atan2(x - at.x, z - at.z);
    game.place({ x: at.x / CELL - 0.5, y: at.z / CELL - 0.5, turn: 2 - look / (Math.PI / 2) });
    game.sound.once('gjennom');
  }

  cheer() {
    const { range, game } = this;
    game.sound.once('jubel');
    game.shudder?.(0.6, 250);
    for (const f of range.fighters) if (!f.down) range.confetti(f.id === 'you' ? game.head.clone().addScaledVector(game.forward, 1.2) : f.chest);
  }

  scored(t, now) {
    const { range, game } = this;
    const at = V(...this.mouth(1 - t));
    for (let i = 0; i < 3; i++) range.confetti(at.clone().add(V(between(-1, 1), between(0.6, 2), between(-1, 1))));
    game.sound.from('jubel', at.toArray(), { level: 1, reach: 14 });
    if (range.net.leads) for (const f of range.fighters) if (f.bot && this.teams.get(this.id(f)) === t && !f.bot.act) f.bot.stop('beat', 2);
    if (now.p === 'over') { this.cheer(); game.say(`${TEAMS[t].name} wins!\n${now.s[0]} : ${now.s[1]}`, 5); } else game.say(`GOAL!\n${TEAMS[0].name} ${now.s[0]} : ${now.s[1]} ${TEAMS[1].name}`, 2.4);
  }

  passed(w) {
    const { game } = this;
    this.cool = COOLS;
    this.tick = 0;
    const f = this.who(w);
    if (w === this.id({ id: 'you' })) { game.say('You have it! Run!', 1.6); game.shudder?.(1, 220); game.sound.once('alarm', 0.35); } else if (f) game.sound.from('kast', f.chest.toArray(), { level: 0.8, reach: 8 });
  }

  // Det smeller hos den som har den.
  blows(w) {
    const { range, game } = this;
    const f = this.who(w);
    if (!f) return;
    const at = f.id === 'you' ? game.head.clone().addScaledVector(game.forward, 0.7).setY(game.head.y - 0.35) : f.chest.clone();
    range.arms?.rockets.blasts.burst(at, 1.7, false);
    for (let i = 0; i < 8; i++) range.puffs.puff(at.x, at.y, at.z, 0.4, 1.1, Math.sin(i * 0.785) * 2.4, 1.6, Math.cos(i * 0.785) * 2.4);
    game.sound.from('eksplosjon', at.toArray(), { level: 1, reach: 14 });
    const way = Math.random() * 6.283;
    if (f.id === 'you') {
      game.shudder?.(1, 420);
      if (!game.trip && !game.scare) range.gear.fling(V(Math.sin(way) * 2.6, 7.4, Math.cos(way) * 2.6));
      game.say('BOOM!', 1.6);
    } else {
      if (f.bot) { range.apes.knock(f.bot, { x: f.bot.x + Math.sin(way), z: f.bot.z + Math.cos(way) }, 'granat'); this.down.set(f.bot, LIES); }
      game.say(`BOOM!\n${this.nameOf(w)}!`, 1.6);
    }
    range.toys.blast(at, 2);
  }

  podium(points) {
    const best = Math.max(...Object.values(points));
    const winners = Object.keys(points).filter((w) => points[w] === best).map((w) => this.nameOf(w));
    this.cheer();
    this.game.say(winners.length === 1 ? `${winners[0]} ${winners[0] === 'You' ? 'win' : 'wins'}!` : `${winners.slice(0, 2).join(' and ')} win!`, 5);
  }

  // --- Fotballbanen ---

  // Det lengste flate stykket i nærheten av deg: midten, retningen og hvor langt det er til målene.
  pitch() {
    const { bane, range, game } = this;
    const you = { x: game.head.x, z: game.head.z, y: bane.floorFor(game.head.x, game.head.z, game.head.y - 0.45) };
    const near = bane.field ? { ...bane.field, y: bane.floorFor(bane.field.x, bane.field.z, 9) } : you;
    const spots = [near, ...range.places.map((p) => ({ x: p.x, z: p.z, y: p.y ?? bane.floorFor(p.x, p.z, 0) })).sort((a, b) => gap(a, near) - gap(b, near)).slice(0, 26)];
    const steps = (p, turn, sign) => {
      let far = 0;
      const last = [-1.35, 0, 1.35].map((off) => ({ x: p.x + Math.cos(turn) * off, z: p.z - Math.sin(turn) * off, y: p.y }));
      if (last.some((q) => bane.wallsBetween(p.x, p.z, q.x, q.z) || !bane.isInside(q.x, q.z))) return 0;
      for (; far < HALF + 1.5; far += 0.5) {
        for (const q of last) {
          const [x, z] = [q.x + Math.sin(turn) * 0.5 * sign, q.z + Math.cos(turn) * 0.5 * sign];
          if (!bane.isInside(x, z) || bane.wallsBetween(q.x, q.z, x, z) || bane.furniture.touches(x, q.y + 0.4, z, 0.15) || range.sunk(x, z) || (bane.messy && gap(bane.messy, { x, z }) < bane.messy.r)) return far;
          const y = bane.floorFor(x, z, q.y + 0.3);
          if (Math.abs(y - q.y) > 0.24 || Math.abs(y - p.y) > 0.7) return far;
          Object.assign(q, { x, y, z });
        }
      }
      return far;
    };
    let best = null;
    for (const p of spots) {
      for (let k = 0; k < 8; k++) {
        const turn = (k * Math.PI) / 8;
        const [a, b] = [steps(p, turn, 1), steps(p, turn, -1)];
        const half = Math.min(HALF, (a + b) / 2 - DEEP - 0.2);
        const open = [-0.8, 0, 0.8].every((s) => bane.roofOver(p.x + Math.sin(turn) * half * s, p.z + Math.cos(turn) * half * s, p.y + 0.5) - p.y > 2.6); // ikke under et lavt loft
        const good = half - 0.12 * gap(p, near) - (open ? 0 : 5);
        if (half >= LEAST && (!best || good > best.good)) best = { good, half, turn, x: p.x + (Math.sin(turn) * (a - b)) / 2, z: p.z + (Math.cos(turn) * (a - b)) / 2, y: p.y };
      }
      if (best?.good > HALF - 1.5) break;
    }
    return best && [best.x, bane.floorFor(best.x, best.z, best.y + 0.3), best.z, best.turn, best.half].map(short);
  }

  // Midt i målet til dette laget.
  mouth(t) {
    const [x, y, z, turn, half] = this.now.c;
    const s = t ? 1 : -1;
    const at = [x + Math.sin(turn) * half * s, 0, z + Math.cos(turn) * half * s];
    at[1] = this.bane.floorFor(at[0], at[2], y + 0.5);
    return at;
  }

  // Setter opp målene, eller tar dem ned.
  raise(c) {
    const { range } = this;
    for (const m of this.goals) { range.puffs.puff(m.position.x, m.position.y + 0.8, m.position.z, 1, 0.8, 0, 0.4, 0); m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); }
    this.goals = [];
    if (!c || !range.arms || !range.light) return;
    for (const t of [0, 1]) {
      const [x, y, z] = this.mouth(t);
      const paint = lit(range.arms.mats.thing.uniforms.uMap.value, { pale: 0.9, bright: 1.9, shine: 0.4 });
      paint.uniforms.uLit.value.fromArray(lightAt(range.light, x, y + 1, z)).multiplyScalar(1.25).max(V(0.55, 0.55, 0.6));
      paint.side = THREE.DoubleSide;
      const mesh = new THREE.Mesh(goal(t ? [0.35, 1.5, 3] : [3, 0.55, 1.5]), paint);
      mesh.position.set(x, y, z);
      mesh.rotation.y = c[3] + (t ? Math.PI : 0); // åpningen er mot midten
      range.group.add(mesh);
      range.puffs.puff(x, y + 0.8, z, 1.2, 0.9, 0, 0.5, 0);
      this.goals.push(mesh);
    }
    this.game.cold = true;
  }

  get ball() { return this.range.toys.toys.find((t) => t.id === this.now?.b) ?? null; }

  football(dt) {
    const { now, range } = this;
    const [x, y, z, turn, half] = now.c;
    let { ball } = this;
    for (const b of range.apes?.bots ?? []) if (b.pause <= 0 && gap(b, { x, z }) > NEAR + 6) range.apes.enter(b, { x: x + between(-1.5, 1.5), y, z: z + between(-1.5, 1.5) }); // en som kom til midt i kampen
    if (now.p === 'rest') {
      if ((now.l -= dt) > 0) return;
      if (ball) range.toys.remove(ball.id, true);
      ball = range.toys.add('huge', V(x, y + 1.6, z), V(between(-0.6, 0.6), 1, between(-0.6, 0.6)));
      this.share({ ...now, b: ball.id, p: 'on', l: 0 });
      return;
    }
    if (!ball) { this.share({ ...now, p: 'rest', l: 1 }); return; } // noen ryddet den bort
    const [dx, dz] = [ball.at.x - x, ball.at.z - z];
    const [along, aside] = [dx * Math.sin(turn) + dz * Math.cos(turn), dx * Math.cos(turn) - dz * Math.sin(turn)];
    if (Math.abs(along) > half + 0.05 && Math.abs(along) < half + 1.6 && Math.abs(aside) < WIDE / 2 && ball.at.y - ball.r < y + TALL * 0.75 && !ball.holder) {
      const t = along > 0 ? 0 : 1; // det blå målet er foran, så der er det rosa som scorer
      const s = now.s.map((n, i) => n + (i === t ? 1 : 0));
      this.share({ ...now, s, p: s[t] >= WINS ? 'over' : 'rest', l: REST });
      return;
    }
    // Er den for langt unna eller ligger fast, kommer en ny.
    const stuck = Math.abs(along) > half + 2 || Math.abs(aside) > 7 || Math.abs(ball.at.y - y) > 6 || (ball.rest && !range.fighters.some((f) => gap(f.at, ball.at) < 3));
    this.idle = stuck ? (this.idle ?? 0) + dt : 0;
    if (this.idle > 5) { this.idle = 0; this.share({ ...now, p: 'rest', l: 0.1 }); }
  }

  // Den nærmeste på hvert lag går etter ballen, og resten passer sitt eget mål.
  plays(b) {
    const { ball, now, range } = this;
    if (!ball || now.p !== 'on') return null;
    const teams = this.teams;
    const t = teams.get(b.name);
    const mine = range.fighters.filter((f) => f.bot && teams.get(this.id(f)) === t).sort((p, q) => gap(p.at, ball.at) - gap(q.at, ball.at));
    const [gx, , gz] = this.mouth(1 - t);
    const way = Math.atan2(gx - ball.at.x, gz - ball.at.z);
    if (mine[0]?.bot !== b) {
      const [hx, , hz] = this.mouth(t);
      return { x: hx + (ball.at.x - hx) * 0.35, z: hz + (ball.at.z - hz) * 0.35, close: 0.6, speed: b.who.speed, look: ball.at };
    }
    const from = Math.atan2(ball.at.x - b.x, ball.at.z - b.z);
    const off = Math.atan2(Math.sin(from - way), Math.cos(from - way));
    const far = gap(b, ball.at);
    if (Math.abs(off) < 0.6) return { x: ball.at.x + Math.sin(way) * 0.6, z: ball.at.z + Math.cos(way) * 0.6, close: 0.05, speed: b.who.speed * 1.25, look: ball.at };
    // Rundt den, til den står bak.
    const side = way + Math.PI - Math.sign(off) * Math.min(1.2, Math.max(0, Math.abs(off) - 0.9));
    const wide = ball.r + (far < ball.r + 1 ? 0.75 : 0.6);
    return { x: ball.at.x + Math.sin(side) * wide, z: ball.at.z + Math.cos(side) * wide, close: 0.12, speed: b.who.speed * 1.15, look: ball.at };
  }

  // --- Den varme kokosnøtta ---

  coconut(dt) {
    const { now, range } = this;
    const here = range.fighters.filter((f) => !f.down && !this.down.has(f.bot));
    if (now.p === 'rest') {
      if ((now.l -= dt) > 0 || here.length < 2) return;
      this.share({ ...now, p: 'on', l: between(...FUSE), i: this.id(here[Math.floor(Math.random() * here.length)]) });
      return;
    }
    const f = this.who(now.i);
    now.l -= dt;
    if (!f || f.down) { this.share({ ...now, p: 'rest', l: 0.5, i: null }); return; }
    if (now.l <= 0) {
      const b = { ...now.b, [now.i]: (now.b[now.i] ?? 0) + 1 };
      const over = Object.values(b).reduce((a, n) => a + n, 0) >= WINS;
      this.share({ ...now, b, i: null, p: over ? 'over' : 'rest', l: REST + 0.5 });
      return;
    }
    if (this.cool > 0) return;
    const next = here.filter((o) => o !== f && Math.abs(o.low - f.low) < 1.1 && gap(o.at, f.at) < TOUCH && !this.bane.wallsBetween(f.at.x, f.at.z, o.at.x, o.at.z)).sort((a, b) => gap(a.at, f.at) - gap(b.at, f.at))[0];
    if (next) this.share({ ...now, i: this.id(next), l: Math.max(now.l, 2.5) });
  }

  // Den som har den, løper etter noen, og de andre løper unna.
  runs(b) {
    const { now, range } = this;
    if (now.p !== 'on') return null;
    if (now.i === b.name) {
      const f = range.fighters.filter((o) => o.bot !== b && !o.down && !this.down.has(o.bot)).sort((p, q) => gap(p.at, b) - gap(q.at, b))[0];
      b.feeling = 'scared';
      return f && { x: f.at.x, y: f.at.y, z: f.at.z, close: 0.4, speed: b.who.speed * (this.cool > 0 ? 0.4 : 1.3), look: f.chest };
    }
    const it = this.who(now.i);
    if (!it || gap(it.at, b) > 6.5) return null;
    b.feeling = 'happy';
    return { ...range.apes.flight(b, it.at), close: 0.3, speed: b.who.speed * 1.12 };
  }

  // --- Jakta ---

  hunt(dt) {
    const { now, range } = this;
    if (now.p === 'over') return;
    now.t += dt;
    const { list } = range.beasts;
    const many = Math.min(MOST, 1 + range.fighters.filter((f) => !f.bot).length, HUNTED - now.n);
    if (list.length >= many || (this.next = (this.next ?? 0) - dt) > 0) return;
    this.next = 1.6;
    const free = kinds();
    const people = range.fighters.filter((f) => !f.bot);
    const near = (p) => Math.min(...people.map((f) => gap(f.at, p)));
    const spots = range.places.filter((p) => near(p) > 7 && !list.some((b) => gap(b.at, p) < 3)).sort((a, b) => near(a) - near(b)).slice(0, 6);
    const at = spots[Math.floor(Math.random() * spots.length)] ?? range.spotAhead(6);
    range.beasts.rise(free[Math.floor(Math.random() * free.length)].id, { y: this.bane.floorFor(at.x, at.z, at.y ?? 0), ...at });
  }

  // Et monster falt.
  felled() {
    const { now } = this;
    if (now?.k !== 'hunt' || now.p !== 'on') return;
    const n = Math.min(HUNTED, now.n + 1);
    this.share({ ...now, n, p: n >= HUNTED ? 'over' : 'on', l: REST });
  }

  // --- Hvert bilde ---

  // Dit denne apen skal, eller null når den bare tuller. Spørres av apene hos den som leder.
  wish(b) {
    if (!this.now || this.down.has(b)) return null;
    return this.now.k === 'football' ? this.plays(b) : this.now.k === 'coconut' ? this.runs(b) : null;
  }

  update(delta) {
    const { range, now } = this;
    const dt = Math.min(delta, 0.05);
    this.clock += dt;
    this.cool = Math.max(0, (this.cool ?? 0) - dt);
    for (const [b, left] of [...this.down]) {
      if (left > dt) { this.down.set(b, left - dt); continue; }
      this.down.delete(b);
      if (range.apes?.bots.includes(b)) range.apes.enter(b, { x: b.x, y: b.chimp.ground, z: b.z });
    }
    if (now && this.leads) {
      if (now.p === 'over') { if ((now.l -= dt) <= 0) this.end(); } else this[now.k](dt);
      if (this.now && (this.said -= dt) < 0) this.share(this.now);
    } else if (now) {
      if (now.k === 'hunt' && now.p === 'on') now.t += dt;
      if (now.k === 'coconut') now.l -= dt;
      if (this.clock - this.heard > LOST) this.apply(null);
    }
    this.mark();
    this.carries(dt);
  }

  // Ringene under føttene.
  mark() {
    const { now, rings: mesh, range } = this;
    let i = 0;
    const put = (f, tone, wide) => {
      if (i >= RINGS || f.down) return;
      const y = this.bane.floorFor(f.at.x, f.at.z, f.low + 0.25);
      mesh.setMatrixAt(i, M().compose(V(f.at.x, y + 0.03, f.at.z), new THREE.Quaternion(), V(wide, 1, wide)));
      mesh.setColorAt(i++, new THREE.Color(tone));
    };
    if (now?.k === 'football') { const { teams } = this; for (const f of range.fighters) put(f, TEAMS[teams.get(this.id(f)) ?? 0].tone, 0.95); }
    const it = now?.k === 'coconut' && now.p === 'on' && this.who(now.i);
    if (it) put(it, '#ff5a1c', 1.2 + 0.12 * Math.sin(this.clock * 9));
    mesh.count = i;
    mesh.visible = i > 0;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  // Kokosnøtta svever over den som har den, og rister og tikker fortere mot slutten.
  carries(dt) {
    const { now, range, game } = this;
    this.sparks?.fly(dt);
    const f = now?.k === 'coconut' && now.p === 'on' ? this.who(now.i) : null;
    if (!f || !range.arms || !range.light) { if (this.nut) this.nut.visible = false; return; }
    if (!this.nut) {
      const pile = new Pile();
      bomb(pile);
      this.sparks = new Drops(range.group, 60, [3, 1.5, 0.4], { lit: { value: 1.2 }, size: 0.012 });
      const paint = lit(range.arms.mats.thing.uniforms.uMap.value, { pale: 0.9, bright: 2, shine: 0.5 });
      this.nut = new THREE.Mesh(pile.geometry(), paint);
      range.group.add(this.nut);
      this.game.cold = true;
    }
    const { nut } = this;
    const left = Math.max(0, now.l);
    const at = f.id === 'you' ? game.head.clone().addScaledVector(game.forward, 0.95).add(V(game.forward.z, 0, -game.forward.x).multiplyScalar(-0.42)).setY(game.head.y - 0.1) : f.chest.clone().setY((f.bot ? f.bot.head.y : f.chest.y + 0.22) + 0.62);
    if (this.held !== now.i) { this.held = now.i; if (!nut.visible) nut.position.copy(at); }
    nut.visible = true;
    nut.position.lerp(at, 1 - Math.exp(-(f.id === 'you' ? 22 : 12) * dt));
    const wild = left < 5 ? 1 - left / 5 : 0;
    const beat = 0.5 + 0.5 * Math.sin(this.clock * (6 + 26 * wild));
    nut.scale.setScalar((f.id === 'you' ? 0.8 : 1.25) * (1 + (0.05 + 0.16 * wild) * beat));
    nut.rotation.set(0.12 * wild * Math.sin(this.clock * 41), this.clock * 1.8, 0.12 * wild * Math.sin(this.clock * 37));
    nut.material.uniforms.uLit.value.fromArray(lightAt(range.light, at.x, at.y, at.z)).multiplyScalar(1.2).max(V(0.6, 0.55, 0.5)).add(V(1.6, 0.35, 0.05).multiplyScalar((0.25 + wild) * beat));
    if ((this.tick -= dt) > 0) return;
    this.tick = Math.max(0.12, Math.min(0.9, left * 0.075));
    game.sound.from('knapp', nut.position.toArray(), { level: 0.45 + 0.4 * wild, rate: 1 + 0.5 * wild, reach: 6 });
    const tip = nut.localToWorld(V(...TIP));
    this.sparks.burst(wild ? 6 : 3, 0, (d) => { d.at.copy(tip); d.speed.set(between(-0.9, 0.9), between(0.4, 1.8), between(-0.9, 0.9)); });
    if (f.id === 'you') game.shudder?.(0.25 + 0.6 * wild, 40);
  }

  // Det som står på armbåndet.
  get lines() {
    const { now } = this;
    if (!now) return null;
    if (now.k === 'football') return ['Pink : Blue', `${now.s[0]} : ${now.s[1]}`];
    if (now.k === 'hunt') return [`${HUNTED - now.n} to go`, mmss(now.t)];
    return ['Coconut', now.i ? this.nameOf(now.i) : '...'];
  }

  dispose() {
    this.now = null;
    this.raise(null);
    this.nut?.removeFromParent();
    this.nut?.geometry.dispose();
    this.nut?.material.dispose();
    if (this.sparks) { const { points } = this.sparks; points.removeFromParent(); points.geometry.dispose(); points.material.dispose(); }
    this.rings.removeFromParent();
    this.rings.geometry.dispose();
    this.rings.material.dispose();
    this.rings.dispose();
  }
}
