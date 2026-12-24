// Starten: du er en sjimpanse i jungelen og lærer å bevege deg. Så kommer det en UFO, og du blir med.
import * as THREE from 'three';
import { Film } from './film.js';
import { LENGTH, Operation } from './inngrep.js';
import { Jungle, START, jungleMap } from './jungel.js';
import { load } from './lyd.js';
import { GLOWING, Space, canvasTexture, earth, shader, solid } from './kosmos.js';
import { Lessons } from './ovelser.js';
import { HIGH, Ufo } from './ufo.js';

const SEEN = 'martins-backrooms.intro'; // introen kan hoppes over når den er sett én gang
const LONGEST = 95;     // sekunder før UFO-en kommer uansett
// Jakten, i sekunder etter at det begynner å mørkne.
const [COMES, OVER, BEAM, FAST] = [2.2, 8.5, 8, 17];
const [SLOW, QUICK] = [1.5, 5.5]; // farten til strålen. Du går i rundt 2,2, så du kan løpe fra den en stund
const LIFT = 8.5;       // sekunder opp til skipet
// Ved vinduet, i sekunder.
const [LEAVE, WARP, OUT, NIGHT] = [9.5, 11, 17.5, 26];
const TITLE = 4.5;

const smooth = THREE.MathUtils.smoothstep;
const mix = THREE.MathUtils.lerp;

// Noe som speiler seg i vinduet. Det står bak deg.
const behind = () => shader({ uShow: { value: 0 } }, `uniform float uShow;
  void main() {
    vec2 p = vP.xy - vec2(0.25, 0.35);
    vec2 e = vec2(abs(p.x) - 0.34, p.y);
    e = mat2(0.94, -0.34, 0.34, 0.94) * vec2(e.x, e.y);
    float lid = smoothstep(1.0, 0.86, length(e / vec2(0.2, 0.105)));
    float slit = smoothstep(0.012, 0.03, abs(e.x) * (1.0 + 3.0 * abs(e.y)));
    float iris = 0.4 + 0.6 * texture2D(uNoise, vec2(atan(e.y, e.x) * 0.8, 0.3)).r;
    float head = smoothstep(1.0, 0.55, length((p + vec2(0.0, 0.12)) / vec2(0.85, 0.75)));
    gl_FragColor = vec4((vec3(1.0, 0.42, 0.1) * lid * slit * iris * 0.75 + vec3(0.008, 0.014, 0.014) * head) * uShow, 1.0);
    #include <colorspace_fragment>
  }`, GLOWING);

export class Intro extends Film {
  constructor(game) {
    super(game, 700);
    this.part = 'lek'; // lek, jakt, opp, vindu, benk og navn
    this.time = 0;
    this.done = new Set();
    this.music = 'jungel';
    this.skippable = Boolean(localStorage.getItem(SEEN));
    this.held = true;   // knappen som startet spillet, må slippes først
    this.leaving = 0;
    // Lydene fra lobbyen skal ikke høres i jungelen.
    for (const e of game.sound.emitters) if (e.live) game.sound.close(e);
    this.emitters = game.sound.emitters;
    game.sound.emitters = [];
    for (const name of ['ufo', 'straale', 'sag', 'hyper', 'hjerte', 'hvisking', 'piping', 'bit']) load(game.context, name).catch(() => {});
    this.outdoors();
    this.window();
    this.operation = new Operation(game, this.group);
    this.title();
    this.key = (e) => { if (e.code === 'Enter') this.skipped = true; };
    addEventListener('keydown', this.key);
    if (this.skippable) game.say(game.inVR ? 'Press A to skip' : 'Press Enter to skip', 4);
  }

  // Jungelen ligger der den er i verden, og du styrer deg selv i den.
  outdoors() {
    const { game } = this;
    this.home = game.bane;
    const bane = jungleMap();
    game.bane = this.bane = bane;
    bane.eyes = () => game.head.y;
    game.trip.free = true;
    game.place(START);
    game.body.updateMatrixWorld(true);
    game.head.setFromMatrixPosition(game.camera.matrixWorld);
    this.world = new THREE.Group();
    game.scene.add(this.world);
    this.jungle = new Jungle(bane);
    this.world.add(this.jungle.group);
    this.ufo = new Ufo(this.world);
    this.lessons = new Lessons(game, bane, this.world);
    this.spot = new THREE.Vector2();
    // Armene dine får lyset fra jungelen, ikke fra kartet som ligger under.
    const u = this.jungle.uniforms;
    if (game.me) {
      this.usual = game.me.figure.light;
      game.me.figure.samples = null;
      game.me.figure.light = { at: (x, y, z, nx, ny) => {
        const lit = new Float32Array(10);
        const near = this.part === 'opp' ? 1 : u.uBeam.value * smooth(4, 1, Math.hypot(x - this.spot.x, z - this.spot.y));
        const day = 1 - u.uDusk.value;
        const inside = ['vindu', 'benk', 'navn'].includes(this.part) ? 0 : 1;
        lit.set([0.05, 0.08, 0.1].map((c, i) => c + inside * (day * [0.5, 0.42, 0.26][i] * (0.55 + 0.45 * ny) + near * [0.25, 0.8, 0.55][i] * (0.6 + 0.4 * ny))));
        return lit;
      } };
    }
  }

  // Inne i skipet står du ved et rundt vindu, og jorda blir borte.
  window() {
    this.room = new THREE.Group();
    this.group.add(this.room);
    this.space = new Space(this.room);
    this.space.galaxy.position.set(-60, 45, -330);
    this.space.galaxy.rotation.set(-0.95, 0.42, 0.2);
    this.space.sun.position.set(210, 60, -300);
    this.sun = new THREE.Vector3(-0.7, 0.45, 0.55).normalize();
    this.lightFrom = this.sun.clone();
    this.earth = earth(this.sun);
    this.room.add(this.earth);
    const wall = solid('#4a555a', { light: [0.09, 0.13, 0.14], shine: 0.8 });
    const metal = solid('#7d8a8e', { light: [0.12, 0.2, 0.2], shine: 1.4 });
    const cyan = solid('#28f0d0', { glow: 0.9 });
    const add = (g, m, z, x = 0, y = 0) => { const mesh = new THREE.Mesh(g, m); mesh.position.set(x, y, z); this.room.add(mesh); return mesh; };
    add(new THREE.RingGeometry(1.75, 9, 48), wall, -2.6);
    add(new THREE.TorusGeometry(1.8, 0.13, 12, 48), metal, -2.55);
    add(new THREE.TorusGeometry(2.05, 0.02, 6, 48), cyan, -2.52);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      add(new THREE.BoxGeometry(0.12, 0.3, 0.12), metal, -2.52, Math.cos(a) * 2.35, Math.sin(a) * 2.35).rotation.z = a - Math.PI / 2;
    }
    wall.side = THREE.DoubleSide;
    add(new THREE.CylinderGeometry(4.2, 4.2, 12, 10, 1, true).rotateX(Math.PI / 2), wall, 3);
    for (const z of [-1.4, 0.6, 2.6, 4.6]) add(new THREE.TorusGeometry(4.1, 0.16, 8, 10), metal, z);
    for (const [x, y] of [[-3.3, 2.3], [3.3, 2.3], [-3.3, -2.3], [3.3, -2.3]]) add(new THREE.BoxGeometry(0.04, 0.04, 11), cyan, 3, x, y);
    this.eyes = add(new THREE.PlaneGeometry(3.4, 3.4), behind(), -2.45);
    this.room.visible = false;
  }

  title() {
    const { pen, map } = canvasTexture(1024, 256);
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.fillStyle = '#d8c25e';
    pen.font = '800 104px ui-rounded, system-ui, sans-serif';
    pen.fillText('Chimps', 512, 128, 980);
    this.words = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.65), new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0, depthTest: false, depthWrite: false }));
    this.words.position.set(0, 0.05, -2.6);
    this.words.renderOrder = 995;
    this.words.visible = false;
    this.group.add(this.words);
    this.wordsMap = map;
  }

  once(name, when) {
    const key = this.part + name + when;
    if (this.time < when || this.done.has(key)) return;
    this.done.add(key);
    this.game.sound.once(name);
  }

  // Armene dine synes helt til du ligger fast på benken.
  get hands() { return !['benk', 'navn'].includes(this.part); }

  go(part) {
    this.part = part;
    this.time = 0;
  }

  // Det som er inne i skipet, bygges rundt hodet ditt der du er nå.
  gather() {
    const { game } = this;
    this.group.position.copy(game.head);
    this.group.rotation.y = Math.atan2(-game.forward.x, -game.forward.z);
    this.group.updateMatrixWorld(true);
    this.sun.copy(this.lightFrom).applyQuaternion(this.group.quaternion);
  }

  // A, X eller en av avtrekkerne i brillene. Enter på skjermen.
  wantsOut() {
    if (!this.skippable) { this.skipped = false; return false; }
    const { game } = this;
    if (game.inVR) {
      const pads = [...(game.renderer.xr.getSession()?.inputSources ?? [])].map((s) => s.gamepad).filter(Boolean);
      const down = pads.some((p) => [0, 4].some((i) => p.buttons[i]?.pressed));
      if (!down) this.held = false;
      else if (!this.held) this.skipped = true;
    }
    return this.skipped;
  }

  update(delta) {
    const { game } = this;
    if (game.light) return; // lyset er pause her også
    this.time += delta;
    this.dark = 0;
    this[this.part](delta, this.time);
    if (!this.game.running || this.over) return;
    if (this.wantsOut()) this.leaving += delta;
    const dark = Math.max(this.dark, Math.min(1, this.leaving / 0.5));
    game.veil.visible = dark > 0;
    game.veil.material.opacity = dark;
    if (this.leaving > 0.6) this.finish();
  }

  finish() {
    if (this.over) return;
    this.over = true;
    localStorage.setItem(SEEN, '1');
    this.game.wake();
  }

  // Sol i jungelen. Du lærer å gå, skyve deg opp og klatre.
  lek(delta, t) {
    this.stand();
    this.lessons.update(delta);
    this.dark = 1 - smooth(t, 0, 1.8);
    this.steps(delta);
    if (t < LONGEST && !this.lessons.done) return;
    if (!this.lessons.done) this.lessons.now = Infinity;
    this.lessons.update(0);
    this.go('jakt');
  }

  // Hva står du på nå?
  stand() {
    const { bane, game: { head } } = this;
    bane.on = bane.trunks.find((t) => !t.tree && Math.hypot(head.x - t.x, head.z - t.z) < t.r + 0.1 && bane.above(t));
  }

  steps(delta) {
    const { head, inVR, arms } = this.game;
    if (this.before && !inVR && !arms.climbing) {
      this.walked = (this.walked ?? 0) + Math.min(0.4, Math.hypot(head.x - this.before.x, head.z - this.before.z));
      if (this.walked > 1.1) { this.walked = 0; this.game.sound.once('steg'); }
    }
    this.before = head.clone();
  }

  // Det mørkner brått. Skipet kommer over trærne, og strålen leter etter deg.
  jakt(delta, t) {
    this.stand();
    const { game, spot } = this;
    const u = this.jungle.uniforms;
    if (t < 0.1) spot.set(game.head.x, game.head.z - 13);
    if (t > 1) this.music = 'skog';
    this.steps(delta);
    this.once('torden', 0.4);
    this.once('ufo', COMES - 1.4);
    this.once('straale', BEAM);
    u.uDusk.value = smooth(t, 0, 5);
    u.uFlee.value = smooth(t, 0, 9); // fuglene merker det først
    u.uGlow.value = smooth(t, COMES, OVER);
    u.uStorm.value = 0.85 * smooth(t, COMES, OVER);
    u.uBeam.value = smooth(t, BEAM, BEAM + 1);
    if (t > BEAM + 0.6 && !this.warned) { this.warned = true; game.say('RUN!', 3); }
    if (t > BEAM + 1) {
      const speed = SLOW + (QUICK - SLOW) * smooth(t, FAST, FAST + 5);
      const way = new THREE.Vector2(game.head.x, game.head.z).sub(spot);
      const far = way.length();
      if (far > 0.01) spot.addScaledVector(way, Math.min(1, (speed * delta) / far));
      this.pulse = (this.pulse ?? 0) - delta;
      if (this.pulse < 0) { this.pulse = mix(0.45, 1, Math.min(1, far / 12)); game.sound.once('hjerte'); }
      if (far < 1.1) {
        this.caught = game.body.position.clone();
        game.trip.free = false;
        game.arms.letGo();
        game.shudder?.(1, 400);
        game.sound.once('straale');
        this.go('opp');
      }
    } else if (t < BEAM) spot.lerp(new THREE.Vector2(game.head.x, game.head.z - 13), Math.min(1, delta * 0.5));
    this.fly();
  }

  fly() {
    const { spot } = this;
    const u = this.jungle.uniforms;
    u.uSpot.value.copy(spot);
    const t = this.part === 'jakt' ? this.time : 40 + this.time;
    this.ufo.update(t, { spot, ground: this.bane.earthAt(spot.x, spot.y), come: smooth(t, COMES, OVER), beam: u.uBeam.value, head: this.game.head });
  }

  // Strålen løfter deg opp mellom trærne.
  opp(delta, t) {
    const { game, spot, caught } = this;
    const k = Math.min(1, t / LIFT);
    const rise = k * k * (3 - 2 * k);
    game.body.position.y = caught.y + rise * (HIGH - 2.2 - caught.y);
    spot.lerp(new THREE.Vector2(game.head.x, game.head.z), Math.min(1, delta * 3));
    this.fly();
    this.dark = smooth(t, LIFT - 1.3, LIFT);
    if (t < LIFT) return;
    this.world.visible = false;
    this.music = 'romskip';
    this.gather();
    this.go('vindu');
  }

  // Jorda blir borte, stjernene strekker seg ut, og så er du langt inne i galaksen.
  vindu(delta, t) {
    this.room.visible = true;
    this.once('hyper', WARP - 0.6);
    this.once('knapp', NIGHT - 1.4);
    const away = 1 - Math.exp(-t * 0.2);
    this.earth.visible = t < WARP + 1.2;
    const rip = t > WARP ? (t - WARP) ** 2 * 260 : 0;
    this.earth.position.set(mix(2, -9, away), mix(-34, 3, away), mix(-58, -150, away) - rip);
    this.earth.scale.setScalar(mix(38, 9, away));
    this.earth.rotation.set(0.5, -1.75 + t * 0.02, 0.12);
    const warp = smooth(t, WARP - 0.4, WARP + 1.6) * (1 - smooth(t, OUT - 0.8, OUT));
    this.speed = t < LEAVE ? -4 : warp > 0 ? mix(this.speed, -300, Math.min(1, delta * 1.4)) : mix(this.speed, -5, Math.min(1, delta * 2));
    this.space.update(delta, { show: 1, warp, speed: this.speed, galaxy: t > OUT - 1 ? 1 : 0, sun: t > OUT - 1 ? 1 : 0 });
    // Noe står bak deg. Det synes i glasset, og kommer nærmere.
    const seen = Math.max(smooth(t, 6, 8.5) * (1 - smooth(t, LEAVE, WARP)), 1.3 * smooth(t, NIGHT - 4.5, NIGHT - 2));
    this.eyes.material.uniforms.uShow.value = seen;
    this.eyes.scale.setScalar(t > OUT ? 1 + 0.5 * smooth(t, NIGHT - 3, NIGHT) : 1);
    this.once('hvisking', NIGHT - 4);
    this.dark = Math.max(1 - smooth(t, 0.2, 1.8), smooth(t, NIGHT - 0.5, NIGHT - 0.1));
    if (t < NIGHT) return;
    this.room.visible = false;
    this.gather();
    this.music = 'uro';
    this.go('benk');
  }

  benk(delta, t) {
    this.operation.update(delta);
    this.dark = Math.max(1 - smooth(t, 0.2, 1.4), smooth(t, LENGTH - 1, LENGTH - 0.2));
    if (t < LENGTH) return;
    this.operation.root.visible = false;
    this.go('navn');
  }

  // Navnet står i mørket et øyeblikk, og så våkner du i lobbyen.
  navn(delta, t) {
    this.dark = 1;
    this.words.material.opacity = smooth(t, 0.2, 1) * (1 - smooth(t, TITLE - 0.7, TITLE - 0.1));
    this.words.visible = this.words.material.opacity > 0;
    if (t > TITLE) this.finish();
  }

  dispose() {
    const { game } = this;
    removeEventListener('keydown', this.key);
    this.wordsMap.dispose();
    if (game.sound) game.sound.emitters = this.emitters;
    game.bane = this.home;
    if (this.usual && game.me) { game.me.figure.light = this.usual; game.me.figure.samples = null; }
    game.scene.remove(this.world);
    this.world.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
    this.jungle.uniforms.uShade.value.dispose();
    super.dispose();
  }
}
