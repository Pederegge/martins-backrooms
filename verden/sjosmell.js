// De store smellene i stormen: raketter mot blekkspruten og skip som går i lufta. Bygger på smell.js, med trykkbølge i lufta,
// brennende biter som drar røyk etter seg, og svart røyk som blir hengende. Hvert treff er tre smell tett etter hverandre.
import * as THREE from 'three';
import { Bazooka } from './bazooka.js';
import { shared } from './flater.js';
import { air } from './ruinlys.js';
import { Blasts, HEAD, SEA, pool } from './smell.js';

const [SMOKE, BITS] = [6, 16];
const LONG = 4.4;           // sekunder til den siste røyken er borte
const BLOWN = 0.5;          // og til trykkbølgen er det
const FALLS = 2.6;          // og til bitene ligger i sjøen
// Det du treffer, er opptil 130 meter unna. Smellet vokser med avstanden, så det ser like tungt ut der ute.
const GROWS = { hit: [7, 0.125, 16], miss: [3.6, 0.06, 8] }; // minst, per meter og mest
const MORE = [[0.17, 0.62, 0.7], [0.4, 0.5, 0.95]];              // smellene etter det første: sekunder, størrelse og hvor langt unna det første

export class SeaBlasts extends Blasts {
  constructor(group, noise) {
    super(group, noise, { smoke: SMOKE, long: LONG });
    // Røyken er svart mot de lyse skyene, som når olje brenner.
    const { material } = this.balls;
    material.fragmentShader = material.fragmentShader.replace('(vec3(0.10, 0.09, 0.09) + uSoft * 0.22 * n)', '(vec3(0.028, 0.025, 0.026) + uSoft * 0.2 * n * n)');
    const quad = new THREE.PlaneGeometry(2, 2);
    this.shock = pool(quad, 1);
    this.bits = pool(quad, BITS);
    const make = (p, order, vertexShader, fragmentShader) => {
      const m = new THREE.Mesh(p.g, new THREE.ShaderMaterial({
        uniforms: { ...air, uNoise: noise }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
        vertexShader: HEAD + vertexShader, fragmentShader: `uniform sampler2D uNoise; uniform float uTime, uDim; uniform vec3 uSoft; varying vec2 vAt; varying float vAge, vSeed, vGoo, vFlash, vNear, vUp; ${fragmentShader}`,
      }));
      Object.assign(m, { frustumCulled: false, visible: false, renderOrder: order });
      group.add(m);
      return m;
    };
    // Trykkbølgen i lufta: en tynn, varm ring som løper ut og er borte før du rekker å se etter den.
    this.air = make(this.shock, 6, /* glsl */`
      void main() {
        float t = uTime - born.w; vAge = t / ${BLOWN.toFixed(1)}; vSeed = born.x; vAt = position.xy; vGoo = vFlash = vUp = 0.0;
        vNear = smoothstep(12.0, 40.0, distance(born.xyz, cameraPosition));
        vec3 view = normalize(born.xyz - cameraPosition), right = normalize(cross(view, vec3(0.0, 1.0, 0.0)) + 1e-5), up = cross(right, view);
        float s = kind.x * (0.5 + 2.4 * (1.0 - exp(-t * 4.5)));
        vec4 at = projectionMatrix * viewMatrix * vec4(born.xyz - view * kind.x + (right * position.x + up * position.y) * s, 1.0);
        gl_Position = vAge > 0.0 && vAge < 1.0 && kind.x > 0.0 ? at : vec4(2.0, 2.0, 2.0, 1.0);
      }`, /* glsl */`
      void main() {
        float r = length(vAt), n = texture2D(uNoise, vAt * 0.5 + vSeed).r;
        float a = smoothstep(0.91, 0.985, r) * smoothstep(1.0, 0.988, r) * smoothstep(0.35, 0.7, n) * 1.5 * (1.0 - vAge) * (1.0 - vAge) * vNear;
        gl_FragColor = vec4(vec3(1.0, 0.72, 0.45) * a * 0.12 * uDim, a * 0.02);
        #include <colorspace_fragment>
      }`);
    // Bitene: en glødende klump i bue, med svart røyk etter seg. Traff det blekkspruten, er halvparten slim.
    this.debris = make(this.bits, 6, /* glsl */`
      vec3 arc(vec3 v, float t) { float drag = (1.0 - exp(-t * 0.8)) / 0.8; return v * drag - vec3(0.0, 5.2 * t * t, 0.0); }
      void main() {
        float t = uTime - born.w, n = kind.y + 60.0;
        vAge = t / (${FALLS.toFixed(1)} * (0.6 + 0.4 * roll(n + 3.0))); vSeed = roll(n) * 7.0; vGoo = step(roll(n + 2.0), kind.z * 0.35); vFlash = 0.0; vNear = smoothstep(0.08, 0.3, t);
        vec3 way = anyWay(n); way.y = 0.45 + 0.75 * abs(way.y);
        vec3 v = way * (9.0 + kind.x * (1.5 + 2.4 * roll(n + 4.0)));
        vec3 head = born.xyz + arc(v, t), tail = born.xyz + arc(v, max(0.0, t - 0.5));
        float k = position.y * 0.5 + 0.5; vUp = k;
        vec3 c = mix(tail, head, k); // buen kjennes også i røyken
        c.y += 1.3 * k * (1.0 - k) * min(t, 0.5) * 4.0;
        vec3 view = normalize(c - cameraPosition), across = normalize(cross(view, normalize(head - tail + 1e-4)) + 1e-5);
        float s = kind.x * mix(0.17, 0.05, k) * (0.7 + 0.6 * roll(n + 5.0));
        vAt = position.xy;
        gl_Position = vAge > 0.0 && vAge < 1.0 && kind.x > 0.0 && head.y > -0.5 ? projectionMatrix * viewMatrix * vec4(c + across * position.x * s, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
      }`, /* glsl */`
      void main() {
        float n = texture2D(uNoise, vec2(vAt.x * 0.3, vUp * 1.3 - vAge) + vSeed).r, side = 1.0 - abs(vAt.x);
        float hot = smoothstep(0.62, 0.97, vUp) * smoothstep(0.0, 0.5, side);
        float a = smoothstep(0.0, 0.6, side + (n - 0.5) * 0.9) * smoothstep(0.0, 0.45, vUp) * smoothstep(1.0, 0.93 - 0.05 * side, vUp + 0.05 * abs(vAt.x)) * (1.0 - vAge * vAge) * vNear;
        vec3 glow = vGoo > 0.5 ? vec3(0.2, 0.3, 0.1) * (0.3 + uSoft) : mix(vec3(1.0, 0.62, 0.24), vec3(0.9, 0.2, 0.03), vAge) * 1.5;
        vec3 smoke = vGoo > 0.5 ? vec3(0.1, 0.15, 0.07) : vec3(0.035, 0.032, 0.034) + uSoft * 0.12 * n;
        gl_FragColor = vec4((smoke * a * 0.75 * (1.0 - hot) + glow * hot * a) * uDim, a * mix(0.75, vGoo > 0.5 ? 1.0 : 0.3, hot));
        #include <colorspace_fragment>
      }`);
  }

  burst(at, size, goo = false, floor = SEA) {
    const was = this.lit;
    super.burst(at, size, goo, floor);
    const now = air.uTime.value;
    const first = this.lit === now && was !== now; // smell tett etter et annet har ingen egen trykkbølge
    const k = (this.next - 1) % this.shock.born.count;
    for (const { born, kind, each } of [this.shock, this.bits]) {
      for (let i = 0; i < each; i++) { born.setXYZW(k * each + i, at.x, at.y, at.z, now); kind.setXYZW(k * each + i, each > 1 || first ? size : 0, i, goo ? 1 : 0, floor); }
      born.needsUpdate = kind.needsUpdate = true;
    }
  }

  update(eye) {
    super.update(eye);
    const age = air.uTime.value - this.last;
    this.air.visible = age >= 0 && age < BLOWN;
    this.debris.visible = age >= 0 && age < FALLS;
  }

  get all() { return [...super.all, this.air, this.debris]; }

  clear() { super.clear(); for (const m of this.all) m.visible = false; }
}

// Bazookaen slik den er på havet.
export class SeaGun extends Bazooka {
  constructor(game, group, how) {
    super(game, group, how);
    for (const m of this.blasts.all) { m.removeFromParent(); m.material.dispose(); }
    this.blasts = new SeaBlasts(group, shared.uNoise);
    this.after = [];
  }

  carry(...how) {
    const fired = super.carry(...how);
    // Et tørt smell oppå suset, og så ruller det bort over sjøen.
    if (fired) {
      const { game } = this;
      const at = [game.head.x + 2 * game.forward.x, game.head.y, game.head.z + 2 * game.forward.z];
      game.sound.from('eksplosjon', at, { level: 0.9, rate: 1.7, reach: 6 });
      game.sound.from('torden', at, { level: 0.7, rate: 1.5, reach: 6 });
    }
    return fired;
  }

  burst(at, size, hit) {
    const eye = this.game.head;
    const far = at.distanceTo(eye);
    const [least, each, most] = GROWS[hit ? 'hit' : 'miss'];
    const big = Math.min(most, Math.max(least, each * far));
    // Litt nærmere deg enn der raketten stoppet, ellers står halve ildkulen inne i armen.
    const spot = at.clone().addScaledVector(eye.clone().sub(at).normalize(), hit ? Math.min(0.55 * big, 0.3 * far) : 0);
    super.burst(spot, big, hit);
    if (!hit) return;
    const { sound } = this.game;
    sound.from('eksplosjon', spot.toArray(), { level: 3.2, rate: 0.5, reach: 40 }); // dypet
    sound.from('torden', spot.toArray(), { level: 2.4, rate: 0.72, reach: 40 });    // og ekkoet
    for (const [wait, much, off] of MORE) {
      const way = new THREE.Vector3(Math.random() - 0.5, 0.2 + 0.5 * Math.random(), Math.random() - 0.5).normalize();
      this.after.push({ wait, size: big * much, at: spot.clone().addScaledVector(way, big * off) });
    }
  }

  fly(delta) {
    for (const q of [...this.after]) {
      if ((q.wait -= delta) > 0) continue;
      this.after.splice(this.after.indexOf(q), 1);
      this.blasts.burst(q.at, q.size, true);
      this.game.sound.from('eksplosjon', q.at.toArray(), { level: 2.2, rate: 0.95 + 0.3 * Math.random(), reach: 30 });
      this.game.shudder(0.5, 180);
    }
    super.fly(delta);
  }

  clear() { this.after = []; super.clear(); }
}
