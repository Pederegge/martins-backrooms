// Dyrene og det store apeansiktet i de hemmelige verdenene. Formene er laget med verktoy/hemmelig.py.
// Papegøyene og salamanderne ser på deg, puster, og stikker av når du kommer for nær eller lager bråk.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/loaders/GLTFLoader.js';
import { DUSTY, air } from './ruinlys.js';
import { shared } from './flater.js';

let file = null;
export function loadBeasts() {
  return (file ??= new GLTFLoader().loadAsync(new URL('./modeller/hemmelig.glb', import.meta.url).href)
    .then((gltf) => Object.fromEntries(gltf.scene.children.map((mesh) => [mesh.name, mesh.geometry])))
    .catch((error) => { file = null; throw error; }));
}

const { smoothstep, lerp } = THREE.MathUtils;
const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];

// Fjærdrakten: hovedfargen, vingene, buken, nebbet og ansiktet. Uten den er fuglen en papegøye.
const PLUMAGE = {
  kraake: ['vec3(0.03, 0.032, 0.04)', 'vec3(0.018, 0.02, 0.028)', 'vec3(0.035)', 'vec3(0.03)', 'vec3(0.04)'],
  maake: ['vec3(0.62, 0.62, 0.6)', 'vec3(0.24, 0.26, 0.29)', 'vec3(0.66)', 'vec3(0.62, 0.34, 0.05)', 'vec3(0.68)'],
  due: ['vec3(0.3, 0.32, 0.38)', 'vec3(0.2, 0.21, 0.26)', 'vec3(0.34, 0.32, 0.38)', 'vec3(0.3, 0.2, 0.18)', 'vec3(0.12, 0.26, 0.24)'],
};

function skin(kind, plumage = null) {
  const bird = kind === 'fugl';
  const coat = PLUMAGE[plumage];
  return new THREE.ShaderMaterial({
    uniforms: { ...air, uNoise: shared.uNoise },
    vertexShader: /* glsl */`
      attribute vec4 color;  // stoff, hvor åpent det er, kroppsdel og hvor langt ut
      attribute vec4 place;  // stedet og et tilfeldig tall
      attribute vec4 pose;   // hvilken vei den er vendt, hvor bratt, størrelsen og hvor vill den er
      uniform float uTime; varying vec3 vN, vP, vAt; flat varying float vMatter, vSeed, vBlink; varying float vOpen;
      mat2 turn(float a) { float s = sin(a), c = cos(a); return mat2(c, s, -s, c); }
      void main() {
        float seed = place.w, wild = pose.w, part = floor(color.b * 8.0 + 0.5), out_ = color.a;
        vMatter = floor(color.r * 8.0 + 0.5); vOpen = color.g; vSeed = seed; vAt = position;
        vBlink = step(0.05, fract(uTime * (0.16 + 0.12 * fract(seed * 7.0)) + seed * 9.0));
        vec3 p = position, n = normal;
        float breath = sin(uTime * (2.1 + seed) + seed * 40.0);
        if (part == 0.0) p.xy *= 1.0 + 0.025 * breath * (1.0 - wild);
        if (part == 1.0) {
          // Hodet følger deg, i små rykk som hos en fugl.
          vec3 neck = ${bird ? 'mix(vec3(0.0, 0.14, 0.02), vec3(0.0, 0.03, 0.14), wild)' : 'vec3(0.0, 0.13, 0.18)'};
          vec3 to = cameraPosition - place.xyz;
          float yaw = atan(to.x, to.z) - pose.x; yaw = atan(sin(yaw), cos(yaw));
          float beat = floor(uTime * 1.1 + seed * 13.0);
          yaw = clamp(yaw + 0.35 * sin(beat * 2.3), -1.3, 1.3) * (1.0 - wild * 0.8);
          float nod = clamp(atan(-to.y, length(to.xz)), -0.5, 0.5) * (1.0 - wild);
          float tilt = 0.32 * sin(beat * 4.7 + seed * 20.0) * (1.0 - wild);
          p -= neck;
          p.xy = turn(tilt) * p.xy; n.xy = turn(tilt) * n.xy;
          p.yz = turn(nod) * p.yz; n.yz = turn(nod) * n.yz;
          p.xz = turn(-yaw) * p.xz; n.xz = turn(-yaw) * n.xz;
          p += neck;
        }
        ${bird ? `if (part == 2.0 || part == 3.0) {
          float side = part == 3.0 ? 1.0 : -1.0;
          float beat = uTime * (19.0 + 5.0 * seed) + seed * 30.0;
          float lift = wild * (0.75 * sin(beat - out_ * 1.1) + 0.15) * out_ * 0.5 + (1.0 - wild) * 0.012 * breath;
          p.y += lift; n.xy = turn(side * wild * 0.6 * cos(beat)) * n.xy;
          p.x -= side * abs(lift) * 0.35 * wild;
        }` : `float wag = sin(uTime * (1.6 + wild * 14.0) - position.z * 7.0 + seed * 30.0) * (0.03 + 0.05 * wild);
        p.x += wag * (part == 4.0 ? 1.0 + 2.4 * out_ : 0.35);
        if (part == 0.0) p.y += wild * 0.02 * abs(sin(uTime * 22.0 + position.z * 9.0));`}
        p.yz = turn(-pose.y) * p.yz; n.yz = turn(-pose.y) * n.yz;
        p.xz = turn(-pose.x) * p.xz * pose.z; p.y *= pose.z; n.xz = turn(-pose.x) * n.xz;
        vN = n; vP = p + place.xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; varying vec3 vN, vP, vAt; flat varying float vMatter, vSeed, vBlink; varying float vOpen;
      ${DUSTY}
      void main() {
        vec3 n = normalize(vN), v = normalize(cameraPosition - vP);
        float pick = fract(vSeed * 37.7), fine = texture2D(uNoise, vAt.xy * 9.0 + vAt.z * 6.0).g, glow = 0.0, shine = 0.1;
        ${bird ? `vec3 one = pick < 0.4 ? vec3(0.62, 0.03, 0.02) : pick < 0.7 ? vec3(0.04, 0.2, 0.55) : vec3(0.1, 0.42, 0.06);
        vec3 two = pick < 0.4 ? vec3(0.03, 0.12, 0.5) : pick < 0.7 ? vec3(0.02, 0.09, 0.4) : vec3(0.55, 0.06, 0.02);
        vec3 c = vMatter < 0.5 ? one : vMatter < 1.5 ? two : vMatter < 2.5 ? vec3(0.8, 0.5, 0.03) : vMatter < 3.5 ? vec3(0.035) : vMatter < 4.5 ? vec3(0.75, 0.72, 0.64) : vec3(0.01);
        ${coat ? `c = vMatter < 0.5 ? ${coat[0]} : vMatter < 1.5 ? ${coat[1]} : vMatter < 2.5 ? ${coat[2]} : vMatter < 3.5 ? ${coat[3]} : vMatter < 4.5 ? ${coat[4]} : vec3(0.01); shine = ${plumage === 'kraake' ? '0.5' : '0.1'};` : ''}
        c *= 0.6 + 0.8 * fine;` : `vec3 c = vMatter < 0.5 ? mix(vec3(0.055, 0.045, 0.05), vec3(0.14, 0.05, 0.035), smoothstep(0.35, 0.65, fine)) : vec3(0.02);
        if (vMatter > 0.5 && vMatter < 1.5) { c = vec3(0.4, 0.09, 0.01); glow = 1.0 + 0.35 * sin(uTime * 2.4 + vSeed * 30.0 + vAt.z * 9.0); }
        shine = 0.5;`}
        if (vMatter > 4.5) { shine = 2.5; ${bird ? '' : 'c = vec3(0.9, 0.5, 0.05) * vBlink; glow = 0.5 * vBlink;'} }
        vec3 light = lightOn(n) * vOpen * vOpen;
        c = c * light * 1.5 + shine * light * pow(max(dot(reflect(-uWay, n), v), 0.0), 24.0) * 0.5 + c * glow * 3.0;
        c += vec3(0.05, 0.045, 0.04) * uSunny * pow(1.0 - max(dot(n, v), 0.0), 3.0) * vOpen;
        gl_FragColor = vec4(tone(throughAir(c, vP)), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

function herd(shape, count, material) {
  const g = new THREE.InstancedBufferGeometry();
  g.index = shape.index;
  for (const key of ['position', 'normal', 'color']) g.setAttribute(key, shape.attributes[key]);
  for (const key of ['place', 'pose']) g.setAttribute(key, new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage));
  const mesh = new THREE.Mesh(g, material);
  mesh.frustumCulled = false;
  return mesh;
}

// Papegøyer som sitter på kantene. coat er en annen drakt, call er ropet, og shy er hvor nær du kan komme.
// perches er [x, y, z]. Kommer du for nær, eller slenger du deg forbi, flyr de til et annet sted.
export class Parrots {
  constructor(shapes, perches, count, { coat = null, call = 'papegoye', shy = 0, size = 1.15, arc = 2.6, lean = 0, seen = Infinity } = {}) {
    Object.assign(this, { perches, call, shy, arc, lean, seen }); // seen er hvor langt unna de tegnes, arc er hvor høyt de flyr, og lean hvor langt fram de lener seg når de sitter
    const material = skin('fugl', coat);
    this.sitting = herd(shapes.papegoye, count, material);
    this.flying = herd(shapes['papegoye-flyr'], count, material);
    this.group = new THREE.Group();
    this.group.add(this.sitting, this.flying);
    this.birds = Array.from({ length: count }, (_, i) => ({ seat: i, seed: (i * 0.377 + 0.11) % 1, turn: i * 2.1, size: size + 0.3 * ((i * 0.61) % 1), fly: null, wait: 3 + i }));
  }

  scare(bird, from) {
    const taken = new Set(this.birds.map((o) => o.seat));
    const free = this.perches.map((p, i) => [i, Math.hypot(p[0] - from.x, p[1] - from.y, p[2] - from.z)]).filter(([i, d]) => !taken.has(i) && d > 7);
    if (!free.length) return false;
    const goal = free[Math.floor(Math.random() * free.length)][0];
    const [p, q] = [this.perches[bird.seat], this.perches[goal]];
    const far = Math.hypot(q[0] - p[0], q[2] - p[2]);
    bird.fly = { from: p, to: q, time: 0, long: Math.max(2, far / 6.5), side: (Math.random() - 0.5) * far * 0.7 };
    bird.seat = goal;
    return true;
  }

  // threat er noe stort de også er redde for, med stedet det er, og så langt unna de letter.
  update(delta, game, threat = null) {
    const { head } = game;
    const noisy = this.shy || (game.slings?.hanging ? 4.2 : 2.3);
    const counts = [0, 0];
    for (const bird of this.birds) {
      const { fly } = bird;
      let [x, y, z] = this.perches[bird.seat];
      let [turn, up, wild] = [bird.turn, -this.lean, 0];
      if (fly) {
        fly.time += delta;
        const t = Math.min(1, fly.time / fly.long);
        const at = (k, into) => {
          const e = smoothstep(k, 0, 1) * 0.5 + k * 0.5;
          const bow = Math.sin(Math.PI * Math.min(1, Math.max(0, k)));
          const [dx, dz] = [fly.to[0] - fly.from[0], fly.to[2] - fly.from[2]];
          const long = Math.hypot(dx, dz) || 1;
          return into.set(lerp(fly.from[0], fly.to[0], e) - (dz / long) * fly.side * bow, lerp(fly.from[1], fly.to[1], e) + bow * this.arc, lerp(fly.from[2], fly.to[2], e) + (dx / long) * fly.side * bow);
        };
        at(t, a);
        at(Math.min(1, t + 0.02), b).sub(a);
        [x, y, z] = [a.x, a.y, a.z];
        if (b.lengthSq() > 1e-6) { fly.turn = Math.atan2(b.x, b.z); fly.up = Math.atan2(b.y, Math.hypot(b.x, b.z)); }
        [turn, up, wild] = [fly.turn ?? 0, (fly.up ?? 0) + 0.8 * smoothstep(t, 0.86, 1), 1];
        if (t >= 1) { bird.fly = null; bird.turn = fly.turn ?? 0; bird.wait = 2 + 4 * Math.random(); wild = 0; up = -this.lean; }
      } else {
        bird.wait -= delta;
        const far = Math.hypot(x - head.x, y - head.y, z - head.z);
        const stomped = threat && Math.hypot(x - threat.at.x, z - threat.at.z) < threat.reach;
        if (bird.wait < 0 && (far < noisy || stomped) && this.scare(bird, stomped ? threat.at : head)) {
          game.sound?.from(this.call, [x, y, z], { level: 0.9, rate: 0.9 + 0.3 * bird.seed, reach: 5 });
          game.sound?.from('vinger-2', [x, y, z], { level: 0.8, reach: 3 });
          if (far < 1.8) game.shudder?.(0.25, 60);
        }
      }
      if (Math.hypot(x - head.x, z - head.z) > this.seen) continue;
      const mesh = wild ? this.flying : this.sitting;
      const i = counts[wild ? 1 : 0]++;
      mesh.geometry.attributes.place.setXYZW(i, x, y + (wild ? 0 : (0.2 - 0.07 * this.lean) * bird.size), z, bird.seed);
      mesh.geometry.attributes.pose.setXYZW(i, turn, up, bird.size, wild);
    }
    [this.sitting, this.flying].forEach((mesh, k) => {
      mesh.geometry.instanceCount = counts[k];
      mesh.visible = counts[k] > 0;
      for (const key of ['place', 'pose']) mesh.geometry.attributes[key].needsUpdate = true;
    });
  }
}

// Salamandere som soler seg i varmen. homes er { at, x, z }: stedet, og så langt de kan pile hver vei.
export class Salamanders {
  constructor(shapes, homes) {
    this.mesh = herd(shapes.salamander, homes.length, skin('øgle'));
    this.group = this.mesh;
    this.mesh.geometry.instanceCount = homes.length;
    this.list = homes.map(({ at, x, z }, i) => ({ home: at, room: [x, z], at: new THREE.Vector3(...at), goal: new THREE.Vector3(...at), turn: i * 1.7, seed: (i * 0.443 + 0.2) % 1, wait: 1 + i, wild: 0, size: 1.2 + 0.5 * ((i * 0.71) % 1) }));
  }

  update(delta, game) {
    const { place, pose } = this.mesh.geometry.attributes;
    this.list.forEach((s, i) => {
      s.wait -= delta;
      const near = s.at.distanceTo(game.head) < 2.4;
      const left = c.copy(s.goal).sub(s.at).setY(0).length();
      if (left < 0.05 && ((near && s.wait < 0) || s.wait < -6 - 5 * s.seed)) {
        let best = null;
        for (let k = 0; k < 6; k++) {
          a.set(s.home[0] + (Math.random() * 2 - 1) * s.room[0], s.home[1], s.home[2] + (Math.random() * 2 - 1) * s.room[1]);
          const far = near ? a.distanceTo(game.head) : Math.random();
          if (!best || far > best[1]) best = [a.clone(), far];
        }
        s.goal.copy(best[0]);
        s.wait = 1 + Math.random();
        s.quick = near ? 3.4 : 0.9;
        if (near) game.sound?.from('skritt', s.at.toArray(), { level: 0.35, rate: 2.2, reach: 2 });
      }
      const moving = left > 0.05;
      s.wild += ((moving ? (s.quick > 2 ? 1 : 0.35) : 0) - s.wild) * Math.min(1, delta * 8);
      if (moving) {
        const want = Math.atan2(c.x, c.z);
        s.turn += Math.atan2(Math.sin(want - s.turn), Math.cos(want - s.turn)) * Math.min(1, delta * 9);
        s.at.addScaledVector(c.normalize(), Math.min(left, s.quick * delta));
      }
      place.setXYZW(i, s.at.x, s.at.y, s.at.z, s.seed);
      pose.setXYZW(i, s.turn, 0, s.size, s.wild);
    });
    place.needsUpdate = pose.needsUpdate = true;
  }
}

// Det store apeansiktet. kind er 'stein' eller 'jern'. uAwake er hvor våkent det er, fra 0 til 1, og da lyser øynene.
export function idol(shapes, { at, size, turn = 0, tilt = 0, kind = 'stein', bright = 1 }) {
  const stone = kind === 'stein';
  const material = new THREE.ShaderMaterial({
    uniforms: { ...air, uNoise: shared.uNoise, uAwake: { value: 0 } },
    vertexShader: /* glsl */`
      attribute vec4 color; varying vec4 vC; varying vec3 vN, vP, vAt;
      void main() { vC = color; vAt = position; vN = mat3(modelMatrix) * normal; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform float uAwake; varying vec4 vC; varying vec3 vN, vP, vAt;
      ${DUSTY}
      vec4 over(vec3 p, vec3 w) { return texture2D(uNoise, p.zy) * w.x + texture2D(uNoise, p.xz) * w.y + texture2D(uNoise, p.xy) * w.z; }
      void main() {
        vec3 n = normalize(vN), v = normalize(cameraPosition - vP), w = abs(n); w /= w.x + w.y + w.z;
        vec4 big = over(vP * 0.13, w), small = over(vP * 0.7, w), tiny = over(vP * 2.3, w);
        n = normalize(n + ((small.rgb - 0.5) * 0.7 + (tiny.rgb - 0.5) * 0.5) * ${stone ? '1.0' : '0.5'});
        float open = vC.g * vC.g;
        ${stone ? `vec3 c = vec3(0.36, 0.34, 0.29) * vC.r * ${(1.5 * bright).toFixed(2)} * (0.45 + 0.9 * small.r) * (0.7 + 0.6 * tiny.g);
        c = mix(c, vec3(0.13, 0.2, 0.045) * (0.5 + tiny.g), smoothstep(0.42, 0.62, big.g + 0.22 * n.y - 0.3 * (vC.g - 0.6)));
        c *= 1.0 - 0.45 * smoothstep(0.5, 0.3, over(vec3(vP.x, vP.y * 0.12, vP.z) * 0.6, w).b); // regnet har rent nedover` : `
        vec3 c = mix(vec3(0.12, 0.1, 0.095), vec3(0.28, 0.1, 0.04), smoothstep(0.4, 0.62, big.r * 0.6 + small.g * 0.4)) * vC.r * 1.5 * (0.6 + 0.7 * tiny.g);`}
        c = c * lightOn(n) * open + ${stone ? '0.03' : '0.35'} * uSunny * open * pow(max(dot(reflect(-uWay, n), v), 0.0), 14.0);
        float eye = smoothstep(0.5, 0.95, vC.a), mouth = smoothstep(0.35, 0.0, vC.g) * smoothstep(0.0, 0.5, vAt.z) * smoothstep(-0.1, -0.35, vAt.y);
        vec3 hot = ${stone ? 'vec3(1.0, 0.72, 0.22)' : 'vec3(1.0, 0.3, 0.05)'};
        c += hot * eye * (0.22 + 1.5 * uAwake) * (0.7 + 0.5 * small.r);
        ${stone ? (bright > 1 ? 'c += vec3(1.3, 0.55, 0.12) * mouth * uAwake * (0.25 + 0.75 * small.g);' : '') : `c += vec3(1.6, 0.36, 0.05) * mouth * (0.7 + 0.5 * uAwake) * (0.7 + 0.6 * small.g);
        c += vec3(0.9, 0.2, 0.03) * (0.25 + 0.5 * uAwake) * smoothstep(0.2, -0.9, vAt.y) * max(0.0, 0.5 - 0.6 * n.y) * vC.g;`}
        gl_FragColor = vec4(tone(throughAir(c, vP)), 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(shapes.ansikt, material);
  mesh.position.set(...at);
  mesh.rotation.set(tilt, turn, 0, 'YXZ');
  mesh.scale.setScalar(size);
  mesh.updateMatrixWorld(true);
  return mesh;
}

// Vann eller lava som renner ned i en bue. from er munnen, out hvor langt fram den buer, fall hvor langt ned den faller.
export function pour(from, { turn = 0, wide = 2, out = 2, fall = 30, hot = false }) {
  const [rows, cols] = [26, 8];
  const g = new THREE.PlaneGeometry(1, 1, cols, rows);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [s, t] = [p.getX(i), 0.5 - p.getY(i)];
    const down = t * t * fall;
    p.setXYZ(i, s * wide * (1 + 0.25 * t), -down, out * Math.sqrt(t) * (1.15 - s * s * 0.9) + 0.02);
  }
  g.rotateY(turn);
  g.translate(...from);
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...air, uNoise: shared.uNoise, uMore: { value: 0 } }, side: THREE.DoubleSide, transparent: !hot, depthWrite: hot,
    vertexShader: 'varying vec2 vUv; varying vec3 vP, vN; void main() { vUv = uv; vP = position; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform float uMore; varying vec2 vUv; varying vec3 vP, vN;
      ${DUSTY}
      void main() {
        float t = 1.0 - vUv.y, run = sqrt(t) * ${(fall / 9).toFixed(2)};  // fortere jo lenger ned det er kommet
        float speed = uTime * ${hot ? '0.16' : '0.75'};
        float a = texture2D(uNoise, vec2(vUv.x * ${(wide * 0.16).toFixed(2)}, run * 0.35 - speed)).r, b = texture2D(uNoise, vec2(vUv.x * ${(wide * 0.5).toFixed(2)} + 0.3, run * 0.8 - speed * 1.7)).g;
        float edge = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x);
        ${hot ? `if (edge < 0.9 * b - 0.1) discard;
        float heat = smoothstep(0.38, 0.68, a * 0.5 + b * 0.5) * (0.8 + 0.4 * uMore);
        vec3 c = mix(vec3(0.5, 0.045, 0.006), vec3(1.35, 0.3, 0.03), smoothstep(0.0, 0.5, heat)); c = mix(c, vec3(2.4, 0.95, 0.18), smoothstep(0.55, 1.1, heat)) * (0.6 + 0.4 * edge);
        gl_FragColor = vec4(tone(throughAir(c, vP)), 1.0);` : `float foam = smoothstep(0.38, 0.66, a * 0.5 + b * 0.5 + 0.1 * t);
        vec3 light = uSoft * 1.6 + uSunny * (0.3 + 0.35 * abs(dot(normalize(vN), uWay)));
        vec3 c = mix(vec3(0.16, 0.27, 0.24), vec3(0.72, 0.78, 0.74), foam) * light;
        gl_FragColor = vec4(tone(throughAir(c, vP)), edge * (0.5 + 0.5 * foam) * smoothstep(1.0, 0.7, t + 0.25 * (0.5 - a)));`}
        #include <colorspace_fragment>
      }`,
  }));
  mesh.renderOrder = hot ? 0 : 5;
  return mesh;
}

// Sommerfugler rundt blomstene. Alt regnes ut i skyggeleggeren, så de koster nesten ingenting.
export function butterflies(spots, each = 3) {
  const g = new THREE.InstancedBufferGeometry();
  const wing = [];
  for (const s of [-1, 1]) wing.push(0, 0, 0.05, s, 0, 0.09, s * 0.75, 0, 0.0, 0, 0, 0.05, s * 0.75, 0, 0.0, 0, 0, -0.03, 0, 0, -0.01, s * 0.7, 0, 0.0, s * 0.62, 0, -0.08);
  g.setAttribute('position', new THREE.Float32BufferAttribute(wing, 3));
  g.setAttribute('place', new THREE.InstancedBufferAttribute(new Float32Array(spots.flatMap((p, i) => Array.from({ length: each }, (_, k) => [...p, (i * 0.31 + k * 0.417) % 1]).flat())), 4));
  g.instanceCount = spots.length * each;
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...air }, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      attribute vec4 place; uniform float uTime; varying vec3 vP, vC; varying vec2 vW;
      void main() {
        float s = place.w, t = uTime * (0.35 + 0.25 * s) + s * 50.0;
        vec3 c = place.xyz + vec3(sin(t * 1.3) * 1.1 + sin(t * 3.1) * 0.25, 0.7 + 0.45 * sin(t * 1.9 + s * 9.0) + 0.1 * sin(t * 7.0), cos(t * 1.1) * 1.1 + cos(t * 2.7) * 0.25);
        // De viker unna deg.
        vec3 off = c - cameraPosition; c += off / max(length(off), 0.05) * 0.7 * smoothstep(1.3, 0.2, length(off));
        float yaw = t * 1.2 + sin(t * 2.0), flap = abs(sin(uTime * (11.0 + 5.0 * s) + s * 60.0)) * 1.25;
        vec3 p = position * vec3(0.055, 1.0, 0.75);
        p.y = abs(p.x) * sin(flap); p.x *= cos(flap);
        float q = sin(yaw), r = cos(yaw); p.xz = vec2(p.x * r + p.z * q, -p.x * q + p.z * r);
        vP = c + p * 1.3; vW = position.xz;
        vC = s < 0.35 ? vec3(0.95, 0.4, 0.04) : s < 0.7 ? vec3(0.12, 0.4, 0.95) : vec3(0.95, 0.85, 0.25);
        gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vP, vC; varying vec2 vW;
      ${DUSTY}
      void main() {
        vec3 c = mix(vC, vec3(0.02), smoothstep(0.62, 0.8, abs(vW.x)) + smoothstep(0.1, 0.02, abs(vW.x)));
        gl_FragColor = vec4(tone(throughAir(c * (uSoft * 1.5 + uSunny * 0.45), vP)), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  return mesh;
}

// En lyd som kommer fra ett sted hele tiden, og som slutter når banen gjør det.
export class Steady {
  constructor(name, at, { level = 0.6, reach = 5 } = {}) { Object.assign(this, { name, at, level, reach }); }

  update(game) {
    if (!game?.sound || this.sound === game.sound) return;
    this.sound = game.sound;
    this.stop?.();
    const held = game.sound.hold(this.name, this.at, { reach: this.reach });
    held.set({ level: this.level });
    this.set = held.set;
    this.stop = () => held.stop?.();
  }

  // Resten av lydene i banen stopper av seg selv, men denne går i sløyfe.
  dispose() { this.stop?.(); this.stop = this.sound = null; }
}

// Klatter av lava som spruter opp og faller ned igjen. Banen regnes ut i skyggeleggeren.
export class Spurts {
  constructor(count = 40) {
    const ball = new THREE.IcosahedronGeometry(1, 1);
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', ball.attributes.position);
    this.from = new THREE.InstancedBufferAttribute(new Float32Array(count * 4).fill(-99), 4);
    this.speed = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4);
    g.setAttribute('from', this.from);
    g.setAttribute('speed', this.speed);
    g.instanceCount = count;
    this.next = 0;
    this.count = count;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { ...air },
      vertexShader: /* glsl */`
        attribute vec4 from, speed; uniform float uTime; varying vec3 vP, vN; varying float vAge;
        void main() {
          float t = uTime - from.w; vAge = t;
          vec3 way = speed.xyz - vec3(0.0, 9.0 * t, 0.0), at = from.xyz + speed.xyz * t - vec3(0.0, 4.5 * t * t, 0.0);
          vec3 along = normalize(way + 1e-4);
          vec3 p = position * speed.w * smoothstep(0.0, 0.08, t); p += along * dot(p, along) * min(1.4, length(way) * 0.16);
          if (t < 0.0 || at.y < -0.6) p *= 0.0;
          vN = position; vP = at + p;
          gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
        }`,
      fragmentShader: /* glsl */`
        varying vec3 vP, vN; varying float vAge;
        ${DUSTY}
        void main() {
          float face = max(dot(normalize(vN), normalize(cameraPosition - vP)), 0.0);
          vec3 c = mix(vec3(0.9, 0.09, 0.01), vec3(2.8, 1.1, 0.22), smoothstep(0.2, 1.0, face) * smoothstep(2.2, 0.2, vAge));
          gl_FragColor = vec4(tone(throughAir(c, vP)), 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.frustumCulled = false;
  }

  burst(x, y, z, many, force = 1) {
    for (let i = 0; i < many; i++) {
      const [turn, out] = [Math.random() * 6.28, Math.random()];
      this.from.setXYZW(this.next, x + Math.sin(turn) * 0.3, y, z + Math.cos(turn) * 0.3, air.uTime.value + 0.12 * Math.random());
      this.speed.setXYZW(this.next, Math.sin(turn) * out * 1.8 * force, (3.4 + 3 * Math.random()) * force, Math.cos(turn) * out * 1.8 * force, 0.06 + 0.13 * Math.random() ** 2);
      this.next = (this.next + 1) % this.count;
    }
    this.from.needsUpdate = this.speed.needsUpdate = true;
  }
}

// Løse biter som drysser: blader fra en liane, gnister fra en kjetting, småklosser. tints er fargene, og glow er om de lyser selv.
export class Bits {
  constructor(tints, { count = 48, size = 0.07, fall = 0.9, glow = false } = {}) {
    const paint = (i) => `vec3(${(tints[i] ?? tints[0]).map((k) => k.toFixed(3)).join(', ')})`;
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -1, 0.55, 0, 0, -0.55, 0, 0, 0.55, 0, 0, 0, 0, 1, -0.55, 0, 0], 3));
    this.from = new THREE.InstancedBufferAttribute(new Float32Array(count * 4).fill(-99), 4);
    this.speed = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4);
    g.setAttribute('from', this.from);
    g.setAttribute('speed', this.speed);
    g.instanceCount = count;
    Object.assign(this, { count, next: 0 });
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { ...air }, side: THREE.DoubleSide,
      vertexShader: /* glsl */`
        attribute vec4 from, speed; uniform float uTime; varying vec3 vP, vN, vC;
        void main() {
          float t = uTime - from.w, seed = speed.w, life = ${glow ? '0.7' : '3.2'};
          vec3 at = from.xyz + speed.xyz * (1.0 - exp(-2.6 * t)) / 2.6 - vec3(0.0, ${fall.toFixed(2)} * t * ${glow ? 't * 3.0' : 'smoothstep(0.0, 0.8, t)'}, 0.0);
          at.xz += ${glow ? '0.0' : '0.16'} * vec2(sin(t * 3.1 + seed * 40.0), cos(t * 2.7 + seed * 70.0)) * smoothstep(0.2, 1.0, t);
          float a = seed * 60.0 + t * (2.0 + 3.0 * seed), b = seed * 90.0 + t * 3.4;
          vec3 p = position * ${size.toFixed(3)} * (0.7 + 0.6 * fract(seed * 17.0)), n = vec3(0.0, 1.0, 0.0);
          mat2 u = mat2(cos(a), sin(a), -sin(a), cos(a)), w = mat2(cos(b), sin(b), -sin(b), cos(b));
          p.yz = u * p.yz; n.yz = u * n.yz; p.xy = w * p.xy; n.xy = w * n.xy;
          p *= smoothstep(0.0, 0.06, t) * smoothstep(life, life * 0.7, t) * step(0.0, t) * smoothstep(0.3, 0.9, distance(at, cameraPosition));
          float k = fract(seed * 7.7);
          vC = k < 0.34 ? ${paint(0)} : k < 0.67 ? ${paint(1)} : ${paint(2)};
          vN = n; vP = at + p;
          gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
        }`,
      fragmentShader: /* glsl */`
        varying vec3 vP, vN, vC;
        ${DUSTY}
        void main() {
          vec3 c = vC * ${glow ? '1.0' : '(uSoft * 1.2 + uSunny * (0.2 + 0.5 * abs(dot(normalize(vN), uWay))))'};
          gl_FragColor = vec4(tone(throughAir(c, vP)), 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.frustumCulled = false;
  }

  burst(at, many, force = 1, wide = 0.15) {
    const any = () => Math.random() * 2 - 1;
    for (let i = 0; i < many; i++) {
      this.from.setXYZW(this.next, at.x + any() * wide, at.y + any() * wide, at.z + any() * wide, air.uTime.value + 0.1 * Math.random());
      this.speed.setXYZW(this.next, any() * 1.6 * force, (0.4 + Math.random()) * force, any() * 1.6 * force, Math.random());
      this.next = (this.next + 1) % this.count;
    }
    this.from.needsUpdate = this.speed.needsUpdate = true;
  }
}
