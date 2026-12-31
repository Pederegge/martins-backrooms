// Vaktene ved håndtakene i byen og ved portalen på øya. De går vakt, og stormer mot deg når de ser deg. Et kast feller dem.
import { formOf } from '../monstre/livsform.js';
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { air } from './ruinlys.js';
import { Limp } from './slapp.js';
import { Poise } from '../monstre/tyngde.js';
import { Figure, loadFigure } from '../monstre/figur.js';
import { Voice } from '../monstre/stemme.js';
import { GroundShadow } from '../monstre/bakkeskygge.js';
import { gap as flat } from './smaatt.js';

export const GUARD = {
  sees: 9,          // så langt ser den, i meter
  behind: 3,        // og så langt når du er bak den
  walk: 0.8,
  run: 2.0,         // saktere enn du kan dra deg. Farten på gangen står der den spilles av, så føttene ikke glir
  leash: 11,        // så langt fra plassen sin løper den
  alarm: 1.5,       // så lenge stopper den og brøler før den løper
  stabs: 1.55,      // så nær må den være for å stikke etter deg
  spear: [0.65, 1.7], // spydet treffer etter så mange sekunder, og når så langt
  dazed: 0.8,       // så lenge vakler den før knærne svikter
  gone: 7.5,        // så lenge er den slått ut til sammen
  sinks: 1.4,       // og så lenge bruker den på å synke ned i støvet til slutt
};
const FILE = './figurer/vakt-2.glb';
const ROUGH = './figurer/vakt-2-fjern.bin'; // de samme hjørnene med en femdel av trekantene, laget med verktoy/fjern.mjs
const STAND_IN = './figurer/romvesen-2.glb'; // til den ordentlige er ferdig
const SMALL = 0.62;

const AWAY = [7, 8];       // lenger unna enn dette tegnes den grovt, og nærmere enn det første tegnes den fint igjen
const ROOM = 3;            // er ikke noe innenfor så mange meter fra den i bildet, tegnes den ikke
const STAGGER = 0.4;       // meter den vakler bakover
const STARS = { count: 4, wide: 0.27, big: 0.055, turns: 2.4 }; // stjernene over hodet på en som er slått ut

const smooth = THREE.MathUtils.smoothstep;
const v = new THREE.Vector3();

let file = null;
// Kroppen til bruk på avstand, i file.rough når den er hentet. Ingen venter på den, og uten den tegnes vakten fint hele tiden.
async function loadRough(file) {
  try {
    const answer = await fetch(new URL(`../monstre/${ROUGH}`, import.meta.url));
    if (!answer.ok) return;
    const index = new Uint16Array(await answer.arrayBuffer());
    file.rough = new THREE.BufferGeometry().setIndex(new THREE.BufferAttribute(index, 1));
  } catch { /* den fine brukes */ }
}
export function loadGuards() {
  file ??= loadFigure(FILE).then((f) => { const out = { f, real: true, rough: null }; loadRough(out); return out; }).catch(() => loadFigure(STAND_IN).then((f) => ({ f, real: false })));
  return file;
}

// Lyset på dem kommer fra lufta der ute, ikke fra lamper.
export const outside = {
  at(x, y, z, nx, ny, nz) {
    const out = new Float32Array(10);
    const { uSoft, uSunny, uWay } = air;
    const sun = Math.max(0, nx * uWay.value.x + ny * uWay.value.y + nz * uWay.value.z);
    out.set(['x', 'y', 'z'].map((c) => uSoft.value[c] * (0.35 + 0.4 * ny) + uSunny.value[c] * sun));
    return out;
  },
};

// Et øye over hodet, det samme som du ser foran deg når du blir oppdaget. Gult og på gløtt når den hører deg, rødt og vidåpent når den kommer.
const sign = () => {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.5), new THREE.ShaderMaterial({
    uniforms: { ...air, uRed: { value: 0 }, uMuch: { value: 0 } }, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vAt; void main() { vAt = (uv * 2.0 - 1.0) * vec2(1.7, 1.0); vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); c.xy += position.xy; gl_Position = projectionMatrix * c; }',
    fragmentShader: `uniform float uRed, uMuch; varying vec2 vAt;
      void main() {
        float inside = mix(0.5, 0.82, uRed) * uMuch * (1.0 - vAt.x * vAt.x / 2.2) - abs(vAt.y);
        float soft = fwidth(vAt.y) * 1.5;
        float line = smoothstep(0.13 + soft, 0.13, abs(inside)) * step(abs(vAt.x), 1.5);
        float ball = smoothstep(0.48 + soft, 0.48, length(vAt)) * smoothstep(0.0, soft, inside);
        float slit = smoothstep(0.12, 0.12 - soft, abs(vAt.x) + 0.16 * abs(vAt.y));
        float a = max(line, ball * (1.0 - slit));
        float back = 0.6 * smoothstep(-0.12, 0.1, inside);
        vec3 tone = mix(vec3(1.0, 0.75, 0.1), vec3(1.0, 0.08, 0.03), uRed);
        gl_FragColor = vec4(tone * a / max(max(a, back), 0.001), max(a, back) * smoothstep(0.02, 0.2, uMuch));
        #include <colorspace_fragment>
      }`,
  }));
  m.renderOrder = 7;
  return m;
};

// Stjerner som går i ring over hodet, så du ser at den er slått ut og ikke noe verre.
const dizzy = () => {
  const { count, wide, big } = STARS;
  const star = new THREE.Shape(Array.from({ length: 10 }, (_, i) => new THREE.Vector2(Math.sin(i * Math.PI / 5), Math.cos(i * Math.PI / 5)).multiplyScalar(big * (i % 2 ? 0.45 : 1))));
  const shapes = Array.from({ length: count }, (_, i) => new THREE.ExtrudeGeometry(star, { depth: 0.012, bevelEnabled: false }).translate(0, 0, wide).rotateY((i / count) * 2 * Math.PI));
  const m = new THREE.Mesh(mergeGeometries(shapes), new THREE.MeshBasicMaterial({ color: '#e8c65a', side: THREE.DoubleSide }));
  for (const g of shapes) g.dispose();
  m.visible = false;
  return m;
};

export class Guard {
  constructor(file, game, bane, group, home, { round = 2.4 } = {}) {
    const { f, real } = file;
    Object.assign(this, { game, bane, home, round, real });
    this.figure = new Figure(f, outside, { own: true, form: formOf('vakt') });
    this.root = new THREE.Group();
    this.root.add(this.figure.root);
    this.figure.spot = this.root.position;
    this.shadow = new GroundShadow(this.root);
    this.figure.root.scale.setScalar(real ? 1 : SMALL);
    for (const m of this.figure.meshes) {
      if (!m.isSkinnedMesh) continue;
      m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), ROOM); // romslig nok til at den kan falle og stikke uten å bli borte
      m.frustumCulled = true;
    }
    const body = this.figure.meshes.find((m) => m.name === 'Kropp');
    if (body) this.body = { mesh: body, fine: body.geometry, file };
    this.sign = sign();
    this.sign.position.y = 2.4;
    this.root.add(this.sign);
    this.stars = dizzy();
    group.add(this.stars);
    group.add(this.root);
    this.voice = new Voice(game.context, bane, game.sound.master, 0.9);
    this.poise = real ? new Poise(this.figure, this.voice) : null;
    if (real) { this.figure.uniforms.uSkin.value = 0.6; this.figure.uniforms.uWet.value = 0.12; } // tåler nærbilde, og stålet skinner så vidt
    this.position = new THREE.Vector3(); // midt på kroppen, til kastene
    this.radius = 0.62;
    this.reset();
  }

  reset() {
    this.state = 'vakt';
    this.time = 0;
    this.turn = Math.random() * 6.28;
    this.x = this.home.x;
    this.z = this.home.z;
    this.y = this.home.y;
    this.heading = Math.random() * 6.28;
    this.goal = null;
    this.wait = Math.random() * 2;
    this.fall = 0;
    this.limp = this.drops = null;
    this.figure.bones.Bryst?.scale.setScalar(1);
    this.stars.visible = false;
    this.root.visible = true;
    this.poise?.reset();
    this.figure.play('Stå');
    this.place(0);
  }

  get up() { return this.state !== 'nede' && this.state !== 'borte'; }

  // speed er veien slaget går, og at er stedet det traff, om noe.
  hit(speed, at = null) {
    if (!this.up) return;
    const running = this.state === 'jager' ? GUARD.run : 0;
    this.state = 'nede';
    this.time = 0;
    if (this.real) {
      const push = new THREE.Vector3(speed.x, 0, speed.z);
      if (push.lengthSq() < 0.01) push.set(Math.sin(this.heading), 0, Math.cos(this.heading)).negate();
      this.drops = { push: push.setLength(THREE.MathUtils.clamp(push.length() * 0.3, 2.1, 3.4) * (this.flung ?? 1)), running, at };
      this.figure.play('Svimmel', { once: true, fade: 0.06 });
    } else this.figure.play('Fall', { once: true, fade: 0.08 });
    this.voice.once('hyl2', 0.7, undefined, 1.3);
    this.game.shudder?.(0.6, 90);
    this.onFall?.(this);
  }

  // Slått ut: først vakler den og tar seg til hodet, så svikter knærne, og så ligger den og puster.
  down(delta) {
    const { limp, drops, bane, time, stars } = this;
    this.fall = Math.min(1, this.fall + delta * 2.6);
    this.root.visible = time < GUARD.gone;
    stars.visible = this.root.visible && time > 0.25 && time < GUARD.gone - GUARD.sinks;
    if (time > GUARD.gone) { this.state = 'borte'; return; }
    if (limp) {
      limp.update(delta);
      this.figure.bones.Bryst.scale.setScalar(1 + (limp.done ? 0.025 * Math.sin(time * 2.6) : 0));
    } else if (drops) {
      const dazed = this.flung ? 0.06 : GUARD.dazed; // slås den bort, letter den med en gang
      const long = (STAGGER / GUARD.dazed) * delta * (1 - smooth(time, 0.1, GUARD.dazed));
      const [x, z] = [this.x + drops.push.x * long, this.z + drops.push.z * long];
      if (bane.clearAt(x, z, 0.35)) Object.assign(this, { x, z });
      if (time > dazed) this.drop();
    }
    if (!stars.visible) return;
    this.figure.bones.Hode.getWorldPosition(v);
    stars.position.set(v.x, v.y + (limp ? 0.42 : 0.62), v.z);
    stars.rotation.y += delta * STARS.turns;
  }

  // Kroppen gir etter. Den faller den veien slaget gikk.
  drop() {
    const { drops: { push, running, at }, bane } = this;
    this.drops = null;
    this.figure.root.updateWorldMatrix(true, true);
    this.limp = new Limp(this.figure, push.clone().multiplyScalar(0.62).setY(this.flung ? 1.6 : 0), new THREE.Vector3(Math.sin(this.heading), 0, Math.cos(this.heading)).multiplyScalar(running * 0.3), {
      at, floor: (x, z, y) => bane.floorFor(x, z, y), inside: (x, z) => bane.clearAt(x, z, 0.15), trunks: bane.trunks,
      onLand: (p) => { this.game.sound?.from('kroppsfall', p.toArray(), { level: 1.5, reach: 4 }); this.game.world.puffs?.puff(p.x, p.y - 0.1, p.z, 0.9, 1.2, 0, 0.35, 0); },
    });
    this.voice.once('knurr', 0.5, undefined, 0.75);
  }

  // Ser den deg? Den må være på samme høyde, og husene er i veien.
  sees(head) {
    if (this.hungry) return Math.abs(head.y - 0.7 - this.y) <= 1.9; // tiden er ute, og den vet hvor du er
    const far = flat(this, head);
    if (far > GUARD.sees || Math.abs(head.y - 0.7 - this.y) > 1.9) return false;
    const off = Math.abs(Math.atan2(Math.sin(Math.atan2(head.x - this.x, head.z - this.z) - this.heading), Math.cos(Math.atan2(head.x - this.x, head.z - this.z) - this.heading)));
    if (off > 1.25 && far > GUARD.behind) return false;
    for (let t = 0.1; t < 1; t += Math.min(0.2, 0.7 / Math.max(far, 1))) if (!this.bane.clearAt(this.x + (head.x - this.x) * t, this.z + (head.z - this.z) * t, 0.2)) return false;
    return true;
  }

  go(delta, to, speed) {
    const want = Math.atan2(to.x - this.x, to.z - this.z);
    this.heading += Math.atan2(Math.sin(want - this.heading), Math.cos(want - this.heading)) * Math.min(1, delta * 6);
    const long = Math.min(speed * delta, flat(this, to));
    for (const turn of [0, 0.7, -0.7, 1.3, -1.3]) {
      const [x, z] = [this.x + Math.sin(want + turn) * long, this.z + Math.cos(want + turn) * long];
      const [px, pz] = [x + Math.sin(want + turn) * 0.4, z + Math.cos(want + turn) * 0.4];
      const y = this.bane.floorFor(px, pz, this.y + 1.5);
      if (!this.bane.clearAt(px, pz, 0.3) || Math.abs(y - this.y) > 0.7 || this.bane.trunks.some((t) => t.top > this.y + 0.5 && Math.hypot(t.x - x, t.z - z) < t.r + 0.32)) continue;
      this.x = x;
      this.z = z;
      return true;
    }
    return false;
  }

  // Svarer 'tatt' når den når fram til deg.
  update(delta, head, { blind = false } = {}) {
    if (this.state === 'borte') return null;
    this.time += delta;
    const { uRed, uMuch } = this.sign.material.uniforms;
    let what = null;
    let show = 0;
    if (this.state === 'nede') {
      this.down(delta);
    } else if (this.state === 'vakt') {
      if (!blind && this.sees(head)) { this.state = 'brøl'; this.time = 0; this.voice.once('knurr', 1, undefined, 1.25); this.figure.play('Angrep', { once: true, fade: 0.1 }); } else {
        this.wait -= delta;
        if (this.goal && (!this.go(delta, this.goal, GUARD.walk) || flat(this, this.goal) < 0.2)) { this.goal = null; this.wait = 1.5 + Math.random() * 2.5; this.figure.play('Stå'); }
        if (!this.goal && this.wait < 0) { const a = Math.random() * 6.28; this.goal = { x: this.home.x + Math.sin(a) * this.round, z: this.home.z + Math.cos(a) * this.round }; this.figure.play('Gå', { speed: 0.88 }); }
      }
    } else if (this.state === 'brøl') {
      show = 1;
      this.heading += Math.atan2(Math.sin(Math.atan2(head.x - this.x, head.z - this.z) - this.heading), Math.cos(Math.atan2(head.x - this.x, head.z - this.z) - this.heading)) * Math.min(1, delta * 8);
      if (this.time > GUARD.alarm) { this.state = 'jager'; this.time = 0; this.figure.play('Jakt', { fade: 0.15, speed: 0.65 }); }
    } else if (this.state === 'jager') {
      show = 1;
      this.go(delta, head, GUARD.run);
      if (blind || (!this.hungry && (flat(this, this.home) > GUARD.leash || flat(this, head) > GUARD.sees * 1.5)) || Math.abs(head.y - 0.7 - this.y) > 2.2) { this.state = 'hjem'; this.figure.play('Gå', { speed: 1.22 }); }
      if (flat(this, head) < GUARD.stabs && Math.abs(head.y - 0.7 - this.y) < 1.5) { this.state = 'stikk'; this.time = 0; this.stuck = false; this.figure.play('Angrep', { once: true, fade: 0.08 }); this.voice.once('sving', 0.9); }
    } else if (this.state === 'stikk') {
      show = 1;
      // Du rekker å komme deg unna mens den løfter spydet.
      if (!this.stuck && this.time > GUARD.spear[0]) {
        this.stuck = true;
        const off = Math.atan2(head.x - this.x, head.z - this.z) - this.heading;
        if (flat(this, head) < GUARD.spear[1] && Math.cos(off) > 0.5 && Math.abs(head.y - 0.7 - this.y) < 1.5) what = 'tatt';
      }
      if (this.time > 1) { this.state = 'jager'; this.time = 1; this.figure.play('Jakt', { fade: 0.15, speed: 0.65 }); }
    } else if (this.state === 'hjem') {
      if (!this.go(delta, this.home, GUARD.walk * 1.4) || flat(this, this.home) < 0.3) { this.state = 'vakt'; this.wait = 1; this.goal = null; this.figure.play('Stå'); }
      if (!blind && this.time > 1.5 && (this.hungry || flat(this, this.home) < GUARD.leash * 0.6) && this.sees(head)) { this.state = 'brøl'; this.time = 0; }
    }
    uRed.value = ['jager', 'stikk'].includes(this.state) ? 1 : Math.min(1, this.time / GUARD.alarm) * show;
    uMuch.value += (show - uMuch.value) * Math.min(1, delta * 10);
    this.place(delta);
    return what;
  }

  place(delta) {
    const { root } = this;
    if (this.state !== 'nede') this.y += (this.bane.floorFor(this.x, this.z, this.y + 1.5) - this.y) * Math.min(1, delta ? delta * 10 : 1);
    // Figuren som brukes nå, har ikke gangart. Den svever litt over bakken.
    const hover = this.real ? 0 : 0.95 + 0.07 * Math.sin(air.uTime.value * 2 + this.turn);
    const s = smooth(this.fall, 0, 1);
    root.position.set(this.x, this.y + (this.real ? 0 : hover * (1 - s) + 0.3 * s) - (this.state === 'nede' ? 0.7 * smooth(this.time, GUARD.gone - GUARD.sinks, GUARD.gone) : 0), this.z);
    root.rotation.set(0, this.heading, 0);
    if (!this.real) {
      const lean = this.state === 'jager' ? 0.35 : 0.08;
      this.figure.root.rotation.set(lean * (1 - s) - 1.5 * s, 0, 0.05 * Math.sin(air.uTime.value * 1.3 + this.turn));
    }
    this.sign.visible = this.up && this.sign.material.uniforms.uMuch.value > 0.01;
    this.position.set(this.x, this.y + 1.15, this.z);
    if (this.body?.file.rough) {
      const { mesh, fine, file: { rough } } = this.body;
      const far = this.coarse ? Infinity : flat(this, this.game.head); // coarse er satt når det er mange av dem, se holdut.js
      if (far > AWAY[1]) {
        for (const [name, points] of Object.entries(fine.attributes)) if (!rough.attributes[name]) rough.setAttribute(name, points); // de samme hjørnene
        mesh.geometry = rough;
      } else if (far < AWAY[0]) mesh.geometry = fine;
    }
    this.figure.update(delta, this.game.head);
    if (this.up) this.poise?.update(delta, { x: this.x, y: this.y, z: this.z, heading: this.heading, look: this.watching(), eager: this.keen });
    this.shadow.lay(this.x, this.y, this.z, 0.8 * (this.state === 'nede' ? 1 - smooth(this.time, GUARD.gone - GUARD.sinks, GUARD.gone) : 1), this.figure);
    this.voice.update?.(root.position, this.game.head, { present: this.up && !this.game.light, chasing: this.state === 'jager' });
  }

  // Er den etter deg?
  get keen() { return ['brøl', 'jager', 'stikk', 'alarm'].includes(this.state); }

  // Det den ser på: deg når den er etter deg, eller lyden den hørte.
  watching() { return this.keen ? this.game.head : this.lure ? { x: this.lure.x, y: this.y + 1, z: this.lure.z } : null; }

  // Titanen tråkket på den.
  crush() { if (this.up) { this.hit({ x: 0, z: 1 }); this.root.visible = this.stars.visible = false; this.state = 'borte'; } }

  dispose() {
    this.voice.stop?.();
    this.sign.geometry.dispose();
    this.sign.material.dispose();
    this.stars.geometry.dispose();
    this.stars.material.dispose();
    this.stars.removeFromParent();
    this.figure.dispose();
    this.root.removeFromParent();
  }
}
