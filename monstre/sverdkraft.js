// Kreftene i sverdet: snurreangrepet, lynet fra himmelen og bølgen som skytes fra bladet.
// Hold høyre avtrekker inne. Kraften kryper opp langs bladet, og når den når spissen, sier det kling. Sving, og den går rundt deg i en virvel.
// Holder du videre til bladet er gyllent, når neste slag mye lenger enn bladet. Løft et ladd sverd over hodet, og lynet slår ned.
// På skjermen holder du museknappen (eller mellomrom) og slipper. Holder du enda lenger, kommer lynet.
// Kampen (kampspill.js) bestemmer hva som blir truffet. Her er bare ladingen og det man ser.
import * as THREE from 'three';

export const SPIN = 2;     // så mange deler må sverdet ha for å snurre
export const STORM = 4;    // og så mange for lyn og bølger
const LOADS = 0.9;         // sekunder til det er ladd
const GOLDEN = 2.6;        // og til det er gyllent, så slaget sender en bølge
const LONGER = 4;          // så lenge må du holde på skjermen for lynet
const REST = 1.1;          // sekunder etter en ring før du kan lade igjen
const AFTER = 5;           // og etter et lyn
const RAISED = 0.18;       // så lenge må sverdet være løftet
const WHIRL = 0.85;        // så lenge varer virvelen
const TURNS = 2;           // og så mange runder går den
const WAVES = 2;           // så mange bølger kan være i lufta
const FAST = 11;           // meter i sekundet
const FAR = 3.4;           // og så langt går de. Det er et langt hogg, ikke et skudd, for det har du blasteren til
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

// Hvor hodet på virvelen er. Den farer av gårde og roer seg på slutten.
const HEAD = `float headAt(float age) { return ${(TURNS * 6.2832).toFixed(4)} * (1.0 - pow(1.0 - age, 2.2)); }`;

// Ringen: to blader av lys som farer rundt deg og drar en lang hale etter seg, og en støtbølge som løper foran dem.
function ringMesh() {
  const mesh = glowing({ uAge: { value: 1 }, uTurn: { value: 0 }, uWay: { value: 1 } },
    'varying vec2 vAt; void main() { vAt = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    `uniform float uAge, uTurn, uWay; varying vec2 vAt; ${NOISE} ${HEAD}
    void main() {
      float r = length(vAt), w = (atan(vAt.y, vAt.x) - uTurn) * uWay;
      float reach = 0.35 + 0.60 * (1.0 - pow(1.0 - min(1.0, uAge * 1.8), 3.0));
      float behind = fract((headAt(uAge) - w) / 3.14159);     // 0 ved et av bladene, 1 like foran det neste
      float soften = smoothstep(0.0, 0.16, behind);             // forkanten er myk
      float blade = exp(-behind * 9.0) * soften, tail = pow(1.0 - behind, 2.4) * soften;
      float inside = smoothstep(reach + 0.02, reach - 0.05, r) * smoothstep(0.14, 0.36, r);
      float lines = soft(vec2(r * 46.0, behind * 2.0)) * soft(vec2(r * 17.0 + 4.0, behind * 5.0));
      float rim = exp(-pow((r - reach) / 0.020, 2.0));
      float shock = exp(-pow((r - 0.25 - 0.9 * uAge) / 0.05, 2.0)) * (1.0 - uAge);
      float on = smoothstep(0.0, 0.06, uAge) * (1.0 - smoothstep(0.62, 1.0, uAge));
      vec3 blue = vec3(0.08, 0.46, 1.0), pale = vec3(0.75, 0.93, 1.0);
      vec3 colour = blue * tail * (0.18 + 1.5 * lines) * (0.35 + 0.75 * r) * inside + pale * blade * inside * 1.1
        + mix(blue, pale, blade + 0.35 * tail) * rim * (0.25 + 1.1 * tail) + blue * shock * 0.5;
      gl_FragColor = vec4(colour * on * 0.7, 1.0);
      END;
    }`);
  mesh.geometry = new THREE.RingGeometry(0.1, 1.15, 72, 1).rotateX(-Math.PI / 2);
  return mesh;
}

// Vinden rundt virvelen: bånd av lys som jager rundt deg i en krans. Den ligger under øynene, så du alltid ser verden stå stille over den.
function windMesh() {
  const mesh = glowing({ uAge: { value: 1 }, uTurn: { value: 0 }, uWay: { value: 1 } },
    `uniform float uAge; varying vec2 vAt; varying float vHigh;
    void main() {
      vHigh = uv.y;
      vAt = position.xz;
      vec3 p = position;
      p.xz *= (0.55 + 0.35 * (1.0 - pow(1.0 - uAge, 3.0))) * (0.9 + 0.22 * uv.y);
      p.y += 0.25 * uAge;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    }`,
    `uniform float uAge, uTurn, uWay; varying vec2 vAt; varying float vHigh; ${NOISE} ${HEAD}
    void main() {
      float w = (atan(vAt.y, vAt.x) - uTurn) * uWay;
      float behind = fract((headAt(uAge) - w) / 3.14159);
      float tail = pow(1.0 - behind, 1.7) * smoothstep(0.0, 0.14, behind) * exp(-pow((vHigh - 0.42) / (0.05 + 0.9 * behind), 2.0)); // smal foran og bred bak
      float y = vHigh + 0.10 * sin(behind * 5.0);
      float bands = pow(soft(vec2(y * 15.0, behind * 2.2 + 3.0)), 3.0) * 2.6 + exp(-pow((y - 0.42) / 0.035, 2.0)) * (0.4 + exp(-behind * 14.0));
      float on = smoothstep(0.0, 0.08, uAge) * (1.0 - smoothstep(0.55, 1.0, uAge)) * smoothstep(0.0, 0.25, vHigh) * smoothstep(1.0, 0.6, vHigh);
      gl_FragColor = vec4(mix(vec3(0.06, 0.40, 1.0), vec3(0.7, 0.92, 1.0), min(1.0, bands * 0.4) * tail) * bands * tail * on * 0.6, 1.0);
      END;
    }`);
  mesh.geometry = new THREE.CylinderGeometry(1, 1, 0.75, 72, 1, true);
  return mesh;
}

// Ladingen: kraften snor seg opp langs bladet. Det er blått til det er klart, og gyllent når det kan sende en bølge.
function chargeMesh() {
  const mesh = glowing({ uFrom: { value: new THREE.Vector3() }, uEnd: { value: new THREE.Vector3() }, uFill: { value: 0 }, uGold: { value: 0 }, uStar: { value: 0 }, uTime: { value: 0 }, uWide: { value: 0.24 }, uBright: { value: 1 } },
    `uniform vec3 uFrom, uEnd; uniform float uWide; varying vec2 vAt;
    void main() {
      vAt = position.xy;
      vec3 along = uEnd - uFrom, p = uFrom + along * position.y;
      vec3 aside = normalize(cross(along, cameraPosition - p) + 1e-5);
      gl_Position = projectionMatrix * viewMatrix * vec4(p + aside * position.x * uWide, 1.0);
    }`,
    `uniform float uFill, uGold, uStar, uTime, uBright; varying vec2 vAt; ${NOISE}
    void main() {
      float x = vAt.x, y = vAt.y, light = 0.0;
      float up = smoothstep(uFill + 0.02, uFill - 0.05, y) * smoothstep(-0.10, 0.04, y);
      // Tre tråder som snor seg rundt bladet. De strammer seg inn mot spissen.
      for (int i = 0; i < 3; i++) {
        float s = y * 13.0 - uTime * 9.0 + float(i) * 2.094;
        float at = (0.50 - 0.28 * y) * sin(s), front = 0.55 + 0.45 * cos(s);
        light += exp(-pow((x - at) / 0.055, 2.0)) * front;
      }
      float glow = exp(-abs(x) * 6.0) * (0.35 + 0.35 * soft(vec2(x * 4.0, y * 9.0 - uTime * 6.0)));
      float front = exp(-pow((y - uFill) / 0.022, 2.0)) * exp(-x * x * 7.0) * step(0.01, uFill) * step(uFill, 0.99);
      // Stjernen på spissen i det øyeblikket det er klart.
      vec2 q = vec2(x * 0.24, (y - 0.97) * 0.95);
      float r = length(q);
      float star = uStar * (0.010 / (r + 0.012) * smoothstep(0.23, 0.05, r) + smoothstep(0.012, 0.0, abs(q.x)) * smoothstep(0.16, 0.0, abs(q.y)) + smoothstep(0.012, 0.0, abs(q.y)) * smoothstep(0.22, 0.0, abs(q.x)));
      vec3 deep = mix(vec3(0.07, 0.45, 1.0), vec3(1.0, 0.36, 0.01), uGold), pale = mix(vec3(0.75, 0.94, 1.0), vec3(1.0, 0.78, 0.30), uGold);
      vec3 colour = (deep * (glow + 0.55 * light) + pale * light * light * 0.45) * up + pale * (1.2 * front + star);
      gl_FragColor = vec4(colour * uBright * smoothstep(1.0, 0.8, abs(x)) * smoothstep(1.24, 1.12, y), 1.0);
      END;
    }`);
  mesh.geometry = new THREE.PlaneGeometry(2, 1.4, 1, 14).translate(0, 0.55, 0);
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
      gl_FragColor = vec4((vec3(1.0, 0.95, 0.75) * core + vec3(1.0, 0.50, 0.08) * halo) * uOn * smoothstep(1.0, 0.8, abs(x)) * smoothstep(0.48, 0.22, abs(vAt.y)), 1.0);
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
    this.wind = windMesh();
    this.glow = chargeMesh();
    this.waves = Array.from({ length: WAVES }, () => ({ mesh: crescentMesh(), left: 0, at: new THREE.Vector3(), way: new THREE.Vector3(), hit: new Set() }));
    this.bolts = Array.from({ length: BOLTS }, () => ({ mesh: boltMesh(), age: 1, wait: 0, then: null }));
    this.all = [this.ring, this.wind, this.glow, ...this.waves.map((w) => w.mesh), ...this.bolts.map((o) => o.mesh)];
    scene.add(...this.all);
    this.clear();
  }

  clear() {
    this.held = this.rest = this.up = this.star = this.gold = 0;
    this.age = 1;
    for (const w of this.waves) w.left = 0;
    for (const o of this.bolts) Object.assign(o, { age: 1, wait: 0, then: null });
    for (const mesh of this.all) mesh.visible = false;
  }

  get charge() { return Math.min(1, this.held / LOADS); }

  get full() { return this.held >= LOADS; }

  // Er det ladd så lenge at slaget sender en bølge?
  get golden() { return this.held >= GOLDEN; }

  // high er om sverdet er løftet over hodet, og rising om det er på vei opp. Da er det ikke et slag.
  // down er om knappen holdes. Svarer med «ladd», «gyllent», «ring», «bølge» eller «lyn» når noe skjer. storm er om sverdet er sterkt nok for bølger og lyn.
  load(delta, { down, sword, high = false, rising = false, storm = false, vr = true }) {
    this.rest = Math.max(0, this.rest - delta);
    const was = this.held;
    const blow = was >= GOLDEN ? 'bølge' : 'ring';
    if (!down || this.rest > 0) {
      this.held = 0;
      this.up = 0;
      // På skjermen går kraften når du slipper.
      return !vr && was >= LOADS && !this.rest ? this.spend(blow) : null;
    }
    this.held = Math.min(storm ? Infinity : GOLDEN - 0.01, this.held + delta);
    if (this.full && was < LOADS) { this.star = 1; return 'ladd'; }
    if (this.golden && was < GOLDEN) { this.star = 1; return 'gyllent'; }
    if (!this.full) return null;
    if (vr) {
      this.up = high && storm ? this.up + delta : 0;
      if (this.up > RAISED) return this.spend('lyn');
      if (!high && !(rising && storm) && sword.swinging) return this.spend(blow);
    } else if (storm && this.held > LONGER) return this.spend('lyn');
    return null;
  }

  // Viser kraften i bladet. from og end er de to endene av det, og big hvor stor du er.
  show(delta, from, end, big = 1, bright = 1) {
    this.star = Math.max(0, this.star - delta * 2.2);
    this.gold += ((this.golden ? 1 : 0) - this.gold) * Math.min(1, delta * 9);
    const { glow } = this;
    glow.visible = Boolean(from && end) && (this.held > 0.12 || this.star > 0);
    if (!glow.visible) return;
    const u = glow.material.uniforms;
    u.uFrom.value.copy(from);
    u.uEnd.value.copy(end);
    u.uFill.value = this.held > 0 ? 1.12 * Math.min(1, this.held / LOADS) : 0;
    u.uGold.value = this.gold;
    u.uStar.value = this.star;
    u.uWide.value = 0.24 * big;
    u.uBright.value = bright;
    u.uTime.value += delta * (0.6 + 0.8 * Math.min(1, this.held / GOLDEN));
  }

  spend(what) {
    this.held = this.up = this.star = 0;
    this.rest = what === 'lyn' ? AFTER : REST;
    return what;
  }

  // Virvelen går rundt deg. far er hvor langt den når, turn hvor den begynner, og way er 1 eller -1 etter hvilken vei du slo.
  spin(at, far, turn = 0, way = 1) {
    this.age = 0;
    for (const mesh of [this.ring, this.wind]) {
      mesh.position.copy(at);
      mesh.material.uniforms.uTurn.value = turn;
      mesh.material.uniforms.uWay.value = way;
      mesh.visible = true;
    }
    this.ring.scale.set(far, 1, far);
    this.wind.scale.set(far, 1, far);
    this.wind.position.y -= 0.1;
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
    if (!w) return false;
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
      this.age = Math.min(1, this.age + delta / WHIRL);
      for (const mesh of [this.ring, this.wind]) { mesh.material.uniforms.uAge.value = this.age; mesh.visible = this.age < 1; }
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
      u.uOn.value = Math.min(1, w.left / 1.8);
      w.mesh.position.copy(w.at);
      w.mesh.scale.setScalar(0.75 + 0.6 * Math.min(1, (FAR - w.left) / 2.4));
      w.mesh.visible = w.left > 0;
    }
  }
}
