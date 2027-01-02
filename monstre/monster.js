// Ett monster i rommet: figuren, hjernen og stemmen hører sammen her.
import * as THREE from 'three';
import { beast } from './dotter.js';
import { Figure } from './figur.js';
import { CHOICES, Hunter } from './jeger.js';
import { Shield } from './skjold.js';
import { Voice } from './stemme.js';
import { Spring } from './fjaer.js';
import { Weight } from './tyngde.js';
import { Limp, crawler, walker } from '../verden/slapp.js';
import { Elbowroom } from './plass.js';
import { Chains } from './motorsag.js';
import { GroundShadow } from './bakkeskygge.js';
import { poiseOf, spotOf, weaponOf } from './duell.js';
import { Shed } from './svevestov.js';
import { formOf } from './livsform.js';
import { hide, whole } from './lemmer.js';
import { LAST, rushOf } from './rasende.js';
import { rules } from '../verden/nivaa.js';
import { CELL } from '../verden/bane.js';

// Slagene av monstre. De er bygget av samme figur, men er ulike å møte.
// Hvert slag har sin egen figur fra Blender, med samme skjelett og bevegelser.
export const KINDS = {
  // health er hvor mange slag med sverdet de tåler.
  // moves er slagene det veksler mellom når kampen er kommet litt i gang, se pace.tricks i flokk.js.
  // skull er formen på hodet i bredden, høyden og dybden, og jaw er kjeven. Slik er de lette å skille på avstand.
  vanlig: { size: 1, pitch: 1, health: 2, moves: ['vanlig', 'vanligto', 'vanligsprang'], choices: {} },
  // Fort og hører godt, men ser dårlig.
  liten: { health: 1, moves: ['liten', 'litenhopp'], size: 0.72, head: 1.2, skull: [1.3, 1, 1.15], jaw: [0.72, 0.72, 0.85], pitch: 1.4, choices: { walk: 1.5, chase: 1.95, sight: 9, hearing: 8, reach: 0.8 } },
  // Tregt, men ser deg på langt hold og gir seg ikke.
  stor: { health: 2, moves: ['stor', 'storsmell'], size: 1.28, head: 0.92, skull: [0.88, 1.2, 0.95], pitch: 0.7, choices: { walk: 1.0, chase: 1.45, sight: 15, memory: 6, reach: 1.2 } },
  // second er et slag det lærer når det blir rasende ved halv styrke, og calls er hjelperne det roper på da. De er bare for bossene.
  // Martins monster 2: tentakel ut av halsen, løst hode og robotarm med sag. Du hører saga før du ser det.
  sag: { size: 1.05, pitch: 0.8, health: 2, saw: true, moves: ['sag', 'sagspinn'], choices: { walk: 1.2, chase: 1.75, hearing: 7, reach: 1.15 } },
  // Disse kommer i arenaen og på romskipet.
  kriger: { health: 2, moves: ['kriger', 'krigersprang', 'krigerto'], size: 1.12, head: 0.95, skull: [1.16, 0.88, 1.08], pitch: 0.85, choices: { walk: 1.5, chase: 1.85, reach: 1.0 } },
  // Krigeren med skjold. shield er hvor mange slag skjoldet tåler forfra. Det er til side mens den stikker.
  skjold: { health: 2, moves: ['kriger', 'skjoldstoet'], shield: 3, size: 1.16, head: 0.95, pitch: 0.75, figure: 'kriger', choices: { walk: 1.3, chase: 1.6, reach: 1.0 } },
  // Minibossen i arenaen: et stort monster 2 med blaster. Den er redd kulene sine når de kommer i retur.
  miniboss: { health: 12, second: 'kjempe', calls: ['liten'], size: 1.6, figure: 'sag', pitch: 0.55, saw: true, shoots: true, choices: { walk: 1.3, chase: 1.25, sight: 30, memory: 30, reach: 1.5 } },
  // Lite og lavt, og det raskeste av dem. Ett slag er nok.
  kryper: { health: 1, moves: ['kryper', 'kryperpil'], size: 0.85, low: 0.72, head: 1.1, skull: [0.82, 1.38, 1], pitch: 1.6, choices: { walk: 1.7, chase: 2.15, hearing: 8, reach: 0.8 } },
  // Kledd i bein. armour er hvor mange slag panseret tåler før det ryker og du kommer til.
  hornet: { health: 2, moves: ['hornet', 'hornklor'], armour: 1, size: 1.2, head: 0.95, skull: [1.2, 0.92, 1.08], pitch: 0.6, choices: { walk: 1.1, chase: 1.65, reach: 1.1 } },
  // Holder avstand og spytter. Slå spyttet tilbake, eller gå bort til det.
  spytter: { health: 2, size: 1.0, skull: [0.88, 1.06, 1.05], jaw: [1.4, 1.15, 1.25], pitch: 1.15, shoots: true, spits: true, choices: { walk: 1.2, chase: 1.6, sight: 20, reach: 1.0 } },
  // Den muterte apen. Den står og vinker som en venn til du er nær nok, eller til den er lei av å vente. Den går på to bein og har egne bevegelser.
  mutant: { health: 2, size: 1, pitch: 0.65, upright: true, lures: true, tricks: ['mutant', 'tramp', 'spis'], choices: { walk: 1.2, chase: 1.7, sight: 18, reach: 1.0 } },
  // Sword-Saw, etter tegningen til Martin: høy og tynn, med ei motorsag på hver arm. Det spurter mot deg med sagene i vilden sky. chains er motorsagene.
  // wet er hvor blank huden er, og dried hvor tørt og mørkt blodet på den er, der 1 er som de andre.
  sagmann: { hold: [0.36, 0.36, 0.45], health: 2, size: 1.04, pitch: 0.95, upright: true, chains: true, wet: 0.2, dried: 0.3, tricks: ['sagmann', 'sagmann', 'saghugg'], choices: { walk: 1.3, chase: 2.6, sight: 20, hearing: 8, reach: 1.1 } },
  // Vakten med spyd, den samme som går på øya og holder Bo i arenaen. Den går på to bein og har egne bevegelser.
  vakt: { health: 2, moves: ['vakt', 'vaktstorm'], size: 1, pitch: 0.85, upright: true, wet: 0.12, stride: { Gå: 0.8, Løp: 2.0 }, choices: { walk: 1.4, chase: 1.8, sight: 20, reach: 1.0 } },
  // Skytterne i arenaen, se skyttere.js. De holder avstand og er svake når du kommer bort til dem.
  bueskytter: { health: 1, figure: 'skjelett', size: 1.04, pitch: 1.35, upright: true, throws: 'bue', wet: 0, glow: { Glød: [0.9, 2.2, 3.6] }, stride: { Gå: 0.9, Løp: 2.1 }, choices: { walk: 1.5, chase: 1.9, sight: 26, memory: 30, stamina: 90, reach: 0.6 } },
  pistolvakt: { health: 2, figure: 'vakt', size: 1.06, pitch: 1.0, upright: true, throws: 'plasma', wet: 0.12, stride: { Gå: 0.8, Løp: 2.0 }, choices: { walk: 1.3, chase: 1.6, sight: 26, memory: 30, stamina: 90, reach: 0.6 } },
  rakettbamse: { health: 3, figure: 'bamse', own: true, size: 1.75, loom: 0.95, pitch: 0.8, throws: 'rakett', tint: { Kropp: [1.25, 0.62, 0.22], Råtten: [1.35, 1.15, 0.95] }, rots: { wait: 0.6, long: 2.5 }, stride: { Gå: 0.5, Løp: 0.6 }, choices: { walk: 0.9, chase: 1.1, sight: 26, memory: 30, stamina: 90, reach: 0.6 } },
  lavakaster: { health: 3, figure: 'golem', own: true, size: 1.0, loom: 0.72, pitch: 0.75, throws: 'stein', glow: { Glød: [1, 0.42, 0.07] }, molten: [2.6, 0.95, 0.16], stride: { Gå: 0.7, Løp: 1.8 }, choices: { walk: 1.0, chase: 1.3, sight: 26, memory: 30, stamina: 90, reach: 0.6 } },
  // The Fire Maker, tegnet av Martin. Den venstre armen er en flammekaster, og tanken under den er det svake punktet.
  ildmaker: { health: 3, figure: 'ildmaker', size: 1.1, pitch: 0.7, upright: true, throws: 'flamme', wet: 0, glow: { Glød: [2.4, 0.85, 0.14] }, stride: { Gå: 0.8, Løp: 2.0 }, choices: { walk: 1.25, chase: 1.7, sight: 26, memory: 30, stamina: 90, reach: 0.6 } },
  kjempe: { health: 4, moves: ['kjempe', 'kjempesveip'], size: 1.75, head: 0.8, skull: [1.1, 0.8, 1], jaw: [1.2, 1.08, 1.2], pitch: 0.5, choices: { walk: 1.2, chase: 1.4, sight: 20, memory: 8, reach: 1.45 } },
};
const PLAIN = [1, 1, 1];
const STRIDE = { Gå: 1.2, Løp: 3.0, Svøm: 1.0 }; // farten bevegelsene er laget for
const BIG = 10;    // de som tåler så mye, er bosser, og de blir ikke tøffere av at du har sverdet
const DEEP = 2.3;  // så langt ned i bakken det ligger om dagen, i meter
const DIG = 3.2;   // sekunder det bruker på å grave seg opp
export const TORCH = 0.45; // så mye lyser du på det når det er nær
const LURES = 4.5;   // så lenge later den muterte apen som om den er en venn, i sekunder
const SNAPS = 3;     // og så nær kan du komme før den slutter med det, i meter
const HALF = 0.5;   // en boss blir rasende når den har så mye igjen
const smooth = (t) => t * t * (3 - 2 * t);
const BACK = 0.24;   // sekunder for hvert steg bakover når det tar imot et slag
const STEPS = { lett: 0.22, tungt: 0.6, perfekt: 0.75 }; // hvor langt det går bakover, etter hvor hardt slaget var, i meter
const MOST_BACK = 0.95; // og så langt går det på det meste, i meter
const STALL = 0.06;  // sekunder det står bom stille når du treffer
const BLINKS = 0.35;  // så lenge er det mellom lysglimtene når det blir truffet. Ingenting skal blinke mer enn tre ganger i sekundet
const WIDEST = 1.4;   // så langt fra muren står de største, i meter. Lenger unna ville de ikke nådd deg når du står inntil den
const LENGTH = 1.7;   // så langt når en kropp i vanlig størrelse når den faller
const SKIN = 0.12;    // og så langt fra muren blir den liggende
const UP = new THREE.Vector3(0, 1, 0);
const FALLS = 0.42;  // og så lenge bruker det på å velte
const LIES = 1.2;    // før det begynner å synke ned i bakken
const INSIDE = 2.2;  // så langt inne i gangen begynner den som kommer ut av en dør, i meter
const COMING = 0.7;   // og så mye regnes den som nede til den er ute
const FAR = 30; // lenger unna enn dette ser du det ikke
const SMALL = { Pupiller: 14, Tenner: 22 }; // og så langt ser du det minste på det
const turn = new THREE.Quaternion();
const axis = new THREE.Vector3();
const face = new THREE.Quaternion();

export class Monster {
  // files er figurene det kan bli til, ett slag i hver.
  constructor(files, light, bane, sound, context, { kind = 'vanlig', home = null, unmarked = false, danger = 0, moves = null, gentle = null, fierce = 1, place = 0 } = {}) {
    this.moves = moves;
    Object.assign(this, { gentle, fierce, place }); // se verden/lett.js
    this.grit = 1; // så mye mer de tåler når du har sverdet
    this.danger = danger;
    this.root = new THREE.Group();
    this.bent = []; // knokler som er bøyd litt ekstra i dette bildet
    // Alle lages med en gang, så det ikke hakker når det blir et annet slag midt i kampen.
    this.light = light;
    this.figures = {};
    for (const [name, file] of Object.entries(files)) this.learn(name, file);
    this.hunter = new Hunter(bane, { ...CHOICES, unmarked }, home);
    this.voice = new Voice(context, bane, sound);
    this.room = new Elbowroom(bane); // så ikke armene går inn i veggen
    this.slip = new THREE.Vector3(); // hvor langt figuren henger etter når den blir slått bakover
    this.stall = 0;
    this.steps = null; // stegene det tar for å ta imot et slag, se brace
    this.footing = false; // tar det imot med føttene, eller glir det?
    this.jolt = { ahead: new Spring(150, 9), aside: new Spring(150, 9) }; // kroppen som rykker dit den ble truffet
    this.blow = null; // det siste slaget i kroppen, se reel
    this.tip = null; // sekunder siden det begynte å velte
    this.tipWay = new THREE.Vector3(0, 0, 1);
    this.weak = new THREE.Vector3(); // stedet i brystet som lyser når det er åpent
    this.opened = this.wide = this.lean = 0;
    this.shadow = new GroundShadow(this.root);
    this.weight = new Weight(this);
    this.shed = new Shed(); // det som faller og ryker av det
    this.become(kind);
    this.foot = 0;
    this.sunk = 0; // 1 er nede i bakken, 0 er oppe
    this.away = 0; // sekunder det holder seg nede etter at du har slått det
    this.time = Math.random() * 100;
  }

  // Ett slag til det kan bli.
  // own er de som har alle bevegelsene sine selv.
  learn(name, file, own = false) {
    if (this.figures[name]) return;
    const figure = new Figure(file, this.light, { own: true, wet: 1, form: formOf(name) });
    beast(figure, name);
    figure.uniforms.uRim.value = 1.6; // så det synes mot mørket
    figure.uniforms.uWet.value = KINDS[name]?.wet ?? 1;
    figure.uniforms.uDried.value *= KINDS[name]?.dried ?? 1;
    if (Chains.in(figure)) figure.chains = new Chains(figure);
    figure.spot = this.root.position;
    if (this.moves && !own && !KINDS[name]?.upright) {
      const [common, saw] = this.moves;
      figure.teach(name === 'sag' ? saw : common);
      if (name === 'kriger') figure.carry(common.scene.getObjectByName('Spyd'));
    }
    figure.uniforms.uTorch.value = TORCH;
    // De som ikke vises, trenger ikke regnes ut.
    const { updateMatrixWorld } = figure.root;
    figure.root.updateMatrixWorld = function (force) { if (this.visible) updateMatrixWorld.call(this, force); };
    figure.actions.Løp ??= figure.actions.Jakt ?? figure.actions.Gå; // bamsen har bare én gange
    if (figure.actions.Vent) figure.actions.Stå = figure.actions.Vent; // bøddelen har mistet sverdet
    figure.root.scale.setScalar(KINDS[name]?.fit ?? 1);
    figure.root.visible = false;
    this.root.add(figure.root);
    this.figures[name] = figure;
    if (name === 'kriger' && !this.guard) this.root.add((this.guard = new Shield(figure)).group);
  }

  // Blir et annet slag monster.
  become(kind) {
    this.gather();
    this.name = kind;
    this.kind = KINDS[kind] ?? KINDS.vanlig;
    this.voice.pitch = this.kind.pitch;
    this.figure = this.figures[this.kind.figure ?? kind] ?? this.figures.vanlig;
    for (const f of Object.values(this.figures)) f.root.visible = f === this.figure;
    this.reload = 3;
    this.figure.uniforms.uCut.value = 0;
    for (const o of this.figure.meshes) { const tint = this.kind.tint?.[o.name]; if (tint) o.material.color.setRGB(...tint); const glow = this.kind.glow?.[o.name]; if (glow) o.material.userData.glow.setRGB(...glow); }
    // Bamsen kommer snill, og råtner mens du ser på.
    if (this.kind.rots && this.figure.rot) { this.figure.rot.set(0); this.figure.rot.turn(this.kind.rots); }
    this.weight.reset();
    this.heal();
    this.harden(this.danger);
    this.shape();
  }

  heal() {
    this.gather();
    whole(this);
    this.full = this.kind.health * rules().tough * (this.kind.title ? this.bulk ?? 1 : 1); // så mye den tåler på graden du spiller på
    this.health = this.full * (this.kind.health < BIG ? this.grit : 1);
    this.whole = this.kind.health >= BIG && this.full !== this.kind.health ? this.full : null; // hvor mye en boss begynte med, når det ikke er det vanlige
    this.armour = this.kind.armour ?? 0;
    this.poise = poiseOf(this.kind); // hvor mye som skal til før det mister balansen
    this.opened = this.roar = 0;
    this.friendly = this.kind.lures ? LURES : 0;
    this.fury = this.due = this.wild = this.raged = false; // wild er når den har en firedel igjen, se rasende.js
    this.trick = null;
    this.pressed = this.steel = this.heaved = 0; // slag på rad mot en boss, se brace i flokk.js
    this.shown = false;
    this.stands = null;
    this.nth = this.looked = this.high = 0; // hvilket angrep en boss er kommet til, og hvor høyt over bakken den er
    this.arm(true);
    this.shield = this.guard ? this.kind.shield ?? 0 : 0;
    if (this.shield) { this.guard.aside = this.guard.kick = 0; this.guard.wear(this.shield, this.kind.shield); }
    for (const m of this.figure.meshes) if (m.name === 'Panser') m.material.visible = this.armour > 0 || Boolean(this.kind.shell);
  }

  // Skallet vokser ut igjen.
  regrow() {
    this.armour = this.kind.regrows ?? 0;
    for (const m of this.figure.meshes) if (m.name === 'Panser') m.material.visible = this.armour > 0;
  }

  // Med eller uten våpenet i hånden.
  arm(on) {
    const how = weaponOf(this);
    this.armed = Boolean(how) && on;
    if (!how) return;
    if (how.mesh) for (const m of this.figure.meshes) { if (m.name === how.mesh) m.material.visible = on; }
    else this.figure.bones[how.bone]?.scale.setScalar(on ? 1 : 0.001);
  }

  // Det mister balansen og står åpent så lenge.
  expose(seconds) {
    this.poise = poiseOf(this.kind);
    this.opened = this.wide = seconds;
    this.hunter.stun = Math.max(this.hunter.stun, seconds);
    this.shaking = false;
  }

  // Jo farligere det er her, fra 0 til 1, jo fortere, våknere og mer utholdende er de.
  harden(more) {
    this.danger = more;
    const c = Object.assign(this.hunter.choices, CHOICES, this.kind.choices, this.gentle, { unmarked: this.hunter.choices.unmarked });
    c.later = this.place * (this.gentle?.later ?? 0);
    c.walk *= 1 + 0.4 * more;
    c.chase *= 1 + 0.3 * more;
    c.sight *= 1 + 0.6 * more;
    c.stamina *= 1 + 2 * more;
    c.breath /= 1 + 2 * more;
    for (const what of ['walk', 'chase', 'sight', 'hearing', 'memory', 'stamina']) c[what] *= this.fierce;
    for (const what of ['breath', 'calm', 'later', 'restless']) c[what] /= this.fierce;
    // haste gjør dem fortere uten at de også ser og hører bedre, og top er det meste de løper på nært hold. På easy er begge klart lavere.
    const { haste = 1, top = Infinity } = this.gentle ?? {};
    const { fierce } = rules();
    c.walk *= haste;
    c.chase = Math.min(c.chase * haste, top * Math.min(fierce, fierce ** 2));
  }

  // Dytter det bakover. Det står stille et lite øyeblikk først, og så går det dit det skal.
  shove(x, z, far) {
    const { hunter, slip } = this;
    const [was, wasZ] = [hunter.x, hunter.z];
    if (this.footing) far = Math.max(0, Math.min(far / Math.max(1, this.kind.size ** 2), MOST_BACK - Math.hypot(slip.x, slip.z))); // de tunge flytter seg nesten ikke
    hunter.knock(x, z, far);
    if (this.kind.dry) this.stayDry(was, wasZ);
    slip.x += was - hunter.x;
    slip.z += wasZ - hunter.z;
    this.stall = STALL;
    if (this.footing) this.brace();
    if (!(this.time - this.flashed < BLINKS)) { this.hurt = 1; this.flashed = this.time; }
    // Slaget kommer fra spilleren og går videre den veien det traff, sett fra kroppen.
    const [dx, dz] = [hunter.x - x, hunter.z - z];
    const [long, s, c] = [Math.hypot(dx, dz) || 1, Math.sin(hunter.turn), Math.cos(hunter.turn)];
    const hard = 3 + 3 * Math.min(1.5, far);
    this.jolt.ahead.speed += hard * (dx * s + dz * c) / long;
    this.jolt.aside.speed += hard * (dx * c - dz * s) / long + (Math.random() - 0.5) * hard * 0.7;
  }

  // Et slag med tyngde i. way er veien bladet gikk. Kroppen vris dit med en gang og står bom stille så lenge hold varer, og så slipper den og svinger tilbake.
  reel(way, much, hold) {
    const { hunter, jolt } = this;
    const [s, c] = [Math.sin(hunter.turn), Math.cos(hunter.turn)];
    this.blow = { ahead: way.x * s + way.z * c, aside: way.x * c - way.z * s, down: Math.max(0, -way.y), x: way.x, z: way.z, much, hold, age: 0 };
    this.stall = Math.max(this.stall, hold);
    jolt.ahead.speed *= 0.4; // det vanlige rykket er bakover, og skal ikke ta bort retningen
    jolt.aside.speed *= 0.2;
  }

  // Tar imot slaget med ett eller to steg bakover. Det første er langt og raskt, og det neste bremser.
  brace() {
    const far = Math.hypot(this.slip.x, this.slip.z);
    const many = far > 0.36 ? 2 : 1;
    this.steps = far < 0.03 ? null : { x: this.slip.x, z: this.slip.z, far, many, time: 0, speed: 0, done: 0 };
  }

  // Et steg starter med en gang og stopper når foten er nede, så kroppen står stille et lite øyeblikk mellom dem.
  stepBack(delta) {
    const { steps, slip } = this;
    steps.time += delta;
    const long = BACK * Math.max(1, this.kind.size) ** 0.5;
    const n = Math.min(steps.many, Math.floor(steps.time / long)), k = THREE.MathUtils.clamp(steps.time / long - n, 0, 1);
    const part = steps.many === 1 ? [1] : [0.66, 0.34];
    const gone = Math.min(1, part.slice(0, n).reduce((sum, p) => sum + p, 0) + (part[n] ?? 0) * (1 - (1 - Math.min(1, k / 0.85)) ** 2));
    const left = steps.far * (1 - gone);
    steps.speed = delta > 0 ? (Math.hypot(slip.x, slip.z) - left) / delta : 0;
    slip.set(steps.x * (1 - gone), 0, steps.z * (1 - gone));
    if (n > steps.done) {
      steps.done = n;
      this.weight.step(0.8);
      this.voice.once('tramp', steps.far > 0.36 ? 0.8 : 0.45);
      this.onStep?.(this, n === steps.many ? 0.6 : 1);
    }
    if (n >= steps.many) { this.steps = null; slip.set(0, 0, 0); }
  }

  // Kroppen slik slaget har bøyd den. Hodet kommer litt etter, som i en piskesnert.
  wrench(delta) {
    const { blow } = this;
    if (!blow) return;
    blow.age += delta;
    const swung = (late) => {
      const t = blow.age - late, since = t - blow.hold;
      return since > 0 ? Math.exp(-5 * since) * Math.cos(8.5 * since) : smooth(THREE.MathUtils.clamp(t / 0.03, 0, 1));
    };
    if (blow.age > blow.hold + 0.9) { this.blow = null; return; }
    const { Rygg, Bryst, Hode } = this.figure.bones;
    const [twist, tilt, bow] = [0.5 * blow.aside, 0.32 * blow.aside, 0.3 * blow.ahead - 0.14 + 0.5 * blow.down].map((k) => k * blow.much);
    for (const [bone, part, late] of [[Rygg, 0.5, 0], [Bryst, 0.6, 0], [Hode, 0.9, 0.045]]) {
      if (!bone) continue;
      const k = part * swung(late);
      this.keep(bone);
      bone.quaternion.multiply(turn.setFromAxisAngle(axis.set(0, 1, 0), twist * k)).multiply(turn.setFromAxisAngle(axis.set(0, 0, 1), -tilt * k)).multiply(turn.setFromAxisAngle(axis.set(1, 0, 0), bow * k));
    }
  }

  // Dirrer mens det står stille, langs veien bladet gikk.
  shiver() {
    const { blow, root } = this;
    if (!blow || this.stall <= 0) return;
    const much = 0.022 * blow.much * Math.sin(blow.age * 150);
    root.position.x += blow.x * much;
    root.position.z += blow.z * much;
  }

  // Det velter den veien du slo.
  topple(way) {
    this.steps = null;
    this.tip = 0;
    this.tipWay.set(way?.x ?? 0, 0, way?.z ?? 0);
    if (this.blow?.age < 0.1) this.tipWay.add(axis.set(this.blow.x, 0, this.blow.z).multiplyScalar(0.9)); // og videre dit bladet gikk
    if (this.tipWay.lengthSq() < 0.01) this.tipWay.set(-Math.sin(this.hunter.turn), 0, -Math.cos(this.hunter.turn));
    this.fallClear();
    this.tipWay.normalize();
    this.collapse();
  }

  // Står det foran muren i arenaen, faller det langs den og ikke inn i den.
  fallClear() {
    const { hunter: { bane, x, z }, tipWay, kind } = this;
    if (!bane.toWall) return;
    const long = LENGTH * kind.size;
    const end = (way) => bane.toWall(x + way.x * long, z + way.z * long);
    if (end(tipWay.normalize()) > 0) return;
    const ways = [0.5, -0.5, 1, -1, 1.5, -1.5, 2, -2, 3].map((turned) => tipWay.clone().applyAxisAngle(UP, turned));
    tipWay.copy(ways.find((way) => end(way) > 0) ?? ways.sort((p, q) => end(q) - end(p))[0]);
  }

  // Kroppen faller av seg selv, fra den stillingen den er i. I vannet velter den i stedet.
  collapse() {
    const { figure, hunter, kind, tipWay } = this;
    const { bane } = hunter;
    if (kind.own || hunter.swimming || !figure.now || !figure.bones.Rygg) return;
    this.stood = Object.values(figure.bones).map((bone) => [bone, bone.position.clone(), bone.quaternion.clone()]);
    this.bent.length = 0;
    const base = hunter.y - (bane.groundAt?.(hunter.x, hunter.z) ?? 0);
    const [x, z] = [this.root.position.x, this.root.position.z];
    this.limp = new Limp(figure, tipWay.clone().multiplyScalar(3.2 + 0.8 * Math.random()).setY(0.7), tipWay.clone().multiplyScalar(0.4), {
      build: kind.upright ? walker : crawler(figure.bones), size: kind.size, floor: (px, pz) => (bane.groundAt?.(px, pz) ?? 0) + base,
      inside: (px, pz) => bane.isInside(px, pz) && !bane.wallsBetween(x, z, px, pz) && !(bane.toWall?.(px, pz) < SKIN), onLand: () => this.onFall?.(this),
    });
  }

  // Knoklene tilbake der de var før fallet, så bevegelsene kan ta over igjen.
  gather() {
    if (!this.limp) return;
    for (const [bone, at, turned] of this.stood) { bone.position.copy(at); bone.quaternion.copy(turned); }
    this.limp.figure.play('Stå');
    this.limp = this.stood = null;
  }

  // Tar skjoldet et slag som kommer herfra?
  blocks(x, z) { return this.shield > 0 && this.guard.covers(this.hunter, x, z); }

  // Skjoldet tok slaget. Et stort skudd knuser det med en gang.
  dent(x, z, force) {
    const { guard, hunter } = this;
    this.shield = Math.max(0, this.shield - (force > 2 ? 9 : force < 1 ? 0.5 : 1));
    guard.kick = 1;
    guard.wear(this.shield, this.kind.shield);
    this.shaking = true;
    this.shove(x, z, this.shield ? 0.45 : 1.4);
    hunter.stun = Math.max(hunter.stun, this.shield ? 0.2 : 1.5);
    this.onShield?.(this, !this.shield);
  }

  // Et slag med sverdet. Svarer ja når det har fått nok.
  strike(x, z, power, force = 1, dizzy = this.kind.dizzy ?? (this.kind.shoots && !this.kind.spits ? 0.45 : 1)) {
    if (this.roar > 0) return false; // mens den brøler, biter ingenting på den
    if (this.blocks(x, z)) { this.dent(x, z, force); return false; }
    if (this.armour > 0) {
      // Panseret tar støyten. Et stort skudd sprenger det med en gang.
      this.armour -= force > 2 ? 9 : force < 1 ? 0.5 : 1;
      this.shaking = true;
      this.shove(x, z, this.armour > 0 ? 0.5 : 1.6);
      if (this.armour > 0) {
        this.hunter.stun = Math.max(this.hunter.stun, 0.25);
        this.onArmour?.(this, false);
        return false;
      }
      for (const m of this.figure.meshes) if (m.name === 'Panser') m.material.visible = false;
      this.hunter.stun = Math.max(this.hunter.stun, 1.6);
      this.onArmour?.(this, true);
      return false;
    }
    const boss = this.kind.health >= BIG;
    const had = this.health;
    this.pressed++;
    this.health -= (1 + power * 0.5) * force;
    // En boss blir alltid rasende før den kan slås.
    if (boss && !this.fury && this.health < HALF * this.full) {
      this.health = Math.max(this.health, Math.min(had, 0.8 * HALF * this.full));
      this.fury = this.due = true;
      this.wild = Boolean(this.kind.title) && had < LAST * this.full; // den var nesten slått da den kom igjen
    } else if (boss && this.kind.title && this.fury && !this.wild && this.health < LAST * this.full) {
      // Og den blir alltid rasende på ordentlig før den faller.
      this.health = Math.max(this.health, Math.min(had, 0.8 * LAST * this.full));
      this.wild = this.due = true;
    }
    // Ikke lenger enn at du kan slå en gang til. Den som tar imot med føttene, går et halvt steg for et lett slag og to for et tungt.
    this.shove(x, z, (this.footing ? STEPS[this.graded ?? (force > 1.35 ? 'tungt' : 'lett')] : 0.75 + 0.12 * power) * dizzy);
    this.hunter.stun = Math.max(this.hunter.stun, (0.42 + 0.06 * power) * dizzy);
    this.shaking = true;
    return this.health <= 0;
  }

  // Et slag fra en av vennene dine. På en boss slår de svakere, og det siste slaget er ditt.
  aid(x, z, power, force) {
    if (this.kind.health < BIG) return this.strike(x, z, power, force, 0.3);
    const { health: had, pressed } = this;
    if (this.strike(x, z, power, 0.5 * force, 0.15)) this.health = Math.min(had, 0.5);
    this.pressed = pressed; // bare slagene dine teller når den skal dytte deg unna
    return false;
  }

  // Det synker ned i bakken og er borte en stund. Uten seconds blir det der til noen henter det opp igjen.
  banish(seconds = Infinity) {
    this.away = seconds;
    this.hunter.stun = 0;
    this.shaking = false;
    this.hunter.state = 'lusker';
    this.hunter.goal = null;
  }

  // Tilbake etter et slag. Der det er farlig, kommer det opp like ved deg, og det er tøffere enn sist.
  comeBack(eye) {
    if (this.danger < 0.5) {
      this.restart(eye.x, eye.z);
      this.sunk = 1;
      return;
    }
    const kind = this.figures.sag && Math.random() < 0.25 ? 'sag' : this.danger > 0.85 && Math.random() < 0.35 ? 'kjempe' : this.figures.hornet && Math.random() < 0.3 ? 'hornet' : this.danger > 0.6 ? 'kriger' : 'vanlig';
    this.rise(kind, this.hunter.near(eye, 4, 8) ?? this.hunter.lair);
  }

  // Kommer opp av bakken i denne ruta.
  rise(kind, spot, hungry = false) {
    this.become(kind);
    Object.assign(this.hunter, { x: spot.x, z: spot.z, lair: { x: spot.x, z: spot.z }, state: 'lusker', goal: null, speed: 0, wait: 0, stun: 0, fear: 0, tired: 0, chased: 0, hungry });
    this.hunter.y = this.hunter.depth();
    this.settle();
    this.away = 0;
    this.sunk = 1;
    this.root.visible = true;
    this.show();
  }

  // Kommer gående ut av en dør i muren i stedet, se verden/arenaporter.js. Til den er ute på sanden, er den som en som ennå ligger nede: ingen når den, og den når ingen.
  enter(door) {
    const out = this.girth + 0.3;
    Object.assign(this.hunter, { x: door.x - door.out.x * out, z: door.z - door.out.z * out, turn: Math.atan2(-door.out.x, -door.out.z) });
    this.entry = { out: door.out, left: out + INSIDE + 0.5 * this.kind.size };
    this.sunk = COMING;
    this.show();
    return this.entry.left / this.stroll; // så lenge tar det
  }

  // Farten den går ut med, i meter i sekundet.
  get stroll() { return this.kind.title ? 1.25 : 1.75; }

  walkIn(delta, eye, look) {
    const { entry, hunter, figure, stroll } = this;
    this.time += delta;
    entry.left -= stroll * delta;
    hunter.speed = stroll;
    if (entry.left <= 0) { this.entry = null; this.sunk = 0; }
    this.show();
    this.draw(eye, look);
    const name = this.kind.title ? 'Gå' : 'Løp';
    if (!figure.actions[name]) figure.play('Stå'); // romvesenet glir på armene sine
    figure.play(name, { speed: stroll / (this.kind.stride ?? STRIDE)[name] / this.kind.size });
    this.beat('tramp', 0.7);
    this.pose(delta, eye);
  }

  shape() {
    const { size, low = 1 } = this.kind;
    this.root.scale.set(size, size * low, size);
  }

  // Står rett opp igjen, akkurat der det skal være.
  settle() {
    this.gather();
    this.slip.set(0, 0, 0);
    this.steps = null;
    this.stall = this.hurt = this.opened = this.lean = 0;
    this.tip = this.entry = null;
    this.weight.reset();
  }

  // Tilbake til plassen sin, med litt fred til spilleren.
  restart(x, z, night = 1) {
    this.settle();
    this.root.visible = this.hunter.hide(x, z);
    this.sunk = night < 0.5 ? 1 : 0;
    this.away = 0;
    this.heal();
    this.figure.uniforms.uCut.value = 0;
    this.root.rotation.set(0, 0, 0);
    this.shape();
    this.figure.uniforms.uFront.value = 0;
    this.figure.uniforms.uTorch.value = TORCH;
    this.show();
  }

  // Så langt fra muren i arenaen må midten av kroppen være for at resten skal synes. De med lange bein og vinger har sitt eget tall.
  get girth() { return this.kind.girth ?? Math.min(WIDEST, (this.kind.own ? 0.75 : 0.62) * this.kind.size); }

  // Arenaen er rund, og rutene på kartet stopper først helt inne ved steinen. Her holdes fienden på sanden, også etter et dytt eller et hopp,
  // og når en venn sier at den er et annet sted. Den som likevel er kommet inn i muren, står på sanden igjen med en gang.
  // Han lar seg ikke dytte ut i vannet fra sanden. Han kan fortsatt vasse uti selv når han er etter deg.
  stayDry(x, z) {
    const { hunter } = this;
    const { bane } = hunter;
    const wet = (a, b) => bane.waterAt(Math.floor(a / CELL), Math.floor(b / CELL));
    if (!bane.fence || wet(x, z)) return;
    const [dx, dz] = [hunter.x - x, hunter.z - z];
    const far = Math.hypot(dx, dz);
    for (let d = 0; d < far; d += 0.2) {
      const [s, out] = [d / far, (d + 0.2 + 0.4) / far]; // foten skal også stå på sand
      if (!wet(x + dx * out, z + dz * out)) continue;
      [hunter.x, hunter.z] = [x + dx * s, z + dz * s];
      return;
    }
  }

  keepOut() {
    const { hunter, slip } = this;
    if (!hunter.bane.fence) return;
    const { x, z } = hunter;
    if (!hunter.bane.fence(hunter, this.girth)) return;
    slip.x += x - hunter.x; // det du ser, glir på plass
    slip.z += z - hunter.z;
  }

  show() {
    const { hunter, root } = this;
    this.keepOut();
    const { entry } = this;
    const high = this.high - (this.kind.droop ?? 0) * this.lean - DEEP * (entry ? 0 : this.sunk) * (this.kind.own ? Math.max(1, this.kind.size) : 1);
    root.position.set(hunter.x + this.slip.x + this.room.x, hunter.y + high, hunter.z + this.slip.z + this.room.z);
    if (entry) { root.position.x += entry.out.x * entry.left; root.position.z += entry.out.z * entry.left; } else hunter.bane.fence?.(root.position, this.girth);
    root.rotation.set(0, hunter.turn, 0);
    this.ground();
    if (this.tip !== null && !this.limp && !this.kind.kneels) {
      // Faller fortere og fortere, og gir seg litt når det treffer bakken.
      const t = Math.min(1, this.tip / FALLS);
      const bump = this.tip > FALLS ? 0.07 * Math.exp(-(this.tip - FALLS) * 9) * Math.sin((this.tip - FALLS) * 22) : 0;
      const angle = 1.42 * (t * t) - bump;
      root.quaternion.premultiply(face.setFromAxisAngle(axis.set(this.tipWay.z, 0, -this.tipWay.x), angle));
      root.position.y += 0.22 * this.kind.size * Math.sin(angle);
      return;
    }
    // Får det støt, skjelver det.
    if (hunter.stun > 0 && this.shaking) root.position.x += Math.sin(this.time * 70) * 0.018;
  }

  // Legger skyggen på bakken under det, også i en bakke.
  ground() {
    const { shadow, hunter } = this;
    const { x, z } = this.root.position;
    const { bane } = hunter;
    const much = hunter.swimming || !this.figure.shown ? 0 : 1 - Math.min(1, (this.entry ? 0 : this.sunk) * 1.6);
    const wide = much > 0.05 ? 0.88 * this.kind.size * (0.6 + 0.4 * much) * (this.tip === null ? 1 : 1.35) : 0;
    const at = bane.groundAt?.(x, z) ?? 0;
    shadow.lay(x, Math.min(at, hunter.y + 0.02), z, wide, this.figure, bane.hills?.length ? (a, b) => bane.groundAt(a, b) : null);
  }

  // Om dagen ligger det nede i bakken. Når det blir natt, graver det seg opp. Svarer ja når det er oppe.
  dig(delta, night, eye, look) {
    if (this.away > 0) {
      this.away -= delta;
      if (this.away <= 0) this.comeBack(eye);
    }
    if (this.tip !== null) {
      const was = this.tip;
      this.tip += delta;
      const [falls, lies] = this.kind.kneels ?? [FALLS, LIES];
      if (!this.limp && was < falls && this.tip >= falls) this.onFall?.(this);
      if (this.tip < lies) {
        this.time += delta;
        this.slip.multiplyScalar(Math.exp(-12 * delta));
        this.sunk = 0.001;
        this.show();
        this.draw(eye, look);
        if (this.kind.kneels) this.figure.play('Fall', { once: true, fade: 0.12 });
        else if (!this.limp) this.figure.play('Stå', { speed: 0.15 });
        this.pose(delta, eye);
        return false;
      }
    }
    const down = night < 0.5 || this.away > 0;
    const before = this.sunk;
    // Ligger det nede, synker det sakte, og er borte så snart det er under.
    if (this.tip !== null) this.sunk = this.sunk > 0.3 ? 1 : this.sunk + delta * 0.16;
    else this.sunk = THREE.MathUtils.clamp(this.sunk + (down ? delta : -delta) / DIG, 0, 1);
    if (this.sunk === 0) return true;
    if (before === 1 && !down) this.voice.once('knurr', 1);
    if (this.sunk === 1) {
      for (const m of this.figure.meshes) m.visible = false;
      if (this.guard) this.guard.group.visible = false;
      return false;
    }
    this.time += delta;
    this.show();
    // Det rister seg løs, rykk for rykk.
    if (this.tip === null) {
      this.root.position.x += Math.sin(this.time * 31) * 0.02;
      this.root.rotation.z = Math.sin(this.time * 9) * 0.12 * this.sunk;
    }
    this.draw(eye, look);
    if (!this.limp && (this.tip === null || !this.kind.kneels)) this.figure.play('Stå', { speed: this.tip === null ? 2 : 0 });
    this.pose(delta, eye);
    return false;
  }

  // Svarer ja når det har tatt deg.
  hunt(delta, player, eye, look, night = 1) {
    this.hurt = Math.max(0, (this.hurt ?? 0) - delta * 5);
    if (this.entry && this.root.visible) { this.walkIn(delta, eye, look); return false; }
    if (!this.root.visible || !this.dig(delta, night, eye, look)) return false;
    const { hunter, figure } = this;
    this.time += delta;
    if (this.friendly > 0 && this.lure(delta, player)) { this.show(); this.draw(eye, look); figure.play('Vink'); this.pose(delta, eye); return false; }
    hunter.haste = rushOf(this);
    const caught = hunter.update(delta, player);
    // I et hopp eller under sanden. Blir det avbrutt, faller den på plass igjen.
    this.high = this.attack?.lift || this.high * Math.exp(-9 * delta);
    if (Math.abs(this.high) < 0.005) this.high = 0;
    this.opened = hunter.stun > 0 && !this.away ? Math.max(0, this.opened - delta) : 0;
    this.roar = Math.max(0, this.roar - delta);
    if (this.stall > 0) this.stall -= delta;
    else if (this.steps) this.stepBack(delta);
    else this.slip.multiplyScalar(Math.exp(-13 * delta));
    this.room.update(delta, hunter, this.kind.size, Math.hypot(player.x - hunter.x, player.z - hunter.z), Boolean(this.attack) || hunter.held || hunter.stun > 0 || hunter.swimming);
    this.show();
    this.draw(eye, look);
    if (hunter.stun > 0 && this.frozen) { this.figure.update(0, eye); this.bear(0); return false; } // tiden står stille
    // Akkurat idet du treffer.
    if (this.stall > 0) {
      if (this.blow) for (const [bone, was] of this.bent) bone.quaternion.copy(was);
      if (this.blow) this.bent.length = 0;
      this.figure.update(0, eye);
      this.wrench(delta);
      this.shiver();
      this.bear(0);
      return false;
    }
    if (this.steps && !hunter.swimming && !this.attack) {
      // Gangen går baklengs akkurat så fort som kroppen flytter seg, så føttene ikke glir. Den som har egne bein, tar stegene selv.
      if (figure.legs) figure.play('Stå', { speed: 0.3 });
      else figure.play('Gå', { speed: -this.steps.speed / (this.kind.stride ?? STRIDE).Gå / this.kind.size, fade: 0.08 });
    } else if (hunter.stun > 0) figure.play('Stå', { speed: 0.3 });
    else if (this.attack) figure.play(this.attack.clip, { once: !['Løp', 'Stå'].includes(this.attack.clip), fade: 0.12, speed: this.attack.done ? 1 : this.attack.pace });
    else if (hunter.swimming) {
      // En .blend-fil uten Svøm virker fortsatt. Da går det gjennom vannet.
      figure.play(figure.actions['Svøm'] ? 'Svøm' : 'Gå', { speed: Math.max(0.6, hunter.speed / STRIDE.Svøm), fade: 0.4 });
      this.beat('plask', hunter.state === 'jager' ? 0.8 : 0.4);
    } else if (hunter.speed < 0.2) figure.play('Stå');
    else {
      const name = hunter.state === 'lusker' ? 'Gå' : 'Løp';
      figure.play(name, { speed: hunter.speed / (this.kind.stride ?? STRIDE)[name] / this.kind.size });
      this.beat('tramp', name === 'Løp' ? 0.9 : 0.5);
    }
    this.pose(delta, eye);
    return caught;
  }

  // Den vinker til deg, helt til du er for nær, har slått den, eller den er lei av å vente. Så skriker den og løper. Svarer ja så lenge den later som.
  lure(delta, player) {
    const { hunter } = this;
    const [dx, dz] = [player.x - hunter.x, player.z - hunter.z];
    this.friendly -= delta;
    if (this.friendly > 0 && Math.hypot(dx, dz) > SNAPS && !(hunter.stun > 0) && !this.attack && this.health >= this.full) {
      hunter.turn = Math.atan2(dx, dz);
      hunter.speed = 0;
      return true;
    }
    this.friendly = 0;
    this.voice.once('hyl2', 1);
    return false;
  }

  // Monstre bak deg eller langt borte i tåka blir ikke tegnet. Da slipper brillene det arbeidet.
  draw(eye, look) {
    const { x, y, z } = this.root.position;
    const away = Math.hypot(x - eye.x, z - eye.z);
    const ahead = ((x - eye.x) * look.x + (y + 1 - eye.y) * look.y + (z - eye.z) * look.z) / (away || 1);
    const seen = away < 4 || (ahead > 0.2 && away < FAR);
    for (const m of this.figure.meshes) m.visible = seen && !m.userData.off && away < (SMALL[m.name] ?? FAR) * Math.max(1, this.kind.size);
  }

  // Skjoldet følger med.
  bear(delta) {
    this.guard?.update(delta, { root: this.root, bones: this.figure.bones, open: Boolean(this.attack?.locked) || this.opened > 0, shown: this.shield > 0 && this.tip === null && this.figure.shown });
  }

  // Står det åpent, siger det bakover med brystet fram og hodet til side.
  slump(delta) {
    this.lean += (((this.opened > 0 || this.roar > 0) && this.tip === null ? 1 : 0) - this.lean) * (1 - Math.exp(-9 * delta));
    if (this.lean < 0.01) return;
    const { Rygg, Bryst, Hode } = this.figure.bones;
    const sway = this.roar > 0 ? 0.05 * Math.sin(this.time * 31) : 0.12 * Math.sin(this.time * 3.1);
    for (const [bone, x, z] of [[Rygg, -0.34, sway], [Bryst, -0.2, sway], [Hode, -0.25, 0.3 + sway]]) {
      if (!bone) continue;
      this.keep(bone);
      bone.quaternion.multiply(turn.setFromAxisAngle(axis.set(1, 0, 0), x * this.lean)).multiply(turn.setFromAxisAngle(axis.set(0, 0, 1), z * this.lean));
    }
  }

  // Brystet og hodet kastes den veien slaget gikk, og vugger seg på plass.
  recoil(delta) {
    const ahead = THREE.MathUtils.clamp(this.jolt.ahead.step(delta), -0.5, 0.5);
    const aside = THREE.MathUtils.clamp(this.jolt.aside.step(delta), -0.5, 0.5);
    if (Math.abs(ahead) + Math.abs(aside) < 0.004) return;
    const { Rygg, Bryst, Hode } = this.figure.bones;
    for (const [bone, much] of [[Rygg, 0.45], [Bryst, 0.6], [Hode, 1.1]]) {
      if (!bone) continue;
      this.keep(bone);
      bone.quaternion.multiply(turn.setFromAxisAngle(axis.set(1, 0, 0), ahead * much)).multiply(turn.setFromAxisAngle(axis.set(0, 0, 1), -aside * much));
    }
  }

  // Husker hvordan knokkelen står før den bøyes ekstra.
  keep(bone) { if (bone && !this.bent.some(([b]) => b === bone)) this.bent.push([bone, bone.quaternion.clone()]); }

  // Bevegelsen, og rykkene i hodet som gjør at det aldri er helt til å stole på.
  pose(delta, eye) {
    this.move(delta, eye);
    this.features();
    hide(this);
    const { figure, root, kind, hunter } = this;
    this.shed.update(delta, { figure, root, eye, size: kind.size, turn: hunter.turn, busy: Boolean(this.attack) || hunter.state === 'jager', digging: this.sunk > 0.05 && this.sunk < 0.95 && this.tip === null && !this.entry && !hunter.swimming });
  }

  // Bevegelsene setter knoklene tilbake til vanlig størrelse for hvert bilde.
  features() {
    const { Hode, Kjeve } = this.figure.bones;
    const { head = 1, skull = PLAIN, jaw = PLAIN } = this.kind;
    if (Hode && Hode.scale.x > 0.01) Hode.scale.set(...skull).multiplyScalar(head);
    if (Kjeve) Kjeve.scale.set(...jaw);
  }

  move(delta, eye) {
    const { Hode } = this.figure.bones;
    if (this.limp) {
      if (this.blow && this.stall > 0) { this.stall -= delta; this.figure.update(0, eye); this.shiver(); return; } // det siste slaget: stille, og så faller det
      this.figure.update(delta, eye);
      this.limp.deep = DEEP * this.sunk;
      this.limp.update(delta);
      this.bear(delta);
      return;
    }
    // Det som ble bøyd sist, rettes ut først. Ellers bøyes det mer for hvert bilde når bevegelsen står stille.
    for (const [bone, was] of this.bent) bone.quaternion.copy(was);
    this.bent.length = 0;
    this.figure.update(delta, eye);
    if (this.stretched) { for (const side of 'LR') this.figure.bones[`Overarm${side}`]?.scale.setScalar(1); this.stretched = false; for (const o of this.figure.meshes) if (o.userData.home) o.position.copy(o.userData.home); }
    this.slump(delta);
    this.recoil(delta);
    this.wrench(delta);
    this.weight.update(delta, this.prey?.eye ?? eye, (bone) => this.keep(bone));
    if (this.attack && this.sunk === 0) { this.root.updateWorldMatrix(true, true); this.attack.swing(this.prey?.eye ?? eye); }
    this.weight.tuck(delta, this.prey?.eye ?? eye);
    this.bear(delta);
    spotOf(this, this.weak);
    if (!Hode) return;
    this.saw(delta);
    const t = this.time * 0.9;
    const jerk = Math.max(0, Math.sin(t) + Math.sin(t * 2.3) - 1.25) * 1.4;
    if (jerk > 0) Hode.quaternion.multiply(turn.setFromAxisAngle(axis.set(0, 0, 1), jerk * Math.sin(this.time * 19) * 0.35));
  }

  // Saga går sakte rundt til monsteret har sett deg. Da får den full fart.
  saw(delta, angry = false) {
    if (this.figure.chains) { this.rev(delta, angry); return; }
    const { Sag } = this.figure.bones;
    if (!Sag || !this.armed) return;
    const fast = angry || this.hunter.state === 'jager';
    this.spin = (this.spin ?? 0) + ((fast ? 34 : 5) - (this.spin ?? 0)) * Math.min(1, delta * 3);
    this.blade = ((this.blade ?? 0) + this.spin * delta) % (2 * Math.PI);
    Sag.quaternion.multiply(turn.setFromAxisAngle(axis.set(0, 1, 0), this.blade));
    this.whine = (this.whine ?? 0) - delta;
    if (this.whine > 0 || !this.root.visible || this.sunk > 0) return;
    this.whine = fast ? 1.5 : 4 + Math.random() * 5;
    this.voice.once('sag', fast ? 0.7 : 0.25, undefined, fast ? 1 : 0.6);
  }

  // Motorsagene. De går på tomgang med noen korte rykk i gassen, dure når det spurter, og hyler når det hogger. Mister det balansen, er de nær ved å stoppe.
  rev(delta, angry) {
    const { hunter, attack, time } = this;
    this.blip = (this.blip ?? 2) - delta;
    if (this.blip < -0.35) this.blip = 1.2 + 2.6 * Math.random();
    let gas = this.blip < 0 ? 0.55 : 0;
    if (hunter.state === 'jager' && hunter.speed > 0.4) gas = 0.6 + 0.15 * Math.sin(time * 5);
    if (attack) gas = attack.done || attack.time > attack.wind - 0.5 ? 1 : 0.55 + 0.45 * Math.max(0, Math.sin(attack.time * 11)); // tre rykk i gassen som varsel
    if (hunter.stun > 0 || this.opened > 0) gas = 0;
    if (angry) gas = 1;
    this.figure.chains.update(delta, gas);
    if (this.root.visible && this.sunk < 1 && !angry) this.voice.engine(this.figure.chains.gas);
  }

  // Én lyd hver gang en hånd treffer gulvet eller vannet: to ganger per runde i bevegelsen.
  beat(sound, volume) {
    const action = this.figure.now;
    const foot = Math.floor((action.time / action.getClip().duration) * 2);
    if (foot !== this.foot) { if (!(this.voice.far > 24)) this.voice.once(sound, volume); if (sound === 'tramp') { this.weight.step(volume); this.stepped = volume; } } // se stepOf i jaktspill.js
    this.foot = foot;
  }

  dispose() {
    this.voice.stop();
    this.guard?.dispose();
    this.shed.dispose();
    for (const f of Object.values(this.figures)) f.dispose();
    this.root.removeFromParent();
  }
}
