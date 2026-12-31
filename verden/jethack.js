// Slutten av jakten: spaken ved hylla med beina, og laptopen Pip hacker romjageren med mens dere holder kopiene av Bo unna.
// Spaken tar strømmen fra glassene og gir den til døra. Peder 30.12.2026: Pip hacker flyet, og dere holder kopiene unna så lenge.
import * as THREE from 'three';
import * as look from './flater.js';
import { Laptop } from './laptop.js';
import { ON, DIM, blank, write } from './teknikk.js';

const mix = THREE.MathUtils.lerp;
const [W, H] = [512, 356];

// ---- Spaken ----

export const LEVER = { x: 10.55, z: 43.92, y: 0.5 }; // mellom hylla og døra, lavt nok for en som går på hendene
const [GRIP, PULL] = [0.36, 0.4];  // så nær håndtaket må hånden være, og så langt må den ned, i meter
const NEAR = 2;                    // så nær må du stå på skjermen
const AMBER = '#ffb02e';

export class JetLever {
  constructor(parent) {
    Object.assign(this, { value: 0, done: false, held: null, group: new THREE.Group(), time: 0 });
    const { x, y, z } = LEVER;
    this.group.position.set(x, 0, z);
    this.group.rotation.y = Math.PI / 2 - 0.35; // snudd mot rommet
    this.steel = look.prop('#5b666b', { light: [0.5, 0.56, 0.6], shine: 0.8 });
    this.dark = look.prop('#23292c', { light: [0.4, 0.45, 0.48], shine: 0.5 });
    this.red = look.prop('#c0361f', { light: [0.8, 0.6, 0.5], shine: 0.7 });
    this.lamp = look.prop(AMBER, { glow: 1.3 });
    const box = (w, h, d, a, b, c, lean = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (lean) g.rotateX(lean); return g.translate(a, b, c); };
    const put = (parts, material, to = this.group) => { const m = new THREE.Mesh(look.join(parts.map((g) => (g.index ? g : (g.setIndex([...Array(g.attributes.position.count).keys()]), g)))), material); to.add(m); return m; };
    // Stativet med en skrå plate, to kinn rundt spaken, og en tykk kabel mot døra.
    put([box(0.34, 0.07, 0.3, 0, 0.035, 0), box(0.2, y - 0.1, 0.16, 0, y / 2, -0.02), box(0.36, 0.05, 0.32, 0, y, 0, 0.2), ...[-1, 1].map((s) => new THREE.CylinderGeometry(0.075, 0.075, 0.03, 18).rotateZ(Math.PI / 2).translate(s * 0.055, y + 0.05, 0))], this.steel);
    put([box(0.055, 0.02, 0.24, 0, y + 0.03, 0.02, 0.2), new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.05, 0.25, -0.1], [0.3, 0.06, -0.22], [0.62, 0.04, -0.12], [0.85, 0.04, -0.3]].map((p) => new THREE.Vector3(...p))), 18, 0.026, 7),
      ...[-1, 1].flatMap((s) => [-1, 1].map((k) => new THREE.CylinderGeometry(0.014, 0.014, 0.02, 8).translate(s * 0.15, y + 0.035 - k * 0.022, k * 0.11)))], this.dark);
    this.glow = put([-1, 1].map((s) => box(0.03, 0.012, 0.2, s * 0.115, y + 0.028, 0.004, 0.2)), this.lamp);
    this.arm = new THREE.Group();
    this.arm.position.set(0, y + 0.05, 0);
    put([new THREE.CylinderGeometry(0.014, 0.018, 0.32, 10).translate(0, 0.16, 0), new THREE.SphereGeometry(0.034, 12, 8)], this.steel, this.arm);
    put([new THREE.CapsuleGeometry(0.032, 0.16, 5, 12).rotateZ(Math.PI / 2).translate(0, 0.34, 0)], this.red, this.arm);
    this.group.add(this.arm);
    parent.add(this.group);
    this.show();
  }

  get grip() { return this.arm.localToWorld(new THREE.Vector3(0, 0.34, 0)); }

  show() { this.arm.rotation.x = mix(-0.5, 1.15, this.value); }

  reset() { Object.assign(this, { value: 0, done: false, held: null }); this.lamp.uniforms.uColour.value.set(AMBER); this.show(); }

  // Svarer sant i det den er dratt helt ned.
  update(delta, game) {
    this.time += delta;
    if (this.done) return false;
    this.lamp.uniforms.uColour.value.set(AMBER).multiplyScalar(0.65 + 0.35 * Math.sin(this.time * 5));
    const { grip } = this;
    let pulled = false;
    if (game.inVR) {
      for (const [side, h] of Object.entries(game.hands())) {
        if (!h) continue;
        const gap = h.position.distanceTo(grip);
        if (this.held === side ? gap > 0.8 : gap > GRIP || this.held) { if (this.held === side) this.held = null; continue; }
        if (this.held !== side) { this.held = side; this.from = h.position.y + this.value * PULL; game.shudder(0.4, 40, side); }
        const want = (this.from - h.position.y) / PULL;
        if (want < this.value) this.from = h.position.y + this.value * PULL;
        this.value = mix(this.value, Math.min(1, Math.max(want, this.value)), 1 - Math.exp(-16 * delta));
        pulled = true;
      }
    } else if (Math.hypot(grip.x - game.head.x, grip.z - game.head.z) < NEAR) {
      const seen = grip.clone().sub(game.head).normalize().dot(game.forward) > 0.6;
      if (game.keys.has('Space') || game.keys.has('KeyE') || game.keys.has('Enter') || (game.mouseDown && seen)) { this.value += delta / 0.45; pulled = true; }
    }
    if (!pulled) this.value = Math.max(0, this.value - 0.8 * delta);
    const tooth = Math.floor(this.value * 7);
    if (tooth > (this.tooth ?? 0)) { game.shudder?.(0.3 + 0.4 * this.value, 30, this.held ?? undefined); game.sound.from('spak', grip.toArray(), { level: 0.5, rate: 1.5, reach: 2 }); }
    this.tooth = tooth;
    if (this.value >= 0.82) this.value = 1;
    this.show();
    if (this.value < 1) return false;
    this.done = true;
    this.lamp.uniforms.uColour.value.set('#5dff9a');
    game.shudder?.(1, 220);
    game.sound.from('stalbrak', grip.toArray(), { level: 1.1, reach: 5 });
    return true;
  }

  dispose() {
    this.group.traverse((o) => o.geometry?.dispose());
    for (const m of [this.steel, this.dark, this.red, this.lamp]) m.dispose();
    this.group.removeFromParent();
  }
}

// ---- Laptopen ved jageren ----

export const RIG = { x: 6.9, z: 52.3, y: 0.54 };                    // der den står, ved nesa på jageren
export const DESK = { x: RIG.x + 0.05, z: RIG.z + 0.62 };           // og der Pip står
const PARTS = ['DOOR', 'FUEL', 'FLY'];

export class JetHack {
  constructor(parent) {
    this.pen = Object.assign(document.createElement('canvas'), { width: W, height: H }).getContext('2d');
    this.map = Object.assign(new THREE.CanvasTexture(this.pen.canvas), { colorSpace: THREE.SRGBColorSpace, anisotropy: 4 });
    this.laptop = new Laptop(this.map, { legs: RIG.y, wire: [-0.5, 0.55, -0.75] });
    this.laptop.group.position.set(RIG.x, RIG.y, RIG.z);
    this.laptop.group.visible = false;
    parent.add(this.laptop.group);
    Object.assign(this, { share: 0, aim: 0, opened: 0, on: false, tick: 0 });
    this.draw();
  }

  // Der Pip står og skriver. Se post i venner.js.
  post() { return { ...DESK, close: 0.2, slack: 0.3, speed: 4.6, act: 'type', more: { at: new THREE.Vector3(RIG.x, RIG.y + 0.04, RIG.z), screen: new THREE.Vector3(RIG.x, RIG.y + 0.25, RIG.z - 0.2) } }; }

  start() { this.on = true; this.laptop.group.visible = true; }

  reset() { Object.assign(this, { share: 0, aim: 0, opened: 0, on: false }); this.laptop.group.visible = false; this.laptop.open(0); this.draw(); }

  // aim er hvor langt Pip skal være, fra 0 til 1. Det følger bølgene, så jageren er klar akkurat når dere har vunnet.
  update(delta, aim, game) {
    if (!this.on) return;
    this.opened = Math.min(1, this.opened + delta / 0.8);
    this.laptop.open(this.opened * this.opened * (3 - 2 * this.opened));
    this.aim = Math.max(this.aim, aim);
    this.share += Math.min(this.aim - this.share, delta * (this.aim >= 1 ? 0.6 : 0.045 + 0.25 * (this.aim - this.share)));
    if (this.share < 1 && (this.tick -= delta) < 0) { this.tick = 0.1 + 0.14 * Math.random(); game.sound.from('knapp', [RIG.x, 0.7, RIG.z], { level: 0.45, rate: 1.7 + 0.5 * Math.random(), reach: 4 }); }
    this.draw();
  }

  draw() {
    const { pen, share } = this;
    const now = Math.floor(share * 48);
    if (now === this.shown) return;
    this.shown = now;
    blank(pen, W, H);
    const mid = { align: 'center', weight: 800 };
    write(pen, share >= 1 ? 'LET’S FLY!' : 'HACKING', W / 2, 84, 68, ON, mid);
    PARTS.forEach((name, i) => {
      const x = 32 + i * 152;
      pen.strokeStyle = pen.fillStyle = ON;
      pen.lineWidth = 4;
      pen.strokeRect(x, 156, 140, 70);
      pen.fillRect(x + 7, 163, 126 * THREE.MathUtils.clamp(share * 3 - i, 0, 1), 56);
      write(pen, name, x + 70, 282, 40, share * 3 >= i ? ON : DIM, mid);
    });
    this.map.needsUpdate = true;
  }

  dispose() { this.map.dispose(); this.laptop.dispose(); }
}
