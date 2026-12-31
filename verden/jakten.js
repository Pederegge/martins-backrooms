// Jakten gjennom romskipet, fra dere våkner til dere er ved kontrollrommet: løpe, klatre og svinge, om igjen (Peder 30.12.2026).
// Mango flyr foran langs veien, også opp sjaktene. Vennene løper, klatrer og svinger sammen med deg: Kiki først, så Pip, og Bo passer på bakerst.
// Vaktene kommer ikke opp sjaktene. Hendene griper vennene dine, og da må du skyte, slå eller bite til de slipper. Rekker du det ikke, mister du et liv, og hele jakten begynner på nytt.
import { LEVER, RIG } from './jethack.js';
import * as THREE from 'three';
import { DOOR, buildSets, buildCage, buildDoor } from './jaktbygg.js';
import { CAGE, HIGH, WAY } from './jaktvei.js';
import { Cameras } from './kopikameraer.js';
import { rules } from './nivaa.js';
import { clamp, gap, smooth } from './smaatt.js';
import { talk } from './venneprat.js';

const WHO = { bo: 0, kiki: 1, pip: 2 };
const FEET = 0.45;                         // øynene i aloft er så høyt over føttene
const AHEAD = 4.4;                         // så langt foran deg flyr Mango
// Hvor på veien vennene holder seg i forhold til deg, i meter, og hvor langt til siden.
const PLACES = { kiki: [3.2, 0.75], pip: [-1.5, -0.8], bo: [-2.8, 0.7] };
const PACE = { gang: 4.3, opp: 1.9, luft: 5.4, ned: 4 };
const ALOFT = 1.2;                         // er føttene dine så høyt oppe, kommer ikke vaktene til
const HOLDS = 13;                          // sekunder du har på å redde en venn
const HITS = 3;                            // så mye tåler hånden
const GIVES_UP = 5;                      // sekunder skyggen venter på vennen
const [WARNS, LIFTS] = [1.25, 0.95];       // sekunder skyggen er der før hånden kommer, og så høyt løfter den
const [MOUTH, CHEW] = [0.62, 0.55];        // så nær hånden må ansiktet være for å bite, og sekunder mellom hvert bitt
const NEARLY = 2.1;                        // og så nær på skjerm
const FIST = 2.2;
// Kameraene i hallen under bruene. Går du på gulvet der, må du holde deg unna lyset. Det siste sveiper over veien ut.
const EYES = [
  { at: [28.6, 22.6], way: [[31, 25], [31, 30], [37, 28]], speed: 1.7, stop: 0.4 },
  { at: [41.5, 26], way: [[41, 27], [37, 32.6], [41, 33]], speed: 1.6, stop: 0.6 },
  { at: [28.6, 34], way: [[30, 32], [30, 37], [31.4, 33]], speed: 1.4, stop: 0.8 },
  { at: [41.5, 40.9], way: [[39.5, 40.2], [31, 40.2]], speed: 2, stop: 1.3 },
];
const INSIDE = [[DOOR.x - 0.55, DOOR.z], [DOOR.x - 0.6, DOOR.z + 0.7]]; // her kommer vaktene inn i hallen
const V = (...a) => new THREE.Vector3(...a);
const tmp = V();

// Veien som lengder, så alt som følger den kan spørre hvor s meter er.
const P = WAY.map(([x, y, z]) => V(x, y, z));
const L = P.map(() => 0);
for (let i = 1; i < P.length; i++) L[i] = L[i - 1] + P[i].distanceTo(P[i - 1]);
export const MARK = Object.fromEntries(WAY.flatMap(([, , , name], i) => (name ? [[name, L[i]]] : [])));
const kindOf = (i) => { const name = WAY[i][3] ?? ''; const up = P[i + 1].y - P[i].y; return name.startsWith('svev') ? 'luft' : up > 1 ? 'opp' : up < -1 ? 'ned' : 'gang'; };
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
        float wide = mix(0.62, 1.45, uLeft), soft = fwidth(r) * 1.2;
        float line = smoothstep(0.055 + soft, 0.055, abs(r - wide)) * step(a, uLeft);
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
    this.sets = buildSets(quest.group);
    this.cage = buildCage(quest.group);
    this.door = buildDoor(quest.group);
    this.ring = ring();
    const { patrol } = quest;
    this.group = quest.group;
    this.eyes = patrol && new Cameras(this, { places: EYES, low: true, guards: {
      get up() { return patrol.up; }, get due() { return 0; }, update() {}, dispose() {}, clear() { patrol.clear(); }, call: () => { this.door.swing(); patrol.chase(INSIDE.slice(0, this.taken.has('kiki') ? 2 : 1)); }, // én spares til Kiki
    } });
    quest.group.add(this.ring);
    this.bite = (e) => { if (e.code === 'KeyQ' && !e.repeat) this.bites = true; };
    addEventListener('keydown', this.bite);
    game.sound?.prepare?.('stalbrak', 'max-bitt', 'spak', 'sjimp-skrik', 'sjimp-skrik2', 'sjimp-glad');
    this.reset();
  }

  // Alt begynner på nytt. Det du alt har sett, blir ikke sagt en gang til.
  reset() {
    this.let();
    this.eyes?.hush();
    Object.assign(this, { s: 0, grab: null, peril: null, trick: 0, taken: new Set(), lifted: 0, over: false, guards: 0 });
    this.said ??= new Set();
    this.runs = new Map();
    this.cage?.shut(0);
    for (const m of this.quest.friends?.mates ?? []) if (m.led === m.runs) m.led = null;
  }

  mate(id) { return this.quest.friends?.mates.find((m) => m.who?.id === WHO[id] && m.taken === undefined && m.chimp); }
  says(id, text, what = 'kom', once = text) { const m = this.mate(id); if (!m || this.said.has(once)) return; this.said.add(once); talk(this.game, m, text, what); }
  once(name) { if (this.taken.has(name)) return false; this.taken.add(name); return true; }

  get feet() { return this.game.aloft - FEET; }
  get watched() { return !this.over && this.s > MARK.bru && this.s < MARK.landet3; }
  get high() { return this.feet > ALOFT; }
  get active() { return !this.over && !this.game.trip && !this.game.asleep && !this.quest.finale; }

  // Slaget vei der s meter er, og hvor den går. Prøvespilleren bruker det.
  get way() { return P; }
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

  // Har du falt ned under bruene eller ledningene, er det sjakten opp igjen som gjelder.
  get fallen() {
    const { head } = this.game;
    if (this.feet > 1.6) return null;
    if (head.x > 44 && head.x < 56 && head.z > 5 && head.z < 10.5) return V(head.x < 50 ? 44.5 : 55.5, HIGH, 8);
    if (head.x > 26 && head.x < 42 && head.z > 21.9 && head.z < 28 && this.s < MARK.gang) return V(34, HIGH, 22.5);
    // Kom du nesten over, er det kortest å gå rundt den siste brua, men der ser kameraene deg.
    if (head.x > 26 && head.x < 42 && head.z >= 28 && head.z < 38.6 && this.s < MARK.gang + 3) return V(30.4, 0, head.x < 31.4 ? 39 : Math.min(head.z, 32.4));
    return null;
  }

  // Der Mango flyr: så langt fram langs veien som du kan se.
  guide() {
    const { head } = this.game;
    const { peril, fallen } = this;
    const { studio, clones, pod } = this.quest;
    if (clones?.done) return this.lead.copy(this.quest.beside(pod.position)).setY(1.3);
    if (clones?.on || (clones?.gate.visible && studio?.power)) return this.lead.set(RIG.x, 1.75, RIG.z - 0.3); // hos Pip
    if (!studio?.power && this.s > MARK.studio + 8 && !this.bane.wallsBetween(head.x, head.z, LEVER.x + 0.5, LEVER.z)) return this.lead.set(LEVER.x + 0.15, 1.35, LEVER.z);
    if (this.grab?.state === 'holder' && !this.high) return this.lead.set(this.grab.guard.x, 2.15, this.grab.guard.z);
    if (peril) return this.lead.copy(peril.at).add(tmp.set(0, 1.1, 0));
    if (fallen) { this.lead.set(fallen.x, fallen.y ? clamp(head.y + 0.5, 1, HIGH + 0.8) : 1.1, fallen.z); return this.lead; }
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
    // Hendene fra taket slår bare på bruene og i gangen mot kontrollrommet, og aldri mens en av dem holder en venn.
    const slams = !this.peril && this.taken.has('pip') && ((this.s > MARK.bru + 5 && this.s < MARK.svev2) || (this.s > MARK.gang && this.s < MARK.gul - 3));
    if (game.giants) game.giants.uniforms.uLit.value = 1; // studiolampene henger rett over dem
    if (game.giants) game.giants.gone = slams ? Math.min(game.giants.gone, 0) : Math.max(game.giants.gone, 1.2);
    if (!this.over && this.s > MARK.studio - 0.5) this.finish();
    if (this.active) { this.beats(delta); this.held(delta); this.threat(delta); }
    this.eyes?.update(delta);
    this.crew(delta);
    this.cage.update(delta);
    this.door.update(delta);
    this.ring.material.uniforms.uTime.value = this.time;
    if (game.inVR) for (const [side, h] of Object.entries(game.hands())) if (h) (this.fists[side] ??= V()).copy(h.position);
  }

  // Dere er ved kontrollrommet. Herfra går vennene som ellers.
  finish() {
    this.over = true;
    this.let();
    for (const m of this.quest.friends?.mates ?? []) if (m.led === m.runs) { m.led = null; m.chimp.ground = this.bane.lofts.solid(m.x, m.z); }
  }

  // ---- Det som skjer underveis ----

  beats(delta) {
    const { s } = this;
    const { patrol } = this.quest;
    this.clock += delta;
    if (s > 1.5 && this.once('start')) { this.says('pip', 'I found a ship!\nFollow Mango!', 'kom'); if (patrol && !patrol.up.length) patrol.chase([[44, 31], [43, 32]]); }
    if (s > MARK.sjakt - 7 && this.once('sjakt')) this.says('bo', 'Up the wall!', 'kom');
    if (s > MARK.svev - 1.5 && this.once('svev')) this.says('kiki', 'Like the vines!', 'jubel');
    if (s > MARK.landet && this.once('lab')) this.lure();
    if (this.trick) this.fool(delta);
    if (s > MARK.bru + 1.2 && this.once('pip')) this.seize('pip', MARK.bru + 5.2, 'They took Pip!');
    if (s > MARK.landet2 && this.once('hall')) this.says('pip', 'Do not look down.\nDo not look down!', 'redd');
    if (s > MARK.landet2 && s < MARK.gang + 2 && !this.peril && !this.taken.has('kiki')) this.snatch();
    if (s > MARK.landet3 - 1 && this.once('bak')) patrol?.chase([[34, 41.5], [33, 40]]);
    if (s > MARK.landet3 + 0.6 && !this.grab && this.once('bo')) this.seize('bo', MARK.gul + 1.2, 'They took Bo!');
  }

  // ---- Kiki lurer vaktene inn i et bur ----

  lure() {
    const { patrol } = this.quest;
    if (!this.mate('kiki') || !patrol?.crew.length || rules().tough < 0) return;
    patrol.clear();
    patrol.chase([[23.4, 8.6], [24.6, 9.8]], 0.2);
    this.trick = 1;
    this.at = 0;
  }

  // Der Kiki er mens hun lurer dem, som [sekunder, x, z]. Hun er smal nok til å løpe rett ut mellom stengene bak.
  fool(delta) {
    const { game } = this;
    const { patrol } = this.quest;
    const kiki = this.mate('kiki');
    if (!kiki) { this.trick = 0; return; }
    this.at += delta;
    const prey = patrol.up;
    const inside = (g) => g.x > CAGE.x - CAGE.long / 2 && g.x < CAGE.x + CAGE.long / 2 - 0.35 && Math.abs(g.z - CAGE.z) < CAGE.wide / 2;
    const { x, z, long } = CAGE;
    const goals = [null, [x + long / 2 + 1.7, z + 0.5], [x + 0.4, z], [x - long / 2 - 1, z], [x - long / 2 - 0.8, z - 2.3], [x + long / 2 + 0.3, z - 2.1]];
    this.bait = goals[this.trick] ? V(goals[this.trick][0], 0, goals[this.trick][1]) : null;
    const there = this.bait && gap(kiki, this.bait) < 0.35;
    const near = Math.min(...prey.map((g) => gap(g, kiki)), 99);
    if (this.trick === 1 && there) { this.says('kiki', 'Hey, uglies!\nOver here!', 'jubel'); if (near < 3 || this.at > 5) this.trick = 2; }
    else if (this.trick === 2 && there) this.trick = 3;
    else if (this.trick === 3 && there && (prey.every(inside) || this.at > 9)) this.trick = 4;
    else if (this.trick === 4 && there) this.trick = 5;
    else if (this.trick === 5 && there) {
      this.trick = 0;
      this.bait = null;
      this.cage.shut(1);
      game.sound.from('spak', [x + long / 2, 1.2, z - 1.5], { level: 1.2, reach: 7 });
      game.sound.from('stalbrak', [x + long / 2, 1, z], { level: 1.3, reach: 9 });
      if (gap(game.head, CAGE) < 12) game.shudder?.(0.5, 200);
      for (const g of prey) patrol.lock(g, CAGE);
      this.says('kiki', 'Night night!', 'jubel', 'natta');
      kiki.cry?.('sjimp-glad', 1.6);
    }
  }

  // ---- Vakten som tar Kiki. Hun hopper ned først, og han vil ha henne tilbake i buret ----

  snatch() {
    const { patrol } = this.quest;
    const mate = this.mate('kiki');
    const guard = patrol?.crew.find((g) => !g.up && g.state !== 'fanget');
    if (!mate || !guard) return;
    this.once('kiki');
    patrol.start(guard, ...INSIDE[0]);
    this.door.swing();
    this.game.sound.from('horn', [DOOR.x, 1.5, DOOR.z], { level: 1.1, reach: 14 });
    this.grab = { mate, guard, s: MARK.gang + 0.4, state: 'kommer', left: HOLDS * rules().warning, time: 0 };
    this.grab.total = this.grab.left;
  }

  held(delta) {
    const { game, grab } = this;
    if (!grab) return;
    const { mate, guard } = grab;
    grab.time += delta;
    if (!guard.up) {
      this.grab = null;
      this.ring.visible = false;
      if (grab.state === 'holder') this.says('kiki', 'Nobody touches\nmy flower!', 'jubel');
      return;
    }
    if (grab.state === 'kommer') {
      if (this.s > MARK.svev3 + 1) { this.grab = null; return; } // du er alt forbi, og da kommer Kiki seg unna selv
      if (gap(guard, mate) > 1.05 || (this.runs.get(mate)?.s ?? 0) < grab.s - 0.3) return;
      grab.state = 'holder';
      mate.cry?.('sjimp-skrik2', 2);
      game.shudder?.(0.6, 220);
      talk(game, mate, 'Let GO of me!', 'redd');
      game.say('Save Kiki!\nHit the guard!', 4);
    }
    grab.left -= delta;
    this.ring.visible = true;
    this.ring.position.set(guard.x, this.bane.lofts.solid(guard.x, guard.z) + 1.3, guard.z);
    this.ring.material.uniforms.uLeft.value = clamp(grab.left / grab.total, 0, 1);
    this.ring.material.uniforms.uPain.value = 0;
    if (grab.left <= 0) { this.grab = null; this.ring.visible = false; game.sound.once('publikum-gisp'); game.startTrip('hull', this.bane.start(), 'They took Kiki!'); return; }
    if (!this.high && gap(game.head, guard) < (game.inVR ? 0.6 : NEARLY) && (game.inVR || this.bites)) {
      game.sound.from('max-bitt', [guard.x, 1.4, guard.z], { level: 1.5, reach: 3 });
      this.quest.patrol.knock(guard);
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
    if (game.giants) game.giants.grip = null;
    if (!peril) return;
    const i = game.targets.indexOf(peril.target);
    if (i >= 0) game.targets.splice(i, 1);
    this.peril = null;
  }

  threat(delta) {
    const { game, peril } = this;
    const bites = this.bites;
    this.bites = false;
    if (!peril) return;
    const { mate, spot, at } = peril;
    peril.time += delta;
    peril.pain = Math.max(0, peril.pain - 2.2 * delta);
    peril.wait -= delta;
    const { giants } = game;
    const holds = peril.state === 'holder';
    const up = holds ? LIFTS * smooth(0, 0.9, peril.time) : 0;
    const shake = peril.pain * 0.16 * Math.sin(this.time * 34);
    at.set(spot.x + shake, spot.y + 0.62 + up + 0.04 * Math.sin(this.time * 2.1), spot.z + 0.6 * shake);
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
      chimp.heading += Math.sin(this.time * 5) * delta * 1.4;
      const wave = (k) => chimp.spot(0.42 * k, 0.75 + 0.25 * Math.sin(this.time * 11 + k), 0.2 + 0.1 * Math.sin(this.time * 9 - k));
      chimp.update(delta, game.head, { look: game.head, mood: 'horror', hands: { L: wave(1), R: wave(-1) }, roll: 0.25 * Math.sin(this.time * 6) });
      return;
    }
    if (this.grab?.mate === mate && this.grab.state === 'holder') { // vakten har tak i den, og den vrir seg
      const { guard } = this.grab;
      const wave = (k) => chimp.spot(0.36 * k, 0.8 + 0.22 * Math.sin(this.time * 12 + k), 0.25);
      chimp.ground = this.bane.lofts.solid(chimp.x, chimp.z) + 0.06 * Math.abs(Math.sin(this.time * 9));
      chimp.update(delta, game.head, { look: guard.position, mood: 'horror', hands: { L: wave(1), R: wave(-1) }, roll: 0.2 * Math.sin(this.time * 7) });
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
    let want = this.bait && id === 'kiki' ? null : clamp(this.s + off, 0, L.at(-1));
    let quick = 1;
    if (this.grab?.mate === mate) want = this.grab.s;
    else if (peril?.mate === mate) { want = peril.s; quick = 1.35; } else if (peril && Math.abs(want - peril.s) < 3) want = peril.s + (off > 0 ? 3 : -3); // de andre går ikke i veien
    if (want === null) { this.bolt(mate, run, delta); return; }
    if (run.loose) { if (!this.rejoin(mate, run, delta)) return; }
    const i = pieceAt(want);
    if (KINDS[i] !== 'gang') want = want > run.s && (off > 0 || this.s > L[i + 1] - 0.3 || run.s > L[i] + 0.05) ? L[i + 1] : Math.max(run.s, L[i] - 0.4);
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
    const wide = kind === 'luft' ? 0.35 * side : side;
    run.wide = (run.wide ?? wide) + (wide - (run.wide ?? wide)) * Math.min(1, 4 * delta);
    const [x, z] = [p.x + Math.cos(dir) * run.wide, p.z - Math.sin(dir) * run.wide];
    chimp.x += (x - chimp.x) * Math.min(1, 9 * delta);
    chimp.z += (z - chimp.z) * Math.min(1, 9 * delta);
    if (Math.hypot(x - chimp.x, z - chimp.z) > 4) Object.assign(chimp, { x, z });
    const t = clamp((run.s - L[now]) / (L[now + 1] - L[now]), 0, 1);
    let y = p.y;
    if (kind === 'luft') y += 0.1 + 0.75 * Math.abs(Math.sin(Math.PI * 1.5 * t)) - 0.55 * Math.sin(Math.PI * t);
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
    else if (kind === 'ned') hands = { L: chimp.spot(0.5, 0.95, 0), R: chimp.spot(-0.5, 0.95, 0) };
    else if (!moves && off > 0 && gap(chimp, game.head) > 2) hands = { R: chimp.spot(-0.35, 0.95 + 0.12 * Math.sin(this.time * 8), 0.15) }; // vinker på deg
    else if (id === 'bo' && this.lifted > 0 && this.lifted < 1) hands = { L: chimp.spot(0.2, 1.15, 0.2), R: chimp.spot(-0.2, 1.15, 0.2) };
    const scared = id === 'pip' ? 'scared' : 'brave';
    chimp.update(delta, game.head, { look, hands, moving: moves && kind === 'gang', mood: this.quest.patrol?.close || kind !== 'gang' ? scared : 'happy' });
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

  // Kiki løper fritt på gulvet mens hun lurer vaktene.
  bolt(mate, run, delta) {
    const { chimp } = mate;
    run.loose = true;
    this.dash(chimp, this.bait, delta, 4.9);
    chimp.update(delta, this.game.head, { look: this.trick === 1 ? this.quest.patrol.up[0]?.position ?? null : null, moving: run.dashes, mood: 'happy', hands: run.dashes ? null : { R: chimp.spot(-0.4, 1 + 0.14 * Math.sin(this.time * 11), 0.1), L: chimp.spot(0.4, 1 - 0.14 * Math.sin(this.time * 11), 0.1) } });
    run.dashes = gap(chimp, this.bait) > 0.3;
  }

  dash(chimp, to, delta, speed) {
    const far = gap(chimp, to);
    chimp.ground += (this.bane.lofts.solid(chimp.x, chimp.z) - chimp.ground) * Math.min(1, 10 * delta);
    if (far < 0.05) return;
    const go = Math.min(far, speed * delta);
    const dir = Math.atan2(to.x - chimp.x, to.z - chimp.z);
    chimp.x += Math.sin(dir) * go;
    chimp.z += Math.cos(dir) * go;
    chimp.heading += Math.atan2(Math.sin(dir - chimp.heading), Math.cos(dir - chimp.heading)) * Math.min(1, 9 * delta);
  }

  // Og så tilbake til veien.
  rejoin(mate, run, delta) {
    const { chimp } = mate;
    const to = P[pieceAt(MARK.sjakt2 - 0.1)].clone().lerp(P[pieceAt(MARK.sjakt2 - 0.1) + 1], 0.8);
    this.dash(chimp, to, delta, 5);
    chimp.update(delta, this.game.head, { moving: true, mood: 'happy' });
    if (gap(chimp, to) > 0.4) return false;
    run.loose = false;
    run.s = MARK.sjakt2 - 0.8;
    return true;
  }

  dispose() {
    removeEventListener('keydown', this.bite);
    this.let();
    this.sets.dispose();
    this.cage.dispose();
    this.door.dispose();
    this.eyes?.dispose();
    this.ring.geometry.dispose();
    this.ring.material.dispose();
  }
}
