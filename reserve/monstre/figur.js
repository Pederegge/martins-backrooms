// Henter en figur fra Blender og gir den lys, tåke og bevegelser som passer inn i rommet.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/loaders/GLTFLoader.js';
import { clone } from '../vendor/utils/SkeletonUtils.js';
import { CELL } from '../verden/bane.js';
import { FILM, shared } from '../verden/flater.js';
import { Sway } from './fjaer.js';
import { EYE, livingEye } from './liv.js';
import { ink, toon } from './strek.js';

const SIX = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const tone = new THREE.Vector3();
const NIGHT = new THREE.Vector3(1, 1, 1);
const FLESH = [0.2, 0.1, 0.07]; // fargen på lyset som skinner gjennom tynn hud. Dempet rødt, så det ikke ligner kjøtt
const DRIED = 0.8;  // så mye av det røde i huden på monstrene som er tørket inn. 0 er friskt blod, slik figurene er malt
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

// Rommet har ingen vanlige lamper å lyse på figuren med. Den får i stedet lyset fra seks kanter.
export function litMaterial(from, common, extra = null) {
  // Pupillene lyser litt av seg selv, også i mørket.
  const uniforms = { ...common, uGlow: { value: (from.emissive ?? new THREE.Color(0)).clone().multiplyScalar(from.emissiveIntensity ?? 1) } };
  if (Math.max(...uniforms.uGlow.value) > 0) uniforms.uDried = { value: 0 }; // øyne som lyser, beholder fargen
  const m = new THREE.MeshBasicMaterial({ color: from.color, map: from.map, vertexColors: from.vertexColors, side: from.side, alphaTest: from.alphaTest });
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uSix[6];\nuniform float uFront;\nuniform float uCut;\nuniform vec3 uNeck;\nattribute float head;\nvarying float vCut;\nvarying vec3 vSpot;\nvarying vec3 vSix;\nvarying vec3 vWn;\nvarying vec3 vView;')
      // Er hodet borte, samles alt i det i halsen, og den lukker seg.
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot = position;\nvCut = uCut * head;\nif (vCut > 0.5) transformed = uNeck;')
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
      .replace('#include <common>', `${FILM}\n#include <common>\nuniform vec3 uShade;\nuniform vec3 uFlesh;\nuniform float uDried;\nuniform float uFade;\nvarying vec3 vSpot;\nuniform vec3 uGrade;\nuniform vec3 uHaze;\nuniform float uHazeMix;\nuniform vec3 uGlow;\nuniform vec3 uAura;\nuniform float uSpots;\nuniform float uPale;\nuniform vec3 uLamp;\nuniform vec3 uLampAt;\nuniform vec3 uKey[2];\nuniform vec3 uKeyAt[2];\nuniform vec3 uSix[6];\nuniform float uWet;\nuniform float uTorch;\nuniform float uUnder;\nvarying vec3 vSix;\nvarying vec3 vWn;\nvarying vec3 vView;\nvarying float vCut;`)
      .replace('#include <opaque_fragment>', `
        // Det røde på monstrene er mørkt og tørt, ikke friskt blod.
        float raw = smoothstep(0.25, 0.7, (outgoingLight.r - max(outgoingLight.g, outgoingLight.b)) / (outgoingLight.r + 0.004));
        raw *= smoothstep(0.2, 0.07, (outgoingLight.g - outgoingLight.b) / (outgoingLight.r + 0.004)); // oransje øyne beholder fargen
        outgoingLight = mix(outgoingLight, (0.45 * outgoingLight.r + 0.4 * outgoingLight.g + 0.15 * outgoingLight.b) * vec3(0.78, 0.66, 0.54), raw * uDried);
        outgoingLight = mix(outgoingLight, vec3(0.02, 0.018, 0.016), smoothstep(0.02, 0.4, vCut));
        vec3 sheen = vec3(0.0);
        vec3 torch = vec3(0.0);
        if (uTorch > 0.0) {
          // Et svakt lys fra deg selv, så du ser det når det er nær.
          float facing = max(0.0, -dot(normalize(vView), normalize(vWn)));
          // I jumpscarene kommer lyset nedenfra. Da blir øyehulene og panna svarte.
          float below = max(0.0, 0.15 - normalize(vWn).y * 0.85 + facing * 0.25);
          facing = mix(facing, below, uUnder);
          torch = mix(vec3(1.0, 0.94, 0.82), vec3(1.0, 0.80, 0.66), uUnder) * uTorch * (0.12 + 0.88 * facing * facing) / (1.0 + 0.12 * dot(vView, vView));
        }
        if (uWet > 0.0) {
          // Våt hud speiler lyset i rommet. Det mørke er våtest, og ytterkantene skinner mest.
          vec3 n = normalize(vWn);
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
          vec3 to = normalize(uKeyAt[i] - cameraPosition - vView), n = normalize(vWn), eye = -normalize(vView);
          float turned = dot(n, to), edge = 1.0 - max(dot(n, eye), 0.0);
          float spot = pow(max(dot(n, normalize(to + eye)), 0.0), 26.0);
          keyed += uKey[i] * (outgoingLight * max(turned, 0.0) * 2.2 + (0.09 + 0.3 * outgoingLight) * smoothstep(-0.25, 0.6, turned) * edge * edge * edge * 2.6 + (0.04 + 0.12 * uWet) * spot * step(0.0, turned));
        }
        sheen += keyed;
        outgoingLight = mix(outgoingLight * (vSix + torch) + sheen + uGlow, uHaze * (0.02 + vSix * 0.55), uHazeMix);
        outgoingLight = film(outgoingLight);
        outgoingLight *= mix(uShade, uGrade, smoothstep(0.0, 0.3, dot(outgoingLight, vec3(0.33))));
        // Gule flekker i huden kan lyse av seg selv, og synes da lenger enn resten.
        outgoingLight += uSpots * diffuseColor.rgb * smoothstep(0.12, 0.3, min(diffuseColor.r, diffuseColor.g) - diffuseColor.b) * (1.0 - 0.75 * uHazeMix);
        // Et skjær når en evne virker på figuren, sterkest langs kanten, så ansiktet fortsatt synes.
        float edge = 1.0 - abs(dot(normalize(vView), normalize(vWn)));
        outgoingLight += uAura * (0.35 + 2.4 * edge * edge);
        // Et spøkelse har nesten ingen farge igjen, og er mørkere enn det var.
        outgoingLight = mix(outgoingLight, dot(outgoingLight, vec3(0.3, 0.55, 0.15)) * vec3(0.42, 0.58, 0.66), uPale);
        // En lampe figuren har med seg selv, som agnet foran ålen.
        if (uLamp.g > 0.0) {
          vec3 to = uLampAt - cameraPosition - vView;
          float near = length(to);
          vec3 n = normalize(vWn);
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
    if (from.name === EYE && from.map) livingEye(shader);
    extra?.(shader);
  };
  m.customProgramCacheKey = () => `figur ${from.name === EYE && Boolean(from.map)} ${extra?.name ?? ''}`;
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

// Hodet slik det er akkurat nå, som en egen, løs form. Origo er i halsen.
export function looseHead(figure) {
  const { Hode } = figure.bones;
  if (!Hode) return null;
  const bone = new THREE.Bone();
  const neck = Hode.getWorldPosition(new THREE.Vector3());
  const skeleton = new THREE.Skeleton([bone], [new THREE.Matrix4()]);
  const [p, n] = [new THREE.Vector3(), new THREE.Vector3()];
  const fade = bone.userData.fade = { value: 0 };
  for (const mesh of figure.meshes) {
    const { geometry } = mesh;
    if (!mesh.material.visible) continue; // panser som er slått av
    const { head, position, normal, uv, color } = geometry.attributes;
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
    const out = { position: new Float32Array(count * 3), normal: new Float32Array(count * 3), uv: new Float32Array(count * 2), color: color && new Float32Array(count * color.itemSize) };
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
      if (color) for (let c = 0; c < color.itemSize; c++) out.color[i * color.itemSize + c] = color.getComponent(k, c);
    }
    const g = new THREE.BufferGeometry();
    g.setIndex(order);
    for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2], ['color', color?.itemSize]]) if (out[name]) g.setAttribute(name, new THREE.BufferAttribute(out[name], size));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(count * 4), 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(Float32Array.from({ length: count * 4 }, (_, i) => (i % 4 ? 0 : 1)), 4));
    const loose = new THREE.SkinnedMesh(g, litMaterial(mesh.userData.original, { ...figure.uniforms, uCut: { value: 0 }, uFront: { value: 0 }, uFade: fade }));
    loose.frustumCulled = false;
    loose.bind(skeleton, new THREE.Matrix4());
    loose.bindMode = 'detached';
    bone.userData.meshes = [...(bone.userData.meshes ?? []), loose];
  }
  bone.position.copy(neck);
  return bone;
}

// Lyset på en figur, og alt annet materialet trenger å vite om den.
export const figureUniforms = (wet = 0) => ({ uSix: { value: SIX.map(() => new THREE.Vector3()) }, uHaze: shared.uFogColour, uShade: shared.uShade, uGrade: shared.uGrade, uHazeMix: { value: 0 }, uFront: { value: 0 }, uAura: { value: new THREE.Vector3() }, uWet: { value: wet }, uFlesh: { value: new THREE.Vector3(...FLESH) }, uDried: { value: wet > 0 ? DRIED : 0 }, uFade: { value: 0 }, uTorch: { value: 0 }, uUnder: { value: 0 }, uBlink: { value: 0 }, uGaze: { value: new THREE.Vector2() }, uCut: { value: 0 }, uSpots: { value: 0 }, uPale: { value: 0 }, uLamp: { value: new THREE.Vector3() }, uLampAt: { value: new THREE.Vector3() }, uKey: { value: [new THREE.Vector3(), new THREE.Vector3()] }, uKeyAt: { value: [new THREE.Vector3(), new THREE.Vector3()] }, uNeck: { value: new THREE.Vector3() } });

export class Figure {
  // Med own: true får figuren sin egen kopi, så det kan være flere av samme slag i rommet.
  constructor(file, light, { own = false, wet = 0 } = {}) {
    this.light = light;
    // En kopi får ikke med seg materialet figuren kom med når den allerede er tatt i bruk et annet sted.
    const first = [];
    file.scene.traverse((o) => { if (o.isMesh) first.push(o.userData.original?.isMaterial ? o.userData.original : o.material); });
    this.root = own ? clone(file.scene) : file.scene;
    this.root.position.set(0, 0, 0);
    this.root.rotation.set(0, 0, 0);
    this.root.scale.setScalar(1);
    this.uniforms = figureUniforms(wet);
    this.samples = null;
    this.wait = 0;
    this.bones = {};
    this.meshes = [];
    this.root.traverse((o) => {
      if (o.isBone) this.bones[o.name] = o;
      if (!o.isMesh) return;
      this.meshes.push(o);
      if (o.isSkinnedMesh) markHead(o, this.uniforms.uNeck.value);
      o.frustumCulled = false; // boksen rundt figuren følger ikke med når den bøyer seg
      o.userData.original = first[this.meshes.length - 1];
      o.material = litMaterial(o.userData.original, this.uniforms, o.geometry.attributes._strek ? toon : null);
    });
    if (own) ink(this); // figurer som er tegnet med strek
    this.mixer = new THREE.AnimationMixer(this.root);
    this.actions = Object.fromEntries(file.animations.map((clip) => [clip.name.normalize('NFC'), this.mixer.clipAction(clip)]));
    this.now = null;
    if (this.bones.Hale1) this.sway = new Sway(this.root, this.bones);
  }

  // Lærer flere bevegelser fra en annen fil med samme skjelett.
  teach(file) {
    for (const clip of file.animations) this.actions[clip.name.normalize('NFC')] ??= this.mixer.clipAction(clip);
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
      if (this.now) next.crossFadeFrom(this.now, fade, false);
      this.now = next;
    }
    next.timeScale = speed;
  }

  update(delta, eye) {
    this.sway?.rest();
    this.mixer.update(delta);
    this.sway?.update(delta);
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
