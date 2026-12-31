// En venn som er med over nett, vist med sin egen ape. Hodet og hendene er der vennen har dem, og resten av kroppen følger med som din egen.
import * as THREE from 'three';
import { Disguise } from '../monstre/forkledning.js';
import { dropFigure, loadFigure } from '../monstre/figur.js';
import { Snug } from '../monstre/inntil.js';
import { PlayerBody } from '../monstre/kropp.js';
import { KINDS } from '../monstre/monster.js';
import { showPower } from '../monstre/monsterevner.js';
import { APES, PALS } from '../monstre/valgt.js';
import { loadApes } from './ape.js';
import { FIGURES } from './figurer.js';
import { lighten } from './flertall.js';
import { Sign, clap, known } from './gester.js';
import { HandTrail } from './haandspor.js';
import { Handful, unpack } from './ihaanden.js';
import { crest } from './hattemaal.js';
import { HATS, hatOff, putHat } from './hatter.js';
import { petOf } from './dyret.js';
import { nameTag, outlined } from './medspillere.js';
import { live, takeOff, wear } from './pynt-paa.js';
import { GOODS } from './varer.js';
import { NAMES } from './rom.js';
import { fitting, roleOf } from './stil.js';

const PACKED = 3;          // så mange tidligere plasseringer kan ligge i én melding
const DELAY = 160;         // millisekunder etter vennen vi viser den, så det alltid er noe å gå mot
const KEEP = 12;           // plasseringer vi husker
const JUMP = 2.5;          // flytter den seg lenger enn dette på en gang, er det en portal
const LINED = [4, 5];         // nærmere enn dette, i meter, har vennen strek rundt seg. Den blir borte litt lenger unna
const GONE = 20000;        // og så lenge før kroppen ikke lenger står der
const AWAY = 4000;         // millisekunder uten noe før vennen regnes som borte fra brillene
const TOO_CLOSE = 0.3;     // meter mellom hodene
const CLOSE = [0.9, 1.15];  // kommer en du ikke kjenner nærmere enn dette, er den gjennomsiktig til den er litt lenger unna igjen
const TUFTS = 0.45;        // så høyt over øynene går håret, og under det skal ikke rollen stå
const ABOVE = 0.42;        // så høyt over øynene er navnet
const FAR = 500;           // meter fra midten av kartet. Alt utenfor er tull
const FIRM = 12;           // så fort går armen mellom sin egen lengde og helt fram, per sekund
const GREETS = 0.4;        // meter fra hånden din. Da når armen helt fram, så dere treffer hverandre
const SHUT = 0.35;         // er forhenget mer åpent enn dette, er det ikke noe å gjemme seg bak
const WEARS = ['face', 'hands', 'buddy', 'suit', 'hat', 'trail', 'blade', 'medal'];

const [a, b] = [new THREE.Vector3(), new THREE.Vector3()];
const [turn, goal] = [new THREE.Quaternion(), new THREE.Quaternion()];
const fine = (list, n) => Array.isArray(list) && list.length === n && list.every((x) => Number.isFinite(x) && Math.abs(x) < FAR);

// Hvor du er. En modus med flere baner har én nøkkel for hver, så venner bare ser hverandre når de er på den samme.
export const placeOf = (bane) => bane.shared ?? (bane.duel ? `${bane.key}:${bane.duel.id}` : bane.key ?? null);

// Det en venn sier om hvordan den ser ut. Bare det som finnes i spillet, slipper gjennom.
export function lookOf(me) {
  const wears = {};
  for (const slot of WEARS) if (GOODS.some((g) => g.id === me?.wears?.[slot] && g.slot === slot)) wears[slot] = me.wears[slot];
  return { ape: [...APES, ...PALS].includes(me?.ape) ? me.ape : APES[0], hat: HATS.some((h) => h.kind === me?.hat) ? me.hat : null, legs: me?.legs === true, wears, style: fitting(me?.style), shine: [1, 2, 3].includes(me?.shine) ? me.shine : 1, owner: me?.owner === true, beast: FIGURES.find((f) => f.side === 'bad' && f.id === me?.beast)?.id ?? null, pet: petOf(me?.pet) };
}

export class Guest {
  constructor(seat, name = NAMES[seat].name) {
    Object.assign(this, { seat, name, speaks: 0, snaps: [], off: null, seen: true, turn: true, named: true, inked: true, less: 0, had: 0, body: null, map: null, shown: false, snug: new Snug(), look: null, role: null, hands: {}, firm: { L: 1, R: 1 }, holds: 3, facing: new THREE.Quaternion(), head: new THREE.Vector3(), forward: new THREE.Vector3(0, 0, -1), upward: new THREE.Vector3(0, 1, 0) });
    this.plate = nameTag(this.name, NAMES[seat].colour);
  }

  // Fikk vennen navnet fra kontoen sin, eller en ny rolle?
  called(name, role = this.role) {
    if (name === this.name && role === this.role) return;
    const old = this.plate;
    Object.assign(this, { name, role });
    this.plate = nameTag(name, NAMES[this.seat].colour, role);
    old.parent?.add(this.plate);
    old.removeFromParent();
    old.material.map.dispose();
    old.material.dispose();
  }

  get x() { return this.head.x; }
  get z() { return this.head.z; }

  // En ny plassering: n er vennens egen klokke, h hodet, l og r hendene, og g gulvet under.
  take(m, now) {
    if (!fine(m.h, 7) || !Number.isFinite(m.n)) return;
    const last = this.snaps.at(-1);
    if (last && m.n <= last.n) { if (last.n - m.n < 5000) return; this.snaps.length = 0; this.off = null; } // klokka begynte på nytt
    const off = now - m.n;
    // Den raskeste meldingen sier best hvor langt etter vi er. Klokkene kan gli litt fra hverandre.
    this.off = this.off === null || off < this.off ? off : this.off + 0.02 * (off - this.off);
    this.heard = now;
    this.map = typeof m.k === 'string' ? m.k : null;
    this.hidden = m.s === 2;
    this.inVR = m.v === 1;
    if (last && Math.hypot(m.h[0] - last.h[0], m.h[1] - last.h[1], m.h[2] - last.h[2]) > JUMP) { this.snaps.length = 0; this.body?.reset(); this.snug.reset(); }
    const all = [...(Array.isArray(m.q) ? m.q.slice(0, PACKED) : []), m].filter((p) => p && fine(p.h, 7) && Number.isFinite(p.n) && p.n <= m.n && m.n - p.n < 2000);
    for (const p of all) {
      if (this.snaps.length && p.n <= this.snaps.at(-1).n) continue;
      this.snaps.push({ n: p.n, h: p.h, L: fine(p.l, 9) ? p.l : null, R: fine(p.r, 9) ? p.r : null, g: Number.isFinite(p.g) && Math.abs(p.g) < FAR ? p.g : null, b: unpack(p.b), f: Number.isInteger(p.o) ? p.o : 3 }); // en gammel utgave sier ikke hva den holder i
    }
    this.span = m.n - all[0].n;
    while (this.snaps.length > KEEP) this.snaps.shift();
  }

  // Regner ut hvor hodet og hendene er akkurat nå.
  follow(now) {
    const { snaps } = this;
    // Kommer flere plasseringer samlet, må vi vise den litt senere. Det endres gradvis, så bevegelsen ikke hopper.
    const want = DELAY + (this.span ?? 0);
    const room = 0.4 * Math.max(0, now - (this.then ?? now));
    this.then = now;
    this.lag = this.lag === undefined ? want : this.lag + THREE.MathUtils.clamp(want - this.lag, -room, room);
    const t = now - this.off - this.lag;
    let i = snaps.length - 1;
    while (i > 0 && snaps[i - 1].n > t) i--;
    const to = snaps[i];
    const from = snaps[i - 1] ?? to;
    const s = to === from ? 1 : THREE.MathUtils.clamp((t - from.n) / (to.n - from.n), 0, 1);
    this.head.fromArray(from.h).lerp(a.fromArray(to.h), s);
    turn.fromArray(from.h, 3).normalize().slerp(goal.fromArray(to.h, 3).normalize(), s);
    this.facing.copy(turn);
    this.forward.set(0, 0, -1).applyQuaternion(turn);
    this.upward.set(0, 1, 0).applyQuaternion(turn);
    this.floor = to.g;
    this.between = [from.b, to.b, s];
    this.holds = to.f;
    this.hands = {};
    for (const side of ['L', 'R']) {
      const [p, q] = [from[side] ?? to[side], to[side]];
      if (!q) continue;
      const at = (k) => new THREE.Vector3().fromArray(p, k).lerp(b.fromArray(q, k), s);
      this.hands[side] = { position: at(0), direction: at(3).normalize(), up: at(6).normalize() };
    }
  }

  update(delta, now, game, me) {
    const here = this.snaps.length > 0 && this.map === placeOf(game.bane) && !this.hidden && !this.ghost && now - (this.heard ?? now) < GONE;
    if (this.body && (this.light !== game.figureLight || this.dressed !== JSON.stringify(me))) this.undress();
    if (here && me && !this.body && !this.loading) this.build(game, me);
    this.shown = Boolean(here && this.body);
    // Kommer dere fram på det samme stedet, står dere inne i hverandre. Da vises vennen først når en av dere har flyttet seg.
    const inside = this.shown && this.head.distanceTo(game.head) < TOO_CLOSE;
    this.away = now - (this.heard ?? now) > AWAY;
    if (this.body) this.body.root.visible = this.shown && !inside && !this.beast;
    if (this.beast && !(this.shown && !inside)) { this.beast.root.visible = this.beast.on = false; this.beast.rev(game.sound, { at: this.head }); }
    this.plate.visible = this.shown && !inside && this.named;
    if (!this.shown) { this.sign = null; this.trail?.update(delta, null); this.handful?.update(false); return; }
    this.follow(now);
    // Er det mange her, regnes ikke alle ut i hvert bilde, se flertall.js. Imens følger kroppen med dit hodet går.
    this.owed = Math.min(0.1, (this.owed ?? 0) + delta);
    if (!inside && (!this.seen || !this.turn) && !this.beast) {
      this.body.root.visible = this.seen;
      this.plate.visible = this.seen && this.named && !this.nookAt(game, this.head.x, this.head.z);
      this.handful.update(this.seen && !this.near && this.less < 2);
      if (this.seen && this.stood) { this.body.root.position.add(a.copy(this.head).sub(this.stood)); this.plate.position.add(a); }
      this.stood?.copy(this.head);
      return;
    }
    delta = this.owed;
    this.owed = 0;
    this.stood = (this.stood ?? new THREE.Vector3()).copy(this.head);
    if (this.less !== this.had) { this.had = this.less; lighten(this.body, this.less); }
    if (this.sign) this.signal(delta, game);
    if (this.grasp && !this.hands.R) this.hands.R = this.grasp; // en leke i lobbyen, se lekenett.js
    this.grasp = null;
    const open = this.walls(game);
    Snug.hands(this.hands, this.head, open);
    const head = this.snug.place(delta, this.head, open);
    if (this.inVR) this.steady(delta, game);
    const hands = this.handful.place(...this.between);
    this.body.update(delta, { head, forward: this.forward, upward: this.upward, inVR: this.inVR, hands, floor: this.inVR ? this.floor : null, eye: game.head });
    if (this.inVR) this.handful.shift(this.body.mirrored().moved); // armene er like lange som på figuren
    this.snug.settle(delta, this.body, this.head, open, { hide: Boolean(this.nookAt(game, this.head.x, this.head.z)), hat: Boolean(this.hats?.length ?? this.hats) });
    if (this.beast) {
      this.prowl(delta, game, !inside);
      this.beast.rev(game.sound, { at: this.head, walls: game.bane.wallsBetween?.(this.head.x, this.head.z, game.head.x, game.head.z, 3) ?? 0 });
    }
    if (this.blades) this.blades.rotation.y += delta * 9;
    live(this.body, delta);
    const lined = this.inked && this.less < 3 && this.head.distanceTo(game.head) < LINED[this.lined ? 1 : 0]; // på lang avstand ser du ikke streken, og den er halve tyngden
    if (lined !== this.lined) { this.lined = lined; if (this.body.joined) this.body.joined.ink(lined); else { this.pens ??= { chimp: this.body }; outlined(this.pens, lined); } }
    // Munnen og skiltet viser hvem som snakker.
    this.body.figure.uniforms.uMood.value.w = this.speaks;
    this.plate.material.color.setScalar(this.speaks ? 1 : 0.72);
    const big = this.speaks ? 1.15 + 0.12 * this.speaks : 1;
    this.plate.scale.set(0.48 * big, 0.12 * this.plate.userData.tall * big, 1);
    this.plate.position.set(this.head.x, this.head.y + ABOVE + 0.13 * (this.plate.userData.tall - 1) + 0.3 * Math.max(0, (this.body.headed ?? 1) - 1), this.head.z);
    this.plate.position.y = Math.max(this.plate.position.y, this.head.y + Math.max(crest(this.body), this.role ? TUFTS : 0) + 0.03 + this.plate.scale.y / 2); // over hatten og håret
    if (this.shy) {
      this.near = Math.hypot(this.head.x - game.head.x, this.head.z - game.head.z) < CLOSE[this.near ? 1 : 0];
      this.body.ghost(this.near);
      if (this.beast && this.near) this.beast.root.visible = false;
    }
    if (this.beast) this.plate.position.y = Math.max(this.plate.position.y, this.beast.root.position.y + this.beast.tall + 0.2);
    if (this.nookAt(game, this.head.x, this.head.z)) this.plate.visible = false; // navnet skal ikke røpe den som gjemmer seg
    this.plate.material.opacity = this.away ? 0.35 : 1;
    this.handful.update(!inside && !this.near && this.less < 2 && !this.nookAt(game, this.head.x, this.head.z));
    // Sporet etter hendene, fra butikken. Det skal ikke røpe den som gjemmer seg.
    this.trail?.update(delta, this.wears.trail, this.body.figure.bones, inside || !this.body.root.visible || this.near || Boolean(this.nookAt(game, this.head.x, this.head.z)));
  }

  // Holder hånden i noe, eller er den ved din, når armen helt fram. Ellers er den ikke lenger enn på figuren.
  steady(delta, game) {
    const mine = game.inVR ? Object.values(game.hands()) : [];
    for (const [i, side] of ['L', 'R'].entries()) {
      const hand = this.hands[side];
      if (!hand) continue;
      const goal = this.holds & (1 << i) || mine.some((h) => h.position.distanceTo(hand.position) < GREETS) ? 1 : 0;
      this.firm[side] += (goal - this.firm[side]) * (1 - Math.exp(-FIRM * delta));
      hand.firm = this.firm[side];
    }
  }

  // Vennen spiller på skjerm og gjør en gest. Alt annet enn navnene vi kjenner, stopper den som er i gang.
  gesture(id) { if (known(id)) this.sign = new Sign(id); else this.sign?.stop(); }

  signal(delta, game) {
    if (!this.inVR) this.hands = this.sign.hands(delta, this.head, this.forward, (id) => clap(game, id, this.head));
    if (this.inVR || this.sign.over) this.sign = null;
  }

  // Forhenget vennen er bak, i Be the monster.
  nookAt(game, x, z) { return game.quest?.chapter?.curtains?.at?.(x, z) ?? null; }

  // Svarer på om det er fritt fra vennen til et sted, uten vegg, forheng eller møbel imellom.
  walls(game) {
    const { bane } = game;
    const { x: hx, z: hz } = this.head;
    const mine = this.nookAt(game, hx, hz);
    const y = this.head.y - (this.body.height * this.body.small) + 0.4;
    return (x, z) => {
      if (bane.wallsBetween?.(hx, hz, x, z) || (bane.isInside && !bane.isInside(x, z))) return false;
      const there = this.nookAt(game, x, z);
      if (there !== mine && [there, mine].some((c) => c && !c.torn && c.open < SHUT)) return false;
      return !bane.furniture?.touches?.(x, y, z, 0);
    };
  }

  // Vennen er et monster. Armene følger hendene, og kroppen står på bakken og løftes når den hopper.
  prowl(delta, game, on) {
    const { head, body, beast } = this;
    const base = game.floorAt(head.x, head.z);
    const high = head.y - base;
    this.tall = this.tall === undefined || Math.abs(high - this.tall) > 3 ? high : this.tall + (high - this.tall) * Math.min(1, delta * (high < this.tall ? 2 : 0.4));
    const hands = { ...this.hands };
    const signs = Object.entries(hands).filter(([, h]) => h.on < 1);
    // En som spiller på skjerm, har ingen hender å sende. Da er de der hendene på apen er.
    for (const side of ['L', 'R']) if (!hands[side]) {
      const at = (name) => body.figure.bones[`${name}${side}`].getWorldPosition(new THREE.Vector3());
      const position = at('Hånd');
      hands[side] = { position, direction: position.clone().sub(at('Underarm')).normalize() };
    }
    for (const [side, h] of signs) h.position.lerpVectors(body.figure.bones[`Hånd${side}`].getWorldPosition(a), h.position, h.on); // på vei opp eller ned
    beast.appear(delta, { me: body, head, forward: this.forward, hands, floor: base + Math.max(0, high - this.tall - 0.12), eye: game.head, on });
  }

  // Den bruker evnen sin.
  uses(game, told) {
    if (told === `${this.kind}!`) { this.beast?.bite(); return; } // sagene til vennen traff noe
    const slot = String(told).endsWith('+') ? 1 : 0; // den andre evnen har et pluss bak
    const kind = slot ? told.slice(0, -1) : told;
    if (!this.shown || !this.beast || kind !== this.kind || !game.running) return;
    const { head, forward } = this;
    showPower(game, kind, { head, forward, body: this.beast, slot });
  }

  async build(game, me) {
    this.loading = true;
    const { figureLight: light, bane } = game;
    const look = lookOf(me);
    try {
      const path = look.beast && game.costumeOf(look.beast);
      const [file, beast] = await Promise.all([loadApes(look.ape), path ? loadFigure(path) : null]);
      if (this.gone || game.bane !== bane || game.figureLight !== light || !light) return;
      const body = new PlayerBody(file, light, { guest: true, legs: look.legs, ape: look.ape });
      const { figure } = body;
      Object.assign(this, putHat(figure, body.root, look.hat));
      this.called(this.name, look.owner ? 'OWNER' : roleOf(look.style));
      wear(body, { ...look.wears, style: look.style, shine: look.shine }, { head: true, hatted: Boolean(look.hat) });
      Object.assign(this, { body, light, look, dressed: JSON.stringify(me), wears: look.wears, trail: look.wears.trail ? new HandTrail(game.scene) : null, handful: new Handful(this, game.scene) });
      if (beast) {
        Object.assign(this, { beast: new Disguise(beast, KINDS[look.beast] ?? {}, light, look.beast), kind: look.beast, path, tall: undefined });
        game.scene.add(this.beast.root);
        this.scene = game.scene;
      }
      if ((game.together?.guests?.size ?? 0) > 3) lighten(body, 0); // skal den tegnes lettere siden, lages formen nå
      body.root.visible = false;
      game.scene.add(body.root, this.plate);
      game.cold = true; // gjøres klart litt om gangen, se ankomst.js
    } catch (error) {
      console.error(error);
      await new Promise((ok) => setTimeout(ok, 5000)); // prøver igjen, men ikke i hvert bilde
    } finally { this.loading = false; }
  }

  undress() {
    this.pens = this.stood = null;
    this.had = 0;
    this.lined = true;
    hatOff(this);
    if (this.body) takeOff(this.body);
    if (this.beast) {
      this.beast.root.removeFromParent();
      this.beast.dispose();
      dropFigure(this.path, this.scene); // de er tunge, så bare de som er i bruk blir liggende
      this.beast = null;
    }
    this.trail?.dispose();
    this.trail = null;
    this.handful?.dispose();
    this.handful = null;
    if (this.body?.joined) this.body.joined.dispose();
    this.body?.root.removeFromParent();
    this.plate.removeFromParent();
    this.body?.dispose();
    this.body = this.hats = this.blades = this.figure = null;
    this.shown = false;
  }

  dispose() {
    this.gone = true;
    this.undress();
    this.plate.material.map.dispose();
    this.plate.material.dispose();
  }
}
