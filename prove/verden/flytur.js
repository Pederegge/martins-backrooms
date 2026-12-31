// Flyturen: du styrer romjageren selv med stikka, forbi steiner og kometer, og peiler deg inn mot jorda.
// Cockpiten står stille rundt deg, og det er rommet utenfor som svinger. Slik blir ingen kvalme i brillene.
import * as THREE from 'three';
import { shader } from './kosmos.js';
import { between } from './smaatt.js';

const { clamp, lerp, smoothstep: smooth } = THREE.MathUtils;
const [ROCKS, COMETS] = [80, 7];
const LOW = 28;             // så mange ganger sin egen størrelse unna får en stein færre flater
const AHEAD = 420;           // så langt framme dukker steinene opp
const SPEED = 36;            // meter i sekundet
const [TURN, CLIMB] = [0.42, 0.32]; // radianer i sekundet med stikka helt ute
const [WIDE, HIGH] = [0.8, 0.5];    // lenger bort fra kursen enn dette kommer du ikke
const SLIM = 2.4;            // så bredt må det være klart rundt deg
const ALONE = 5;             // rører du ikke stikka på så lenge, styrer den litt selv
const LOCK = 0.085;          // så nær midten av siktet må jorda være, i radianer
const HOLD = 1.4;            // og så lenge
export const NOSE = 0.21;     // siktet på glasset står litt over rett fram, og det er dit du flyr
const TAIL = new THREE.Vector3(-0.55, -0.12, 0.83).normalize(); // halene peker bort fra sola

// Steinene: en kule med bulker og groper, i lyset fra sola.
// `fine` er hvor mange flater den har. De som er langt unna, får færre, og det ser du ikke, for lyset er like mykt på begge.
function rocks(fine) {
  const ball = new THREE.IcosahedronGeometry(1, fine);
  const at = ball.attributes.position;
  const p = new THREE.Vector3();
  const wave = (x, y, z) => Math.sin(x * 2.3 + 1.1) * Math.sin(y * 2.9 + 0.4) * Math.sin(z * 2.6 + 2.2);
  for (let i = 0; i < at.count; i++) {
    p.fromBufferAttribute(at, i);
    const r = 0.82 + 0.4 * wave(p.x, p.y, p.z) + 0.16 * wave(p.y * 2.3 + 4, p.z * 2.3, p.x * 2.3);
    at.setXYZ(i, p.x * r * 1.15, p.y * r * 0.85, p.z * r);
  }
  // Hjørner på samme sted deler retning, så steinen blir rund og ikke kantete.
  ball.computeVertexNormals();
  const normal = ball.attributes.normal;
  const shared = new Map();
  const key = (i) => `${at.getX(i).toFixed(3)},${at.getY(i).toFixed(3)},${at.getZ(i).toFixed(3)}`;
  for (let i = 0; i < at.count; i++) {
    if (!shared.has(key(i))) shared.set(key(i), new THREE.Vector3());
    shared.get(key(i)).add(p.fromBufferAttribute(normal, i));
  }
  for (let i = 0; i < at.count; i++) normal.setXYZ(i, ...shared.get(key(i)).clone().normalize());
  ball.setAttribute('spin', new THREE.InstancedBufferAttribute(new Float32Array(ROCKS * 4), 4));
  const m = new THREE.InstancedMesh(ball, new THREE.ShaderMaterial({
    uniforms: { ...shader({}, '').uniforms, uSun: { value: new THREE.Vector3(0, 1, 0) } },
    vertexShader: /* glsl */`
      attribute vec4 spin; uniform float uTime; varying vec3 vOwn, vAt, vN; varying float vFar, vSeed;
      vec3 roll(vec3 p, vec3 k, float a) { return p * cos(a) + cross(k, p) * sin(a) + k * dot(k, p) * (1.0 - cos(a)); }
      void main() {
        float a = uTime * spin.w + spin.x * 20.0; vec3 k = normalize(spin.xyz + 0.001);
        vec4 v = viewMatrix * modelMatrix * instanceMatrix * vec4(roll(position, k, a), 1.0);
        vN = mat3(viewMatrix) * mat3(modelMatrix) * roll(normal, k, a);
        vOwn = position; vAt = v.xyz; vFar = -v.z; vSeed = spin.y;
        gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform vec3 uSun; varying vec3 vOwn, vAt, vN; varying float vFar, vSeed;
      float n3(vec3 p, float s) { vec3 a = abs(normalize(p)); a /= a.x + a.y + a.z; return texture2D(uNoise, p.xy * s + vSeed).r * a.z + texture2D(uNoise, p.yz * s + 0.3).r * a.x + texture2D(uNoise, p.zx * s + 0.6).r * a.y; }
      void main() {
        vec3 flat_ = normalize(vN);
        float big = n3(vOwn, 0.35), fine = n3(vOwn, 1.7);
        vec3 px = dFdx(vAt), py = dFdy(vAt);
        float h = big * 0.5 + fine * 0.22;
        // Bulkene leses ut av støyen, så steinen ser grov ut selv om den har få flater.
        vec3 r1 = cross(py, flat_), r2 = cross(flat_, px);
        float det = dot(px, r1);
        vec3 slope = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
        vec3 n = normalize(abs(det) * flat_ - slope * 0.9 * length(vAt) * 0.03);
        vec3 sun = normalize((viewMatrix * vec4(uSun, 0.0)).xyz);
        float day = max(dot(n, sun), 0.0);
        vec3 c = mix(vec3(0.16, 0.13, 0.11), vec3(0.42, 0.37, 0.32), smoothstep(0.3, 0.7, big)) * (0.6 + 0.8 * fine);
        float rim = pow(1.0 - max(dot(n, normalize(-vAt)), 0.0), 3.0);
        c = c * (day * vec3(2.6, 2.35, 2.0) + vec3(0.05, 0.065, 0.1)) + rim * vec3(0.09, 0.12, 0.2) * (0.4 + day);
        gl_FragColor = vec4(c * smoothstep(${AHEAD.toFixed(1)}, ${(AHEAD * 0.62).toFixed(1)}, vFar), 1.0);
        #include <colorspace_fragment>
      }`,
  }), ROCKS);
  m.frustumCulled = false;
  m.renderOrder = -10;
  return m;
}

// Lyset rundt kometen og halen bak den. uv.x går fra kometen og utover halen.
function comets() {
  const quad = new THREE.PlaneGeometry(1, 1, 12, 1);
  const g = new THREE.InstancedBufferGeometry();
  g.index = quad.index;
  g.setAttribute('uv', quad.attributes.uv);
  g.setAttribute('position', quad.attributes.position);
  const place = new THREE.InstancedBufferAttribute(new Float32Array(COMETS * 8), 4);
  const kind = new THREE.InstancedBufferAttribute(new Float32Array(COMETS * 6), 3); // lengden, bredden og fargen. Uten lengde er det gløden
  g.setAttribute('place', place);
  g.setAttribute('kind', kind);
  g.instanceCount = COMETS * 2;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...shader({}, '').uniforms }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      attribute vec4 place; attribute vec3 kind; varying vec2 vUv; varying vec4 vLook;
      void main() {
        vUv = uv;
        vec3 at = (modelViewMatrix * vec4(place.xyz, 1.0)).xyz;
        if (kind.x > 0.0) {
          vec3 way = normalize((modelViewMatrix * vec4(${TAIL.toArray().map((v) => v.toFixed(4)).join(', ')}, 0.0)).xyz);
          at += way * (uv.x * kind.x - kind.y * 0.3);
          at += normalize(cross(way, at)) * (uv.y - 0.5) * kind.y * (0.55 + 1.6 * uv.x);
        } else at += vec3((uv - 0.5) * kind.y, 0.0);
        vLook = vec4(kind.x > 0.0 ? 1.0 : 0.0, kind.z, smoothstep(10.0, 75.0, length(at)) * smoothstep(${AHEAD.toFixed(1)}, ${(AHEAD * 0.7).toFixed(1)}, -at.z), place.w);
        gl_Position = projectionMatrix * vec4(at, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform float uTime; varying vec2 vUv; varying vec4 vLook;
      void main() {
        vec3 cold = vec3(0.32, 0.66, 1.0), warm = vec3(1.0, 0.74, 0.42), tint = mix(cold, warm, vLook.y);
        vec3 c;
        if (vLook.x > 0.5) {
          float across = abs(vUv.y * 2.0 - 1.0), x = vUv.x;
          float streak = texture2D(uNoise, vec2(x * 0.7 - uTime * 0.22 + vLook.w, vUv.y * 1.4 + vLook.w)).r * 0.7 + texture2D(uNoise, vec2(x * 1.6 - uTime * 0.5, vUv.y * 4.0 + vLook.w)).g * 0.5;
          float body = pow(max(1.0 - across, 0.0), 1.6) * smoothstep(0.0, 0.05, x) * pow(1.0 - x, 1.5);
          float core = exp(-across * 9.0) * pow(1.0 - x, 3.0);
          c = mix(tint, cold, x * 0.6) * body * (0.2 + 1.3 * smoothstep(0.3, 0.8, streak)) * 0.5 + vec3(0.85, 0.95, 1.0) * core * 0.6;
        } else {
          float r = length(vUv * 2.0 - 1.0);
          c = tint * 0.9 * pow(max(1.0 - r, 0.0), 2.2) + vec3(1.0) * exp(-r * r * 90.0) * 2.2 + tint * exp(-r * r * 22.0);
        }
        gl_FragColor = vec4(c * vLook.z, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  m.frustumCulled = false;
  m.renderOrder = -6;
  return m;
}

export class Flight {
  constructor(game, group, { onHit }) {
    Object.assign(this, { game, onHit });
    this.away = new THREE.Group();   // det som er så langt borte at det bare svinger
    this.field = new THREE.Group();  // det du flyr forbi
    group.add(this.away, this.field);
    this.rocks = rocks(3);
    this.far = rocks(1);
    this.far.material = this.rocks.material;
    this.comets = comets();
    this.field.add(this.rocks, this.far, this.comets);
    this.field.visible = false;
    this.at = new THREE.Vector3();
    this.yaw = this.pitch = this.turning = this.climbing = 0;
    this.slip = 0;       // meter i sekundet til siden med stikka helt ute, settes i kampen
    this.slide = [0, 0];
    this.speed = 0;
    this.age = 0;
    this.bump = 0;       // etter et sammenstøt, ned til 0
    this.free = 0;       // sekunder siden noen rørte stikka
    this.aimed = 0;      // sekunder jorda har vært midt i siktet
    this.hits = 0;
    this.way = this.heading(0, 0);
    this.quaternion = new THREE.Quaternion();
    this.matrix = new THREE.Matrix4();
    this.size = new THREE.Vector3();
    this.list = [
      ...Array.from({ length: ROCKS }, () => ({ at: new THREE.Vector3(), pace: new THREE.Vector3(), spin: [Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5, between(-0.5, 0.5)] })),
      ...Array.from({ length: COMETS }, () => ({ comet: true, at: new THREE.Vector3(), pace: new THREE.Vector3() })),
    ];
  }

  // Turen begynner, og steinene legges ut foran deg.
  begin() {
    this.field.visible = true;
    this.flying = true;
    this.list.forEach((o, i) => this.lay(o, o.comet ? 130 + (i - ROCKS) * 55 : between(90, AHEAD)));
    this.write();
  }

  // Legger en stein så langt foran deg. De fleste er store og langt ute, og noen få er midt i veien.
  lay(o, far) {
    const angle = Math.random() * Math.PI * 2;
    const out = o.comet ? between(14, 62) : 2 + 95 * Math.random() ** 1.6;
    o.at.copy(this.at).addScaledVector(this.way, far);
    o.at.x += Math.cos(angle) * out;
    o.at.y += Math.sin(angle) * out * 0.75;
    o.size = o.comet ? between(1.3, 2.2) : between(0.7, 2.2) + 5 * Math.random() ** 4 * smooth(out, 12, 45);
    o.near = false;
    if (o.comet) {
      // De krysser foran deg, bort fra den siden de kommer fra.
      o.pace.set(-Math.cos(angle) * between(3, 8), -Math.sin(angle) * between(2, 5), between(4, 12));
      Object.assign(o, { long: between(70, 130), wide: between(9, 15), tint: Math.random() < 0.3 ? 0.9 : 0.1, seed: Math.random() });
    } else o.pace.set(between(-1, 1), between(-1, 1), between(-1, 1));
  }

  // Så langt fra midten av siktet er retningen, i radianer sidelengs og oppover.
  off(yaw, pitch) { return [yaw - this.yaw, pitch - this.pitch]; }

  // Retningen du flyr når jageren er vridd slik.
  heading(yaw, pitch, out = new THREE.Vector3()) {
    return out.set(0, Math.sin(NOSE), -Math.cos(NOSE)).applyEuler(new THREE.Euler(pitch, yaw, 0, 'YXZ'));
  }

  // Den nærmeste steinen du er på vei rett mot, eller null.
  threat() {
    let worst = null;
    const to = new THREE.Vector3();
    for (const o of this.list) {
      to.subVectors(o.at, this.at);
      const along = to.dot(this.way);
      if (along < 2 || along > 95) continue;
      const side = to.addScaledVector(this.way, -along);
      if (side.length() < o.size + SLIM + 4 && (!worst || along < worst.along)) worst = { along, side: side.clone(), o };
    }
    return worst;
  }

  // Stikka når ingen holder i den: unna steiner, og ellers mot målet.
  alone(goal) {
    const threat = !goal && this.threat();
    if (threat) {
      const side = threat.side.applyQuaternion(this.quaternion.clone().invert());
      const long = side.length() || 1;
      return { x: side.x >= 0 ? -Math.max(0.35, side.x / long) : Math.max(0.35, -side.x / long), y: -side.y / long };
    }
    const [yaw, pitch] = this.off(...(goal ?? [0, 0]));
    const much = goal ? 3 : 1.2;
    return { x: clamp(-yaw * much, -0.6, 0.6), y: clamp(pitch * much, -0.6, 0.6) };
  }

  // stick er { x, y, held }. goal er retningen til jorda når du skal finne den, og steady holder kursen dit.
  update(delta, stick, { goal = null, steady = false, late = false, sun }) {
    this.age += delta;
    this.free = stick.held && Math.hypot(stick.x, stick.y) > 0.05 ? 0 : this.free + delta;
    let { x, y } = stick;
    if (steady || late || (!goal && this.free > ALONE)) ({ x, y } = this.alone(goal));
    else if (goal) {
      // Nær jorda hjelper den litt til, så siktet ikke glir forbi.
      const [yaw, pitch] = this.off(...goal);
      const near = smooth(Math.hypot(yaw, pitch), 0.24, 0.05);
      x = lerp(x, clamp(-yaw * 5, -0.8, 0.8), 0.45 * near);
      y = lerp(y, clamp(pitch * 5, -0.8, 0.8), 0.45 * near);
    }
    // Den blir trå når du er langt fra kursen, og glir tilbake av seg selv.
    const ease = Math.min(1, delta * 4);
    this.turning += (-x * TURN - this.turning) * ease;
    this.climbing += (y * CLIMB - this.climbing) * ease;
    const brake = (now, pace, most) => (now * pace > 0 ? pace * (1 - smooth(Math.abs(now), most * 0.7, most)) : pace);
    const [turned, climbed] = [brake(this.yaw, this.turning, WIDE) * delta, brake(this.pitch, this.climbing, HIGH) * delta];
    this.yaw += turned;
    this.pitch += climbed;
    this.quaternion.setFromEuler(new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ'));
    this.heading(this.yaw, this.pitch, this.way);
    this.bump = Math.max(0, this.bump - delta * 0.7);
    this.speed += (SPEED * (1 - 0.65 * this.bump) - this.speed) * Math.min(1, delta * 1.6);
    this.at.addScaledVector(this.way, this.speed * delta);
    // I kampen glir skipet også rett sidelengs, så du kommer unna skudd selv om du alt peker langt ut til siden.
    this.slide[0] += (x * this.slip - this.slide[0]) * ease;
    this.slide[1] += (y * this.slip - this.slide[1]) * ease;
    this.at.x += this.slide[0] * delta;
    this.at.y += this.slide[1] * delta;

    if (goal) {
      const inside = Math.hypot(...this.off(...goal)) < LOCK;
      this.aimed = inside ? this.aimed + delta : Math.max(0, this.aimed - delta * 1.5);
    }
    if (this.flying) this.fly(delta);
    this.turn(sun);
    return { turned, climbed, locked: this.aimed > HOLD };
  }

  fly(delta) {
    const to = new THREE.Vector3();
    let tails = false; // er noen av kometene fortsatt foran deg? Ellers tegnes de ikke
    for (const o of this.list) {
      o.at.addScaledVector(o.pace, delta);
      to.subVectors(o.at, this.at);
      const gap = to.length() - o.size;
      if (gap < SLIM && this.bump < 0.35) {
        // Den spretter unna, og du dyttes til siden. Det koster fart, men aldri et liv.
        this.bump = 1;
        this.hits++;
        o.pace.copy(to).setLength(26).addScaledVector(this.way, this.speed * 0.8);
        this.at.addScaledVector(to.normalize(), gap - SLIM);
        this.onHit(o);
      } else if (gap < 9 && !o.near) {
        o.near = true;
        this.onPass?.(o);
      }
      const along = to.dot(this.way);
      if (o.comet) tails ||= along > -150;
      if (along < (o.comet ? -150 : -25) && !this.leaving) this.lay(o, AHEAD * between(0.96, 1.05));
    }
    this.comets.visible = tails || !this.leaving;
    this.write();
  }

  write() {
    const { rocks, far, comets: { geometry: { attributes: { place, kind } } } } = this;
    const to = new THREE.Vector3();
    rocks.count = far.count = 0;
    this.list.forEach((o, i) => {
      if (!o.comet) {
        const along = to.subVectors(o.at, this.at).dot(this.way);
        if (along < -25) return; // den er bak deg
        const mesh = to.length() > o.size * LOW ? far : rocks, n = mesh.count++, k = n * 16, { array } = mesh.instanceMatrix;
        mesh.geometry.attributes.spin.array.set(o.spin, n * 4);
        array[k] = o.size; array[k + 5] = o.size; array[k + 10] = o.size; array[k + 15] = 1;
        array[k + 12] = o.at.x; array[k + 13] = o.at.y; array[k + 14] = o.at.z;
        return;
      }
      const j = i - ROCKS;
      place.setXYZW(j, o.at.x, o.at.y, o.at.z, o.seed);
      kind.setXYZ(j, o.long, o.wide, o.tint);
      place.setXYZW(j + COMETS, o.at.x, o.at.y, o.at.z, o.seed);
      kind.setXYZ(j + COMETS, 0, o.size * 9, o.tint);
    });
    for (const mesh of [rocks, far]) {
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = mesh.geometry.attributes.spin.needsUpdate = true;
    }
    place.needsUpdate = kind.needsUpdate = true;
  }

  // Vrir rommet motsatt av jageren.
  turn(sun) {
    const back = this.quaternion.clone().invert();
    this.away.quaternion.copy(back);
    this.field.quaternion.copy(back);
    this.field.position.copy(this.at).applyQuaternion(back).negate();
    this.rocks.material.uniforms.uSun.value.copy(sun);
  }

  // Hyperfarten river alt bakover.
  rush(delta, speed) {
    this.at.addScaledVector(this.way, speed * delta);
    this.turn(this.rocks.material.uniforms.uSun.value);
  }

  // Ferdig: alt er rett fram igjen, uten at det synes i hyperfarten.
  straight() {
    this.flying = this.field.visible = false;
    this.yaw = this.pitch = this.turning = this.climbing = 0;
    this.quaternion.identity();
    this.at.set(0, 0, 0);
    this.turn(this.rocks.material.uniforms.uSun.value);
  }
}
