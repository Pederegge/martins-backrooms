// Korte klipp fra modusene, på en lysende skjerm som åpner seg foran portalene mens Mango forteller, se hjemvisning.js.
// Klippene er tatt opp i spillet. Ser en modus annerledes ut enn i klippet: node verden/verktoy/visning.cjs <navn>
import * as THREE from 'three';
import { clamp, smooth } from './smaatt.js';

export const CLIPS = { // nummeret i filnavnet, i den rekkefølgen de vises. Det Mango sier til hvert klipp, heter klipp-<navn> i fortell.js
  duell: 1,
  monsteret: 1,
  ting: 1,
  bossjakt: 1,
  jungel: 1,
  lobby: 1, // vises bare i filmen etter slutten, se rundtur.js
};
const TOURED = Object.keys(CLIPS).filter((name) => name !== 'lobby');
const [WIDE, TALL] = [2.4, 1.35]; // meter
const [OPENS, SWAPS] = [0.3, 0.12]; // sekunder skjermen bruker på å åpne seg, og på å blinke over til neste klipp
const BELOW = 0.36; // i brillene står teksten så langt under skjermen, med Mango oppå, så ingen av dem dekker bildet
const EDGE = 'vec3(1.0, 0.62, 0.12)';

function film(name) {
  const video = document.createElement('video');
  Object.assign(video, { muted: true, playsInline: true, preload: 'auto' });
  const f = { video, map: null, url: null, gone: false };
  fetch(new URL(`./opptak/visning-${name}-${CLIPS[name]}.webm`, import.meta.url)).then((r) => (r.ok ? r.blob() : Promise.reject(r.status)))
    .then((file) => { if (!f.gone) { video.src = f.url = URL.createObjectURL(file); video.load(); } }, () => {}); // uten klippet forteller Mango videre
  return f;
}

export class Showing {
  // Henter klippene med en gang, så de er klare når dere kommer fram.
  constructor(game, names = TOURED) {
    Object.assign(this, { game, films: new Map(names.map((name) => [name, film(name)])), left: [...names], open: 0, fresh: 0 });
  }

  // Neste klipp som er klart, eller null når det ikke er flere. at er midten av skjermen, og from der du ser fra.
  next(at, from) {
    this.film?.video.pause();
    let name = this.left.shift();
    while (name && !(this.films.get(name).video.readyState >= 3)) name = this.left.shift();
    if (!name) { this.film = null; return null; }
    this.film = this.films.get(name);
    this.film.map ??= Object.assign(new THREE.VideoTexture(this.film.video), { colorSpace: THREE.SRGBColorSpace, generateMipmaps: false });
    if (!this.mesh) this.hang(at, from);
    this.mesh.material.map = this.film.map;
    this.fresh = 0;
    this.film.video.currentTime = 0;
    this.film.video.play().catch(() => {});
    return name;
  }

  hang(at, from) {
    const material = new THREE.MeshBasicMaterial({ map: this.film.map, fog: false, toneMapped: false, transparent: true });
    // Runde hjørner og en lysende kant, i samme tegnekall.
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        vec2 away = abs(vMapUv - 0.5) * vec2(${WIDE.toFixed(3)}, ${TALL.toFixed(3)}) - vec2(${(WIDE / 2 - 0.12).toFixed(3)}, ${(TALL / 2 - 0.12).toFixed(3)});
        float rim = length(max(away, 0.0)) + min(max(away.x, away.y), 0.0) - 0.12;
        diffuseColor.a = opacity; // svart, ikke et hull, til det første bildet i klippet er framme
        diffuseColor.rgb = mix(diffuseColor.rgb, ${EDGE}, smoothstep(-0.04, -0.03, rim));
        diffuseColor.a *= 1.0 - smoothstep(-0.008, 0.0, rim);`);
    };
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(WIDE, TALL), material);
    this.mesh.position.copy(at);
    this.mesh.rotation.y = Math.atan2(from.x - at.x, from.z - at.z);
    this.mesh.frustumCulled = false;
    this.game.scene.add(this.mesh);
    if (!this.game.inVR) return;
    this.line = new THREE.Object3D();
    this.line.position.set(at.x, at.y - TALL / 2 - BELOW, at.z);
    this.line.rotation.y = this.mesh.rotation.y;
    this.game.scene.add(this.line);
    this.game.wordsOn = this.line;
  }

  update(delta) {
    if (!this.mesh) return;
    if (!this.film) this.quiet();
    this.open = clamp(this.open + (this.film ? delta : -delta) / OPENS, 0, 1);
    this.fresh += delta;
    const wide = smooth(0, 1, this.open);
    this.mesh.visible = wide > 0.01;
    this.mesh.scale.set(0.4 + 0.6 * wide, Math.max(0.01, wide), 1);
    this.mesh.material.color.setScalar(smooth(0, SWAPS, this.fresh));
  }

  // Teksten går tilbake dit den pleier å stå.
  quiet() {
    if (this.line && this.game.wordsOn === this.line) this.game.wordsOn = null;
    this.line?.removeFromParent();
    this.line = null;
  }

  dispose() {
    this.quiet();
    for (const f of this.films.values()) {
      f.gone = true;
      f.video.pause();
      f.map?.dispose();
      f.video.removeAttribute('src');
      if (f.url) URL.revokeObjectURL(f.url);
    }
    if (!this.mesh) return;
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh = null;
  }
}
