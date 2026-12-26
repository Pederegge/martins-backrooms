// Stubben i den store jungelen. Du kan leke her så lenge du vil. Klatrer du opp på den, kommer UFO-en og tar deg, og så begynner historien.
import * as THREE from 'three';
import { heldSkip } from './film.js';
import { sign } from './hemmelig.js';
import { SEEN } from './intro.js';
import { trunkShape } from './jungel.js';
import { GLOWING, loadSpace, shader } from './kosmos.js';
import { load } from './lyd.js';
import { gap } from './medspillere.js';
import { Pile } from './ruinlys.js';
import { Ufo } from './ufo.js';
import { ground } from './villmark.js';

export const STUMP = { x: 72, z: 78.4, r: 0.62, tall: 3.2 };
const POST = { x: 70.6, z: 79.7, turn: 0.87 }; // skiltet står ved siden av, så det ikke er i veien når du klatrer
const SHINE = 4.2;                             // så stor er lysflekken på bakken, i meter
const HIDE = 9;                                // så langt unna stubben løper vennene dine
const TELLS = 14;                              // sekunder i jungelen før du får vite om stubben den første gangen
// Sekunder etter at du er oppe: skipet kommer, det er over deg, strålen slås på, du løftes, og det er mørkt.
const [COMES, OVER, BEAM, TAKES, GONE] = [1.6, 7, 7.2, 9.4, 13.8];
const RISEN = 8; // så høyt kommer du, i meter

const smooth = THREE.MathUtils.smoothstep;
const V = (...a) => new THREE.Vector3(...a);

export class Stump {
  // first er sant når du kommer rett fra starten av spillet.
  constructor(chapter, first = false) {
    const { game, bane, group } = chapter;
    Object.assign(this, { chapter, game, bane, first, time: 0, taken: null, held: 0, leaving: 0, spot: new THREE.Vector2(STUMP.x, STUMP.z) });
    this.low = ground.at(STUMP.x, STUMP.z);
    this.top = this.low + STUMP.tall;
    bane.plant({ x: STUMP.x, z: STUMP.z, r: STUMP.r, top: this.top, stand: true });
    this.build(group);
  }

  get on() { return this.taken !== null; }

  build(group) {
    const { x, z, r, tall } = STUMP;
    const { bark, wood } = this.bane.scenery.mats;
    const trunk = new Pile();
    trunk.add(trunkShape({ x, y: this.low, z, r, tall, sides: 30, rows: 10, roots: 0.4, seed: 0.37, broken: 1 }), new THREE.Matrix4(), [0.95, 0.88, 0.78]);
    const top = new Pile();
    const at = (y) => new THREE.Matrix4().makeTranslation(x, this.top + y, z);
    top.add(new THREE.CylinderGeometry(r * 1.03, r * 1.03, 0.04, 28), at(-0.02), [1.5, 1.2, 0.8], 0.6);
    for (const k of [0.2, 0.42, 0.62, 0.8, 0.95]) top.add(new THREE.TorusGeometry(r * k, 0.007, 4, 30).rotateX(Math.PI / 2), at(0.001), [0.6, 0.42, 0.26]);
    const post = [POST.x, ground.at(POST.x, POST.z), POST.z];
    top.rod([post[0], post[1] - 0.2, post[2]], [post[0], post[1] + 1.95, post[2]], 0.055, [0.6, 0.48, 0.36], 8);
    const board = sign(['CLIMB THE', 'STUMP TO START', 'THE STORY'], { wide: 1.25, high: 0.68, ink: '#9dffd0' });
    board.position.set(post[0], post[1] + 1.62, post[2]);
    board.rotation.y = POST.turn;
    board.translateZ(0.08);
    group.add(trunk.mesh(bark), top.mesh(wood), board);
  }

  // UFO-en lages først når du går bort til stubben, så den er klar når du er oppe.
  ship() {
    const { group } = this.chapter;
    this.ufo = new Ufo(group);
    this.shine = new THREE.Mesh(new THREE.PlaneGeometry(2 * SHINE, 2 * SHINE, 10, 10).rotateX(-Math.PI / 2), shader({ uBeam: { value: 0 } }, `uniform float uBeam; void main() {
      float r = length(vUv * 2.0 - 1.0);
      gl_FragColor = vec4(vec3(0.2, 0.9, 0.58) * (0.5 * smoothstep(0.62, 0.42, r) + 0.35 * pow(max(1.0 - r, 0.0), 1.6)) * uBeam, 1.0);
      #include <colorspace_fragment>
    }`, { ...GLOWING, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    this.shine.frustumCulled = false;
    this.shine.renderOrder = 3;
    this.shine.visible = false;
    group.add(this.shine);
    this.game.cold = true;
  }

  // Lysflekken følger bakken.
  lay(beam) {
    const { shine, spot } = this;
    shine.visible = beam > 0;
    if (!beam) return;
    const at = shine.geometry.attributes.position;
    for (let i = 0; i < at.count; i++) at.setY(i, ground.at(spot.x + at.getX(i), spot.y + at.getZ(i)) + 0.04);
    at.needsUpdate = true;
    shine.position.set(spot.x, 0, spot.y);
    shine.material.uniforms.uBeam.value = beam;
  }

  begin() {
    const { game, chapter } = this;
    this.taken = 0;
    this.skippable = Boolean(localStorage.getItem(SEEN));
    if (chapter.hut.on) chapter.hut.toggle();
    chapter.tag.gate.locked = true;
    chapter.tag.panic = (b, delta) => this.flee(b, delta);
    chapter.night.fall();
    for (const name of ['ufo', 'straale', 'straalejakt', 'loft', 'avgang', 'hyper', 'sjimp-skrik', 'sjimp-skrik2']) load(game.context, name).catch(() => {});
    loadSpace(game.renderer);
    game.sound?.once('torden');
    game.sound?.from('vinger', [game.head.x + 5, game.head.y + 4, game.head.z - 5], { reach: 8 });
    if (this.skippable) game.say(game.inVR ? 'Hold A to skip' : 'Hold Enter to skip', 3);
  }

  // Vennene dine løper og gjemmer seg.
  flee(b, delta) {
    if (b.tied) return null;
    if (!b.hide) {
      const far = gap(b, STUMP) || 1;
      const away = Math.max(HIDE, far);
      b.hide = { x: STUMP.x + ((b.x - STUMP.x) / far) * away, z: STUMP.z + ((b.z - STUMP.z) / far) * away };
      for (let i = 0; i < 8 && !this.chapter.tag.free(b.hide.x, b.hide.z); i++) b.hide = { x: STUMP.x + HIDE * Math.sin(i), z: STUMP.z + HIDE * Math.cos(i) };
      b.hide.h = ground.at(b.hide.x, b.hide.z);
      this.chapter.tag.life.drop(b);
      if (far < 25) b.cry('sjimp-skrik2', 1.3);
    }
    if (gap(b, b.hide) < 0.9) return { x: b.x, z: b.z, act: 'cower' };
    return this.chapter.tag.go(b, delta, b.hide, 3);
  }

  update(delta) {
    const { game, chapter } = this;
    const { head } = game;
    this.time += delta;
    if (this.first) {
      if (game.me) game.me.legs = true; // beina er dine til de tar dem
      if (this.time > TELLS && !this.told && !this.on && !chapter.tag.on) { this.told = true; game.say('Climb the stump\nto start the story.', 5); }
    }
    if (!this.on) {
      if (!this.ufo && Math.hypot(head.x - STUMP.x, head.z - STUMP.z) < 5) this.ship();
      if (!chapter.tag.on && !game.trip && head.y > this.top + 0.6 && Math.hypot(head.x - STUMP.x, head.z - STUMP.z) < STUMP.r + 0.75) this.begin();
      return;
    }
    if (this.over) { if (!game.trip) this.calm(); return; } // turen gikk ikke
    this.take(delta);
    if (this.skippable && heldSkip(this, delta)) this.leaving += delta;
    const t = this.taken;
    const dark = Math.max(smooth(t, GONE - 0.5, GONE - 0.1), Math.min(1, this.leaving / 0.5));
    game.veil.visible = dark > 0;
    game.veil.material.opacity = dark;
    if (this.leaving > 0.6) this.go({ bed: true }); else if (t > GONE) this.go({ film: 'sett' });
  }

  // Den vil bare ha deg.
  take(delta) {
    const { game, spot } = this;
    const { head, sound } = game;
    const before = this.taken;
    const t = this.taken += delta;
    const at = (when) => before <= when && t > when;
    if (at(0.3)) sound?.once('ufo');
    if (at(BEAM)) { sound?.once('straale'); game.shudder?.(0.6, 200); }
    if (at(TAKES)) {
      game.trip = { kind: 'holdt', time: 0, speed: 0 }; // herfra kan du bare se
      game.slings?.drop(false);
      game.arms.letGo();
      sound?.once('loft');
      sound?.once('sjimp-skrik');
      game.shudder?.(1, 400);
      this.from = game.low;
    }
    spot.lerp(new THREE.Vector2(head.x, head.z), Math.min(1, delta * 4));
    if (this.from !== undefined) {
      game.low = this.from + RISEN * Math.min(1, (t - TAKES) / (GONE - TAKES)) ** 1.7;
      game.body.position.y = game.low;
    }
    const beam = smooth(t, BEAM, BEAM + 0.8);
    this.ufo.update(t, { spot, ground: ground.at(spot.x, spot.y), come: smooth(t, COMES, OVER), beam, head });
    this.lay(beam);
    if (beam) {
      this.hum ??= sound?.hold('straalejakt', [spot.x, head.y, spot.y], { reach: 4 });
      this.hum?.set({ level: 1.2 * beam, rate: 1.3 + 0.5 * smooth(t, TAKES, GONE), at: [spot.x, head.y - 1, spot.y] });
    }
    game.me?.figure.uniforms.uAura.value.set(0.05 * beam, 0.24 * beam, 0.15 * beam);
  }

  go(more) {
    this.over = true;
    this.quiet();
    this.chapter.night.jump(0); // neste gang du kommer hit, er det dag igjen
    this.game.whisk({ to: 'martins-kart', dark: true, ...more });
  }

  quiet() {
    this.hum?.stop();
    this.hum = null;
    this.game.me?.figure.uniforms.uAura.value.set(0, 0, 0);
  }

  // Alt er som før igjen.
  calm() {
    const { tag } = this.chapter;
    Object.assign(this, { taken: null, over: false, held: 0, leaving: 0, from: undefined });
    tag.gate.locked = false;
    tag.panic = null;
    for (const b of tag.bots) b.hide = null;
    this.ufo.show(false);
    this.shine.visible = false;
  }

  leave() {
    this.quiet();
    if (this.first && this.game.me) this.game.me.legs = false;
  }
}
