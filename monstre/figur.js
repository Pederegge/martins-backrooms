// Henter en figur fra Blender og gir den lys, tåke og bevegelser som passer inn i rommet.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/loaders/GLTFLoader.js';
import { clone } from '../vendor/utils/SkeletonUtils.js';
import { CELL } from '../verden/bane.js';
import { FILM, shared } from '../verden/flater.js';
import { Sway } from './fjaer.js';
import { EYE, FACE, leanOf, lipsOf, livingEye, livingMouth, lidOf, mouthOf } from './liv.js';
import { chosenApe } from './valgt.js';
import { ink, toon } from './strek.js';
import { sew } from './sy.js';
import { Rot, rotOf } from './raate.js';
import { FOLDS, bodyUniforms, embody, kinOf, study, tickBodies } from './livsform.js';

export const SIX = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const tone = new THREE.Vector3();
const NIGHT = new THREE.Vector3(1, 1, 1);
const FLESH = [0.2, 0.1, 0.07]; // fargen på lyset som skinner gjennom tynn hud. Dempet rødt, så det ikke ligner kjøtt
const DRIED = 0.8;  // så mye av det røde i huden på monstrene som er tørket inn. 0 er friskt blod, slik figurene er malt
const PACES = new Set(['Gå', 'Løp', 'Jakt']);
const LOOK_AGAIN = 0.12; // sekunder mellom hver gang lyset rundt figuren regnes ut på nytt

const files = new Map();
const PATIENCE = 12_000; // millisekunder før et forsøk regnes som mislykket
const TRIES = 3; // nettet i brillene kan svikte et øyeblikk, så vi prøver flere ganger før vi gir opp

async function fetchFigure(url) {
  for (let i = 1; ; i++) {
    try {
// Et forsøk som har stoppet, må avbrytes. Ellers venter det neste på det.
      const answer = await fetch(url, { signal: AbortSignal.timeout(PATIENCE) });
      if (!answer.ok) throw new Error(`The download failed (${answer.status}).`);
      return await new GLTFLoader().parseAsync(await answer.arrayBuffer(), url.slice(0, url.lastIndexOf('/') + 1));
    } catch (error) {
      if (i >= TRIES) throw error;
      await new Promise((next) => { setTimeout(next, 700 * i); });
    }
  }
}

export function loadFigure(path) {
  if (!files.has(path)) {
    const file = fetchFigure(new URL(path, import.meta.url).href);
    files.set(path, file);
    file.catch(() => files.delete(path));
  }
  return files.get(path);
}

// Slipper en figur som ingen bruker lenger, så den ikke tar plass i minnet. scene er alt som er i rommet nå.
export async function dropFigure(path, scene) {
  const file = await files.get(path)?.catch(() => null);
  if (!file) return;
  const mine = new Set();
  file.scene.traverse((o) => { if (o.isMesh) mine.add(o.geometry); });
  let used = false;
  scene.traverse((o) => { if (o.isMesh && mine.has(o.geometry)) used = true; });
  if (used) return;
  files.delete(path);
  file.scene.traverse((o) => {
    if (!o.isMesh) return;
    o.geometry.dispose();
    const look = o.userData.original ?? o.material;
    look.map?.dispose();
    look.dispose();
  });
}

// Hud på nært hold: folder, porer og knuter som fanger lyset. Regnes ut fra stedet på kroppen, så ingen skjøter synes.
// Bildet figuren er malt med, har for få punkter til å tåle at du står helt inntil. Bare de nærmeste får dette.
const SKIN = `
        float close = uSkin * uFine * smoothstep(4.5, 1.6, length(vView)) * (1.0 - vCut);
        if (close > 0.01) {
          vec2 s1 = vSpot.xy + vSpot.z * vec2(0.71, 0.62), s2 = vSpot.zy * vec2(1.0, 0.93) - vSpot.x * vec2(0.66, 0.74);
          vec2 folds = texture2D(uNoise, s1 * vec2(1.1, 3.4)).rg + texture2D(uNoise, s2 * vec2(1.3, 3.1)).rg;
          vec2 pores = texture2D(uNoise, s1 * 9.0).rg + texture2D(uNoise, s2 * 8.3).rg;
          float crease = abs(folds.r - 1.0);                       // tynne, dype streker der huden bretter seg
          // Er strekene tynnere enn et punkt på skjermen, flates de ut. Ellers flimrer huden når du beveger hodet.
          float fine = fwidth(folds.r), thin_ = 0.16 / (0.16 + 3.0 * fine);
          float grain = 1.0 / (1.0 + 60.0 * fwidth(pores.r) * fwidth(pores.r));
          float high = 0.0085 * thin_ * smoothstep(0.0, 0.16 + 3.0 * fine, crease) + 0.006 * folds.g + 0.0035 * grain * pores.r * smoothstep(3.2, 1.2, length(vView));
          float bone = smoothstep(0.30, 0.62, min(outgoingLight.r, min(outgoingLight.g, outgoingLight.b))); // tenner og klør er glatte
          vec3 px = dFdx(vView), py = dFdy(vView);
          vec3 r1 = cross(py, wN), r2 = cross(wN, px);
          float det = dot(px, r1);
          vec3 slope = sign(det) * (dFdx(high) * r1 + dFdy(high) * r2);
          slope /= max(abs(det), 1e-9);
          slope /= 1.0 + 0.8 * length(slope);
          wN = normalize(wN - close * (1.0 - bone) * slope);
          vec3 sq = wN * wN;
          vec3 own = sq.x * (wN.x > 0.0 ? uSix[0] : uSix[1]) + sq.y * (wN.y > 0.0 ? uSix[2] : uSix[3]) + sq.z * (wN.z > 0.0 ? uSix[4] : uSix[5]);
          six = mix(six, own, close);
          outgoingLight *= mix(1.0, (1.0 - 0.32 * thin_ * (1.0 - smoothstep(0.0, 0.14 + 3.0 * fine, crease))) * (0.84 + 0.30 * pores.g * 0.5 + 0.10 * folds.g), close * (1.0 - bone));
        }`;

// Rommet har ingen vanlige lamper å lyse på figuren med. Den får i stedet lyset fra seks kanter.
// kin er hva delen er laget av, se livsform.js.
export function litMaterial(from, common, extra = null, kin = null) {
  // Pupillene lyser litt av seg selv, også i mørket.
  const uniforms = { ...common, uGlow: { value: (from.emissive ?? new THREE.Color(0)).clone().multiplyScalar(from.emissiveIntensity ?? 1) } };
  if (Math.max(...uniforms.uGlow.value) > 0) uniforms.uDried = { value: 0 }; // øyne som lyser, beholder fargen
  if (from.name === EYE || Math.max(...uniforms.uGlow.value) > 0) uniforms.uSkin = { value: 0 }; // øyne er blanke
  const m = new THREE.MeshBasicMaterial({ color: from.color, map: from.map, vertexColors: from.vertexColors, side: from.side, alphaTest: from.alphaTest });
  m.userData.glow = uniforms.uGlow.value;
  // spot og along er stedet og retningen på selve tingen. Samles flere i ett kall, følger de med ved siden av, se sammekall.js.
  m.onBeforeCompile = (shader) => {
    const acts = Boolean(common.uFaceBrow); // ansiktet tegnes av mimikk.js
    Object.assign(shader.uniforms, uniforms);
    if (acts) for (const k in common) if (k.startsWith('uFace')) shader.uniforms[k] = common[k];
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\n#ifdef USE_BATCHING\nattribute vec3 spot, along;\n#else\n#define spot position\n#define along normal\n#endif\nuniform vec3 uSix[6];\nuniform float uFront;\nuniform float uCut;\nuniform float uMine;\nuniform vec3 uNeck;\nattribute float head;\nattribute float arm;\nattribute float dott;\nvarying float vDott;\nvarying float vHead;\nvarying float vCut;\nvarying vec3 vSpot;\nvarying vec3 vSix;\nvarying vec3 vWn;\nvarying vec3 vView;')
      // Er hodet borte, samles alt i det i halsen, og den lukker seg.
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDott = dott;\nvSpot = spot;\nvHead = head;\nvCut = uCut * head;\nif (vCut > 0.5) transformed = uNeck;\nif (uMine > 0.0) vCut = arm - 1.0;')
      .replace('#include <fog_vertex>', `#include <fog_vertex>
        #ifndef USE_SKINNING
          vec3 transformedNormal = normalMatrix * normal; // det figuren holder i, har ikke egne knokler
        #endif
        vec3 wn = inverseTransformDirection(normalize(transformedNormal), viewMatrix);
        vWn = wn;
        vView = (modelMatrix * vec4(transformed, 1.0)).xyz - cameraPosition;
        vec3 sq = wn * wn;
        vSix = sq.x * (wn.x > 0.0 ? uSix[0] : uSix[1]) + sq.y * (wn.y > 0.0 ? uSix[2] : uSix[3]) + sq.z * (wn.z > 0.0 ? uSix[4] : uSix[5]);
        // Med uFront på 1 tegnes figuren foran alt annet, men skygger fortsatt riktig for seg selv.
        gl_Position.z = mix(gl_Position.z, gl_Position.z * 0.05 - gl_Position.w * 0.95, uFront);`);
    shader.fragmentShader = shader.fragmentShader
      // Dottene i pelsen er mørke ved roten og lyse i tuppen, se dotter.js.
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= 1.0 + (vDott > 0.0 ? 0.30 : 0.34) * vDott;')
      .replace('#include <common>', `${FILM}\n#include <common>\nvarying float vDott;\nuniform vec3 uShade;\nuniform vec3 uFlesh;\nuniform float uDried;\nuniform float uFade;\nvarying vec3 vSpot;\nuniform vec3 uGrade;\nuniform vec3 uHaze;\nuniform float uHazeMix;\nuniform vec3 uGlow;\nuniform vec3 uAura;\nuniform float uSpots;\nuniform float uPale;\nuniform vec3 uLamp;\nuniform vec3 uLampAt;\nuniform vec3 uKey[2];\nuniform vec3 uKeyAt[2];\nuniform vec3 uSix[6];\nuniform float uWet;\nuniform float uTorch;\nuniform float uUnder;\nuniform sampler2D uNoise;\nuniform float uFine;\nuniform float uSkin;\nuniform float uPlush;\nuniform float uFur;\nuniform float uRim;\nuniform vec4 uMoonlight, uBlaze;\nuniform float uMine;\nvarying vec3 vSix;\nvarying vec3 vWn;\nvarying vec3 vView;\nvarying float vCut;\nvarying float vHead;`)
      .replace('#include <opaque_fragment>', `
        // Kroppen din når du er et monster: innsiden av den tegnes aldri, og det som er helt oppi øynene, løser seg opp.
        if (uMine > 0.0) {
          if (!gl_FrontFacing) discard;
          float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          if (length(vView) < uMine * (1.0 + 0.45 * grain)) discard;
          if (-vCut > 0.2 + 0.12 * grain) discard; // armen slutter jevnt ved skulderen
        }
        vec3 wN = normalize(vWn), six = vSix;
        ${SKIN}
        // STOFF
        // Pelsen til apene: korte strøk på nært hold, bare der det er pels og ikke hud.
        if (uFur > 0.0 && uFine > 0.0) {
          float close_ = uFur * uFine * smoothstep(1.9, 0.5, length(vView)) * (1.0 - smoothstep(0.4, 0.6, vHead)) * (1.0 - smoothstep(0.17, 0.28, min(outgoingLight.r, min(outgoingLight.g, outgoingLight.b))));
          if (close_ > 0.01) {
            float bend = texture2D(uNoise, vSpot.xy * 3.0 + vSpot.z * 2.0).r * 0.05;
            float long_ = texture2D(uNoise, vec2(vSpot.x * 34.0 + vSpot.z * 29.0, vSpot.y * 6.0) + bend * 9.0).g + 0.6 * texture2D(uNoise, vec2(vSpot.x * 71.0 - vSpot.z * 63.0, vSpot.y * 12.0) + bend * 14.0).r - 0.8;
            outgoingLight *= 1.0 + close_ * 0.9 * long_;
          }
        }
        // Plysj: små tråder på nært hold, og en lys lugg i kanten.
        if (uPlush > 0.0) {
          float turned = 1.0 - max(0.0, -dot(normalize(vView), wN));
          float threads = texture2D(uNoise, (vSpot.xy + vSpot.z * vec2(0.71, 0.62)) * vec2(61.0, 23.0)).g + texture2D(uNoise, (vSpot.zy - vSpot.x * vec2(0.66, 0.74)) * vec2(57.0, 26.0)).r - 1.0;
          float bright = smoothstep(0.12, 0.3, outgoingLight.g + outgoingLight.r);
          outgoingLight *= 1.0 + uPlush * bright * (0.38 * threads * uFine * smoothstep(3.5, 1.0, length(vView)) + 0.45 * turned * turned);
        }
        // Det røde på monstrene er mørkt og tørt, ikke friskt blod.
        float raw = smoothstep(0.25, 0.7, (outgoingLight.r - max(outgoingLight.g, outgoingLight.b)) / (outgoingLight.r + 0.004));
        raw *= smoothstep(0.2, 0.07, (outgoingLight.g - outgoingLight.b) / (outgoingLight.r + 0.004)); // oransje øyne beholder fargen
        outgoingLight = mix(outgoingLight, (0.45 * outgoingLight.r + 0.4 * outgoingLight.g + 0.15 * outgoingLight.b) * vec3(0.78, 0.66, 0.54), raw * uDried);
        outgoingLight = mix(outgoingLight, vec3(0.02, 0.018, 0.016), smoothstep(0.02, 0.4, vCut));
        vec3 sheen = vec3(0.0);
        vec3 torch = vec3(0.0);
        if (uTorch > 0.0) {
          // Et svakt lys fra deg selv, så du ser det når det er nær.
          float facing = max(0.0, -dot(normalize(vView), wN));
          // I jumpscarene kommer lyset nedenfra. Da blir øyehulene og panna svarte.
          float below = max(0.0, 0.15 - wN.y * 0.85 + facing * 0.25);
          facing = mix(facing, below, uUnder);
          torch = mix(vec3(1.0, 0.94, 0.82), vec3(1.0, 0.80, 0.66), uUnder) * uTorch * (0.12 + 0.88 * facing * facing) / (1.0 + 0.12 * dot(vView, vView));
        }
        if (uWet > 0.0) {
          // Våt hud speiler lyset i rommet. Det mørke er våtest, og ytterkantene skinner mest.
          vec3 n = wN;
          vec3 view = normalize(vView);
          vec3 r = reflect(view, n);
          vec3 rq = r * r;
          vec3 room = rq.x * (r.x > 0.0 ? uSix[0] : uSix[1]) + rq.y * (r.y > 0.0 ? uSix[2] : uSix[3]) + rq.z * (r.z > 0.0 ? uSix[4] : uSix[5]);
          float red = clamp((outgoingLight.r - outgoingLight.g) * 5.0, 0.0, 1.0);
          float rim = pow(1.0 - clamp(-dot(view, n), 0.0, 1.0), 4.0);
          float spot = pow(max(r.y * 0.85 + 0.15, 0.0), 14.0);
          sheen = uWet * (0.35 + 0.65 * red) * (room * (0.03 + 0.30 * rim) + uSix[2] * spot * 0.28);
          // Står det et lys bak, skinner det gjennom huden der den er tynnest.
          vec3 vq = view * view;
          vec3 behind = vq.x * (view.x > 0.0 ? uSix[0] : uSix[1]) + vq.y * (view.y > 0.0 ? uSix[2] : uSix[3]) + vq.z * (view.z > 0.0 ? uSix[4] : uSix[5]);
          float thin = 1.0 - clamp(-dot(view, n), 0.0, 1.0);
          sheen += uWet * behind * uFlesh * thin * thin;
        }
        // De to sterkeste lampene i nærheten gir retning: lys på den ene siden, og en tynn kant av lys når de står bak.
        vec3 keyed = vec3(0.0);
        for (int i = 0; i < 2; i++) {
          if (uKey[i].r + uKey[i].g + uKey[i].b < 0.002) continue;
          vec3 to = normalize(uKeyAt[i] - cameraPosition - vView), n = wN, eye = -normalize(vView);
          float turned = dot(n, to), edge = 1.0 - max(dot(n, eye), 0.0);
          float spot = pow(max(dot(n, normalize(to + eye)), 0.0), 26.0);
          keyed += uKey[i] * (outgoingLight * max(turned, 0.0) * 2.2 + (0.09 + 0.3 * outgoingLight) * smoothstep(-0.25, 0.6, turned) * edge * edge * edge * 2.6 + (0.04 + 0.12 * uWet) * spot * step(0.0, turned));
        }
        sheen += keyed;
        // På avstand får kanten lys fra rommet rundt, så monstrene skiller seg fra mørket bak.
        if (uRim > 0.0) {
          float out_ = 1.0 - max(-dot(normalize(vView), wN), 0.0);
          vec3 around_ = (uSix[0] + uSix[1] + uSix[4] + uSix[5] + 0.6 * uSix[2]) * 0.22;
          sheen += uRim * 0.62 * around_ / (0.12 + dot(around_, vec3(0.33))) * out_ * out_ * out_ * (0.4 + 0.6 * max(wN.y + 0.4, 0.0)) * smoothstep(1.2, 4.5, length(vView));
        }
        // I arenaen på Quest 3: kaldt måneskinn ovenfra og bakfra, og varmt lys fra ilden i porten. Det tegner kroppen mot den mørke muren.
        if (uMoonlight.w > 0.0) {
          vec3 see_ = -normalize(vView); float turn_ = 1.0 - max(dot(see_, wN), 0.0), lip_ = smoothstep(0.12, 0.85, turn_); lip_ *= lip_;
          vec3 skin_ = outgoingLight + 0.035;
          float moon_ = smoothstep(-0.15, 0.75, dot(wN, uMoonlight.xyz));
          sheen += uMoonlight.w * vec3(0.50, 0.66, 0.95) * moon_ * 0.22 * skin_;
          sheen += uMoonlight.w * vec3(0.50, 0.66, 0.95) * lip_ * smoothstep(-0.2, 0.6, dot(wN, uMoonlight.xyz)) * (0.16 + 0.9 * skin_);
          vec3 fire_ = uBlaze.xyz - cameraPosition - vView; float away_ = length(fire_); fire_ /= away_;
          float warm_ = 2.2 * uBlaze.w * pow(max(0.0, 1.0 - away_ / 26.0), 1.5);
          sheen += vec3(1.0, 0.36, 0.07) * warm_ * (1.1 * skin_ * smoothstep(-0.2, 0.8, dot(wN, fire_)) + lip_ * smoothstep(-0.45, 0.35, dot(wN, fire_)) * (0.55 + 1.5 * skin_));
        }
        outgoingLight = mix(outgoingLight * (six + torch) + sheen + uGlow, uHaze * (0.02 + six * 0.55), uHazeMix);
        outgoingLight = film(outgoingLight);
        outgoingLight *= mix(uShade, uGrade, smoothstep(0.0, 0.3, dot(outgoingLight, vec3(0.33))));
        // Gule flekker i huden kan lyse av seg selv, og synes da lenger enn resten.
        outgoingLight += uSpots * diffuseColor.rgb * smoothstep(0.12, 0.3, min(diffuseColor.r, diffuseColor.g) - diffuseColor.b) * (1.0 - 0.75 * uHazeMix);
        // Et skjær når en evne virker på figuren, sterkest langs kanten, så ansiktet fortsatt synes.
        float edge = 1.0 - abs(dot(normalize(vView), wN));
        outgoingLight += uAura * (0.35 + 2.4 * edge * edge);
        // Et spøkelse har nesten ingen farge igjen, og er mørkere enn det var.
        outgoingLight = mix(outgoingLight, dot(outgoingLight, vec3(0.3, 0.55, 0.15)) * vec3(0.42, 0.58, 0.66), uPale);
        // En lampe figuren har med seg selv, som agnet foran ålen.
        if (uLamp.g > 0.0) {
          vec3 to = uLampAt - cameraPosition - vView;
          float near = length(to);
          vec3 n = wN;
          float hit = max(0.0, dot(n, to / near) * 0.85 + 0.15);
          float shine = pow(max(0.0, dot(n, normalize(to / near - normalize(vView)))), 24.0);
          outgoingLight += uLamp * (diffuseColor.rgb * hit * 1.8 + 0.35 * shine) / (0.5 + 0.22 * near * near) * (1.0 - 0.7 * uHazeMix);
        }
        // Hodet som slås av, går i oppløsning i lys.
        if (uFade > 0.0) {
          vec3 cell = floor(vSpot * 46.0);
          float bit = 0.75 * fract(sin(dot(cell, vec3(12.99, 78.23, 37.7))) * 43758.5) + 0.25 * fract(sin(dot(floor(vSpot * 120.0), vec3(39.3, 11.1, 83.2))) * 24634.6);
          if (bit < uFade) discard;
          outgoingLight = mix(outgoingLight, vec3(0.75, 1.0, 0.95), smoothstep(0.22, 0.0, bit - uFade) * 0.95) + vec3(0.1, 0.2, 0.19) * uFade;
        }
        #include <opaque_fragment>`);
    if (from.name === EYE && from.map) livingEye(shader, acts);
    if (from.name === FACE) livingMouth(shader, acts);
    if (kin) embody(shader, kin, common.body);
    extra?.(shader);
  };
  m.customProgramCacheKey = () => `figur ${from.name === EYE && Boolean(from.map)} ${from.name === FACE} ${(from.name === EYE || from.name === FACE) && Boolean(common.uFaceBrow)} ${extra?.name ?? ''} ${kin ?? ''}`;
  return m;
}

// Skriver ned hvor mye hvert punkt hører til hodet, og hvor halsen er.
function markHead(mesh, neck) {
  const { skeleton, geometry } = mesh;
  const at = skeleton.bones.findIndex((b) => b.name === 'Hode');
  if (at < 0) return;
  neck.setFromMatrixPosition(skeleton.boneInverses[at].clone().invert().premultiply(mesh.bindMatrixInverse));
  if (geometry.attributes.head) return;
  const own = new Set();
  skeleton.bones[at].traverse((b) => own.add(skeleton.bones.indexOf(b)));
  const { skinIndex, skinWeight, position } = geometry.attributes;
  const head = new Float32Array(position.count);
  for (let i = 0; i < head.length; i++) for (let k = 0; k < 4; k++) if (own.has(skinIndex.getComponent(i, k))) head[i] += skinWeight.getComponent(i, k);
  geometry.setAttribute('head', new THREE.BufferAttribute(head, 1));
}

// Hvor mye hvert punkt hører til en knokkel og det som henger i den. Hodet er alt regnet ut.
const shares = new WeakMap();
function shareOf(mesh, name) {
  const { geometry, skeleton } = mesh;
  if (name === 'Hode') return geometry.attributes.head;
  if (!shares.has(geometry)) shares.set(geometry, {});
  const known = shares.get(geometry);
  if (known[name] !== undefined) return known[name];
  const at = skeleton?.bones.findIndex((b) => b.name === name) ?? -1;
  if (at < 0) return known[name] = null;
  const own = new Set();
  skeleton.bones[at].traverse((b) => own.add(skeleton.bones.indexOf(b)));
  const { skinIndex, skinWeight, position } = geometry.attributes;
  const share = new Float32Array(position.count);
  for (let i = 0; i < share.length; i++) for (let k = 0; k < 4; k++) if (own.has(skinIndex.getComponent(i, k))) share[i] += skinWeight.getComponent(i, k);
  return known[name] = new THREE.BufferAttribute(share, 1);
}

// Hodet slik det er akkurat nå, som en egen, løs form. Origo er i halsen. Med et annet navn er det en arm, og da er origo i skulderen.
export function looseHead(figure, name = 'Hode') {
  const Hode = figure.bones[name];
  if (!Hode) return null;
  const bone = new THREE.Bone();
  const neck = Hode.getWorldPosition(new THREE.Vector3());
  const skeleton = new THREE.Skeleton([bone], [new THREE.Matrix4()]);
  const [p, n] = [new THREE.Vector3(), new THREE.Vector3()];
  const fade = bone.userData.fade = { value: 0 };
  for (const mesh of figure.meshes) {
    const { geometry } = mesh;
    if (!mesh.material.visible || !mesh.visible) continue; // panser som er slått av, og den andre utgaven av bamsen
    const { position, normal, uv, color } = geometry.attributes;
    const head = mesh.isSkinnedMesh ? shareOf(mesh, name) : null;
    if (!head || !geometry.index) continue;
    const { index } = geometry;
    const from = new Map();
    const order = [];
    for (let i = 0; i < index.count; i += 3) {
      const three = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
      if (!three.some((k) => head.getX(k) > 0.5)) continue;
      for (const k of three) {
        if (!from.has(k)) from.set(k, from.size);
        order.push(from.get(k));
      }
    }
    if (!order.length) continue;
    const count = from.size;
    const out = { position: new Float32Array(count * 3), normal: new Float32Array(count * 3), uv: new Float32Array(count * 2), lag: geometry.attributes.lag && new Float32Array(count * 4), color: color && new Float32Array(count * color.itemSize) };
    for (const [k, i] of from) {
      const inside = head.getX(k) > 0.5;
      if (inside) {
        p.fromBufferAttribute(position, k);
        n.fromBufferAttribute(normal, k).multiplyScalar(0.01).add(p);
        mesh.applyBoneTransform(k, p);
        mesh.applyBoneTransform(k, n);
        p.applyMatrix4(mesh.matrixWorld);
        n.applyMatrix4(mesh.matrixWorld).sub(p).normalize();
        p.sub(neck);
      } else { p.set(0, 0, 0); n.set(0, -1, 0); }
      out.position.set([p.x, p.y, p.z], i * 3);
      out.normal.set([n.x, n.y, n.z], i * 3);
      if (uv) out.uv.set([uv.getX(k), uv.getY(k)], i * 2);
      if (out.lag) for (let c = 0; c < 4; c++) out.lag[i * 4 + c] = geometry.attributes.lag.getComponent(k, c);
      if (color) for (let c = 0; c < color.itemSize; c++) out.color[i * color.itemSize + c] = color.getComponent(k, c);
    }
    const g = new THREE.BufferGeometry();
    g.setIndex(order);
    for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2], ['lag', 4], ['color', color?.itemSize]]) if (out[name]) g.setAttribute(name, new THREE.BufferAttribute(out[name], size));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(count * 4), 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(Float32Array.from({ length: count * 4 }, (_, i) => (i % 4 ? 0 : 1)), 4));
    const loose = new THREE.SkinnedMesh(g, litMaterial(mesh.userData.original, { ...figure.uniforms, body: figure.uniforms.body, uCut: { value: 0 }, uFront: { value: 0 }, uFade: fade }, null, mesh.userData.kin));
    loose.frustumCulled = false;
    loose.bind(skeleton, new THREE.Matrix4());
    loose.bindMode = 'detached';
    bone.userData.meshes = [...(bone.userData.meshes ?? []), loose];
  }
  if (!bone.userData.meshes) return null; // figuren tegnes ikke akkurat nå, så det er ikke noe hode å løsne
  bone.position.copy(neck);
  return bone;
}

// Lyset på en figur, og alt annet materialet trenger å vite om den.
export const figureUniforms = (wet = 0) => ({ uSix: { value: SIX.map(() => new THREE.Vector3()) }, uHaze: shared.uFogColour, uShade: shared.uShade, uGrade: shared.uGrade, uHazeMix: { value: 0 }, uFront: { value: 0 }, uAura: { value: new THREE.Vector3() }, uWet: { value: wet }, uFlesh: { value: new THREE.Vector3(...FLESH) }, uDried: { value: wet > 0 ? DRIED : 0 }, uFade: { value: 0 }, uTorch: { value: 0 }, uMine: { value: 0 }, uUnder: { value: 0 }, uNoise: shared.uNoise, uFine: shared.uFine, uSkin: { value: wet > 0 ? 1 : 0 }, uPlush: { value: 0 }, uRim: { value: 0 }, uMoonlight: shared.uMoonlight, uBlaze: shared.uBlaze, uWrong: { value: 0 }, uFur: { value: 0 }, uBlink: { value: 0 }, uMood: { value: new THREE.Vector4() }, uMouth: { value: mouthOf(chosenApe()) }, uLid: { value: lidOf() }, uLean: { value: leanOf(chosenApe()) }, uLips: { value: lipsOf(chosenApe()) }, uGaze: { value: new THREE.Vector2() }, uCut: { value: 0 }, uRot: { value: 0 }, uSpots: { value: 0 }, uPale: { value: 0 }, uLamp: { value: new THREE.Vector3() }, uLampAt: { value: new THREE.Vector3() }, uKey: { value: [new THREE.Vector3(), new THREE.Vector3()] }, uKeyAt: { value: [new THREE.Vector3(), new THREE.Vector3()] }, uNeck: { value: new THREE.Vector3() }, uDress: { value: new THREE.Vector2() }, uDye: { value: new THREE.Vector4(0, 0, 0, 0) }, uMark: { value: new THREE.Vector2() } });

export class Figure {
  // Med own: true får figuren sin egen kopi, så det kan være flere av samme slag i rommet.
  // whole syr delene som har strek sammen til én, så figuren tegnes med færre kall. Den svarer ja for delene som skal være med.
  constructor(file, light, { own = false, wet = 0, whole = null, form = null } = {}) {
    this.light = light;
    // En kopi får ikke med seg materialet figuren kom med når den allerede er tatt i bruk et annet sted.
    const first = [];
    file.scene.traverse((o) => { if (o.isMesh) first.push(o.userData.original?.isMaterial ? o.userData.original : o.material); });
    this.root = own ? clone(file.scene) : file.scene;
    this.root.position.set(0, 0, 0);
    this.root.rotation.set(0, 0, 0);
    this.root.scale.setScalar(1);
    this.uniforms = figureUniforms(wet);
    this.form = form;
    this.samples = null;
    this.wait = 0;
    this.bones = {};
    this.meshes = [];
    if (own && whole) sew(this.root, first, whole);
    const rots = this.root.getObjectByName('Råtten');
    if (form) {
      // Stoffet har sitt eget gjenskinn, og noen av dem egne folder.
      Object.defineProperty(this.uniforms, 'body', { value: bodyUniforms(form) }); // ikke en uniform selv
      this.uniforms.uSkin.value = FOLDS[form.kin] ?? 0;
      const parts = [];
      this.root.traverse((o) => { if (o.isMesh) parts.push(o); });
      study(parts, parts.map((o, i) => (o.userData.kin = kinOf(form, o.name, Boolean(first[i]?.map)))));
    }
    this.root.traverse((o) => {
      if (o.isBone) this.bones[o.name] = o;
      if (!o.isMesh) return;
      this.meshes.push(o);
      if (o.isSkinnedMesh) markHead(o, this.uniforms.uNeck.value);
      o.frustumCulled = false; // boksen rundt figuren følger ikke med når den bøyer seg
      o.userData.original = first[this.meshes.length - 1];
      o.material = litMaterial(o.userData.original, this.uniforms, o.userData.sewn ?? (rots && rotOf(o.name)) ?? (o.geometry.attributes._strek ? toon : null), o.userData.kin);
      if (o.geometry.attributes._strek) o.material.side = THREE.DoubleSide; // se toon i strek.js
    });
    if (own) ink(this); // figurer som er tegnet med strek
    this.rot = Rot.of(this);
    this.mixer = new THREE.AnimationMixer(this.root);
    this.actions = Object.fromEntries(file.animations.map((clip) => [clip.name.normalize('NFC'), this.mixer.clipAction(clip)]));
    this.now = null;
    this.raw = [];   // knoklene slik bevegelsen satte dem, og slik de ble vist
    this.blend = null;
    // Knoklene bevegelsene styrer. Halen, ørene og fingrene har andre ansvaret for når de ikke er med i noen av dem.
    this.led = new Set(file.animations.flatMap((clip) => clip.tracks.filter((t) => /\.(quaternion|position)$/.test(t.name)).map((t) => t.name.slice(0, t.name.lastIndexOf('.')))));
    if (this.bones.Hale1) this.sway = new Sway(this.root, this.bones);
  }

  // Lærer flere bevegelser fra en annen fil med samme skjelett.
  teach(file) {
    for (const clip of file.animations) {
      this.actions[clip.name.normalize('NFC')] ??= this.mixer.clipAction(clip);
      for (const t of clip.tracks) this.led.add(t.name.slice(0, t.name.lastIndexOf('.')));
    }
    this.raw.length = 0;
  }

  // Gir figuren noe å holde i. mesh sitter alt fast i en knokkel med samme navn i filen den kom fra.
  carry(mesh) {
    const own = mesh.clone();
    own.userData.original = mesh.material;
    own.material = litMaterial(mesh.material, this.uniforms);
    own.frustumCulled = false;
    this.bones[mesh.parent.name].add(own);
    this.meshes.push(own);
  }

  // Går mykt over til en ny bevegelse. speed er tempoet den spilles i.
  play(name, { speed = 1, fade = 0.25, once = false } = {}) {
    const next = this.actions[name];
    if (!next) return;
    if (this.now !== next) {
      next.reset();
      next.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat);
      next.clampWhenFinished = once;
      next.play();
      if (this.now) {
        // Fra gange til løp fortsetter den med samme hånd framme.
        if (PACES.has(name) && PACES.has(this.name)) next.time = (this.now.time / this.now.getClip().duration) * next.getClip().duration;
        this.soften(fade);
        this.now.stop();
      }
      this.now = next;
      this.name = name;
      this.fresh = true;
    }
    next.timeScale = speed;
  }

  // Husker stillingen figuren hadde idet bevegelsen skifter. Den glir over i den nye derfra, også når det skifter midt i en overgang.
  soften(fade) {
    if (!this.raw.length || fade <= 0) return;
    this.blend = { time: 0, long: fade * 1.35, from: this.raw.map(({ bone, seen, at }) => ({ bone, turn: seen.clone(), at: at.clone() })) };
  }

  // Om noe av figuren tegnes nå. Hvilken del som er først i fila, varierer, og en råtten bamse har deler som alltid er borte.
  get shown() { return this.meshes.some((m) => m.visible); }

  // Bevegelsen fra Blender, uten det andre har bøyd siden sist.
  move(delta) {
    if (!this.now) { this.raw.length = 0; this.blend = null; this.mixer.update(delta); return; }
    if (!delta && this.raw.length && !this.fresh) return; // tiden står stille, og da står figuren også stille
    this.fresh = false;
    for (const { bone, turn, home } of this.raw) { bone.quaternion.copy(turn); bone.position.copy(home); }
    this.mixer.update(delta);
    if (!this.raw.length) for (const bone of Object.values(this.bones)) if (this.led.has(bone.name)) this.raw.push({ bone, turn: new THREE.Quaternion(), seen: new THREE.Quaternion(), home: new THREE.Vector3(), at: new THREE.Vector3() });
    for (const { bone, turn, home } of this.raw) { turn.copy(bone.quaternion); home.copy(bone.position); }
    const { blend } = this;
    if (blend) {
      blend.time += delta;
      const t = Math.min(1, blend.time / blend.long);
      const left = (1 - t) ** 3 * (1 + 3 * t); // fort i gang, og en rolig slutt
      for (const { bone, turn, at } of blend.from) { bone.quaternion.slerp(turn, left); bone.position.lerp(at, left); }
      if (t >= 1) this.blend = null;
    }
    for (const { bone, seen, at } of this.raw) { seen.copy(bone.quaternion); at.copy(bone.position); }
  }

  update(delta, eye) {
    if (this.form && delta) tickBodies();
    this.sway?.rest();
    this.move(delta);
    this.sway?.update(delta);
    this.rot?.update(delta);
    const p = this.spot ?? this.root.position; // spot er for det som er langt unna sin egen rot
    this.wait -= delta;
    if (this.wait <= 0 || !this.samples) {
      this.wait = LOOK_AGAIN;
      const next = SIX.map((n) => this.light.at(p.x, p.y + 1.2, p.z, ...n));
      if (this.samples) this.target = next;
      else this.samples = this.target = next;
      this.lights = this.light.strongest?.(p.x, p.y + 1.2, p.z);
    }
    const level = shared.uLevels.value;
    const gain = shared.uGain.value;
    const ambient = shared.uAmbient.value;
    const soft = Math.min(1, delta * 10);
    this.uniforms.uKey.value.forEach((key, i) => {
      const s = this.lights?.[i];
      const at = this.uniforms.uKeyAt.value[i];
      const much = s ? s.amount * gain * level.getComponent(s.group) : 0;
      const first = key.lengthSq() < 1e-6;
      if (s) { tone.set(...s.rgb).multiplyScalar(much); key.lerp(tone, first ? 1 : soft * 0.6); at.lerp(tone.set(s.x, s.y, s.z), first ? 1 : soft * 0.6); }
      else key.multiplyScalar(1 - soft * 0.6);
    });
    // Ute om dagen lyser sola på figuren.
    const outside = this.light.bane?.outdoorsAt?.(Math.floor(p.x / CELL), Math.floor(p.z / CELL));
    const day = (outside && shared.uDaylight?.value) || NIGHT;
    this.samples.forEach((s, i) => {
      if (s !== this.target[i]) for (let c = 0; c < 10; c++) s[c] += (this.target[i][c] - s[c]) * soft;
      const sum = (c, fire) => (s[c] * level.x * day.getComponent(c) + s[3 + c] * level.y + s[6 + c] * level.z + fire * s[9] * level.w) * gain;
      this.uniforms.uSix.value[i].set(sum(0, 1) + ambient.r, sum(1, 0.42) + ambient.g, sum(2, 0.1) + ambient.b);
    });
    this.uniforms.uHazeMix.value = 1 - Math.exp(-((p.distanceTo(eye) * shared.uFog.value) ** 1.35));
  }

  dispose() {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.root);
    this.root.removeFromParent();
    for (const m of this.meshes) { m.material.dispose(); m.skeleton?.dispose(); }
  }
}
