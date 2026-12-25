// Ett monster i rommet: figuren, hjernen og stemmen hører sammen her.
import * as THREE from 'three';
import { Figure } from './figur.js';
import { CHOICES, Hunter } from './jeger.js';
import { Voice } from './stemme.js';

// Slagene av monstre. De er bygget av samme figur, men er ulike å møte.
// Hvert slag har sin egen figur fra Blender, med samme skjelett og bevegelser.
export const KINDS = {
  // health er hvor mange slag med sverdet de tåler.
  vanlig: { size: 1, pitch: 1, health: 2, choices: {} },
  // Fort og hører godt, men ser dårlig.
  liten: { health: 1, size: 0.72, head: 1.2, pitch: 1.4, choices: { walk: 1.5, chase: 1.95, sight: 9, hearing: 8, reach: 0.8 } },
  // Tregt, men ser deg på langt hold og gir seg ikke.
  stor: { health: 2, size: 1.28, head: 0.92, pitch: 0.7, choices: { walk: 1.0, chase: 1.45, sight: 15, memory: 6, reach: 1.2 } },
  // Martins monster 2: tentakel ut av halsen, løst hode og robotarm med sag. Du hører saga før du ser det.
  sag: { size: 1.05, pitch: 0.8, health: 2, saw: true, choices: { walk: 1.2, chase: 1.75, hearing: 7, reach: 1.15 } },
  // Disse kommer i arenaen og på romskipet.
  kriger: { health: 2, size: 1.12, head: 0.95, pitch: 0.85, choices: { walk: 1.5, chase: 1.85, reach: 1.0 } },
  // Minibossen i arenaen: et stort monster 2 med blaster. Den er redd kulene sine når de kommer i retur.
  miniboss: { health: 12, size: 1.6, figure: 'sag', pitch: 0.55, saw: true, shoots: true, choices: { walk: 1.3, chase: 1.25, sight: 30, memory: 30, reach: 1.5 } },
  // Lite og lavt, og det raskeste av dem. Ett slag er nok.
  kryper: { health: 1, size: 0.85, low: 0.72, head: 1.1, pitch: 1.6, choices: { walk: 1.7, chase: 2.15, hearing: 8, reach: 0.8 } },
  // Kledd i bein. armour er hvor mange slag panseret tåler før det ryker og du kommer til.
  hornet: { health: 2, armour: 1, size: 1.2, head: 0.95, pitch: 0.6, choices: { walk: 1.1, chase: 1.65, reach: 1.1 } },
  // Holder avstand og spytter. Slå spyttet tilbake, eller gå bort til det.
  spytter: { health: 2, size: 1.0, pitch: 1.15, shoots: true, spits: true, choices: { walk: 1.2, chase: 1.6, sight: 20, reach: 1.0 } },
  kjempe: { health: 4, size: 1.75, head: 0.8, pitch: 0.5, choices: { walk: 1.2, chase: 1.4, sight: 20, memory: 8, reach: 1.45 } },
};
const STRIDE = { Gå: 1.2, Løp: 3.0, Svøm: 1.0 }; // farten bevegelsene er laget for
const DEEP = 2.3;  // så langt ned i bakken det ligger om dagen, i meter
const DIG = 3.2;   // sekunder det bruker på å grave seg opp
export const TORCH = 0.45; // så mye lyser du på det når det er nær
const FAR = 30; // lenger unna enn dette ser du det ikke
const turn = new THREE.Quaternion();
const axis = new THREE.Vector3();

export class Monster {
  // files er figurene det kan bli til, ett slag i hver.
  constructor(files, light, bane, sound, context, { kind = 'vanlig', home = null, unmarked = false, danger = 0, moves = null } = {}) {
    this.moves = moves;
    this.danger = danger;
    this.root = new THREE.Group();
    // Alle lages med en gang, så det ikke hakker når det blir et annet slag midt i kampen.
    this.light = light;
    this.figures = {};
    for (const [name, file] of Object.entries(files)) this.learn(name, file);
    this.hunter = new Hunter(bane, { ...CHOICES, unmarked }, home);
    this.voice = new Voice(context, bane, sound);
    this.become(kind);
    this.foot = 0;
    this.sunk = 0; // 1 er nede i bakken, 0 er oppe
    this.away = 0; // sekunder det holder seg nede etter at du har slått det
    this.time = Math.random() * 100;
  }

  // Ett slag til det kan bli.
  learn(name, file) {
    if (this.figures[name]) return;
    const figure = new Figure(file, this.light, { own: true, wet: 1 });
    figure.spot = this.root.position;
    if (this.moves) {
      const [common, saw] = this.moves;
      figure.teach(name === 'sag' ? saw : common);
      if (name === 'kriger') figure.carry(common.scene.getObjectByName('Spyd'));
    }
    figure.uniforms.uTorch.value = TORCH;
    // De som ikke vises, trenger ikke regnes ut.
    const { updateMatrixWorld } = figure.root;
    figure.root.updateMatrixWorld = function (force) { if (this.visible) updateMatrixWorld.call(this, force); };
    figure.root.visible = false;
    this.root.add(figure.root);
    this.figures[name] = figure;
  }

  // Blir et annet slag monster.
  become(kind) {
    this.name = kind;
    this.kind = KINDS[kind] ?? KINDS.vanlig;
    this.voice.pitch = this.kind.pitch;
    this.figure = this.figures[this.kind.figure ?? kind] ?? this.figures.vanlig;
    for (const f of Object.values(this.figures)) f.root.visible = f === this.figure;
    this.reload = 3;
    this.figure.uniforms.uCut.value = 0;
    this.heal();
    this.harden(this.danger);
    this.shape();
  }

  heal() {
    this.health = this.kind.health;
    this.armour = this.kind.armour ?? 0;
    for (const m of this.figure.meshes) if (m.name === 'Panser') m.material.visible = this.armour > 0;
  }

  // Jo farligere det er her, fra 0 til 1, jo fortere, våknere og mer utholdende er de.
  harden(more) {
    this.danger = more;
    const c = Object.assign(this.hunter.choices, CHOICES, this.kind.choices, { unmarked: this.hunter.choices.unmarked });
    c.walk *= 1 + 0.4 * more;
    c.chase *= 1 + 0.3 * more;
    c.sight *= 1 + 0.6 * more;
    c.stamina *= 1 + 2 * more;
    c.breath /= 1 + 2 * more;
  }

  // Et slag med sverdet. Svarer ja når det har fått nok.
  strike(x, z, power, force = 1, dizzy = this.kind.shoots && !this.kind.spits ? 0.45 : 1) {
    if (this.armour > 0) {
      // Panseret tar støyten. Et stort skudd sprenger det med en gang.
      this.armour -= force > 2 ? 9 : force < 1 ? 0.5 : 1;
      this.shaking = true;
      this.hunter.knock(x, z, this.armour > 0 ? 0.5 : 1.6);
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
    this.health -= (1 + power * 0.5) * force;
    this.hunter.knock(x, z, (1.4 + 0.5 * power) * dizzy);
    this.hunter.stun = Math.max(this.hunter.stun, (0.7 + 0.15 * power) * dizzy);
    this.shaking = true;
    return this.health <= 0;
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
    this.away = 0;
    this.sunk = 1;
    this.root.visible = true;
    this.show();
  }

  shape() {
    const { size, low = 1 } = this.kind;
    this.root.scale.set(size, size * low, size);
  }

  // Tilbake til plassen sin, med litt fred til spilleren.
  restart(x, z, night = 1) {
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

  show() {
    const { hunter, root } = this;
    root.position.set(hunter.x, hunter.y - DEEP * this.sunk, hunter.z);
    root.rotation.set(0, hunter.turn, 0);
    // Får det støt, skjelver det.
    if (hunter.stun > 0 && this.shaking) root.position.x += Math.sin(this.time * 70) * 0.018;
  }

  // Om dagen ligger det nede i bakken. Når det blir natt, graver det seg opp. Svarer ja når det er oppe.
  dig(delta, night, eye, look) {
    if (this.away > 0) {
      this.away -= delta;
      if (this.away <= 0) this.comeBack(eye);
    }
    const down = night < 0.5 || this.away > 0;
    const before = this.sunk;
    this.sunk = THREE.MathUtils.clamp(this.sunk + (down ? delta : -delta) / DIG, 0, 1);
    if (this.sunk === 0) return true;
    if (before === 1 && !down) this.voice.once('knurr', 1);
    if (this.sunk === 1) {
      for (const m of this.figure.meshes) m.visible = false;
      return false;
    }
    this.time += delta;
    this.show();
    // Det rister seg løs, rykk for rykk.
    this.root.position.x += Math.sin(this.time * 31) * 0.02;
    this.root.rotation.z = Math.sin(this.time * 9) * 0.12 * this.sunk;
    this.draw(eye, look);
    this.figure.play('Stå', { speed: 2 });
    this.pose(delta, eye);
    return false;
  }

  // Svarer ja når det har tatt deg.
  hunt(delta, player, eye, look, night = 1) {
    if (!this.root.visible || !this.dig(delta, night, eye, look)) return false;
    const { hunter, figure } = this;
    this.time += delta;
    const caught = hunter.update(delta, player);
    this.show();
    this.draw(eye, look);
    if (hunter.stun > 0 && this.frozen) { this.figure.update(0, eye); return false; } // tiden står stille
    if (hunter.stun > 0) figure.play('Stå', { speed: 0.3 });
    else if (this.attack) figure.play(this.attack.clip, { once: !['Løp', 'Stå'].includes(this.attack.clip), fade: 0.12, speed: this.attack.done ? 1 : this.attack.pace });
    else if (hunter.swimming) {
      // En .blend-fil uten Svøm virker fortsatt. Da går det gjennom vannet.
      figure.play(figure.actions['Svøm'] ? 'Svøm' : 'Gå', { speed: Math.max(0.6, hunter.speed / STRIDE.Svøm), fade: 0.4 });
      this.beat('plask', hunter.state === 'jager' ? 0.8 : 0.4);
    } else if (hunter.speed < 0.2) figure.play('Stå');
    else {
      const name = hunter.state === 'lusker' ? 'Gå' : 'Løp';
      figure.play(name, { speed: hunter.speed / STRIDE[name] / this.kind.size });
      this.beat('tramp', name === 'Løp' ? 0.9 : 0.5);
    }
    this.pose(delta, eye);
    return caught;
  }

  // Monstre bak deg eller langt borte i tåka blir ikke tegnet. Da slipper brillene det arbeidet.
  draw(eye, look) {
    const { x, y, z } = this.root.position;
    const away = Math.hypot(x - eye.x, z - eye.z);
    const ahead = ((x - eye.x) * look.x + (y + 1 - eye.y) * look.y + (z - eye.z) * look.z) / (away || 1);
    const seen = away < 4 || (ahead > 0.2 && away < FAR);
    for (const m of this.figure.meshes) m.visible = seen;
  }

  // Bevegelsen, og rykkene i hodet som gjør at det aldri er helt til å stole på.
  pose(delta, eye) {
    const { Hode } = this.figure.bones;
    this.figure.update(delta, eye);
    if (!Hode) return;
    this.saw(delta);
    if (this.kind.head) Hode.scale.setScalar(this.kind.head);
    const t = this.time * 0.9;
    const jerk = Math.max(0, Math.sin(t) + Math.sin(t * 2.3) - 1.25) * 1.4;
    if (jerk > 0) Hode.quaternion.multiply(turn.setFromAxisAngle(axis.set(0, 0, 1), jerk * Math.sin(this.time * 19) * 0.35));
  }

  // Saga går sakte rundt til monsteret har sett deg. Da får den full fart.
  saw(delta, angry = false) {
    const { Sag } = this.figure.bones;
    if (!Sag) return;
    const fast = angry || this.hunter.state === 'jager';
    this.spin = (this.spin ?? 0) + ((fast ? 34 : 5) - (this.spin ?? 0)) * Math.min(1, delta * 3);
    this.blade = ((this.blade ?? 0) + this.spin * delta) % (2 * Math.PI);
    Sag.quaternion.multiply(turn.setFromAxisAngle(axis.set(0, 1, 0), this.blade));
    this.whine = (this.whine ?? 0) - delta;
    if (this.whine > 0 || !this.root.visible || this.sunk > 0) return;
    this.whine = fast ? 1.5 : 4 + Math.random() * 5;
    this.voice.once('sag', fast ? 0.7 : 0.25, undefined, fast ? 1 : 0.6);
  }

  // Én lyd hver gang en hånd treffer gulvet eller vannet: to ganger per runde i bevegelsen.
  beat(sound, volume) {
    const action = this.figure.now;
    const foot = Math.floor((action.time / action.getClip().duration) * 2);
    if (foot !== this.foot) this.voice.once(sound, volume);
    this.foot = foot;
  }

  dispose() {
    this.voice.stop();
    for (const f of Object.values(this.figures)) f.dispose();
    this.root.removeFromParent();
  }
}
