// Fra labyrinten ser man inn i lobbyen bare gjennom døra, og den er to meter bred. Her skjules alt i lobbyen som ikke er på linje med den.
// Før ble nesten hele lobbyen tegnet bak veggen når man sto i de første rommene, med rundt hundre kall og 200 000 trekanter for ingenting.
import * as THREE from 'three';

const DOOR = { x: [14, 16], z: 16, high: 2.8 }; // åpningen i verden, i meter
const MORE = 0.45;  // så mye bredere regnes den, for øynene står litt fra hverandre og hodet rekker å flytte seg
const OPEN = 1.6;   // så nær døra ser man alt
const OFTEN = 30;   // bilder mellom hver gang lista lages på nytt
const APE = 1.5;    // så stor er en figur med armene ut

const box = new THREE.Box3(), door = new THREE.Box3(new THREE.Vector3(DOOR.x[0] - MORE, -0.5, DOOR.z - 0.5), new THREE.Vector3(DOOR.x[1] + MORE, DOOR.high, DOOR.z + 0.5));
const frustum = new THREE.Frustum(), both = new THREE.Matrix4(), eye = new THREE.Vector3(), spot = new THREE.Vector3();

export class Doorway {
  constructor() { this.list = []; this.hidden = []; this.turn = 0; }

  // Alt som står bak veggen, med hvor bredt det er. Det som lages i skyggeleggeren, vet vi ikke hvor er, så det tegnes.
  gather(roots) {
    this.list = [];
    for (const root of roots) root?.traverse((o) => {
      if (!o.isMesh || o.userData.waits) return;
      if (o.isSkinnedMesh) { this.list.push({ o }); return; }
      const g = o.geometry;
      if (o.isInstancedMesh || o.userData.within === undefined && !o.frustumCulled || g.isInstancedBufferGeometry || !g.attributes.position) return;
      if (!g.boundingBox) g.computeBoundingBox();
      box.copy(g.boundingBox).applyMatrix4(o.matrixWorld);
      if (!box.isEmpty() && box.max.z < DOOR.z + 0.05) this.list.push({ o, at: [box.min.x, box.max.x, box.min.z, box.max.z], x: o.matrixWorld.elements[12], z: o.matrixWorld.elements[14] });
    });
  }

  // Går strekene fra øyet gjennom døra innom esken? Langs veggen, der døra er, måles alt sett fra øyet.
  seen([x0, x1, z0, z1]) {
    const mine = eye.z - DOOR.z;
    let [low, high] = [Infinity, -Infinity];
    for (const z of [z0, Math.min(z1, DOOR.z)]) for (const x of [x0, x1]) {
      const hit = eye.x + (x - eye.x) * (mine / (eye.z - z));
      low = Math.min(low, hit); high = Math.max(high, hit);
    }
    return high > DOOR.x[0] - MORE && low < DOOR.x[1] + MORE;
  }

  // Kalles rett før bildet tegnes, når du er i labyrinten. sees sier om ruta innenfor døra kan ses der du står.
  narrow(game, roots, sees) {
    this.release();
    if (this.turn++ % OFTEN === 0) this.gather(roots);
    if (game.inVR) game.renderer.xr.updateCamera(game.camera); else game.camera.updateWorldMatrix(true, false);
    eye.setFromMatrixPosition(game.camera.matrixWorld);
    if (eye.z < DOOR.z + 0.1 || Math.hypot(Math.max(DOOR.x[0] - eye.x, eye.x - DOOR.x[1], 0), eye.z - DOOR.z) < OPEN) return;
    const views = game.inVR ? game.renderer.xr.getCamera().cameras : [game.camera];
    const open = sees && views.some((v) => frustum.setFromProjectionMatrix(both.multiplyMatrices(v.projectionMatrix, v.matrixWorldInverse)).intersectsBox(door));
    for (const { o, at, x, z } of this.list) {
      if (!o.layers.mask || (at && Math.abs(o.matrixWorld.elements[12] - x) + Math.abs(o.matrixWorld.elements[14] - z) > 0.02)) continue; // er den flyttet siden sist, tegnes den
      let place = at;
      if (!at) { // figurene går rundt
        spot.setFromMatrixPosition(o.matrixWorld);
        if (spot.z + APE > DOOR.z) continue;
        place = [spot.x - APE, spot.x + APE, spot.z - APE, spot.z + APE];
      }
      if (open && this.seen(place)) continue;
      this.hidden.push([o, o.layers.mask]);
      o.layers.mask = 0;
    }
  }

  release() {
    for (const [o, mask] of this.hidden) if (!o.layers.mask) o.layers.mask = mask;
    this.hidden.length = 0;
  }
}
