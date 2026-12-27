// En venn som er med over nett, vist med sin egen ape. Hodet og hendene er der vennen har dem, og resten av kroppen følger med som din egen.
import * as THREE from 'three';
import { mouthOf } from '../monstre/liv.js';
import { PlayerBody } from '../monstre/kropp.js';
import { APES, PALS } from '../monstre/valgt.js';
import { loadApes } from './ape.js';
import { HATS, fitHat, fluff, hang } from './hatter.js';
import { nameTag } from './medspillere.js';
import { live, wear } from './pynt-paa.js';
import { GOODS } from './varer.js';
import { NAMES } from './rom.js';

const DELAY = 160;         // millisekunder etter vennen vi viser den, så det alltid er noe å gå mot
const KEEP = 12;           // plasseringer vi husker
const JUMP = 2.5;          // flytter den seg lenger enn dette på en gang, er det en portal
const AWAY = 4000;         // millisekunder uten noe før vennen regnes som borte fra brillene
const TOO_CLOSE = 0.3;     // meter mellom hodene
const ABOVE = 0.42;        // så høyt over øynene er navnet
const FAR = 500;           // meter fra midten av kartet. Alt utenfor er tull
const WEARS = ['face', 'hands', 'buddy', 'suit'];

const [a, b] = [new THREE.Vector3(), new THREE.Vector3()];
const [turn, goal] = [new THREE.Quaternion(), new THREE.Quaternion()];
const fine = (list, n) => Array.isArray(list) && list.length === n && list.every((x) => Number.isFinite(x) && Math.abs(x) < FAR);

// Hvor du er. En modus med flere baner har én nøkkel for hver, så venner bare ser hverandre når de er på den samme.
export const placeOf = (bane) => bane.shared ?? (bane.duel ? `${bane.key}:${bane.duel.id}` : bane.key ?? null);

// Det en venn sier om hvordan den ser ut. Bare det som finnes i spillet, slipper gjennom.
export function lookOf(me) {
  const wears = {};
  for (const slot of WEARS) if (GOODS.some((g) => g.id === me?.wears?.[slot] && g.slot === slot)) wears[slot] = me.wears[slot];
  return { ape: [...APES, ...PALS].includes(me?.ape) ? me.ape : APES[0], hat: HATS.some((h) => h.kind === me?.hat) ? me.hat : null, legs: me?.legs === true, wears };
}

export class Guest {
  constructor(seat, name = NAMES[seat].name) {
    Object.assign(this, { seat, name, speaks: 0, snaps: [], off: null, body: null, map: null, shown: false, look: null, hands: {}, head: new THREE.Vector3(), forward: new THREE.Vector3(0, 0, -1), upward: new THREE.Vector3(0, 1, 0) });
    this.plate = nameTag(this.name, NAMES[seat].colour);
  }

  // Fikk vennen navnet fra kontoen sin?
  called(name) {
    if (name === this.name) return;
    const old = this.plate;
    this.name = name;
    this.plate = nameTag(name, NAMES[this.seat].colour);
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
    if (last && Math.hypot(m.h[0] - last.h[0], m.h[1] - last.h[1], m.h[2] - last.h[2]) > JUMP) { this.snaps.length = 0; this.body?.reset(); }
    this.snaps.push({ n: m.n, h: m.h, L: fine(m.l, 9) ? m.l : null, R: fine(m.r, 9) ? m.r : null, g: Number.isFinite(m.g) && Math.abs(m.g) < FAR ? m.g : null });
    if (this.snaps.length > KEEP) this.snaps.shift();
  }

  // Regner ut hvor hodet og hendene er akkurat nå.
  follow(now) {
    const { snaps } = this;
    const t = now - this.off - DELAY;
    let i = snaps.length - 1;
    while (i > 0 && snaps[i - 1].n > t) i--;
    const to = snaps[i];
    const from = snaps[i - 1] ?? to;
    const s = to === from ? 1 : THREE.MathUtils.clamp((t - from.n) / (to.n - from.n), 0, 1);
    this.head.fromArray(from.h).lerp(a.fromArray(to.h), s);
    turn.fromArray(from.h, 3).normalize().slerp(goal.fromArray(to.h, 3).normalize(), s);
    this.forward.set(0, 0, -1).applyQuaternion(turn);
    this.upward.set(0, 1, 0).applyQuaternion(turn);
    this.floor = to.g;
    this.hands = {};
    for (const side of ['L', 'R']) {
      const [p, q] = [from[side] ?? to[side], to[side]];
      if (!q) continue;
      const at = (k) => new THREE.Vector3().fromArray(p, k).lerp(b.fromArray(q, k), s);
      this.hands[side] = { position: at(0), direction: at(3).normalize(), up: at(6).normalize() };
    }
  }

  update(delta, now, game, me) {
    const here = this.snaps.length > 0 && this.map === placeOf(game.bane) && !this.hidden && !this.ghost;
    if (this.body && (this.light !== game.figureLight || this.dressed !== JSON.stringify(me))) this.undress();
    if (here && me && !this.body && !this.loading) this.build(game, me);
    this.shown = Boolean(here && this.body);
    // Kommer dere fram på det samme stedet, står dere inne i hverandre. Da vises vennen først når en av dere har flyttet seg.
    const inside = this.shown && this.head.distanceTo(game.head) < TOO_CLOSE;
    this.away = now - (this.heard ?? now) > AWAY;
    if (this.body) this.body.root.visible = this.shown && !inside;
    this.plate.visible = this.shown && !inside;
    if (!this.shown) return;
    this.follow(now);
    this.body.update(delta, { head: this.head, forward: this.forward, upward: this.upward, inVR: this.inVR, hands: this.hands, floor: this.inVR ? this.floor : null, eye: game.head });
    if (this.blades) this.blades.rotation.y += delta * 9;
    live(this.body, delta);
    // Munnen og skiltet viser hvem som snakker.
    this.body.figure.uniforms.uMood.value.w = this.speaks;
    this.plate.material.color.setScalar(this.speaks ? 1 : 0.72);
    const big = this.speaks ? 1.15 + 0.12 * this.speaks : 1;
    this.plate.scale.set(0.48 * big, 0.12 * big, 1);
    this.plate.position.set(this.head.x, this.head.y + ABOVE, this.head.z);
    this.plate.material.opacity = this.away ? 0.35 : 1;
  }

  async build(game, me) {
    this.loading = true;
    const { figureLight: light, bane } = game;
    const look = lookOf(me);
    try {
      const file = await loadApes(look.ape);
      if (this.gone || game.bane !== bane || game.figureLight !== light || !light) return;
      const body = new PlayerBody(file, light, { guest: true, legs: look.legs });
      body.figure.uniforms.uMouth.value = mouthOf(look.ape);
      const { figure } = body;
      if (look.hat) {
        // Hårtusten legges flatt bare på denne, ikke på de andre som er av samme slag.
        const own = new Map();
        for (const m of figure.meshes) {
          if (!own.has(m.geometry)) {
            const g = new THREE.BufferGeometry().setIndex(m.geometry.index);
            for (const [name, attribute] of Object.entries(m.geometry.attributes)) g.setAttribute(name, name === 'position' ? attribute.clone() : attribute);
            own.set(m.geometry, g);
          }
          m.geometry = own.get(m.geometry);
        }
        this.own = [...own.values()];
        const fit = fitHat(figure, body.root, figure.meshes.filter((m) => m.isSkinnedMesh));
        if (fit) this.hats = (look.hat === 'propeller' ? ['propeller', 'blades'] : [look.hat]).map((kind) => hang(kind, figure, fit));
        this.blades = this.hats?.[1] ?? null;
      }
      wear(body, look.wears, { head: true, hatted: Boolean(look.hat) });
      Object.assign(this, { body, light, dressed: JSON.stringify(me) });
      body.root.visible = false;
      game.scene.add(body.root, this.plate);
      game.cold = true; // gjøres klart litt om gangen, se ankomst.js
    } catch (error) {
      console.error(error);
      await new Promise((ok) => setTimeout(ok, 5000)); // prøver igjen, men ikke i hvert bilde
    } finally { this.loading = false; }
  }

  undress() {
    for (const m of this.hats ?? []) m.material.dispose();
    for (const g of this.own ?? []) { fluff(g); g.dispose(); }
    this.body?.root.removeFromParent();
    this.plate.removeFromParent();
    this.body?.dispose();
    this.body = this.hats = this.own = this.blades = null;
    this.shown = false;
  }

  dispose() {
    this.gone = true;
    this.undress();
    this.plate.material.map.dispose();
    this.plate.material.dispose();
  }
}
