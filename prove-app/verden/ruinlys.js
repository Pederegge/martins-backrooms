// Lyset og tåka i ruinbyen, i stormen og på øya. Alt der ute bruker det samme regnestykket, så figurer og hus hører sammen.
// Sett DUSTY inn i en fragment shader, legg uniforms fra air til, og kall dusty(farge, normal, sted).
import * as THREE from 'three';
import { FILM, PUSH, SETTLE, shared } from './flater.js';
import { sides as fewer } from './svake.js';

// Lampene på alt man tar i: varmhvitt når noe er klart, og mørkerødt når noe mangler eller er farlig.
export const [LAMP, WARN] = ['#e8c890', '#b8402a'];

const colour = (...c) => new THREE.Vector3(...c);

// low er lufta nær bakken bort fra lyset, glow er lufta mot lyset, og high er himmelen rett opp.
// sun er lyset fra himmelen der det er lysest, soft er lyset fra alle kanter, og thick er hvor tett lufta er.
export const MOODS = {
  dykk: { low: [0.012, 0.05, 0.055], glow: [0.02, 0.085, 0.09], high: [0.05, 0.17, 0.18], sun: [0.1, 0.22, 0.2], soft: [0.09, 0.19, 0.19], way: [-0.35, 0.8, -0.45], thick: 0.16 }, // under vann ved stranden
  by: { low: [0.13, 0.108, 0.108], glow: [0.66, 0.41, 0.28], high: [0.11, 0.098, 0.12], sun: [2.45, 1.52, 1.0], soft: [0.158, 0.15, 0.168], way: [-0.72, 0.43, -0.55], thick: 0.012 },
  storm: { low: [0.02, 0.028, 0.036], glow: [0.075, 0.105, 0.115], high: [0.013, 0.018, 0.026], sun: [0.3, 0.4, 0.44], soft: [0.075, 0.1, 0.12], way: [0.25, 0.42, -0.87], thick: 0.0135 },
  oy: { low: [0.02, 0.031, 0.048], glow: [0.07, 0.095, 0.125], high: [0.007, 0.011, 0.022], sun: [0.4, 0.5, 0.62], soft: [0.078, 0.1, 0.135], way: [-0.5, 0.5, -0.7], thick: 0.0135 },
};

export const air = {
  ...Object.fromEntries(['uDrift', 'uDriftAt', 'uBeyond', 'uBeyondAt', 'uVivid', 'uToneLow', 'uToneHigh'].map((name) => [name, shared[name]])), // stemningen på banen, se stemning.js
  uTime: { value: 0 },
  uLow: { value: colour(0, 0, 0) }, uGlowing: { value: colour(0, 0, 0) }, uHigh: { value: colour(0, 0, 0) },
  uSunny: { value: colour(0, 0, 0) }, uSoft: { value: colour(0, 0, 0) }, uWay: { value: colour(0, 1, 0) },
  uThick: { value: 0.01 },
  uBolt: { value: 0 },  // lynet, fra 0 til 1
  uSquall: { value: new THREE.Vector4(0, 0, 0, 0.3) }, // uværet i horisonten: hvor mye, glimtet inni det, retningen til glimtet og hvor høyt det går. Se Front i uvaer.js
  uRainy: { value: 0 }, // regnbygene som henger ned fra skyene i stormen, fra 0 til 1
  uDim: { value: 1 },   // slukker alt, til overganger
  // Lyset fra øynene til titanen: hvor det kommer fra, veien det går, hvor smalt det er (cosinus), og fargen. Svart når det er av.
  uGazeFrom: { value: colour(0, 0, 0) }, uGazeWay: { value: colour(0, -1, 0) }, uGazeTight: { value: 0.9 }, uGaze: { value: colour(0, 0, 0) },
  // De fire nærmeste bålene og lyktene (bakkelys.js): sted og rekkevidde, farge, og bildet ovenfra som sier hvor murene skygger. uPlanned er målene, og 1 når bildet er i bruk.
  uFires: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, -99, 0, 1)) }, uFireTint: { value: Array.from({ length: 4 }, () => colour(0, 0, 0)) },
  uPlan: { value: null }, uPlanned: { value: colour(1, 1, 0) },
};

const FROM = { uLow: 'low', uGlowing: 'glow', uHigh: 'high', uSunny: 'sun', uSoft: 'soft', uWay: 'way' };

// part går fra 0 (a) til 1 (b), så det ene været glir over i det andre.
export function setMood(a, b = a, part = 0) {
  const [from, to] = [MOODS[a], MOODS[b]];
  for (const [name, key] of Object.entries(FROM)) air[name].value.set(...from[key]).lerp(new THREE.Vector3(...to[key]), part);
  air.uWay.value.normalize();
  air.uThick.value = THREE.MathUtils.lerp(from.thick, to.thick, part);
}
setMood('by');

export const DUSTY = /* glsl */`
  uniform float uTime, uThick, uBolt, uDim; uniform vec3 uLow, uGlowing, uHigh, uSunny, uSoft, uWay, uGazeFrom, uGazeWay, uGaze; uniform float uGazeTight; uniform vec4 uSquall;
  uniform vec4 uFires[4]; uniform vec3 uFireTint[4], uPlanned; uniform sampler2D uPlan;
  // Veggen av uvær ute over sjøen. y er høyden der skyen måles, og puff er hvor lys den er akkurat her.
  vec3 stormy(vec3 c, vec3 way, float y, float puff) {
    if (uSquall.x <= 0.0) return c;
    float across = dot(way.xz / max(length(way.xz), 0.001), vec2(0.287, -0.958));
    float wall = uSquall.x * smoothstep(0.05, 0.6, across) * smoothstep(uSquall.w, uSquall.w * 0.55, y);
    vec3 dark = mix(vec3(0.03, 0.036, 0.05), vec3(0.15, 0.125, 0.135), puff);
    float off = atan(way.x, -way.z) - uSquall.z;
    dark += uSquall.y * vec3(0.62, 0.74, 1.0) * exp(-off * off * 14.0 - (y - 0.12) * (y - 0.12) * 60.0) * (0.25 + 1.3 * puff);
    return mix(c, dark, wall * 0.96);
  }
  vec3 clearAir(vec3 way) {
    float side = max(dot(way, normalize(vec3(uWay.x, 0.12, uWay.z))), 0.0);
    vec3 c = mix(uLow, uGlowing, pow(side, 2.5) * 0.85 + 0.15 * (0.5 + 0.5 * dot(way, uWay)));
    return mix(c, uHigh, smoothstep(0.05, 0.75, way.y)) + uBolt * vec3(0.12, 0.15, 0.18);
  }
  vec3 airAt(vec3 way) { return stormy(clearAir(way), way, way.y, 0.2); }
  ${FILM}
  ${SETTLE}
  uniform vec3 uToneLow, uToneHigh;
  vec3 tone(vec3 c) {
    c *= uDim;
    float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    c = film(c);
    c = vivid(c * (1.0 + mix(uToneLow, uToneHigh, smoothstep(0.0, 0.3, dot(c, vec3(0.33))))));
    return max(c + (grain - 0.5) / 900.0, 0.0);
  }
  vec3 lightOn(vec3 n) {
    return uSoft * (0.72 + 0.4 * n.y) + uSunny * max(dot(n, uWay), 0.0) + uBolt * vec3(0.5, 0.6, 0.7) * (0.6 + 0.4 * n.y);
  }
  // Lyset fra bålene. Det måles litt ut fra flaten, så hver side av en mur får sitt eget.
  vec3 firesOn(vec3 p, vec3 n) {
    vec3 c = vec3(0.0);
    for (int i = 0; i < 4; i++) {
      if (uFireTint[i].r <= 0.001) continue;
      vec3 to = uFires[i].xyz - p; float d = length(to), k = d / uFires[i].w;
      if (k >= 1.0) continue;
      float fade = (1.0 - k * k); fade *= fade;
      c += uFireTint[i] * fade / (0.5 + d * d * 0.32) * (0.12 + 0.88 * max(dot(n, to / max(d, 0.05)), 0.0));
    }
    if (uPlanned.z > 0.5 && c.r > 0.002) c *= texture2D(uPlan, (p.xz + n.xz * 0.3) / uPlanned.xy).r;
    return c;
  }
  // Lyskjeglen fra titanen på en flate. Den er lysest i midten og myk ut mot kanten.
  vec3 titanOn(vec3 p, vec3 n) {
    if (uGaze.r <= 0.001) return vec3(0.0);
    vec3 to = p - uGazeFrom; to /= max(length(to), 0.01);
    float in_ = clamp((dot(to, uGazeWay) - uGazeTight) / (1.0 - uGazeTight), 0.0, 1.0);
    float soft = in_ * in_ * (3.0 - 2.0 * in_);
    return uGaze * (soft * 0.75 + pow(in_, 6.0) * 0.5 + 0.35 * smoothstep(0.0, 0.12, in_) * smoothstep(0.45, 0.12, in_)) * (0.25 + 0.75 * max(dot(n, -to), 0.0));
  }
  vec3 gazeOn(vec3 p, vec3 n) { return titanOn(p, n) + firesOn(p, n); }
  vec3 throughAir(vec3 c, vec3 p) {
    vec3 to = p - cameraPosition; float d = length(to);
    float thick = d * uThick * (0.72 + 0.6 * exp(-max(p.y, 0.0) * 0.09));
    return settle(mix(airAt(to / max(d, 0.01)), c, exp(-pow(thick, 1.35))), p, vec3(1.0));
  }
  // Hvor dypt vannet er i en dam på bakken, fra 0 til 1. much er hvor vått det er på stedet.
  float pondAt(sampler2D noise, vec2 p, float much) {
    float low = texture2D(noise, p * 0.043 + 0.21).b * 0.64 + texture2D(noise, p * 0.17).r * 0.36;
    return clamp((low - 1.0 + much) * 12.0, 0.0, 1.0);
  }
  // Himmelen og bålene slik de speiler seg i vann. free er hvor fritt det er bortover.
  vec3 mirrored(sampler2D noise, vec3 p, vec3 way, float free) {
    vec2 q = way.xz / (way.y + 0.28);
    float cloud = smoothstep(0.36, 0.75, texture2D(noise, q * 0.085 + uTime * vec2(0.0018, 0.0009)).r * 0.64 + texture2D(noise, q * 0.24).g * 0.36);
    vec3 c = clearAir(way) * mix(1.25, 0.6, cloud) * free + uSunny * 0.5 * free * pow(max(dot(way, uWay), 0.0), 120.0);
    for (int i = 0; i < 4; i++) {
      if (uFireTint[i].r <= 0.001) continue;
      vec3 to = uFires[i].xyz + vec3(0.0, 0.35, 0.0) - p; float d = length(to); to /= d;
      vec2 off = vec2(length(way.xz / max(length(way.xz), 1e-3) - to.xz / max(length(to.xz), 1e-3)) * d, (way.y - to.y) * d);
      c += uFireTint[i] * 0.5 * exp(-off.x * off.x * 5.0 - off.y * off.y * 1.1); // dratt ut mot deg
    }
    return c;
  }
  vec3 dusty(vec3 c, vec3 n, vec3 p) { return tone(throughAir(c * (lightOn(n) + firesOn(p, n)), p)); }`;

// Ujevnheter lest rett ut av bildet, så lyset treffer hvert korn fra riktig side. Bare nær deg, og aldri når brillene sliter.
export const RELIEF = /* glsl */`
  uniform float uFine;
  float greyOf(vec3 c) { return dot(c, vec3(0.35, 0.5, 0.15)); }
  vec3 rough(sampler2D map, vec2 at, float here, vec3 p, vec3 n, float deep) {
    float near = uFine * smoothstep(15.0, 7.0, distance(p, cameraPosition));
    if (near <= 0.0) return n;
    vec3 px = dFdx(p), py = dFdy(p); vec2 ux = dFdx(at), uy = dFdy(at);
    vec3 r1 = cross(py, n), r2 = cross(n, px); float det = dot(px, r1);
    // Helt inntil flaten er et punkt i bildet større enn et punkt på skjermen. Da måles det lenger ut, så det ikke blir firkanter.
    float far = max(1.0, 1.5 / (1024.0 * max(length(ux), length(uy)) + 1e-6));
    float hx = greyOf(textureGrad(map, at + ux * far, ux, uy).rgb) - here, hy = greyOf(textureGrad(map, at + uy * far, ux, uy).rgb) - here;
    vec3 bent = abs(det) * n - sign(det) * deep / far * near * (hx * r1 + hy * r2);
    return dot(bent, bent) > 0.0 ? normalize(bent) : n; // helt inntil kan regnestykket gå i stykker, og da ble bakken svart
  }`;

// Et materiale med farge i hvert hjørne (tint) og et bilde lagt oppå. pale demper fargene i bildet.
// relief er hvor dype ujevnhetene er, i meter. ground: bakken, som er mørk inntil murer og nedtråkket der noen har gått.
export function grit(map, { ponds = 0, shore = null, pale = 0.45, bright = 1.5, side = THREE.DoubleSide, wet = 0, relief = 0, ground = false, ...rest } = {}) {
  return new THREE.ShaderMaterial({
    defines: { ...(relief ? { ROUGH: relief.toFixed(4) } : {}), ...(ground ? { GROUND: 1 } : {}), ...(ponds && { PONDS: ponds.toFixed(2) }), ...(shore !== null && { SHORE: shore.toFixed(2) }) },
    uniforms: { ...air, uNoise: shared.uNoise, uFine: shared.uFine, uMap: { value: map }, uPale: { value: pale }, uBright: { value: bright }, uWet: { value: wet } },
    side,
    vertexShader: /* glsl */`
      attribute vec3 tint; varying vec3 vN, vP, vTint; varying vec2 vUv;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vP = w.xyz; vN = mat3(modelMatrix) * normal; vTint = tint; vUv = uv;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uMap, uNoise; uniform float uPale, uBright, uWet; varying vec3 vN, vP, vTint; varying vec2 vUv;
      ${DUSTY}
      ${RELIEF}
      void main() {
        vec3 n = normalize(vN), v = normalize(cameraPosition - vP);
        if (!gl_FrontFacing) n = -n;
        vec3 c = texture2D(uMap, vUv).rgb;
        float grey = greyOf(c), open = 1.0;
        #ifdef GROUND
          // Samme bilde en gang til, større og på skrå, så det ikke gjentar seg.
          vec3 wide = texture2D(uMap, vec2(vUv.x * 0.31 - vUv.y * 0.17, vUv.x * 0.17 + vUv.y * 0.31)).rgb;
          c *= 0.35 + 2.9 * greyOf(wide);
          if (uPlanned.z > 0.5) { vec3 plan = texture2D(uPlan, vP.xz / uPlanned.xy).rgb; open = plan.g; c *= 1.0 - 0.38 * plan.b * (0.6 + 0.8 * grey); }
        #endif
        #ifdef ROUGH
          n = rough(uMap, vUv, grey, vP, n, ROUGH);
        #endif
        c = mix(c, vec3(greyOf(c)), uPale) * vTint * uBright;
        #if defined(PONDS) || defined(SHORE)
          float pond = 0.0, moist = 0.0;
          #ifdef PONDS
            pond = pondAt(uNoise, vP.xz, PONDS) * smoothstep(0.9, 0.97, normalize(vN).y) * smoothstep(0.25, 0.7, open); moist = pondAt(uNoise, vP.xz, PONDS + 0.06);
          #endif
          #ifdef SHORE // der bølgene når opp, er sanden våt, mørk og blank
            float reach_ = SHORE - 0.1 + 0.16 * texture2D(uNoise, vec2(vP.x * 0.05, uTime * 0.01)).r + 0.05 * sin(uTime * 0.5 + vP.x * 0.2);
            float tide = smoothstep(reach_ + 0.12, reach_ - 0.06, vP.y); moist = max(moist, tide); pond = max(pond, 0.55 * tide);
          #endif
          c *= 1.0 - 0.45 * moist;
          n = normalize(mix(n, vec3(0.0, 1.0, 0.0), pond));
        #endif
        vec3 light = lightOn(n) * open + gazeOn(vP, n);
        c *= light;
        #if defined(PONDS) || defined(SHORE)
          if (pond > 0.0 && uFine > 0.0) {
            vec2 wrinkle = texture2D(uNoise, vP.xz * 0.5 + uTime * vec2(0.03, 0.021)).rg - 0.5;
            vec3 r = reflect(-v, normalize(vec3(wrinkle.x * 0.09, 1.0, wrinkle.y * 0.09))); r.y = max(r.y, 0.02);
            float edge = 0.06 + 0.94 * pow(1.0 - max(v.y, 0.0), 4.0);
            c = mix(c, mirrored(uNoise, vP, normalize(r), 1.0) * 1.2, pond * edge * 0.92) + gazeOn(vP, n) * pond * 0.05;
          }
        #endif
        c += uWet * light * pow(max(dot(reflect(-uWay, n), v), 0.0), 18.0) * 0.6;
        gl_FragColor = vec4(tone(throughAir(c, vP)), 1.0);
        #include <colorspace_fragment>
      }`,
    ...rest,
  });
}

// Mange like ting tegnet i én omgang. place er sted og størrelse, turn er en kvaternion, og tone er hvor lys den er.
export function gritMany(map, more = {}) {
  const m = grit(map, more);
  m.vertexShader = /* glsl */`
    attribute vec3 tint; attribute vec4 place, turn; attribute float tone; varying vec3 vN, vP, vTint; varying vec2 vUv;
    vec3 spin(vec3 p) { return p + 2.0 * cross(turn.xyz, cross(turn.xyz, p) + turn.w * p); }
    void main() {
      vP = spin(position * place.w) + place.xyz; vN = spin(normal); vTint = tint * tone; vUv = uv * place.w + place.xz * 0.37;
      gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
    }`;
  return m;
}

// Flate kort med gjennomsiktig kant: gress, armeringsjern og palmeblader. De står på rekke i bildet, og uv peker ut hvilket.
export function cards(map, { sway = 0, pale = 0.35, bright = 1.4 } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { ...air, uPush: shared.uPush, uMap: { value: map }, uSway: { value: sway }, uPale: { value: pale }, uBright: { value: bright } },
    side: THREE.DoubleSide, alphaToCoverage: true,
    vertexShader: /* glsl */`
      attribute vec3 tint; uniform float uTime, uSway; varying vec3 vP, vTint, vN; varying vec2 vUv;
      ${PUSH}
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vN = mat3(modelMatrix) * normal;
        w.xyz += pushed(vec3(w.x, w.y - uv.y * 0.5, w.z), uv.y) * min(1.0, uSway * 0.75);
        w.xz += uSway * uv.y * uv.y * vec2(sin(uTime * 1.7 + w.x * 0.8 + w.z * 0.5), cos(uTime * 1.3 + w.z * 0.7)) * 0.12;
        vP = w.xyz; vTint = tint; vUv = uv;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uMap; uniform float uPale, uBright; varying vec3 vP, vTint, vN; varying vec2 vUv;
      ${DUSTY}
      void main() {
        vec4 t = texture2D(uMap, vUv);
        // Helt inntil øynene blir bladene borte, så du ser ut når du gjemmer deg i dem.
        float a = (t.a - mix(1.05, 0.4, smoothstep(0.7, 2.1, distance(vP, cameraPosition)))) / max(fwidth(t.a), 0.0001) + 0.5;
        if (a < 0.05) discard;
        vec3 c = mix(t.rgb, vec3(dot(t.rgb, vec3(0.35, 0.5, 0.15))), uPale) * vTint * uBright * (0.35 + 0.65 * smoothstep(0.35, 0.95, t.a));
        vec3 n = normalize(vN);
        float face = abs(dot(n, uWay));
        c *= uSoft * 1.1 + uSunny * (0.25 + 0.5 * face) + uBolt * 0.5 + gazeOn(vP, uWay) * 0.8;
        gl_FragColor = vec4(tone(throughAir(c, vP)), min(a, 1.0));
        #include <colorspace_fragment>
      }`,
  });
}

// Himmelen: skyer som driver, og et sted der lyset så vidt kommer gjennom.
export function skyDome(noise, { moon = null } = {}) {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), new THREE.ShaderMaterial({
    defines: moon ? { MOON: `normalize(vec3(${moon.map((k) => k.toFixed(3))}))` } : {},
    uniforms: { ...air, uNoise: noise }, side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vWay; void main() { vWay = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform float uRainy; varying vec3 vWay;
      ${DUSTY}
      // Hvor tett skyene er, fra 0 til 1. Store former, og mindre dotter som driver en annen vei.
      float cloudAt(vec2 q) {
        float a = texture2D(uNoise, q * 0.085 + uTime * vec2(0.0018, 0.0009)).r, b = texture2D(uNoise, q * 0.24 - uTime * vec2(0.0012, 0.0024)).g, e = texture2D(uNoise, q * 0.71 + uTime * 0.003).r;
        return smoothstep(0.36, 0.82, a * 0.62 + b * 0.34 + e * 0.14);
      }
      void main() {
        vec3 w = normalize(vWay);
        vec3 c = clearAir(w);
        float up = smoothstep(0.01, 0.26, w.y), near = max(dot(w, uWay), 0.0);
        if (up > 0.0) {
          vec2 q = w.xz / (abs(w.y) + 0.28);
          float open = pow(near, 14.0); // skyene er tynne der sola står
          float thick = cloudAt(q) * (1.0 - 0.85 * open);
          // Hvor mye sky det er mellom dette stedet og sola. Det gir skyene en lys og en mørk side.
          vec2 to = normalize(uWay.xz / (uWay.y + 0.28) - q + 1e-4);
          float before = cloudAt(q + to * 0.16) * 0.65 + cloudAt(q + to * 0.42) * 0.5;
          float lit = exp(-before * 2.1), body = smoothstep(0.03, 0.55, thick);
          vec3 dark = c * (0.5 + 0.22 * lit), bright = c * 0.95 + uGlowing * (0.16 + 0.5 * near * near) + uSunny * 0.035;
          vec3 cloud = mix(dark, bright, lit * (1.0 - 0.45 * thick));
          // Tynne kanter mot sola lyser opp.
          cloud += uGlowing * pow(near, 5.0) * body * (1.0 - body) * 2.2;
          vec3 gap = c * 1.1;
          #ifdef MOON
            // Månen med flekker og et skjær rundt, og stjerner der det er hull i skyene.
            float at_ = dot(w, MOON);
            if (at_ > 0.98) {
              vec3 a_ = normalize(cross(MOON, vec3(0.0, 1.0, 0.0))); vec2 m_ = vec2(dot(w, a_), dot(w, cross(a_, MOON))) / 0.042;
              float r_ = length(m_);
              vec3 face_ = vec3(1.0, 1.08, 1.18) * (0.5 + 0.75 * texture2D(uNoise, m_ * 0.2 + 0.13).r * smoothstep(0.35, 0.65, texture2D(uNoise, m_ * 0.33 + 0.4).g)) * (0.75 + 0.25 * sqrt(max(1.0 - r_ * r_, 0.0)));
              gap = mix(gap, face_, smoothstep(1.0, 0.94, r_));
            }
            vec2 cell_ = floor(q * 30.0); vec3 luck_ = fract(sin(vec3(dot(cell_, vec2(127.1, 311.7)), dot(cell_, vec2(269.5, 183.3)), dot(cell_, vec2(419.2, 371.9)))) * 43758.5453);
            gap += vec3(0.5, 0.6, 0.75) * step(0.88, luck_.z) * smoothstep(0.1, 0.03, length(fract(q * 30.0) - 0.5 - (luck_.xy - 0.5) * 0.6)) * luck_.x * step(at_, 0.98);
            float glow_ = pow(max(at_, 0.0), 40.0);
            thick *= 1.0 - 0.75 * smoothstep(0.985, 0.998, at_); body = smoothstep(0.03, 0.55, thick);
            cloud += vec3(0.5, 0.62, 0.75) * glow_ * (0.25 + 1.6 * body * (1.0 - body)); gap += vec3(0.12, 0.16, 0.2) * glow_;
          #endif
          c = mix(c, mix(gap, cloud, body), up);
          c += uBolt * vec3(0.4, 0.5, 0.62) * thick * up * (0.35 + 0.9 * lit);
        }
        c += uGlowing * (pow(near, 9.0) * 0.55 + pow(near, 60.0) * 0.8);
        // Stråler fra det lyse stedet i skyene. De er lengst der det er hull å slippe gjennom.
        vec3 side = normalize(cross(uWay, vec3(0.0, 1.0, 0.0))), over = cross(side, uWay);
        vec2 d = vec2(dot(w, side), dot(w, over));
        float turn = atan(d.x, -d.y), far = length(d);
        float ray = texture2D(uNoise, vec2(turn * 0.42 + 0.31, uTime * 0.0016)).r * 0.62 + texture2D(uNoise, vec2(turn * 1.1, 0.4 - uTime * 0.0023)).g * 0.38;
        c += uGlowing * smoothstep(0.38, 0.8, ray) * smoothstep(0.08, 0.42, far) * exp(-far * 2.0) * smoothstep(-0.2, 0.5, dot(w, uWay)) * smoothstep(2.0, 0.6, abs(turn)) * 0.4;
        if (uSquall.x > 0.0 && w.z < 0.3) {
          // Tårnende skyer med ujevn topp, og regn som henger ned i striper under dem.
          float round_ = atan(w.x, -w.z);
          float big = texture2D(uNoise, vec2(round_ * 0.21 + uTime * 0.0006, 0.3)).r, lump = texture2D(uNoise, vec2(round_ * 0.62 + uTime * 0.0012, w.y * 1.5 - uTime * 0.0016)).g, fine = texture2D(uNoise, vec2(round_ * 1.9, w.y * 4.2 - uTime * 0.003)).r;
          float y = w.y - 0.34 * (big - 0.5) - 0.2 * (lump - 0.5) - 0.07 * (fine - 0.5);
          float puff = smoothstep(0.3, 0.75, lump * 0.62 + fine * 0.38) * smoothstep(0.02, 0.2, w.y);
          float shaft = texture2D(uNoise, vec2(round_ * 2.3 + w.y * 0.7 + uTime * 0.002, 0.7)).r;
          puff += 0.5 * smoothstep(0.42, 0.7, shaft) * smoothstep(0.13, 0.02, w.y);
          c = stormy(c, w, max(y, 0.0), puff);
        }
        if (uRainy > 0.0) {
          // Uværshimmelen: nesten svarte skyer som tårner seg opp, og ett sted der lyset brenner seg gjennom og gjør kantene hvite.
          vec2 high_ = w.xz / (abs(w.y) + 0.24), sun_ = normalize(uWay.xz / (uWay.y + 0.24) - high_ + 1e-4);
          float a_ = texture2D(uNoise, high_ * 0.1 + uTime * vec2(0.0035, 0.0016)).r, b_ = texture2D(uNoise, high_ * 0.27 + a_ * 0.3 + uTime * 0.0045).g, e_ = texture2D(uNoise, high_ * 0.8 + b_ * 0.35 + uTime * 0.007).r;
          float a2_ = texture2D(uNoise, (high_ + sun_ * 0.3) * 0.1 + uTime * vec2(0.0035, 0.0016)).r, b2_ = texture2D(uNoise, (high_ + sun_ * 0.14) * 0.27 + a_ * 0.3 + uTime * 0.0045).g;
          float dense = a_ * 0.5 + b_ * 0.34 + e_ * 0.16, relief_ = (a_ - a2_) * 0.6 + (b_ - b2_) * 0.6;
          float hole = smoothstep(0.94, 1.06, near + (0.5 - dense) * 0.5);
          vec3 burn = vec3(1.0, 0.93, 0.93);
          vec3 gloom = mix(vec3(0.004, 0.006, 0.009), vec3(0.04, 0.052, 0.064), smoothstep(-0.07, 0.13, relief_ + (0.5 - dense) * 0.25));
          gloom += burn * vec3(0.8, 0.78, 0.86) * pow(near, 13.0) * smoothstep(-0.01, 0.13, relief_ + (e_ - 0.5) * 0.12) * 0.62;
          gloom = mix(gloom, burn * (0.1 + 0.3 * smoothstep(0.9, 1.0, near) + 0.75 * smoothstep(0.6, 0.38, b_ * 0.45 + e_ * 0.55 - relief_ * 0.5)), hole);
          gloom += uBolt * vec3(0.4, 0.5, 0.62) * smoothstep(0.35, 0.7, dense);
          c = mix(c, gloom, uRainy * smoothstep(-0.01, 0.13, w.y));
          // Bygene: brede, skrå forheng av regn som driver forbi, og lave filler av sky over dem.
          float round_ = atan(w.x, -w.z), slant = round_ + w.y * 0.55;
          float veil = texture2D(uNoise, vec2(slant * 0.36 - uTime * 0.011, 0.62)).r * 0.62 + texture2D(uNoise, vec2(slant * 1.3 - uTime * 0.03, 0.15 + w.y * 0.04)).g * 0.38;
          float strand = texture2D(uNoise, vec2(slant * 6.5 - uTime * 0.05, w.y * 0.35 + uTime * 0.5)).r;
          float low_ = smoothstep(0.62, 0.0, w.y);
          float curtain = smoothstep(0.4, 0.66, veil) * low_;
          c = mix(c, uGlowing * (0.5 + 0.65 * strand) + uSoft * 0.22 + uBolt * 0.25, uRainy * curtain * 0.42);
        }
        gl_FragColor = vec4(tone(c), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  sky.frustumCulled = false;
  sky.renderOrder = 10; // etter alt som er tett
  return sky;
}

// Aske eller regn i lufta rundt deg. Dråpene følger med deg, men flytter seg ikke når du snur hodet.
export function falling(count, { speed = 0.35, wide = 16, size = 0.02, long = 1, tint = [0.6, 0.55, 0.5], alpha = 0.7, wind = [0.5, 0.2] } = {}) {
  const g = new THREE.InstancedBufferGeometry();
  const plane = new THREE.PlaneGeometry(1, 1);
  g.index = plane.index;
  g.setAttribute('position', plane.attributes.position);
  g.setAttribute('seed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: count * 4 }, Math.random), 4));
  g.instanceCount = count;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...air, uMuch: { value: 1 }, uGone: { value: new THREE.Vector3() }, uTint: { value: new THREE.Vector3(...tint) } },
    transparent: true, depthWrite: false,
    vertexShader: /* glsl */`
      attribute vec4 seed; uniform float uTime; uniform vec3 uGone; varying vec2 vAt; varying float vFade;
      void main() {
        const float W = ${wide.toFixed(1)};
        float v = ${speed.toFixed(3)} * (0.7 + 0.6 * seed.w);
        vec3 fall = vec3(${wind[0].toFixed(3)}, -1.0, ${wind[1].toFixed(3)}) * v;
        vec3 at = seed.xyz * W + fall * uTime + uGone + 0.25 * sin(uTime * vec3(0.7, 0.4, 0.6) + seed.wxy * 40.0) * ${long > 1.5 ? '0.0' : '1.0'};
        at = cameraPosition + mod(at - cameraPosition, W) - 0.5 * W;
        vec3 view = normalize(at - cameraPosition);
        vec3 down = normalize(fall);
        vec3 right = normalize(cross(view, down) + 1e-5);
        vec3 up = ${long > 1.5 ? 'down' : 'cross(right, view)'};
        float s = ${size.toFixed(4)} * (0.5 + seed.w);
        vAt = position.xy * 2.0;
        float d = distance(at, cameraPosition);
        vFade = smoothstep(0.5 * W, 0.3 * W, d) * smoothstep(0.25, 0.9, d);
        at += right * position.x * s + up * position.y * s * ${long.toFixed(1)};
        gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uTint; uniform float uMuch; varying vec2 vAt; varying float vFade;
      ${DUSTY}
      void main() {
        float a = smoothstep(1.0, 0.3, length(vAt)) * vFade * uMuch * ${alpha.toFixed(2)};
        gl_FragColor = vec4(tone(uTint * (uSoft * 1.6 + uSunny * 0.4 + uBolt * 0.4)), a);
        #include <colorspace_fragment>
      }`,
  }));
  m.frustumCulled = false;
  m.renderOrder = 6;
  return m;
}

// Støvskyer og sprut som velter ut og blir borte. puff(sted, størrelse, sekunder, fart ut).
export class Puffs {
  // drops er skumbildet. Med det er skyene vannsprut og ikke støv.
  constructor(noise, count = 60, tint = [0.62, 0.5, 0.45], drops = null) {
    this.count = count;
    this.next = 0;
    const g = new THREE.InstancedBufferGeometry();
    const plane = new THREE.PlaneGeometry(1, 1);
    g.index = plane.index;
    g.setAttribute('position', plane.attributes.position);
    this.at = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4);
    this.go = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4);
    this.life = new THREE.InstancedBufferAttribute(new Float32Array(count * 2).fill(-99), 2);
    g.setAttribute('at', this.at);
    g.setAttribute('go', this.go);
    g.setAttribute('life', this.life);
    g.instanceCount = count;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { ...air, uNoise: noise, uDrops: drops ?? { value: null }, uTint: { value: new THREE.Vector3(...tint) } }, transparent: true, depthWrite: false,
      vertexShader: /* glsl */`
        attribute vec4 at, go; attribute vec2 life; uniform float uTime; varying vec2 vAt; varying float vAge, vSeed; varying vec3 vP;
        void main() {
          float age = (uTime - life.x) / max(life.y, 0.01);
          vAge = age; vSeed = at.x * 0.37 + at.z * 0.21 + go.w;
          float t = uTime - life.x, slow = (1.0 - exp(-t * 1.6)) / 1.6;
          vec3 c = at.xyz + go.xyz * slow;
          float s = at.w * (0.45 + 1.1 * sqrt(clamp(age, 0.0, 1.0)));
          vec3 view = normalize(c - cameraPosition), right = normalize(cross(view, vec3(0.0, 1.0, 0.0)) + 1e-5), up = cross(right, view);
          ${drops ? `// Sprut dras ut den veien det flyr, og siger mens det dør.
          vec3 flies = vec3(go.x + 1.5, go.y - 9.0 * t * step(0.5, go.y), go.z) * exp(-t * 0.8); flies -= view * dot(flies, view);
          c.y -= 1.9 * t * t * step(2.5, go.y);
          float pace = length(flies), pull = min(pace / 11.0, 1.0);
          if (pace > 0.5) { right = mix(right, flies / pace, step(0.02, pull)); up = normalize(cross(right, view)); right *= 1.0 + 0.9 * pull; up *= 1.0 - 0.25 * pull; }` : ''}
          vAt = position.xy * 2.0;
          vP = c + (right * position.x + up * position.y) * s;
          float near = distance(c, cameraPosition);
          gl_Position = age > 0.0 && age < 1.0 ? projectionMatrix * viewMatrix * vec4(vP, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
        }`,
      fragmentShader: /* glsl */`
        uniform sampler2D uNoise, uDrops; uniform vec3 uTint; varying vec2 vAt; varying float vAge, vSeed; varying vec3 vP;
        ${DUSTY}
        void main() {
          float r = length(vAt);
          float n = texture2D(uNoise, vAt * 0.22 + vSeed + vAge * 0.12).r;
          float a = smoothstep(1.0, 0.25, r + 0.9 * (0.5 - n)) * smoothstep(1.0, 0.7, r) * (1.0 - vAge) * smoothstep(0.0, 0.06, vAge) * smoothstep(0.4, 2.0, distance(vP, cameraPosition));
          ${drops ? `float wet = texture2D(uDrops, vAt * 0.21 + vSeed * 1.7 + vec2(0.0, vAge * 0.16)).r, small = texture2D(uDrops, vAt * 0.6 + vSeed).r;
          float beads = texture2D(uDrops, vAt * 1.5 + vSeed * 2.3 - vec2(vAge * 0.2, 0.0)).r;
          a *= smoothstep(0.2 + 0.4 * vAge, 0.85, wet * 0.45 + small * 0.4 + beads * 0.4) * 0.95 + 0.34 * (1.0 - r) * (0.4 + n);` : ''}
          vec3 c = uTint * (uSoft * 1.5 + uSunny * (0.35 + 0.3 * n) + uBolt * 0.6);
          gl_FragColor = vec4(tone(throughAir(c, vP)), a * 0.72);
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
  }

  puff(x, y, z, size, seconds, vx = 0, vy = 0, vz = 0) {
    const i = this.next++ % this.count;
    this.at.setXYZW(i, x, y, z, size);
    this.go.setXYZW(i, vx, vy, vz, Math.random());
    this.life.setXY(i, air.uTime.value, seconds);
    this.at.needsUpdate = this.go.needsUpdate = this.life.needsUpdate = true;
  }

  // En ring som velter utover, som når noe tungt lander.
  ring(x, y, z, wide, { many = 9, size = 3, seconds = 2.4, up = 1 } = {}) {
    for (let i = 0; i < many; i++) {
      const a = ((i + Math.random() * 0.7) / many) * Math.PI * 2;
      this.puff(x + Math.cos(a) * wide * 0.5, y + size * 0.2, z + Math.sin(a) * wide * 0.5, size * (0.7 + 0.6 * Math.random()), seconds * (0.8 + 0.4 * Math.random()), Math.cos(a) * wide * 1.3, up * (0.5 + Math.random()), Math.sin(a) * wide * 1.3);
    }
  }
}

// Hva noe i en haug er laget av når det ikke er rå planker. PLAIN er tre som står under tak og ikke har mose. Bare materialer med kinds i rich() kan vise det.
export const [CLOTH, STRAW, METAL, CLAY, FRUIT, ROCK, PLAIN] = [1, 2, 3, 4, 5, 6, 7];
export const KIND = 16; // så mye legges til den røde fargen for hvert nummer. Fargene selv går aldri så høyt

// En rund frukt eller kule der mønsteret har riktig størrelse.
export function round(r, wide = 10, high = 7) {
  const g = new THREE.SphereGeometry(r, wide, high);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * r * 1.6, uv.getY(i) * r * 0.8);
  return g;
}

// Samler mange former i noen få, så brillene slipper å tegne hver for seg. Alt får farge i hjørnene.
export class Pile {
  constructor() { this.position = []; this.normal = []; this.uv = []; this.tint = []; this.index = []; this.stuff = 0; }

  // Samme haug, men det som legges i den herfra, er laget av kind.
  as(kind) { const same = Object.create(this); same.stuff = kind * KIND; return same; }

  // Farger rett inn i haugen, med det de er laget av.
  colour(list) { for (let i = 0; i < list.length; i += 3) this.tint.push(list[i] + this.stuff, list[i + 1], list[i + 2]); }

  // Fire hjørner, mot klokka sett forfra.
  quad(a, b, c, d, tint = [1, 1, 1], uvs = null, scale = 0.25) {
    const k = this.position.length / 3;
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const w = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const l = Math.hypot(...n) || 1;
    const [ax, ay, az] = n.map(Math.abs);
    for (const [i, p] of [a, b, c, d].entries()) {
      this.position.push(...p);
      this.normal.push(n[0] / l, n[1] / l, n[2] / l);
      this.uv.push(...(uvs ? uvs[i] : ay > ax && ay > az ? [p[0] * scale, p[2] * scale] : ax > az ? [p[2] * scale, p[1] * scale] : [p[0] * scale, p[1] * scale]));
      this.colour(Array.isArray(tint[0]) ? tint[i] : tint);
    }
    this.index.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }

  // En boks med midten i at. turn er en Matrix4 eller null. skew flytter hjørnene litt, så den ser brukket ut.
  box([x, y, z], [w, h, d], { turn = null, tint = [1, 1, 1], under = true, skew = 0, seed = 1, scale = 0.25 } = {}) {
    const v = new THREE.Vector3();
    const p = [];
    for (let i = 0; i < 8; i++) {
      const r = (k) => skew * (Math.abs(Math.sin((i * 3 + k + seed) * 12.9898) * 43758.5453) % 1 - 0.5);
      v.set((i & 1 ? 0.5 : -0.5) * w * (1 + r(0)), (i & 2 ? 0.5 : -0.5) * h * (1 + r(1)), (i & 4 ? 0.5 : -0.5) * d * (1 + r(2)));
      if (turn) v.applyMatrix4(turn);
      p.push([v.x + x, v.y + y, v.z + z]);
    }
    const dark = tint.map((c) => c * 0.72); // litt mørkere nederst
    const side = (a, b, c, e) => this.quad(p[a], p[b], p[c], p[e], [dark, dark, tint, tint], null, scale);
    side(4, 5, 7, 6);
    side(1, 0, 2, 3);
    side(5, 1, 3, 7);
    side(0, 4, 6, 2);
    this.quad(p[6], p[7], p[3], p[2], tint, null, scale);
    if (under) this.quad(p[0], p[1], p[5], p[4], dark.map((c) => c * 0.6), null, scale);
  }

  // Et rør mellom to punkter.
  rod(a, b, r, tint = [1, 1, 1], sides = 5) {
    const from = new THREE.Vector3(...a);
    const to = new THREE.Vector3(...b);
    const way = to.clone().sub(from).normalize();
    const u = new THREE.Vector3(Math.abs(way.y) > 0.9 ? 1 : 0, Math.abs(way.y) > 0.9 ? 0 : 1, 0).cross(way).normalize();
    const w = way.clone().cross(u);
    const at = (p, i, s) => { const t = (i / sides) * Math.PI * 2; return p.clone().addScaledVector(u, Math.cos(t) * r * s).addScaledVector(w, Math.sin(t) * r * s).toArray(); };
    for (let i = 0; i < sides; i++) this.quad(at(from, i, 1), at(from, i + 1, 1), at(to, i + 1, 0.85), at(to, i, 0.85), tint);
  }

  // Et glatt rør. Det rod() tegner, har kanter, og de synes når du holder det i hånden.
  tube(a, b, r, tint = [1, 1, 1], sides = 20, end = r, open = false) {
    const [from, to] = [new THREE.Vector3(...a), new THREE.Vector3(...b)];
    const way = to.clone().sub(from);
    const long = way.length();
    const g = new THREE.CylinderGeometry(end, r, long, fewer(sides), 1, open);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * r * 6.3 * 0.45, uv.getY(i) * long * 0.45);
    this.add(g, new THREE.Matrix4().compose(from.lerp(to, 0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize()), new THREE.Vector3(1, 1, 1)), tint);
  }

  // Med scale legges bildet rett på hver side, så det ikke strekkes.
  add(geometry, matrix, tint = [1, 1, 1], scale = 0) {
    const k = this.position.length / 3;
    const g = geometry.clone().applyMatrix4(matrix);
    this.position.push(...g.attributes.position.array);
    this.normal.push(...g.attributes.normal.array);
    const [p, n] = [g.attributes.position, g.attributes.normal];
    // Hele trekanten må legges fra samme side, ellers blir bildet dratt ut i striper. De tre hjørnene deler derfor retning.
    const way = (i, axis) => { const f = g.index ? i : i - (i % 3); return g.index ? n[axis](i) : n[axis](f) + n[axis](f + 1) + n[axis](f + 2); };
    if (scale) for (let i = 0; i < p.count; i++) {
      const [ax, ay, az] = ['getX', 'getY', 'getZ'].map((axis) => Math.abs(way(i, axis)));
      this.uv.push((ax > ay && ax > az ? p.getZ(i) : p.getX(i)) * scale, (ay > ax && ay > az ? p.getZ(i) : p.getY(i)) * scale);
    } else this.uv.push(...(g.attributes.uv?.array ?? new Float32Array((g.attributes.position.count) * 2)));
    if (tint.length > 3) this.colour(tint); else for (let i = 0; i < g.attributes.position.count; i++) this.colour(tint); // én farge, eller én til hvert hjørne
    const index = g.index ? [...g.index.array] : [...Array(g.attributes.position.count).keys()];
    for (const i of index) this.index.push(i + k);
    g.dispose();
  }

  get empty() { return !this.index.length; }

  geometry() {
    const g = new THREE.BufferGeometry();
    for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2], ['tint', 3]]) g.setAttribute(name, new THREE.Float32BufferAttribute(this[name], size));
    g.setIndex(this.index);
    return g;
  }

  mesh(material) { return new THREE.Mesh(this.geometry(), material); }

  // Tar med seg alt som er bygd under root, så noe som står stille kan tegnes i ett. Fargen kommer fra materialet.
  swallow(root, tint = [1, 1, 1]) {
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      if (!o.isMesh) return;
      const own = o.geometry.attributes.tint;
      const c = o.material.uniforms?.uColour?.value;
      const first = this.tint.length;
      this.add(o.geometry, o.matrixWorld, c ? [c.r * 4, c.g * 4, c.b * 4] : tint);
      if (own) for (let i = 0; i < own.array.length; i++) this.tint[first + i] = own.array[i];
      o.geometry.dispose();
    });
  }
}

// Mange kopier av samme form. places er { at, size, turn, tone }.
export function many(geometry, places, material) {
  const g = new THREE.InstancedBufferGeometry();
  g.index = geometry.index;
  for (const [name, a] of Object.entries(geometry.attributes)) g.setAttribute(name, a);
  g.setAttribute('place', new THREE.InstancedBufferAttribute(new Float32Array(places.flatMap((p) => [...p.at, p.size])), 4));
  g.setAttribute('turn', new THREE.InstancedBufferAttribute(new Float32Array(places.flatMap((p) => p.turn.toArray())), 4));
  g.setAttribute('tone', new THREE.InstancedBufferAttribute(new Float32Array(places.map((p) => p.tone ?? 1)), 1));
  g.instanceCount = places.length;
  // Omslutter alt, så det som er bak deg ikke tegnes.
  const box = new THREE.Box3();
  for (const p of places) box.expandByPoint(new THREE.Vector3(...p.at));
  g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
  g.boundingSphere.radius += 3;
  return new THREE.Mesh(g, material);
}

const loader = new THREE.TextureLoader();
const pictures = {};
export function picture(name, { repeat = true, renderer = null, colour = true, along = 2 } = {}) {
  pictures[name] ??= loader.loadAsync(new URL(`./bilder/${name}.webp`, import.meta.url).href).then((map) => {
    map.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    if (repeat) { map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = along; }
    renderer?.initTexture(map);
    return map;
  });
  pictures[name].catch(() => { delete pictures[name]; });
  return pictures[name];
}

// En palme sett på avstand eller nært: en bøyd stamme i ledd, og blader som henger ut fra toppen. Med fronds, en egen haug for bilder/palme.webp, får bladene fliker. Svarer med stedet der toppen er.
export function tuftsOfPalm(pile, foot, tall, seed, { lean = 0.9, sides = 6, leaves = 9, bark = [0.62, 0.5, 0.38], green = [0.3, 0.42, 0.2], fronds = null } = {}) {
  const r = (k) => { const s = Math.sin((seed + 1) * 12.9898 + k * 78.233) * 43758.5453; return s - Math.floor(s); };
  const way = r(1) * Math.PI * 2;
  const at = (t) => new THREE.Vector3(foot.x + Math.cos(way) * lean * t * t, foot.y + tall * t, foot.z + Math.sin(way) * lean * t * t);
  const joints = 9;
  for (let i = 0; i < joints; i++) {
    const [a, b] = [at(i / joints), at((i + 1) / joints)];
    const w = 0.2 - 0.07 * (i / joints) + (i ? 0 : 0.07);
    pile.rod(a.toArray(), b.toArray(), w, bark.map((c) => c * (0.72 + 0.35 * r(i + 3))), sides);
  }
  const top = at(1);
  for (let k = 0; k < leaves; k++) {
    const a = (k / leaves) * Math.PI * 2 + r(k + 20) * 0.5;
    const long = 2.5 + 0.9 * r(k + 40);
    const up = 0.35 + 0.5 * r(k + 60);
    const out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
    const across = new THREE.Vector3(-out.z, 0, out.x);
    const mid = (t) => top.clone().addScaledVector(out, long * t).add(new THREE.Vector3(0, up * long * t - 0.62 * long * t * t * (1 + 0.4 * r(k)), 0));
    if (fronds) {
      const edge = (t, s) => mid(t).addScaledVector(across, s * 0.52).add(new THREE.Vector3(0, -0.1 - 0.34 * t, 0));
      const old = r(k + 80) > 0.8;
      for (let i = 0; i < 6; i++) for (const s of [-1, 1]) {
        const [t0, t1] = [i / 6, (i + 1) / 6];
        const tone = (old ? [1.25, 0.95, 0.6] : [1, 1, 1]).map((c) => c * (0.75 + 0.45 * r(k * 7)) * (i ? 1 : 0.7));
        const u = 0.5 + s * 0.5;
        fronds.quad(mid(t0).toArray(), edge(t0, s).toArray(), edge(t1, s).toArray(), mid(t1).toArray(), tone, [[0.5, t0], [u, t0], [u, t1], [0.5, t1]]);
      }
      continue;
    }
    const wide = (t) => 0.42 * Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.08)) ** 0.7;
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) {
      const [t0, t1] = [i / 5, (i + 1) / 5];
      const [p, q] = [mid(t0), mid(t1)];
      const droop = new THREE.Vector3(0, -0.16, 0);
      const e = (c, t) => c.clone().addScaledVector(across, s * wide(t)).addScaledVector(droop, wide(t) * 3).addScaledVector(out, 0.14);
      const tone = green.map((c) => c * (0.65 + 0.6 * r(k * 7 + i)));
      const tip = tone.map((c) => c * 1.25);
      pile.quad(p.toArray(), q.toArray(), e(q, t1).toArray(), e(p, t0).toArray(), [tone, tone, tip, tip]);
    }
  }
  return top;
}
