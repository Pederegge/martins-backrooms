// Henter en figur fra Blender og gir den lys, tåke og bevegelser som passer inn i rommet.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/loaders/GLTFLoader.js';
import { clone } from '../vendor/utils/SkeletonUtils.js';
import { CELL } from '../verden/bane.js';
import { shared } from '../verden/flater.js';

const SIX = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const NIGHT = new THREE.Vector3(1, 1, 1);
const LOOK_AGAIN = 0.12; // sekunder mellom hver gang lyset rundt figuren regnes ut på nytt

const files = new Map();
export function loadFigure(path) {
  if (!files.has(path)) {
    const file = new GLTFLoader().loadAsync(new URL(path, import.meta.url).href);
    files.set(path, file);
    file.catch(() => files.delete(path));
  }
  return files.get(path);
}

// Rommet har ingen vanlige lamper å lyse på figuren med. Den får i stedet lyset fra seks kanter.
function litMaterial(from, common) {
  // Pupillene lyser litt av seg selv, også i mørket.
  const uniforms = { ...common, uGlow: { value: (from.emissive ?? new THREE.Color(0)).clone().multiplyScalar(from.emissiveIntensity ?? 1) } };
  const m = new THREE.MeshBasicMaterial({ color: from.color, map: from.map, vertexColors: from.vertexColors, side: from.side, alphaTest: from.alphaTest });
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uSix[6];\nuniform float uFront;\nvarying vec3 vSix;\nvarying vec3 vWn;\nvarying vec3 vView;')
      .replace('#include <fog_vertex>', `#include <fog_vertex>
        vec3 wn = inverseTransformDirection(normalize(transformedNormal), viewMatrix);
        vWn = wn;
        vView = (modelMatrix * vec4(transformed, 1.0)).xyz - cameraPosition;
        vec3 sq = wn * wn;
        vSix = sq.x * (wn.x > 0.0 ? uSix[0] : uSix[1]) + sq.y * (wn.y > 0.0 ? uSix[2] : uSix[3]) + sq.z * (wn.z > 0.0 ? uSix[4] : uSix[5]);
        // Med uFront på 1 tegnes figuren foran alt annet, men skygger fortsatt riktig for seg selv.
        gl_Position.z = mix(gl_Position.z, gl_Position.z * 0.05 - gl_Position.w * 0.95, uFront);`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uHaze;\nuniform float uHazeMix;\nuniform vec3 uGlow;\nuniform vec3 uAura;\nuniform vec3 uSix[6];\nuniform float uWet;\nuniform float uTorch;\nuniform float uUnder;\nvarying vec3 vSix;\nvarying vec3 vWn;\nvarying vec3 vView;')
      .replace('#include <opaque_fragment>', `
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
          // Våt hud speiler lyset i rommet. Blodet er våtest, og ytterkantene skinner mest.
          vec3 n = normalize(vWn);
          vec3 view = normalize(vView);
          vec3 r = reflect(view, n);
          vec3 rq = r * r;
          vec3 room = rq.x * (r.x > 0.0 ? uSix[0] : uSix[1]) + rq.y * (r.y > 0.0 ? uSix[2] : uSix[3]) + rq.z * (r.z > 0.0 ? uSix[4] : uSix[5]);
          float red = clamp((outgoingLight.r - outgoingLight.g) * 5.0, 0.0, 1.0);
          float rim = pow(1.0 - clamp(-dot(view, n), 0.0, 1.0), 4.0);
          float spot = pow(max(r.y * 0.85 + 0.15, 0.0), 14.0);
          sheen = uWet * (0.35 + 0.65 * red) * (room * (0.03 + 0.30 * rim) + uSix[2] * spot * 0.28);
        }
        outgoingLight = mix(outgoingLight * (vSix + torch) + sheen + uGlow, uHaze * (0.02 + vSix * 0.55), uHazeMix);
        outgoingLight /= 1.0 + 0.3 * outgoingLight;
        outgoingLight += uAura; // et svakt skjær når en evne virker på figuren
        #include <opaque_fragment>`);
  };
  return m;
}

export class Figure {
  // Med own: true får figuren sin egen kopi, så det kan være flere av samme slag i rommet.
  constructor(file, light, { own = false, wet = 0 } = {}) {
    this.light = light;
    this.root = own ? clone(file.scene) : file.scene;
    this.root.position.set(0, 0, 0);
    this.root.rotation.set(0, 0, 0);
    this.root.scale.setScalar(1);
    this.uniforms = { uSix: { value: SIX.map(() => new THREE.Vector3()) }, uHaze: shared.uFogColour, uHazeMix: { value: 0 }, uFront: { value: 0 }, uAura: { value: new THREE.Vector3() }, uWet: { value: wet }, uTorch: { value: 0 }, uUnder: { value: 0 } };
    this.samples = null;
    this.wait = 0;
    this.bones = {};
    this.meshes = [];
    this.root.traverse((o) => {
      if (o.isBone) this.bones[o.name] = o;
      if (!o.isMesh) return;
      this.meshes.push(o);
      o.frustumCulled = false; // boksen rundt figuren følger ikke med når den bøyer seg
      o.userData.original ??= o.material;
      o.material = litMaterial(o.userData.original, this.uniforms);
    });
    this.mixer = new THREE.AnimationMixer(this.root);
    this.actions = Object.fromEntries(file.animations.map((clip) => [clip.name.normalize('NFC'), this.mixer.clipAction(clip)]));
    this.now = null;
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
    this.mixer.update(delta);
    const p = this.spot ?? this.root.position; // spot er for det som er langt unna sin egen rot
    this.wait -= delta;
    if (this.wait <= 0 || !this.samples) {
      this.wait = LOOK_AGAIN;
      const next = SIX.map((n) => this.light.at(p.x, p.y + 1.2, p.z, ...n));
      if (this.samples) this.target = next;
      else this.samples = this.target = next;
    }
    const level = shared.uLevels.value;
    const gain = shared.uGain.value;
    const ambient = shared.uAmbient.value;
    const soft = Math.min(1, delta * 10);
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
    for (const m of this.meshes) m.material.dispose();
  }
}
