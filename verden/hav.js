// De druknede hallene: alt som bare finnes på undervannsbanen. Tang, maneter, lysstråler fra hullene i taket,
// bobler du kan puste i, og lufta du har igjen.
import * as THREE from 'three';
import { CELL, SEA, SIZE } from './bane.js';
import { AIR, SHORT } from './lett.js';
import { rules } from './nivaa.js';
import { BAD, DIM, cells, write } from './teknikk.js';
import * as look from './flater.js';
import { beacon, glowOf, hush } from './dypet.js';
import { tell } from './fortell.js';
import { FarSong } from './havfjernt.js';
import { beams as moonbeams } from './havformer.js';
import { showAngry, showGate } from './sjoport.js';
import { rollC as roll } from './smaatt.js';
import { RICH } from './svake.js';

export const PEARLS = 5;
const LAST = PEARLS - 1; // den siste perlen henger på stilken foran munnen på ålen
const LOOKS = 5;          // sekunder du får svømme rundt før Mango sier hvorfor du trenger perlene
const PLUCK = { rest: 2.2, body: 1.1, hand: 0.8, click: 3.2 }; // så nær må du eller hånden din være for å ta den, i meter. rest er når ålen hviler, og click er når du trykker på skjermen

const SPARED = 12;       // så mye luft lar ålen deg alltid beholde, i sekunder
const REACH = { body: 2, tall: 2.4, click: 4.2 }; // det samme for perlene på bunnen, på skjerm
const SHY = [9, 17];    // en perle på bunnen lyser først når du er så nær, i meter
const HELP = [110, 150], SOON = [18, 32]; // SOON er på skjerm, der du ikke hører hvor perlen synger. Har du lett så lenge uten å finne noen, begynner den nærmeste å lyse likevel
const BREATH = 2;      // så nær en boblestrøm må munnen være
const GREEN = [0.2, 1, 0.45]; // lyset i porten
const WELL = [0.045, 0.085, 0.095]; // skjæret i boblestrømmene

const lift = /* glsl */`
  uniform float uTime;
  attribute vec4 place; attribute vec3 tint;`;

function instanced(geometry, items, material) {
  const g = new THREE.InstancedBufferGeometry();
  g.index = geometry.index;
  for (const name of ['position', 'normal', 'uv']) g.setAttribute(name, geometry.attributes[name]);
  g.setAttribute('place', new THREE.InstancedBufferAttribute(new Float32Array(items.flatMap((i) => i.place)), 4));
  g.setAttribute('tint', new THREE.InstancedBufferAttribute(new Float32Array(items.flatMap((i) => i.tint)), 3));
  g.instanceCount = items.length;
  const mesh = new THREE.Mesh(g, material);
  mesh.frustumCulled = false;
  return mesh;
}

// Lange blader som står på bunnen og svaier. uv.x sier hvor langt opp på bladet vi er.
export function kelp() {
  return new THREE.ShaderMaterial({
    uniforms: look.shared, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      ${lift}
      varying vec3 vTint, vWorld; varying vec2 vUv; varying float vSeed;
      void main() {
        float s = fract(place.w), tall = 1.6 + 6.5 * fract(place.w * 7.31), up = uv.x;
        float turn = s * 6.283;
        float wide = (0.05 + 0.07 * fract(place.w * 3.7)) * (1.35 - 1.1 * up * up) * smoothstep(0.3, 1.7, distance(place.xz, cameraPosition.xz)); // smalner inn når du svømmer gjennom, så den ikke dekker synet
        vec2 sway = vec2(sin(uTime * 0.7 + up * 2.6 + place.x), cos(uTime * 0.55 + up * 2.1 + place.z)) * 0.45 * up * up * (0.4 + tall * 0.25);
        vec3 at = place.xyz + vec3(cos(turn), 0.0, sin(turn)) * position.x * wide * 2.0 + vec3(0.0, up * tall, 0.0) + vec3(sway.x, 0.0, sway.y);
        vTint = tint; vUv = uv; vWorld = at; vSeed = s;
        gl_Position = distance(at, cameraPosition) < 22.0 ? projectionMatrix * viewMatrix * vec4(at, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise;
      varying vec3 vTint, vWorld; varying vec2 vUv; varying float vSeed;
      ${look.FINISH}
      void main() {
        vec3 view = vWorld - cameraPosition; float d = length(view), off = abs(vUv.y - 0.5) * 2.0;
        vec4 n = texture2D(uNoise, vec2(vUv.y * 0.35, vUv.x * 2.6) + vSeed * 7.0);
        // Kanten er frynsete, og noen biter er spist av.
        if (off > 0.82 + 0.35 * (n.g - 0.5) + 0.1 * sin(vUv.x * 90.0 + vSeed * 30.0) || n.r > 0.8 - 0.1 * off) discard;
        float vein = abs(fract(vUv.x * 26.0 - off * 1.3) - 0.5), mid = smoothstep(0.16, 0.05, off);
        float thick = 0.62 + 0.5 * n.g + 0.55 * mid - 0.22 * smoothstep(0.12, 0.0, vein);
        vec3 c = mix(vec3(0.045, 0.075, 0.03), vec3(0.24, 0.27, 0.075), vUv.x * (0.7 + 0.6 * n.b)) * mix(vec3(1.0), vec3(1.45, 0.62, 0.42), step(0.72, vSeed));
        // Lyset kommer gjennom bladet når det står mellom deg og lyset, mest der det er tynt.
        vec3 face = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
        float through = pow(1.0 - abs(dot(face, view / d)), 1.5) * (1.3 - 0.7 * thick);
        c = c * thick * (0.55 + 0.45 * abs(face.y + 0.4)) * (vTint * 1.7 + 0.012 + vec3(0.2, 0.34, 0.36) / (1.0 + 0.04 * d * d)) + c * c * 5.0 * through * vTint;
        c *= mix(0.45, 1.0, smoothstep(0.0, 0.25, vUv.x)) * mix(0.6, 1.0, smoothstep(0.4, 2.2, d));
        c = inSea(mix(c, uFogColour * (0.02 + vTint), fogAmount(d)), vWorld);
        gl_FragColor = vec4(finish(c, vWorld, vTint), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

// En manet: skjermen trekker seg sammen og slipper opp, og trådene henger etter.
function jellyShape() {
  const bell = new THREE.SphereGeometry(1, 16, 7, 0, Math.PI * 2, 0, Math.PI * 0.56);
  const threads = Array.from({ length: 9 }, (_, i) => {
    const g = new THREE.PlaneGeometry(0.05, 3.4, 1, 9).translate(0, -1.7, 0);
    const turn = (i / 9) * Math.PI * 2;
    return g.rotateY(turn).translate(Math.cos(turn) * 0.55, 0.1, Math.sin(turn) * 0.55);
  });
  return look.join([bell, ...threads]);
}

export function jelly() {
  return new THREE.ShaderMaterial({
    uniforms: look.shared, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      ${lift}
      varying vec3 vTint, vWorld, vNormal2, vLocal;
      void main() {
        float s = place.w, t = uTime * (0.75 + 0.3 * fract(s * 3.0)) + s * 40.0;
        vec3 p = position;
        float squeeze = sin(t * 1.7 - max(0.0, -p.y) * 0.5);
        p.xz *= 1.0 + 0.16 * squeeze * smoothstep(0.9, 0.0, p.y);
        p.xz += max(0.0, -p.y) * 0.2 * vec2(sin(t * 0.9 + p.y * 1.4), cos(t * 0.7 + p.y * 1.2));
        vec3 at = place.xyz + vec3(sin(t * 0.13) * 1.2, sin(t * 0.21) * 0.7 + 0.08 * squeeze, cos(t * 0.11) * 1.2);
        vec3 shy = at - cameraPosition; float gap = length(shy); // de glir unna når du kommer nær
        at += shy / max(gap, 0.01) * 1.3 * smoothstep(3.0, 0.4, gap) + p * (0.18 + 1.5 * pow(fract(s * 11.0), 3.0));
        vTint = tint; vWorld = at; vNormal2 = normal; vLocal = position;
        gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vTint, vWorld, vNormal2, vLocal;
      ${look.FINISH}
      void main() {
        float d = distance(vWorld, cameraPosition);
        float rim = 1.0 - abs(dot(normalize(vNormal2), (vWorld - cameraPosition) / d));
        float bell = step(-0.2, vLocal.y) * step(0.0, 1.05 - length(vLocal));
        float lines = 0.6 + 0.4 * cos(atan(vLocal.z, vLocal.x) * 8.0);
        float light = bell * (0.045 + 0.8 * rim * rim + 0.22 * lines * smoothstep(0.9, 0.2, vLocal.y)) + (1.0 - bell) * 0.35 * smoothstep(-3.4, 0.0, vLocal.y);
        gl_FragColor = vec4(vTint * light * 0.55 * (1.0 - 0.85 * fogAmount(d)) * smoothstep(0.3, 1.0, d), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

// Små sølvfisker som svømmer i ring i flokk. Kommer du nær, åpner flokken seg rundt deg og lukker seg igjen bak deg.
const [SHOALS, SHOAL] = [8, 26]; // hvor mange flokker, og hvor mange i hver
function fishShape() {
  // Kroppen er en flat dråpe med nesa mot +z, og halen er en trekant bak.
  const body = new THREE.SphereGeometry(1, 6, 7).rotateX(Math.PI / 2).scale(0.24, 0.42, 1);
  const tail = new THREE.PlaneGeometry(0.75, 0.9, 1, 1).rotateY(Math.PI / 2).translate(0, 0, -1.25);
  const { position } = tail.attributes;
  for (let i = 0; i < position.count; i++) if (position.getZ(i) > -1.2) position.setY(i, position.getY(i) * 0.15);
  return look.join([body, tail]);
}

const fish = () => new THREE.ShaderMaterial({
  uniforms: look.shared, side: THREE.DoubleSide,
  vertexShader: /* glsl */`
    ${lift}
    varying vec3 vTint, vWorld, vN, vAt;
    void main() {
      float s = place.w, wide = 1.4 + 1.6 * fract(s * 7.13), pace = 0.42 + 0.06 * fract(s * 3.7);
      float turn = uTime * pace + 1.9 * fract(s * 1.77) + 0.35 * sin(uTime * 0.31 + s);
      vec3 at = place.xyz + vec3(cos(turn) * wide, 0.9 * (fract(s * 5.3) - 0.5) + 0.25 * sin(uTime * 0.5 + s * 2.0), sin(turn) * wide);
      vec3 ahead = normalize(vec3(-sin(turn), 0.12 * cos(uTime * 0.5 + s * 2.0), cos(turn)));
      vec3 shy = at - cameraPosition; float gap = length(shy), fear = smoothstep(2.6, 0.5, gap);
      shy /= max(gap, 0.01);
      at += shy * 1.7 * fear;
      ahead = normalize(mix(ahead, shy, 0.75 * fear));
      vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), ahead)), up = cross(ahead, side);
      vec3 p = position; // halen slår, mest bakerst
      p.x += 0.22 * sin(uTime * 9.0 + s * 40.0 + p.z * 1.6) * smoothstep(0.7, -1.5, p.z);
      vAt = position; vTint = tint; vN = side * normal.x + up * normal.y + ahead * normal.z;
      vWorld = at + (side * p.x + up * p.y + ahead * p.z) * (0.07 + 0.05 * fract(s * 11.0));
      gl_Position = gap < 24.0 ? projectionMatrix * viewMatrix * vec4(vWorld, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
    }`,
  fragmentShader: /* glsl */`
    varying vec3 vTint, vWorld, vN, vAt;
    ${look.FINISH}
    void main() {
      vec3 view = cameraPosition - vWorld; float d = length(view); view /= d;
      vec3 n = normalize(vN); if (dot(n, view) < 0.0) n = -n;
      float glint = pow(max(dot(n, normalize(view + vec3(0.3, 0.8, 0.1))), 0.0), 9.0);
      vec3 skin = mix(vec3(0.42, 0.46, 0.44), vec3(0.05, 0.1, 0.11), smoothstep(-0.05, 0.28, vAt.y)); // blek buk og mørk rygg
      vec3 light = vTint + vec3(0.05, 0.075, 0.08);
      vec3 c = skin * light * (0.6 + 0.4 * n.y) + light * glint * 1.3;
      c *= 1.0 - 0.9 * smoothstep(0.1, 0.06, length(vec2(vAt.y - 0.08, vAt.z - 0.66))); // øyet
      gl_FragColor = vec4(finish(inSea(c * (1.0 - fogAmount(d)), vWorld)), 1.0);
      #include <colorspace_fragment>
    }`,
});

function shoals(bane, light) {
  const out = [];
  const spots = bane.things.filter((t) => t.type === 'bobler').slice(0, SHOALS); // der er det åpent vann, og de viser deg hvor lufta er
  spots.forEach((t, k) => {
    const [x, z] = [(t.x + 0.5) * CELL + 2.6 * Math.cos(k * 2.4), (t.y + 0.5) * CELL + 2.6 * Math.sin(k * 2.4)];
    const y = 3 + 2.4 * roll(k + 60.5) - bane.deepAt(x, z);
    const l = light.at(x, y, z, 0, 0, 0);
    const tint = [0, 1, 2].map((c) => Math.min(1.1, 0.12 + 2.4 * (l[c] + l[3 + c] + l[6 + c])));
    for (let i = 0; i < SHOAL; i++) out.push({ place: [x, y, z, 10 * roll(k * 50 + i + 0.37)], tint });
  });
  return out;
}

// Lyset som faller ned gjennom et hull i taket.
export function shaft() {
  return new THREE.ShaderMaterial({
    uniforms: look.shared, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      ${lift}
      varying vec3 vTint, vWorld, vOut; varying vec2 vUv;
      void main() {
        vec3 p = vec3(position.x * place.w, position.y, position.z * place.w);
        vWorld = place.xyz + p; vOut = normal; vTint = tint; vUv = uv;
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise;
      varying vec3 vTint, vWorld, vOut; varying vec2 vUv;
      ${look.FINISH}
      void main() {
        vec3 to = vWorld - cameraPosition;
        float d = length(to);
        float thin = pow(abs(dot(normalize(vOut), to / d)), 3.2);
        float ray = texture2D(uNoise, vec2(vUv.x * 3.0 + uTime * 0.02, uTime * 0.03)).r * texture2D(uNoise, vec2(vUv.x * 7.0 - uTime * 0.03, 0.4)).g;
        float light = thin * smoothstep(0.1, 0.45, ray) * pow(vUv.y, 1.3) * smoothstep(1.0, 0.8, vUv.y) * (1.0 - fogAmount(d)) * smoothstep(0.4, 2.5, d);
        gl_FragColor = vec4(vTint * light * 0.32, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

// Bobler som stiger. place.w er et tilfeldig tall, og tint er hvor vidt de sprer seg, farten og høyden de stiger.
export function bubbles() {
  return new THREE.ShaderMaterial({
    uniforms: look.shared, transparent: true, depthWrite: false,
    vertexShader: /* glsl */`
      uniform float uTime;
      ${look.BILLBOARD}
      void main() {
        vUv = uv;
        float s = place.w, life = fract(uTime * tint.y * (0.8 + 0.4 * fract(s * 7.0)) + s * 13.0);
        float turn = s * 50.0 + life * 7.0, wide = tint.x * (0.25 + life) * fract(s * 31.0);
        vec3 centre = place.xyz + vec3(cos(turn) * wide, life * tint.z, sin(turn) * wide);
        float grow = (0.4 + 0.8 * life) * (1.0 + 0.12 * sin(uTime * 9.0 + s * 40.0));
        vec3 at = facing(centre, position.xy * size * grow, false);
        vSeed = smoothstep(0.0, 0.05, life) * smoothstep(1.0, 0.97, life);
        gl_Position = vDist < 34.0 ? projectionMatrix * viewMatrix * vec4(at, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vUv; varying float vSeed, vDist;
      ${look.FINISH}
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;
        float edge = pow(r, 4.0);
        float spark = smoothstep(0.28, 0.0, distance(p, vec2(-0.38, 0.42)));
        vec3 c = vec3(0.35, 0.75, 0.8) * edge + vec3(1.0) * spark;
        gl_FragColor = vec4(finish(c), (0.16 + 0.95 * edge + 1.2 * spark) * vSeed * (1.0 - 0.6 * fogAmount(vDist)));
        #include <colorspace_fragment>
      }`,
  });
}

// Det som er bak alt annet: vannet når du er under, og nattehimmelen når du er oppe. Det tegnes først.
// Himmelen er lysest nederst, så du ser hvor havet slutter. Rett under den er vannet svart.
function depths() {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), new THREE.ShaderMaterial({
    uniforms: look.shared, side: THREE.BackSide, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); }',
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; varying vec3 vWay;
      ${look.FINISH}
      ${look.OCEAN}
      vec3 night(vec3 way) {
        float moon = max(dot(way, normalize(vec3(${look.MOON.join(', ')}))), 0.0), up = max(way.y, 0.0);
        vec3 c = mix(vec3(0.014, 0.024, 0.035), vec3(0.002, 0.005, 0.011), smoothstep(0.0, 0.55, up)) + vec3(0.022, 0.034, 0.042) * pow(moon, 5.0);
        // Skyene ligger flatt over deg, så de blir tettere og lavere mot horisonten. De nær månen har lys kant.
        vec2 at = way.xz / (up + 0.16);
        float puff = texture2D(uNoise, at * 0.05 + vec2(uTime * 0.0011, 0.0)).r * 0.6 + texture2D(uNoise, at * 0.14 - vec2(uTime * 0.0016, 0.3)).g * 0.4;
        float cloud = smoothstep(0.46, 0.68, puff);
        vec2 cell = floor(at * 26.0), in_ = fract(at * 26.0) - 0.5;
        vec3 h = fract(sin(vec3(dot(cell, vec2(127.1, 311.7)), dot(cell, vec2(269.5, 183.3)), dot(cell, vec2(419.2, 371.9)))) * 43758.5453);
        c += vec3(0.20, 0.25, 0.30) * step(0.86, h.z) * smoothstep(0.085, 0.02, length(in_ - (h.xy - 0.5) * 0.7)) * (0.3 + h.x) * (1.0 - cloud) * smoothstep(0.08, 0.35, up);
        vec3 lit = vec3(0.010, 0.017, 0.024) + vec3(0.075, 0.105, 0.125) * pow(moon, 7.0) * smoothstep(0.78, 0.5, puff) + vec3(0.010, 0.015, 0.018) * smoothstep(0.5, 0.8, puff);
        c = mix(c, lit, cloud * 0.85 * smoothstep(0.0, 0.12, up));
        if (way.y > 0.006) return c;
        // Havet utenfor kartet.
        float far = min(max(cameraPosition.y + 0.07, 0.1) / max(-way.y, 0.0005), 2000.0);
        vec2 hit = cameraPosition.xz + way.xz * far, off = abs(hit - 32.0);
        // Der flaten ligger over, ser du dette gjennom vannet. Da er det mørkt som bunnen langt ute, ellers synes det hvor bunnen slutter.
        vec3 sea = mix(ocean(hit, way, far), vec3(0.0004, 0.0018, 0.0033), smoothstep(62.0, 40.0, max(off.x, off.y)));
        return mix(sea, c, smoothstep(-0.004, 0.006, way.y));
      }
      void main() {
        vec3 way = normalize(vWay);
        vec3 c = uDeep > 0.0 ? waterAt(way) : night(way);
        if (uDeep > 0.0) { // månelyset faller i brede stråler gjennom vannet
          vec3 moon = normalize(vec3(${look.MOON.join(', ')})), side = normalize(cross(moon, vec3(0.0, 1.0, 0.0))), over = cross(side, moon);
          float turn = atan(dot(way, side), dot(way, over)), near = dot(way, moon) * 0.5 + 0.5;
          float ray = texture2D(uNoise, vec2(turn * 0.32, uTime * 0.006)).r * 0.6 + texture2D(uNoise, vec2(turn * 0.95 + 0.3, 0.4 - uTime * 0.01)).g * 0.4;
          c += uDeep * vec3(0.05, 0.21, 0.22) * smoothstep(0.46, 0.7, ray) * near * near * near * smoothstep(-0.12, 0.5, way.y) * smoothstep(0.06, 0.3, length(vec2(dot(way, side), dot(way, over)))) * exp(cameraPosition.y * 0.04);
        }
        gl_FragColor = vec4(finish(c), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.renderOrder = -100;
  mesh.frustumCulled = false;
  return mesh;
}

// Det som svever i vannet. Kornene følger med dit du er, så det alltid er noen rundt deg.
function dust() {
  const count = 340;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: count * 3 }, (_, i) => roll(i + 0.3) * 12), 3));
  const points = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms: look.shared, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      uniform float uTime; varying float vLight;
      void main() {
        vec3 p = position + vec3(sin(uTime * 0.1 + position.y), -uTime * 0.05, cos(uTime * 0.08 + position.x)) ;
        vec3 at = cameraPosition + mod(p - cameraPosition, 12.0) - 6.0;
        float d = distance(at, cameraPosition);
        vLight = smoothstep(6.0, 3.0, d) * smoothstep(0.3, 0.9, d) * step(at.y, -0.1);
        gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
        gl_PointSize = min(9.0, (9.0 + 9.0 * fract(position.x * 7.0)) / d);
      }`,
    fragmentShader: /* glsl */`
      varying float vLight;
      void main() {
        gl_FragColor = vec4(vec3(0.2, 0.34, 0.32) * vLight * smoothstep(0.5, 0.1, distance(gl_PointCoord, vec2(0.5))), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  points.frustumCulled = false;
  return points;
}

// Perlemor. På perlen glir fargene etter hvor du ser den fra. shell er skallet: grovt med ringer utenpå og blankt inni.
export function nacre(shell = false) {
  return new THREE.ShaderMaterial({
    uniforms: look.shared, defines: shell ? { SHELL: '' } : {}, side: shell ? THREE.DoubleSide : THREE.FrontSide,
    vertexShader: /* glsl */`
      varying vec3 vN, vWorld, vAt;
      void main() { vAt = position; vN = mat3(modelMatrix) * normal; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; varying vec3 vN, vWorld, vAt;
      ${look.FINISH}
      void main() {
        vec3 view = cameraPosition - vWorld; float d = length(view); view /= d;
        vec3 n = normalize(vN); if (dot(n, view) < 0.0) n = -n;
        vec4 cloud = texture2D(uNoise, vAt.xz * 1.7 + vAt.y * 0.9);
        float facing = max(dot(n, view), 0.0), rim = pow(1.0 - facing, 2.5);
        // Tynne lag: rosa, gult og grønt etter hverandre mot kanten.
        vec3 film_ = 0.5 + 0.5 * cos(6.283 * (facing * 1.3 + 0.55 * cloud.r + vec3(0.0, 0.33, 0.62)));
        vec3 skin = mix(vec3(0.86, 0.84, 0.8), film_, 0.3 + 0.35 * rim);
        float up = 0.5 + 0.5 * n.y, spark = pow(max(dot(n, normalize(view + vec3(0.25, 1.4, 0.2))), 0.0), 60.0);
        #ifdef SHELL
          float far = length(vAt.xz), rings = 0.86 + 0.14 * sin(far * 70.0 + 9.0 * cloud.g);
          float ribs = 0.8 + 0.2 * cos(atan(vAt.z, vAt.x) * 11.0);
          vec3 c = gl_FrontFacing ? mix(vec3(0.05, 0.025, 0.05), vec3(0.13, 0.085, 0.1), smoothstep(0.3, 0.7, cloud.b)) * rings * ribs * (0.3 + 0.8 * up) + vec3(0.03, 0.045, 0.055) * rim
            : skin * vec3(0.26, 0.19, 0.29) * ribs * (0.3 + 0.7 * smoothstep(0.26, 0.02, far)) + 0.12 * spark;
        #else // perlen lyser svakt innenfra, mest midt på
          vec3 c = skin * (0.16 + 0.3 * up) + vec3(0.12, 0.15, 0.17) * facing * facing * (0.85 + 0.15 * sin(uTime * 1.3)) + 0.9 * spark;
        #endif
        gl_FragColor = vec4(finish(mix(c, uFogColour * 0.3, 0.6 * fogAmount(d))), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

// Hvor kartet slutter i havet: vest, øst, nord og sør, i meter.
export function shores(bane) {
  let [west, east, north, south] = [SIZE, 0, SIZE, 0];
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (bane.depthAt(x, y) === SEA) [west, east, north, south] = [Math.min(west, x), Math.max(east, x + 1), Math.min(north, y), Math.max(south, y + 1)];
  return [west, east, north, south].map((c) => c * CELL);
}

// Alt som bor i vannet. Kalles mens kartet bygges.
export function buildSea(bane, light) {
  const out = [];
  const bed = (x, z) => SEA + (bane.abyss?.extra(x, z) ?? 0); // også utenfor kartet
  const weed = [];
  const jellies = [];
  const shafts = [];
  const air = [];
  let n = 1;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      if (bane.depthAt(x, y) !== SEA) continue;
      const [x0, z0] = [x * CELL, y * CELL];
      const walls = [bane.edge(true, x, y), bane.edge(true, x + 1, y), bane.edge(false, x, y), bane.edge(false, x, y + 1)].filter(Boolean).length;
      const many = roll(n++) < (walls ? 0.22 : 0.14) && !bane.things.some((t) => ['portal', 'perle'].includes(t.type) && Math.hypot(t.x - x, t.y - y) < 2.6) ? 3 + Math.floor(roll(n++) * 5) : 0;
      const middle = [0.4 + 1.2 * roll(n++), 0.4 + 1.2 * roll(n++)];
      for (let i = 0; i < many; i++) {
        const at = [x0 + middle[0] + (roll(n++) - 0.5) * 0.7, z0 + middle[1] + (roll(n++) - 0.5) * 0.7];
        const l = light.at(at[0], 1.5 - bed(...at), at[1], 0, 0, 0);
        weed.push({ place: [at[0], -bed(...at), at[1], roll(n++) * 9], tint: [0, 1, 2].map((c) => l[c] + l[3 + c] + l[6 + c]) });
      }
      if (roll(n++) < 0.045 && !walls) jellies.push({ place: [x0 + 1, -2.5 - (bed(x0 + 1, z0 + 1) - 6) * roll(n++), z0 + 1, roll(n++)], tint: [[0.25, 0.75, 1], [0.95, 0.35, 0.8], [0.4, 1, 0.75]][Math.floor(roll(n++) * 3)] });
    }
  }
  // Tangen fortsetter utenfor kartet, så havet ikke ser ut til å ta slutt.
  const [west, east, north, south] = shores(bane);
  for (let i = 0; i < 70; i++) {
    const [x, z] = [west - 18 + (east - west + 36) * roll(n++), north - 18 + (south - north + 36) * roll(n++)];
    if (x > west && x < east && z > north && z < south) continue;
    const l = light.at(THREE.MathUtils.clamp(x, west + 0.1, east - 0.1), 1.5 - bed(x, z), THREE.MathUtils.clamp(z, north + 0.1, south - 0.1), 0, 0, 0);
    for (let k = 0; k < 3 + 4 * roll(n++); k++) weed.push({ place: [x + (roll(n++) - 0.5) * 0.9, -bed(x, z), z + (roll(n++) - 0.5) * 0.9, roll(n++) * 9], tint: [0, 1, 2].map((c) => l[c] + l[3 + c] + l[6 + c]) });
  }
  for (const t of bane.things) {
    const [x, z] = [(t.x + 0.5) * CELL, (t.y + 0.5) * CELL];
    if (t.type === 'lampe' && bane.waterAt(t.x, t.y) === 4 && bane.airAt(t.x, t.y)) shafts.push({ place: [x, 0, z, 1], tint: [0.5, 0.95, 0.9] });
    if (t.type === 'bobler') {
      const deep = bed(x, z);
      for (let i = 0; i < 90 * (deep / SEA) ** 0.6; i++) air.push({ place: [x, -deep, z, roll(n++)], size: Array(2).fill(0.05 + 0.2 * roll(n++) ** 2), tint: [0.55, 0.17 * SEA / deep, deep - 0.1, 0] });
    }
  }
  const blade = new THREE.PlaneGeometry(1, 1, 1, RICH ? 8 : 14);
  // Bladet er flatt i x, og uv.x er veien oppover.
  for (let i = 0; i < blade.attributes.uv.count; i++) blade.attributes.uv.setXY(i, blade.attributes.uv.getY(i), blade.attributes.uv.getX(i));
  if (RICH) weed.splice(0, weed.length, ...weed.filter((_, i) => i % 5 < 3)); // kjempetangen i havformer.js tar over
  if (weed.length) out.push(Object.assign(instanced(blade, weed, kelp()), { name: 'tang' }));
  if (jellies.length) out.push(Object.assign(instanced(jellyShape(), jellies, jelly()), { name: 'maneter' }));
  out.push(instanced(fishShape(), shoals(bane, light), fish()));
  if (shafts.length) for (const wide of [0.75, 1.15]) out.push(instanced(new THREE.CylinderGeometry(wide, wide * 1.9, SEA, 24, 1, true).translate(0, -SEA / 2, 0), shafts, shaft()));
  // Måneskinnet kommer på skrå ned gjennom flaten, i brede striper mellom de andre lysene.
  const [slope, beams] = [new THREE.Matrix4().makeShear(0, 0, look.MOON[0] / 0.9, look.MOON[2] / 0.9, 0, 0), []];
  for (let i = 0; i < 40 && beams.length < 11; i++) {
    const [x, y] = [6 + (SIZE - 12) * roll(i * 3.1 + 0.2), 6 + (SIZE - 10) * roll(i * 5.7 + 0.6)];
    if (bane.depthAt(Math.floor(x), Math.floor(y)) === SEA && !beams.some((b) => Math.hypot(b.place[0] - x * CELL, b.place[2] - y * CELL) < 9)) beams.push({ place: [x * CELL, 0, y * CELL, 0.7 + 0.9 * roll(i + 0.4)], tint: [0.075, 0.2, 0.235] });
  }
  if (RICH) out.push(moonbeams(Array.from({ length: 12 }, (_, i) => [4 + 56 * roll(i * 3.1 + 0.2), 2 + 100 * ((i + roll(i + 0.6)) / 12) - 30, 3.5 + 5 * roll(i + 0.4), roll(i + 0.8)]), [0.055, 0.19, 0.21]));
  else if (beams.length) out.push(instanced(new THREE.CylinderGeometry(1, 1.5, SEA, 20, 1, true).translate(0, -SEA / 2, 0).applyMatrix4(slope), beams, shaft()));
  if (air.length) out.push(look.billboards(air, bubbles()));
  out.push(dust(), depths());
  return out;
}

// Lufta, perlene og porten.
export class Dive {
  constructor(quest) {
    this.quest = quest;
    this.game = quest.game;
    this.springs = quest.bane.things.filter((t) => t.type === 'bobler').map((t) => [(t.x + 0.5) * CELL, (t.y + 0.5) * CELL]);
    // Kantene av synet blir mørke når lufta tar slutt.
    this.edge = new THREE.Mesh(new THREE.SphereGeometry(0.3, 20, 14), new THREE.ShaderMaterial({
      uniforms: { uShut: { value: 0 }, uSore: { value: 0 }, uAhead: { value: new THREE.Vector3(0, 0, -1) } },
      side: THREE.BackSide, transparent: true, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */`
        uniform float uShut, uSore; uniform vec3 uAhead; varying vec3 vWay;
        void main() {
          float off = acos(clamp(dot(normalize(vWay), uAhead), -1.0, 1.0));
          float shut = smoothstep(1.25 - 1.15 * uShut, 1.75 - 1.15 * uShut, off) * min(1.0, uShut * 3.0);
          float sore = uSore * smoothstep(0.25, 1.1, off) * 0.75;
          gl_FragColor = vec4(mix(vec3(0.012, 0.0, 0.004), vec3(0.42, 0.0, 0.02), sore), max(shut, sore));
        }`,
    }));
    this.edge.renderOrder = 910;
    this.edge.frustumCulled = false;
    quest.group.add(this.edge);
    const middle = (t) => [(t.x + 0.5) * CELL, (t.y + 0.5) * CELL];
    const deep = (x, z) => quest.bane.deepAt(x, z);
    this.beacons = quest.bane.things.filter((t) => t.type === 'perle').map((t, i) => beacon(...middle(t), glowOf(i), deep(...middle(t))));
    // Porten får sin egen søyle av lys når den er åpen.
    const gate = quest.bane.things.find((t) => t.type === 'portal');
    this.gate = gate && { at: middle(gate), portal: gate, light: beacon(...middle(gate), GREEN, deep(...middle(gate))) };
    if (this.gate) quest.group.add(this.gate.light);
    quest.group.add(...this.beacons);
    // Et blekt skjær i boblene. Det blir sterkere når du trenger luft, så du ser hvor du skal.
    this.wells = this.springs.map(([x, z]) => beacon(x, z, WELL, deep(x, z)));
    quest.group.add(...this.wells);
    this.reset();
  }

  reset() {
    // Perlene du har funnet, beholder du når banen begynner på nytt. Ellers får nesten ingen åpnet porten.
    this.found ??= new Set();
    this.since = 0;
    for (const item of this.quest.items) if (item.kind === 'perle' && this.found.has(item.id)) this.quest.hide(item);
    this.quest.bane.asleep?.reset();
    this.hang();
    this.openGate();
    this.breathe();
  }

  // Full av luft igjen.
  breathe() {
    this.air = AIR;
    this.wish = 0; // hvor gjerne du vil ha luft, fra 0 til 1
    this.beat = 0;
    this.puff = 3;
    this.told = false;
    this.edge.material.uniforms.uShut.value = this.edge.material.uniforms.uSore.value = 0;
  }

  // Den siste perlen er lyset på ålen. Den følger med dit ålen svømmer, og ligger aldri i et skjell på bunnen.
  // Ålen er farlig når den stuper, men etterpå hviler den litt, og da er det lett å ta perlen, se «hviler» i aal.js.
  hang() {
    const { eel } = this.game;
    const item = this.quest.items.find((i) => i.kind === 'perle' && i.id === LAST);
    if (!eel?.lure || !item) return;
    const mine = this.found.has(LAST);
    eel.bare = !mine && this.found.size === LAST;
    if (mine) { item.stowed = false; eel.dim(); return; }
    item.home.copy(eel.lure);
    for (const half of item.mesh.children.at(-1).children.slice(0, 2)) half.visible = false; // her er det ikke noe skjell
    item.mesh.position.copy(eel.lure);
    item.mesh.visible = item.halo.visible = this.beacons[LAST].visible = false; // du ser den på figuren til ålen
    // De to på bunnen kommer først. Når ålen sikter og stuper, må du ta perlen med hånden, for det holder ikke at den svømmer på deg.
    item.stowed = !eel.bare || eel.state === 'følger'; // så lenge den bare følger etter deg, går det ikke an å snike seg til den
    if (!eel.bare && !this.game.note.visible && !this.asked && eel.lure.distanceTo(this.game.head) < 2.6) { this.asked = true; this.game.say('First the pearls\ndown below!', 3.5); }
    const { game } = this;
    const pressed = !game.inVR && (game.mouseDown || game.bladeDown || game.keys.has('Enter') || game.keys.has('KeyE'));
    item.hand = PLUCK.hand;
    item.body = pressed ? PLUCK.click : eel.resting ? PLUCK.rest : ['sikter', 'stuper'].includes(eel.state) ? 0 : PLUCK.body;
    if (eel.resting && !this.resting && (this.told2 ??= 0) < 3) { this.told2++; this.game.say('It is tired!\nGrab the pearl!', 3); }
    this.resting = eel.resting;
  }

  get many() { return PEARLS; }

  // Perlen du skal til nå: den nærmeste på bunnen, og til slutt den foran munnen på ålen.
  get next() {
    const left = this.quest.items.filter((i) => i.kind === 'perle' && !this.found.has(i.id));
    const { head } = this.game;
    const down = left.filter((i) => i.id !== LAST);
    return down.length ? down.reduce((a, b) => (b.home.distanceToSquared(head) < a.home.distanceToSquared(head) ? b : a)) : left[0];
  }

  // Du må lete selv. Perlene på bunnen er mørke til du er i nærheten, men de synger svakt, så du kan svømme etter lyden.
  glimmer(delta) {
    const { game } = this;
    if (game.under) this.since += delta;
    const near = this.next;
    if (!this.within && !game.inVR && game.mate?.saying?.includes('to grab the pearl')) game.noteLeft = Math.min(game.noteLeft, 0.2); // tatt, så hjelpen er brukt opp
    if (this.within && !game.inVR) game.advise?.('perle', 'Press E to grab the pearl!', 4);
    // På skjerm har du ingen hånd å strekke ut, så da holder det å svømme nær, eller å trykke litt lenger unna.
    const grabs = !game.inVR && (game.mouseDown || game.bladeDown || game.keys.has('KeyE'));
    this.within = false;
    for (const item of this.quest.items) {
      if (!game.inVR && item.kind === 'perle' && item.id !== LAST) {
        item.body = grabs ? REACH.click : REACH.body;
        item.tall = grabs ? REACH.click : REACH.tall;
        this.within ||= !this.found.has(item.id) && item.mesh.position.distanceTo(game.head) < REACH.click;
      }
      const b = item.kind === 'perle' && this.beacons[item.id];
      if (!b || item.id === LAST) continue;
      const close = 1 - THREE.MathUtils.smoothstep(Math.hypot(item.home.x - game.head.x, item.home.z - game.head.z), ...SHY);
      const help = item === near ? 0.7 * THREE.MathUtils.smoothstep(this.since, ...(game.inVR ? HELP : SOON)) : 0;
      // Hos den som sover, er det mørkt. Der holder det med et svakt skinn.
      const dark = this.quest.bane.asleep && item.home.distanceTo(this.quest.bane.asleep.skull) < 19 ? 0.14 : 1;
      const on = this.found.has(item.id) ? 0 : dark * Math.max(close, help);
      b.visible = on > 0.01;
      if (b.visible) b.material.uniforms.uTint.value.set(...glowOf(item.id)).multiplyScalar(7 * on);
    }
    this.song = (this.song ?? 4) - delta;
    if (this.song > 0 || !near || near.id === LAST || !game.under) return;
    this.song = 6 + 2 * Math.random();
    game.sound.from('liv', near.home.toArray(), { level: 0.3, rate: 0.55, reach: 6 });
  }

  // Er porten åpen?
  get ready() { return this.found.size >= PEARLS; }

  // Dørene står stengt til du har alle perlene. Portalen synes først når de er åpne.
  openGate() {
    const open = this.ready;
    if (this.gate) this.game.world?.hidePortal?.(this.gate.portal, !open);
    if (this.gate) { this.gate.light.visible = open; if (open) this.gate.light.material.uniforms.uTint.value.set(...GREEN).multiplyScalar(1.6); }
    this.quest.bane.seaDoor?.set(this.found, open, !this.game.under && !this.quest.finale);
    if (open) this.game.unlock();
  }

  // Ålen glir rolig rundt til du tar den første perlen. Har du tatt en før, er den sint fra starten av.
  keepEel() {
    const { eel } = this.game;
    if (!eel?.big || eel.angry) return;
    if (this.found.size) eel.follow();
  }

  // Det første du ser der nede, er ålen som glir forbi. Og når den har fulgt etter deg lenge nok, kommer den.
  meet() {
    const { game } = this;
    const { eel } = game;
    if (!eel?.big) return;
    if (!this.met && game.under) { this.met = true; if (!eel.angry && !this.found.size) eel.pass(game.head, game.forward); }
    if (!eel.roused) return;
    eel.roused = false;
    this.alarm(eel);
    if (!this.hunted) { this.hunted = true; game.say('It wants them back!\nSwim! Hide!', 4); }
  }

  // Den siste perlen: første gang du ser lyset på nært hold, skjønner du hva det henger på.
  spy() {
    const { eel, head, forward } = this.game;
    if (this.spied || !eel?.bare || !eel.lure || eel.lure.distanceTo(head) > 24) return;
    if (eel.lure.clone().sub(head).normalize().dot(forward) < 0.7) return;
    this.spied = true;
    this.game.say('Take the pearl\nby its mouth!', 4);
  }

  // Ålen har bitt eller stukket deg. Den slår luft ut av deg, men aldri den siste.
  sting(bitten, angry = false) {
    this.air = Math.max(Math.min(this.air, SPARED), this.air - AIR * (bitten ? (angry ? 0.25 : 0.2) : 0.03));
    this.edge.material.uniforms.uSore.value = bitten ? 1 : 0.7;
    this.game.sound.once('bobler');
    if (bitten && !this.bit) { this.bit = true; this.game.say('It stings!\nYou lost some air.', 4); }
  }

  // Først ser du deg rundt. Så forteller Mango hva perlene er til, og hvor de er, hvis du ikke alt har funnet en.
  hint(delta) {
    const { game, quest } = this;
    // Kommer du til porten uten alle, sier Mango hva låsene over den er til.
    const door = quest.bane.seaDoor;
    if (door && !this.pointed && !quest.unlocked && !game.trip && !quest.finale && !game.note.visible && !game.eel?.angry && Math.hypot(door.at.x - game.head.x, door.at.z - game.head.z) < 9 && game.head.y < door.at.y + 9) {
      this.pointed = this.explained = true;
      game.say('See the locks?\nUse one pearl in each!', 4.5);
      return;
    }
    if (this.explained || this.found.size || quest.unlocked) { this.explained = true; return; }
    if (game.trip || quest.finale) return;
    this.swum = (this.swum ?? 0) + delta;
    if (this.swum < LOOKS || game.note.visible) return;
    this.explained = true;
    tell(game, 'perler');
  }

  // De to første gangene den sikter på deg, får du vite hva du skal gjøre.
  warn() {
    const aims = this.game.eels?.some((e) => e.big && e.state === 'sikter');
    if (aims && !this.aimed && (this.warned ??= 0) < 2) { this.warned++; this.game.say('It attacks!\nSwim to the side!', 3); }
    this.aimed = aims;
  }

  get part() { return this.air / AIR; }

  take(id) {
    this.found.add(id);
    this.shine(id);
    this.quest.bane.asleep?.robbed();
    this.since = 0;
    const left = PEARLS - this.found.size;
    const { game } = this;
    const { eel } = game;
    if (!left) { this.flee(); return; }
    this.openGate();
    if (!eel?.big) { game.say(`${left} left`, 4); return; }
    this.hang();
    this.alarm(eel);
    if (eel.angry) {
      eel.recall();
      if (!eel.bare) game.say(`${left} left`, 4);
      else if (this.quest.bane.asleep?.far < 20) { this.later = true; game.say('Now sneak away...', 3); } else this.lastOne();
      return;
    }
    eel.follow();
    game.say('Something woke up...', 3);
  }

  // Bare den på ålen er igjen.
  lastOne() { if (!showAngry(this, () => {})) this.game.say('One light is moving...\nout in the dark.', 4); }

  // Du har den siste perlen. Porten åpner seg, og dyret er etter deg helt dit.
  flee() {
    const { game } = this;
    const { eel } = game;
    this.hang();
    if (eel?.big) this.alarm(eel);
    const go = () => {
      this.breathe();
      if (eel?.big) eel.chase(game.head, game.forward);
      game.sound.shine('rolig', 25);
      game.say('Swim to the\ngreen light!', 4);
    };
    if (showGate(this, go)) return;
    this.openGate();
    go();
  }

  // Et glimt der perlen var, en klar tone og et støt i hendene, så ingen er i tvil om at den ble tatt.
  shine(id) {
    const { game } = this;
    const at = this.quest.items.find((i) => i.kind === 'perle' && i.id === id)?.mesh.position ?? game.head;
    this.flash ??= look.billboards([{ place: [0, 0, 0, 0], size: [1, 1], tint: [4, 5.6, 6, 0] }], look.halo());
    const { place } = this.flash.geometry.attributes;
    place.setXYZ(0, at.x, at.y, at.z).needsUpdate = true;
    this.quest.group.add(this.flash);
    this.shone = 0;
    // Under vann er alt dempet. Tonen får slippe gjennom.
    const { filter } = game.water;
    if (filter && game.under) {
      const now = filter.context.currentTime;
      filter.frequency.setTargetAtTime(6000, now, 0.02);
      filter.frequency.setTargetAtTime(420, now + 1, 0.2);
    }
    game.sound.once('liv');
    game.shudder?.(0.9, 160);
  }

  // Ålen merker at du tok en. Det høres og kjennes.
  alarm(eel) {
    this.game.shudder?.(1, 900);
    this.game.sound.from('titanloft', eel.at.toArray(), { level: 1.2, reach: 12 });
  }

  // Havet ser uendelig ut, men ytterst er det en strøm som bærer deg rolig inn igjen, så du aldri svømmer mot noe hardt du ikke ser.
  current(delta) {
    const { game } = this;
    if (!game.under || game.trip) return;
    this.shores ??= shores(game.bane);
    const [west, east, north, south] = this.shores;
    const { x, z } = game.head;
    const pull = (near) => 2.2 * THREE.MathUtils.smoothstep(4 - near, 0, 3.2);
    const [dx, dz] = [pull(x - west) - pull(east - x), pull(z - north) - pull(south - z)];
    if (!dx && !dz) return;
    game.body.position.x += dx * delta;
    game.body.position.z += dz * delta;
    if (Math.hypot(dx, dz) > 1.2 && !((this.turned ?? 0) > this.quest.time)) { this.turned = this.quest.time + 40; game.say('Too dark out there!', 3); }
  }

  // De stengte dørene i porten er faste, og svinger opp når de skal.
  bar(delta) {
    const { game } = this;
    const door = this.quest.bane.seaDoor;
    if (!door) return;
    door.update(delta, game.head);
    if (game.under && !game.trip) game.body.position.z += door.block(game.head);
  }

  update(delta) {
    const { game } = this;
    const { head, sound } = game;
    hush.value = Math.min(1, hush.value + delta * 0.25); // manetene våger å lyse igjen etter en stund
    // Har du lite luft, kretser de rundt deg uten å stupe, så du rekker boblene.
    if (this.air < SHORT * 2.4) for (const eel of this.game.eels ?? []) eel.held = Math.max(eel.held ?? 0, 1.5);
    if (this.shone !== undefined) {
      this.shone += delta / 0.9;
      const wide = 5 * Math.sqrt(Math.min(1, this.shone)) * (1 - this.shone ** 3);
      if (this.shone < 1) this.flash.geometry.attributes.size.setXY(0, wide, wide).needsUpdate = true;
      else { this.shone = undefined; this.flash.removeFromParent(); }
    }
    this.keepEel();
    this.hint(delta);
    this.meet();
    this.hang();
    this.glimmer(delta);
    this.spy();
    const { asleep } = this.quest.bane;
    if (!game.trip && !this.quest.finale) asleep?.update(delta, this);
    // Filmen om den siste perlen venter til du er borte fra den som sover.
    if (this.later && !(asleep?.far < 20) && !game.trip && !this.quest.finale) { this.later = false; this.lastOne(); }
    if (asleep && !game.trip && !this.quest.finale) (this.far ??= new FarSong()).update(delta, game);
    this.current(delta);
    this.bar(delta);
    this.warn();
    const spring = game.under && this.springs.some(([x, z]) => Math.hypot(x - head.x, z - head.z) < BREATH);
    const before = this.air;
    if (!game.under || spring) {
      if (before < AIR * 0.55 && !game.under) sound.once('gisp');
      if (spring && before < AIR - 2) sound.once('bobler');
      this.air = game.under ? Math.min(AIR, this.air + delta * 14) : AIR;
      this.told = false;
    } else {
      this.air = Math.max(0, this.air - delta * rules().breath);
      this.puff -= delta;
      if (this.puff <= 0) { this.puff = 5 + Math.random() * 4; sound.once('bobler'); }
      if (this.air < SHORT * 2 && !this.told) { this.told = true; game.say('You need air!\nSwim into the bubbles.', 4); }
      if (this.air < SHORT) {
        // Hjertet slår fortere og fortere.
        this.beat -= delta;
        if (this.beat <= 0) { this.beat = 0.42 + 0.06 * this.air; sound.once('hjerte'); }
      }
      if (!this.air) {
        sound.once('gisp');
        this.air = AIR;
        game.startTrip('hull', game.bane.start(), 'You ran out of air!');
        return;
      }
    }
    const { uShut, uSore, uAhead } = this.edge.material.uniforms;
    uSore.value = Math.max(0, uSore.value - delta * 1.1);
    const goal = this.air < SHORT ? 1 - this.air / SHORT : 0;
    uShut.value += (goal - uShut.value) * Math.min(1, delta * 4);
    uAhead.value.copy(game.forward);
    const need = 1 - THREE.MathUtils.smoothstep(this.air, SHORT, SHORT * 2.4);
    for (const w of this.wells) w.material.uniforms.uTint.value.set(...WELL).multiplyScalar(1 + 14 * this.wish);
    this.wish += (need - this.wish) * Math.min(1, delta);
    this.edge.position.copy(head);
    this.edge.visible = uShut.value > 0.01 || uSore.value > 0.01;
  }

  // Lufta og perlene på håndleddet.
  draw(pen) {
    const colour = this.air < SHORT ? BAD : '#8fe8ff';
    write(pen, 'AIR', 28, 138, 40, colour, { weight: 700 });
    cells(pen, 138, 116, 352, 44, 14, Math.ceil(14 * this.part), colour, '#17323a');
    write(pen, 'PEARLS', 28, 206, 34, DIM, { weight: 700 });
    for (let i = 0; i < PEARLS; i++) {
      pen.beginPath();
      pen.arc(214 + i * 62, 206, 21, 0, Math.PI * 2);
      pen.lineWidth = 4;
      pen.strokeStyle = pen.fillStyle = '#e8f4ff';
      if (i < this.found.size) pen.fill();
      pen.stroke();
    }
  }
}
