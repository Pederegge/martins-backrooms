// Verdensrommet i filmene: jorda slik satellittene ser den, melkeveien, en spiralgalakse, sola og hyperfarten.
// Bildene lages av verktoy/kosmos.py.
import * as THREE from 'three';
import { join, prop, shared } from './flater.js';
import { roll } from './smaatt.js';
import { STREAK, STREAK_LIGHT, STRIP, strip } from './striper.js';

export const GLOWING = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
const PLAIN = 'varying vec2 vUv; varying vec3 vP; void main() { vUv = uv; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
export const shader = (uniforms, fragmentShader, more = {}) => new THREE.ShaderMaterial({ uniforms: { ...shared, ...uniforms }, vertexShader: PLAIN, fragmentShader: `uniform sampler2D uNoise; uniform float uTime; varying vec2 vUv; varying vec3 vP;\n${fragmentShader}`, ...more });

export function canvasTexture(w, h) {
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return { pen: canvas.getContext('2d'), map };
}

// Løse ting i filmene. Tåka på kartet skal ikke synes der.
export function solid(colour, more) {
  const m = prop(colour, more);
  m.uniforms.uFog = { value: 0 };
  return m;
}

// Bildene er tomme til de er lastet, og fylles i samme plass etterpå.
const maps = Object.fromEntries(['jorda', 'jorda-mer', 'galakse', 'himmel'].map((name) => [name, { value: null }]));
let loading;
export function loadSpace(renderer) {
  loading ??= (async () => {
    const loader = new THREE.TextureLoader();
    await Promise.all(Object.entries(maps).map(async ([name, slot]) => {
      const texture = await loader.loadAsync(new URL(`./bilder/${name}.webp`, import.meta.url).href);
      if (name !== 'jorda-mer') texture.colorSpace = THREE.SRGBColorSpace;
      texture.wrapS = THREE.RepeatWrapping;
      texture.anisotropy = 4;
      renderer.initTexture(texture); // til skjermkortet nå, så det ikke hakker når det skal vises
      slot.value = texture;
    }));
  })().catch((error) => { loading = null; console.error(error); });
  return loading.then(() => { for (const { value } of Object.values(maps)) if (value) renderer.initTexture(value); }); // er de tatt ut igjen, legges de inn på nytt
}

// Gir skjermkortet plassen tilbake når filmen er over.
export function restSpace() { for (const { value } of Object.values(maps)) value?.dispose(); }

const GLOBE = /* glsl */`
  varying vec3 vN, vP, vV;
  void main() {
    vN = normalize(mat3(modelMatrix) * normal);
    vP = position;
    vec4 w = modelMatrix * vec4(position, 1.0);
    vV = cameraPosition - w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

// Jorda. sun er veien mot sola i verden, og deles med lufta rundt.
export function earth(sun = new THREE.Vector3(-0.6, 0.35, 0.7).normalize()) {
  const uSun = { value: sun };
  const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), new THREE.ShaderMaterial({
    uniforms: { ...shared, uDayMap: maps.jorda, uMore: maps['jorda-mer'], uSun },
    vertexShader: GLOBE,
    fragmentShader: /* glsl */`
      uniform sampler2D uDayMap, uMore, uNoise; uniform vec3 uSun; uniform float uTime;
      varying vec3 vN, vP, vV;
      void main() {
        vec3 p = normalize(vP), n = normalize(vN), v = normalize(vV);
        vec2 at = vec2(atan(p.z, -p.x) / 6.2831853 + 0.5, asin(clamp(p.y, -1.0, 1.0)) / 3.1415927 + 0.5);
        // Kartet møter seg selv på baksiden. Der må vi velge skarphet selv, ellers blir det en strek.
        vec2 dx = dFdx(at), dy = dFdy(at);
        dx.x -= floor(dx.x + 0.5); dy.x -= floor(dy.x + 0.5);
        vec3 land = textureGrad(uDayMap, at, dx, dy).rgb;
        vec3 more = textureGrad(uMore, at, dx, dy).rgb;
        vec2 drift = vec2(uTime * 0.0006, 0.0);
        float cloud = textureGrad(uMore, at + drift, dx, dy).g;
        cloud *= 0.75 + 0.5 * texture2D(uNoise, at * vec2(26.0, 13.0)).r;
        float sunny = dot(n, uSun);
        // Skyene kaster skygge på bakken under seg.
        float shade = textureGrad(uMore, at + drift + vec2(0.0035, 0.002), dx, dy).g;
        float day = smoothstep(-0.06, 0.28, sunny);
        vec3 light = mix(vec3(1.0, 0.42, 0.16), vec3(1.0, 0.97, 0.92), smoothstep(0.0, 0.32, sunny)) * day * 1.55;
        float sea = more.b;
        vec3 ground = mix(land * 1.15, land * vec3(0.55, 0.8, 1.05) + vec3(0.0, 0.006, 0.02), sea);
        vec3 c = ground * light * (1.0 - 0.55 * shade);
        // Sola speiler seg i havet.
        float ripple = texture2D(uNoise, at * vec2(90.0, 45.0)).g - 0.5;
        float glint = max(dot(reflect(-uSun, normalize(n + 0.06 * ripple)), v), 0.0);
        c += vec3(1.0, 0.85, 0.62) * (0.9 * pow(glint, 60.0) + 0.16 * pow(glint, 9.0)) * sea * day * (1.0 - cloud);
        c = mix(c, vec3(1.05) * light, clamp(cloud * 1.15, 0.0, 0.96));
        // Byene lyser der det er natt.
        float city = max(more.r - 0.11, 0.0);
        c += vec3(1.0, 0.68, 0.32) * city * city * 14.0 * smoothstep(0.08, -0.12, sunny) * (1.0 - 0.8 * cloud);
        // Lufta blir tettere mot kanten.
        float rim = 1.0 - max(dot(n, v), 0.0);
        vec3 air = mix(vec3(1.0, 0.38, 0.12), vec3(0.24, 0.52, 1.0), smoothstep(-0.05, 0.3, sunny));
        c = mix(c, air * 0.95, pow(rim, 3.2) * 0.85 * smoothstep(-0.2, 0.15, sunny));
        c += vec3(0.05, 0.12, 0.26) * smoothstep(0.0, 0.5, sunny) * 0.4;
        c = c / (1.0 + 0.22 * c);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  // Lufta utenfor kanten, som et tynt, blått skall. Skallet regnes ut fra hvor nær kula hver synsstråle går.
  const air = new THREE.Mesh(new THREE.SphereGeometry(1.13, 64, 40), new THREE.ShaderMaterial({
    uniforms: { uSun }, side: THREE.BackSide, ...GLOWING,
    vertexShader: /* glsl */`
      varying vec3 vW, vMid; varying float vSize;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz; vMid = modelMatrix[3].xyz; vSize = length(modelMatrix[0].xyz);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uSun; varying vec3 vW, vMid; varying float vSize;
      void main() {
        vec3 ray = normalize(vW - cameraPosition);
        vec3 to = (vMid - cameraPosition) / vSize;
        vec3 near = ray * dot(to, ray) - to;
        float high = length(near) - 1.0;
        float thick = high > 0.0 ? exp(-high * 46.0) + 0.28 * exp(-high * 15.0) : 1.0;
        thick *= smoothstep(0.125, 0.08, high);
        float sunny = dot(normalize(near), uSun);
        float ahead = pow(max(dot(ray, uSun), 0.0), 5.0); // står sola bak kanten, tennes hele ringen
        vec3 c = mix(vec3(1.0, 0.36, 0.1), vec3(0.22, 0.52, 1.0), smoothstep(-0.12, 0.28, sunny)) * smoothstep(-0.38, 0.22, sunny);
        c += vec3(1.0, 0.55, 0.25) * ahead * 0.9 * smoothstep(-0.7, 0.1, sunny);
        gl_FragColor = vec4(c * thick * 0.95, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  ball.add(air);
  ball.userData.sun = sun;
  return ball;
}

// En stripete gasskjempe (1) eller en gold måne (2).
export const planet = (kind, sun = new THREE.Vector3(-0.6, 0.35, 0.7)) => new THREE.ShaderMaterial({
  uniforms: { ...shared, uSun: { value: sun } }, defines: { KIND: kind }, vertexShader: GLOBE,
  fragmentShader: /* glsl */`
    uniform sampler2D uNoise; uniform float uTime; uniform vec3 uSun; varying vec3 vN, vP, vV;
    float n3(vec3 p, float s) { vec3 a = abs(normalize(p)); a /= a.x + a.y + a.z; return texture2D(uNoise, p.xy * s).r * a.z + texture2D(uNoise, p.yz * s + 0.3).r * a.x + texture2D(uNoise, p.zx * s + 0.6).r * a.y; }
    void main() {
      vec3 p = normalize(vP), n = normalize(vN), v = normalize(vV);
      vec3 sun = normalize(uSun);
      vec3 c;
      float shade = 1.0;
      #if KIND == 1
        // Skybelter som drar i hverandre, med en storm.
        float spin = atan(p.z, p.x);
        float swirl = n3(p * vec3(1.0, 2.6, 1.0), 0.55) - 0.5, curl = n3(p * vec3(1.0, 3.4, 1.0) + 0.6 * swirl, 1.5) - 0.5;
        float y = p.y + 0.055 * swirl + 0.026 * curl;
        vec2 e = vec2(mod(spin - 1.9 + 3.14159, 6.28318) - 3.14159, (y + 0.33) * 2.6);
        float eye = length(e);
        y += 0.05 * exp(-eye * eye * 14.0) * sin(eye * 40.0);
        float band = 0.5 + 0.5 * sin(y * 21.0 + 2.2 * sin(y * 7.0));
        float fine = 0.5 + 0.5 * sin(y * 74.0 + curl * 7.0);
        c = mix(vec3(0.5, 0.24, 0.12), vec3(0.98, 0.8, 0.55), band);
        c = mix(c, vec3(0.86, 0.5, 0.28), 0.4 * fine);
        c = mix(c, vec3(0.75, 0.2, 0.08), smoothstep(0.36, 0.2, eye) * 0.85);
        c *= 0.82 + 0.5 * curl + 0.25 * swirl;
        c = mix(c, vec3(0.3, 0.32, 0.42), smoothstep(0.72, 1.0, abs(p.y)) * 0.7);
      #else
        // Kratere: lyse kanter mot sola og mørke groper.
        c = vec3(0.42, 0.4, 0.38) * (0.35 + 0.95 * n3(p, 0.45));
        c *= 0.75 + 0.5 * smoothstep(0.42, 0.58, n3(p, 1.9));
        float h = n3(p, 2.7), h2 = n3(p + sun * 0.012, 2.7);
        shade = clamp(1.0 + (h - h2) * 14.0, 0.35, 1.8);
      #endif
      float day = smoothstep(-0.08, 0.55, dot(n, sun));
      float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0);
      c = c * shade * day * 1.35 + (KIND == 1 ? vec3(0.95, 0.55, 0.28) * rim * day * 0.55 : vec3(0.0));
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }`,
});

export const ringOf = () => new THREE.Mesh(new THREE.RingGeometry(1.35, 2.35, 128, 1).rotateX(-Math.PI / 2), shader({}, `void main() {
  float r = length(vP.xz);
  float bands = texture2D(uNoise, vec2(r * 1.7, 0.3)).r * 0.6 + texture2D(uNoise, vec2(r * 7.0, 0.7)).g * 0.35 + texture2D(uNoise, vec2(r * 23.0, 0.2)).b * 0.2;
  float a = smoothstep(1.35, 1.42, r) * smoothstep(2.35, 2.22, r) * smoothstep(0.28, 0.72, bands) * (1.0 - 0.85 * smoothstep(0.03, 0.0, abs(r - 1.98)));
  // Planeten kaster skygge på ringen.
  vec3 sun = normalize(vec3(-0.6, 0.35, 0.7));
  vec3 p = vP; float along = dot(p, sun);
  float dark = along < 0.0 ? smoothstep(1.03, 0.96, length(p - sun * along)) : 0.0;
  gl_FragColor = vec4(vec3(0.95, 0.76, 0.55) * (0.3 + bands) * (1.0 - 0.93 * dark), a * 0.9);
  #include <colorspace_fragment>
}`, { transparent: true, depthWrite: false, side: THREE.DoubleSide }));

export const milkyWay = () => new THREE.Mesh(new THREE.SphereGeometry(400, 48, 32), shader({ uSky: maps.himmel, uShow: { value: 0 } }, `uniform sampler2D uSky; uniform float uShow;
  void main() {
    vec3 c = texture2D(uSky, vUv).rgb;
    float twinkle = 0.85 + 0.3 * texture2D(uNoise, vUv * vec2(80.0, 40.0) + uTime * 0.02).r;
    gl_FragColor = vec4(c * (0.75 + 0.9 * dot(c, vec3(0.4))) * 1.5 * twinkle * uShow, 1.0);
    #include <colorspace_fragment>
  }`, { side: THREE.BackSide, depthWrite: false }));

// Spiralgalaksen. Tre lag gir den litt tykkelse når du flyr forbi.
export function galaxy(size) {
  const group = new THREE.Group();
  const uShow = { value: 0 };
  for (const [lift, power] of [[0, 0.8], [0.02, 0.24], [-0.02, 0.24]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), shader({ uDisk: maps.galakse, uShow, uPower: { value: power } }, `uniform sampler2D uDisk; uniform float uShow, uPower;
      void main() {
        vec2 p = vUv - 0.5;
        float a = uTime * 0.006;
        p = mat2(cos(a), -sin(a), sin(a), cos(a)) * p;
        if (dot(p, p) > 0.249) discard;
        vec3 c = texture2D(uDisk, p + 0.5).rgb;
        gl_FragColor = vec4(c * (0.4 + 0.9 * dot(c, vec3(0.33))) * 0.85 * uPower * uShow, 1.0);
        #include <colorspace_fragment>
      }`, { ...GLOWING, side: THREE.DoubleSide }));
    m.position.z = lift * size;
    group.add(m);
  }
  group.userData.show = uShow;
  return group;
}

// Sola med stråler rundt, og en bred stripe som fra en filmlinse. Den snus alltid mot deg.
const sunShape = (size) => join([new THREE.PlaneGeometry(size, size), strip()]);
export const sunStar = (size) => new THREE.Mesh(sunShape(size), shader({ uShow: { value: 1 } }, `uniform float uShow;
  ${STREAK_LIGHT}
  void main() {
    if (vP.y > 1e5) {
      gl_FragColor = vec4(streakLight(vUv, vec3(0.34, 0.5, 0.95)) * vP.x * uShow, 1.0);
      #include <colorspace_fragment>
      return;
    }
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p), a = atan(p.y, p.x);
    float spike = pow(abs(cos(a * 3.0 + 0.4)), 90.0) * exp(-r * 4.2) + 0.5 * pow(abs(cos(a * 4.0 + 1.3)), 60.0) * exp(-r * 7.0);
    float light = smoothstep(0.052, 0.04, r) * 3.0 + 0.055 / (r + 0.03) * exp(-r * 3.2) + spike * 0.8;
    gl_FragColor = vec4(mix(vec3(1.0, 0.72, 0.42), vec3(1.0, 0.97, 0.9), smoothstep(0.4, 1.4, light)) * light * smoothstep(1.0, 0.6, r) * uShow, 1.0);
    #include <colorspace_fragment>
  }`, { ...GLOWING, vertexShader: /* glsl */`
  varying vec2 vUv; varying vec3 vP;
  ${STREAK}
  void main() {
    vUv = uv; vP = position;
    vec4 p = modelMatrix * vec4(position, 1.0);
    if (position.y == ${STRIP.toFixed(1)} && position.z != 0.0) { // stripa. Resten er flatt
      vec3 at = modelMatrix[3].xyz;
      vUv = position.xz; vP = vec3(streakSeen(at), 1e6, 0.0);
      p.xyz = streak(at, position.xz, vec2(0.75, 0.02));
    }
    gl_Position = projectionMatrix * viewMatrix * p;
  }` }));

// Stjernene er korte streker rundt deg. I hyperfart blir de lange.
export function starfield() {
  const at = [];
  const end = [];
  const tint = [];
  for (let i = 0; i < 1500; i++) {
    const angle = roll(i) * Math.PI * 2;
    const r = 9 + 95 * Math.sqrt(roll(i + 0.4));
    const bright = 0.3 + 1.1 * roll(i + 0.8) ** 4;
    const warm = roll(i + 0.6);
    for (const e of [0, 1]) {
      at.push(Math.cos(angle) * r, Math.sin(angle) * r, roll(i + 0.2) * 300);
      end.push(e);
      tint.push(bright * (0.72 + 0.4 * warm), bright * 0.9, bright * (1.2 - 0.5 * warm));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('end', new THREE.Float32BufferAttribute(end, 1));
  g.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 3));
  const m = new THREE.LineSegments(g, new THREE.ShaderMaterial({
    uniforms: { uAlong: { value: 0 }, uWarp: { value: 0 }, uShow: { value: 0 } }, ...GLOWING,
    vertexShader: `attribute float end; attribute vec3 tint; uniform float uAlong, uWarp; varying vec3 vC;
      void main() {
        vec3 p = position;
        p.z = mod(p.z + uAlong, 300.0) - 250.0 - end * (0.3 + 110.0 * uWarp * uWarp);
        vec3 far = mix(tint, vec3(0.6, 0.8, 1.25) * (0.4 + tint.g), uWarp);
        vC = far * smoothstep(-250.0, -190.0, p.z) * (1.0 - 0.7 * end * uWarp);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: 'uniform float uShow; varying vec3 vC; void main() { gl_FragColor = vec4(vC * uShow, 1.0);\n#include <colorspace_fragment>\n}',
  }));
  m.frustumCulled = false;
  return m;
}

// Tunnelen i hyperfart: skyer av lys som vrir seg innover, med tynne striper utenpå. Lyset er jevnt, så ingenting blinker.
export const warpTunnel = () => {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(26, 26, 520, 56, 12, true).rotateX(Math.PI / 2).translate(0, 0, -200), shader({ uWarp: { value: 0 }, uAlong: { value: 0 } }, `uniform float uWarp, uAlong;
  void main() {
    float deep = max(-vP.z, 0.0);
    float z = (vP.z - uAlong) * 0.0052;
    float turn = vUv.x + deep * 0.0011 + uTime * 0.012;
    float bend = texture2D(uNoise, vec2(turn * 2.0, z * 0.5)).a - 0.5;
    float cloud = texture2D(uNoise, vec2(turn * 2.0 + 0.12 * bend, z * 0.8)).r * 0.6 + texture2D(uNoise, vec2(turn * 5.0 - 0.2 * bend, z * 1.9)).g * 0.4;
    float vein = 1.0 - abs(texture2D(uNoise, vec2(turn * 4.0 + 0.3 * bend, z * 1.1 + 0.4)).b - 0.5) * 7.0;
    float line = texture2D(uNoise, vec2(turn * 31.0, z * 0.3)).b * 0.6 + texture2D(uNoise, vec2(turn * 61.0, z * 0.5)).r * 0.45;
    vec3 c = mix(vec3(0.008, 0.02, 0.11), vec3(0.05, 0.26, 0.85), smoothstep(0.36, 0.68, cloud));
    c = mix(c, vec3(0.35, 0.16, 0.95), 0.5 * smoothstep(0.5, 0.8, texture2D(uNoise, vec2(turn, z * 0.4 + 0.7)).g));
    c += vec3(0.3, 0.68, 1.0) * pow(clamp(vein, 0.0, 1.0), 3.0) * 0.75 * smoothstep(0.3, 0.7, cloud);
    c += vec3(0.75, 0.9, 1.0) * pow(smoothstep(0.52, 0.76, line), 2.0) * 1.1;
    c *= 0.65 + 0.9 * smoothstep(0.0, 220.0, deep);
    c += vec3(0.62, 0.82, 1.0) * (pow(smoothstep(110.0, 450.0, deep), 2.0) * 1.6);
    gl_FragColor = vec4(c * uWarp, 1.0);
    #include <colorspace_fragment>
  }`, { ...GLOWING, side: THREE.BackSide }));
  m.frustumCulled = false;
  return m;
};

// Lyset i enden av tunnelen.
export const warpGlare = () => new THREE.Mesh(new THREE.CircleGeometry(70, 40), shader({ uWarp: { value: 0 } }, `uniform float uWarp;
  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    float ray = 0.6 + 0.8 * texture2D(uNoise, vec2(atan(p.y, p.x) * 0.95, uTime * 0.05)).r;
    float light = 1.6 * exp(-r * r * 26.0) + 5.0 * exp(-r * r * 90.0) + 0.8 * exp(-r * 5.0) * ray
      + 1.5 * smoothstep(0.42, 0.3, r) * smoothstep(0.5, 1.0, uWarp); // fyller åpningen i enden av tunnelen
    gl_FragColor = vec4(vec3(0.6, 0.82, 1.0) * light * smoothstep(1.0, 0.5, r) * uWarp, 1.0);
    #include <colorspace_fragment>
  }`, GLOWING));

// Hele rommet samlet, til begge filmene. Alt følger gruppen group, og pluss z er bak deg.
export class Space {
  constructor(group) {
    const far = (m, order) => { m.traverse((o) => { o.frustumCulled = false; o.renderOrder = order; }); group.add(m); return m; };
    this.sky = far(milkyWay(), -20);
    this.galaxy = far(galaxy(360), -19);
    this.stars = far(starfield(), -18);
    this.sun = far(sunStar(170), -17);
    this.tunnel = far(warpTunnel(), -5);
    this.glare = far(warpGlare(), -4);
    this.glare.position.z = -430;
    this.along = 0;
  }

  // show er hvor mye av rommet som synes, warp er hyperfarten, og speed er meter i sekundet.
  update(delta, { show = 1, warp = 0, speed = 0, galaxy: disk = 1, sun = 1 }) {
    this.along += speed * delta;
    const set = (m, name, value) => { m.material.uniforms[name].value = value; };
    set(this.stars, 'uAlong', this.along);
    set(this.stars, 'uWarp', warp);
    set(this.stars, 'uShow', show);
    const tunnel = THREE.MathUtils.smoothstep(warp, 0.45, 1);
    set(this.tunnel, 'uWarp', tunnel);
    set(this.tunnel, 'uAlong', this.along * 1.6);
    set(this.glare, 'uWarp', Math.max(tunnel, 0.7 * warp));
    this.tunnel.visible = tunnel > 0;
    this.glare.visible = warp > 0;
    set(this.sky, 'uShow', show * (1 - 0.97 * THREE.MathUtils.smoothstep(warp, 0.1, 0.8)));
    this.galaxy.userData.show.value = show * disk * (1 - warp);
    this.galaxy.visible = disk > 0 && warp < 1;
    set(this.sun, 'uShow', show * sun * (1 - warp));
    this.sun.visible = sun > 0 && warp < 1;
  }
}
