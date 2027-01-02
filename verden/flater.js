// Utseendet på alt i verdenen: vegger, vann, ild, røyk og lamper.
// Lyset ligger ferdig i hvert hjørne av hver flate (se lys.js), så skjermkortet har lite å regne på.
import * as THREE from 'three';
import { RICH } from './svake.js';
import { HEIGHT, SIZE, CELL } from './bane.js';

const WORLD = SIZE * CELL;

// Lyset fra ilden på sanden i arenaen, slik det ligger i bildet fra ildskygger.js: tønnene, hvor mye av all ilden som slipper fram, og munnen i masken med og uten gitter.
export const HEARTH = /* glsl */`uniform float uMouth;
        vec3 hearthlight(vec4 h) {
          float pool = h.r * h.r, gape = mix(h.b, h.a, uMouth); gape *= gape;
          return (vec3(1.0, 0.56, 0.26) * pool * 0.5 / (1.0 + 0.6 * pool) + vec3(1.0, 0.48, 0.18) * 1.35 * gape) * uLevels.w * uRich;
        }`;
// Felles tall som alle flatene leser. Endres ett sted, og gjelder overalt.
export const shared = {
  uTime: { value: 0 },
  uStand: { value: new THREE.Vector3() }, // der du har stått det siste sekundet, se portalene i portaler.js
  uLevels: { value: new THREE.Vector4(1, 1, 1, 1) }, // styrken på fast lys, flimmer A, flimmer B og ild
  uAmbient: { value: new THREE.Color() },
  uGain: { value: 1 },
  uBlast: { value: new THREE.Vector4() }, // lyset fra en eksplosjon: sted og styrke, se brak.js
  uFog: { value: 0 },
  uFogColour: { value: new THREE.Color() },
  uNoise: { value: null },
  uLamps: { value: null },
  uGleam: { value: null }, // lampene igjen, men utvisket, til gulv som er litt blanke
  uTracks: { value: null }, // sporene i sanden på arenaen, se sand.js, og hvor i verden bildet ligger
  uTracksAt: { value: new THREE.Vector3(0, 0, 1) },
  uBowls: { value: Array.from({ length: 8 }, () => new THREE.Vector3(0, -99, 0)) }, // ildfatene rundt sanden
  uSpots: { value: [new THREE.Vector4(0, 0, 1, 0), new THREE.Vector4(0, 0, 1, 0)] }, // lyskasterne i arenaen: sted, radius og styrke, se lyskaster.js
  uBroken: { value: Array.from({ length: 6 }, () => new THREE.Vector3(0, 0, 0)) }, // lampene du har knust: sted, og hvor mørkt det er blitt fra 0 til 1, se lampeknus.js
  uPools: { value: null }, // hvor det er vann, ei rute i hvert punkt
  // Dag og natt ute, se dogn.js: hvor lyst det er, hvor langt ned sola har gått, og hva det bakte lyset ute ganges med.
  uDay: { value: 0 },
  uLow: { value: 1 },
  uDaylight: { value: new THREE.Vector3(1, 1, 1) },
  uShade: { value: new THREE.Vector3(1, 1, 1) }, // fargen det mørke i bildet får på denne banen
  uGrade: { value: new THREE.Vector3(1, 1, 1) }, // og det lyse
  uFine: { value: 1 }, // 0 slår av relieffet når brillene ikke rekker det, se skarphet.js
  uRich: { value: 0 }, // 1 når det ekstra til Quest 3 er på, se svake.js og skarphet.js
  uCast: { value: null }, // skyggene på sanden i arenaen, se kastskygge.js: ilden, de to lyskasterne og contact shadows
  uHearth: { value: null }, // lyset fra ilden på sanden i arenaen med faste skygger, se ildskygger.js
  uOmen: { value: new THREE.Vector4(1, 1, 1, 0) }, // fargen på månen over The Colosseum når en boss er løs, og hvor mye av den, se maaner.js
  uOmenMoon: { value: new THREE.Vector4(1, 0, 0, 0) }, // hvor stor månen er, hvor formørket, og glimtet når bossen kommer
  uMoonlight: { value: new THREE.Vector4(0, 1, 0, 0) }, // veien mot månen og hvor sterkt den lyser på figurene, se figur.js
  uBlaze: { value: new THREE.Vector4(0, 0, 0, 0) }, // ilden i munnen på masken, og hvor sterk den er
  uMouth: { value: 0 }, // hvor høyt gitteret i munnen på masken er heist
  uFires: { value: Array.from({ length: 14 }, () => new THREE.Vector4()) }, // det som speiler seg i vannet i arenaen: åtte ildfat, fire ildkar og to lyskastere. w er styrken
  uAround: { value: null }, // det du har rundt deg, som metall speiler, se gjenskinn.js. Det gamle bildet går over i det nye
  uAroundOld: { value: null },
  uAroundFade: { value: 1 },
  uAroundOn: { value: 0 },
  uGround: { value: null }, // bakken på gressbanen: høyde, sti, gress og lys, se eng.js
  uHead: { value: new THREE.Vector3() }, // der hodet ditt er. Kameraet er litt ulikt for hvert øye
  uPush: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) }, // kropper og hender som skyver gresset til side: sted og radius
  uSunMap: { value: null }, // skyggene fra sola på gresset, se sol.js
  uSunView: { value: new THREE.Matrix4() },
  uSunWay: { value: new THREE.Vector3(0.2, 0.45, 0.87) }, // veien mot sola
  uSunOn: { value: 0 },
  uMoon: { value: 0 }, // 1 der månen skinner på vannet
  uDeep: { value: 0 }, // 1 når du er under vann på havbanen, og ser månelyset gjennom vannet
  // Stemningen på banen, se stemning.js. Alt er av når tallene er null.
  uDrift: { value: new THREE.Vector4() },    // disen langs gulvet: farge, og hvor tett den er
  uDriftAt: { value: new THREE.Vector4(0, 0.5, 0, 0) }, // hvor gulvet er, hvor høyt disen står, og veien den driver
  uBeyond: { value: new THREE.Vector4() },     // fargen på det som er langt unna, og hvor mye av den
  uBeyondAt: { value: new THREE.Vector2(6, 26) }, // hvor den begynner, og hvor den er på det meste
  uVivid: { value: 0 },                     // sterkere farger over null, og blekere under
  uPunch: { value: 0 },                     // hvor mye mørkere det blir mellom lampene
  uToneLow: { value: new THREE.Vector3() }, // det mørke og det lyse i bildet på banene ute, i tillegg til 1
  uToneHigh: { value: new THREE.Vector3() },
  uHouses: { value: Array.from({ length: RICH ? 10 : 8 }, () => new THREE.Vector4()) }, // midten og halve bredden av hvert hus. De er malt i hver sin farge om dagen
};

// Mykt støybilde uten skjøter. Brukes til skitt, bølger, flammer og røyk.
export function makeNoise(size = 256) {
  const data = new Uint8Array(size * size * 4);
  for (let channel = 0; channel < 4; channel++) {
    const sum = new Float32Array(size * size);
    for (let octave = 0, cells = 4, weight = 1; octave < 5; octave++, cells *= 2, weight *= 0.55) {
      const grid = Float32Array.from({ length: cells * cells }, () => Math.random() - 0.5);
      for (let y = 0; y < size; y++) {
        const fy = (y / size) * cells;
        const y0 = Math.floor(fy);
        const ty = (fy - y0) ** 2 * (3 - 2 * (fy - y0));
        for (let x = 0; x < size; x++) {
          const fx = (x / size) * cells;
          const x0 = Math.floor(fx);
          const tx = (fx - x0) ** 2 * (3 - 2 * (fx - x0));
          const at = (i, j) => grid[((y0 + j) % cells) * cells + ((x0 + i) % cells)];
          const top = at(0, 0) + (at(1, 0) - at(0, 0)) * tx;
          const bottom = at(0, 1) + (at(1, 1) - at(0, 1)) * tx;
          sum[y * size + x] += (top + (bottom - top) * ty) * weight;
        }
      }
    }
    for (let i = 0; i < sum.length; i++) data[i * 4 + channel] = Math.max(0, Math.min(255, 127.5 + sum[i] * 190));
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

// Lampene du har knust. lightLeft er hvor mye lys som er igjen på et sted, og lampOn om en bestemt lampe fortsatt lyser.
export const BROKEN = /* glsl */`
  uniform vec3 uBroken[6];
  float lightLeft(vec2 at) {
    float left = 1.0;
    for (int i = 0; i < 6 && uBroken[i].z > 0.0; i++) left *= 1.0 - 0.8 * uBroken[i].z * smoothstep(5.2, 1.0, distance(at, uBroken[i].xy));
    return left;
  }
  float lampOn(vec2 at) {
    float on = 1.0;
    for (int i = 0; i < 6 && uBroken[i].z > 0.0; i++) if (distance(at, uBroken[i].xy) < 0.95) on *= 1.0 - uBroken[i].z;
    return on;
  }`;

const LIT_VERTEX = /* glsl */`
  attribute vec3 lightS, lightA, lightB;
  attribute vec2 lightF; // ild og hjørneskygge
  uniform vec4 uLevels;
  uniform float uGain, uPunch;
  uniform vec3 uAmbient, uDaylight;
  vec3 bakedLight() {
    #ifdef OUTDOORS
      vec3 steady = lightS * uDaylight;
    #else
      vec3 steady = lightS;
    #endif
    vec3 l = steady * uLevels.x + lightA * uLevels.y + lightB * uLevels.z + vec3(1.0, 0.42, 0.1) * lightF.x * uLevels.w;
    float most = max(l.r, max(l.g, l.b)) * uGain;
    l *= 1.0 + uPunch * (1.9 * smoothstep(0.02, 0.55, most) - 0.7); // lyset samler seg under lampene
    return (l * uGain + uAmbient) * lightF.y;
  }`;

// Omtrent som film (ACES): litt mørkere skygger, mer trykk i midten, og sterkt lys som går mot hvitt i stedet for å flate ut.
// Kurven er mykere nederst enn på film, for spillet er mørkt, og man må se hvor man går.
export const FILM = /* glsl */`
  vec3 film(vec3 c) {
    c = max(c, 0.0);
    c += 0.12 * max(max(c.r, max(c.g, c.b)) - 1.0, 0.0);
    return c * (1.92 * c + 0.89) / (c * (1.907 * c + 1.012) + 1.0);
  }`;

// Det en blank flate speiler i retningen r. rough er hvor matt den er, fra 0 til 1.
export const AROUND = /* glsl */`
  uniform samplerCube uAround, uAroundOld;
  uniform float uAroundFade, uAroundOn;
  vec3 around(vec3 r, float rough) {
    float blur = rough * 5.0;
    vec3 c = pow(mix(textureLod(uAroundOld, r, blur).rgb, textureLod(uAround, r, blur).rgb, uAroundFade), vec3(2.2));
    float most = max(c.r, max(c.g, c.b));
    return c * (1.0 + 5.0 * most * most) * uAroundOn; // lampene er mye sterkere enn bildet kan vise
  }`;
export const AROUND_UNIFORMS = { uAround: shared.uAround, uAroundOld: shared.uAroundOld, uAroundFade: shared.uAroundFade, uAroundOn: shared.uAroundOn };

// Når sola fram hit? 1 er ja og 0 er nei. n er veien ut fra flaten.
export const SUN = /* glsl */`
  uniform highp sampler2DShadow uSunMap; uniform mat4 uSunView; uniform vec3 uSunWay; uniform float uSunOn;
  float sunlit(vec3 p, vec3 n) {
    if (uSunOn < 0.5) return 1.0;
    vec3 q = (uSunView * vec4(p + n * 0.07, 1.0)).xyz;
    if (min(q.x, q.y) < 0.0 || max(q.x, max(q.y, q.z)) > 1.0) return 1.0;
    float s = 0.0;
    for (int i = 0; i < 4; i++) s += texture(uSunMap, q + vec3(float(i & 1) - 0.5, float(i >> 1) - 0.5, 0.0) * vec3(0.0011, 0.0011, 0.0));
    return s * 0.25;
  }`;

// Dis og avstand, det siste som skjer med en flate før fargene. light er lyset der flaten er, så disen ikke lyser i mørket.
export const SETTLE = /* glsl */`
  uniform vec4 uDrift, uDriftAt, uBeyond; uniform vec2 uBeyondAt; uniform float uVivid;
  vec3 settle(vec3 c, vec3 p, vec3 light) {
    if (uDrift.w + uBeyond.w <= 0.0) return c;
    vec3 to = p - cameraPosition; float d = length(to);
    c = mix(c, uBeyond.rgb * light, uBeyond.w * smoothstep(uBeyondAt.x, uBeyondAt.y, d) * smoothstep(5.0 * uBeyondAt.y, 2.0 * uBeyondAt.y, d)); // helt ute tar himmelen over
    if (uDrift.w <= 0.0) return c;
    // Disen er tettest nederst. Dette er summen av den hele veien fra øyet og bort til flaten.
    float eye = max(cameraPosition.y - uDriftAt.x, 0.0) / uDriftAt.y, end = max(p.y - uDriftAt.x, 0.0) / uDriftAt.y, rise = end - eye;
    float sum = abs(rise) < 0.02 ? exp(-eye) : (exp(-eye) - exp(-end)) / rise;
    vec2 q = p.xz * 0.55 - uDriftAt.zw * uTime; // nede i en grøft er den jevn, ellers blir det striper på veggene
    float drift = 1.0 + 0.45 * smoothstep(-1.2, -0.3, p.y - uDriftAt.x) * sin(q.x + 1.7 * sin(q.y * 0.6)) * sin(q.y * 1.3 + 1.1 * sin(q.x * 0.7));
    return mix(c, uDrift.rgb * (light + 0.035), (1.0 - exp(-uDrift.w * d * sum * drift)) * smoothstep(240.0, 70.0, d));
  }
  vec3 vivid(vec3 c) { return max(mix(vec3(dot(c, vec3(0.3, 0.56, 0.14))), c, 1.0 + uVivid), 0.0); }`;

export const FINISH = /* glsl */`
  ${FILM}
  uniform float uFog, uTime;
  uniform vec3 uFogColour, uShade, uGrade;
  float fogAmount(float d) { return 1.0 - exp(-pow(d * uFog, 1.35)); }
  uniform float uDeep;
  // Fargen på vannet den veien du ser: lyst mot månen og flaten, og svart nedover. Alt langt unna går i ett med det, så du ser omrisset av det som er foran.
  vec3 waterAt(vec3 way) {
    float up = way.y * 0.5 + 0.5, down = clamp(-cameraPosition.y / 14.0, 0.0, 1.0);
    vec3 c = mix(vec3(0.003, 0.012, 0.034), vec3(0.01, 0.1, 0.125), pow(up, 2.2) * (1.0 - 0.35 * down)); // dypblått ned og grønnblått opp
    c += vec3(0.05, 0.19, 0.2) * pow(max(dot(way, normalize(vec3(0.33, 0.62, -0.86))), 0.0), 5.0) * (1.0 - 0.4 * down);
    // Månestrålene står som en vifte ned fra flaten.
    vec3 moon_ = normalize(vec3(0.33, 0.62, -0.86)), side_ = normalize(cross(moon_, vec3(0.0, 1.0, 0.0)));
    float turn_ = atan(dot(way, side_), dot(way, cross(side_, moon_))), rays_ = sin(turn_ * 13.0 + uTime * 0.11) * sin(turn_ * 31.0 - uTime * 0.17) + 0.6 * sin(turn_ * 7.0 - uTime * 0.05);
    c *= 1.0 + 0.3 * rays_ * smoothstep(-0.1, 0.75, dot(way, moon_)) * smoothstep(1.0, 0.93, dot(way, moon_));
    return c * uDeep;
  }
  vec3 inSea(vec3 c, vec3 p) {
    if (uDeep <= 0.0) return c;
    vec3 to = p - cameraPosition; float d = length(to);
    return c + waterAt(to / max(d, 0.01)) * (1.0 - exp(-pow(d * 0.05, 1.35)));
  }
  ${SETTLE}
  vec3 finish(vec3 c) {
    c = film(c);
    c = vivid(c * mix(uShade, uGrade, smoothstep(0.0, 0.3, dot(c, vec3(0.33)))));
    // Litt korn, så mørke flater ikke får synlige striper.
    float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    return max(c + (grain - 0.5) * c * 0.02 + (grain - 0.5) / 2000.0, 0.0);
  }
  // For flater som står i rommet: p er stedet, og light er lyset som faller på den.
  uniform vec4 uBlast;
  vec3 finish(vec3 c, vec3 p, vec3 light) {
    if (uBlast.w > 0.0) { vec3 to = p - uBlast.xyz; c = (c * (1.0 + 2.5 * uBlast.w / (1.0 + 0.5 * dot(to, to))) + dot(c, vec3(0.5)) / (light + 0.35) * vec3(1.0, 0.45, 0.14) * uBlast.w / (1.0 + 0.16 * dot(to, to))); }
    return finish(settle(c, p, 0.02 + min(light, 1.6)));
  }`;

// Skyggene fra skyene, som driver over gresset om dagen.
export const CLOUDS = /* glsl */`
  #define CLOUDS(at) ((at) * 0.011 + uTime * vec2(0.0035, 0.002))
  float cloudShade(float puff) { return 0.7 + 0.5 * smoothstep(0.36, 0.62, puff); }`;

const LAMPS = '0.8'; // hvor sterkt lyset fra Blender er mot lyset i lys.js

// Vegger, gulv og tak. baked er to bilder med ferdig lys, se gulerom.js. Uten dem ligger lyset i hjørnene.
export function surface(map, { trim = null, dirt = 1, bright = 1, lit = 0, outdoors = false, paint = false, sea = false, house = false, relief = 0, shine = 0, gloss = 0, finer = false, baked = null, tinted = false, damp = 0, tint = null, sand = false, crown = 0, ponds = 0, polish = false, shaded = false, ...rest } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { ...shared, uMap: { value: map }, uTrim: { value: new THREE.Color(trim ?? 0) }, uDirt: { value: dirt }, uBright: { value: bright }, uLit: { value: lit }, uRelief: { value: relief }, uShine: { value: shine }, uGloss: { value: gloss }, ...(baked && { uBaked: { value: baked[0] }, uBlink: { value: baked[1] } }) },
    defines: { DAMP: damp, ...(gloss && ponds && { PONDS: ponds.toFixed(2) }), ...(polish && { POLISH: '' }), ...(crown && { CROWN: crown.toFixed(2) }), ...(sand && { DUNES: '' }), ...(tint && { TINT: `vec3(${tint.map((c) => c.toFixed(2))})` }), ...(baked && { BAKED: '' }), ...(shaded && { SHADED: '' }), ...(tinted && { TINTED: '' }), ...(finer && { FINER: '' }), ...(gloss && { GLOSS: '' }), ...(!sea && !outdoors && { INSIDE: '' }), ...(relief && { RELIEF: '' }), ...(trim && { TRIM: '' }), ...(lit && { LIT: '' }), ...(outdoors && { OUTDOORS: '' }), ...(sea && { SEA: '' }), ...(house && { HOUSE: '' }), PAINT: paint || 0 },
    vertexShader: /* glsl */`
      #ifdef BAKED
        attribute vec2 uv1;
        varying vec2 vSpot; varying vec3 vWorld;
        #ifdef SHADED // mørkere i kroker og på undersider, se labyrintformer.js
          attribute float shade; varying float vShade;
        #endif
        #ifdef TINTED
          attribute vec3 tintA, tintB; varying vec3 vTintA, vTintB;
        #endif
      #else
        ${LIT_VERTEX}
        varying vec3 vLight, vWorld;
      #endif
      varying vec2 vUv;
      #if PAINT > 0
        varying vec3 vPaint;
      #endif
      #ifdef INSIDE
        uniform sampler2D uPools; varying float vPool;
      #endif
      void main() {
        vUv = uv;
        #ifdef BAKED
          vSpot = uv1;
          #ifdef SHADED
            vShade = shade;
          #endif
          #ifdef TINTED
            vTintA = tintA; vTintB = tintB;
          #endif
        #else
          vLight = bakedLight();
        #endif
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz;
        #ifdef INSIDE
          vPool = textureLod(uPools, w.xz / ${WORLD.toFixed(1)}, 0.0).r;
        #endif
        #if PAINT == 2
          vPaint = vec3(4.2, 0.9, 0.5);
        #endif
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uMap, uNoise;
      #if defined(OUTDOORS) && PAINT == 0
        uniform sampler2D uGround;
      #endif
      uniform vec3 uTrim;
      uniform float uDirt, uBright, uLit;
      #ifdef RELIEF
        uniform float uRelief, uShine;
        uniform float uFine;
        float height(vec2 at, float blur) { return dot(textureLod(uMap, at, blur).rgb, vec3(0.33)); }
      #endif
      ${CLOUDS}
      #define SUNWARD vec3(0.216, 0.2, 0.956)
      #if PAINT > 0 || defined(OUTDOORS) || defined(HOUSE)
        uniform float uDay, uLow;
        ${SUN}
      #endif
      #if PAINT > 0
        varying vec3 vPaint;
        uniform vec4 uHouses[${RICH ? 10 : 8}]; // midten og halve bredden
      #endif
      #ifdef DUNES
        uniform sampler2D uTracks; uniform vec3 uTracksAt, uBowls[8]; uniform vec4 uSpots[2];
        uniform sampler2D uCast, uHearth; uniform float uRich; uniform vec4 uLevels;
        ${HEARTH}
        // Høyden på sporene: det som er skjøvet opp, minus det som er trykket ned.
        float trodden(vec2 at) { vec2 t = texture2D(uTracks, at).rg; return t.g * 0.55 - t.r; }
      #endif
      varying vec2 vUv; varying vec3 vWorld;
      #ifdef BAKED
        // Lyset er regnet ut på forhånd: fargen på det som lyser hele tiden i det ene bildet, og i det andre styrken på
        // de to gruppene med lamper som flimrer, og hvor mye av lyset i rommet som når inn i krokene.
        uniform sampler2D uBaked, uBlink; uniform float uGain; uniform vec3 uAmbient;
        varying vec2 vSpot;
        #ifdef SHADED
          varying float vShade;
        #endif
        vec3 vLight;
        uniform vec4 uLevels;
        #ifdef TINTED
          varying vec3 vTintA, vTintB;
        #endif
        ${BROKEN}
        vec3 fromPicture() {
          vec3 blink = texture2D(uBlink, vSpot).rgb;
          vec3 steady = pow(texture2D(uBaked, vSpot).rgb, vec3(2.6)) * 4.0;
          vec2 much = pow(blink.rg, vec2(2.6)) * 4.0;
          #ifdef TINTED
            vec3 warm = vTintA, odd = vTintB;
          #else
          // Den ene lampa som flimrer rødt, henger innerst i gangen mot sør.
          vec3 warm = vec3(1.0, 0.88, 0.66), odd = mix(warm, vec3(1.0, 0.13, 0.05), smoothstep(45.0, 49.0, vWorld.z));
          #endif
          return (steady * uLevels.x + warm * much.x * uLevels.y + odd * much.y * uLevels.z) * uGain * ${LAMPS} * lightLeft(vWorld.xz) + uAmbient * blink.b;
        }
      #else
        varying vec3 vLight;
      #endif
      #ifdef INSIDE
        varying float vPool;
      #endif
      #ifdef GLOSS
        uniform sampler2D uGleam, uPools; uniform float uGloss;
        #ifndef BAKED
          uniform vec4 uLevels;
        #endif
        ${AROUND}
        // Hvor fritt det er fra a til b, fra 0 til 1. uPools vet hvor veggene står: på vestsiden av ruta i grønt, og på nordsiden i blått.
        // Like ved enden av en vegg blir det gradvis mindre, så gjenskinnet ikke kuttes med en skarp strek i gulvet.
        float pastWall(vec2 p, bool west) {
          float along = fract(west ? p.y : p.x), side = along < 0.5 ? -1.0 : 1.0;
          ivec2 at = ivec2(floor(p)), beside = at + (west ? ivec2(0, side) : ivec2(side, 0));
          vec4 here = texelFetch(uPools, at, 0), next = texelFetch(uPools, beside, 0);
          if ((west ? here.g : here.b) > 0.5) return 0.0;
          return (west ? next.g : next.b) > 0.5 ? smoothstep(0.0, 0.45, min(along, 1.0 - along)) : 1.0;
        }
        float clearWay(vec2 a, vec2 b) {
          a /= ${CELL.toFixed(1)}; b /= ${CELL.toFixed(1)};
          vec2 d = b - a, from = floor(a), way = sign(d);
          ivec2 many = ivec2(abs(floor(b) - from));
          float clear = 1.0;
          for (int i = 0; i < 5 && clear > 0.0; i++) {
            if (i < many.x) { float x = from.x + (way.x > 0.0 ? 1.0 + float(i) : -float(i)); clear *= pastWall(vec2(x + 0.01, a.y + d.y * (x - a.x) / d.x), true); }
            if (i < many.y) { float y = from.y + (way.y > 0.0 ? 1.0 + float(i) : -float(i)); clear *= pastWall(vec2(a.x + d.x * (y - a.y) / d.y, y + 0.01), false); }
          }
          return clear;
        }
      #endif
      ${FINISH}
      #if PAINT == 1
        // Fargen til huset veggen hører til. Vi ser litt innenfor veggen, for noen hus står helt inntil hverandre.
        vec3 paint() {
          vec3 n = cross(dFdx(vWorld), dFdy(vWorld));
          vec2 at = (floor((vWorld.xz - 0.4 * normalize(n + vec3(1e-9)).xz * sign(dot(n, cameraPosition - vWorld))) / 2.0) + 0.5) * 2.0; // hele ruta får samme farge
          float best = 1e6;
          int k = 0;
          for (int i = 0; i < ${RICH ? 10 : 8}; i++) {
            float d = length(max(abs(at - uHouses[i].xy) - uHouses[i].zw, 0.0));
            if (d < best) { best = d; k = i - (i / 4) * 4; }
          }
          return k == 0 ? vec3(3.4, 2.5, 0.75) : k == 1 ? vec3(3.2, 0.85, 0.75) : k == 2 ? vec3(0.8, 1.8, 3.5) : vec3(3.7, 1.35, 3.0);
        }
      #endif
      void main() {
        #ifdef BAKED
          vLight = fromPicture();
          #ifdef SHADED
            vLight *= vShade;
          #endif
        #endif
        #ifdef CROWN // veggen forsvinner i mørket øverst, lenger ned noen steder enn andre
          vec4 murk_ = texture2D(uNoise, vec2((vWorld.x + vWorld.z) * 0.13, vWorld.y * 0.045));
          float left_ = 1.0 - smoothstep(CROWN - 0.9, CROWN + 0.95, vWorld.y + 1.5 * (murk_.r - 0.5) + 0.7 * (murk_.g - 0.5));
          vLight *= left_ * left_;
        #endif
        vec3 c = texture2D(uMap, vUv).rgb;
        #ifdef RELIEF
          float h = dot(c, vec3(0.33));
        #endif
        #ifdef LIT // de sterke fargene i bildet lyser av seg selv, og lyset løper som pulser gjennom skipet
          float vivid = smoothstep(0.22, 0.5, max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b)));
          float beat = fract((vWorld.x + vWorld.z * 0.7 + vWorld.y * 0.5) * 0.09 - uTime * 0.16);
          vec3 strip = c * uLit * vivid * (0.4 + 1.5 * pow(beat, 6.0));
        #endif
        #if defined(OUTDOORS) && PAINT == 0
          // Stiene: gresset er slitt bort der folk har gått, mest på midten.
          vec2 lie = vWorld.xz / ${WORLD.toFixed(1)};
          float trail = lie.x > 0.0 && lie.y > 0.0 && lie.x < 1.0 && lie.y < 1.0 ? texture2D(uGround, lie).g : 0.0;
          trail = smoothstep(0.38, 0.62, trail + 0.9 * (texture2D(uNoise, vWorld.xz * 0.31).b - 0.5) + 0.7 * (texture2D(uNoise, vWorld.xz * 1.9).g - 0.5));
          if (trail > 0.0) {
            float grain = texture2D(uNoise, vWorld.xz * 1.7).r * 0.6 + texture2D(uNoise, vWorld.zx * 5.1).g * 0.4;
            vec3 soil = mix(vec3(0.075, 0.048, 0.034), vec3(0.17, 0.115, 0.085), smoothstep(0.3, 0.72, grain));
            // Småstein: hver rute har kanskje én, og den er lysest på den siden som vender mot himmelen.
            vec2 bit_ = floor(vWorld.xz * 9.0), in_ = fract(vWorld.xz * 9.0) - 0.5;
            vec3 luck = fract(sin(vec3(dot(bit_, vec2(12.9, 78.2)), dot(bit_, vec2(39.3, 11.1)), dot(bit_, vec2(73.2, 52.2)))) * 43758.5);
            vec2 off_ = in_ - (luck.xy - 0.5) * 0.5; float size_ = 0.12 + 0.2 * luck.z * luck.z;
            float stone = step(0.62, luck.x) * smoothstep(size_, size_ * 0.8, length(off_ * vec2(1.0, 0.8 + 0.6 * luck.y)));
            soil = mix(soil * (1.0 - 0.45 * step(0.62, luck.x) * smoothstep(size_ * 1.5, size_, length(off_ - vec2(0.02, 0.05)))), vec3(0.2, 0.17, 0.17) * (0.7 + 0.5 * luck.y) * (1.0 - 1.3 * off_.y / size_ * 0.35), stone);
            soil *= mix(vec3(1.0), vec3(0.78, 0.6, 1.25), uDay); // sola farger bakken grønn lenger nede, men ikke jorda
            c = mix(c, soil, 0.94 * trail);
          }
          // Blomsterjordene utenfor kraftfeltet: rader med tulipaner, én farge i hver stripe og en ny retning på hver jord.
          vec2 off = max(vec2(3.0) - vWorld.xz, vWorld.xz - vec2(${WORLD.toFixed(1)} - 3.0)); float beyond_ = max(off.x, off.y);
          if (beyond_ > 5.0 && uDay > 0.0) {
            vec2 plot = floor((vWorld.xz + 7.0) / 21.0), in_ = fract((vWorld.xz + 7.0) / 21.0);
            vec2 luck_ = fract(sin(vec2(dot(plot, vec2(12.9, 78.2)), dot(plot, vec2(39.3, 11.1)))) * 43758.5);
            float row = (luck_.x > 0.5 ? vWorld.x : vWorld.z) + 0.25 * sin((vWorld.x + vWorld.z) * 0.15), band = floor(row / 2.6), line_ = fract(row / 2.6);
            float pick = fract(sin(band * 12.7 + luck_.y * 40.0) * 437.5), thick_ = 0.7 + 0.6 * texture2D(uNoise, vWorld.xz * 0.9).g;
            vec3 bloom = pick < 0.24 ? vec3(0.42, 0.05, 0.035) : pick < 0.66 ? vec3(0.5, 0.36, 0.09) : pick < 0.84 ? vec3(0.2, 0.26, 0.07) : vec3(0.52, 0.48, 0.32);
            float edge_ = smoothstep(0.03, 0.06, min(min(in_.x, in_.y), min(1.0 - in_.x, 1.0 - in_.y)));
            float sown = step(0.36, luck_.y) * edge_ * smoothstep(5.0, 7.0, beyond_) * smoothstep(0.1, 0.2, line_) * smoothstep(0.98, 0.9, line_);
            c = mix(c, bloom * thick_ * 0.62, sown * 0.9 * uDay);
          }
          // Blomsterengene du går i: store flekker med én farge i hver. Samme regnestykke står i eng.js, der blomstene settes.
          float eng_ = smoothstep(-0.1, 0.2, sin(vWorld.x * 0.31 + 1.3) * sin(vWorld.z * 0.27 + 0.4) + 0.45 * sin(vWorld.x * 0.63 - vWorld.z * 0.52)) * (1.0 - trail) * step(beyond_, 0.0);
          if (eng_ > 0.0 && uDay > 0.0) {
            float far_ = smoothstep(4.0, 16.0, distance(vWorld, cameraPosition)), kind_ = fract(floor((vWorld.x + 0.5 * vWorld.z + 40.0) / 9.0) * 0.4);
            vec3 petal_ = kind_ < 0.1 ? vec3(0.5, 0.05, 0.03) : kind_ < 0.3 || kind_ > 0.7 ? vec3(0.6, 0.6, 0.42) : vec3(0.6, 0.45, 0.06);
            vec2 cell_ = floor(vWorld.xz * 6.5), at_ = fract(vWorld.xz * 6.5) - 0.5; vec2 toss_ = fract(sin(vec2(dot(cell_, vec2(12.9, 78.2)), dot(cell_, vec2(39.3, 11.1)))) * 43758.5) - 0.5;
            float dot_ = smoothstep(0.24, 0.16, length(at_ - toss_ * 0.5)) * step(toss_.x + 0.5, 0.62);
            c = mix(c, petal_ * vec3(1.15, 0.85, 1.5) * (0.75 + 0.5 * toss_.y), eng_ * uDay * mix(dot_ * 0.8, 0.12 + 0.38 * smoothstep(0.35, 0.65, texture2D(uNoise, vWorld.xz * 0.45).r), far_));
          }
        #endif
        #if (defined(OUTDOORS) && PAINT == 0) || defined(FINER) // nær deg legges bakken på en gang til, i mindre målestokk og vridd, så den ikke er uskarp
          float close = smoothstep(9.0, 1.0, distance(vWorld, cameraPosition));
          if (close > 0.0) {
            vec3 fine = texture2D(uMap, mat2(0.8, 0.6, -0.6, 0.8) * vUv * 3.7).rgb;
            c *= mix(1.0, clamp(dot(fine, vec3(0.33)) * 7.0, 0.45, 1.8), 0.75 * close);
          }
        #endif
        #ifdef TRIM
          float board = 1.0 - smoothstep(0.094, 0.1, vWorld.y);
          c = mix(c, uTrim * (0.8 + 0.4 * smoothstep(0.06, 0.09, vWorld.y)), board);
          c *= 1.0 - 0.45 * smoothstep(0.02, 0.0, abs(vWorld.y - 0.105));
        #endif
        #if PAINT > 0 // malingen flasser av når det blir natt
          #if PAINT == 1
            c = mix(c, dot(c, vec3(0.33)) * paint(), 0.18 + 0.7 * uDay); // om natta er det bare så vidt noe igjen av fargen
          #elif PAINT == 2
            c = mix(c, dot(c, vec3(0.33)) * vPaint, 0.85 * uDay);
          #endif
        #endif
        // Store flekker som går på tvers av mønsteret, så det ikke ser kopiert ut.
        vec4 stain = texture2D(uNoise, vWorld.xz * 0.047 + vWorld.y * vec2(0.071, 0.033));
        float dirt = stain.r;
        c *= uBright * mix(1.0, 0.62 + 0.62 * smoothstep(0.25, 0.7, dirt), uDirt);
        #ifdef TINT
          c *= TINT;
        #endif
        #if DAMP == 1 // fukt som har rent ned fra taket, og skitt nederst
          c *= mix(1.0, 0.55, smoothstep(0.45, 0.78, texture2D(uNoise, vec2((vWorld.x + vWorld.z) * 0.21, vWorld.y * 0.05)).g + 0.25 * smoothstep(1.4, 2.7, vWorld.y)));
          c *= mix(1.0, 0.55, smoothstep(0.55, 0.05, vWorld.y + stain.g * 0.5));
        #elif DAMP == 2 // våte flekker i teppet
          c *= mix(1.05, 0.5, smoothstep(0.5, 0.66, stain.r));
        #endif
        #ifdef SEA // alger nederst og i flekker, og lyset fra bølgene som danser over alt
          float slime = smoothstep(0.35, 0.65, texture2D(uNoise, vWorld.xz * 0.09 + vWorld.y * vec2(0.13, 0.21)).g + 0.3 * smoothstep(-3.5, -7.0, vWorld.y));
          c = mix(c, dot(c, vec3(0.4)) * vec3(0.32, 0.62, 0.3), 0.75 * slime * step(vWorld.y, 0.0));
          vec2 w = vWorld.xz * 0.17 + vWorld.y * vec2(0.19, 0.12);
          float net = texture2D(uNoise, w + uTime * vec2(0.013, 0.009)).r - texture2D(uNoise, w.yx * 1.3 - uTime * vec2(0.011, 0.015)).g;
          c *= 1.0 + 1.7 * pow(max(1.0 - abs(net) * 6.0, 0.0), 2.0) * smoothstep(-9.0, -1.0, vWorld.y) * step(vWorld.y, 0.0);
        #endif
        #ifdef HOUSE
          // Inne i husene: et vindu på hver vegg, og en list langs gulvet.
          vec3 across = cross(dFdx(vWorld), dFdy(vWorld));
          float upright = step(abs(normalize(across + vec3(1e-9)).y), 0.5);
          vec2 at = vec2(abs(fract(vUv.x) - 0.5) * 2.0, abs(vUv.y * 2.0 - 1.46));
          float wood = step(at.x, 0.45) * step(at.y, 0.55) * upright;
          float glass = step(at.x, 0.4) * step(at.y, 0.5) * step(0.022, at.x) * step(0.022, at.y) * upright;
          c = mix(c, c * vec3(0.55, 0.5, 0.45), step(vUv.y * 2.0, 0.13) * upright);
          c = mix(c, vec3(0.16, 0.13, 0.1) * (0.7 + 0.6 * dirt), wood);
        #endif
        #ifdef RELIEF
          // Relieffet leses ut av bildet: det mørke ligger dypere enn det lyse. Bare nær deg, for lenger unna ses det ikke.
          vec3 wet = vec3(0.0);
          float reach = distance(vWorld, cameraPosition);
          float near = smoothstep(6.0, 2.5, reach) * uFine;
          vec3 px = dFdx(vWorld), py = dFdy(vWorld);
          vec2 ux = dFdx(vUv), uy = dFdy(vUv);
          if (near > 0.0) {
            vec3 eye = (cameraPosition - vWorld) / reach;
            vec3 plain = normalize(cross(px, py) + vec3(1e-12));
            if (dot(plain, eye) < 0.0) plain = -plain;
            float turn = sign(ux.x * uy.y - ux.y * uy.x);
            vec3 along = normalize((px * uy.y - py * ux.y) * turn + vec3(1e-12)), over = normalize((py * ux.x - px * uy.x) * turn + vec3(1e-12));
            float blur = clamp(log2(reach), 0.0, 3.0); // utvisket med avstanden, så det ikke gnistrer
            vec2 slope = vec2(height(vUv + vec2(0.003, 0.0), blur), height(vUv + vec2(0.0, 0.003), blur)) - h;
            slope = clamp(slope / (h + 0.03), -1.0, 1.0) * uRelief * near;
            vec3 n = normalize(plain - along * slope.x - over * slope.y);
            // Lampene henger i taket, og resten av lyset kommer omtrent fra der du står.
            vec3 lamp = normalize(eye * 0.7 + vec3(0.0, 0.8, 0.0));
            c *= clamp(dot(n, lamp) / max(dot(plain, lamp), 0.25), 0.45, 1.6);
            // Noen flekker er slitt blanke eller fuktige, og resten er matt.
            float smooth_ = smoothstep(0.46, 0.64, stain.g);
            float rim = 1.0 - max(dot(n, eye), 0.0);
            wet = vLight * uShine * near * smooth_ * (0.55 * pow(max(dot(n, normalize(eye + vec3(0.0, 1.0, 0.0))), 0.0), 28.0) + 0.2 * rim * rim * rim);
          }
        #endif
        #ifdef INSIDE
          // Lyset som brytes i vannet, danser på bunnen og på veggene rundt.
          float ripple = vPool * (vWorld.y < -0.05 ? smoothstep(-4.0, -1.0, vWorld.y) : 0.5 * smoothstep(2.6, 0.2, vWorld.y) * step(0.02, vWorld.y));
          if (ripple > 0.01) {
            vec2 w = vWorld.xz * 0.21 + vWorld.y * vec2(0.17, 0.12);
            float net = texture2D(uNoise, w + uTime * vec2(0.017, 0.012)).r - texture2D(uNoise, w.yx * 1.3 - uTime * vec2(0.014, 0.019)).g;
            c *= 1.0 + 2.2 * ripple * pow(max(1.0 - abs(net) * 6.0, 0.0), 2.0);
          }
        #endif
        #ifdef GLOSS
          float damp = smoothstep(0.02, 0.4, vPool) * smoothstep(0.3, 0.55, stain.b + 0.4 * vPool) * step(-0.05, vWorld.y); // vått rundt bassengene
          c *= 1.0 - 0.38 * damp;
          #ifdef PONDS
            // Dammer der gulvet er lavest. De har en våt, mørk kant, og er helt blanke i midten.
            float low_ = stain.b * 0.62 + texture2D(uNoise, vWorld.xz * 0.19 + 0.37).r * 0.38 - 0.07 * (h - 0.2);
            float pond = smoothstep(1.0 - PONDS, 1.025 - PONDS, low_) * step(-0.05, vWorld.y) * uFine;
            c *= (1.0 - 0.4 * smoothstep(0.93 - PONDS, 1.0 - PONDS, low_)) * (1.0 - 0.4 * pond);
            damp = max(damp, pond);
          #endif
        #endif
        #if defined(OUTDOORS) && PAINT == 0
          c *= mix(1.0, cloudShade(texture2D(uNoise, CLOUDS(vWorld.xz)).b), uDay);
          c *= mix(vec3(1.0), vec3(1.5, 1.75, 0.75), uDay * smoothstep(0.6, 0.2, uLow)); // sola gjør gresset friskt og lysegrønt
        #endif
        #if defined(OUTDOORS) || defined(HOUSE)
          // Sol eller skygge. Skyggen er blå, for der er det himmelen som lyser.
          if (uDay * uSunOn > 0.01) {
            vec3 out_ = normalize(cross(dFdx(vWorld), dFdy(vWorld)) + vec3(1e-9));
            if (dot(out_, cameraPosition - vWorld) < 0.0) out_ = -out_;
            float sunny = sunlit(vWorld, out_) * smoothstep(0.0, 0.32, dot(out_, uSunWay));
            #ifdef HOUSE
              c += c * sunny * uDay * vec3(2.6, 2.1, 1.3) * (1.0 - 0.6 * smoothstep(0.1, 0.6, uLow)) / max(vLight, vec3(0.08));
            #else
              #if PAINT > 0
                c *= mix(vec3(1.0), mix(vec3(0.68, 0.64, 0.8), vec3(1.9, 1.55, 1.3), sunny), uDay);
              #else
                c *= mix(vec3(1.0), mix(vec3(0.4, 0.5, 0.68), vec3(1.3, 1.18, 0.95), sunny), uDay);
              #endif
            #endif
          }
        #endif
        #ifdef DUNES
          // Sanden er raket i ringer og blåst i små bølger. Ildfatene står lavt, så hver ujevnhet får en lys og en mørk side.
          c = mix(dot(c, vec3(0.36)) * vec3(1.9, 1.32, 0.8), vec3(0.2, 0.135, 0.078) * uBright * (0.75 + 0.5 * dirt), 0.55) * 2.1;
          vec2 spot = (vWorld.xz - uTracksAt.xy) * uTracksAt.z, mid = vWorld.xz - uTracksAt.xy - 0.5 / uTracksAt.z;
          float from = length(mid) + 1e-3;
          float clearly = smoothstep(17.0, 3.0, reach) * uFine;
          vec2 tilt = vec2(0.0);
          float print = 0.0;
          if (clearly > 0.0) {
            const float px_ = 1.0 / 1024.0;
            float here = trodden(spot);
            tilt = (vec2(trodden(spot + vec2(px_, 0.0)), trodden(spot + vec2(0.0, px_))) - here) * 4.5;
            print = here;
            float calm_ = 1.0 - smoothstep(0.05, 0.5, abs(here));
            float rake = cos(from * 17.0 + (stain.g - 0.5) * 16.0 + 2.0 * dirt);
            float blown = cos(dot(vWorld.xz, vec2(9.0, 5.0)) + (stain.b - 0.5) * 30.0);
            tilt += calm_ * (mid / from * rake * 0.2 * (vWorld.y < -0.05 ? 0.35 : 1.0) * smoothstep(0.3, 0.5, stain.b) + vec2(0.87, 0.48) * blown * 0.13);
            tilt *= clearly;
          }
          float soaked = smoothstep(0.02, 0.75, vPool + 0.5 * (stain.g - 0.5)) * step(-0.05, vWorld.y); // sanden er våt og mørk rundt vannet
          c *= 1.0 - 0.5 * soaked; tilt *= 1.0 - 0.6 * soaked;
          vec3 up_ = normalize(vec3(-tilt.x, 1.0, -tilt.y));
          // Midt på sanden er det like langt til alle ildfatene, så der er det skjæret gjennom kuppelen som tegner formene.
          const vec3 dome = vec3(0.52, 0.42, -0.74);
          float bent = 0.05 * max(dot(up_, dome), 0.0), flat_ = 0.05 * dome.y; vec3 most = 0.02 * dome;
          for (int i = 0; i < 8; i++) {
            vec3 to = uBowls[i] - vWorld; float d2 = dot(to, to), w = 6.0 / (d2 * (4.0 + 0.09 * d2) + 20.0);
            to *= inversesqrt(d2);
            bent += w * max(dot(up_, to), 0.0); flat_ += w * to.y; most += to * w;
          }
          c *= clamp(bent / flat_, mix(0.45, 0.2, smoothstep(0.02, 0.3, abs(print))), 2.6) * (1.0 - 0.42 * clamp(-print, 0.0, 1.0));
          // Korn som glimter når du flytter deg.
          vec2 grain_ = floor(vWorld.xz * 150.0);
          float lucky = fract(sin(dot(grain_, vec2(12.9898, 78.233))) * 43758.5453);
          vec3 toward = (cameraPosition - vWorld) / reach;
          float glint = step(0.98, lucky) * pow(max(dot(normalize(up_ + 0.5 * (vec3(fract(lucky * 71.0), 1.0, fract(lucky * 313.0)) - 0.5)), normalize(toward + normalize(most + vec3(0.0, 1e-3, 0.0)))), 0.0), 40.0);
          c *= 1.0 + 7.0 * glint * smoothstep(4.0, 1.0, reach) * uFine;
        #endif
        #ifdef DUNES
          // Lyskasterne. Lyset kommer skrått ovenfra, så sporene og bølgene får form i det også.
          vec3 spots_ = vec3(0.0);
          vec4 cast_ = uRich > 0.0 ? texture2D(uCast, spot) * uRich : vec4(0.0);
          for (int i = 0; i < 2; i++) {
            float in_ = length(vWorld.xz - uSpots[i].xy) / uSpots[i].z;
            spots_ += uSpots[i].w * (0.16 * smoothstep(1.05, 0.78, in_) + 0.03 * exp(-in_ * in_ * 0.6)) * vec3(0.72, 0.9, 1.0) * (1.0 - (i == 0 ? cast_.g : cast_.b));
          }
          spots_ *= c * (1.0 - 0.6 * cast_.a);
          vec3 sand_ = c;
          c *= (1.0 - 0.82 * cast_.r) * (1.0 - 0.88 * cast_.a);
        #endif
        #ifdef SEA // månelyset som slipper ned gjennom flaten, i et nett som beveger seg
          c *= vLight + vec3(0.05, 0.135, 0.165) * uDeep * (0.22 + max(normalize(cross(dFdx(vWorld), dFdy(vWorld))).y, 0.0)) * (0.7 + 2.6 * pow(max(1.0 - abs(net) * 5.0, 0.0), 2.0)) * max(smoothstep(-24.0, 0.0, vWorld.y), 0.3);
        #else
        #ifdef DUNES
          // Ilden fra tønnene og munnen i masken lyser langt ut over sanden, og søylene, ruinene og gitteret kaster lange skygger i det. Se ildskygger.js.
          if (uRich > 0.0) {
            vec4 hearth_ = texture2D(uHearth, spot);
            spots_ += sand_ * hearthlight(hearth_) * (vWorld.y < -0.05 ? 0.3 : 1.0) * 0.78 * mix(1.0, (1.0 - cast_.r) * (1.0 - cast_.r), 0.92) * (1.0 - 0.9 * cast_.a);
            c *= mix(1.0, mix(0.22, 0.8, hearth_.g), uRich);
          }
        #endif
        c *= vLight;
        #endif
        #ifdef DUNES
          c += spots_;
        #endif
        #ifdef RELIEF
          c += wet;
        #endif
        #ifdef GLOSS
          // Blankt gulv: lampene i taket speiler seg i det, mest når du ser langt bortover.
          if (uFine > 0.0) {
            vec3 ray = (vWorld - cameraPosition) / reach;
            float fresnel = 0.05 + 0.95 * pow(1.0 - min(abs(ray.y), 1.0), 4.0);
            vec3 r = normalize(vec3(ray.x + (stain.b - 0.5) * 0.1, max(-ray.y, 0.03), ray.z + (stain.a - 0.5) * 0.1));
            c += min(around(r, 0.45), 0.4) * uGloss * uFine * fresnel * max(0.3 + 0.7 * smoothstep(0.4, 0.62, stain.g), damp) * 0.9; // resten av rommet, uskarpt
            #ifdef PONDS
              if (pond > 0.0) { // vann speiler skarpere, og det krusner seg så vidt
                vec2 wrinkle = texture2D(uNoise, vWorld.xz * 0.6 + uTime * vec2(0.02, 0.013)).rg - 0.5;
                r = normalize(vec3(ray.x + wrinkle.x * 0.05, max(-ray.y, 0.03), ray.z + wrinkle.y * 0.05));
                fresnel = mix(fresnel, 0.12 + 0.88 * pow(1.0 - min(abs(ray.y), 1.0), 3.0), pond);
                vec3 at_ = vWorld + r * 5.0 - cameraPosition; // bildet er tatt der du står, så retningen rettes for hvor dammen ligger
                c += min(around(normalize(at_), 0.12) * 1.4, 0.55) * fresnel * pond;
              }
            #endif
            #ifdef POLISH // polert dørk: vinduer, lyskjegler og vegger speiler seg på platene, og fugene bryter bildet
              vec3 to_ = vWorld + normalize(vec3(ray.x, max(-ray.y, 0.03), ray.z) + vec3(h - 0.25, 0.0, stain.b - 0.5) * 0.07) * 7.0 - cameraPosition;
              c += min(around(normalize(to_), 0.2) * 2.0, 0.6) * uGloss * (0.1 + 0.9 * pow(1.0 - min(abs(ray.y), 1.0), 2.5)) * smoothstep(0.01, 0.07, h) * (0.45 + 0.55 * smoothstep(0.35, 0.6, stain.g)) * 0.85;
            #endif
            float far = (${HEIGHT.toFixed(2)} - vWorld.y) / r.y;
            vec2 hit = vWorld.xz + r.xz * far;
            vec4 lamp = texture2D(uGleam, hit / ${WORLD.toFixed(1)});
            lamp.rgb = 0.6 * lamp.rgb + 0.4 * texture2D(uGleam, (vWorld.xz + r.xz * far * 1.16) / ${WORLD.toFixed(1)}).rgb; // dratt ut mot deg, som på et vått gulv
            float free = max(lamp.r, max(lamp.g, lamp.b)) > 0.01 ? clearWay(vWorld.xz, hit) : 0.0;
            if (free > 0.0) {
            float level = lamp.a > 0.9 ? uLevels.x : lamp.a > 0.6 ? uLevels.y : uLevels.z;
            #ifdef BAKED
              level *= lampOn(hit);
            #endif
            float open = smoothstep(0.004, 0.06, dot(vLight, vec3(0.33))) * smoothstep(11.0, 5.0, far);
            c += lamp.rgb * free * level * uGloss * uFine * fresnel * open * max(0.35 + 0.65 * smoothstep(0.4, 0.62, stain.g), damp) * max(smoothstep(0.02, 0.14, h), damp) * 2.8;
            }
          }
        #endif
        #ifdef HOUSE
          vec3 out_ = normalize(vWorld - cameraPosition); // gjennom ruta ser du åsene og himmelen
          float turn_ = atan(out_.z, out_.x);
          // Åsene, en skogkant og himmelen. Alt blekner med avstanden, og glasset er gammelt og ujevnt.
          float bend = 0.012 * (texture2D(uNoise, vWorld.yy * 0.6 + vWorld.xz * 0.8).r - 0.5);
          float high_ = out_.y / max(length(out_.xz), 0.05) + bend;
          float hill_ = 0.05 + 0.03 * sin(turn_ * 5.0 + 4.0) + 0.012 * sin(turn_ * 13.0);
          float wood_ = hill_ + 0.055 * smoothstep(0.4, 0.7, texture2D(uNoise, vec2(turn_ * 0.32, 0.3)).g) * (0.55 + 0.9 * texture2D(uNoise, vec2(turn_ * 2.3, high_ * 1.5)).r);
          vec3 seen = mix(vec3(0.44, 0.6, 0.76), vec3(0.14, 0.32, 0.74), smoothstep(0.0, 0.7, high_));
          seen = mix(seen, vec3(0.85), 0.75 * smoothstep(0.5, 0.68, texture2D(uNoise, out_.xz / (max(out_.y, 0.0) + 0.25) * 0.11).r));
          seen = mix(vec3(0.05, 0.1, 0.05), seen, smoothstep(-0.008, 0.008, high_ - wood_));
          seen = mix(mix(vec3(0.05, 0.12, 0.02), vec3(0.1, 0.19, 0.05), smoothstep(-0.5, hill_, high_)) * (0.75 + 0.5 * texture2D(uNoise, out_.xz / max(-high_ + 0.12, 0.04) * 0.12).g), seen, smoothstep(-0.006, 0.006, high_ - hill_));
          vec2 pane_ = vec2(fract(vUv.x) - 0.5, vUv.y * 2.0 - 1.46);
          seen *= 0.55 + 0.45 * smoothstep(0.0, 0.07, min(0.4 - abs(pane_.x) * 2.0, 0.5 - abs(pane_.y))); // skyggen fra karmen
          seen = mix(seen, vec3(0.5, 0.2, 0.09), 0.8 * smoothstep(0.15, 0.55, uLow));
          c = mix(c, mix(vec3(0.006, 0.016, 0.018) * (0.6 + 0.4 * smoothstep(0.9, 2.0, vUv.y * 2.0)), seen * 0.8, uDay), glass);
        #endif
        #ifdef LIT
          c += strip;
        #endif
        float away = distance(vWorld, cameraPosition);
        #ifdef INSIDE
          // Tåka ligger tettest langs gulvet, og i ujevne drag.
          away *= 1.0 + 0.7 * exp(-max(vWorld.y, 0.0) * 1.7) * smoothstep(0.35, 0.65, stain.a + 0.08 * sin(uTime * 0.23 + stain.b * 9.0));
        #endif
        float f = fogAmount(away);
        vec3 haze = uFogColour * (0.02 + vLight * 0.55);
        #ifdef OUTDOORS
          haze = mix(haze, mix(vec3(0.075, 0.1, 0.092), vec3(0.15, 0.062, 0.05), smoothstep(0.15, 0.55, uLow)), uDay); // om dagen blekner det som er langt borte mot himmelen
          // Mot sola lyser disen.
          haze += uDay * vec3(0.17, 0.1, 0.035) * pow(max(dot((vWorld - cameraPosition) / away, SUNWARD), 0.0), 5.0);
        #endif
        #if PAINT == 1
          f *= 1.0 - 0.45 * uDay; // fargen på husene er et spor, og skal synes på avstand om dagen
        #endif
        #ifdef DUNES
          haze *= (1.0 - 0.8 * cast_.a) * (1.0 - 0.45 * cast_.r) * (uRich > 0.0 ? mix(1.0, 0.3 + 0.7 * texture2D(uHearth, spot).g, uRich) : 1.0); // i mørket er det disen som lyser opp sanden, og den er borte i skyggen like ved
        #endif
        c = mix(c, haze, f);
        #ifdef CROWN
          c *= smoothstep(0.0, 0.3, left_);
        #endif
        #ifdef SEA
          c = inSea(c, vWorld);
        #endif
        #ifdef CROWN
          gl_FragColor = vec4(finish(c, vWorld, vLight * smoothstep(0.0, 0.3, left_)), 1.0);
        #else
          gl_FragColor = vec4(finish(c, vWorld, vLight), 1.0);
        #endif
        #include <colorspace_fragment>
      }`,
    ...rest,
  });
}

export function lampPanel(map) {
  return new THREE.ShaderMaterial({
    uniforms: { ...shared, uMap: { value: map } },
    vertexShader: /* glsl */`
      attribute vec4 glow; // farge og gruppe
      uniform vec4 uLevels;
      ${BROKEN}
      varying vec2 vUv; varying vec3 vGlow, vWorld;
      void main() {
        vUv = uv;
        float level = glow.a < 0.5 ? uLevels.x : glow.a < 1.5 ? uLevels.y : glow.a < 2.5 ? uLevels.z : glow.a < 3.5 ? uLevels.w : 0.04;
        vGlow = glow.rgb * (0.03 + level * lampOn(position.xz));
        vWorld = position;
        gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uMap;
      varying vec2 vUv; varying vec3 vGlow, vWorld;
      ${FINISH}
      void main() {
        vec3 c = texture2D(uMap, vUv).rgb * vGlow * 1.5;
        c = mix(c, uFogColour * vGlow, 0.7 * fogAmount(distance(vWorld, cameraPosition)));
        gl_FragColor = vec4(finish(c), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

export const MOON = [0.33, 0.38, -0.86]; // retningen til månen over havet

// Havet sett ovenfra, helt ut til horisonten. Flaten på kartet og bakgrunnen bruker det samme, så du ikke ser hvor kartet slutter.
// Bølgene er satt sammen av store og små mønstre som ligger på skrå for hverandre. Ellers ser du et rutenett når du faller fra himmelen.
export const OCEAN = /* glsl */`
  vec3 ocean(vec2 at, vec3 way, float d) {
    vec2 across = vec2(0.8 * at.x - 0.6 * at.y, 0.6 * at.x + 0.8 * at.y), aslant = vec2(0.31 * at.x + 0.95 * at.y, -0.95 * at.x + 0.31 * at.y);
    vec2 swell = texture2D(uNoise, across * 0.021 + uTime * vec2(0.004, 0.003)).rg + texture2D(uNoise, aslant * 0.057 - uTime * vec2(0.006, 0.004)).ba - 1.0;
    vec2 small = texture2D(uNoise, at * 0.19 + uTime * vec2(0.012, 0.008)).rg - 0.5;
    vec2 tilt = swell * 0.24 * exp(-d * 0.004) + small * 0.3 * exp(-d * 0.03);
    vec3 n = normalize(vec3(tilt.x, 1.0, tilt.y)), moon = normalize(vec3(${MOON.join(', ')}));
    float down = max(-way.y, 0.0), rim = pow(1.0 - clamp(dot(-way, n), 0.0, 1.0), 4.0);
    vec3 c = vec3(0.0022, 0.0062, 0.0088) * (1.0 + 1.5 * swell.x) + vec3(0.016, 0.026, 0.036) * rim;
    c += vec3(0.5, 0.62, 0.7) * 0.5 * pow(max(dot(reflect(way, n), moon), 0.0), 42.0);
    return c + vec3(0.007, 0.012, 0.018) * exp(-down * 26.0);
  }`;

export function water() {
  return new THREE.ShaderMaterial({
    uniforms: shared,
    transparent: true, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      ${LIT_VERTEX}
      varying vec3 vLight, vWorld; varying float vDeep;
      void main() {
        vLight = bakedLight();
        vDeep = uv.x; // 1 der vannet er dypt
        vWorld = position;
        gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise, uLamps;
      uniform vec4 uLevels, uFires[14]; uniform float uMoon, uRich;
      varying vec3 vLight, vWorld; varying float vDeep;
      const vec3 MOON = vec3(${MOON.join(', ')});
      ${FINISH}
      ${AROUND}
      ${OCEAN}
      void main() {
        vec2 wave = texture2D(uNoise, vWorld.xz * 0.19 + uTime * vec2(0.012, 0.008)).rg
                  + texture2D(uNoise, vWorld.zx * 0.31 - uTime * vec2(0.009, 0.014)).ba - 1.0;
        vec3 n = normalize(vec3(wave.x * 0.06, 1.0, wave.y * 0.06));
        vec3 toPoint = vWorld - cameraPosition;
        float d = length(toPoint);
        // Høyden på øyet avgjør, ikke gl_FrontFacing: den svarer feil når et hjørne ligger akkurat i øyets plan, og da ble en trekant foran deg tegnet nedenfra.
        if (toPoint.y > 0.0) {
          // Nedenfra er flaten blank og urolig. Rett over deg ser du gjennom den, og lenger bort speiler den dypet.
          float up = toPoint.y / d;
          float shine = pow(clamp(0.5 + wave.x * 1.6 + wave.y, 0.0, 1.0), 3.0);
          vec3 c = mix(uFogColour * 0.35, vec3(0.45, 0.8, 0.82), shine * 0.55) * (0.06 + vLight);
          float soft = clamp(0.5 + wave.x * 0.5 + wave.y * 0.4, 0.0, 1.0); soft *= soft;
          float rim = 1.0;
          if (uMoon > 0.0) {
            c = (1.0 - 0.8 * fogAmount(d)) * vec3(0.25, 0.5, 0.6) * (0.01 + 0.07 * soft + 0.5 * pow(max(dot(toPoint / d, MOON), 0.0), 26.0) * (0.25 + soft));
            // Fra dypet blir flaten borte i mørket, og den slutter ikke i en skarp kant.
            c = inSea(c * smoothstep(30.0, 9.0, d), vWorld);
            vec2 off = abs(vWorld.xz - 32.0);
            rim = smoothstep(31.0, 20.0, max(off.x, off.y));
          }
          gl_FragColor = vec4(finish(c * rim), mix(0.92, 0.35, smoothstep(0.35, 0.85, up)) * rim);
          #include <colorspace_fragment>
          return;
        }
        vec3 r = reflect(toPoint / d, n);
        r.y = max(r.y, 0.03);
        // Hvor treffer speilstrålen taket? Der slår vi opp om det henger en lampe.
        float far = (${HEIGHT.toFixed(2)} - vWorld.y) / r.y;
        vec4 lamp = texture2D(uLamps, (vWorld.xz + r.xz * far) / ${WORLD.toFixed(1)});
        float level = lamp.a > 0.9 ? uLevels.x : lamp.a > 0.6 ? uLevels.y : uLevels.z;
        // Er det mye lys i rommet, blir ikke vannet hvitt av det. Det speiler veggene og taket slik de er.
        vec3 air = vLight / (1.0 + 4.0 * max(0.0, max(vLight.r, max(vLight.g, vLight.b)) - 0.25));
        vec3 mirror = lamp.rgb * level * 2.6 * exp(-far * 0.12) + air * 0.32 * (1.0 - 0.7 * uAroundOn) + min(around(r, 0.12), 0.6) * 0.8;
        float fresnel = 0.07 + 0.93 * pow(1.0 - clamp(dot(-toPoint / d, n), 0.0, 1.0), 4.0);
        vec3 deep = mix(vec3(0.05, 0.16, 0.15), vec3(0.012, 0.05, 0.075), min(vDeep, 1.0)) * air * (1.0 + 1.6 * wave.x);
        vec3 c = mix(deep, mirror, fresnel);
        float f = fogAmount(d);
        float lit_ = 0.0;
        // Ilden og lyskasterne står som lange, urolige striper i vannet.
        if (uRich > 0.0 && uFires[0].w > 0.0) {
          vec2 chop = texture2D(uNoise, vWorld.xz * 0.9 + uTime * vec2(0.03, -0.021)).rg + texture2D(uNoise, vWorld.zx * 1.7 + uTime * vec2(-0.027, 0.033)).ba - 1.0;
          vec3 s = reflect(toPoint / d, normalize(vec3(wave.x * 0.05 + chop.x * 0.09, 1.0, wave.y * 0.05 + chop.y * 0.09)));
          s.y = max(s.y, 0.02);
          vec3 glow_ = vec3(0.0);
          for (int i = 0; i < 14; i++) {
            vec3 to = uFires[i].xyz - vWorld; float t = dot(to, s);
            vec3 q = s * t - to; float across = dot(q.xz, q.xz);
            float much = uFires[i].w * step(0.0, t) * exp(-across * 2.6 - q.y * q.y * 0.34);
            glow_ += much * (i < 12 ? vec3(1.0, 0.43, 0.11) * uLevels.w : vec3(0.5, 0.72, 1.0));
          }
          glow_ *= uRich * (0.26 + 0.9 * fresnel) * (1.0 + 0.7 * chop.x);
          c += glow_; lit_ = min(1.0, glow_.r + glow_.b);
        }
        c = mix(c, uFogColour * (0.02 + vLight * 0.55), f);
        float thick = mix(0.5, 0.86, min(vDeep, 1.0));
        if (uMoon > 0.0) {
          // Månen ligger som en stripe over sjøen. Den er så klar at du ser det som lyser der nede, men mot kanten av kartet går den i ett med havet utenfor.
          vec2 off = abs(vWorld.xz - ${(WORLD / 2).toFixed(1)});
          float open = smoothstep(17.0, 29.0, max(off.x, off.y));
          gl_FragColor = vec4(finish(ocean(vWorld.xz, toPoint / d, d)), max(mix(0.5, 0.96, fresnel), open));
          #include <colorspace_fragment>
          gl_FragColor.rgb /= gl_FragColor.a; // like lyst som havet utenfor, også der du ser ned i dypet
          return;
        }
        gl_FragColor = vec4(finish(c), max(max(mix(thick, 0.96, fresnel), f), lit_));
        #include <colorspace_fragment>
      }`,
  });
}

// --- Ting som alltid snur seg mot deg ---

// Hver ting har et sted, en størrelse og et tilfeldig tall. Alle tegnes i én omgang.
// around er hvor langt ut fra stedet de kan nå, i meter. Er det oppgitt, hoppes de over når de er bak deg.
export function billboards(items, material, around = 0) {
  const plane = new THREE.PlaneGeometry(1, 1);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.index = plane.index;
  geometry.setAttribute('position', plane.attributes.position);
  geometry.setAttribute('uv', plane.attributes.uv);
  geometry.setAttribute('place', new THREE.InstancedBufferAttribute(new Float32Array(items.flatMap((i) => i.place)), 4));
  geometry.setAttribute('size', new THREE.InstancedBufferAttribute(new Float32Array(items.flatMap((i) => i.size)), 2));
  geometry.setAttribute('tint', new THREE.InstancedBufferAttribute(new Float32Array(items.flatMap((i) => i.tint ?? [1, 1, 1, 0])), 4));
  geometry.instanceCount = items.length;
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = around > 0;
  if (around) {
    geometry.boundingSphere = new THREE.Sphere().setFromPoints(items.map(({ place }) => new THREE.Vector3(...place)));
    geometry.boundingSphere.radius += around;
  }
  return mesh;
}

export const BILLBOARD = /* glsl */`
  attribute vec4 place, tint; // sted og tilfeldig tall, farge og gruppe
  attribute vec2 size;
  varying vec2 vUv; varying vec4 vTint; varying float vSeed, vNear, vDist;
  vec3 facing(vec3 centre, vec2 offset, bool upright) {
    vec3 away = centre - cameraPosition;
    vDist = length(away);
    if (upright) away.y = 0.0;
    vec3 forward = normalize(away + vec3(0.0, 0.0, 1e-4));
    vec3 right = normalize(cross(forward, vec3(0.0, 1.0, 0.0)) + vec3(1e-5, 0.0, 0.0));
    vec3 up = cross(right, forward);
    return centre + right * offset.x + up * offset.y;
  }`;

export function flame() {
  return new THREE.ShaderMaterial({
    uniforms: shared, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      ${BILLBOARD}
      void main() {
        vUv = uv; vSeed = place.w;
        gl_Position = projectionMatrix * viewMatrix * vec4(facing(place.xyz, position.xy * size, true), 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise;
      uniform vec4 uLevels;
      varying vec2 vUv; varying float vSeed, vDist;
      ${FINISH}
      void main() {
        float t = uTime + vSeed * 31.0;
        vec2 p = vec2(vUv.x - 0.5, vUv.y);
        float wobble = texture2D(uNoise, vec2(vUv.x * 0.35 + vSeed, vUv.y * 0.35 - t * 0.33)).r - 0.5;
        float lick = texture2D(uNoise, vec2(vUv.x * 0.9 - vSeed, vUv.y * 0.55 - t * 0.62)).g;
        p.x += wobble * 0.55 * p.y;
        float width = 0.36 * pow(max(1.0 - p.y, 0.0), 0.75) * smoothstep(-0.08, 0.16, p.y);
        float body = smoothstep(width, width * 0.15, abs(p.x));
        float heat = body * smoothstep(0.1 + 0.85 * p.y, 0.5 + 0.75 * p.y, lick + 0.42 * body);
        heat *= smoothstep(1.0, 0.72, vUv.y);
        vec3 c = mix(vec3(0.9, 0.12, 0.01), vec3(1.0, 0.52, 0.08), smoothstep(0.1, 0.6, heat));
        c = mix(c, vec3(1.0, 0.88, 0.5), smoothstep(0.6, 1.0, heat * (1.15 - p.y)));
        c *= heat * 1.7 * uLevels.w * (1.0 - 0.8 * fogAmount(vDist));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

export function embers() {
  return new THREE.ShaderMaterial({
    uniforms: shared, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      uniform float uTime;
      ${BILLBOARD}
      void main() {
        vUv = uv;
        float life = fract(uTime * (0.22 + 0.2 * place.w) + place.w * 17.0);
        vSeed = life;
        vec3 centre = place.xyz + vec3(sin(place.w * 90.0 + life * 5.0) * 0.28 * life, life * 1.5, cos(place.w * 57.0 + life * 4.0) * 0.28 * life);
        gl_Position = projectionMatrix * viewMatrix * vec4(facing(centre, position.xy * size * (1.0 - life), false), 1.0);
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vUv; varying float vSeed;
      void main() {
        float glow = smoothstep(0.5, 0.1, distance(vUv, vec2(0.5)));
        gl_FragColor = vec4(vec3(1.0, 0.4, 0.08) * glow * (1.0 - vSeed) * 1.6, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

// Skjæret rundt en lampe. Blir sterkere når det er tåke i lufta.
export function halo() {
  return Object.assign(new THREE.ShaderMaterial({
    uniforms: shared, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      uniform vec4 uLevels;
      ${BILLBOARD}
      ${BROKEN}
      void main() {
        vUv = uv;
        float level = tint.a < 0.5 ? uLevels.x : tint.a < 1.5 ? uLevels.y : tint.a < 2.5 ? uLevels.z : uLevels.w;
        if (place.y > 1.7) level *= lampOn(place.xz); // bare lampene i taket
        vTint = vec4(tint.rgb * level, 1.0);
        vec3 at = facing(place.xyz, position.xy * size, false);
        gl_Position = vDist < 24.0 ? projectionMatrix * viewMatrix * vec4(at, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
        // Skinnet ligger i lufta foran tingen også, så gulvet og bakken skjærer det ikke av.
        vec4 front = projectionMatrix * viewMatrix * vec4(at - normalize(at - cameraPosition) * min(min(size.x * 0.3, 0.7), vDist * 0.5), 1.0);
        gl_Position.z = front.z / front.w * gl_Position.w;
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vUv; varying vec4 vTint; varying float vDist;
      ${FINISH}
      void main() {
        float g = max(0.0, 1.0 - 2.0 * distance(vUv, vec2(0.5)));
        float strength = (0.05 + min(uFog * 3.0, 0.4)) * smoothstep(0.3, 1.8, vDist) * (1.0 - fogAmount(vDist) * 0.8);
        gl_FragColor = vec4(vTint.rgb * g * g * g * strength, 1.0);
        #include <colorspace_fragment>
      }`,
  }), { alike: true }); // alle er like, så skjerming.js kan tegne dem sammen
}

// Lyset under en lampe, slik det synes i støvet. En kjegle uten bunn, lysest øverst. Den er smalere enn ruta, så den ikke stikker ut på den andre siden av veggen.
export function beams(items) {
  const cone = new THREE.CylinderGeometry(0.3, 0.88, 1, 18, 1, true).translate(0, -0.5, 0);
  const g = new THREE.InstancedBufferGeometry();
  g.index = cone.index;
  for (const name of ['position', 'normal']) g.setAttribute(name, cone.attributes[name]);
  g.setAttribute('place', new THREE.InstancedBufferAttribute(new Float32Array(items.flatMap((i) => i.place)), 4));
  g.setAttribute('tint', new THREE.InstancedBufferAttribute(new Float32Array(items.flatMap((i) => i.tint)), 4));
  g.instanceCount = items.length;
  return g;
}

export function beam() {
  return new THREE.ShaderMaterial({
    uniforms: shared, transparent: true, depthWrite: false, side: THREE.FrontSide, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      attribute vec4 place, tint; // place.w er høyden
      uniform vec4 uLevels;
      ${BROKEN}
      varying vec3 vAt, vN, vTint; varying float vDown;
      void main() {
        float level = tint.a < 0.5 ? uLevels.x : tint.a < 1.5 ? uLevels.y : uLevels.z;
        float d = distance(place.xz, cameraPosition.xz);
        vTint = tint.rgb * level * lampOn(place.xz) * smoothstep(1.4, 3.2, d) * smoothstep(16.0, 11.0, d); // borte når du står i den
        vAt = place.xyz + position * vec3(1.0, place.w, 0.7);
        vN = normal; vDown = -position.y;
        gl_Position = dot(vTint, vec3(1.0)) > 0.001 ? projectionMatrix * viewMatrix * vec4(vAt, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform float uFog, uTime;
      varying vec3 vAt, vN, vTint; varying float vDown;
      void main() {
        vec3 to = vAt - cameraPosition;
        float edge = abs(dot(normalize(vN.xz), normalize(to.xz)));
        float dust = texture2D(uNoise, vAt.xz * 0.11 + vec2(uTime * 0.006, vAt.y * 0.16 - uTime * 0.009)).b;
        float light = edge * edge * edge * (1.0 - vDown) * smoothstep(0.0, 0.06, vDown) * (0.35 + 1.3 * smoothstep(0.3, 0.7, dust));
        gl_FragColor = vec4(vTint * light * (0.018 + min(uFog, 0.12) * 0.5), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

// Mørke flekker på gulvet der tunge ting står, så de ikke svever. Hvert sted er { at: [x, y, z], wide: [halv bredde, halv dybde], slope: [hellingen langs x, og langs z] }.
export function contacts(places) {
  const g = new THREE.InstancedBufferGeometry();
  const flat = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  g.index = flat.index;
  g.setAttribute('position', flat.attributes.position);
  g.setAttribute('place', new THREE.InstancedBufferAttribute(new Float32Array(places.flatMap((p) => p.at)), 3));
  g.setAttribute('shape', new THREE.InstancedBufferAttribute(new Float32Array(places.flatMap((p) => [...p.wide, ...(p.slope ?? [0, 0])])), 4));
  g.instanceCount = places.length;
  const mesh = new THREE.Mesh(g, contact);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1; // før flammene, så de ikke blir mørke nederst
  return mesh;
}
const contact = new THREE.ShaderMaterial({
  uniforms: shared, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  vertexShader: 'uniform float uFog; attribute vec3 place; attribute vec4 shape; varying vec2 vAt; varying float vSeen; void main() { vSeen = exp(-pow(distance(place, cameraPosition) * uFog, 1.35)); vAt = position.xz; vec2 out_ = vAt * shape.xy; gl_Position = projectionMatrix * viewMatrix * vec4(place + vec3(out_.x, dot(out_, shape.zw), out_.y), 1.0); }',
  fragmentShader: 'varying vec2 vAt; varying float vSeen; void main() { float a = max(1.0 - length(vAt), 0.0); gl_FragColor = vec4(0.0, 0.0, 0.0, min(1.5 * a, 0.8) * vSeen); }',
});

export function mist() {
  return new THREE.ShaderMaterial({
    uniforms: shared, transparent: true, depthWrite: false,
    vertexShader: /* glsl */`
      uniform float uTime;
      ${BILLBOARD}
      void main() {
        vUv = uv; vSeed = place.w; vTint = tint;
        vec3 centre = place.xyz + 0.35 * vec3(sin(uTime * 0.13 + place.w * 40.0), 0.25 * sin(uTime * 0.17 + place.w * 20.0), cos(uTime * 0.11 + place.w * 60.0));
        vec3 at = facing(centre, position.xy * size, true);
        // Nær og langt unna forsvinner røyken. Det sparer brillene for mye arbeid.
        vNear = smoothstep(0.5, 2.2, vDist) * smoothstep(17.0, 11.0, vDist);
        gl_Position = vNear > 0.0 ? projectionMatrix * viewMatrix * vec4(at, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform float uDay;
      varying vec2 vUv; varying vec4 vTint; varying float vSeed, vNear;
      ${FINISH}
      void main() {
        float n = texture2D(uNoise, vUv * 0.42 + vSeed * 7.0 + uTime * vec2(0.008, -0.005)).r;
        float shape = smoothstep(0.5, 0.05, distance(vUv, vec2(0.5)));
        float a = shape * smoothstep(0.28, 0.75, n) * 0.8 * vNear * (1.0 - 0.55 * uDay);
        gl_FragColor = vec4(finish(uFogColour * vTint.rgb), a);
        #include <colorspace_fragment>
      }`,
  });
}

// Kraftfelt: sekskanter av lys. uPower går fra 1 til 0 når det slås av.
// open er for det som står fritt under himmelen: da blir det svakere oppover, og slutter uten en kant.
export function field(colour = [0.2, 1, 0.45], strength = 1, { open = false } = {}) {
  return new THREE.ShaderMaterial({
    defines: open ? { OPEN: '' } : {},
    uniforms: { ...shared, uPower: { value: 1 }, uColour: { value: new THREE.Vector3(...colour) }, uStrength: { value: strength } },
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      varying vec2 vUv; varying vec3 vWorld;
      void main() {
        vUv = uv; // meter bortover, og 0 til 1 oppover
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform float uPower, uStrength, uDay; uniform vec3 uColour;
      varying vec2 vUv; varying vec3 vWorld;
      ${FINISH}
      float hex(vec2 p) {
        p = abs(p);
        return max(dot(p, vec2(0.5, 0.8660254)), p.x);
      }
      void main() {
        vec2 p = vec2(vUv.x, vWorld.y) * 3.4;
        vec2 s = vec2(1.0, 1.7320508);
        vec2 a = mod(p, s) - s * 0.5, b = mod(p - s * 0.5, s) - s * 0.5;
        vec2 cell = dot(a, a) < dot(b, b) ? a : b;
        float line = smoothstep(0.4, 0.49, hex(cell));
        vec2 id = p - cell;
        float n = texture2D(uNoise, id * 0.031 + uTime * vec2(0.02, 0.033)).r;
        float wave = smoothstep(0.12, 0.0, abs(fract(vWorld.y * 0.22 - uTime * 0.16) - 0.5));
        float hole = smoothstep(uPower - 0.15, uPower + 0.02, n * 0.7 + 0.25);   // slukner rute for rute
        float edge = smoothstep(0.93, 1.0, vUv.y) + smoothstep(0.05, 0.0, vUv.y);
        float light = 0.05 + 0.5 * line * (0.35 + n) + 0.25 * wave + 0.12 * smoothstep(0.5, 0.75, n) + 0.4 * edge;
        light *= uPower >= 1.0 ? 1.0 : (1.0 - hole);
        #ifdef OPEN
          light = max(light - 0.4 * smoothstep(0.93, 1.0, vUv.y), 0.0) * pow(1.0 - smoothstep(0.1, 1.0, vUv.y + 0.35 * (n - 0.5)), 1.5) * smoothstep(1.0, 0.85, vUv.y);
        #endif
        gl_FragColor = vec4(uColour * light * uStrength * smoothstep(0.0, 0.3, uPower) * (1.0 - 0.7 * uDay) * (1.0 - 0.94 * fogAmount(distance(vWorld, cameraPosition))), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

// Runder av en form der hver trekant har sine egne hjørner, så den blir en slitt stein og ikke en slipt diamant.
export function soften(g) {
  g.computeVertexNormals();
  const { position, normal } = g.attributes;
  const at = new Map();
  const key = (i) => `${Math.round(position.getX(i) * 500)},${Math.round(position.getY(i) * 500)},${Math.round(position.getZ(i) * 500)}`;
  for (let i = 0; i < position.count; i++) {
    const n = at.get(key(i)) ?? new THREE.Vector3();
    at.set(key(i), n.add(new THREE.Vector3().fromBufferAttribute(normal, i)));
  }
  for (let i = 0; i < position.count; i++) { const n = at.get(key(i)).clone().normalize(); normal.setXYZ(i, n.x, n.y, n.z); }
  return g;
}

// Vinden som tar i tøy. Kastene driver gjennom rommet, så det som henger ved siden av hverandre, løftes etter tur.
// loose er hvor løst tøyet henger: 0 øverst der det er festet, og 1 nederst. Svarer med hvor langt det flyttes, og hellingen bortover og oppover.
export const WIND = /* glsl */`
  uniform float uTime;
  vec3 wind(vec3 at, float loose) {
    float along = at.x + at.z;
    float gust = 0.45 + 0.55 * sin(uTime * 0.37 - along * 0.16) * sin(uTime * 0.23 + along * 0.07);
    float a = along * 2.6 + at.y * 1.4 - uTime * 1.7, b = along * 5.3 - at.y * 2.9 - uTime * 2.6;
    float much = loose * loose * (0.35 + 0.65 * gust);
    return much * vec3(0.65 * sin(a) + 0.35 * sin(b) + 0.5 * gust, 1.69 * cos(a) + 1.85 * cos(b), 0.91 * cos(a) - 1.0 * cos(b));
  }`;

// Løse ting: bordet, nøkkelen, poden. light er lyset der tingen står, glow er hvor mye den lyser selv.
// Er shine 0,6 eller mer, er det metall som speiler rommet. cloth er hvor mange meter tøy flytter seg i vinden nederst.
export function prop(colour, { glow = 0, light = [0.25, 0.3, 0.28], shine = 0.5, cloth = 0, ...rest } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { ...shared, uColour: { value: new THREE.Color(colour) }, uGlow: { value: glow }, uLight: { value: new THREE.Vector3(...light) }, uShine: { value: shine }, uSway: { value: cloth } },
    defines: { ...(shine >= 0.6 && !glow && { METAL: '' }), ...(cloth && { CLOTH: '' }) },
    vertexShader: /* glsl */`
      varying vec3 vNormal2, vWorld, vAt, vOwn;
      #ifdef CLOTH
        uniform float uSway;
        ${WIND}
      #endif
      void main() {
        vAt = position; vOwn = normal;
        vNormal2 = mat3(modelMatrix) * normal;
        vec4 w = modelMatrix * vec4(position, 1.0);
        #ifdef CLOTH
          vec3 out_ = normalize(mat3(modelMatrix) * vec3(0.0, 0.0, 1.0));
          vec3 blown = wind(w.xyz, smoothstep(2.2, 0.0, position.y));
          w.xyz += out_ * blown.x * uSway;
          vNormal2 -= (normalize(vec3(out_.z, 0.0, -out_.x)) * blown.y + vec3(0.0, blown.z, 0.0)) * uSway * sign(dot(vNormal2, out_));
        #endif
        vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform vec3 uColour, uLight; uniform float uGlow, uShine;
      varying vec3 vNormal2, vWorld, vAt, vOwn;
      ${FINISH}
      #ifdef METAL
        ${AROUND}
      #endif
      void main() {
        vec3 n = normalize(vNormal2);
        vec3 view = normalize(cameraPosition - vWorld);
        if (dot(n, view) < 0.0) n = -n;
        float top = 0.45 + 0.55 * n.y * 0.5 + 0.275;
        float rim = pow(1.0 - max(dot(n, view), 0.0), 3.0);
        float spark = pow(max(dot(reflect(-view, n), normalize(vec3(0.2, 1.0, 0.1))), 0.0), 24.0);
        // Slitt og ujevnt, så det ikke ser ut som ny plast. Det som lyser, er rent.
        vec3 side = abs(vOwn);
        #ifdef CLOTH
          vec2 flat_ = vAt.xy; // flekkene følger stoffet, ikke foldene
        #else
          vec2 flat_ = side.y > 0.6 ? vAt.xz : side.x > side.z ? vAt.zy : vAt.xy;
        #endif
        float grit = texture2D(uNoise, flat_ * 0.55).r * 0.6 + texture2D(uNoise, flat_ * 2.3).g * 0.4;
        float worn = uGlow > 0.0 ? 1.0 : 0.45 + 1.1 * smoothstep(0.25, 0.75, grit);
        spark *= uGlow > 0.0 ? 1.0 : grit;
        vec3 c = uColour * worn * uLight * top + uLight * (0.35 * rim + spark) * uShine;
        #ifdef METAL
          float dull = 0.65 - 0.4 * grit; // det slitte er mattest
          c += around(reflect(-view, n), dull) * mix(uColour, vec3(1.0), rim) * min(uShine, 1.2) * (0.35 + 0.65 * grit);
        #endif
        #ifdef CLOTH // lyset bak skinner svakt gjennom, og veven synes når du står nær
          c *= 0.35 + 0.95 * pow(abs(dot(n, normalize(view + vec3(view.z, 0.9, -view.x) * 0.8))), 1.4); // foldene får en lys og en mørk side
          c += uColour * uLight * 0.3 * (1.0 - abs(dot(n, view)));
          c *= 1.0 + 0.3 * smoothstep(1.6, 0.4, distance(vWorld, cameraPosition)) * sin(vAt.y * 900.0) * sin(vAt.x * 900.0);
        #endif
        float pulse = 0.82 + 0.18 * sin(uTime * 2.2);
        c += uColour * uGlow * pulse * (0.45 + 0.9 * rim);
        c = mix(c, uFogColour * uLight * 0.6, fogAmount(distance(vWorld, cameraPosition)) * (uGlow > 0.0 ? 0.5 : 1.0));
        gl_FragColor = vec4(finish(c, vWorld, uLight), 1.0);
        #include <colorspace_fragment>
      }`,
    ...rest,
  });
}

// Himmelen ute. Om dagen er den blå, med runde skyer, grønne åser og ei sol som smiler.
// Om natta er det skumring under en kuppel som romvesenene har bygget.
// ribs er ribbene i kuppelen. I arenaen har takbuene av stein tatt over for dem.
export function sky({ ribs = true } = {}) {
  return new THREE.ShaderMaterial({
    defines: ribs ? { RIBS: '' } : {}, uniforms: shared, side: THREE.BackSide, depthWrite: false,
    vertexShader: /* glsl */`
      varying vec3 vWay;
      void main() {
        vWay = position;
        gl_Position = (projectionMatrix * viewMatrix * vec4(cameraPosition + position * 60.0, 1.0)).xyww; // bak alt annet
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise;
      uniform float uDay, uLow; uniform vec4 uOmen, uOmenMoon;
      varying vec3 vWay;
      ${FINISH}
      vec3 darkSky(vec3 w, float up) {
        vec3 c = mix(vec3(0.075, 0.12, 0.085), vec3(0.008, 0.012, 0.026), smoothstep(0.0, 0.55, up));
        vec2 flat_ = w.xz / (up + 0.22);
        float cloud = texture2D(uNoise, flat_ * 0.11 + uTime * 0.003).r * 0.6 + texture2D(uNoise, flat_ * 0.27 - uTime * 0.005).g * 0.4;
        c *= 0.35 + 1.5 * smoothstep(0.35, 0.72, cloud);
        float rib = 0.0;
        #ifdef RIBS // ribbene i kuppelen
        float around = atan(w.z, w.x) * 24.0 / 6.2831853;
        rib = smoothstep(0.03, 0.0, abs(fract(around) - 0.5) * (1.0 - up)) + smoothstep(0.012, 0.0, abs(fract(up * 6.0) - 0.5) * 0.4);
        #endif
        #ifndef RIBS
        // Arenaen har ikke noe tak: en stor, arrete måne lavt over den store porten, og svarte, revne skyer som driver forbi den.
        {
          const vec3 MOON = vec3(0.052, 0.398, -0.916);
          float wide = 0.135 * uOmenMoon.x, off = acos(clamp(dot(w, MOON), -1.0, 1.0)) / wide;
          vec2 q = vec2(dot(w, normalize(cross(MOON, vec3(0.0, 1.0, 0.0)))), w.y - MOON.y * dot(w, MOON)) / wide;
          vec2 drift = vec2(atan(w.x, -w.z) * 0.42 + uTime * 0.0022, up * 1.5);
          float torn = texture2D(uNoise, drift).r * 0.62 + texture2D(uNoise, drift * vec2(2.3, 3.1) + 0.3).g * 0.38;
          float veil = smoothstep(0.47, 0.6, torn - 0.03 * smoothstep(1.3, 0.8, off)), lip = smoothstep(0.36, 0.5, torn) * (1.0 - smoothstep(0.5, 0.66, torn));
          float disc = smoothstep(1.0, 0.965, off), seas = texture2D(uNoise, q * 0.19 + 0.37).r, pits = texture2D(uNoise, q * 0.7).g;
          vec3 pale = vec3(1.0, 1.0, 0.9) * (0.34 + 0.9 * smoothstep(0.34, 0.66, seas)) * (0.8 + 0.4 * pits) * (1.0 - 0.35 * off * off) * smoothstep(-1.25, 0.35, q.x + 0.5 * q.y);
          float halo = exp(-1.5 * max(off - 1.0, 0.0)) + 0.16 * exp(-0.35 * max(off - 1.0, 0.0));
          // Når en boss er løs, skifter månen farge, vokser og farger skyene. Noen ganger er den formørket: svart, med en brennende ring.
          vec3 dye = mix(vec3(1.0), mix(uOmen.rgb, vec3(1.0), 0.12), uOmen.a); float dark = uOmenMoon.y;
          float ring = (exp(-14.0 * abs(off - 1.0)) + 0.32 * exp(-3.4 * max(off - 1.0, 0.0)) * (0.3 + 0.8 * texture2D(uNoise, vec2(atan(q.y, q.x) * 0.9, uTime * 0.02)).r * 1.3)) * smoothstep(0.965, 1.0, off);
          pale = mix(pale * dye * (1.0 + 0.25 * uOmen.a), vec3(0.004), dark);
          c = mix(c * 0.8 + vec3(0.05, 0.062, 0.075) * dye * (1.0 + 0.7 * uOmen.a) * halo * (1.0 - disc), pale, disc);
          c += uOmen.rgb * dark * ring * 1.5;
          c += uOmen.rgb * uOmen.a * (1.0 - disc) * (0.006 + 0.022 * smoothstep(0.3, 0.6, torn)) * exp(-0.5 * max(off - 1.0, 0.0));
          c = mix(c, vec3(0.006, 0.008, 0.012) + vec3(0.03, 0.037, 0.045) * dye * (1.0 + 0.3 * uOmen.a) * halo * (1.0 - 0.6 * veil), veil * 0.94 * (1.0 - 0.45 * dark * smoothstep(1.6, 1.0, off)));
          c += vec3(0.1, 0.113, 0.125) * dye * lip * halo * (1.0 - 0.7 * disc);
          c += uOmen.rgb * uOmenMoon.z * (0.25 * halo + 0.3 * lip);
          return c * mix(0.25, 1.0, smoothstep(0.1, 0.34, up)) + uFogColour * 0.13 * smoothstep(0.42, 0.02, up);
        }
        #endif
        // Tåka ligger langs bakken, så bare det øverste av himmelen synes.
        return (c + vec3(0.02, 0.1, 0.05) * rib * (0.25 + 0.4 * cloud)) * mix(0.1, 0.5, smoothstep(0.1, 0.8, up)) + uFogColour * 0.13 * smoothstep(0.42, 0.02, up);
      }
      vec3 brightSky(vec3 w, float up) {
        float gold = smoothstep(0.1, 0.6, uLow);
        vec3 c = mix(mix(vec3(0.5, 0.8, 1.15), vec3(1.5, 0.5, 0.16), gold), mix(vec3(0.05, 0.27, 0.95), vec3(0.16, 0.1, 0.32), gold), smoothstep(0.0, 0.6, up));
        // Sola. p er stedet på skiva, fra -1 til 1.
        float high = mix(0.42, 0.07, smoothstep(0.0, 0.7, uLow)); // midt foran deg når du kommer ut på gresset
        vec3 sun = normalize(vec3(0.22, high * 1.2, 0.975));
        vec3 right = normalize(cross(sun, vec3(0.0, 1.0, 0.0)));
        vec3 over = cross(right, sun);
        float ahead = dot(w, sun);
        vec2 p = vec2(dot(w, right), dot(w, over)) / mix(0.13, 0.21, smoothstep(0.15, 0.6, uLow)); // den vokser mens den synker
        float r = ahead > 0.0 ? length(p) : 9.0;
        vec3 shine = mix(vec3(1.0, 0.85, 0.35), vec3(1.0, 0.3, 0.06), gold);
        float ray = 0.5 + 0.5 * sin(atan(p.y, p.x) * 12.0 + uTime * 0.3);
        c += shine * (0.55 * exp(-1.1 * max(r - 1.0, 0.0)) + 0.25 * ray * smoothstep(2.1, 1.0, r));
        // Skyene.
        vec2 flat_ = w.xz / (up + 0.3);
        float puff = texture2D(uNoise, flat_ * 0.13 + uTime * 0.0016).r * 0.75 + texture2D(uNoise, flat_ * 0.5 + uTime * 0.002).g * 0.25;
        float cloud = smoothstep(0.55, 0.66, puff) * smoothstep(0.03, 0.2, up);
        vec3 white = mix(vec3(2.2), vec3(1.9, 0.62, 0.42), gold) * (0.72 + 0.28 * smoothstep(0.75, 0.55, puff));
        c = mix(c, white, cloud * 0.92 * smoothstep(1.3, 2.8, r));
        // Ansiktet. Når sola synker, slutter den å smile og åpner øynene.
        float disc = smoothstep(1.0, 0.95, r);
        float odd = smoothstep(0.18, 0.45, uLow);
        vec3 face = shine * mix(1.7, 2.4, gold);
        vec2 e = vec2(abs(p.x) - 0.33, p.y - 0.2);
        float happy = smoothstep(0.06, 0.02, abs(length(e + vec2(0.0, 0.06)) - 0.16)) * step(-0.05, e.y);
        float stare = smoothstep(0.2, 0.17, length(e));
        float pupil = smoothstep(0.08, 0.05, length(e));
        vec2 m = vec2(p.x, p.y + 0.12);
        float smile = smoothstep(0.07, 0.03, abs(length(m) - 0.42)) * step(m.y, -0.08);
        float gape = smoothstep(1.05, 0.95, length((p + vec2(0.0, 0.42)) / vec2(0.36, 0.2)));
        vec3 ink = vec3(0.35, 0.1, 0.01);
        face = mix(face, ink, max(happy, smile) * (1.0 - odd));
        face = mix(face, vec3(0.03, 0.0, 0.0), max(stare, gape) * odd);
        face += vec3(2.5, 0.5, 0.1) * pupil * odd;
        c = mix(c, face, disc);
        // Grønne åser i det fjerne.
        float turn = atan(w.z, w.x);
        float back = 0.1 + 0.035 * sin(turn * 5.0 + 1.0) + 0.02 * sin(turn * 11.0);
        float front = 0.05 + 0.03 * sin(turn * 7.0 + 4.0) + 0.012 * sin(turn * 16.0);
        vec3 hill = mix(vec3(0.3, 0.75, 0.22), vec3(0.34, 0.16, 0.07), gold);
        // Skogen på åsene: runde kroner, og tettere noen steder enn andre.
        float crowns = texture2D(uNoise, vec2(turn * 3.1, 0.2)).r * 0.6 + texture2D(uNoise, vec2(turn * 8.7, 0.6)).g * 0.4, stand = smoothstep(0.42, 0.62, texture2D(uNoise, vec2(turn * 0.45, 0.8)).b);
        float wood = back + stand * 0.034 * smoothstep(0.25, 0.75, crowns);
        vec3 far_ = hill * 1.05 + vec3(0.1, 0.16, 0.24) * (1.0 - gold);
        c = mix(c, mix(far_ * vec3(0.55, 0.72, 0.85), far_ * vec3(0.9, 0.98, 0.7), smoothstep(-0.02, 0.0, w.y - wood) * crowns), stand * smoothstep(0.004, -0.004, w.y - wood));
        c = mix(c, far_ * (0.86 + 0.28 * texture2D(uNoise, vec2(turn * 1.3, w.y * 7.0)).r), smoothstep(0.004, -0.004, w.y - back));
        return mix(c, hill * (0.65 + 3.0 * max(w.y, 0.0)), smoothstep(0.004, -0.004, w.y - front));
      }
      void main() {
        vec3 w = normalize(vWay);
        float up = max(w.y, 0.0);
        vec3 c = uDay > 0.0 ? brightSky(w, up) : vec3(0.0);
        c *= mix(0.8, 0.42, smoothstep(0.3, 0.62, uLow));
        if (uDay < 1.0) c = mix(darkSky(w, up), c, uDay);
        gl_FragColor = vec4(finish(c), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

// Tåkebanker som siger over gresset om natta.
export function banks() {
  return new THREE.ShaderMaterial({
    uniforms: shared, transparent: true, depthWrite: false,
    vertexShader: /* glsl */`
      uniform float uTime, uDay;
      ${BILLBOARD}
      void main() {
        vUv = uv; vSeed = place.w;
        vec3 centre = place.xyz + vec3(sin(uTime * 0.05 + place.w * 40.0), 0.0, cos(uTime * 0.04 + place.w * 70.0)) * 3.0;
        vec3 at = facing(centre, position.xy * size, true);
        gl_Position = uDay < 0.98 && vDist < 34.0 ? projectionMatrix * viewMatrix * vec4(at, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform float uDay;
      varying vec2 vUv; varying float vSeed, vDist;
      ${FINISH}
      void main() {
        float puff = texture2D(uNoise, vUv * vec2(0.55, 0.3) + vec2(uTime * 0.008 + vSeed, vSeed * 3.0)).r * 0.6 + texture2D(uNoise, vUv * vec2(1.3, 0.7) - uTime * 0.011).g * 0.4;
        vec2 p = vUv * 2.0 - 1.0;
        float shape = smoothstep(1.0, 0.2, length(p * vec2(1.0, 1.1))) * smoothstep(0.32, 0.66, puff);
        gl_FragColor = vec4(finish(uFogColour * 0.115), shape * 0.62 * (1.0 - uDay) * smoothstep(1.0, 4.0, vDist));
        #include <colorspace_fragment>
      }`,
  });
}

// Noen står i tåka og ser på deg. Går du nærmere, er det ingen der.
export function standing() {
  return new THREE.ShaderMaterial({
    uniforms: shared, transparent: true, depthWrite: false,
    vertexShader: /* glsl */`
      uniform float uDay;
      ${BILLBOARD}
      void main() {
        vUv = uv; vSeed = place.w;
        vec3 at = facing(place.xyz + vec3(0.0, size.y * 0.5, 0.0), position.xy * size, true);
        gl_Position = uDay < 0.5 && vDist < 24.0 && vDist > 6.5 ? projectionMatrix * viewMatrix * vec4(at, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform float uDay;
      varying vec2 vUv; varying float vSeed, vDist;
      ${FINISH}
      void main() {
        // Et tynt menneske med altfor lange armer og hodet på skakke.
        vec2 p = vec2((vUv.x - 0.5) * 1.1, vUv.y * 2.6);
        float tilt = (vSeed - 0.5) * 0.9;
        vec2 h = p - vec2(0.03 * tilt, 2.34);
        h = mat2(cos(tilt), -sin(tilt), sin(tilt), cos(tilt)) * h;
        float d = length(h / vec2(0.115, 0.17)) - 1.0;
        d = min(d * 0.13, abs(p.x) - 0.035 + 0.9 * step(2.2, p.y));                                                   // hals og rygg
        d = min(d, max(abs(p.x) - 0.1 - 0.09 * smoothstep(1.2, 2.05, p.y), max(1.15 - p.y, p.y - 2.1)));                  // kropp
        d = min(d, max(abs(abs(p.x) - 0.075) - 0.045, p.y - 1.25));                                                      // bein
        float arm = abs(abs(p.x) - 0.23 - 0.05 * sin(p.y * 2.4 + vSeed * 6.0)) - 0.024 - 0.02 * step(p.y, 0.75);
        d = min(d, max(arm, max(0.5 - p.y, p.y - 2.06)));                                                                // armer ned til knærne
        float body = smoothstep(0.03, -0.015, d);
        float seen = smoothstep(6.6, 9.5, vDist) * smoothstep(24.0, 15.0, vDist) * (1.0 - uDay * 2.0);
        vec2 e = vec2(abs(h.x) - 0.045, h.y - 0.02);
        float eye = smoothstep(0.017, 0.006, length(e)) * step(0.35, fract(vSeed * 5.0 + uTime * 0.03));
        gl_FragColor = vec4(finish(uFogColour * 0.012 + vec3(0.55, 0.6, 0.5) * eye * 0.5), body * seen * 0.9);
        #include <colorspace_fragment>
      }`,
  });
}

// Blomster i gresset. De er åpne om dagen og lukker seg når det blir mørkt.
// Gress og blomster legger seg bort fra det som er nær. up er hvor langt opp på strået punktet er, fra 0 til 1.
export const PUSH = /* glsl */`
  uniform vec4 uPush[6];
  vec3 pushed(vec3 root, float up) {
    vec2 aside = vec2(0.0);
    for (int i = 0; i < 6; i++) {
      vec3 d = root - uPush[i].xyz;
      float much = uPush[i].w > 0.0 ? max(0.0, 1.0 - length(d * vec3(1.0, 0.6, 1.0)) / uPush[i].w) : 0.0;
      aside += normalize(d.xz + 1e-4) * smoothstep(0.0, 0.7, much);
    }
    float far = min(length(aside), 1.0);
    return vec3(aside * 0.42, -0.45 * far).xzy * up * up;
  }`;

// Tuster av høyt gress. tint er lyset der de står.
export function tufts() {
  return new THREE.ShaderMaterial({
    uniforms: shared, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      uniform float uTime, uDay, uLow; uniform sampler2D uNoise;
      ${BILLBOARD}
      ${PUSH}
      ${CLOUDS}
      ${SUN}
      void main() {
        vUv = uv; vSeed = place.w; vTint = tint;
        vDist = distance(place.xyz, cameraPosition);
        // Ser du mot sola, skinner den gjennom stråene.
        vNear = uDay * pow(max(dot(normalize(place.xyz - cameraPosition), normalize(vec3(0.22, 0.42 * (1.0 - smoothstep(0.0, 0.7, uLow)) + 0.08, 0.975))), 0.0), 4.0);
        vec2 grown = size * vec2(1.0, smoothstep(24.0, 17.0, vDist)); // vokser fram når du nærmer deg
        vec3 at = facing(place.xyz + vec3(0.0, grown.y * 0.5, 0.0), position.xy * grown, true);
        // Vindkast som går i bølger over bakken. Gresset legger seg og blir lysere der de går.
        float gust = smoothstep(0.45, 0.75, textureLod(uNoise, place.xz * 0.018 - uTime * vec2(0.03, 0.017), 0.0).a);
        at.xz += uv.y * uv.y * (0.09 * vec2(sin(uTime * 1.1 + place.x), cos(uTime * 0.9 + place.z)) + gust * (0.2 + 0.05 * sin(uTime * 5.0 + place.x * 3.0)) * vec2(0.87, 0.5));
        at += pushed(place.xyz, uv.y) * size.y * 1.6;
        vTint.rgb *= (1.0 + 0.35 * gust * uv.y) * mix(1.0, cloudShade(textureLod(uNoise, CLOUDS(place.xz), 0.0).b), uDay);
        // Strået står i skygge når bakken under det gjør det.
        float sunny = sunlit(place.xyz + vec3(0.0, 0.15, 0.0), vec3(0.0));
        vTint.rgb *= mix(vec3(1.0), mix(vec3(0.42, 0.52, 0.66), vec3(1.15, 1.1, 0.95), sunny), uDay); vNear *= sunny;
        gl_Position = vDist < 24.0 ? projectionMatrix * viewMatrix * vec4(at, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uDaylight; uniform float uDay, uLow;
      varying vec2 vUv; varying vec4 vTint; varying float vSeed, vDist, vNear;
      ${FINISH}
      void main() {
        // To lag med smale strå som bøyer seg hver sin vei. Det bakerste er mørkere, så tusten får dybde.
        float id = 0.0, edge = 1.0, back = 0.0;
        for (int k = 0; k < 2; k++) {
          float layer = float(k);
          float lean = fract(vSeed * 7.3 + layer * 0.43) - 0.5;
          float x = (vUv.x + lean * 0.3 * vUv.y * vUv.y) * (11.0 + 3.0 * layer) + vSeed * 9.0 + layer * 31.0;
          float cell = floor(x);
          float r = fract(sin(cell * 91.7 + vSeed * 50.0) * 437.5);
          float side = 1.0 - pow(abs(vUv.x * 2.0 - 1.0), 2.0); // lavere ut mot sidene, så kortet ikke får en rett kant
          float tall = (0.35 + 0.65 * r) * (0.25 + 0.75 * side);
          float up = vUv.y / tall;
          float bend = (fract(r * 17.3) - 0.5) * 0.55 * up * up;
          float across = abs(fract(x) - 0.5 - bend);
          // Lenger unna er stråene litt bredere, ellers blinker de når du rører på hodet.
          float wide = (0.2 + 0.012 * vDist) * (1.0 - up * up);
          if (up < 1.0 && across < wide) { id = r; edge = across / wide; back = layer; break; }
        }
        if (edge >= 1.0) discard;
        vec3 light = vTint.rgb * uDaylight;
        vec3 tip = mix(vec3(0.17, 0.27, 0.08), vec3(0.33, 0.31, 0.13), smoothstep(0.55, 1.0, id)); // noen strå er tørre
        vec3 c = mix(vec3(0.025, 0.05, 0.015), tip, pow(max(vUv.y, 0.0), 0.8)) * (0.75 + 0.5 * fract(id * 7.1)) * (1.0 - 0.4 * back) * (1.12 - 0.3 * edge) * light * mix(vec3(3.0), mix(vec3(2.3, 2.7, 1.2), vec3(1.5), smoothstep(0.2, 0.6, uLow)), uDay);
        c += vNear * vec3(0.42, 0.4, 0.07) * light * vUv.y * (1.0 - 0.6 * edge) * (1.0 - 0.6 * back);
        c = mix(c, uFogColour * light * 0.6, fogAmount(vDist));
        gl_FragColor = vec4(finish(c), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

// Slår sammen mange små former til én, så de tegnes i én omgang.
export function join(list) {
  const out = new THREE.BufferGeometry();
  const arrays = { position: [], normal: [], uv: [] };
  const index = [];
  let first = 0;
  for (const g of list) {
    for (const name of Object.keys(arrays)) arrays[name].push(...g.attributes[name].array);
    index.push(...[...g.index.array].map((i) => i + first));
    first += g.attributes.position.count;
    g.dispose();
  }
  for (const [name, data] of Object.entries(arrays)) out.setAttribute(name, new THREE.Float32BufferAttribute(data, name === 'uv' ? 2 : 3));
  out.setIndex(index);
  return out;
}
