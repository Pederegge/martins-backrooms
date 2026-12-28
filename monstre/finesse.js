// Det som skiller et ordentlig slag fra vifting. Reglene er få, og alle vises med lys, lyd og bevegelse:
// 1. Et rent slag har fart, en lang bue og litt luft siden forrige treff. Vifter du, preller bladet av, og fienden slår tilbake.
// 2. En fiende som dekker seg, har en strek av lys der den er åpen. Et slag langs streken gjør mye mer. På skjermen sikter du på den.
//    Fra bølgene der de kan flere triks, dekker de seg også mot alt annet: slår du ved siden av streken, tar de av for det meste og svarer.
// 3. Tre rene treff på rad lader bladet, og det fjerde er det store.
import * as THREE from 'three';
import { rules } from '../verden/nivaa.js';

// Per grad. rest er sekunder mellom to treff for at det neste skal være rent, og click det samme på skjermen. long er hvor langt hånden må ha gått, i meter.
// early er hvor mange trykk for tidlig som tilgis på skjermen.
// dull er det som er igjen av et slag som preller av, og turned hvor skjevt for streken du kan slå, i radianer.
const NEEDS = {
  easy: { rest: 0.32, click: 0.5, long: 0.34, dull: 0.3, turned: 0.85, early: Infinity },
  medium: { rest: 0.4, click: 0.6, long: 0.42, dull: 0.12, turned: 0.65, early: 1 },
  hard: { rest: 0.44, click: 0.64, long: 0.46, dull: 0.05, turned: 0.55, early: 1 },
  legend: { rest: 0.48, click: 0.68, long: 0.5, dull: 0, turned: 0.48, early: 1 },
};
export const needs = () => NEEDS[rules().id] ?? NEEDS.medium;

const MESSY = 0.8;     // tre slag på kortere tid enn dette er vifting, i sekunder
const FULL = 3;        // så mange rene treff på rad lader bladet
const HOLDS = 6;       // og så lenge husker det dem, i sekunder
const FINISH = 2;      // så mange ganger mer gjør det store slaget
const ALONG = 2.1;     // og et slag langs streken
const BIG = 1.35;      // på en boss gjør begge deler bare så mye
const COVERED = 0.6;   // og ved siden av streken gjør det så mye, når de dekker seg ordentlig
const SHUT = 0.5;      // sekunder fra et treff til den viser et nytt sted
const NEAR = 3.4;      // så nær må den være før streken lyser, i meter
const AIMED = 0.3;     // så langt fra streken kan siktet være på skjermen, i meter
const TURNS = [0, Math.PI / 4, -Math.PI / 4, Math.PI / 2]; // på tvers, på skrå begge veier og rett ned
const PATIENCE = 2;    // så mange slag på rad kan prelle av før fienden slår tilbake

const [a, b] = [new THREE.Vector3(), new THREE.Vector3()];
const turnBack = new THREE.Quaternion();

// Følger slagene til sverdet: når de begynner, når de treffer, og om de er rene.
export class Strokes {
  constructor() { this.reset(); }

  reset() { this.clock = 0; this.on = false; this.starts = []; this.number = 0; this.met = -1; this.last = -9; this.rest = 9; this.short = null; }

  // swinging er om bladet slår nå. again er sant når et nytt slag begynner rett etter det forrige, på skjermen.
  update(delta, swinging, again = false) {
    this.clock += delta;
    if (swinging && (!this.on || again)) {
      this.number++;
      this.starts.push(this.clock);
      if (this.starts.length > 3) this.starts.shift();
    }
    this.on = swinging;
  }

  // Bladet er borti noen. Hvert slag teller én gang, også når det er for tidlig til å gjøre noe.
  touch() {
    if (this.met === this.number) return;
    this.met = this.number;
    this.rest = this.clock - this.last;
    this.last = this.clock;
  }

  // Går bladet fram og tilbake hele tiden?
  messy(click) {
    const [first, , third] = this.starts.slice(-3);
    if (click) { const [p, q] = this.starts.slice(-2); return q !== undefined && q - p < needs().click && this.clock - q < 0.6; }
    return third !== undefined && third - first < MESSY && this.clock - third < 0.6;
  }
}

// Streken av lys der fienden er åpen.
class Rift {
  constructor(root) {
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      uniforms: { uOn: { value: 0 }, uTime: { value: 0 }, uSize: { value: 1 }, uTurn: { value: 0 } }, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */`
        uniform float uSize, uTurn; varying vec2 vAt;
        void main() {
          vAt = position.xy * 2.0;
          vec4 at = viewMatrix * vec4(modelMatrix[3].xyz, 1.0);
          vec2 p = position.xy * uSize * vec2(1.0, 0.45);
          at.xy += vec2(p.x * cos(uTurn) - p.y * sin(uTurn), p.x * sin(uTurn) + p.y * cos(uTurn));
          at.xyz *= 1.0 - min(0.4, 0.25 / max(0.4, length(at.xyz)));
          gl_Position = projectionMatrix * at;
        }`,
      fragmentShader: /* glsl */`
        uniform float uOn, uTime; varying vec2 vAt;
        void main() {
          float x = abs(vAt.x), y = abs(vAt.y);
          float wide = 0.16 * (1.0 - x * x);
          float white = smoothstep(wide, wide * 0.25, y) * smoothstep(1.0, 0.9, x);
          float halo = exp(-y * 5.0) * smoothstep(1.0, 0.2, x) * smoothstep(1.0, 0.7, y);
          float run = 0.55 + 0.45 * smoothstep(0.35, 0.0, abs(fract(uTime * 0.8) * 2.6 - 1.3 - vAt.x)); // glimtet går langs streken, den veien du kan slå
          gl_FragColor = vec4((vec3(0.35, 1.0, 0.75) * halo * 0.55 + vec3(0.8, 1.0, 0.92) * white) * run * uOn, 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 7;
    root.add(this.mesh);
  }

  show(delta, much, at, turn, size) {
    const { uniforms } = this.mesh.material;
    this.mesh.visible = much > 0.01;
    if (!this.mesh.visible) return;
    uniforms.uTime.value += delta;
    uniforms.uOn.value = much;
    uniforms.uTurn.value = turn;
    uniforms.uSize.value = 0.85 * Math.sqrt(size);
    this.mesh.position.copy(at);
  }
}

export class Finesse {
  constructor(scene) { this.scene = scene; this.rifts = []; this.reset(); }

  reset() { this.chain = 0; this.age = 0; this.dulls = 0; for (const r of this.rifts) r.mesh.visible = false; }

  get full() { return this.chain >= FULL; }

  // Du ble truffet, eller slaget prellet av.
  break() { this.chain = 0; }

  // Hvor mye mer det rene slaget gjør. way er veien bladet gikk. Svarer med { much, along, finish, covered }.
  weigh(m, { way, camera, click, strict = false }) {
    const boss = m.kind.health >= 10;
    const along = this.fits(m, way, camera, click);
    const finish = this.full;
    const covered = strict && !along && !finish && !boss && Boolean(m.rift?.open);
    this.chain = finish ? 0 : this.chain + 1;
    this.age = this.dulls = 0;
    if (covered) return { along, finish, covered, much: COVERED }; // streken blir stående, så du kan prøve igjen
    if (m.rift) { m.rift.shut = SHUT; m.rift.turn = null; }
    return { along, finish, covered, much: (along ? (boss ? BIG : ALONG) : 1) * (finish ? (boss ? BIG : FINISH) : 1) };
  }

  fits(m, way, camera, click) {
    if (!m.rift?.open) return false;
    if (click) {
      camera.getWorldDirection(a);
      b.copy(m.rift.at).sub(camera.getWorldPosition(way.clone()));
      return b.addScaledVector(a, -b.dot(a)).length() < AIMED * Math.sqrt(m.kind.size);
    }
    a.copy(way).applyQuaternion(camera.getWorldQuaternion(turnBack).invert());
    if (Math.hypot(a.x, a.y) < 0.35) return false; // et stikk
    const off = Math.atan2(a.y, a.x) - m.rift.turn;
    return Math.abs(Math.atan2(Math.sin(2 * off), Math.cos(2 * off))) / 2 < needs().turned;
  }

  // Et slag prellet av. Svarer ja når fienden har fått nok og skal slå tilbake.
  dull() {
    this.chain = 0;
    this.dulls++;
    if (this.dulls < PATIENCE) return false;
    this.dulls = 0;
    return true;
  }

  // on(m) er om fienden dekker seg mot deg akkurat nå.
  update(delta, monsters, head, on) {
    this.age += delta;
    if (this.age > HOLDS) this.chain = 0;
    monsters.forEach((m, i) => {
      if (!this.rifts[i]) this.rifts.push(new Rift(this.scene));
      const r = m.rift ??= { turn: null, much: 0, shut: 0, at: new THREE.Vector3(), up: 0, open: false };
      r.shut = Math.max(0, r.shut - delta);
      r.open = r.shut <= 0 && on(m) && Math.hypot(m.hunter.x - head.x, m.hunter.z - head.z) < NEAR + 0.5 * m.kind.size;
      if (r.open && r.turn === null) {
        const free = TURNS.filter((t) => t !== r.was);
        r.was = r.turn = free[Math.floor(Math.random() * free.length)];
        r.up = (Math.random() - 0.35) * 0.4;
      }
      r.much += ((r.open ? 1 : 0) - r.much) * Math.min(1, delta * (r.open ? 9 : 16));
      r.at.copy(m.weak);
      r.at.y += r.up * m.kind.size;
      this.rifts[i].show(delta, r.turn === null ? 0 : r.much, r.at, r.turn ?? 0, m.kind.size);
    });
    for (let i = monsters.length; i < this.rifts.length; i++) this.rifts[i].mesh.visible = false;
  }
}
