// Den siste flukten gjennom romskipet: opp sjakten, gjennom kloningstårnet, over TV-studioet og ut gjennom fabrikken (Peder 31.12.2026: dramatisk, storslagent og episk).
// Mango flyr foran langs veien. Vennene løper, klatrer, spretter og svinger sammen med deg: Kiki først, så Pip, og Bo passer på bakerst.
// Hendene griper vennene dine, og da må du skyte, slå eller bite til de slipper. Bak dere kommer maskinen som tok beina. Tar den deg, begynner hele jakten på nytt.
// Farten, spretten, laserne og slow motion står i jaktfart.js, kampene i jaktkamp.js og det man ser i jaktbygg.js og jaktmaskin.js.
import { LEVER, RIG } from './jethack.js';
import * as THREE from 'three';
import { buildSets } from './jaktbygg.js';
import { Rush } from './jaktfart.js';
import { Brawls } from './jaktkamp.js';
import { RUN, SPRINGS, WAY, floorOf } from './jaktvei.js';
import { laserDeath } from './laserdod.js';
import { rules } from './nivaa.js';
import { RoofHand } from './romhand.js';
import { clamp, gap, smooth } from './smaatt.js';
import { talk } from './venneprat.js';

const WHO = { bo: 0, kiki: 1, pip: 2 };
const FEET = 0.45;                         // øynene i aloft er så høyt over føttene
const AHEAD = 4.4;                         // så langt foran deg flyr Mango
// Hvor på veien vennene holder seg i forhold til deg, i meter, og hvor langt til siden.
const PLACES = { kiki: [3.2, 0.75], pip: [-1.5, -0.8], bo: [-2.8, 0.7] };
const PACE = { gang: 4.3, opp: 1.9, luft: 5.6, hopp: 5.6, rutsj: 6.4, ned: 4 };
const ALOFT = 1.2;                         // er føttene dine så høyt oppe, kommer ikke vaktene til
// Maskinen som jager: farten, hvor langt bak den henger seg på, når den tar deg, og hvor høyt over veien den går.
const CHASE = { pace: 2.35, most: 12, quick: 7.5, takes: 1.5, high: 2.1, waits: 7.5 };
const REACHES = [{ s: 0.3, side: 1.5, phase: 0 }, { s: 0.68, side: -1.6, phase: 1.4 }]; // hendene som prøver å ta deg mens du svinger
const HOLDS = 13;                          // sekunder du har på å redde en venn
const HITS = 3;                            // så mye tåler hånden
const GIVES_UP = 5;                      // sekunder skyggen venter på vennen
const [WARNS, LIFTS] = [1.25, 0.95];       // sekunder skyggen er der før hånden kommer, og så høyt løfter den
const [MOUTH, CHEW] = [0.62, 0.55];        // så nær hånden må ansiktet være for å bite, og sekunder mellom hvert bitt
const NEARLY = 2.1;                        // og så nær på skjerm
const FIST = 2.2;
const V = (...a) => new THREE.Vector3(...a);
const tmp = V();

// Veien som lengder, så alt som følger den kan spørre hvor s meter er.
const P = WAY.map(([x, y, z]) => V(x, y, z));
const L = P.map(() => 0);
for (let i = 1; i < P.length; i++) L[i] = L[i - 1] + P[i].distanceTo(P[i - 1]);
export const MARK = Object.fromEntries(WAY.flatMap(([, , , name], i) => (name ? [[name, L[i]]] : [])));
const kindOf = (i) => { const name = WAY[i][3] ?? ''; const up = P[i + 1].y - P[i].y; return name.startsWith('svev') ? 'luft' : name.startsWith('hopp') ? 'hopp' : name === 'rutsj' ? 'rutsj' : up > 1 ? 'opp' : up < -1 ? 'ned' : 'gang'; };
const KINDS = P.slice(0, -1).map((_, i) => kindOf(i));
const pieceAt = (s) => { let i = 0; while (i < P.length - 2 && L[i + 1] <= s) i++; return i; };
const along = (s, out = V()) => { const i = pieceAt(clamp(s, 0, L.at(-1))); return out.lerpVectors(P[i], P[i + 1], clamp((s - L[i]) / (L[i + 1] - L[i]), 0, 1)); };

// Ringen som viser hvor lenge vennen kan holde ut. Den krymper inn mot hånden og går fra grønt til rødt.
function ring() {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    uniforms: { uLeft: { value: 1 }, uPain: { value: 0 }, uTime: { value: 0 } }, transparent: true, depthWrite: false, depthTest: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; vec4 at = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); at.xy += position.xy * 3.4; gl_Position = projectionMatrix * at; }',
    fragmentShader: /* glsl */`
      uniform float uLeft, uPain, uTime; varying vec2 vUv;
      void main() {
        vec2 p = (vUv - 0.5) * 3.4; float r = length(p), a = atan(p.x, p.y) / 6.2832 + 0.5;
        float wide = mix(0.6, 1.3, uLeft), soft = fwidth(r) * 1.2;
        float line = smoothstep(0.035 + soft, 0.035, abs(r - wide)) * step(a, uLeft);
        float track = smoothstep(0.02 + soft, 0.02, abs(r - wide)) * 0.35;
        vec3 c = mix(vec3(1.0, 0.08, 0.04), vec3(0.25, 1.0, 0.4), smoothstep(0.25, 0.7, uLeft));
        c = mix(c, vec3(1.0), uPain) * (uLeft < 0.35 ? 0.8 + 0.2 * sin(uTime * 12.0) : 1.0);
        gl_FragColor = vec4(c, max(line, track));
        #include <colorspace_fragment>
      }`,
  }));
  mesh.renderOrder = 30;
  mesh.frustumCulled = false;
  mesh.visible = false;
  return mesh;
}

export class Flight {
  constructor(quest) {
    const { game, bane } = quest;
    Object.assign(this, { quest, game, bane, lives: quest.lives, fists: {}, time: 0, lead: V(), clock: 0 });
    bane.eyes = () => game.aloft;
    this.sets = buildSets(quest.group, quest);
    this.ring = ring();
    this.palms = [0, 1].map(() => new RoofHand(quest.group));
    this.group = quest.group;
    this.rush = new Rush(game, bane, { hurt: (what, from) => this.caught(what, from), flies: (spring) => this.flies(spring), lands: (on) => this.landed(on) });
    this.brawls = new Brawls(this);
    bane.wallsAt = (x, z, y) => (this.brawls.gate && Math.abs(y - this.brawls.gate.h) < 3 ? this.brawls.fence : []);
    quest.group.add(this.ring);
    this.bite = (e) => { if (e.code === 'KeyQ' && !e.repeat) this.bites = true; };
    addEventListener('keydown', this.bite);
    game.sound?.prepare?.('stalbrak', 'max-bitt', 'stot', 'motor', 'felt', 'feltav', 'sjimp-skrik', 'sjimp-skrik2', 'sjimp-glad');
    this.reset();
  }

  // Alt begynner på nytt. Det du alt har sett, blir ikke sagt en gang til.
  reset() {
    this.let();
    this.rush?.reset();
    this.brawls?.reset();
    this.quiet();
    Object.assign(this, { s: 0, grab: null, peril: null, taken: new Set(), lifted: 0, over: false, chase: null, tossed: [], fell: 0 });
    this.said ??= new Set();
    this.runs = new Map();
    for (const m of this.quest.friends?.mates ?? []) if (m.led === m.runs) m.led = null;
  }

  mate(id) { return this.quest.friends?.mates.find((m) => m.who?.id === WHO[id] && m.taken === undefined && m.chimp); }
  says(id, text, what = 'kom', once = text) { const m = this.mate(id); if (!m || this.said.has(once)) return; this.said.add(once); talk(this.game, m, text, what); }
  once(name) { if (this.taken.has(name)) return false; this.taken.add(name); return true; }

  get feet() { return this.game.aloft - FEET; }
  get high() { return this.feet > ALOFT; }
  get active() { return !this.over && !this.game.trip && !this.game.asleep && !this.quest.finale; }

  // Slaget vei der s meter er, og hvor den går. Prøvespilleren bruker det.
  get way() { return P; }
  whereIs(o) { return L[P.findIndex((p) => Math.hypot(p.x - o.x, p.z - o.z) < 0.6)] ?? -1; }
  kindAt(s) { return KINDS[pieceAt(s)]; }
  dirAt(s) { const i = pieceAt(s); const k = KINDS[i] === 'opp' ? i + 2 : i + 1; return V(P[k].x - P[i].x, 0, P[k].z - P[i].z).normalize(); }

  // Hvor på veien er du? Først letes det rett rundt der du var, og så på hele veien.
  follow() {
    const { head } = this.game;
    const at = tmp.set(head.x, this.feet, head.z);
    const best = (from, to) => {
      let [far, s] = [Infinity, this.s];
      for (let i = from; i < to; i++) {
        const [a, b] = [P[i], P[i + 1]];
        const d = b.clone().sub(a);
        const t = clamp(at.clone().sub(a).dot(d) / d.lengthSq(), 0, 1);
        const p = d.multiplyScalar(t).add(a);
        const off = Math.hypot(p.x - at.x, 0.8 * (p.y - at.y), p.z - at.z);
        if (off < far) [far, s] = [off, L[i] + t * (L[i + 1] - L[i])];
      }
      return [far, s];
    };
    const i = pieceAt(this.s);
    let [far, s] = best(Math.max(0, i - 2), Math.min(P.length - 1, i + 4));
    if (far > 4) [far, s] = best(0, P.length - 1);
    this.off = far;
    this.s = s;
  }

  // Der Mango flyr: så langt fram langs veien som du kan se.
  guide() {
    const { head } = this.game;
    const { peril } = this;
    const { studio, clones, pod } = this.quest;
    if (clones?.done) return this.lead.copy(this.quest.beside(pod.position)).setY(1.3);
    if (clones?.on || (clones?.gate.visible && studio?.power)) return this.lead.set(RIG.x, 1.75, RIG.z - 0.3); // hos Pip
    if (!studio?.power && this.s > MARK.studio + 8 && !this.bane.wallsBetween(head.x, head.z, LEVER.x + 0.5, LEVER.z)) return this.lead.set(LEVER.x + 0.15, 1.35, LEVER.z);
    if (peril) return this.lead.copy(peril.at).add(tmp.set(0, 1.1, 0));
    for (let far = AHEAD; far > 1; far -= 0.6) {
      along(this.s + far, this.lead);
      if (!this.bane.wallsBetween(head.x, head.z, this.lead.x, this.lead.z)) break;
    }
    const kind = KINDS[pieceAt(this.s + 1)];
    this.lead.y += 1.05;
    if (kind === 'opp') this.lead.x += 0.85; // ikke der hendene skal
    return this.lead;
  }

  update(delta) {
    const { game, quest } = this;
    this.time += delta;
    const { friends } = quest;
    if (friends && !friends.grounded) { friends.grounded = true; friends.place.ground = (x, z) => this.bane.lofts.solid(x, z); }
    if (quest.lives !== this.lives) { this.lives = quest.lives; this.reset(); friends?.gather(game.head); return; }
    if (quest.finale || game.asleep) return;
    // Du svingte deg av gårde og har landet igjen. Ellers styrer farten deg fortsatt, og du går som i sirup.
    this.down = game.homing && !game.slings?.held && game.low <= game.baseAt(game.head.x, game.head.z) + 0.05 ? (this.down ?? 0) + delta : 0;
    if (this.down > 0.15) { game.homing = false; if (!game.inVR) game.arms.flung = 0; }
    if (!game.trip) this.follow();
    const { rush, brawls } = this;
    if (!this.over) rush.update(delta);
    // Hendene fra taket slår bare på dekkene, og aldri mens en av dem holder en venn eller dere slåss.
    const slams = !this.peril && !brawls.on && !rush.flight && !game.slings?.held && this.taken.has('pip') && ((this.s > MARK.bru + 1 && this.s < MARK.skjerm) || (this.s > MARK.topp && this.s < MARK.svev2) || (this.s > MARK.fabrikk + 1 && this.s < MARK.band - 1));
    if (game.giants) game.giants.uniforms.uLit.value = 1; // lampene henger rett over dem
    if (game.giants) Object.assign(game.giants, { indoors: 27, palms: this.palms });
    if (game.giants) game.giants.gone = slams ? Math.min(game.giants.gone, 0) : Math.max(game.giants.gone, 1.2);
    // Hendene tegnes bare når de skal noe, og litt etter, til de er oppe i taket igjen.
    this.busy = slams || this.peril || this.reaching ? 1.6 : (this.busy ?? 0) - delta;
    for (const o of this.palms) o.rests = this.busy <= 0;
    if (!this.over && this.s > MARK.studio - 0.5) this.finish();
    if (this.active) { this.beats(delta); this.threat(delta); brawls.update(delta); if (!game.trip) this.hunt(delta); if (!game.trip) this.snatch(delta); }
    this.bites = false;
    this.fly(delta);
    this.crew(delta);
    this.ink();
    this.sets.update(delta, this);
    this.ring.material.uniforms.uTime.value = this.time;
    if (game.inVR) for (const [side, h] of Object.entries(game.hands())) if (h) (this.fists[side] ??= V()).copy(h.position);
  }

  // Streken rundt figurene koster like mye som figuren selv, så bare de som er nær nok til at den synes, har den.
  ink() {
    const { head } = this.game;
    const near = [...(this.quest.friends?.mates ?? []).map((m) => m.chimp), ...this.brawls.crew.map((c) => c.own)].filter((o) => o?.figure?.meshes);
    for (const o of near) {
      const lined = gap(o, head) < (o.lined === false ? 3.4 : 4);
      if (lined === o.lined) continue;
      o.lined = lined;
      for (const m of o.figure.meshes) if (m.name.endsWith(' strek')) m.visible = lined;
    }
  }

  // Dere er ved kontrollrommet. Herfra går vennene som ellers.
  finish() {
    this.over = true;
    this.let();
    this.rush.reset();
    this.quiet();
    for (const m of this.quest.friends?.mates ?? []) if (m.led === m.runs) { m.led = null; m.chimp.ground = this.bane.lofts.solid(m.x, m.z); }
  }

  // ---- Det som skjer underveis ----

  beats() {
    const { s } = this;
    const { patrol } = this.quest;
    if (s > 1.5 && this.once('start')) { this.says('pip', 'I found a ship!\nFollow Mango!', 'kom'); if (patrol && !patrol.up.length) patrol.chase([[44, 31], [43, 32]]); }
    if (s > MARK.sjakt - 7 && this.once('sjakt')) this.says('bo', 'Up the shaft!', 'kom');
    if (s > MARK.hopp - 2 && this.once('hopp')) this.says('kiki', 'Jump on it!', 'jubel');
    if (s > MARK.tarn && this.once('tarn')) { this.says('pip', 'They are copying us.\nALL of us!', 'redd'); this.wake(); }
    if (s > MARK.landet - 0.6 && this.once('landet')) this.brawls.start('b');
    if (s > MARK.svev - 1.5 && this.once('svev')) this.says('kiki', 'Like the vines!', 'jubel');
    if (s > MARK.bru + 0.8 && !this.brawls.on && this.once('pip')) this.seize('pip', MARK.bru + 3.6, 'They took Pip!');
    if (s > MARK.skjerm - 1.2 && this.once('skjerm')) this.says('bo', 'Climb the TVs!', 'kom');
    if (s > MARK.topp && this.once('kiki')) this.seize('kiki', MARK.topp + 2.1, 'They took Kiki!');
    if (s > MARK.svev2 - 1 && !this.peril && this.once('svev2')) this.says('pip', 'Do not look down.\nDo not look down!', 'redd');
    if (s > MARK.landet2 && !this.rush.flight && !this.game.slings?.held && this.once('landet2')) this.brawls.start('e');
    if (s > MARK.rutsj + 2 && this.once('rutsj')) this.says('kiki', 'Wheeeee!', 'jubel');
    if (s > MARK.fabrikk + 0.4 && this.once('bo')) this.seize('bo', MARK.fabrikk + 4, 'They took Bo!');
    if (s > MARK.band - 1 && !this.peril && this.once('band')) this.says('pip', 'Mind the presses!', 'redd');
    if (s > MARK.ut - 0.8 && !this.rush.flight && this.once('ut')) this.brawls.start('g');
  }

  won(key) { this.says(key === 'e' ? 'pip' : 'kiki', { b: 'Only the real ones\nkeep going!', e: 'No more filming!', g: 'Bad teddy!' }[key], 'jubel'); }

  landed(on) {
    const { head } = this.game;
    if (!on && this.feet > 0.4) this.sets.dent(head.x, head.z, 0.9);
    this.game.shudder?.(0.4, 90);
  }

  // Det som tar deg helt. Laseren har sin egen død i laserdod.js.
  caught(what, from) {
    const { game } = this;
    game.sound?.once('publikum-gisp');
    if (what === 'laser') laserDeath(game, from);
    else game.startTrip('hull', this.bane.start(), { laser: 'The laser got you!', presse: 'Flat as a pancake!', maskin: 'The machine got you!' }[what] ?? 'They got you!');
  }

  // ---- Slow motion: vaktene som var etter dere, skytes opp i lufta rundt deg ----

  // Et stempel skyter deg av gårde. Svarer med hvor lenge det skal gå sakte, i sekunder.
  flies(spring) {
    const i = SPRINGS.findIndex((o) => o.x === spring.x && o.z === spring.z);
    if (![3, 4].includes(i) || !this.once(`sakte${i}`)) return 0;
    this.toss(spring);
    return 2.6;
  }

  toss({ x, z, to }) {
    const { patrol } = this.quest;
    if (!patrol?.crew.length) return;
    const [dx, dz] = [to[0] - x, to[2] - z];
    const long = Math.hypot(dx, dz) || 1;
    for (const [i, g] of patrol.crew.entries()) {
      const side = i ? -1 : 1;
      patrol.aim(g, false);
// De står der du skal lande, og ryker rett opp foran ansiktet ditt og ut over kanten på hver sin side.
      const k = 0.95 + 0.3 * i;
      const at = V(x + dx * k + side * 0.7 * dz / long, to[1], z + dz * k - side * 0.7 * dx / long);
      patrol.start(g, at.x, at.z);
      patrol.aim(g, false);
      g.state = 'flyr';
      g.figure.play('Fall', { once: true, fade: 0.05, speed: 0.4 });
      const o = { g, at, fast: V(side * 1.9 * dz / long, 6.6 - 0.5 * i, -side * 1.9 * dx / long), spin: side * 1.9, turn: 0, time: 0, position: V(), radius: 0.8 };
      o.target = { position: o.position, radius: 0.8, hit: () => this.smack(o) };
      this.game.targets.push(o.target);
      this.tossed.push(o);
    }
    this.says('kiki', 'Flying uglies!', 'jubel');
  }

  // Treffer du en av dem mens den henger der, flyr den videre.
  smack(o, side) {
    if (o.hit) return;
    const { game } = this;
    o.hit = true;
    const far = gap(o.at, game.head) || 1;
    o.fast.add(V((o.at.x - game.head.x) / far * 7, 3.5, (o.at.z - game.head.z) / far * 7));
    o.spin *= 3;
    game.spark(o.position.clone(), 60);
    game.shine?.(o.position.clone(), 30);
    game.hitVoice?.(o.position)?.once('hyl2', 1, undefined, 0.6);
    game.shudder?.(1, 220, side);
    game.sound?.beyond?.('publikum-bra', [game.head.x + 9, game.head.y + 6, game.head.z + 9], { level: 0.5, late: 0.2, dull: 950 });
  }

  fly(delta) {
    if (!this.tossed.length) return;
    const { game } = this;
    const { sword } = game;
    const dt = delta * this.rush.pace;
    for (const o of this.tossed) {
      const { g, at, fast } = o;
      o.time += dt;
      fast.y -= 9.8 * dt;
      at.addScaledVector(fast, dt);
      o.turn += o.spin * dt;
      Object.assign(g, { x: at.x, z: at.z, y: at.y });
      g.figure.update?.(dt, game.head);
      g.place(0);
      g.root.position.set(at.x, at.y, at.z);
      g.root.rotation.set(o.turn, g.heading, 0.35 * o.turn, 'YXZ');
      g.sign.visible = g.stars.visible = false;
      g.root.updateMatrixWorld(true);
      o.position.set(0, 1, 0).applyMatrix4(g.root.matrixWorld);
      if (!o.hit && sword?.owned && !game.laidDown && sword.strikes(o, o.position.x, o.position.z, o.position.y - 0.9, o.position.y + 0.9, 0.8)) this.smack(o, 'R');
      if (!o.hit && game.inVR) for (const [side, h] of Object.entries(game.hands())) if (h && this.fists[side] && h.position.distanceTo(this.fists[side]) / Math.max(delta, 0.001) > FIST && h.position.distanceTo(o.position) < 0.95) this.smack(o, side);
      if (o.time > 0.6 && (fast.y < -13 || at.y < 1.4)) this.drop(o);
    }
    this.tossed = this.tossed.filter((o) => !o.gone);
  }

  drop(o) {
    const { g } = o;
    const i = this.game.targets.indexOf(o.target);
    if (i >= 0) this.game.targets.splice(i, 1);
    o.gone = true;
    g.state = 'borte';
    g.root.visible = false;
    g.root.rotation.set(0, 0, 0, 'XYZ');
    g.shadow.lay(g.x, g.y, g.z, 0, g.figure);
    this.sets.dent(g.x, g.z, 1.1);
  }

  // ---- Maskinen som jager ----

  wake() {
    if (rules().tough < 1 && this.rush.falls > 2) return;
    this.chase = { s: MARK.tarn - 5, speed: 0, gap: 9 };
    this.game.sound?.from('stalbrak', [56, 11, 9.5], { level: 1.6, reach: 14 });
    this.game.shudder?.(0.8, 500);
    this.game.say('RUN!', 2);
  }

  quiet() { this.roar?.stop(); this.roar = null; for (const o of this.tossed ?? []) this.drop(o); this.tossed = []; }

  hunt(delta) {
    const { chase, game, rush } = this;
    if (!chase) return;
    const { sound } = game;
    const away = this.s - chase.s;
    chase.gap = away;
    const held = this.peril || this.brawls.on || (this.s > MARK.ut - 1);
    const easy = rules().tough < 1 ? 0.75 : 1;
    let want = CHASE.pace * easy * rules().fierce;
    if (this.s > MARK.band - 2) want *= 0.62; // båndet går mot deg, og det er mye å passe på
    if (away > CHASE.most) want = CHASE.quick;
    if (held) want = clamp((away - CHASE.waits) * 1.5, -3, 3); // den venter, og ser på
    if (game.slings?.held || rush.slowed) want *= 0.5;
    if (game.slings?.held) want = Math.min(want, 1.5 * (away - 4)); // henger du i et tau, puster den deg i nakken, men tar deg først når du slipper
    // Faller du, mister den deg av syne en stund. Et fall skal koste tid, ikke hele jakten.
    if (rush.falls !== this.fell) { this.fell = rush.falls; chase.lost = 2.4; }
    if ((chase.lost = (chase.lost ?? 0) - delta) > 0) { chase.s = Math.min(chase.s, this.s - 6.5); chase.speed = want = 0; }
    chase.speed += (want - chase.speed) * Math.min(1, 3 * delta);
    chase.s = Math.max(MARK.tarn - 9, chase.s + chase.speed * delta);
    const at = along(chase.s, chase.at ??= V());
    at.y += CHASE.high + 0.12 * Math.sin(this.time * 7);
    const near = smooth(9, 2.5, away);
    this.fear = near * (held ? 0.4 : 1);
    if (sound) {
      this.roar ??= sound.hold('motor', at.toArray(), { reach: 6 });
      this.roar.set({ level: 0.7 + 0.8 * near, rate: 0.55 + 0.35 * near, at: at.toArray() });
    }
    if ((chase.beat = (chase.beat ?? 0) - delta) < 0) { chase.beat = 0.62 - 0.3 * near; if (near > 0.05) game.shudder?.(0.12 + 0.3 * near, 60); }
    if (!held && away < CHASE.takes && !rush.flight && at.distanceTo(game.head) < 3.4) { this.quiet(); this.caught('maskin', at); }
  }

  // ---- Hendene som griper etter deg mens du svinger ----

  snatch() {
    const { game, game: { giants, head } } = this;
    const inside = this.s > MARK.svev2 - 1.5 && this.s < MARK.landet2 - 0.5 && !this.peril && !this.brawls.on;
    if (!giants || this.peril) return;
    if (!inside) { if (this.reaching) { giants.grip = giants.grip2 = null; this.reaching = false; } return; }
    this.reaching = true;
    const [a, b, long] = RUN.way;
    const both = REACHES.map((o) => {
      const t = ((this.time / 3.1 + o.phase) % 1 + 1) % 1;
      const swipe = smooth(0.1, 0.42, t) * (1 - smooth(0.55, 0.9, t));
      const off = o.side * (2.3 - 1.5 * swipe);
      const at = V(RUN.from[0] + a * long * o.s + b * off, 16.4 + 1.5 * (1 - swipe), RUN.from[1] + b * long * o.s - a * off);
      return { at, spot: at.clone().setY(15), floor: 10, shadow: 0, holds: true, curl: -0.5 + 1.5 * smooth(0.36, 0.5, t) * (1 - smooth(0.6, 0.85, t)), swipe };
    });
    [giants.grip, giants.grip2] = both;
    for (const o of both) if (o.swipe > 0.75 && o.at.distanceTo(head) < 0.95) {
      game.slings?.drop?.(false);
      this.rush.zap(o.at, 'hånd');
    }
  }

  // ---- Hånden som griper en venn ----

  seize(id, s, lost) {
    const mate = this.mate(id);
    if (!mate) return;
    const at = along(s).clone();
    const way = this.dirAt(s);
    at.add(way.set(way.z, 0, -way.x).multiplyScalar(0.55 * PLACES[id][1])); // litt til siden, der den løper
    this.peril = { id, mate, s, spot: at, at: at.clone(), lost, time: 0, state: 'skygge', left: HOLDS * rules().warning, health: Math.max(1, Math.round(HITS * rules().tough)), pain: 0, wait: 0 };
    this.peril.total = this.peril.left;
    this.peril.target = { position: this.peril.at, radius: 0.85, hit: (power) => this.hurt(Math.max(1, power)) };
    this.says(id, id === 'pip' ? 'What is that shadow?' : 'Uh oh.', 'redd', `skygge-${id}`);
  }

  // Slipper hånden taket, eller begynner alt på nytt.
  let() {
    const { peril, game } = this;
    if (this.ring) this.ring.visible = false;
    if (game.giants) game.giants.grip = game.giants.grip2 = null;
    this.reaching = false;
    if (!peril) return;
    const i = game.targets.indexOf(peril.target);
    if (i >= 0) game.targets.splice(i, 1);
    this.peril = null;
  }

  threat(delta) {
    const { game, peril } = this;
    const { bites } = this;
    if (!peril) return;
    const { mate, spot, at } = peril;
    peril.time += delta;
    peril.pain = Math.max(0, peril.pain - 2.2 * delta);
    peril.wait -= delta;
    const { giants } = game;
    const holds = peril.state === 'holder';
    // Står du midt i den, trekker hånden vennen litt unna, så du ser hvem den har.
    const deck = holds && floorOf(spot.x, spot.z, spot.y + 0.3);
    if (deck && gap(game.head, spot) < 1.5) {
      const [dx, dz] = [spot.x - game.head.x, spot.z - game.head.z];
      const far = Math.hypot(dx, dz) || 1;
      const middle = far < 0.4 ? [(deck.x0 + deck.x1) / 2 - game.head.x, (deck.z0 + deck.z1) / 2 - game.head.z] : [dx, dz];
      const long = Math.hypot(...middle) || 1;
      spot.x = clamp(spot.x + 2.4 * delta * middle[0] / long, deck.x0 + 0.6, deck.x1 - 0.6);
      spot.z = clamp(spot.z + 2.4 * delta * middle[1] / long, deck.z0 + 0.6, deck.z1 - 0.6);
    }
    const up = holds ? LIFTS * smooth(0, 0.9, peril.time) : 0;
    const shake = peril.pain * 0.16 * Math.sin(this.time * 34);
    at.set(spot.x + shake, spot.y + 0.62 + up + 0.04 * Math.sin(this.time * 2.1), spot.z + 0.6 * shake);
    if (giants) giants.grip2 = null;
    if (giants) giants.grip = { at, spot, floor: spot.y, shadow: peril.state === 'skygge' ? smooth(0, 0.4, peril.time) : 0, holds, curl: holds ? 0.95 - 1.1 * peril.pain : -0.4 };
    if (peril.state === 'skygge') {
      if (peril.time > GIVES_UP) { this.let(); return; } // vennen kom seg ikke dit, så hånden tar ingen, og jakten går videre
      if (peril.time > WARNS && gap(mate, spot) < 0.9) {
        Object.assign(peril, { state: 'holder', time: 0 });
        game.targets.push(peril.target);
        mate.cry?.('sjimp-skrik', 2);
        game.sound.from('stot', spot.toArray(), { level: 1.4, reach: 8 });
        game.shudder?.(0.7, 260);
        talk(game, mate, 'HELP!', 'redd');
        game.say(`Save ${mate.who.name}!\nShoot, hit or bite!`, 4);
      }
      return;
    }
    peril.left -= delta;
    this.ring.visible = true;
    this.ring.position.copy(at);
    this.ring.material.uniforms.uLeft.value = clamp(peril.left / peril.total, 0, 1);
    this.ring.material.uniforms.uPain.value = peril.pain;
    if (peril.left <= 0) { const { lost } = peril; peril.state = 'tapt'; this.let(); game.sound.once('publikum-gisp'); game.startTrip('hull', this.bane.start(), lost); return; }
    // Sverdet, neven og tennene.
    const { sword, head } = game;
    if (sword?.owned && !game.laidDown && sword.strikes(peril, at.x, at.z, at.y - 0.9, at.y + 1.5, 0.75)) { this.hurt(1.5, 'R'); return; }
    if (game.inVR && delta) for (const [side, h] of Object.entries(game.hands())) {
      const was = this.fists[side];
      if (h && was && !(side === 'R' && sword?.owned && !game.laidDown) && h.position.distanceTo(was) / delta > FIST && h.position.distanceTo(at) < 0.8) { this.hurt(1, side); return; }
    }
    const far = head.distanceTo(at);
    if (peril.wait <= 0 && (game.inVR ? far < MOUTH + 0.25 : far < NEARLY && bites)) {
      game.sound.from('max-bitt', at.toArray(), { level: 1.5, reach: 3 });
      this.hurt(1.5, null, true);
    } else if (!game.inVR && far < NEARLY && !this.told) { this.told = true; game.say('Q: BITE!', 3); }
  }

  hurt(power, side = null, bit = false) {
    const { peril, game } = this;
    if (peril?.state !== 'holder' || (peril.wait > 0 && !bit)) return;
    peril.wait = CHEW;
    peril.health -= power;
    peril.pain = 1;
    game.spark(peril.at.clone(), 26);
    game.hitVoice?.(peril.at)?.once('slag', 1, undefined, 0.7);
    game.hitVoice?.(peril.at)?.once('hyl2', 0.8, undefined, 0.5);
    game.shudder?.(0.9, 170, side ?? undefined);
    if (peril.health > 0) return;
    const { mate, id } = peril;
    this.let();
    game.slow?.(0.12, 0.3);
    this.said.delete('takk');
    this.says(id, id === 'pip' ? 'You bit a GIANT?\nThank you!' : 'I owe you one, Ace.', 'jubel', `takk-${id}`);
    const run = this.runs.get(mate);
    if (run) run.fall = { from: peril.at.y - 0.55, time: 0 };
    game.sound.beyond?.('publikum-bra', [game.head.x + 9, 9, game.head.z + 9], { level: 0.4, late: 0.3, dull: 950 });
  }

  // ---- Vennene ----

  // De følger veien i lengden, og ikke gulvet, for den går også opp sjaktene og gjennom lufta.
  crew(delta) {
    const { friends } = this.quest;
    if (!friends || this.over || this.quest.finale) return;
    for (const mate of friends.mates) {
      if (mate.taken !== undefined || mate.drop) continue;
      mate.runs ??= (d) => this.run(mate, d);
      if (!mate.led) { mate.leave(); mate.led = mate.runs; this.runs.set(mate, { s: this.s, side: null }); }
    }
  }

  run(mate, delta) {
    const { game, peril } = this;
    const { chimp } = mate;
    const id = ['bo', 'kiki', 'pip'][mate.who.id];
    const [off, side] = PLACES[id];
    const run = this.runs.get(mate);
    if (!run) return;
    chimp.root.visible = this.quest.friends.seen(mate) || Boolean(peril?.mate === mate);
    mate.time += delta;
    // Holdes den av hånden, spreller den.
    if (peril?.mate === mate && peril.state === 'holder') {
      run.s = peril.s;
      Object.assign(chimp, { x: peril.at.x, z: peril.at.z, ground: peril.at.y - 0.62 * mate.size });
      const you = Math.atan2(game.head.x - chimp.x, game.head.z - chimp.z) + 0.35 * Math.sin(this.time * 4);
      chimp.heading += Math.atan2(Math.sin(you - chimp.heading), Math.cos(you - chimp.heading)) * Math.min(1, 5 * delta);
      const wave = (k) => chimp.spot(0.42 * k, 0.75 + 0.25 * Math.sin(this.time * 11 + k), 0.2 + 0.1 * Math.sin(this.time * 9 - k));
      chimp.update(delta, game.head, { look: game.head, mood: 'horror', hands: { L: wave(1), R: wave(-1) }, roll: 0.25 * Math.sin(this.time * 6) });
      return;
    }
    if (run.fall) { // den slippes ned igjen
      run.fall.time += delta;
      const floor = along(run.s).y;
      chimp.ground = Math.max(floor, run.fall.from - 4.9 * run.fall.time ** 2);
      chimp.update(delta, game.head, { look: game.head, mood: 'happy', hands: { L: chimp.spot(0.4, 0.9, 0.1), R: chimp.spot(-0.4, 0.9, 0.1) } });
      if (chimp.ground <= floor && run.fall.time > 0.7) run.fall = null;
      return;
    }
    // Hvor den vil være. I sjaktene og i lufta stopper ingen midt på.
    let want = clamp(this.s + off, 0, L.at(-1));
    let quick = 1;
    if (peril?.mate === mate) { want = peril.s; quick = 1.35; } else if (peril && Math.abs(want - peril.s) < 3) want = peril.s + (off > 0 ? 3 : -3); // de andre går ikke i veien
    if (this.brawls.on && off > 0) want = Math.min(want, this.s - 1.2); // Kiki venter bak deg mens dere slåss
    const i = pieceAt(want);
    if (!['gang', 'rutsj'].includes(KINDS[i])) want = want > run.s && (off > 0 || this.s > L[i + 1] - 0.3 || run.s > L[i] + 0.05) ? L[i + 1] : Math.max(run.s, L[i] - 0.4);
    const way = want - run.s;
    const now = pieceAt(run.s + (way > 0 ? 0.001 : -0.001));
    let kind = KINDS[now];
    if (way < 0 && kind !== 'gang' && !(kind === 'luft' && peril?.mate === mate)) { want = run.s; kind = 'gang'; } // ingen klatrer ned igjen, men den som skal gripes, kan svinge tilbake
    // Bo løfter Pip et stykke opp den første sjakten.
    let boost = false;
    if (kind === 'opp' && id === 'pip' && now === pieceAt(MARK.sjakt + 0.01)) boost = this.lift(run, delta);
    if (id === 'bo' && this.lifted > 0 && this.lifted < 1 && run.s >= MARK.sjakt - 1.1) want = Math.min(want, MARK.sjakt - 0.15);
    const far = Math.abs(want - run.s);
    const speed = PACE[kind] * quick * (kind === 'gang' ? clamp(0.55 + far / 2.4, 0.6, 1.7) : boost ? 0.75 : 1);
    const moves = far > (run.moves ? 0.08 : 0.5);
    run.moves = moves;
    if (moves) run.s += Math.sign(want - run.s) * Math.min(far, speed * delta);
    // Så stedet, litt til siden for midten.
    const p = along(run.s, run.at ??= V());
    const q = along(run.s + 0.4, tmp);
    let dir = Math.atan2(q.x - p.x, q.z - p.z);
    if (kind === 'opp') dir = Math.atan2(P[now + 2].x - P[now].x, P[now + 2].z - P[now].z);
    if (Math.hypot(q.x - p.x, q.z - p.z) < 0.02 && kind !== 'opp') dir = run.dir ?? 0;
    run.dir = dir;
    const wide = kind === 'luft' || kind === 'hopp' ? 0.35 * side : side;
    run.wide = (run.wide ?? wide) + (wide - (run.wide ?? wide)) * Math.min(1, 4 * delta);
    const [x, z] = [p.x + Math.cos(dir) * run.wide, p.z - Math.sin(dir) * run.wide];
    chimp.x += (x - chimp.x) * Math.min(1, 9 * delta);
    chimp.z += (z - chimp.z) * Math.min(1, 9 * delta);
    if (Math.hypot(x - chimp.x, z - chimp.z) > 4) Object.assign(chimp, { x, z });
    const t = clamp((run.s - L[now]) / (L[now + 1] - L[now]), 0, 1);
    let y = p.y;
    if (kind === 'luft') y += 0.1 + 0.75 * Math.abs(Math.sin(Math.PI * 1.5 * t)) - 0.55 * Math.sin(Math.PI * t);
    if (kind === 'hopp') y += (1.7 + 0.25 * Math.max(0, P[now + 1].y - P[now].y)) * 4 * t * (1 - t);
    if (kind === 'ned') y = THREE.MathUtils.lerp(P[now].y, P[now + 1].y, t * t);
    chimp.ground = kind === 'gang' && !moves ? chimp.ground + (y - chimp.ground) * Math.min(1, 10 * delta) : y;
    const look = moves ? null : game.head;
    const turnTo = moves || kind !== 'gang' ? dir : Math.atan2(game.head.x - chimp.x, game.head.z - chimp.z);
    chimp.heading += Math.atan2(Math.sin(turnTo - chimp.heading), Math.cos(turnTo - chimp.heading)) * Math.min(1, 8 * delta);
    let hands = null;
    if (kind === 'opp') { // hånd over hånd oppover rørene
      const grip = (k) => { const reach = 0.42; const phase = p.y / reach + (k > 0 ? 0 : 0.5); const held = (Math.ceil(phase) - (k > 0 ? 0 : 0.5)) * reach; return chimp.spot(0.2 * k, 0.55 + held - p.y + reach * smooth(0.8, 1, phase % 1), 0.3); };
      hands = { L: grip(1), R: grip(-1) };
    } else if (kind === 'luft') hands = { L: chimp.spot(0.07, 1.25, 0.12), R: chimp.spot(-0.07, 1.1, 0.12) };
    else if (kind === 'ned' || kind === 'hopp' || kind === 'rutsj') hands = { L: chimp.spot(0.5, 0.95, 0), R: chimp.spot(-0.5, 0.95, 0) };
    else if (!moves && off > 0 && gap(chimp, game.head) > 2) hands = { R: chimp.spot(-0.35, 0.95 + 0.12 * Math.sin(this.time * 8), 0.15) }; // vinker på deg
    else if (id === 'bo' && this.lifted > 0 && this.lifted < 1) hands = { L: chimp.spot(0.2, 1.15, 0.2), R: chimp.spot(-0.2, 1.15, 0.2) };
    const scared = id === 'pip' ? 'scared' : 'brave';
    chimp.update(delta, game.head, { look, hands, moving: moves && kind === 'gang', roll: kind === 'hopp' && id !== 'pip' ? Math.PI * 2 * smooth(0.15, 0.85, t) * (off > 0 ? 1 : -1) : 0, mood: this.chase || this.quest.patrol?.close || kind !== 'gang' ? scared : 'happy' });
  }

  // Bo står nederst med hendene over hodet, og Pip får stå i dem.
  lift(run, delta) {
    const bo = this.mate('bo');
    if (this.lifted >= 1 || !bo) return true;
    if (!this.lifted) { this.says('pip', 'It is SO high!', 'redd'); this.lifted = 0.01; }
    const ready = (this.runs.get(bo)?.s ?? 99) > MARK.sjakt - 1.2 || (this.waited = (this.waited ?? 0) + delta) > 2.5;
    if (!ready) { run.s = Math.min(run.s, MARK.sjakt + 0.05); return true; }
    this.says('bo', 'I got you, buddy.', 'kom');
    this.lifted = clamp((run.s - MARK.sjakt) / 1.5, 0.02, 1);
    return true;
  }

  dispose() {
    removeEventListener('keydown', this.bite);
    this.let();
    this.sets.dispose();
    for (const o of this.palms) o.dispose();
    if (this.game.giants) Object.assign(this.game.giants, { indoors: 0, palms: null });
    this.quiet();
    this.brawls.dispose();
    this.ring.geometry.dispose();
    this.ring.material.dispose();
  }
}
