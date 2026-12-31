// Det en sending har felles, samme hvor i spillet den går: mutasjonene, bananskallet, livet og reklamen, og kartet nettsiden tegner. Se tvganger.js og tvarena.js.
import * as THREE from 'three';
import { CELL, SIZE } from './bane.js';
import { number, short } from './fellesskap.js';
import * as look from './flater.js';
import { COATS, ENTRANCES, STRAINS } from './tvting.js';
import { Drops } from './vann.js';

export const LIVES = 5;                // flere liv enn dette får du ikke
const SLIPS = 0.7;                     // så nær midten av bananskallet må et monster gå

// Bananskallet: fire fliker rundt en stump.
let skin = null;
function peel(light) {
  skin ??= [look.join([0, 1, 2, 3].map((i) => new THREE.SphereGeometry(0.2, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.34, 0.2, 1.15).translate(0, 0.012, 0.17).rotateY((i * Math.PI) / 2 + 0.3))), new THREE.CylinderGeometry(0.018, 0.035, 0.12, 8).translate(0, 0.08, 0)];
  const root = new THREE.Group();
  root.add(new THREE.Mesh(skin[0], look.prop('#f2c21a', { shine: 0.35, light })), new THREE.Mesh(skin[1], look.prop('#6d4a14', { shine: 0.2, light })));
  return root;
}

export class Stage {
  constructor(show, chapter) {
    Object.assign(this, { show, chapter, game: show.game, bane: chapter.bane, age: 0, gifts: 0, peels: [], adverts: 0, painted: new Map(), upright: new Set() });
    this.group = new THREE.Group();
    (chapter.group ?? chapter.quest.group).add(this.group);
  }

  get kit() { return this.show.kit ?? {}; }
  get far() { return SIZE * CELL; } // så langt ut går stedene man kan peke på, i meter

  // Alle apene som er her: deg, og vennene over nett.
  get apes() { return [this.game.head, ...this.chapter.net.pals.map((p) => p.guest?.head).filter(Boolean)]; }

  // Alle monstrene her, også dem som hviler. Nummeret i lista er det samme hos alle på laget.
  get crowd() { return this.game.monsters; }
  // Så lenge blir et monster stående.
  daze(m, seconds) { m.hunter.stun = Math.max(m.hunter.stun, seconds); }
  dazed(m) { return m.hunter.stun > 0; }

  // Monstrene som er oppe.
  get awake() { return this.crowd.filter((m) => m.root.visible && !m.sunk && m.away <= 0); }

  // --- Det nettsiden og seertallet får ---

  get map() {
    const { bane } = this;
    const used = [...bane.floor.keys()].filter((i) => bane.floor[i]);
    const [xs, ys] = [used.map((i) => i % SIZE), used.map((i) => Math.floor(i / SIZE))];
    const [x0, y0, x1, y1] = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    const rows = (wide, high, f) => Array.from({ length: wide * high }, (_, i) => f(x0 + (i % wide), y0 + Math.floor(i / wide))).join('');
    const [w, h] = [x1 - x0 + 1, y1 - y0 + 1];
    const kept = bane.sealed; // portene som er nede akkurat nå, står i meldingen om hvordan det er
    const shut = new Set([...kept?.values() ?? []].map((e) => e.join()));
    const edge = (v) => (x, y) => (shut.has([v, x, y].join()) ? 0 : bane.edge(v, x, y));
    return {
      g: this.ground, e: this.floor, x0, y0, w, h, u: bane.exit ? [bane.exit.x, bane.exit.y] : null,
      f: rows(w, h, (x, y) => (bane.floorAt(x, y) ? 1 + bane.cornerAt(x, y) : 0)), // 0 er tomt, 1 er gulv, og 2 til 5 mangler et hjørne
      v: rows(w + 1, h, edge(true)), o: rows(w, h + 1, edge(false)),
    };
  }

  get foes() { return this.awake.map((m) => ({ id: this.crowd.indexOf(m), x: m.hunter.x, z: m.hunter.z, hunts: m.hunter.state === 'jager' && !m.prey?.mate && m.hunter.stun <= 0, hurt: m.hunter.stun > 0 && !(this.adverts > 0), pay: STRAINS[m.strain]?.pay ?? 1 })); }

  // --- Mutasjonene ---

  breed(m, strain) {
    Object.assign(m, { strain, bred: null });
    this.shapes(m);
    this.game.spark?.(new THREE.Vector3(m.hunter.x, 1.1, m.hunter.z), 16);
    m.voice?.once?.('uhyre', 0.9, undefined, STRAINS[strain].pitch);
  }

  // Legger mutasjonen oppå det monsteret er nå. Blir det noe annet, må det gjøres igjen.
  shapes(m) {
    const how = STRAINS[m.strain];
    if (!how || m.bred === m.kind) return;
    const { size, pitch } = m.kind;
    m.bred = m.kind = { ...m.kind, size: Math.max(size, Math.min(how.most, size * how.size)), choices: { ...m.kind.choices, reach: (m.kind.choices.reach ?? 0.9) * (how.more.reach ?? 1) } };
    if (how.size < 1) m.kind.size = size * how.size;
    m.kind.pitch = m.voice.pitch = pitch * how.pitch;
    m.aura = how.aura;
    m.harden(m.danger);
    m.shape();
  }

  // --- Pynten på monstrene. Den endrer bare fargen ---

  dress() {
    const { looks } = this.show;
    const coat = COATS.find((c) => c.k === looks.coat) ?? null;
    const { awake, painted } = this;
    for (const m of awake) {
      for (const { material } of m.figure?.meshes ?? []) {
        if (!material.color) continue;
        let p = painted.get(material);
        if (p && !material.color.equals(p.now)) p = null; // figuren har fått fargen sin på nytt
        if (!p && !coat) continue;
        if (!p) painted.set(material, (p = { was: material.color.clone(), now: material.color.clone(), k: null }));
        if (p.k === (coat?.k ?? null)) continue;
        p.k = coat?.k ?? null;
        material.color.copy(p.was);
        if (coat) material.color.setRGB(p.was.r * coat.tint[0], p.was.g * coat.tint[1], p.was.b * coat.tint[2]);
        p.now.copy(material.color);
      }
      if (!m.strain) m.aura = coat?.aura ?? null;
      if (!this.upright.has(m)) { this.upright.add(m); if (this.age > 0.5) this.enter(m); }
    }
    for (const m of this.upright) if (!awake.includes(m)) this.upright.delete(m);
  }

  // Det som spruter opp når et monster kommer inn.
  enter(m) {
    const how = ENTRANCES.find((e) => e.k === this.show.looks.entrance);
    if (!how) return;
    this.puff ??= new Drops(this.group, 80, [1, 1, 1], { lit: { value: 1 }, size: 0.05 });
    this.puff.points.material.uniforms.uTint.value.set(...how.tint);
    this.puff.burst(40, this.high(m.hunter.x, m.hunter.z), (d, i) => {
      const turn = i * 2.4;
      d.at.set(m.hunter.x + 0.5 * Math.cos(turn), d.floor + 0.2 + 0.03 * i, m.hunter.z + 0.5 * Math.sin(turn));
      d.speed.set(1.3 * Math.cos(turn), how.up * (0.6 + 0.4 * Math.random()), 1.3 * Math.sin(turn));
    });
  }

  undress() {
    for (const [material, p] of this.painted) if (material.color.equals(p.now)) material.color.copy(p.was);
    this.painted.clear();
    for (const m of this.crowd) if (!m.strain) m.aura = null;
    if (this.puff) { this.puff.points.removeFromParent(); this.puff.points.geometry.dispose(); this.puff.points.material.dispose(); this.puff = null; }
  }

  // --- Det som ligger på gulvet ---

  get piles() { return [[0, this.plates, 'alarm'], [1, this.peels, 'skall']].filter(([, list]) => list); }

  high(x, z) { return this.bane.groundAt?.(x, z) ?? this.bane.earth?.(x, z) ?? 0; } // hvor høyt bakken er

  put(k, x, z, much) {
    const l = this.game.world.light?.at?.(x, 0.3, z, 0, 0, 0);
    this.lay(this.peels, peel([0, 1, 2].map((c) => (l ? 0.25 + 0.9 * (l[c] + l[3 + c] + l[6 + c]) : 0.8))), x, z, much, 'bit'); // ute er det ingen lamper å spørre
  }

  lay(list, root, x, z, much, sound) {
    root.position.set(x, this.high(x, z), z);
    this.group.add(root);
    list.push({ x, z, much, root, age: 0 });
    this.game.sound?.from(sound, [x, root.position.y + 0.2, z], { level: 0.4, reach: 5 });
  }

  // Nettsiden viser også det spilleren ser. Der settes alt slik det er i brillene.
  get laid() { return this.piles.flatMap(([t, list]) => list.map((o) => [t, short(o.x), short(o.z)])); }
  copies(laid, strains) {
    for (const [t, list, k] of this.piles) {
      const there = laid.filter((o) => o[0] === t);
      for (const o of [...list]) if (!there.some(([, x, z]) => Math.hypot(o.x - x, o.z - z) < 0.3)) this.take(list, o);
      for (const [, x, z] of there) if (!list.some((o) => Math.hypot(o.x - x, o.z - z) < 0.3)) this.put(k, x, z, 1);
    }
    this.crowd.forEach((m, i) => { if (strains[i] && m.strain !== strains[i]) this.breed(m, strains[i]); });
  }

  take(list, o) { o.root.removeFromParent(); for (const m of o.root.children) m.material.dispose(); list.splice(list.indexOf(o), 1); }

  // Bare hos verten: har noen gått på noe?
  trod() {
    for (const o of this.peels) {
      const m = this.awake.find((b) => !this.dazed(b) && b.hunter.speed > 0.2 && Math.hypot(b.hunter.x - o.x, b.hunter.z - o.z) < SLIPS * Math.max(1, b.kind.size));
      if (m) return { t: 1, x: o.x, z: o.z, i: this.crowd.indexOf(m) };
    }
    return null;
  }

  sprung(d) {
    const { game, peels } = this;
    const o = peels.find((p) => Math.hypot(p.x - d.x, p.z - d.z) < 0.3);
    if (!o) return;
    this.take(peels, o);
    const m = this.crowd[Math.round(number(d.i, 0, 99))];
    if (m) { this.daze(m, o.much); m.shaking = true; }
    game.sound?.from('kroppsfall', [o.x, o.root.position.y + 0.4, o.z], { level: 1.1, rate: 0.9, reach: 7 });
    game.spark?.(new THREE.Vector3(o.x, o.root.position.y + 0.5, o.z), 14);
  }

  // --- Hjelpen ---

  life(d) {
    const { game } = this;
    this.gifts++;
    game.quest.addItem('liv', new THREE.Vector3(number(d.x, 0, SIZE * CELL), 0.55, number(d.z, 0, SIZE * CELL)));
    game.quest.items.at(-1).gift = true;
    game.sound?.once('ping');
    game.say('The TV boss dropped\nan extra life!', 3);
  }

  adbreak(d) {
    const { game } = this;
    this.adverts = number(d.l, 3, 10, 6);
    for (const m of this.awake) if (!m.twin) this.daze(m, this.adverts);
    game.sound?.once('ping');
    game.say('AD BREAK!\nThe monsters have to wait.', 3);
  }

  update(delta) {
    this.adverts = Math.max(0, this.adverts - delta);
    if (this.live) this.age += delta;
    for (const m of this.crowd) if (m.strain) this.shapes(m);
    for (const o of this.peels) o.age += delta;
    this.dress();
    this.puff?.fly(delta);
  }

  dispose() {
    this.gone = true;
    this.undress();
    for (const [, list] of this.piles) for (const o of [...list]) this.take(list, o);
    for (const m of this.crowd) if (m.strain) { m.strain = m.aura = m.bred = null; m.become(m.name); }
    this.group.removeFromParent();
  }
}
