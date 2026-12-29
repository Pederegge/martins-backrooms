// Det man kan gjøre på toppen av jungelen, dag og natt: sette seg ved bålene, grille på pinne, tromme så flammene vokser, drive kokosnøttkafé og slippe himmellykter.
// I brillene tar man på tingene og holder dem med avtrekkeren eller sideknappen. A brukes bare til å sette seg. På skjerm er alt F, og klikk.
// Vennene ser hva du holder, hører trommene og ser lyktene dine. Stedene står i toppkrok.js.
import * as THREE from 'three';
import { Pile, air } from './ruinlys.js';
import { follows } from './flokk.js';
import { play } from './oppgaver.js';
import { BELL, CUPS, DRUMS, HEARTHS, JARS, RACKS, SITS, TASTES, cup } from './toppkrok.js';
import { FIRE } from './toppkart.js';
import { night } from './villstoff.js';

const EYE = 0.62;                 // øynene over det du sitter på
const NEAR = 1.9;                 // så nær må du være for å sette deg, og for å bruke noe på skjerm
const REACH = 0.22;               // så nær må hånden være
const STICK = 0.62;               // så lang er pinnen
const COOK = [2.2, 4.5, 11];      // sekunder over ilden: lunken, gyllen, brent
const SIPS = 3;
const [FLY, HANG, WILD] = [20, 10, 14]; // lykter i lufta fra dere, på stativene, og de som alltid driver langt borte
const LIVES = 100;                // sekunder en lykt flyr
const HIT = 0.9;                  // meter i sekundet nedover før det blir et trommeslag
const WARM = 0.09;                // så mye flammen vokser for hvert slag

const { clamp } = THREE.MathUtils;
const V = (...a) => new THREE.Vector3(...a);
const UP = V(0, 1, 0);
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const tilted = (h) => h.direction.clone().addScaledVector(h.up ?? UP, 0.45).normalize(); // pinnen peker litt opp, så du ser den forbi armen
const short = (x) => Math.round(x * 100) / 100;
const sure = (x, most = 500) => Number.isFinite(x) && Math.abs(x) < most;
const KINDS = ['pinne', 'kopp', 'lykt', 'ting']; // ting er alt annet man kan holde, se landsby.js
const FORMS = [5, 4, 1, 16];

// Pinnen med noe mykt og søtt på: rå, lunken, gyllen, brent og spist opp.
const SKIN = [[3.5, 3.3, 2.9], [3.4, 2.7, 1.7], [2.9, 1.5, 0.45], [0.16, 0.12, 0.1]];
function stick(state) {
  const p = new Pile();
  p.rod([0, 0, 0.12], [0, 0, -STICK], 0.008, [1.4, 1.1, 0.75], 6);
  if (state < 4) p.add(new THREE.CapsuleGeometry(0.033, 0.05, 5, 12), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, 0, -STICK + 0.03), SKIN[state], 0.3);
  return p;
}
const stateOf = (t) => (t.eaten ? 4 : COOK.filter((s) => t.cook > s).length);

// Himmellyktene: alle er samme form i ett tegnekall, og skinnet rundt dem er ett til. Hvor de er, regnes ut fra når de ble sluppet.
const MOVE = /* glsl */`
  attribute vec4 spot; attribute vec4 more; uniform float uTime, uNight;
  // more er når den ble sluppet, størrelsen, tilfeldig tall, og 0 = henger, 1 = flyr, 2 = driver i det fjerne
  vec4 lantern() {
    vec3 at = spot.xyz; float size = more.y, t = uTime - more.x;
    if (more.w > 1.5) { t = mod(uTime * 0.8 + more.z * 150.0, 150.0); size *= smoothstep(0.0, 6.0, t) * smoothstep(150.0, 120.0, t) * smoothstep(0.35, 0.8, uNight); }
    if (more.w > 0.5) {
      at.y += 0.55 * t + 0.4 * (1.0 - exp(-t));
      at.x += 0.16 * t * (0.6 + more.z) + 0.5 * sin(t * 0.31 + more.z * 20.0) * min(1.0, t * 0.1);
      at.z += -0.10 * t + 0.5 * cos(t * 0.27 + more.z * 31.0) * min(1.0, t * 0.1) - 0.5 * cos(more.z * 31.0) * min(1.0, t * 0.1);
      if (more.w < 1.5) size *= smoothstep(${LIVES}.0, ${LIVES - 12}.0, t);
    }
    return vec4(at, size);
  }
  float flicker() { return 0.88 + 0.08 * sin(uTime * 7.0 + more.z * 60.0) + 0.04 * sin(uTime * 17.0 + more.z * 90.0); }`;

function lanterns() {
  const total = HANG + FLY + WILD + 8; // de åtte siste er de som holdes i hendene, dine og vennenes
  const spot = new THREE.InstancedBufferAttribute(new Float32Array(total * 4), 4);
  const more = new THREE.InstancedBufferAttribute(new Float32Array(total * 4), 4);
  const dress = (from) => {
    const g = new THREE.InstancedBufferGeometry();
    g.index = from.index;
    g.setAttribute('position', from.attributes.position);
    g.setAttribute('spot', spot);
    g.setAttribute('more', more);
    g.instanceCount = total;
    return g;
  };
  const uniforms = { ...air, uNight: night };
  // Papiret: smalt nederst, buet ut og lukket øverst.
  const paper = new THREE.LatheGeometry([[0.001, 0.02], [0.1, 0], [0.135, 0.1], [0.16, 0.24], [0.15, 0.34], [0.09, 0.41], [0.001, 0.43]].map(([r, y]) => new THREE.Vector2(r, y)), 12);
  const body = new THREE.Mesh(dress(paper), new THREE.ShaderMaterial({
    uniforms, side: THREE.DoubleSide,
    vertexShader: `${MOVE} varying float vHigh, vLit, vRib; void main() {
      vec4 l = lantern(); vHigh = position.y / 0.43; vLit = flicker(); vRib = atan(position.x, position.z);
      gl_Position = l.w > 0.001 ? projectionMatrix * viewMatrix * vec4(l.xyz + position * l.w, 1.0) : vec4(2.0, 2.0, 2.0, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform float uDim, uNight; varying float vHigh, vLit, vRib;
      void main() {
        vec3 c = mix(vec3(1.0, 0.62, 0.17), vec3(0.62, 0.1, 0.02), smoothstep(0.0, 1.0, vHigh)) * vLit;
        c *= 0.86 + 0.14 * smoothstep(0.0, 0.25, abs(sin(vRib * 3.0)));
        if (vHigh < 0.06) c = vec3(1.0, 0.92, 0.66);
        gl_FragColor = vec4(mix(c * 0.8 + 0.08, c, uNight) * uDim, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  const shine = new THREE.Mesh(dress(new THREE.PlaneGeometry(1, 1)), new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `${MOVE} varying vec2 vAt; varying float vLit; void main() {
      vec4 l = lantern(); vec3 at = l.xyz + vec3(0.0, 0.17 * l.w, 0.0);
      vec3 view = at - cameraPosition; float d = length(view); view /= d;
      vec3 right = normalize(cross(view, vec3(0.0, 1.0, 0.0)) + 1e-5), up = cross(right, view);
      vAt = position.xy * 2.0; vLit = flicker() * (0.1 + 0.9 * uNight) * min(1.0, l.w) * (0.22 + 0.78 * smoothstep(1.5, 9.0, d));
      at += (right * position.x + up * position.y) * (1.1 * l.w + 0.012 * d) - view * 0.2;
      gl_Position = l.w > 0.001 ? projectionMatrix * viewMatrix * vec4(at, 1.0) : vec4(2.0, 2.0, 2.0, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform float uDim; varying vec2 vAt; varying float vLit;
      void main() { float g = max(0.0, 1.0 - length(vAt)); gl_FragColor = vec4(vec3(1.0, 0.5, 0.16) * (g * g * 0.42) * vLit * uDim, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  shine.renderOrder = 6;
  body.frustumCulled = shine.frustumCulled = false;
  const set = (i, [x, y, z], born, size, seed, way) => { spot.setXYZW(i, x, y, z, 0); more.setXYZW(i, born, size, seed, way); spot.needsUpdate = more.needsUpdate = true; };
  let n = 0;
  for (const r of RACKS) for (let k = 0; k < HANG / RACKS.length; k++) set(n++, [r.x - 0.44 + k * 0.22, r.h + 0.93 - 0.08 * (k % 2), r.z], 0, 0.72, k * 0.37 + r.x, 0);
  n = HANG + FLY;
  for (let k = 0; k < WILD; k++) { const a = k * 2.4; const r = 45 + 9 * k; set(n++, [56 + Math.sin(a) * r, 26 - k, 40 - Math.cos(a) * r], 0, 2, (k * 0.618) % 1, 2); }
  return { body, shine, set, next: 0 };
}

// Det toppen har. leirkos.js bruker de samme lekene med sine egne steder.
const PEAK = { topic: 'topp', SITS, JARS, CUPS, RACKS, BELL, DRUMS, HEARTHS, fire: FIRE, drumming: 'Drum to feed the fire!' };

export class TopPlay {
  constructor(chapter, kit = PEAK) {
    const { game, top } = chapter;
    this.kit = kit;
    Object.assign(this, { chapter, game, top, time: 0, held: { L: null, R: null }, down: { L: true, R: true }, last: {}, rung: 0, struck: kit.DRUMS.map(() => -9), heat: 0, resting: null, near: null, theirs: new Map(), said: new Set() });
    this.group = new THREE.Group();
    (kit.parent ?? top.group).add(this.group);
    this.lamps = kit.RACKS.length ? lanterns() : null;
    if (this.lamps) this.group.add(this.lamps.body, this.lamps.shine);
    this.forms = { pinne: [0, 1, 2, 3, 4].map((s) => stick(s).geometry()), kopp: [0, 1, 2, -1].map((t) => { const p = new Pile(); cup(p, [0, -0.02, 0], t); return p.geometry(); }) };
    this.tip = this.label();
    const { room } = game.together ?? {};
    this.deaf = room?.hear(kit.topic, (d, seat) => this.heard(d, seat));
  }

  get on() { return this.top.open && !this.chapter.story && !this.game.trip; }

  // --- Skiltet over det man kan bruke ---

  label() {
    const canvas = Object.assign(document.createElement('canvas'), { width: 256, height: 80 });
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    const mesh = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, depthTest: false, fog: false }));
    mesh.scale.set(0.4, 0.125, 1);
    mesh.renderOrder = 20;
    mesh.visible = false;
    this.group.add(mesh);
    return Object.assign(mesh, { map, pen: canvas.getContext('2d'), words: '' });
  }

  write(words) {
    const { tip, game } = this;
    if (tip.words === words + game.inVR) return;
    tip.words = words + game.inVR;
    const { pen } = tip;
    pen.clearRect(0, 0, 256, 80);
    pen.fillStyle = 'rgba(40, 22, 8, .86)';
    pen.beginPath();
    pen.roundRect(4, 4, 248, 72, 36);
    pen.fill();
    pen.fillStyle = '#ffcf4a';
    pen.beginPath();
    pen.arc(42, 40, 27, 0, 7);
    pen.fill();
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.font = '900 38px ui-rounded, system-ui, sans-serif';
    pen.fillStyle = '#3a2412';
    pen.fillText(game.inVR ? 'A' : 'F', 42, 42);
    pen.fillStyle = '#ffeec4';
    pen.font = '800 38px ui-rounded, system-ui, sans-serif';
    pen.fillText(words, 160, 42, 170);
    tip.map.needsUpdate = true;
  }

  // Sier noe den første gangen det gjelder.
  once(key, words, seconds = 3.5) { if (this.said.has(key)) return; this.said.add(key); this.game.say(words, seconds); }

  sound(name, at, more) { this.game.sound?.from(name, [at.x, at.y, at.z], { reach: 6, ...more }); }

  // --- Alt man kan bruke ---

  // Stedene, med hvor de er og hva man gjør der. hand er det man tar i med hendene, og ellers er det A.
  *things() {
    const { SITS, JARS, CUPS, RACKS, BELL, DRUMS } = this.kit;
    for (const s of SITS) if (!this.taken(s)) yield { what: 'sit', at: V(s.x, s.y + 0.25, s.z), s };
    for (const j of JARS) yield { what: 'roast', hand: true, at: V(j.x, j.h + 0.45, j.z) };
    for (const c of CUPS) yield { what: 'drink', hand: true, at: V(c.x, c.y, c.z), taste: c.taste };
    for (const r of RACKS) yield { what: 'lantern', hand: true, at: V(r.x, r.h + 1.0, r.z), wide: 0.5 };
    if (BELL) yield { what: 'ring', at: V(BELL.x, BELL.y, BELL.z), touch: true };
    for (const [i, d] of DRUMS.entries()) yield { what: 'drum', at: V(d.x, d.y, d.z), touch: true, i };
    if (this.day) yield* this.day.offers();
  }

  // Dagen til Pip, Bo og Kiki, se vennedag.js.
  get day() { return this.chapter.life?.day ?? null; }

  shapeOf(t) { return stateOf(t); }

  // Sitter en venn der fra før?
  taken(s) { for (const g of this.guests()) if (flat(g.head, s) < 0.55 && Math.abs(g.head.y - s.y - EYE) < 0.7) return true; return Boolean(this.day?.mates.some((m) => m.act?.held && flat(m, s) < 0.5)); }

  *guests() { for (const g of this.game.together?.guests.values() ?? []) if (g.shown) yield g; }

  look() {
    const { game, resting } = this;
    if (this.held.R && !game.inVR) { // ser du på en venn mens du holder noe, kan du gi det bort
      const m = this.day?.hello.taker;
      return m ? { what: 'give', at: m.at(0, 0.95, 0), friend: m } : null;
    }
    let best = null;
    for (const t of this.things()) {
      if (game.inVR && t.what !== 'sit') continue;
      if (resting && t.what === 'sit') continue;
      const far = flat(t.at, game.head);
      if (far > NEAR || Math.abs(t.at.y - game.head.y) > 1.5) continue;
      const straight = t.at.clone().sub(game.head).normalize().dot(game.forward);
      const score = straight - far * 0.08;
      if ((straight > 0.82 || (t.what === 'sit' && far < 0.6)) && (!best || score > best.score)) best = { ...t, score };
    }
    const m = best || resting ? null : this.day?.hello.facing(2.3, 0.93); // ser du på en venn, kan du be den bli med
    if (m?.act?.name === 'five' && m.act.asks && !m.act.hit) return { what: 'high five', at: m.at(0, 1.3, 0), friend: m };
    return m && !m.item ? { what: follows(m.id) ? 'stay here' : 'team up', at: m.at(0, 1.12, 0), friend: m } : best;
  }

  // --- Knappene ---

  // Svarer ja hvis det var noe å gjøre her.
  press() {
    if (!this.on) return false;
    if (this.game.inVR) {
      if (this.resting) this.getUp(); else if (this.near?.what === 'high five') this.day.hello.five(this.near.friend); else if (this.near?.friend) this.day.hello.team(this.near.friend); else if (this.near) this.rest(this.near.s); else return false;
      return true;
    }
    if (this.held.R) { if (!(this.near?.what === 'give' && this.day.hello.give('R', this.near.friend))) this.use('R'); return true; }
    if (this.near) { this.act(this.near); return true; }
    if (this.resting) { this.getUp(); return true; }
    return false;
  }

  click() { return this.on && !this.game.inVR && Boolean(this.held.R || (this.near && this.near.what !== 'sit' && !this.near.friend)) && this.press(); }

  act(t) {
    if (t.what === 'high five') this.day.hello.five(t.friend);
    else if (t.friend && t.what !== 'take') this.day.hello.team(t.friend);
    else if (t.what === 'sit') this.rest(t.s);
    else if (t.what === 'ring') this.ring();
    else if (t.what === 'drum') this.drum(t.i, 0.7);
    else this.take('R', t);
  }

  // På skjerm: spis, drikk eller slipp det du holder.
  use(side) {
    const t = this.held[side];
    if (t.kind === 'pinne') { if (t.cook > COOK[0] && !t.eaten) this.eat(t); else this.drop(side); } else if (t.kind === 'kopp') { if (t.left > 0) this.sip(t); else this.drop(side); } else if (t.kind === 'ting' && this.work(side, t)) return; else this.drop(side);
  }

  work() { return false; } // F med en ting i hånden. Svarer ja hvis den ble brukt og ikke skal slippes

  // --- Å holde noe ---

  take(side, { what, taste = 0, given, friend, form }) {
    if (friend) { // en av vennene rakte det til deg
      given = this.given(friend.item.kind, form);
      this.day.hello.take(friend);
    }
    const kind = { roast: 'pinne', drink: 'kopp', lantern: 'lykt', thing: 'ting' }[what] ?? given?.kind;
    const t = given ?? { kind, form, cook: 0, eaten: false, taste, left: SIPS, wait: 0 };
    this.held[side] = Object.assign(t, { mesh: kind === 'lykt' ? null : this.prop(), at: V(), since: this.time });
    this.sound('kokos', this.palm(side)?.at ?? this.game.head, { level: 0.35, rate: 1.7, reach: 2 });
    this.game.shudder?.(0.35, 40, side);
    if (kind === 'pinne') this.once('pinne', 'Hold it over the fire!');
    else if (kind === 'kopp') this.once('kopp', this.game.inVR ? 'Lift it to your mouth!' : 'F: drink');
    else if (kind === 'ting') this.picked(t);
    else this.once('lykt', this.game.inVR ? 'Hold it up and let go!' : 'F: let it fly');
    this.show();
  }

  picked() {}

  handle() {} // det en ting gjør mens du holder den

  prop() {
    const mesh = new THREE.Mesh(this.forms.pinne[0], this.kit.wood ?? this.top.look.mats.wood);
    mesh.frustumCulled = false;
    this.group.add(mesh);
    return mesh;
  }

  drop(side) {
    const t = this.held[side];
    if (!t) return;
    this.held[side] = null;
    t.mesh?.removeFromParent();
    if (t.kind === 'lykt') { const at = t.at.toArray().map(short); this.release(at); this.tell('lykt', { p: at }); this.once('slapp', 'Make a wish!', 3); }
    this.show();
  }

  // Hånden med det den holder. På skjerm er det et sted foran deg, litt til høyre.
  palm(side) {
    const { game } = this;
    if (game.inVR) {
      const h = game.hands()[side];
      return h && { at: h.position.clone().addScaledVector(h.direction, 0.05), way: ['pinne', 'ting'].includes(this.held[side]?.kind) ? tilted(h) : h.direction, up: h.up ?? UP };
    }
    if (side !== 'R') return null;
    const { matrixWorld } = game.camera;
    const at = (x, y, z) => V(x, y, z).applyMatrix4(matrixWorld);
    const kind = this.held.R?.kind;
    const from = kind === 'lykt' ? at(0.12, -0.34, -0.75) : kind === 'kopp' ? at(0.2, -0.19 + 0.1 * this.lift(), -0.42) : at(0.24, -0.26, -0.4);
    let to = at(0.06, -0.05, -1.2);
    // Står du ved et bål og ser mot det, holder du pinnen over flammen.
    const hearth = kind === 'pinne' && this.kit.HEARTHS.find((f) => Math.hypot(f.x - game.head.x, f.z - game.head.z) < 2.4 && Math.abs(f.y - game.head.y) < 1.8 && V(f.x, f.y + 0.3, f.z).sub(game.head).normalize().dot(game.forward) > 0.8);
    if (hearth) { to = V(hearth.x, hearth.y + 0.42, hearth.z); from.lerp(to, clamp(1 - STICK / from.distanceTo(to), 0, 1)); }
    return { at: from, way: to.sub(from).normalize(), up: UP };
  }

  lift() { const t = this.held.R; return t?.sipped ? Math.max(0, 1 - Math.abs(this.time - t.sipped - 0.25) * 4) : 0; }

  // Legger en ting i en hånd, din eller en venns.
  lay(mesh, kind, form, { at, way, up }) {
    const shape = this.forms[kind][form] ?? this.forms[kind][0];
    if (mesh.geometry !== shape) mesh.geometry = shape;
    mesh.position.copy(at);
    if (kind === 'pinne' || (kind === 'ting' && this.kit.points?.(form))) mesh.quaternion.setFromUnitVectors(V(0, 0, -1), way);
    else mesh.quaternion.setFromUnitVectors(UP, up);
  }

  hold(side, t, delta) {
    const p = this.palm(side);
    if (!p) { this.drop(side); return; }
    const { game } = this;
    t.at.copy(p.at);
    const mouth = game.head.clone().addScaledVector(game.forward, 0.07).add(V(0, -0.1, 0));
    if (t.kind === 'lykt') { t.at.y -= game.inVR ? 0.2 : 0; return; }
    if (t.kind === 'ting') { this.lay(t.mesh, 'ting', t.form, p); this.handle(side, t, delta, p, mouth); return; }
    this.lay(t.mesh, t.kind, t.kind === 'pinne' ? stateOf(t) : t.left > 0 ? t.taste : 3, p);
    if (t.kind === 'kopp') {
      t.wait -= delta;
      if (game.inVR && t.wait < 0 && p.at.distanceTo(mouth) < 0.2) this.sip(t, side);
      return;
    }
    const end = p.at.clone().addScaledVector(p.way, STICK - 0.03);
    if (t.eaten) return;
    if (game.inVR && t.cook > COOK[0] && end.distanceTo(mouth) < 0.17) { this.eat(t, side); return; }
    const over = this.kit.HEARTHS.find((f) => Math.hypot(f.x - end.x, f.z - end.z) < 0.24 + 0.35 * f.flame && end.y > f.y - 0.05 && end.y < f.y + 0.5 + f.flame);
    if (!over) return;
    const was = stateOf(t);
    t.cook += delta;
    const now = stateOf(t);
    if (Math.random() < delta * 3) game.shudder?.(0.12, 30, side);
    if (now === was) return;
    this.show();
    this.sound('ild', end, { level: 0.35, rate: 1.6, reach: 3 });
    if (now === 2) { this.sound('ping', end, { level: 0.5, rate: 1.5, reach: 3 }); game.shudder?.(0.5, 90, side); game.say(game.inVR ? 'Golden! Eat it!' : 'Golden! F: eat', 3); }
    if (now === 3) { game.spark?.(end, 10); game.say('Burnt!', 2); }
  }

  eat(t, side = 'R') {
    const { game } = this;
    const state = stateOf(t);
    t.eaten = true;
    play('grille', this.game.head);
    this.sound('blader', game.head, { level: 0.5, rate: 1.9, reach: 2 });
    game.shudder?.(0.3, 60, side);
    game.say(['', 'Warm and gooey!', 'Perfect!', 'Crunchy...'][state], 2);
    if (state === 2) game.sound?.once('sjimp-glad');
    this.show();
  }

  sip(t, side = 'R') {
    const { game } = this;
    if (t.wait > 0 || t.left <= 0) return;
    t.wait = 0.8;
    t.left--;
    t.sipped = this.time;
    this.sound('bobler', game.head, { level: 0.5, rate: 1.5, reach: 2 });
    game.shudder?.(0.2, 60, side);
    if (t.left === SIPS - 1) game.say(`${TASTES[t.taste].name}!`, 1.6);
    if (!t.left) play('drikke', game.head);
    if (!t.left) { this.sound('kokos', game.head, { level: 0.4, rate: 1.4, reach: 2 }); this.show(); }
  }

  // --- Trommer, bjelle og lykter ---

  drum(i, hard, mine = true, loud = 1) {
    if (mine && this.time - this.struck[i] < 0.09) return;
    this.struck[i] = this.time;
    const { DRUMS, fire } = this.kit;
    const d = DRUMS[i];
    this.sound('kokos', d, { level: 1.1 * loud * (0.5 + 0.6 * hard), rate: 0.42 + 0.3 * (d.rate - 0.5), reach: 9 });
    this.sound('kroppsfall', d, { level: 0.7 * loud * (0.5 + 0.6 * hard), rate: 1.9 * d.rate + 0.3, reach: 8 });
    this.game.world.puffs?.ring(d.x, d.y + 0.02, d.z, d.r, { many: 4, size: 0.12, seconds: 0.4, up: 0.3 });
    const was = this.heat;
    this.heat = Math.min(1, this.heat + WARM);
    if (was < 0.95 && this.heat >= 0.95) { this.game.spark?.(V(fire.x, d.y + 0.4, fire.z), 26); this.sound('ild', V(fire.x, d.y, fire.z), { level: 1, rate: 0.8, reach: 9 }); }
    if (loud === 1) this.day?.drummed(i, hard);
    this.beat?.();
    if (!mine) return;
    this.once('tromme', this.kit.drumming);
    if (this.heat >= 0.95) play('tromme', d); // først når det er blitt en rytme
    this.game.shudder?.(0.4 + 0.4 * hard, 50);
    this.tell('tromme', { i, h: short(hard) });
  }

  ring(mine = true) {
    if (this.time - this.rung < 0.25) return;
    this.rung = this.time;
    const { BELL: bell } = this.kit;
    this.sound('metall', bell, { level: 0.5, rate: 3.2, reach: 12 });
    this.sound('ping', bell, { level: 0.6, rate: 2, reach: 12 });
    if (!mine) return;
    this.game.shudder?.(0.35, 50);
    this.tell('bjelle', {});
    this.day?.rang(this.day.mine);
  }

  release([x, y, z]) {
    const { lamps } = this;
    const i = HANG + lamps.next;
    lamps.next = (lamps.next + 1) % FLY;
    lamps.set(i, [x, y, z], air.uTime.value, 0.9, Math.random(), 1);
    this.sound('susing', V(x, y, z), { level: 0.35, rate: 1.5, reach: 4 });
  }

  // --- Å sitte ---

  rest(s) {
    const { game } = this;
    if (this.resting || game.stuck) return;
    const back = V(game.head.x - s.x, 0, game.head.z - s.z);
    if (back.lengthSq() < 0.04) back.set(s.to ? s.x - s.to.x : 0, 0, s.to ? s.z - s.to.z : 1);
    this.resting = { s, back: back.normalize(), since: this.time, y: s.y + EYE };
    game.stuck = true;
    game.arms.letGo();
    game.arms.velocity.set(0, 0, 0);
    game.fallSpeed = 0;
    game.gliding = null;
    this.shift(s.x, s.z);
    game.low = this.resting.y - game.camera.position.y;
    this.sound('kroppsfall', V(s.x, s.y, s.z), { level: 0.25, rate: 1.8, reach: 2 });
    this.once('sitt', game.inVR ? 'A: get up' : 'Walk to get up', 2.5);
  }

  shift(x, z) {
    const { game } = this;
    game.body.position.x += x - game.head.x;
    game.body.position.z += z - game.head.z;
    game.head.x = x;
    game.head.z = z;
  }

  getUp() {
    if (!this.resting) return;
    const { game } = this;
    const { s, back } = this.resting;
    this.resting = null;
    game.stuck = false;
    if (game.trip) return;
    this.shift(s.x + back.x * 0.8, s.z + back.z * 0.8);
    game.low = game.baseAt(game.head.x, game.head.z);
  }

  sit(delta) {
    const { game, resting } = this;
    if (!game.inVR) game.low += (resting.y - game.camera.position.y - game.low) * Math.min(1, delta * 6);
    if (this.time - resting.since < 0.6) return;
    const walks = game.inVR ? game.byStick || flat(game.head, resting.s) > 1.1 : ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyV'].some((c) => game.keys.has(c));
    if (walks) this.getUp();
  }

  // --- Hendene i brillene ---

  reach(delta) {
    const { game } = this;
    if (!game.inVR) return;
    const hands = game.hands();
    const close = [...this.things()].filter((t) => t.what !== 'sit' && flat(t.at, game.head) < 2.6);
    for (const side of ['L', 'R']) {
      const hand = hands[side];
      const down = game.holding(side);
      const fresh = down && !this.down[side];
      this.down[side] = down;
      if (!hand) continue;
      if (this.held[side]) { if (!down) this.drop(side); continue; }
      const palm = hand.position.clone().addScaledVector(hand.direction, 0.06);
      const own = palm.clone().sub(game.head);
      const was = this.last[side];
      this.last[side] = own;
      if (fresh) {
        const t = close.filter((o) => o.hand && Math.abs(o.at.y - palm.y) < REACH + 0.12 && Math.max(0, Math.hypot(o.at.x - palm.x, o.at.z - palm.z) - (o.wide ?? 0)) < REACH).sort((a, b) => a.at.distanceTo(palm) - b.at.distanceTo(palm))[0];
        if (t) { this.take(side, t); continue; }
        if (this.borrow(side, palm)) continue;
      }
      if (!was) continue;
      const fell = (was.y - own.y) / Math.max(delta, 0.001);
      const speed = own.distanceTo(was) / Math.max(delta, 0.001);
      for (const t of close) if (t.touch) {
        const off = Math.hypot(t.at.x - palm.x, t.at.z - palm.z);
        if (t.what === 'drum') { const y = t.at.y + 0.03; if (fell > HIT && was.y + game.head.y > y && palm.y <= y && palm.y > y - 0.35 && off < this.kit.DRUMS[t.i].r + 0.07) this.drum(t.i, clamp(fell / 4, 0.2, 1)); } else if (speed > 0.4 && off < 0.13 && Math.abs(palm.y - t.at.y - 0.04) < 0.13) this.ring();
      }
    }
  }

  // --- Venner ---

  tell(d, more) { const { room } = this.game.together ?? {}; if (room?.inside && !room.alone) room.tell(this.kit.topic, { d, ...more }); }

  // Sier hva du holder. form er 0 til 4, og hva den betyr, kommer an på tingen.
  show() {
    const row = (t) => (t ? [KINDS.indexOf(t.kind), t.kind === 'pinne' ? stateOf(t) : t.kind === 'kopp' ? (t.left > 0 ? t.taste : 3) : t.form ?? 0] : null);
    this.tell('holder', { l: row(this.held.L), r: row(this.held.R) });
  }

  heard(d, seat) {
    if (!d || typeof d !== 'object') return;
    if (d.d === 'holder') {
      const row = (a) => (Array.isArray(a) && KINDS[a[0]] && Number.isInteger(a[1]) && a[1] >= 0 && a[1] < FORMS[a[0]] ? { kind: KINDS[a[0]], form: a[1] } : null);
      const was = this.theirs.get(seat);
      const now = { L: row(d.l), R: row(d.r) };
      for (const s of ['L', 'R']) {
        const mesh = was?.[s]?.mesh;
        if (now[s] && now[s].kind !== 'lykt') now[s].mesh = mesh ?? this.prop(); else mesh?.removeFromParent();
      }
      this.theirs.set(seat, now);
      return;
    }
    if (d.d === 'tar') { // en venn tok det du holdt fram
      const side = d.s === 'L' ? 'L' : 'R';
      const t = this.held[side];
      if (d.til !== this.game.together.room.seat || !t || t.kind === 'lykt') return;
      this.held[side] = null;
      t.mesh?.removeFromParent();
      this.game.shudder?.(0.4, 60, side);
      this.show();
      return;
    }
    if (!this.on) return;
    if (this.day?.hears(d, seat)) return;
    if (d.d === 'tromme' && this.kit.DRUMS[d.i]) this.drum(d.i, clamp(Number(d.h) || 0.5, 0.2, 1), false);
    else if (d.d === 'bjelle' && this.kit.BELL) { this.ring(false); this.day?.rang(seat); }
    else if (d.d === 'lykt' && this.lamps && Array.isArray(d.p) && d.p.length === 3 && d.p.every((x) => sure(x))) this.release(d.p);
    else if (d.d === 'klokke') this.top.strike(clamp(Number(d.h) || 0.7, 0, 1), false);
    else if (d.d === 'tid' && Number.isInteger(d.s) && d.s >= 0 && d.s < 10 && sure(d.t, 1000)) this.agree(d.s, d.t);
  }

  // Tar det en venn holder fram til deg.
  borrow(side, palm) {
    for (const g of this.guests()) for (const s of ['L', 'R']) {
      const t = this.theirs.get(g.seat)?.[s];
      const at = t?.at;
      if (!at || t.kind === 'lykt' || at.distanceTo(palm) > REACH) continue;
      this.tell('tar', { til: g.seat, s });
      const { kind, form } = t;
      t.mesh.removeFromParent();
      this.theirs.get(g.seat)[s] = null;
      this.take(side, { given: this.given(kind, form) });
      return true;
    }
    return false;
  }

  // Det du fikk av en annen, slik det var.
  given(kind, form) { return { kind, form, cook: ([0, COOK[0], COOK[1], COOK[2], 0][form] ?? 0) + 0.01, eaten: kind === 'pinne' && form === 4, taste: form % 3, left: kind === 'kopp' && form === 3 ? 0 : SIPS, wait: 0.6 }; }

  // Det er like sent hos alle. Den av dere som er her oppe og kom først, bestemmer.
  agree(step, time) {
    const { clock } = this.top;
    if (this.top.held || this.top.goal !== undefined || (step === clock.step && Math.abs(time - clock.time) < 4)) return;
    this.top.jump(step, time);
  }

  others(delta) {
    const { room } = this.game.together ?? {};
    if (!room?.inside || room.alone) { for (const both of this.theirs.values()) for (const s of ['L', 'R']) both[s]?.mesh?.removeFromParent(); this.theirs.clear(); return; }
    let first = true;
    for (const g of this.guests()) if (g.seat < room.seat && g.head.y > 30) first = false;
    this.wait = (this.wait ?? 0) - delta;
    if (this.wait < 0) { this.wait = 4; if (first && this.lamps && this.top.goal === undefined) this.tell('tid', { s: this.top.clock.step, t: short(this.top.clock.time) }); this.show(); }
    for (const [seat, both] of this.theirs) {
      const g = this.game.together.guests.get(seat);
      for (const side of ['L', 'R']) {
        const t = both[side];
        if (!t) continue;
        t.at = null;
        if (t.mesh) t.mesh.visible = Boolean(g?.shown);
        if (!g?.shown) continue;
        const h = g.hands[side];
        const way = h?.direction ?? g.forward;
        const at = h ? h.position.clone().addScaledVector(way, 0.05) : g.head.clone().addScaledVector(g.forward, 0.42).add(V(0, -0.26, 0)).addScaledVector(V().crossVectors(g.forward, UP), 0.2);
        t.at = at;
        if (t.mesh) this.lay(t.mesh, t.kind, t.form, { at, way: h && (t.kind === 'pinne' || t.kind === 'ting') ? tilted(h) : way, up: h?.up ?? UP });
      }
    }
  }

  // Lyktene i hendene ligger bakerst i den samme haugen som resten.
  carry() {
    const { lamps } = this;
    if (!lamps) return;
    const at = [this.held.L, this.held.R].filter((t) => t?.kind === 'lykt').map((t) => t.at);
    for (const both of this.theirs.values()) for (const s of ['L', 'R']) if (both[s]?.kind === 'lykt' && both[s].at) at.push(both[s].at.clone().add(V(0, -0.2, 0)));
    at.push(...this.day?.lamps ?? []);
    if (!at.length && !this.carried) return;
    this.carried = at.length;
    for (let i = 0; i < 8; i++) lamps.set(HANG + FLY + WILD + i, (at[i] ?? V()).toArray(), 0, at[i] ? 0.9 : 0, i * 0.3, 0);
  }

  // ---

  update(delta) {
    this.time += delta;
    this.heat = Math.max(0, this.heat - delta * 0.12);
    const { on, tip, group } = this;
    group.visible = on;
    if (!on) {
      tip.visible = false;
      this.near = null;
      if (this.resting) this.getUp();
      for (const side of ['L', 'R']) if (this.held[side]) { this.held[side].mesh?.removeFromParent(); this.held[side] = null; this.show(); }
      return;
    }
    this.reach(delta);
    for (const side of ['L', 'R']) if (this.held[side]) this.hold(side, this.held[side], delta);
    this.others(delta);
    this.carry();
    if (this.resting) this.sit(delta);
    this.near = this.resting && this.game.inVR ? null : this.look();
    tip.visible = Boolean(this.near);
    if (this.near) { this.write(this.near.name ?? this.near.what); tip.position.copy(this.near.at).add(V(0, this.near.what === 'sit' ? 0.3 : 0.25, 0));
      const near = Math.min(1, tip.position.distanceTo(this.game.head) / 1.5); // tett inntil blir skiltet mindre, så det ikke dekker bildet
      tip.scale.set(0.4 * near, 0.125 * near, 1);
    }
  }

  leave() {
    if (this.resting) this.getUp();
    this.deaf?.();
    for (const list of Object.values(this.forms)) for (const g of list) g.dispose();
  }
}
