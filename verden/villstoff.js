// Materialene i den store jungelen: bakken, vannet i lagunen, soppene, plantene rundt deg og alt som lyser om natten.
import { RICH } from './svake.js';
import * as THREE from 'three';
import { SHADE, shading } from './dagslys.js';
import { PUSH, shared } from './flater.js';
import { DUSTY, RELIEF, air } from './ruinlys.js';
import { LAND, MIRROR, POOL, land, mirror } from './villglans.js';

// Hvor mye natt det er, fra 0 til 1. Det som lyser av seg selv, spør om dette.
export const night = { value: 0 };

// Bakken. mixed sier hva som ligger øverst: sand, tråkket sti og nakent løv fra 0 til 1. Resten er gress.
export function soil({ grass, litter, sand }) {
  return new THREE.ShaderMaterial({
    uniforms: { ...air, ...shading, ...land, uNight: night, uNoise: shared.uNoise, uFine: shared.uFine, uGrass: { value: grass }, uLitter: { value: litter }, uSand: { value: sand } },
    vertexShader: /* glsl */`
      attribute vec3 mixed; varying vec3 vN, vP, vMixed;
      void main() { vP = position; vN = normal; vMixed = mixed; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uGrass, uLitter, uSand, uNoise; uniform float uNight; varying vec3 vN, vP, vMixed;
      ${DUSTY}
      ${RELIEF}
      ${SHADE}
      ${LAND}
      void main() {
        vec3 n = normalize(vN), flat_ = n;
        vec2 p = vP.xz;
        vec4 big = texture2D(uNoise, p * 0.021), small = texture2D(uNoise, p * 0.17);
        float edge = (small.r - 0.5) * 0.9 + (texture2D(uNoise, p * 0.9).g - 0.5) * 0.5;
        float sandy = smoothstep(0.3, 0.7, vMixed.x + edge * 0.5);
        float worn = smoothstep(0.25, 0.75, vMixed.y + edge * 0.6);
        vec4 land = landAt(vP);
        float bare = smoothstep(0.35, 0.75, vMixed.z + edge * 0.8 + (big.g - 0.5) * 0.9 + 0.5 * land.b * (1.0 - land.g) + 0.1 * land.b);
        vec4 leaf = texture2D(uLitter, p * 0.31);
        vec3 earth = mix(vec3(0.105, 0.07, 0.042), vec3(0.2, 0.135, 0.08), small.g);
        // Gresset er gyllent i det åpne og dypt grønt inne i skogen, og mosen legger seg i tuer der det er skygge.
        float patch_ = texture2D(uNoise, p * 0.06).r;
        vec3 blades = texture2D(uGrass, p * 0.27).rgb;
        vec3 grass = blades * mix(vec3(0.92, 1.02, 0.6), vec3(0.42, 0.78, 0.4), clamp(land.b * 0.8 + (patch_ - 0.5) * 1.6, 0.0, 1.0)) * (0.75 + 0.9 * patch_);
        float cushion = smoothstep(0.52, 0.66, small.b * 0.6 + big.b * 0.4 + 0.12 * (1.0 - land.g)) * land.b;
        grass = mix(grass, mix(vec3(0.05, 0.12, 0.02), vec3(0.24, 0.36, 0.05), texture2D(uNoise, p * 1.3).r), cushion * 0.8);
        vec3 litter = mix(earth, leaf.rgb * vec3(0.95, 0.88, 0.7), smoothstep(0.35, 0.7, leaf.a));
        vec3 trod = mix(earth * 1.7 + 0.03, leaf.rgb, smoothstep(0.6, 0.9, leaf.a) * 0.4);
        ${RICH ? `// Jorda på stiene: små humper, grus som stikker opp, og mørkt inn under gresset i kanten.
        float soiled = worn * (1.0 - sandy) * uRich, close = smoothstep(14.0, 5.0, distance(vP, cameraPosition));
        float h0 = texture2D(uNoise, p * 0.47).b, hx = texture2D(uNoise, (p + vec2(0.14, 0.0)) * 0.47).b, hz = texture2D(uNoise, (p + vec2(0.0, 0.14)) * 0.47).b;
        vec2 cell_ = floor(p * 8.0), luck = fract(sin(vec2(dot(cell_, vec2(127.1, 311.7)), dot(cell_, vec2(269.5, 183.3)))) * 437.585);
        vec2 off_ = (fract(p * 8.0) - 0.3 - 0.4 * luck) * vec2(1.0, 0.75 + 0.6 * luck.x);
        float wide_ = 0.08 + 0.2 * fract(luck.y * 7.3), stone_ = step(0.66, fract(luck.x * 5.7)) * close * smoothstep(wide_, wide_ * 0.75, length(off_)); // små steiner i jorda
        vec3 lumpy = vec3(h0 - hx, 0.0, h0 - hz) * 1.2 + vec3(off_.x, 0.0, off_.y) / wide_ * 0.75 * stone_;
        trod *= mix(1.0, 0.62 + 0.75 * h0, uRich);
        trod = mix(trod, vec3(0.27, 0.225, 0.175) * (0.6 + 0.8 * luck.y), stone_ * 0.85 * uRich);
        trod *= 1.0 - 0.4 * uRich * smoothstep(0.95, 0.4, worn);` : ''}
        vec3 beach = texture2D(uSand, p * 0.23).rgb * vec3(1.55, 1.5, 1.35);
        vec3 c = mix(mix(mix(grass, litter, bare), trod, worn), beach, sandy);
        // Våt og mørk der vannet når opp, og bølgende lys på bunnen.
        float wet = smoothstep(0.16, 0.02, vP.y + (small.b - 0.5) * 0.1) * sandy;
        c *= mix(1.0, 0.5, wet);
        float grey = dot(c, vec3(0.35, 0.5, 0.15));
        n = rough(uSand, p * 0.23, greyOf(texture2D(uSand, p * 0.23).rgb), vP, n, 0.03 * sandy${RICH ? ' + 0.03 * soiled' : ''} + 0.0001);
        ${RICH ? 'n = normalize(n + lumpy * soiled);' : ''}
        float open = mix(0.12, 1.0, reaches(vP, flat_)) * fleck(uNoise, vP, land.b);
        vec3 light = (uSoft * (0.72 + 0.4 * n.y) + uSunny * vec3(0.03, 0.045, 0.012)) * mix(0.42, 1.0, land.g) + uSunny * max(dot(n, uWay), 0.0) * open;
        if (vP.y < -0.05) {
          vec2 q = p * 0.16; float t = uTime * 0.035;
          float a = texture2D(uNoise, q + vec2(t, t * 0.7)).r, b = texture2D(uNoise, q * 1.3 - vec2(t * 0.8, t)).r;
          light += uSunny * 0.9 * pow(1.0 - abs(a - b) * 3.4 > 0.0 ? 1.0 - abs(a - b) * 3.4 : 0.0, 5.0) * smoothstep(-0.05, -0.5, vP.y) * exp(vP.y * 0.25);
          light *= exp(vP.y * vec3(0.34, 0.1, 0.08));
        }
        c *= light + gazeOn(vP, n);
        vec3 v = normalize(cameraPosition - vP);
        c += wet * light * pow(max(dot(reflect(-uWay, n), v), 0.0), 20.0) * 0.35;
        if (uNight > 0.01) { // sporer i mosen som våkner der du går
          float away = distance(p, cameraPosition.xz), ring = 0.6 + 0.4 * sin(away * 2.2 - uTime * 2.4);
          vec4 star = texture2D(uNoise, p * 2.1);
          float speck = smoothstep(0.66, 0.76, star.r * 0.6 + star.b * 0.4) * (1.0 - worn) * (1.0 - sandy);
          c += mix(vec3(0.05, 0.75, 0.6), vec3(0.35, 0.3, 0.95), smoothstep(0.4, 0.6, big.r)) * speck * ring * uNight * smoothstep(7.0, 1.0, away) * 0.6;
        }
        gl_FragColor = vec4(tone(throughAir(c, vP)), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

// Lagunen: klar og turkis ved stranden, dypere blå der det er dypt. deep er hvor dypt det er i hvert hjørne.
export function lagoon(foam) {
  return new THREE.ShaderMaterial({
    uniforms: { ...air, ...shading, ...mirror, uNoise: shared.uNoise, uFoam: { value: foam }, uNight: night }, transparent: true, side: THREE.DoubleSide, depthWrite: false,
    vertexShader: 'attribute float deep; varying float vDeep; varying vec3 vP; void main() { vP = position; vDeep = deep; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise, uFoam; uniform float uNight; varying float vDeep; varying vec3 vP;
      ${DUSTY}
      ${SHADE}
      ${MIRROR}
      vec2 slope(vec2 p) {
        float t = uTime * 0.03;
        vec2 a = texture2D(uNoise, p * 0.11 + vec2(t, t * 0.6)).rg - 0.5, b = texture2D(uNoise, p * 0.29 - vec2(t * 1.3, -t)).gr - 0.5, c = texture2D(uNoise, p * 0.83 + vec2(-t, t * 2.0)).rg - 0.5;
        return a * 0.34 + b * 0.22 + c * 0.12;
      }
      void main() {
        if (vDeep < -0.12) discard;
        vec3 to = vP - cameraPosition; float far = length(to); to /= far;
        vec2 s = slope(vP.xz) / (1.0 + far * 0.03);
        // Ringene fra fossen løper utover og dør ut.
        vec2 off = vP.xz - vec2(${POOL.x.toFixed(2)}, ${POOL.z.toFixed(2)}); float ring = length(off * vec2(0.8, 1.0)), rush = smoothstep(9.0, 0.5, ring);
        s += off / max(ring, 0.3) * sin(ring * 5.0 - uTime * 6.0 + texture2D(uNoise, vP.xz * 0.2).r * 5.0) * 0.16 * rush;
        vec3 n = normalize(vec3(s.x, 1.0, s.y));
        float open = mix(0.25, 1.0, reaches(vP, vec3(0.0, 1.0, 0.0)));
        if (!gl_FrontFacing) { // nedenfra er flaten et lyst tak
          float in_ = smoothstep(0.45, 0.85, abs(dot(to, n)));
          vec3 c = mix(vec3(0.03, 0.16, 0.17), vec3(0.3, 0.6, 0.6), in_) * (uSoft * 1.4 + uSunny * 0.5 * open);
          gl_FragColor = vec4(tone(c), 0.9);
          #include <colorspace_fragment>
          return;
        }
        float deep = max(0.0, vDeep), look = deep / max(0.25, -to.y);
        vec3 body = mix(vec3(0.04, 0.36, 0.32), vec3(0.004, 0.085, 0.125), smoothstep(0.2, 3.6, deep)) * (uSoft * 1.1 + uSunny * 0.5 * open);
        body += vec3(0.0, 0.055, 0.075) * uNight * smoothstep(0.55, 0.75, texture2D(uNoise, vP.xz * 0.2 + uTime * 0.01).r); // vannet gløder svakt om natten
        float up = 1.0 - max(dot(-to, n), 0.0), mirror = 0.07 + 0.78 * up * up * up * sqrt(up);
        vec3 back = reflect(to, n); back.y = abs(back.y);
        vec3 sky = airAt(back);
        float a = 1.0 - exp(-look * 0.42);
        vec3 c = mix(body, sky, mirror);
        c += uSunny * open * (pow(max(dot(back, uWay), 0.0), 180.0) * 2.5 + pow(max(dot(back, uWay), 0.0), 24.0) * 0.12);
        // Skum som skyller inn mot stranden.
        float wash = sin(uTime * 0.7 + texture2D(uNoise, vP.xz * 0.03).r * 14.0) * 0.06;
        float lace = texture2D(uFoam, vP.xz * 0.22 + uTime * 0.012).r;
        float rim = smoothstep(0.34 + wash, 0.0, vDeep) * smoothstep(0.25, 0.7, lace + 0.35 * smoothstep(0.12, 0.0, vDeep - wash));
        // Der fossen lander, koker det.
        float boil = smoothstep(4.2, 0.6, ring + (texture2D(uNoise, vP.xz * 0.35 - vec2(0.0, uTime * 0.12)).r - 0.5) * 5.0) * smoothstep(0.2, 0.55, texture2D(uFoam, vP.xz * 0.3 - vec2(0.0, uTime * 0.09)).r + 0.4 * smoothstep(2.4, 0.4, ring));
        rim = max(rim, boil);
        c = mix(c, vec3(0.8) * (uSoft * 1.3 + uSunny * 0.45 * open), rim * 0.85);
        // Speilbildet bølger mindre enn glansen, ellers går det i oppløsning.
        vec3 glass = reflect(to, normalize(vec3(s.x * 0.22, 1.0, s.y * 0.22))); glass.y = abs(glass.y);
        vec3 seen = tone(throughAir(c, vP));
        if (uMirrorOn > 0.0) seen = mix(seen, mirrored(vP, glass) * vec3(0.72, 0.98, 1.0) * uDim, mirror * 0.92 * uMirrorOn * (1.0 - rim * 0.8));
        gl_FragColor = vec4(seen, max(max(a, mirror), rim * 0.85) * smoothstep(-0.12, -0.02, vDeep));
        #include <colorspace_fragment>
      }`,
  });
}

// Planter rundt deg. place er stedet og størrelsen, turn retningen, tone og et tilfeldig tall. De vokser opp i kanten av det du ser, så ingenting hopper fram.
export function sprouts(map, { bright = 1.6, reach = 34, sway = 1, gold = null } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { ...air, ...shading, ...land, uPush: shared.uPush, uNoise: shared.uNoise, uNight: night, uMap: { value: map } }, side: THREE.DoubleSide, alphaToCoverage: true,
    vertexShader: /* glsl */`
      attribute vec3 tint; attribute vec4 place, other; uniform float uTime, uNight; uniform vec3 uWay, uSunny, uSoft; uniform sampler2D uNoise; varying vec3 vP, vTint, vN, vGlow; varying vec2 vUv; varying float vSun;
      ${PUSH}
      ${SHADE}
      ${LAND}
      void main() {
        float grown = smoothstep(${reach.toFixed(1)}, ${(reach * 0.74).toFixed(1)}, distance(place.xz, cameraPosition.xz));
        float c = cos(other.x), s = sin(other.x);
        vec3 p = position * place.w * grown; p.y *= other.z;
        vec3 w = vec3(p.x * c + p.z * s, p.y, p.z * c - p.x * s) + place.xyz;
        vN = vec3(normal.x * c + normal.z * s, normal.y, normal.z * c - normal.x * s);
        vSun = mix(0.1, 1.0, reaches(place.xyz + vec3(0.0, 0.45 * place.w, 0.0), vec3(0.0)));
        vec4 land = landAt(w);
        vSun *= fleck(uNoise, w, land.b);
        float h = clamp(position.y, 0.0, 1.0);
        w += pushed(vec3(w.x, w.y - 0.3, w.z), h) * 0.9 * step(0.001, h);
        float gust = 0.6 + 0.6 * sin(uTime * 0.31 + w.x * 0.05 + w.z * 0.07);
        w.xz += ${sway.toFixed(2)} * gust * h * h * 0.1 * vec2(sin(uTime * 1.7 + w.x * 0.8 + w.z * 0.5), cos(uTime * 1.3 + w.z * 0.7));
        vP = w; vTint = tint * other.y * (0.3 + 0.7 * smoothstep(0.0, 0.5, h)) * mix(0.62, 1.0, land.g) * mix(vec3(1.0), vec3(0.72, 0.92, 0.8), land.b); vUv = uv;
${gold ? `        if (other.w > 0.9) vTint *= vec3(${gold.map((c) => c.toFixed(2)).join(', ')});\n` : ''}        // Om natten våkner plantene når du kommer, og lyset løper utover fra deg. other.w er fargen.
        float away = distance(place.xz, cameraPosition.xz), beat = 0.5 + 0.5 * sin(away * 1.7 - uTime * 2.1 + other.x);
        vGlow = uNight * (smoothstep(12.0, 1.5, away) * (0.4 + 0.6 * beat) + 0.14 * beat) * (0.25 + 0.75 * h * h) * (other.w < 0.4 ? vec3(0.05, 0.85, 0.7) : other.w < 0.75 ? vec3(0.12, 0.42, 1.0) : vec3(0.75, 0.22, 0.95));
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uMap; varying vec3 vP, vTint, vN, vGlow; varying vec2 vUv; varying float vSun;
      ${DUSTY}
      void main() {
        vec4 t = texture2D(uMap, vUv);
        float a = (t.a - 0.4) / max(fwidth(t.a), 0.0001) + 0.5;
        if (a < 0.05) discard;
        vec3 c = t.rgb * vTint * ${bright.toFixed(2)} * (0.3 + 0.7 * smoothstep(0.35, 0.95, t.a));
        vec3 n = normalize(vN), to = normalize(vP - cameraPosition);
        float through = pow(max(dot(to, uWay), 0.0), 3.0);
        vec3 light = uSoft * (0.8 + 0.5 * n.y) + uSunny * vSun * (0.2 + 0.5 * max(dot(n, uWay) * 0.6 + 0.4, 0.0));
        c = c * (light + firesOn(vP, vec3(0.0, 1.0, 0.0)) * 0.8) + c * vec3(1.15, 1.2, 0.35) * uSunny * vSun * through * 1.5;
        c += vGlow * (0.12 + 1.5 * smoothstep(0.12, 0.45, t.g)) * 1.1; // årene lyser sterkest
        gl_FragColor = vec4(tone(throughAir(c, vP)), min(a, 1.0));
        #include <colorspace_fragment>
      }`,
  });
}

// Soppene. place er stedet og bredden, shape er høyden, et tilfeldig tall, fargen og når noen sist spratt på den.
export function fungus() {
  return new THREE.ShaderMaterial({
    uniforms: { ...air, ...shading, uNoise: shared.uNoise, uNight: night },
    vertexShader: /* glsl */`
      attribute vec4 place, shape; attribute float cap; uniform float uTime; varying vec3 vN, vP, vAt; varying float vCap, vHit; flat varying float vSeed, vHue;
      void main() {
        float t = uTime - shape.w, bend = t < 1.4 && t > 0.0 ? exp(-3.6 * t) * cos(t * 15.0) : 0.0;
        vSeed = shape.y; vHue = shape.z; vCap = cap; vHit = t > 0.0 ? exp(-1.7 * t) : 0.0; vAt = position;
        vec3 p = position * place.w, n = normal;
        float out_ = length(position.xz);
        if (cap > 0.5) {
          p.y += -bend * 0.3 * (1.0 - 0.6 * out_) * min(1.0, place.w);
          p.xz *= 1.0 + bend * 0.09;
          p.y += shape.x;
        } else { p.xz = position.xz * (0.4 + 0.6 * place.w); p.y = position.y * (shape.x - 0.12 * place.w - bend * 0.12); p.xz *= 1.0 + 0.12 * bend; }
        float sway = 0.02 * sin(uTime * 0.7 + shape.y * 9.0) * shape.x * 0.3 * (cap > 0.5 ? 1.0 : position.y);
        p.x += sway;
        vN = n; vP = p + place.xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform float uNight; varying vec3 vN, vP, vAt; varying float vCap, vHit; flat varying float vSeed, vHue;
      ${DUSTY}
      ${SHADE}
      void main() {
        vec3 n = normalize(vN), v = normalize(cameraPosition - vP);
        float grain = texture2D(uNoise, vAt.xz * 0.7 + vSeed).r, r = length(vAt.xz);
        vec3 skin = vHue < 0.33 ? vec3(0.62, 0.07, 0.04) : vHue < 0.66 ? vec3(0.1, 0.3, 0.42) : vec3(0.58, 0.3, 0.06);
        vec3 shine = vHue < 0.33 ? vec3(1.0, 0.25, 0.12) : vHue < 0.66 ? vec3(0.1, 0.75, 1.0) : vec3(1.0, 0.6, 0.12);
        vec3 c, glow = vec3(0.0);
        float beat = 0.8 + 0.2 * sin(uTime * 0.9 + vSeed * 30.0);
        if (vCap > 0.5 && n.y > -0.15) {
          // Prikker i ringer, så du ser hvor midten er.
          float a = atan(vAt.z, vAt.x), ring = floor(r * 4.2 + 0.2), many = 3.0 + ring * 4.0;
          vec2 q = vec2(fract((a / 6.2832 + vSeed + ring * 0.13) * many) - 0.5, fract(r * 4.2 + 0.2) - 0.5);
          q.x *= 6.2832 * r / many * 4.2;
          float size = 0.24 + 0.14 * fract(sin(ring * 7.0 + floor((a / 6.2832 + vSeed + ring * 0.13) * many) * 3.7) * 91.0);
          float dot_ = smoothstep(size, size - 0.07, length(q + (grain - 0.5) * 0.12));
          c = mix(skin * (0.7 + 0.6 * grain), vec3(0.78, 0.74, 0.62) * (0.8 + 0.4 * grain), dot_);
          c = mix(c, c * 0.55, smoothstep(0.8, 1.0, r));
          glow = shine * (dot_ * (1.9 * uNight * beat + 1.4 * vHit) + 0.26 * uNight + 0.25 * vHit);
        } else if (vCap > 0.5) {
          float gill = 0.5 + 0.5 * sin(atan(vAt.z, vAt.x) * 64.0);
          c = vec3(0.6, 0.52, 0.4) * (0.45 + 0.5 * gill) * (0.35 + 0.65 * r);
          glow = shine * (0.7 + 1.1 * gill) * uNight * beat * (0.4 + 0.6 * (1.0 - r));
        } else {
          c = vec3(0.62, 0.56, 0.44) * (0.65 + 0.5 * texture2D(uNoise, vec2(atan(vAt.z, vAt.x) * 1.3, vP.y * 0.12) + vSeed).r) * (0.5 + 0.5 * smoothstep(0.0, 0.25, vAt.y));
          glow = shine * 0.3 * uNight * smoothstep(0.5, 1.0, vAt.y);
        }
        float open = mix(0.12, 1.0, reaches(vP, n)), rim = pow(1.0 - max(dot(n, v), 0.0), 3.0);
        vec3 light = uSoft * (0.72 + 0.4 * n.y) + uSunny * max(dot(n, uWay) * 0.8 + 0.2, 0.0) * open + gazeOn(vP, n);
        c = c * light + glow * 0.75 + rim * uSoft * 0.25 + 0.12 * uSunny * open * pow(max(dot(reflect(-uWay, n), v), 0.0), 30.0) * vCap;
        gl_FragColor = vec4(tone(throughAir(c, vP)), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

// Krystaller og annet som lyser innenfra. tint er fargen.
export function gem() {
  return new THREE.ShaderMaterial({
    uniforms: { ...air, uNoise: shared.uNoise },
    vertexShader: 'attribute vec3 tint; varying vec3 vN, vP, vTint; void main() { vP = position; vN = normal; vTint = tint; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; varying vec3 vN, vP, vTint;
      ${DUSTY}
      void main() {
        vec3 n = normalize(vN), v = normalize(cameraPosition - vP);
        float face = max(dot(n, v), 0.0), vein = texture2D(uNoise, vP.xy * 0.6 + vP.z * 0.5).r;
        float beat = 0.85 + 0.15 * sin(uTime * 0.8 + vP.x + vP.z * 2.0);
        vec3 c = vTint * (0.18 + 0.75 * pow(face, 2.0) * smoothstep(0.3, 0.75, vein)) * beat + vTint * pow(1.0 - face, 3.0) * 0.7 + 0.5 * pow(max(dot(reflect(-v, n), vec3(0.3, 0.8, 0.5)), 0.0), 24.0);
        gl_FragColor = vec4(tone(throughAir(c, vP)), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

// Ildfluer. De bor i en boks rundt deg og blir borte i dagslyset.
export function fireflies(count = 90, wide = 26) {
  const g = new THREE.InstancedBufferGeometry();
  const plane = new THREE.PlaneGeometry(1, 1);
  g.index = plane.index;
  g.setAttribute('position', plane.attributes.position);
  g.setAttribute('seed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: count * 4 }, (_, i) => { const s = Math.sin(i * 12.9898 + 1) * 43758.5453; return s - Math.floor(s); }), 4));
  g.instanceCount = count;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...air, uNight: night, uLow: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      attribute vec4 seed; uniform float uTime, uNight, uLow; varying vec2 vAt; varying float vLit;
      void main() {
        const float W = ${wide.toFixed(1)};
        vec3 at = seed.xyz * W + vec3(sin(uTime * 0.31 + seed.w * 50.0) * 2.0 + sin(uTime * 0.9 + seed.x * 40.0) * 0.5, 0.0, cos(uTime * 0.27 + seed.y * 60.0) * 2.0 + cos(uTime * 1.1 + seed.z * 40.0) * 0.4);
        at.xz = cameraPosition.xz + mod(at.xz - cameraPosition.xz, W) - 0.5 * W;
        at.y = uLow + 0.3 + 3.2 * seed.y * seed.y + 0.4 * sin(uTime * 0.6 + seed.w * 30.0);
        float d = distance(at, cameraPosition), beat = sin(uTime * (0.7 + 0.5 * seed.w) + seed.x * 60.0);
        vLit = uNight * smoothstep(-0.2, 0.8, beat) * smoothstep(0.5 * W, 0.32 * W, d) * smoothstep(0.3, 1.2, d);
        vec3 view = normalize(at - cameraPosition), right = normalize(cross(view, vec3(0.0, 1.0, 0.0)) + 1e-5), up = cross(right, view);
        vAt = position.xy * 2.0;
        gl_Position = vLit > 0.01 ? projectionMatrix * viewMatrix * vec4(at + (right * position.x + up * position.y) * (0.1 + 0.012 * d), 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vAt; varying float vLit; uniform float uDim;
      void main() {
        float r = length(vAt), c = smoothstep(0.22, 0.08, r) * 1.6 + pow(max(0.0, 1.0 - r), 3.0) * 0.5;
        gl_FragColor = vec4(vec3(0.75, 1.0, 0.25) * c * vLit * uDim, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  m.frustumCulled = false;
  m.renderOrder = 14;
  return m;
}

// Månen og stjernene. De ligger bak alt annet og kommer fram når det mørkner.
export function heavens(way, many = 420) {
  const g = new THREE.InstancedBufferGeometry();
  const plane = new THREE.PlaneGeometry(1, 1);
  g.index = plane.index;
  g.setAttribute('position', plane.attributes.position);
  const roll = (n) => { const s = Math.sin(n * 78.233 + 2) * 43758.5453; return s - Math.floor(s); };
  const spots = [...new THREE.Vector3(...way).normalize().toArray(), 1];
  for (let i = 0; i < many; i++) {
    const [a, y] = [roll(i) * 6.2832, 0.06 + 0.94 * roll(i + 500)];
    const r = Math.sqrt(1 - y * y);
    spots.push(Math.cos(a) * r, y, Math.sin(a) * r, -0.15 - 0.85 * roll(i + 900) ** 4);
  }
  g.setAttribute('spot', new THREE.InstancedBufferAttribute(new Float32Array(spots), 4));
  g.instanceCount = spots.length / 4;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...air, uNight: night, uNoise: shared.uNoise }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      attribute vec4 spot; varying vec2 vAt; varying float vKind;
      void main() {
        vec3 right = normalize(cross(spot.xyz, vec3(0.0, 1.0, 0.01))), up = cross(right, spot.xyz);
        float size = spot.w > 0.0 ? 0.3 : 0.003 + 0.006 * -spot.w + 0.02 * smoothstep(0.75, 1.0, -spot.w);
        vAt = position.xy * 2.0; vKind = spot.w;
        vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(spot.xyz + (right * position.x + up * position.y) * size, 1.0);
        gl_Position = p.xyww;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform float uNight, uTime, uDim; varying vec2 vAt; varying float vKind;
      void main() {
        float r = length(vAt); vec3 c;
        if (vKind > 0.0) {
          float disc = smoothstep(0.36, 0.345, r), sea = smoothstep(0.42, 0.62, texture2D(uNoise, vAt * 0.42 + 0.3).r);
          c = disc * mix(vec3(0.4, 0.4, 0.34), vec3(0.1, 0.13, 0.17), sea * 0.9) * (1.0 - 0.35 * r / 0.36) + vec3(0.2, 0.28, 0.4) * pow(max(0.0, 1.0 - r), 2.5) * (1.0 - disc);
        } else {
          // De fleste er små prikker. De aller sterkeste har en liten kjerne med stråler.
          float big = smoothstep(0.75, 1.0, -vKind), rays = max(0.0, 1.0 - 14.0 * min(abs(vAt.x), abs(vAt.y))) * (1.0 - r);
          c = mix(vec3(0.62, 0.78, 1.0), vec3(1.0, 0.76, 0.5), fract(vKind * 17.0)) * (mix(smoothstep(1.0, 0.1, r), 1.3 * exp(-r * r * 40.0) + 0.7 * max(rays, 0.0), big)) * (0.4 - vKind * 0.75) * (0.8 + 0.2 * sin(uTime * 2.0 + vKind * 400.0));
        }
        gl_FragColor = vec4(c * uNight * uDim, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  m.frustumCulled = false;
  m.renderOrder = 11;
  return m;
}

// Øyne i mørket: par som ser på deg fra buskene, blunker, og blir borte når du kommer nær. place er stedet og et tilfeldig tall.
export function watchers(spots) {
  const g = new THREE.InstancedBufferGeometry();
  const two = [];
  for (const s of [-1, 1]) for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) two.push(x, y, s);
  g.setAttribute('position', new THREE.Float32BufferAttribute(two, 3));
  g.setAttribute('place', new THREE.InstancedBufferAttribute(new Float32Array(spots.flat()), 4));
  g.instanceCount = spots.length;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...air, uNight: night }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      attribute vec4 place; uniform float uTime, uNight; varying vec2 vAt; varying float vLit, vSeed;
      void main() {
        float s = place.w, d = distance(place.xyz, cameraPosition);
        // De er framme en stund, og så er de et annet sted.
        float awake = smoothstep(-0.1, 0.15, sin(uTime * 0.11 + s * 60.0));
        vLit = uNight * awake * smoothstep(5.5, 8.5, d) * smoothstep(34.0, 24.0, d);
        float lid = fract(uTime * (0.13 + 0.1 * s) + s * 9.0), shut = smoothstep(0.0, 0.025, abs(lid - 0.03));
        vec3 view = normalize(place.xyz - cameraPosition), right = normalize(cross(view, vec3(0.0, 1.0, 0.0))), up = cross(right, view);
        float size = 0.05 + 0.035 * s;
        vec3 at = place.xyz + right * (position.z * (size * 1.7) + position.x * size) + up * (position.y * size * shut + 0.03 * sin(uTime * 0.7 + s * 20.0));
        vAt = position.xy; vSeed = s;
        gl_Position = vLit > 0.01 ? projectionMatrix * viewMatrix * vec4(at, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vAt; varying float vLit, vSeed; uniform float uDim;
      void main() {
        float r = length(vAt), slit = smoothstep(0.1, 0.22, abs(vAt.x) + 0.15 * abs(vAt.y));
        vec3 c = (vSeed < 0.5 ? vec3(1.0, 0.75, 0.15) : vec3(0.45, 1.0, 0.4)) * smoothstep(0.95, 0.55, r) * slit;
        gl_FragColor = vec4(c * vLit * uDim * 0.8, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  m.frustumCulled = false;
  m.renderOrder = 14;
  return m;
}
