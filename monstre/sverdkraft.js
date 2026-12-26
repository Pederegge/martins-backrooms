// Kreftene i sverdet: snurreangrepet, lynet fra himmelen og bølgen som skytes fra bladet.
// Hold høyre avtrekker inne til bladet er ladd. Sving, og kraften går rundt deg i en ring. Løft bladet rett opp, og lynet slår ned.
// På skjermen holder du museknappen (eller mellomrom) og slipper for ringen. Holder du lenger, kommer lynet.
// Kampen (kampspill.js) bestemmer hva som blir truffet. Her er bare ladingen og det man ser.
import * as THREE from 'three';

export const SPIN = 2;     // så mange deler må sverdet ha for å snurre
export const STORM = 4;    // og så mange for lyn og bølger
const LOADS = 0.75;        // sekunder til det er ladd
const LONGER = 1.7;        // og så lenge må du holde på skjermen for lynet
const REST = 1.1;          // sekunder etter en ring før du kan lade igjen
const AFTER = 5;           // og etter et lyn
const RAISED = 0.3;        // så lenge må bladet peke rett opp
const RING = 0.42;         // så lenge bruker ringen på å nå ytterst
const WAVES = 3;           // så mange bølger kan være i lufta
const FAST = 13;           // meter i sekundet
const FAR = 15;            // og så langt går de
const BOLTS = 5;           // så mange lyn på en gang
const TALL = 11;           // og så høyt oppe begynner de
const LASTS = 0.38;
const [a, b, c] = Array.from({ length: 3 }, () => new THREE.Vector3());
const frame = new THREE.Matrix4();

const glowing = (uniforms, vertexShader, fragmentShader) => {
  const mesh = new THREE.Mesh(undefined, new THREE.ShaderMaterial({
    uniforms, vertexShader, fragmentShader: `${fragmentShader.replace('END;', '#include <colorspace_fragment>\n')}`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  }));
  mesh.visible = false;
  mesh.frustumCulled = false;
  return mesh;
};
const NOISE = 'float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); } float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y); }';

// Ringen: en flat bølge av kraft, med strålen lengst framme og en hale av gnister bak.
function ringMesh() {
  const mesh = glowing({ uAge: { value: 1 }, uTurn: { value: 0 } },
    'varying vec2 vAt; void main() { vAt = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    `uniform float uAge, uTurn; varying vec2 vAt; ${NOISE}
    void main() {
      float r = length(vAt), w = atan(vAt.y, vAt.x);
      float at = 0.18 + 0.80 * (1.0 - pow(1.0 - uAge, 2.2));
      float back = max(0.0, at - r);
      float edge = exp(-pow((r - at) / 0.022, 2.0));
      float tail = exp(-back * 7.0) * step(r, at) * smoothstep(0.10, 0.28, r);
      float sweep = fract((w - uTurn) / 6.2832);              // snurrer med slaget
      float n = soft(vec2(w * 7.0 + r * 5.0, r * 16.0 - uAge * 9.0));
      float on = 1.0 - smoothstep(0.62, 1.0, uAge);
      vec3 colour = vec3(0.10, 0.50, 1.0) * tail * (0.25 + 0.9 * n * n) * (0.45 + 0.75 * sweep * sweep) + mix(vec3(0.2, 0.65, 1.0), vec3(1.0), 0.55) * edge * (0.7 + 0.5 * n);
      gl_FragColor = vec4(colour * on, 1.0);
      END;
    }`);
  mesh.geometry = new THREE.RingGeometry(0.1, 1.05, 64, 1).rotateX(-Math.PI / 2);
  return mesh;
}

// Bølgen fra bladet: en halvmåne som er skarp foran og rakner bak. Framover er minus z.
function crescentMesh() {
  const mesh = glowing({ uOn: { value: 1 }, uTime: { value: Math.random() * 9 } },
    'varying vec2 vAt; void main() { vAt = position.xy; vec3 p = position; p.z = 0.55 * p.x * p.x + 0.10 * p.y * p.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }',
    `uniform float uOn, uTime; varying vec2 vAt; ${NOISE}
    void main() {
      float x = vAt.x;
      float wide = 0.20 * pow(max(0.0, 1.0 - x * x), 0.8);
      float d = abs(vAt.y) / max(wide, 0.001);
      float n = soft(vec2(x * 7.0, vAt.y * 9.0 - uTime * 6.0));
      float core = exp(-9.0 * d * d), halo = exp(-2.2 * d * d) * (0.35 + 0.7 * n);
      gl_FragColor = vec4((vec3(0.85, 0.95, 1.0) * core + vec3(0.10, 0.50, 1.0) * halo) * uOn * smoothstep(1.0, 0.8, abs(x)) * smoothstep(0.48, 0.22, abs(vAt.y)), 1.0);
      END;
    }`);
  mesh.geometry = new THREE.PlaneGeometry(2, 1.0, 24, 6);
  return mesh;
}

// Lynet: et bånd som alltid vender mot øynene. Det lyser opp én gang og dør rolig ut, så det ikke blinker.
function boltMesh() {
  const mesh = glowing({ uAge: { value: 1 }, uSeed: { value: 0 } },
    `varying vec2 vUv;
    void main() {
      vUv = uv;
      vec3 middle = (modelMatrix * vec4(0.0, position.y, 0.0, 1.0)).xyz, way = cameraPosition - middle;
      vec3 aside = normalize(vec3(way.z, 0.0, -way.x) + 1e-4);
      gl_Position = projectionMatrix * viewMatrix * vec4(middle + aside * position.x, 1.0);
    }`,
    `uniform float uAge, uSeed; varying vec2 vUv; ${NOISE}
    float path(float y, float s) { return (soft(vec2(y * 7.0, s)) - 0.5) * 0.95 + (soft(vec2(y * 23.0, s + 3.0)) - 0.5) * 0.32 + (soft(vec2(y * 70.0, s + 7.0)) - 0.5) * 0.09; }
    void main() {
      float x = vUv.x * 2.0 - 1.0, y = vUv.y, near = smoothstep(0.0, 0.10, y);
      float d = abs(x - path(y, uSeed) * near);
      float light = 0.016 / (d + 0.010) - 0.02;
      // To greiner som slipper taket på veien ned.
      for (int i = 0; i < 2; i++) {
        float from = 0.45 + 0.3 * float(i), down = from - y;
        float g = abs(x - path(from, uSeed) - (float(i) * 2.0 - 1.0) * down * 1.9 - path(y, uSeed + 11.0 + float(i)) * 0.35 * step(0.0, down) * min(1.0, down * 6.0));
        light += step(0.0, down) * smoothstep(0.30, 0.0, down) * max(0.0, 0.007 / (g + 0.010) - 0.03);
      }
      float foot = exp(-14.0 * x * x - 500.0 * y * y) * smoothstep(0.0, 0.012, y) * 0.9;
      float on = smoothstep(0.0, 0.10, uAge) * pow(1.0 - uAge, 1.6) * smoothstep(1.0, 0.75, abs(x));
      gl_FragColor = vec4((vec3(0.35, 0.62, 1.0) * max(light, 0.0) * smoothstep(0.0, 0.012, y) + vec3(0.9, 0.95, 1.0) * smoothstep(0.7, 1.5, light) + vec3(0.2, 0.5, 1.0) * foot) * on, 1.0);
      END;
    }`);
  mesh.geometry = new THREE.PlaneGeometry(2.4, 1, 1, 12).translate(0, 0.5, 0);
  return mesh;
}

export class SwordPower {
  constructor(scene) {
    this.ring = ringMesh();
    this.waves = Array.from({ length: WAVES }, () => ({ mesh: crescentMesh(), left: 0, at: new THREE.Vector3(), way: new THREE.Vector3(), hit: new Set() }));
    this.bolts = Array.from({ length: BOLTS }, () => ({ mesh: boltMesh(), age: 1, wait: 0, then: null }));
    this.all = [this.ring, ...this.waves.map((w) => w.mesh), ...this.bolts.map((o) => o.mesh)];
    scene.add(...this.all);
    this.clear();
  }

  clear() {
    this.held = this.rest = this.up = this.cut = 0;
    this.age = 1;
    this.told = false;
    for (const w of this.waves) w.left = 0;
    for (const o of this.bolts) Object.assign(o, { age: 1, wait: 0, then: null });
    for (const mesh of this.all) mesh.visible = false;
  }

  get charge() { return Math.min(1, this.held / LOADS); }

  get full() { return this.held >= LOADS; }

  // down er om knappen holdes. Svarer med «ladd», «ring» eller «lyn» når noe skjer. storm er om sverdet er sterkt nok for lyn.
  load(delta, { down, sword, high = false, storm = false, vr = true }) {
    this.rest = Math.max(0, this.rest - delta);
    this.cut = Math.max(0, this.cut - delta);
    const was = this.held;
    if (!down || this.rest > 0) {
      this.held = 0;
      this.up = 0;
      // På skjermen går ringen når du slipper.
      return !vr && was >= LOADS && !this.rest ? this.spend('ring') : null;
    }
    this.held += delta;
    if (this.full && was < LOADS) return 'ladd';
    if (!this.full) return null;
    if (vr) {
      this.up = high && storm ? this.up + delta : 0;
      if (this.up > RAISED) return this.spend('lyn');
      if (!high && sword.swinging) return this.spend('ring');
    } else if (storm && this.held > LONGER) return this.spend('lyn');
    return null;
  }

  spend(what) {
    this.held = this.up = 0;
    this.rest = what === 'lyn' ? AFTER : REST;
    return what;
  }

  // Ringen går ut fra deg. far er hvor langt den når, i meter.
  spin(at, far, turn = 0) {
    this.age = 0;
    this.ring.position.copy(at);
    this.ring.scale.set(far, 1, far);
    this.ring.material.uniforms.uTurn.value = turn;
    this.ring.visible = true;
  }

  // Et lyn slår ned i at om wait sekunder, og then() kalles når det treffer.
  strike(at, wait, then) {
    const o = this.bolts.find((k) => k.age >= 1 && !k.then);
    if (!o) return;
    Object.assign(o, { age: 0, wait, then });
    o.mesh.position.copy(at);
    o.mesh.scale.set(1, TALL, 1);
    o.mesh.material.uniforms.uSeed.value = Math.random() * 50;
  }

  // En bølge skytes fra bladet. lean er retningen bladet ligger, så bølgen får samme helling som slaget.
  shoot(from, way, lean) {
    const w = this.waves.find((o) => o.left <= 0);
    if (!w || this.cut > 0) return false;
    this.cut = 0.55;
    w.left = FAR;
    w.at.copy(from);
    w.way.copy(way).normalize();
    w.hit.clear();
    c.copy(w.way).negate();
    a.copy(lean).addScaledVector(c, -lean.dot(c));
    if (a.lengthSq() < 0.01) a.set(1, 0, 0).addScaledVector(c, -c.x);
    a.normalize();
    b.crossVectors(c, a);
    w.mesh.quaternion.setFromRotationMatrix(frame.makeBasis(a, b, c));
    w.mesh.visible = true;
    return true;
  }

  // touch(bølge, fra, stein) kalles for hver bølge i hvert bilde, og svarer ja når den skal stoppe.
  update(delta, { solid, touch }) {
    if (this.age < 1) {
      this.age = Math.min(1, this.age + delta / RING * 0.7);
      this.ring.material.uniforms.uAge.value = this.age;
      this.ring.visible = this.age < 1;
    }
    for (const o of this.bolts) {
      if (o.wait > 0) { o.wait -= delta; continue; }
      if (o.then) { const then = o.then; o.then = null; then(); }
      if (o.age < 1) o.age = Math.min(1, o.age + delta / LASTS);
      o.mesh.material.uniforms.uAge.value = o.age;
      o.mesh.visible = o.age < 1;
    }
    for (const w of this.waves) {
      if (w.left <= 0) continue;
      const from = a.copy(w.at).clone();
      w.at.addScaledVector(w.way, FAST * delta);
      w.left -= FAST * delta;
      if (solid(from.x, from.z, w.at.x, w.at.z) || touch(w, from)) w.left = 0;
      const u = w.mesh.material.uniforms;
      u.uTime.value += delta;
      u.uOn.value = Math.min(1, w.left / 3);
      w.mesh.position.copy(w.at);
      w.mesh.scale.setScalar(0.55 + 0.5 * Math.min(1, (FAR - w.left) / 3));
      w.mesh.visible = w.left > 0;
    }
  }
}
