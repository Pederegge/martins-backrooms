// Et lite bilde av alt rundt deg, i alle retninger. Metall og blanke ting speiler det, så sverdet blir rødt ved siden av
// en rød lampe og grønt på gresset. Bildet tegnes med én side om gangen, og bare når du har flyttet deg.
import * as THREE from 'three';
import { shared } from './flater.js';

const SIZE = 64;      // punkter langs kanten av hver side
const REACH = 18;     // så langt ser det, i meter
const STEP = 1.1;     // så mange meter må du flytte deg før det tegnes på nytt
const REST = 4;       // bilder mellom hver side, så ingen enkeltbilder blir tunge
const STALE = 6;      // sekunder før det tegnes på nytt også når du står stille
const BLEND = 0.35;   // sekunder fra det gamle bildet til det nye

export class Reflections {
  constructor(renderer) {
    this.renderer = renderer;
    this.camera = new THREE.CubeCamera(0.12, REACH, null);
    this.camera.coordinateSystem = renderer.coordinateSystem;
    this.camera.updateCoordinateSystem();
    // To bilder vises, det gamle og det nye, mens det tredje tegnes.
    this.targets = [0, 1, 2].map(() => {
      const t = new THREE.WebGLCubeRenderTarget(SIZE, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
      t.texture.colorSpace = THREE.SRGBColorSpace;
      t.texture.internalFormat = 'RGBA8';
      t.isXRRenderTarget = true; // samme fargeregning som ellers, så ingen programmer lages på nytt
      return t;
    });
    this.reset();
  }

  // Ny bane: ingenting er tegnet ennå.
  reset() {
    this.side = -1;
    this.turn = 0;
    this.age = Infinity;
    this.fresh = true;
    shared.uAroundOn.value = 0;
  }

  // world er gruppen med rommet i. off er når rommet ikke er det du ser, for eksempel ute i verdensrommet.
  update(world, head, delta, off = false) {
    if (off) { if (shared.uAroundOn.value) this.reset(); return; }
    shared.uAroundFade.value = Math.min(1, shared.uAroundFade.value + delta / BLEND);
    if (!this.fresh) shared.uAroundOn.value = Math.min(1, shared.uAroundOn.value + delta / BLEND);
    this.age += delta;
    if (this.side < 0) {
      const moved = this.fresh || this.camera.position.distanceTo(head) > STEP;
      if ((!moved && this.age < STALE) || shared.uAroundFade.value < 1 || shared.uFine.value < 1) return;
      this.side = 0;
      this.camera.position.copy(head);
      this.camera.updateMatrixWorld(true);
    }
    if (++this.turn % REST) return;
    this.draw(world, this.side++);
    if (this.side < 6) return;
    this.side = -1;
    this.age = 0;
    const [old, now, next] = this.targets;
    this.targets = [now, next, old];
    shared.uAroundOld.value = this.fresh ? next.texture : now.texture;
    shared.uAround.value = next.texture;
    shared.uAroundFade.value = this.fresh ? 1 : 0;
    this.fresh = false;
  }

  // skip er noe som er for tungt til å tegnes en gang til, og som ingen savner i et så lite bilde.
  draw(world, side) {
    const { renderer } = this;
    const { skip } = world.userData;
    const shown = skip?.visible;
    if (skip) skip.visible = false;
    this.screening?.showBehind(true);
    const { enabled } = renderer.xr;
    const before = renderer.getRenderTarget();
    renderer.xr.enabled = false;
    renderer.setRenderTarget(this.targets[2], side);
    renderer.render(world, this.camera.children[side]);
    renderer.setRenderTarget(before);
    this.screening?.showBehind(false);
    if (skip) skip.visible = shown;
    renderer.xr.enabled = enabled;
  }
}
