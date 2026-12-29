// Nye ting i rommet midt i spillet. Har de et materiale skjermkortet ikke kjenner fra før, ville bildet stoppet mens det ble laget.
// Her lages det ved siden av, og tingen vises først når det er klart. Det tar noen få bilder. Alt annet vises med en gang.
import * as THREE from 'three';

const BIG = 700 * 700;  // så mange punkter må et bilde ha for at det merkes når det sendes til skjermkortet
const PATIENCE = 2500; // så mange millisekunder venter vi, og så vises tingen uansett

// Alt som legges inn et sted, havner her til neste bilde.
const fresh = [];
const { add } = THREE.Object3D.prototype;
THREE.Object3D.prototype.add = function (...all) {
  add.apply(this, all);
  if (Arrivals.on) fresh.push(...all);
  return this;
};

const materialsOf = (m) => [m.material].flat().filter(Boolean);
const isNew = (m) => m.isMesh || m.isPoints || m.isLine;

export class Arrivals {
  static on = false;

  constructor({ renderer, scene, camera }) {
    Object.assign(this, { renderer, scene, camera });
    this.old = new WeakSet();
    this.waiting = []; // { meshes, compile, programs, maps, since }
  }

  // Når alt på banen nettopp er tegnet én gang, er det ingenting nytt.
  reset() {
    for (const one of this.waiting) this.show(one);
    this.waiting.length = 0;
    fresh.length = 0;
    Arrivals.on = true;
    this.old = new WeakSet(); // det som var her da rommet ble tegnet første gang, skal aldri bli borte
    this.scene.traverse((o) => this.old.add(o));
  }

  // Alt under top er noe annet sitt ansvar, og skal ikke skjules mens det gjøres klart.
  overlook(top) { top.traverse((o) => this.old.add(o)); }

  // Kalles rett før bildet tegnes. Gjør høyst én ting per bilde.
  update(now) {
    if (fresh.length) this.meet(new Set(fresh.splice(0)), now);
    if (!this.waiting.length) return;
    const [one] = this.waiting;
    if (now - one.since < PATIENCE) {
      if (one.maps.length) { this.renderer.initTexture(one.maps.pop()); return; }
      if (one.compile.length) { one.programs.push(...this.compile([one.compile.pop()])); return; }
    }
    this.waiting = this.waiting.filter((w) => {
      if (now - w.since < PATIENCE && (w.maps.length || w.compile.length || !w.programs.every((p) => p.isReady()))) return true;
      this.show(w);
      return false;
    });
  }

  seen(material) { return Boolean(this.renderer.properties.get(material).currentProgram); }

  // Svarer med programmene som ikke fantes fra før.
  compile(meshes) {
    const known = new Set(this.renderer.info.programs);
    for (const m of meshes) if (!materialsOf(m).every((one) => this.seen(one))) this.renderer.compile(m, this.camera, this.scene);
    return this.renderer.info.programs.filter((p) => !known.has(p));
  }

  // Bildene som ikke er i skjermkortet ennå. Med big: bare de som er så store at det merkes.
  mapsOf(mesh, big = false) {
    return materialsOf(mesh).flatMap((one) => [one.map, ...Object.values(one.uniforms ?? {}).map((u) => u?.value)]).filter((map) => map?.isTexture && !map.isRenderTargetTexture && map.version > 0
      && this.renderer.properties.get(map).__version === undefined && (!big || (map.image?.width ?? 0) * (map.image?.height ?? 0) >= BIG));
  }

  // Noe er lagt inn nettopp.
  meet(all, now) {
    const { renderer, scene } = this;
    const meshes = [];
    for (const o of all) {
      let top = o;
      while (top.parent) top = top.parent;
      if (top === scene) o.traverse((m) => { if (isNew(m) && !this.old.has(m) && m.layers.mask === 1) meshes.push(m); });
    }
    const made = this.compile(meshes);
    const late = meshes.filter((m) => materialsOf(m).some((one) => made.includes(renderer.properties.get(one).currentProgram)) || this.mapsOf(m, true).length);
    if (late.length) this.hold({ meshes: late, compile: [], programs: made, since: now });
  }

  // Noe er hentet mens du spiller, og skal gjøres klart før det vises. Det tas litt for hvert bilde, så spillet ikke stopper.
  search(now) {
    fresh.length = 0;
    const late = [];
    this.scene.traverse((m) => { if (isNew(m) && !this.old.has(m) && m.layers.mask === 1 && !materialsOf(m).every((one) => this.seen(one))) late.push(m); });
    if (late.length) this.hold({ meshes: late, compile: [...late], programs: [], since: now });
  }

  hold(one) {
    one.maps = [...new Set(one.meshes.flatMap((m) => this.mapsOf(m)))];
    for (const m of one.meshes) { m.layers.mask = 0; m.userData.waits = true; }
    this.waiting.push(one);
  }

  show({ meshes }) {
    for (const m of meshes) { m.layers.mask = 1; m.userData.waits = false; }
  }
}
