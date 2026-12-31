// Sjøen utenfor stranden, i stormen og rundt øya. Bølgene og skummet står i bolger.js, og den store bølgen står i brott.js.
import * as THREE from 'three';
import { DUSTY, air } from './ruinlys.js';
import { shared } from './flater.js';
import { FOAM, SWELL, WATER, swellHeight } from './bolger.js';

export const LEVEL = -0.32;   // vannflaten, i meter

export const wild = { value: 0.07 };                     // 0.07 er rolig sjø, og 1 er full storm
export const wet = { value: 0 };                         // hvor mye det regner på vannet, fra 0 til 1
export const blow = { value: 0 };                        // hvor hardt vinden river i sjøen, fra 0 til 1. Bare i stormen
export const boat = { value: new THREE.Vector4(0, 0, 0, 0) }; // x, z, og hvor mye sjøen er dempet rundt båten, og hvor mye skum den drar med seg
export const beast = { value: new THREE.Vector4(0, 0, 0, 1) }; // blekkspruten: x, z, hvor mye av den som er oppe, og hvor bred den er i vannet
export const hull = { value: new THREE.Matrix4() };      // fra verden til båten, så det ikke er vann inne i den

// Tsunamien: z der den er høyest, høyden, hvor langt foran toppen foten er, og x midt på den. Høyde 0 er ingen.
export const wall = { value: new THREE.Vector4(0, 0, 1, 0) };
// Bølgen bøyer seg rundt deg på sidene. Svarer med hvor mye nærmere den er der.
export const BEND = 'float bendAt(float x) { float a = (x - uWall.w) / 150.0; return 62.0 * a * a / (1.0 + 0.35 * abs(a)); }';

const smooth = THREE.MathUtils.smoothstep;

// Rett rundt båten er bølgene lave. Da ser du fjellene av vann, men magen din slipper dem.
// Den lengste bølgen løfter deg opp og ned hvert sjuende sekund, og det er nettopp den takten man blir sjøsyk av. Den dempes derfor mest, og over et større stykke.
// Tallene er hvor mye som er igjen ved båten, hvor langt unna i meter den begynner og er oppe i full høyde, og hvor høy den er der ute: den lengste, og så de andre.
const HEAVE = [0.1, 8, 64, 1.4];
const CHOP = [0.2, 5, 24, 1];
const eased = ([left, from, to, top]) => `${left.toFixed(2)} + ${(top - left).toFixed(2)} * smoothstep(${from.toFixed(1)}, ${to.toFixed(1)}, off)`;
export const SOOTHE = `vec2 calmAt(vec2 p, vec4 boat) { if (boat.z <= 0.0) return vec2(1.0); float off = length((p - boat.xy) * vec2(1.0, 0.75)); return vec2(${eased(HEAVE)}, ${eased(CHOP)}); }`;

// some er hvor mange av bølgene som skal være med, regnet fra den lengste.
export function heightAt(x, z, some, time = air.uTime.value) {
  const b = boat.value;
  const off = Math.hypot(x - b.x, (z - b.y) * 0.75);
  const calm = [HEAVE, CHOP].map(([left, from, to, top]) => (b.z ? left + (top - left) * smooth(off, from, to) : 1));
  return LEVEL + swellHeight(x, z, time, calm, wild.value, some);
}

// Det skal ikke være vann inne i båten.
export const HOLE = `
  uniform mat4 uHull;
  bool inBoat(vec3 p) {
    vec3 l = (uHull * vec4(p, 1.0)).xyz;
    return l.y > -0.5 && l.y < 1.6 && l.z < 2.4 && l.z > -2.95 && abs(l.x) < 0.99 * sqrt(max(0.0, 1.0 - pow(max(0.0, -l.z - 0.1) / 2.8, 2.4)));
  }`;

// Ringene regnet lager i vannflaten nær deg. xy er hellingen, og z er den lyse kanten.
const RINGS = `
  uniform float uRain, uFine;
  vec3 rings(vec2 q) {
    vec3 sum = vec3(0.0);
    for (int i = 0; i < 2; i++) {
      vec2 g = q * (i == 0 ? 2.3 : 3.4) + float(i) * 17.3, id = floor(g);
      vec3 h = fract(sin(vec3(dot(id, vec2(127.1, 311.7)), dot(id, vec2(269.5, 183.3)), dot(id, vec2(419.2, 371.9)))) * 43758.5453);
      float t = fract(uTime * (0.8 + 0.4 * h.z) + h.x);
      vec2 to = fract(g) - 0.5 - (h.yz - 0.5) * 0.3;
      float r = length(to), k = (r - t * 0.24) / 0.028;
      float ring = exp(-k * k) * (1.0 - t) * step(h.y, uRain * 0.6);
      sum += vec3(to / max(r, 0.01) * k * ring, ring);
    }
    return sum;
  }`;

export class Sea {
  // depth er hvor dypt det er ved p, i meter, skrevet i GLSL. Der det er grunt, ser du bunnen, og bølgene legger skum langs kanten.
  // shore er hvor dypt det er der bølgene begynner å bli lave inn mot land, så sjøen ikke skyller over hele stranden. 0 er ingen strand.
  // ends er z der det ikke er mer sjø. I ruinbyen er det muren, ellers ligger vannet som et tak over den tørre kanalen bak den. 0 er ingen grense.
  constructor(noise, { depth = '50.0', shore = 0, ends = 0 } = {}) {
    const [rings, sides] = [104, 132];
    const position = [];
    const index = [];
    for (let j = 0; j <= rings; j++) for (let i = 0; i <= sides; i++) {
      const r = 0.42 * j + 520 * (j / rings) ** 3.6;
      const a = (i / sides) * Math.PI * 2;
      position.push(Math.cos(a) * r, 0, Math.sin(a) * r);
      if (j < rings && i < sides) { const k = j * (sides + 1) + i; index.push(k, k + 1, k + sides + 1, k + 1, k + sides + 2, k + sides + 1); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    g.setIndex(index);
    this.uniforms = { ...air, ...FOAM, uNoise: noise, uWild: wild, uRain: wet, uBlow: blow, uFine: shared.uFine, uBoat: boat, uHull: hull, uWall: wall, uBeast: beast, uAt: { value: new THREE.Vector2() } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, side: THREE.DoubleSide,
      vertexShader: /* glsl */`
        uniform float uTime, uWild; uniform vec4 uBoat; uniform vec2 uAt; varying vec3 vP; varying vec2 vSlope, vFlat; varying vec3 vFoam;
        ${SWELL}
        ${SOOTHE}
        void main() {
          vec2 p = position.xz + uAt;
          Swell s = swellAt(p, uTime, calmAt(p, uBoat), length(position.xz), uWild);
          vFlat = p; vSlope = s.slope / max(1.0 - s.fold, 0.3); vFoam = vec3(s.fold, s.trail, s.crest);
          vP = vec3(p.x, ${LEVEL.toFixed(2)}, p.y);
          ${shore ? `float near = 1.0 - smoothstep(0.0, ${shore.toFixed(1)}, ${depth}); s.move *= 1.0 - 0.88 * near; vSlope *= 1.0 - 0.7 * near; vFoam *= 1.0 - near;` : ''}
          vP += s.move;
          gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
        }`,
      fragmentShader: /* glsl */`
        uniform sampler2D uNoise; uniform float uWild, uBlow; uniform vec4 uBoat, uWall, uBeast; varying vec3 vP; varying vec2 vSlope, vFlat; varying vec3 vFoam;
        ${DUSTY}
        ${WATER}
        ${HOLE}
        ${BEND}
        ${RINGS}
        void main() {
          ${ends ? `if (vP.z > ${ends.toFixed(1)}) discard;` : ''}
          if (uBoat.z > 0.0 && inBoat(vP)) discard;
          float before = 100.0;
          if (uWall.y > 0.0) { before = vP.z - uWall.x - uWall.z - bendAt(vP.x); if (before < -5.0) discard; } // der tar den store bølgen over
          float d = distance(vP, cameraPosition);
          vec2 ripple = ripples(vFlat, d) * (0.4 + 0.75 * uWild);
          float splash = 0.0;
          if (uRain * uFine > 0.0 && d < 13.0) { vec3 drop = rings(vFlat) * smoothstep(13.0, 4.0, d) * uFine; ripple -= drop.xy * 0.55; splash = drop.z; }
          vec3 n = normalize(vec3(-vSlope.x - ripple.x, 1.0, -vSlope.y - ripple.y));
          vec3 v = normalize(cameraPosition - vP);
          float patches = texture2D(uNoise, vFlat * 0.011 + uTime * 0.004).r;
          // Skummet kommer der bølgen folder seg, og blir liggende i striper bak den.
          float cover = smoothstep(0.24, 0.62, vFoam.x) * 0.85 + smoothstep(0.1, 0.55, vFoam.y) * 0.5 + uWild * (0.42 * smoothstep(0.42, 0.7, patches) + 0.08);
          float hull = length((vP.xz - uBoat.xy) * vec2(1.0, 0.48));
          cover += uBoat.z * uBoat.w * smoothstep(3.0, 1.1, hull) * 0.75;
          // Kjølvannet: to striper som sprer seg, og hvitt skum fra propellen.
          vec2 wake = vP.xz - uBoat.xy;
          float spread = abs(abs(wake.x) - 0.7 - wake.y * 0.2) / (0.5 + wake.y * 0.05);
          cover += uBoat.z * uBoat.w * step(0.0, wake.y) * exp(-max(wake.y, 0.0) * 0.045) * (0.6 * smoothstep(1.0, 0.0, spread) + 0.75 * smoothstep(0.9 + wake.y * 0.05, 0.0, abs(wake.x)));
          cover += smoothstep(26.0, 0.0, before) * 0.55; // vannet koker foran foten av den store
          // I storm er sjøen hvit: hver topp brekker, og vinden drar skummet ut i lange striper.
          vec2 q = vFlat, blown = vec2(dot(vP.xz, vec2(0.55, 0.835)), dot(vP.xz, vec2(-0.835, 0.55)));
          float streaks = 0.0;
          if (uBlow > 0.0) {
            cover += uBlow * (0.62 * smoothstep(0.1, 0.5, vFoam.x) + 0.38 * smoothstep(0.05, 0.4, vFoam.y));
            float bend = 0.9 * patches;
            float wide = texture2D(uFoam, vec2(blown.x * 0.012 - uTime * 0.02, (blown.y + bend * 5.0) * 0.105)).r, thin = texture2D(uFoam, vec2(blown.x * 0.03 - uTime * 0.05, (blown.y + bend * 3.0) * 0.37)).r;
            streaks = uBlow * smoothstep(0.39, 0.7, wide * 0.62 + thin * 0.5 + 0.22 * (patches - 0.5)) * (0.4 + 0.6 * smoothstep(-0.1, 0.35, vFoam.x));
            // Tett på er stripene hull og bobler, ikke strøk.
            float holes = texture2D(uFoam, q * 0.31 + 0.13).r * 0.6 + texture2D(uFoam, q * 0.83).r * 0.4;
            streaks *= mix(0.4, 1.0, smoothstep(8.0, 45.0, d)) * mix(smoothstep(0.26, 0.5, holes), 1.0, smoothstep(6.0, 40.0, d));
          }
          float deep = max(${depth}, 0.0), clear = 1.0;
          if (deep < 6.0) {
            // Bølgene legger seg innover i tynne render, og under dem ser du sanden.
            float run = deep * 1.5 + uTime * 0.16 + 0.6 * texture2D(uNoise, vP.xz * 0.03).g;
            float line = fract(run);
            cover += smoothstep(1.5, 0.1, deep) * smoothstep(0.55, 1.0, line) * smoothstep(1.0, 0.97, line) * 0.75 + smoothstep(0.07, 0.0, deep) * 0.3;
            clear = 1.0 - exp(-deep * 2.3);
          }
          if (uBlow > 0.0 && d < 60.0) {
            // Mellom toppene ligger skummet igjen som et nett av tynne, hvite årer.
            vec2 bent = q + 1.6 * (texture2D(uNoise, q * 0.09).rg - 0.5);
            float one = abs(texture2D(uNoise, bent * 0.13 + uTime * 0.002).r - 0.5), two = abs(texture2D(uNoise, bent * 0.29 + 0.4 - uTime * 0.003).g - 0.5);
            float wide_ = 0.016 + 0.0009 * d;
            float veins = max(smoothstep(wide_, 0.0, one), 0.8 * smoothstep(wide_ * 1.3, 0.0, two)) + 0.35 * smoothstep(wide_ * 5.0, 0.0, one) * smoothstep(0.4, 0.7, texture2D(uFoam, q * 0.5).r);
            streaks = max(streaks, uBlow * veins * smoothstep(0.12, 0.42, patches + 0.35 * vFoam.x) * smoothstep(60.0, 30.0, d) * 0.9);
          }
          float foam = max(lace(q, min(cover, 1.0)) * 0.94, streaks * 0.92 * clear);
          // Der blekkspruten står, koker sjøen hvit, og noe lyser grønt nede i vannet rundt den.
          float lair = 0.0;
          if (uBeast.z > 0.0) {
            vec2 to = vP.xz - uBeast.xy; float off = length(to) / uBeast.w, spin = atan(to.y, to.x);
            float boil = texture2D(uFoam, vec2(spin * 1.9 + 0.35 * off, off * 1.3 - uTime * 0.09)).r * 0.55 + texture2D(uFoam, vP.xz * 0.035 + uTime * 0.03).r * 0.5;
            foam = max(foam, uBeast.z * smoothstep(0.1 + 0.42 * smoothstep(0.6, 2.4, off), 0.75, boil) * smoothstep(2.6, 0.9, off) * 0.96);
            lair = uBeast.z * exp(-off * off * 0.32);
          }
          vec3 c = seaColour(n, v, foam, smoothstep(0.1, 2.6, vFoam.z) * 0.9 + (1.0 - clear) * 0.7);
          c *= mix(1.0, 0.62 + 1.75 * foam, uBlow); // skummet er det lyseste i bildet når alt annet er mørkt
          c += vec3(0.02, 0.10, 0.095) * lair * (0.35 + 0.9 * smoothstep(-0.1, 0.4, vFoam.x) + 0.5 * patches) * (1.0 - 0.45 * foam) * (0.85 + 0.15 * sin(uTime * 0.8));
          c += (uSoft * 0.2 + uSunny * 0.05) * splash * (1.0 - foam);
          float f = pow(1.0 - max(dot(n, v), 0.0), 4.0);
          // Havrøyk: vannstøv som jager over flaten i kast og gjør den melkehvit lenger ute.
          if (uBlow > 0.0) {
            float gusts = texture2D(uNoise, vec2(blown.x * 0.007 - uTime * 0.11, blown.y * 0.028)).r * 0.6 + texture2D(uNoise, vec2(blown.x * 0.022 - uTime * 0.3, blown.y * 0.09)).g * 0.4;
            c = mix(c, uSoft * 1.15 + uSunny * 0.24 + uBolt * 0.3, uBlow * smoothstep(0.4, 0.68, gusts) * smoothstep(12.0, 60.0, d) * 0.4);
          }
          gl_FragColor = vec4(tone(throughAir(c, vP)), max(mix(0.16, 0.99, clear), max(foam, f)));
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
  }

  update(x, z) { this.uniforms.uAt.value.set(Math.round(x / 2) * 2, Math.round(z / 2) * 2); }
}
