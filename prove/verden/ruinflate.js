// Flatene i ruinbyen: fotograferte bilder med ruhet, og lys og skygge som er regnet ut på forhånd.
import * as THREE from 'three';
import { shared } from './flater.js';
import { DUSTY, RELIEF, air } from './ruinlys.js';

// Lysrommet: hvor mye himmel og hvor mye sol som når fram, for hver halve meter i byen.
// Bildet lages med verktoy/lysrom.js, og må lages på nytt når noe stort flyttes i byen.
export const ROOM = { x: -4, y: -3, z: 26, nx: 144, ny: 56, nz: 260, cell: 0.5, across: 8 };
const room = { value: null };
const fresh = () => {
  const t = new THREE.Data3DTexture(new Uint8Array([255, 255]), 1, 1, 1);
  t.format = THREE.RGFormat;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
};
room.value = fresh();

// Bildet har himmelen til venstre og sola til høyre, med ett snitt for hver høyde.
export async function loadRoom(renderer) {
  if (room.value.image.width > 1) return;
  const { nx, ny, nz, across } = ROOM;
  const image = await new THREE.ImageLoader().loadAsync(new URL('./bilder/by-lys.webp', import.meta.url).href);
  const c = document.createElement('canvas');
  [c.width, c.height] = [image.width, image.height];
  const pen = c.getContext('2d', { willReadFrequently: true });
  pen.drawImage(image, 0, 0);
  const seen = pen.getImageData(0, 0, c.width, c.height).data;
  const data = new Uint8Array(nx * ny * nz * 2);
  for (let y = 0, o = 0; y < ny; y++) {
    const [left, top] = [(y % across) * nx, Math.floor(y / across) * nz];
    for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) {
      const at = ((top + z) * c.width + left + x) * 4;
      data[o++] = seen[at];
      data[o++] = seen[at + across * nx * 4];
    }
  }
  const t = new THREE.Data3DTexture(data, nx, nz, ny);
  t.format = THREE.RGFormat;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  room.value.dispose();
  room.value = t;
  renderer?.initTexture(t);
}

export const roomLight = room;
export const LIT = /* glsl */`
  uniform highp sampler3D uRoom;
  vec2 litAt(vec3 p) {
    vec3 q = (p - vec3(${ROOM.x.toFixed(1)}, ${ROOM.y.toFixed(1)}, ${ROOM.z.toFixed(1)})) / (${ROOM.cell.toFixed(2)} * vec3(${ROOM.nx}.0, ${ROOM.ny}.0, ${ROOM.nz}.0));
    vec2 l = texture(uRoom, q.xzy).rg;
    return mix(vec2(1.0), l, smoothstep(0.0, 0.015, q.z) * smoothstep(1.0, 0.93, q.y));
  }`;

// map er fargen og relief er ruheten. deep er hvor ru den er, streaks er regnstriper, dust er støv på det som vender opp.
// lift er det minste lyset den får, til ting du må kunne se godt selv om de står i skyggen.
// bump er til ting uten eget bilde av ruheten: da leses den ut av fargen, og tallet er hvor dyp den er i meter.
// over er et bilde til som ligger i flekker oppå det første, slik grus ligger på asfalt.
export function surface({ map, relief = null, bump = 0, over = null, overRelief = null, ponds = 0, bright = 1.5, deep = 1, streaks = 0, dust = 0.3, wet = 0, copies = false, lift = 0, clear = 0, side = THREE.FrontSide }) {
  return new THREE.ShaderMaterial({
    uniforms: {
      ...air, uFine: shared.uFine, uRoom: room, uNoise: shared.uNoise, uMap: { value: map }, uRelief: { value: relief }, uOver: { value: over }, uOverRelief: { value: overRelief },
      uBright: { value: bright }, uDeep: { value: deep }, uStreaks: { value: streaks }, uDust: { value: dust }, uWet: { value: wet }, uLift: { value: lift },
    },
    defines: { ...(bump && { BUMP: bump.toFixed(4) }), ...(over && { OVER: 1 }), ...(ponds && { PONDS: ponds.toFixed(2) }), ...(copies && { COPIES: 1 }), ...(clear && { CLEAR: clear.toFixed(2) }) },
    side,
    vertexShader: /* glsl */`
      attribute vec3 tint; varying vec3 vN, vP, vTint; varying vec2 vUv;
      #ifdef COPIES
        attribute vec4 place, turn; attribute float tone;
        vec3 spin(vec3 p) { return p + 2.0 * cross(turn.xyz, cross(turn.xyz, p) + turn.w * p); }
      #endif
      void main() {
        #ifdef COPIES
          vP = spin(position * place.w) + place.xyz; vN = spin(normal); vTint = tint * tone; vUv = uv * place.w + place.xz * 0.37;
        #else
          vP = (modelMatrix * vec4(position, 1.0)).xyz; vN = mat3(modelMatrix) * normal; vTint = tint; vUv = uv;
        #endif
        gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uMap, uRelief, uOver, uOverRelief, uNoise; uniform float uLift, uBright, uDeep, uStreaks, uDust, uWet;
      varying vec3 vN, vP, vTint; varying vec2 vUv;
      ${DUSTY}
      ${LIT}
      ${RELIEF}
      void main() {
        vec3 n = normalize(vN);
        if (!gl_FrontFacing) n = -n;
        vec2 cloud = texture2D(uNoise, vP.xz * 0.031 + vP.y * vec2(0.043, 0.027)).rg;
        vec3 c = texture2D(uMap, vUv).rgb;
        #ifdef BUMP
          vec3 r = vec3(0.5, 0.5, 1.0), m = rough(uMap, vUv, greyOf(c), vP, n, BUMP);
        #else
          vec3 r = texture2D(uRelief, vUv).rgb;
        #endif
        #ifdef OVER
          vec2 other = vUv * 1.37 + 0.31;
          vec3 c2 = texture2D(uOver, other).rgb, r2 = texture2D(uOverRelief, other).rgb;
          float lies = smoothstep(-0.12, 0.12, cloud.r * 1.7 - 1.08 + (1.0 - min(vTint.r, 1.0)) * 1.5 + (dot(c2, vec3(0.33)) - dot(c, vec3(0.33))) * 0.6);
          c = mix(c, c2, lies); r = mix(r, r2, lies);
        #endif
        #ifndef BUMP
        // Hvilken vei bildet ligger på flaten, så ruheten heller riktig.
        vec3 px = dFdx(vP), py = dFdy(vP); vec2 ux = dFdx(vUv), uy = dFdy(vUv);
        float s = sign(ux.x * uy.y - uy.x * ux.y);
        vec3 T = s * (px * uy.y - py * ux.y), B = s * (py * ux.x - px * uy.x);
        float l = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-20));
        vec2 tilt = (r.rg * 2.0 - 1.0) * uDeep;
        vec3 m = normalize(n + (T * tilt.x + B * tilt.y) * l);
        #endif
        // Sot, regnstriper og støv.
        float up = max(n.y, 0.0), wall = 1.0 - abs(n.y);
        float run = texture2D(uNoise, vec2((vP.x + vP.z) * 0.21, vP.y * 0.017)).g;
        c *= vTint * uBright * (0.62 + 0.72 * cloud.g);
        c *= 1.0 - uStreaks * wall * smoothstep(0.42, 0.72, run);
        float grey = dot(c, vec3(0.35, 0.5, 0.15));
        float lies2 = uDust * clamp(up * (0.4 + cloud.r) + wall * exp(-max(vP.y, 0.0) * 1.1) * 0.8, 0.0, 1.0);
        c = mix(c, vec3(1.12, 0.96, 0.82) * (grey * 0.55 + 0.13), lies2);
        #ifdef PONDS
          // Regnvann i søkkene. Det dekker sprekkene, og kanten rundt er mørk og våt.
          float pond = pondAt(uNoise, vP.xz, PONDS - 0.05 * (greyOf(texture2D(uMap, vUv).rgb) - 0.3)) * smoothstep(0.93, 0.98, n.y);
          c *= 1.0 - 0.5 * pondAt(uNoise, vP.xz, PONDS + 0.05) * up;
          m = normalize(mix(m, vec3(0.0, 1.0, 0.0), pond)); r = mix(r, vec3(0.5, 0.5, 1.0), pond);
        #endif
        // Lyset: himmelen som når fram, sola som når fram, og litt som kastes tilbake fra bakken.
        vec2 lit = max(litAt(vP + n * 0.42), uLift);
        float hollow = r.b * r.b;
        vec3 round_ = normalize(vec3(uWay.x, 0.35, uWay.z));
        vec3 light = uSoft * (0.78 + 0.34 * m.y + 0.42 * dot(m, round_)) * (0.21 + 1.1 * lit.r) * hollow;
        vec3 sunny = uSunny * lit.g * max(dot(m, uWay), 0.0) * (0.5 + 0.5 * r.b);
        light += sunny + uSunny * 0.05 * lit.r * max(-m.y + 0.3, 0.0);
        light += uSunny * 0.032 * hollow * (0.7 + 0.3 * m.y); // støvet i lufta kaster litt varmt lys inn overalt, også i rommene
        light += uBolt * vec3(0.5, 0.6, 0.7) * lit.r;
        // Tak stopper lyset fra titanen. Lysrommet vet hvor det er tak.
        light += firesOn(vP, m) * (0.4 + 0.6 * r.b);
        light += titanOn(vP, m) * smoothstep(0.2, 0.5, lit.r) * (0.4 + 0.6 * r.b);
        c *= light;
        #ifdef PONDS
          if (pond > 0.0 && uFine > 0.0) {
            vec3 v = normalize(cameraPosition - vP);
            vec2 wrinkle = texture2D(uNoise, vP.xz * 0.5 + uTime * vec2(0.03, 0.021)).rg - 0.5;
            vec3 way = reflect(-v, normalize(vec3(wrinkle.x * 0.07, 1.0, wrinkle.y * 0.07))); way.y = max(way.y, 0.02); way = normalize(way);
            // Lysrommet vet hvor det står hus. Treffer speilstrålen et, er det huset du ser og ikke himmelen.
            float free = smoothstep(0.1, 0.6, litAt(vP + way * 3.5).r) * smoothstep(0.1, 0.6, litAt(vP + way * 9.0).r) * smoothstep(0.1, 0.6, litAt(vP + way * 17.0).r);
            c = mix(c, mirrored(uNoise, vP, way, 0.22 + 0.78 * free) * 1.15, pond * (0.08 + 0.92 * pow(1.0 - max(v.y, 0.0), 3.5)) * 0.92);
          }
        #endif
        c += uWet * (uSunny * lit.g + uSoft * lit.r) * pow(max(dot(reflect(-uWay, m), normalize(cameraPosition - vP)), 0.0), 14.0) * 0.5;
        #ifdef CLEAR // det som er svært langt unna, beholder noe av formen gjennom disen
          c = mix(throughAir(c, vP), c, CLEAR * smoothstep(-1.0, 7.0, vP.y));
        #else
          c = throughAir(c, vP);
        #endif
        gl_FragColor = vec4(tone(c), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}
