// Titanen i ruinbyen. Den er stengt inne av murene, og leter etter deg med et lys fra øynene.
// Her bestemmes hvor den går, hva den ser og hvor den tramper. Figuren ligger i monstre/titan.js, og får bare vite hvor føttene skal stå.
import * as THREE from 'three';
import { GLANCE } from './lett.js';
import { air } from './ruinlys.js';
import { join, shared } from './flater.js';
import { gap as flat } from './smaatt.js';
import { STREAK, STREAK_LIGHT, strip } from './striper.js';

// Alle tider er i sekunder, og avstander i meter.
export const TITAN = {
  tall: 26,
  sole: [1.35, 2.3],   // halve bredden og lengden på fotsålen
  stride: 8.5,         // det lengste steget
  walk: [1.0, 0.65],    // så lenge varer et steg når den leter, og når den jager
  follow: 0.6,         // skyggen følger deg så lenge
  locked: 1.35,        // og så lenge står den stille før foten kommer
  slam: 0.3,           // den siste delen av det, når foten faller
  rest: [0.45, 0.25],   // pusten mellom hvert tramp, til å begynne med og når strømmen er på
  reach: 16,           // så nær må den være for å trampe
  runs: 1.4,           // løper du fortere enn dette, sikter den dit du er på vei. Da må du svinge
  gaze: 6.5,           // så bredt er lyset fra øynene på bakken, i radius
  sweep: [17, 40],     // så fort flytter blikket seg når den leter, og når den jager
  close: 12,           // er du så nær, merker den deg uten å se rett på deg
  lost: 4.5,           // så lenge må du være i dekning før den mister deg
  peep: 0.5,          // så lenge må den se deg for å finne deg igjen når du nettopp er kommet i dekning. Et glimt i kanten av taket holder ikke
  leave: 22,           // har den mistet deg, går den vekk så lenge uten å kikke under takene
  gone: [26, 44],      // og så langt fra deg leter den da
  search: 18,          // og så lenge leter den rundt der den så deg sist
  mild: 3,             // og så lenge etterpå er den treg til å få øye på deg igjen, så du rekker videre til neste tak
  patience: [9, 6],    // har du sittet så lenge på samme sted, kommer den og kikker inn. Kortere når strømmen er på
  curious: [17, 9],    // så ofte kikker den under et tak i nærheten av deg, selv om den ikke vet hvor du er
  rests: [2, 0.7, 3],  // har den kikket så mange ganger der du holder til, venter den lenger for hver gang etterpå, så mye, og ikke mer enn så mange ganger
  peeks: 1.9,          // og så lenge ser den etter der
  // Fra den bøyer seg: ansiktet er nede, hånden kommer, og den når fram.
  down: 1.6, hand: 5.6, grab: 7,
  // Er du oppe på et hus, slår den etter deg: hånden er løftet, slår til, og er tilbake. near er hvor langt unna den kan stå.
  // roofs: kjempen ser deg og slår etter deg på åpne tak. Av betyr at takene er trygge.
  roofs: true,
  swat: { up: 1.9, hit: 2.2, back: 3.6, near: 15, wide: 2.1 },
  // Rasende: porten går opp, og den vil ikke slippe deg ut. Farten på stegene, pausen mellom dem og hvor fort kroppen snur seg.
  // tramp er hvor fort hvert tramp kommer, leave og gone er det samme som over, og hears er sekunder i det fri før den har hørt deg uansett.
  rage: { walk: 0.76, pause: 0.03, turn: 2.6, sweep: 1.5, tramp: 0.84, leave: 5, gone: [6, 18], hears: 3 },
  slip: 2.4,           // så langt må du flytte deg for å komme unna hånden
};

const [PALE, RED] = [new THREE.Color(1, 0.82, 0.45), new THREE.Color(1, 0.09, 0.03)];
const smooth = THREE.MathUtils.smoothstep;
const way = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const mix = THREE.MathUtils.lerp;

// Skyggen på bakken der foten kommer. Den legger seg etter bakken under.
function warning() {
  const g = new THREE.PlaneGeometry(1, 1, 8, 12).rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...air, uMuch: { value: 0 }, uClose: { value: 0 } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    vertexShader: 'varying vec2 vAt; void main() { vAt = uv * 2.0 - 1.0; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      uniform float uMuch, uClose, uTime; varying vec2 vAt;
      void main() {
        float r = length(vAt * vec2(1.0 + 0.12 * vAt.y, 1.0));
        float soft = mix(0.75, 0.12, uClose);
        float a = smoothstep(1.0, 1.0 - soft, r) * uMuch * mix(0.45, 0.9, uClose);
        float rim = smoothstep(0.1, 0.0, abs(r - 0.93)) * uMuch * (0.35 + 0.65 * uClose);
        gl_FragColor = vec4(mix(vec3(0.0), vec3(0.42, 0.03, 0.01), rim), max(a, rim * 0.85));
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 3;
  const start = g.attributes.position.array.slice();
  return {
    mesh,
    lay(at, heading, bane, sole) {
      const p = g.attributes.position;
      const [c, s] = [Math.cos(heading), Math.sin(heading)];
      for (let i = 0; i < p.count; i++) {
        const [u, v] = [start[i * 3] * 2 * sole[0] * 1.25, -start[i * 3 + 2] * 2 * sole[1] * 1.2];
        const [x, z] = [at.x + u * c + v * s, at.z - u * s + v * c];
        p.setXYZ(i, x, bane.topAt(x, z) + 0.06, z);
      }
      p.needsUpdate = true;
    },
  };
}

// Strålen fra et øye. Lyset regnes ut der blikket ditt går nærmest midten av strålen, så kantene blir myke og ingen flater synes.
class Ray {
  constructor(scene) {
    this.uniforms = { ...air, uNoise: shared.uNoise, uTint: { value: PALE.clone() }, uFrom: { value: new THREE.Vector3() }, uTo: { value: new THREE.Vector3() }, uWide: { value: new THREE.Vector2(0.2, 5) }, uMuch: { value: 0 } };
    this.mesh = new THREE.Mesh(join([new THREE.CylinderGeometry(1, 0.06, 1, 20, 1, false).translate(0, 0.5, 0), strip()]), new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */`
        uniform vec3 uFrom, uTo; varying vec3 vP, vStrip;
        ${STREAK}
        void main() {
          vP = (modelMatrix * vec4(position, 1.0)).xyz;
          vStrip = vec3(position.xz, 0.0);
          if (position.y > 5.0) { // stripa over øyet, sterkest når det ser mot deg
            vStrip.z = 1.0 + streakSeen(uFrom) * mix(0.3, 1.0, smoothstep(0.2, 0.95, dot(normalize(cameraPosition - uFrom), normalize(uTo - uFrom)))) * smoothstep(6.0, 14.0, distance(uFrom, cameraPosition));
            vP = streak(uFrom, position.xz, vec2(0.5, 0.018));
            vP = cameraPosition + (vP - cameraPosition) * 0.94;
          }
          gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
        }`,
      fragmentShader: /* glsl */`
        uniform sampler2D uNoise; uniform vec3 uTint, uFrom, uTo; uniform vec2 uWide; uniform float uMuch, uTime, uDim; varying vec3 vP, vStrip;
        ${STREAK_LIGHT}
        void main() {
          if (vStrip.z > 0.5) {
            gl_FragColor = vec4(streakLight(vStrip.xy, uTint) * (vStrip.z - 1.0) * uMuch * 1.6 * uDim, 1.0);
            #include <colorspace_fragment>
            return;
          }
          vec3 d = normalize(vP - cameraPosition), axis = uTo - uFrom, w = cameraPosition - uFrom;
          float long_ = length(axis); axis /= long_;
          float b = dot(d, axis), e = dot(axis, w), k = max(1.0 - b * b, 0.09);
          float s = max((b * e - dot(d, w)) / k, 0.0);          // så langt fram langs blikket
          float t = clamp(dot(w + d * s, axis), 0.0, long_);    // og så langt ut i strålen
          vec3 near = uFrom + axis * t;
          s = max(dot(near - cameraPosition, d), 0.0);
          vec3 at = cameraPosition + d * s;
          float wide = mix(uWide.x, uWide.y, t / long_);
          float r = length(at - near) / wide;
          float thick = exp(-r * r * 3.2) * smoothstep(1.0, 0.7, r);
          // Støv som driver gjennom lyset.
          float dust = texture2D(uNoise, at.xy * 0.045 + vec2(uTime * 0.012, -uTime * 0.02)).r * texture2D(uNoise, at.zy * 0.11 - uTime * 0.017).g;
          float out_ = t / long_;
          float glow = (0.5 / (0.25 + wide * 0.45)) * (0.55 + 0.45 / sqrt(k)) * smoothstep(1.0, 0.8, out_) * smoothstep(0.0, 0.09, out_) * (1.0 - 0.45 * out_);
          gl_FragColor = vec4(uTint * thick * glow * (0.35 + 2.6 * dust) * uMuch * uDim * smoothstep(0.3, 5.0, s) * mix(0.2, 1.0, smoothstep(9.0, 26.0, length(w))), 1.0); // helt nær skal du se ansiktet, ikke lyset
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    scene.add(this.mesh);
  }

  aim(from, to, radius, eye) {
    const long = way.subVectors(to, from).length();
    this.uniforms.uFrom.value.copy(from);
    this.uniforms.uTo.value.copy(to);
    this.uniforms.uWide.value.y = radius;
    this.mesh.position.copy(from);
    way.normalize();
    this.mesh.quaternion.setFromUnitVectors(UP, way);
    this.mesh.scale.set(radius * 1.12, long, radius * 1.12);
    // Står du inne i strålen, tegnes den fra innsiden.
    const along = Math.max(0, Math.min(long, eye.clone().sub(from).dot(way)));
    const inside = eye.distanceTo(from.clone().addScaledVector(way, along)) < 0.6 + radius * 1.2 * (along / long);
    const { material } = this.mesh;
    material.side = inside ? THREE.BackSide : THREE.FrontSide;
    material.depthTest = !inside;
  }

  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.removeFromParent(); }
}

export class Titan {
  // onStep(sted, tungt, traff, hånd) kalles hver gang en fot treffer bakken, eller hånden 'L' eller 'R' et tak.
  // onSeen(sant eller usant) kalles når den oppdager deg, og når den mister deg.
  // onPeek(hva) kalles når den går ned på huk for å se etter deg: 'ned', 'ser', 'hånd', 'bom' og 'tatt'.
  // houses er det som er i veien for blikket: { x0, z0, x1, z1, high }. area er der den kan se, og roads er der den har plass.
  constructor(game, bane, scene, { figure, houses = [], area, roads, onStep = () => {}, onSeen = () => {}, onPeek = () => {} } = {}) {
    Object.assign(this, { game, bane, figure, houses, area, roads, onStep, onSeen, onPeek });
    this.shadow = warning();
    this.beams = [-1, 1].map(() => new Ray(scene));
    this.tint = PALE.clone();
    this.spot = new THREE.Vector3();
    scene.add(figure.root, this.shadow.mesh);
    this.hide();
  }

  hide() {
    this.state = 'borte';
    this.figure.root.visible = this.shadow.mesh.visible = false;
    air.uGaze.value.set(0, 0, 0);
    for (const b of this.beams) b.mesh.visible = false;
    this.level = 0;
  }

  // Dukker opp et sted. fierce går fra 0 til 1 og gjør pausene kortere.
  appear(x, z, heading = Math.PI) {
    ({ x, z } = this.roads.nearest(x, z));
    const top = (px, pz) => this.bane.topAt(px, pz);
    const foot = (s) => { const [px, pz] = [x + Math.cos(heading) * s * 1.7, z - Math.sin(heading) * s * 1.7]; return this.roads.foothold(px, pz, top) ?? new THREE.Vector3(px, top(px, pz), pz); };
    this.feet = { L: foot(1), R: foot(-1) };
    this.facing = heading;
    this.bow = null;      // når den er på vei for å kikke inn til deg
    this.blow = null;     // når den slår etter deg på et tak
    this.still = 0;       // sekunder du har sittet på samme sted under tak
    this.nest = null;     // og stedet
    this.haunt = null;    // der den har kikket sist, og hvor mange ganger
    this.curious = 6;     // sekunder til den kikker under et tak på måfå
    this.stuck = 0;       // sekunder den har sett deg uten å komme til
    this.heading = heading;
    this.swing = null;
    this.wait = 1;
    this.roar = 0;
    this.calling = 0;
    this.turn = 'L';
    this.state = 'leter'; // leter, jager
    this.level = 0;       // hvor nær den er å oppdage deg, eller hvor lenge det er til den mister deg
    this.away = 0;        // sekunder du har vært i dekning
    this.glimpse = 0;     // sekunder den har sett deg igjen etter det
    this.leaving = 0;     // sekunder den holder seg unna etter at den mistet deg
    this.warm = 0;        // sekunder den fortsatt leter rundt der den så deg
    this.last = null;     // der den så deg sist
    this.fierce ??= 0;
    this.open = 0;        // sekunder du har vært i det fri uten at den har sett deg
    this.spot.set(x + Math.sin(heading) * 16, 0, z + Math.cos(heading) * 16);
    this.aim = null;
    this.stomps = 0;
    this.before = null;
    this.speed = new THREE.Vector3();
    this.figure.root.visible = true;
    this.figure.update(0, { feet: this.feet, heading, look: this.game.head, roar: 0 });
    this.figure.root.visible = true;
    this.drift = new THREE.Vector3();
    this.lit = 0;
    for (const b of this.beams) b.mesh.visible = true;
  }

  get at() { return { x: (this.feet.L.x + this.feet.R.x) / 2, z: (this.feet.L.z + this.feet.R.z) / 2 }; }

  // Hvor nær er den, fra 0 til 1?
  get near() { return this.state === 'borte' ? 0 : 1 - smooth(flat(this.at, this.game.head), 10, 60); }

  // Den har fått øye på deg i en film, og jager deg fra første stund.
  hunt(head) {
    this.last = head.clone();
    this.state = 'jager';
    this.level = 1;
    this.onSeen(true);
  }

  call(seconds = 2.4) {
    this.calling = seconds;
    this.game.sound?.from('titanbrol', [this.at.x, 22, this.at.z], { level: 2.6, reach: 26 });
  }

  // Jager den deg uten å se deg akkurat nå?
  get blinded() { return this.state === 'jager' && this.away > 0.3; }

  // Er det fri sikt fra øynene til deg? Hus og tak er i veien. from er et annet sted den kunne stått.
  clear(head, from = this.figure.head) {
    if (this.bane.covered(head.x, head.z)) return false;
    const up = TITAN.roofs && this.bane.perched(head.x, head.z);
    return !this.houses.some(({ x0, z0, x1, z1, high }) => {
      if (up && head.x > x0 - 1 && head.x < x1 + 1 && head.z > z0 - 1 && head.z < z1 + 1) return false; // du er oppå det
      // Den delen av siktlinjen som går gjennom huset, sett ovenfra. Den er lavest nærmest deg.
      let [a, b] = [0, 1];
      for (const [p, q, lo, hi] of [[from.x, head.x, x0, x1], [from.z, head.z, z0, z1]]) {
        const d = q - p;
        if (Math.abs(d) < 1e-6) { if (p < lo || p > hi) return false; continue; }
        const [u, v] = [(lo - p) / d, (hi - p) / d];
        a = Math.max(a, Math.min(u, v));
        b = Math.min(b, Math.max(u, v));
      }
      return a < b && mix(from.y, head.y, b) < high;
    });
  }

  // blind er sant når du er usynlig. calm er sant den første tiden, før den begynner å lete etter deg.
  update(delta, { blind = false, calm = false } = {}) {
    if (this.state === 'borte') return;
    const { game } = this;
    const { head } = game;
    // Farten din, litt jevnet ut.
    if (this.before && delta) this.speed.lerp(way.subVectors(head, this.before).divideScalar(delta).clampLength(0, 5), Math.min(1, delta * 5));
    this.before = (this.before ?? new THREE.Vector3()).copy(head);
    this.watch(delta, head, blind || calm || Boolean(game.trip || game.scare), calm);
    this.calling = Math.max(0, this.calling - delta);
    this.roar += ((this.calling > 0 ? 1 : 0) - this.roar) * Math.min(1, delta * 4);
    const target = this.bow ? this.bow.pose : this.state === 'jager' ? this.last : this.spot;
    this.hunch(delta, head, blind || calm || Boolean(game.trip || game.scare));
    if (this.bow?.time >= 0) this.peer(delta, head);
    else if (this.blow) this.swat(delta, head);
    else if (this.swing) this.move(delta);
    else {
      this.wait -= delta;
      if (this.wait <= 0) this.choose(target);
    }
    // Kroppen snur seg sakte dit den går, og hodet ser dit lyset er.
    const want = this.bow?.time >= 0 ? this.bow.pose.heading : this.facing;
    this.heading += Math.atan2(Math.sin(want - this.heading), Math.cos(want - this.heading)) * Math.min(1, delta * (this.state === 'jager' ? (this.rage ? TITAN.rage.turn : 1.4) : this.rage ? 1.6 : 0.9));
    const { bow, blow } = this;
    this.figure.update(delta, {
      feet: this.feet, heading: this.heading, look: this.spot, roar: this.roar, tint: this.tint,
      peek: bow?.much ? { at: bow.at, much: bow.much } : blow?.lean ? { at: blow.at, much: blow.lean } : null,
      reach: bow?.reach ? { side: 'R', at: bow.at, much: bow.reach, hold: 0 } : blow ? { side: blow.side, at: blow.hand, much: blow.much, hold: 0, flat: true } : null,
    });
    this.shine(delta);
  }

  // Sitter du for lenge på samme sted, kommer den bort for å se etter. Det samme om den ser deg uten å komme til med foten.
  // Med trust er alle tak trygge, og den kikker aldri inn.
  hunch(delta, head, off) {
    if (this.trust) { this.bow = null; this.still = this.stuck = 0; return; }
    if (this.blinded) this.stuck = 0; // at den ikke kom til før du gjemte deg, teller ikke når du er under et tak
    if (off) { this.still = 0; if (this.bow && !(this.bow.time >= 0)) this.bow = null; return; }
    if (this.bow) {
      // Har du flyttet deg før den er framme, gir den opp og leter videre.
      if (!(this.bow.time >= 0) && !this.bow.check && flat(this.bow.at, head) > TITAN.slip) { this.bow = null; this.still = 0; }
      return;
    }
    if (this.leaving > 0) { this.still = this.stuck = 0; return; }
    if (!this.nest || flat(this.nest, head) > 2.5) { this.nest = head.clone(); this.still = 0; }
    this.still += delta;
    const hidden = this.state === 'leter' && this.bane.covered(head.x, head.z) && this.still > mix(...TITAN.patience, this.fierce) * this.tired(head);
    if (!hidden && this.stuck < 2.5) { this.wonder(delta, head); return; }
    this.still = this.stuck = 0;
    const pose = this.roads.peep(head, this.at);
    if (!pose || flat(pose, this.at) > 60) return;
    this.bow = { pose, at: head.clone(), time: -1, much: 0, reach: 0 };
    this.last = head.clone();
    this.visited(head);
    this.onPeek('kommer');
  }

  // Den gir opp å kikke. Lette den der du forsvant, er du trygg, og den går et annet sted en stund.
  quit(bow = this.bow) {
    this.bow = null;
    if (!bow.trail) return;
    this.leaving = TITAN.leave;
    this.onPeek('borte');
  }

  // Den har vært her og kikket. Holder du deg i det samme huset, blir den mindre ivrig, og kommer du et annet sted, er den som før.
  visited(head) {
    if (!this.haunt || flat(this.haunt.at, head) > 9) this.haunt = { at: head.clone(), times: 0 };
    this.haunt.times++;
  }

  // Så mange ganger lengre er pausene akkurat her.
  tired(head) {
    const [free, more, most] = TITAN.rests;
    return this.haunt && flat(this.haunt.at, head) <= 9 ? 1 + more * THREE.MathUtils.clamp(this.haunt.times - free, 0, most) : 1;
  }

  // Den kikker under takene i nærheten av deg også når den ikke vet hvor du er. Er du der inne, ser den deg.
  wonder(delta, head) {
    if (this.state !== 'leter' || (this.curious -= delta) > 0) return;
    this.curious = 3;
    let [best, cost] = [null, 45];
    for (let i = 0; i < 6; i++) {
      const [a, r] = [Math.random() * 6.28, 3 + 15 * Math.random()];
      const [x, z] = [head.x + Math.sin(a) * r, head.z + Math.cos(a) * r];
      if (!this.bane.street(x, z) || !this.bane.covered(x, z)) continue;
      const at = new THREE.Vector3(x, this.bane.floorFor(x, z, head.y) + 0.7, z);
      const pose = this.roads.peep(at, this.at);
      const far = pose ? flat(pose, this.at) : Infinity;
      if (far < cost) [best, cost] = [{ pose, at, time: -1, much: 0, reach: 0, check: true }, far];
    }
    if (!best) return;
    this.bow = best;
    this.visited(head);
    this.curious = mix(...TITAN.curious, this.fierce) * this.tired(head) * (0.8 + 0.4 * Math.random());
  }

  // Den er framme: ansiktet ned foran åpningen, og så hånden.
  peer(delta, head) {
    const { bow } = this;
    const was = bow.time;
    bow.time += delta;
    const past = (t) => was < t && bow.time >= t;
    const { down, hand, grab, slip } = TITAN;
    if (bow.up !== undefined) {
      // Opp igjen. Først da ser den etter deg der ute.
      bow.up += delta;
      bow.much = 1 - smooth(bow.up, 0.5, 2);
      bow.reach = Math.max(0, bow.reach - delta * 0.8);
      if (bow.up < 2.4) return;
      this.bow = null;
      this.still = 0;
      if (!bow.check) this.warm = TITAN.search;
      else if (bow.trail) this.quit(bow); // ingen der, så den går et annet sted
      this.wait = 0.4;
      return;
    }
    if (past(0.05)) this.onPeek('ned');
    if (bow.check && bow.time > down) {
      bow.much = 1;
      const found = flat(bow.at, head) < (bow.trail ? 3 : 4.5) && this.bane.covered(head.x, head.z) && !this.game.skills?.active?.('usynlig');
      if (found) { Object.assign(bow, { check: false, time: down }); bow.at.copy(head); this.onPeek('ser'); } else if (bow.time > down + TITAN.peeks) bow.up = 0;
      return;
    }
    if (past(down)) this.onPeek('ser');
    if (past(hand)) this.onPeek('hånd');
    bow.much = smooth(bow.time, 0, down);
    bow.reach = 0.55 * smooth(bow.time, hand, grab);
    const gone = flat(bow.at, head) > slip;
    if (gone && bow.time > down) { bow.up = 0; this.last = head.clone(); if (bow.time > hand) this.onPeek('bom'); return; }
    if (bow.time >= grab) { bow.up = 0; this.onPeek('tatt', bow); }
  }

  // Den slår ned på taket der du står. Merket ligger stille det siste sekundet, så du rekker å komme deg unna eller inn under noe.
  swat(delta, head) {
    const { blow: w, bane, shadow } = this;
    const { up, hit, back, wide } = TITAN.swat;
    const was = w.time;
    w.time += delta;
    if (w.time < up - 1.2) { w.at.set(head.x, Math.max(0, head.y - 0.7), head.z); this.facing = Math.atan2(head.x - this.at.x, head.z - this.at.z); }
    const fall = THREE.MathUtils.clamp((w.time - up) / (hit - up), 0, 1) ** 2;
    const home = smooth(w.time, hit + 0.4, back);
    w.much = smooth(w.time, 0, up * 0.7) * (1 - home);
    // Er taket lavt, bøyer den seg ned mot det.
    w.lean = 0.75 * smooth(15 - w.at.y, 1, 9) * smooth(w.time, 0.2, up) * (1 - home);
    w.hand.copy(w.at).y += 9 * (1 - fall);
    shadow.mesh.visible = w.time < hit;
    shadow.lay(w.at, 0, { topAt: () => w.at.y }, [wide, wide]);
    const { uMuch, uClose } = shadow.mesh.material.uniforms;
    uMuch.value = smooth(w.time, 0, 0.35);
    uClose.value = smooth(w.time, 0.4, hit);
    if (was < hit && w.time >= hit) {
      this.onStep(w.at, true, Math.hypot(head.x - w.at.x, head.z - w.at.z) < wide && Math.abs(head.y - 0.7 - w.at.y) < 1.6 && !bane.covered(head.x, head.z), w.side);
    }
    if (w.time < back) return;
    this.blow = null;
    this.wait = mix(...TITAN.rest, this.fierce);
  }

  // Blikket: det sveiper over bakken, og er du i lyset uten dekning, oppdager den deg.
  watch(delta, head, off, calm) {
    const open = !off && this.clear(head);
    const { spot, state } = this;
    const hunting = state === 'jager';
    if (open) this.last = (this.last ?? new THREE.Vector3()).copy(head);
    if (this.bow?.time >= 0) this.aim = this.bow.at;
    else if (hunting) this.aim = this.last;
    else {
      this.pause = (this.pause ?? 0) - delta;
      if (!this.aim || (flat(spot, this.aim) < 0.6 && this.pause < 0)) { this.aim = this.look(head, calm); this.pause = flat(spot, this.aim) / TITAN.sweep[0] + 0.7 + 0.8 * Math.random(); }
    }
    this.warm = Math.max(0, this.warm - delta);
    this.leaving = Math.max(0, this.leaving - delta);
    this.mild = Math.max(0, (this.mild ?? 0) - delta);
    const far = flat(spot, this.aim);
    // Blikket har tyngde: det skyter fart og bremser mykt i stedet for å hoppe.
    const fast = TITAN.sweep[hunting ? 1 : 0] * (this.rage ? TITAN.rage.sweep : 1) * Math.min(1, far * (hunting ? 0.5 : 0.28));
    way.set(this.aim.x - spot.x, 0, this.aim.z - spot.z).multiplyScalar(far > 0.01 ? fast / far : 0);
    this.drift.lerp(way, 1 - Math.exp(-delta * (hunting ? 7 : 3)));
    spot.addScaledVector(this.drift, delta);
    const roof = TITAN.roofs && open && this.bane.perched(head.x, head.z) && flat(spot, head) < TITAN.gaze;
    spot.y = mix(spot.y, roof ? head.y - 0.7 : this.bane.topAt(spot.x, spot.z), 1 - Math.exp(-delta * 4));
    if (this.bow?.time >= 0) { this.seen = !this.bow.check && this.bow.time > TITAN.down; this.away = 0; return; }
    if (!hunting) {
      const seen = open && (flat(spot, head) < TITAN.gaze * 0.9 || flat(this.at, head) < TITAN.close);
      this.seen = seen;
      // Rasende hører den deg også. Du kan ikke bli stående ute i det fri uten at den kommer.
      this.open = open ? (this.open ?? 0) + delta : 0;
      if (this.rage && this.open > TITAN.rage.hears * (2 - (this.game.fierce ?? 1)) && !(this.leaving > 0)) this.level = 1;
      this.level = THREE.MathUtils.clamp(this.level + (seen ? 1.1 * GLANCE * (this.game.fierce ?? 1) * (this.mild > 0 ? 0.4 : 1) : -0.5) * delta, 0, 1);
      if (this.level < 1) return;
      this.open = 0;
      this.state = 'jager';
      this.away = this.glimpse = this.leaving = 0;
      this.stomps = 0;
      this.wait = Math.min(this.wait, 0.3);
      this.call();
      this.onSeen(true);
      return;
    }
    this.seen = open;
    this.glimpse = open ? this.glimpse + delta : 0;
    this.away = open && (this.away < 0.3 || this.glimpse > TITAN.peep) ? 0 : this.away + delta;
    if (!this.away) this.hid = null;
    else if (!this.hid && this.away > 0.8 && this.bane.covered(head.x, head.z)) this.hid = head.clone(); // der så den deg forsvinne inn under noe
    this.level = 1 - this.away / TITAN.lost;
    if (this.away < TITAN.lost || this.stomping) return;
    this.state = 'leter';
    this.level = 0;
    this.warm = 0;
    this.leaving = this.rage ? TITAN.rage.leave : TITAN.leave;
    this.bow = null;
    // Før den går, kommer den bort dit du forsvant, bøyer seg ned og ser etter. Er du der ennå, må du løpe.
    const pose = !this.trust && this.hid && this.tired(this.hid) === 1 ? this.roads.peep(this.hid, this.at) : null;
    if (pose && flat(pose, this.at) < 45) {
      this.bow = { pose, at: this.hid.clone(), time: -1, much: 0, reach: 0, check: true, trail: true };
      this.leaving = 0;
      this.visited(head);
      this.onPeek('leter');
    }
    this.hid = null;
    this.mild = TITAN.mild;
    this.aim = null;
    this.onSeen(false);
  }

  // Det neste stedet den ser. Først rundt der du ble borte, og så i gatene i nærheten av deg.
  look(head, calm) {
    const { area } = this;
    const near = this.warm > 0 && this.last ? this.last : head;
    const [least, most] = this.leaving > 0 ? (this.rage ? TITAN.rage.gone : TITAN.gone) : this.warm > 0 ? [5, 13] : calm ? [30, 45] : [3, 17];
    // Er du oppe på et hus uten noe over deg, synes du godt.
    if (TITAN.roofs && !calm && this.bane.perched(head.x, head.z) && this.clear(head) && Math.random() < 0.4) return { x: head.x + (Math.random() - 0.5) * 8, z: head.z + (Math.random() - 0.5) * 8 };
    let at = null;
    for (let i = 0; i < 20; i++) {
      const [a, r] = [Math.random() * 6.28, mix(least, most, Math.random())];
      at = { x: THREE.MathUtils.clamp(near.x + Math.sin(a) * r, area.x0, area.x1), z: THREE.MathUtils.clamp(near.z + Math.cos(a) * r, area.z0, area.z1) };
      if (this.bane.street(at.x, at.z) && flat(at, near) >= least * 0.8) break;
    }
    return at;
  }

  // Lyset fra øynene. Gult når den leter, og rødt når den har sett deg.
  shine(delta) {
    const { spot, figure, beams, tint } = this;
    tint.lerp((this.state === 'jager' && !this.blinded) || this.seen ? RED : PALE, 1 - Math.exp(-delta * 5));
    this.lit = Math.min(1, this.lit + delta);
    const ahead = spot.clone().sub(figure.head).normalize();
    const side = new THREE.Vector3(-ahead.z, 0, ahead.x).normalize().multiplyScalar(0.55);
    // Strålen går litt ned i bakken, så enden ikke synes.
    const to = spot.clone().addScaledVector(ahead, 3);
    beams.forEach((b, i) => {
      const from = figure.head.clone().addScaledVector(side, i ? 1 : -1).addScaledVector(ahead, 1.3);
      b.aim(from, to, TITAN.gaze * 0.95, this.game.head);
      b.uniforms.uTint.value.copy(tint);
      b.uniforms.uMuch.value = 0.3 * this.lit;
    });
    // Lysflekken er ikke noe eget. Den er lyset som treffer bakken, husene og bilene.
    air.uGazeFrom.value.copy(figure.head);
    air.uGazeWay.value.copy(ahead);
    air.uGazeTight.value = Math.cos(Math.atan(TITAN.gaze * 1.1 / Math.max(6, spot.distanceTo(figure.head))));
    air.uGaze.value.set(tint.r, tint.g, tint.b).multiplyScalar((1.7 - 0.8 * (1 - (tint.g - RED.g) / (PALE.g - RED.g))) * this.lit); // rødt dekker alt, så da er det svakere
  }

  get stomping() { return this.swing?.kind === 'tramp'; }

  choose(target) {
    const { feet, bane, game, roads, at } = this;
    const { head } = game;
    const hunting = this.state === 'jager' && !this.bow;
    const top = (x, z) => bane.topAt(x, z);
    if (this.bow && flat(at, this.bow.pose) < 4) {
      // Framme der den skal kikke fra. Føttene stilles pent ved siden av hverandre først.
      const { pose } = this.bow;
      for (const side of ['L', 'R']) {
        const s = side === 'L' ? 1.9 : -1.9;
        const to = roads.foothold(pose.x + Math.cos(pose.heading) * s, pose.z - Math.sin(pose.heading) * s, top, 0.8);
        if (to && flat(feet[side], to) > 0.9) { this.facing = pose.heading; this.step(side, to); return; }
      }
      this.bow.time = 0;
      return;
    }
    if (hunting && !game.trip && !game.scare && TITAN.roofs && bane.perched(head.x, head.z)) {
      if (this.away === 0 && flat(at, head) < TITAN.swat.near) {
        const side = Math.sin(this.heading - Math.atan2(head.x - at.x, head.z - at.z)) > 0 ? 'R' : 'L';
        this.blow = { side, time: 0, at: head.clone(), hand: head.clone(), much: 0, lean: 0 };
        game.sound?.from('titanloft', [head.x, head.y + 6, head.z], { level: 1.4, reach: 8 });
        return;
      }
    } else if (hunting && !game.trip && !game.scare && this.stomp(target)) return;
    const goal = this.bow ? target : roads.nearest(target.x, target.z, hunting ? 5.5 : 9);
    const path = roads.path(at, goal);
    const far = path ? path.reduce((sum, p, i) => sum + (i ? flat(p, path[i - 1]) : flat(p, at)), 0) : 0;
    if (far < (this.bow ? 0.6 : 2.5)) {
      this.facing = Math.atan2(target.x - at.x, target.z - at.z);
      this.wait = 0.4;
      if (hunting && this.away === 0) this.stuck += 0.5; // den ser deg, men kommer ikke til
      return;
    }
    // Foten settes litt til siden for veien, der den får plass. Er det trangt, går den med føttene nesten på linje.
    for (const wide of [1.6, 0.4]) for (const long of [6, 4.4, 3]) for (const side of [this.turn, this.turn === 'L' ? 'R' : 'L']) {
      const to = roads.along(path, at, Math.min(long, far + 0.5));
      const [stand, own] = [feet[side === 'L' ? 'R' : 'L'], feet[side]];
      const s = side === 'L' ? 1 : -1;
      const [fx, fz] = [Math.sin(to.way), Math.cos(to.way)];
      const place = roads.foothold(to.x + fz * s * wide, to.z - fx * s * wide, top, 2.2, (x, z) => {
        const l = Math.hypot(x - stand.x, z - stand.z);
        const beside = ((x - to.x) * fz - (z - to.z) * fx) * s;
        const ahead = (x - own.x) * fx + (z - own.z) * fz;
        return beside > (wide > 1 ? 0.5 : -0.8) && ahead > 1.2 && l > 2.2 && l < TITAN.stride && Math.hypot(x - head.x, z - head.z) > 4.5;
      }, wide > 1 ? undefined : 1.5);
      if (!place) continue;
      this.facing = to.way;
      this.step(side, place);
      return;
    }
    if (hunting && this.away === 0) this.stuck += 0.4;
    this.wait = 0.3;
    this.turn = this.turn === 'L' ? 'R' : 'L';
    if (this.bow) this.quit();
  }

  step(side, to) {
    const from = this.feet[side].clone();
    const hunting = this.state === 'jager' || this.bow;
    this.swing = { kind: 'steg', side, time: 0, from, to, lift: Math.max(4.2, this.roads.over(from, to) - Math.max(from.y, to.y) + 1.6), long: TITAN.walk[hunting ? 1 : 0] * (this.rage ? TITAN.rage.walk : 1) * (0.85 + 0.15 * Math.random()) };
  }

  // Løfter en fot over deg, om den har plass til å sette den ned der. Svarer sant når den gjør det.
  stomp(target) {
    const { feet, roads, at } = this;
    if (this.away > 1.5) return false; // du er under et tak, og da ser den etter deg i stedet
    if (flat(at, target) > TITAN.reach * 0.75) return false;
    const to = this.landing(target.x, target.z);
    if (!to) return false;
    // Foten som er lengst unna. Benet må ikke gå gjennom noe på veien.
    const side = flat(feet.L, target) > flat(feet.R, target) ? 'L' : 'R';
    for (let t = 0.15; t < 0.9; t += 0.1) if (roads.at(mix(at.x, to.x, t), mix(at.z, to.z, t)) > to.y + 1.5 + 9 * (1 - t)) return false;
    this.stomps++;
    this.stuck = 0;
    const ahead = this.away === 0 && (this.speed.length() > TITAN.runs || this.stomps % 2 === 0); // løper du rett fram, kommer foten der du er på vei
    const stand = feet[side === 'L' ? 'R' : 'L'];
    const way_ = Math.atan2(target.x - stand.x, target.z - stand.z);
    this.facing = Math.atan2(target.x - at.x, target.z - at.z);
    this.swing = { kind: 'tramp', side, time: 0, from: feet[side].clone(), to, ahead, way: way_ };
    this.shadow.mesh.visible = true;
    this.game.sound?.from('titanloft', [target.x, 8, target.z], { level: 1.1, reach: 8 });
    return true;
  }

  // Så nær deg som en fot får plass.
  landing(x, z) { return this.roads.foothold(x, z, (px, pz) => this.bane.topAt(px, pz), 1.7, null, 1.5); }

  move(delta) {
    const { swing: w, feet, bane } = this;
    w.time += delta;
    const foot = feet[w.side];
    if (w.kind === 'steg') {
      const t = Math.min(1, w.time / w.long);
      const s = t * t * (3 - 2 * t);
      foot.lerpVectors(w.from, w.to, s);
      foot.y = mix(w.from.y, w.to.y, s) + w.lift * Math.sin(Math.PI * Math.min(1, t * 1.02)) ** 0.9;
      if (t >= 1) this.land(false);
      return;
    }
    const { slam, sole } = TITAN;
    const quick = this.rage ? TITAN.rage.tramp : 1;
    const [follow, locked] = [TITAN.follow * quick, TITAN.locked * quick];
    const { shadow } = this;
    if (w.time < follow || !w.set) {
      // Er du i dekning, sikter den der den så deg sist.
      const lead = w.ahead ? locked * 0.95 : 0;
      const to = this.landing(this.last.x + this.speed.x * lead, this.last.z + this.speed.z * lead);
      if (to && flat(to, this.at) < TITAN.reach) w.to.copy(to);
      if (w.time >= follow) w.set = true;
      shadow.lay(w.to, w.way, bane, sole);
    }
    const { uMuch, uClose } = shadow.mesh.material.uniforms;
    uMuch.value = smooth(w.time, 0, 0.35);
    uClose.value = smooth(w.time, follow * 0.6, follow + locked);
    const end = follow + locked;
    const over = Math.min(1, w.time / (end - slam));
    const s = over * over * (3 - 2 * over);
    const high = w.to.y + 8.5;
    if (w.time < end - slam) {
      foot.lerpVectors(w.from, w.to, s);
      foot.y = mix(w.from.y, high, Math.sin(over * Math.PI / 2));
    } else {
      const d = Math.min(1, (w.time - end + slam) / slam);
      foot.copy(w.to);
      foot.y = mix(high, w.to.y, d * d);
      if (d >= 1) this.land(true);
    }
  }

  land(heavy) {
    const { swing: w, game, bane } = this;
    this.feet[w.side].copy(w.to);
    this.swing = null;
    this.turn = w.side === 'L' ? 'R' : 'L';
    this.shadow.mesh.visible = false;
    let hit = false;
    if (heavy) {
      const [dx, dz] = [game.head.x - w.to.x, game.head.z - w.to.z];
      const along = dx * Math.sin(w.way) + dz * Math.cos(w.way);
      const across = dx * Math.cos(w.way) - dz * Math.sin(w.way);
      const inside = (across / (TITAN.sole[0] - 0.05)) ** 2 + (along / (TITAN.sole[1] - 0.1)) ** 2 < 1;
      // Er det et dekk mellom deg og foten, er det dekket som får støyten.
      hit = inside && game.head.y > w.to.y - 0.4 && !bane.covered(game.head.x, game.head.z);
      this.wait = mix(...TITAN.rest, this.fierce) * (0.85 + 0.3 * Math.random());
      if (this.stomps % 4 === 0) this.call(1.8);
    } else this.wait = this.rage ? TITAN.rage.pause : 0.12;
    this.onStep(w.to, heavy, hit);
  }

  dispose() {
    this.figure.dispose();
    air.uGaze.value.set(0, 0, 0);
    for (const b of this.beams) b.dispose();
    this.shadow.mesh.geometry.dispose();
    this.shadow.mesh.material.dispose();
    this.shadow.mesh.removeFromParent();
  }
}

