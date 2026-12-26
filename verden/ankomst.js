// Nye ting i rommet midt i spillet. Har de et materiale skjermkortet ikke kjenner fra før, ville bildet stoppet mens det ble laget.
// Her lages det ved siden av, og tingen vises først når det er klart. Det tar noen få bilder. Alt annet vises med en gang.
import * as THREE from 'three';

const PATIENCE = 1500; // så mange millisekunder venter vi, og så vises tingen uansett

// Alt som legges inn et sted, havner her til neste bilde.
const fresh = [];
const { add } = THREE.Object3D.prototype;
THREE.Object3D.prototype.add = function (...all) {
  add.apply(this, all);
  if (Arrivals.on) fresh.push(...all);
  return this;
};

export class Arrivals {
  static on = false;

  constructor({ renderer, scene, camera }) {
    Object.assign(this, { renderer, scene, camera });
    this.waiting = []; // { meshes, programs, maps, since }
  }

  // Når alt på banen nettopp er tegnet én gang, er det ingenting nytt.
  reset() {
    for (const one of this.waiting) this.show(one);
    this.waiting.length = 0;
    fresh.length = 0;
    Arrivals.on = true;
  }

  // Kalles rett før bildet tegnes.
  update(now) {
    if (fresh.length) this.meet(new Set(fresh.splice(0)), now);
    if (!this.waiting.length) return;
    const one = this.waiting[0];
    if (one.maps.length && now - one.since < PATIENCE) { this.renderer.initTexture(one.maps.pop()); return; } // ett bilde om gangen
    this.waiting = this.waiting.filter((w) => {
      if (now - w.since < PATIENCE && (w.maps.length || !w.programs.every((p) => p.isReady()))) return true;
      this.show(w);
      return false;
    });
  }

  meet(all, now) {
    const { renderer, scene, camera } = this;
    const meshes = [];
    for (const o of all) {
      let top = o;
      while (top.parent) top = top.parent;
      if (top === scene) o.traverse((m) => { if (m.isMesh && m.layers.mask === 1 && [m.material].flat().some((one) => one && !renderer.properties.get(one).currentProgram)) meshes.push(m); });
    }
    if (!meshes.length) return;
    const { programs } = renderer.info;
    const known = new Set(programs);
    for (const m of meshes) renderer.compile(m, camera, scene);
    const made = programs.filter((p) => !known.has(p));
    if (!made.length) return;
    const late = meshes.filter((m) => [m.material].flat().some((one) => made.includes(renderer.properties.get(one).currentProgram)));
    const maps = new Set();
    for (const m of late) {
      for (const one of [m.material].flat()) for (const map of [one.map, ...Object.values(one.uniforms ?? {}).map((u) => u?.value)]) {
        if (map?.isTexture && !map.isRenderTargetTexture && map.version > 0 && renderer.properties.get(map).__version === undefined) maps.add(map);
      }
      m.layers.mask = 0;
    }
    this.waiting.push({ meshes: late, programs: made, maps: [...maps], since: now });
  }

  show({ meshes }) {
    for (const m of meshes) m.layers.mask = 1;
  }
}
