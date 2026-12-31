// Skyggene fra sola på gresset. Alt som står stille, tegnes én gang sett fra sola, og flatene slår opp i det bildet.
// Bildet tegnes på nytt bare når sola har flyttet seg, altså mens den går ned og opp.
import * as THREE from 'three';
import { shared } from './flater.js';
import { LIGHT } from './svake.js';

const WIDE = LIGHT ? 1024 : 1536;
const REACH = 47;    // halve bredden av det bildet dekker, i meter
const MOVED = 0.012; // så mye må sola flytte seg

// Veien mot sola. Den er den samme som i sky() i flater.js.
export function sunWay(low, out = new THREE.Vector3()) {
  return out.set(0.22, THREE.MathUtils.lerp(0.42, 0.07, THREE.MathUtils.smoothstep(low, 0, 0.7)) * 1.2, 0.975).normalize();
}

export class Sunshine {
  // casters er det som kaster skygge: { geometry, material } der material kan mangle.
  constructor(renderer, casters, middle) {
    this.renderer = renderer;
    this.scene = new THREE.Scene();
    this.plain = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 3 });
    for (const { geometry, material } of casters) {
      const mesh = new THREE.Mesh(geometry, material ?? this.plain);
      mesh.frustumCulled = false;
      this.scene.add(mesh);
    }
    this.middle = middle;
    this.camera = new THREE.OrthographicCamera(-REACH, REACH, 34, -34, 1, 190);
    this.target = new THREE.WebGLRenderTarget(WIDE, WIDE, { depthTexture: new THREE.DepthTexture(WIDE, WIDE, THREE.UnsignedIntType) });
    Object.assign(this.target.depthTexture, { compareFunction: THREE.LessEqualCompare, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.low = -1;
  }

  update(low) {
    if (Math.abs(low - this.low) < MOVED || (this.low >= 0 && low > 0.75)) return;
    this.low = low;
    const way = sunWay(low, shared.uSunWay.value);
    const { camera, renderer } = this;
    camera.position.copy(this.middle).addScaledVector(way, 95);
    camera.lookAt(this.middle);
    camera.updateMatrixWorld(true);
    const { enabled } = renderer.xr;
    const before = renderer.getRenderTarget();
    renderer.xr.enabled = false;
    renderer.setRenderTarget(this.target);
    renderer.clear();
    renderer.render(this.scene, camera);
    renderer.setRenderTarget(before);
    renderer.xr.enabled = enabled;
    // Fra verden til stedet i bildet.
    shared.uSunView.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse);
  }

  use() { shared.uSunMap.value = this.target.depthTexture; shared.uSunOn.value = 1; }

  dispose() {
    this.target.dispose();
    this.target.depthTexture.dispose();
    this.plain.dispose();
    if (shared.uSunMap.value === this.target.depthTexture) { shared.uSunMap.value = null; shared.uSunOn.value = 0; }
  }
}
