// Gullsporene på gulvet i lobbyen: håndavtrykk som tennes ett etter ett bort til døra der historien begynner.
// De vises når spillet venter på at du skal gå dit, og slukner når du er ute. Se startvei.js. Alle er ett tegnekall.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { TO_STORY } from './plantegning.js';

const [STEP, ASIDE, SIZE] = [0.4, 0.13, 0.3]; // meter mellom sporene, ut til siden, og hvor store de er
const FAST = 5;                                // spor i sekundet
const REST = 5;                                // og så mange spor går det før det begynner på nytt

// En hånd med fem fingre, som apene setter ned når de løper. Fingrene peker opp på bildet.
function print() {
  const canvas = Object.assign(document.createElement('canvas'), { width: 128, height: 128 });
  const pen = canvas.getContext('2d');
  pen.shadowColor = pen.fillStyle = pen.strokeStyle = '#fff';
  pen.shadowBlur = 9;
  pen.lineCap = 'round';
  pen.beginPath(); pen.ellipse(64, 80, 23, 25, 0, 0, Math.PI * 2); pen.fill();
  pen.lineWidth = 13;
  for (const [x, y, u, v] of [[47, 58, 36, 30], [58, 54, 55, 20], [70, 54, 75, 21], [81, 60, 94, 33], [84, 84, 104, 70]]) { pen.beginPath(); pen.moveTo(x, y); pen.lineTo(u, v); pen.stroke(); }
  return new THREE.CanvasTexture(canvas);
}

// Punktene med jevn avstand langs veien, og retningen der.
function along(path) {
  const out = [];
  let left = 0;
  for (let i = 1; i < path.length; i++) {
    const [[ax, az], [bx, bz]] = [path[i - 1], path[i]];
    const long = Math.hypot(bx - ax, bz - az);
    for (; left <= long; left += STEP) out.push({ x: ax + ((bx - ax) * left) / long, z: az + ((bz - az) * left) / long, dx: (bx - ax) / long, dz: (bz - az) / long });
    left -= long;
  }
  return out;
}

export class GoldTrail {
  // parent er lobbyen, for veien står i lobbyens egne mål.
  constructor(parent) {
    const steps = along(TO_STORY);
    this.map = print();
    this.count = steps.length;
    const parts = steps.map(({ x, z, dx, dz }, i) => {
      const side = i % 2 ? 1 : -1;
      const g = new THREE.PlaneGeometry(SIZE, SIZE).scale(side, 1, 1).rotateX(-Math.PI / 2).rotateY(Math.atan2(-dx, -dz)).translate(x - dz * ASIDE * side, 0.016, z + dx * ASIDE * side);
      g.deleteAttribute('normal');
      g.setAttribute('turn', new THREE.Float32BufferAttribute([i, i, i, i], 1));
      return g;
    });
    this.mesh = new THREE.Mesh(mergeGeometries(parts), new THREE.ShaderMaterial({
      uniforms: { map: { value: this.map }, uAt: { value: 0 }, uMuch: { value: 0 } },
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      vertexShader: 'attribute float turn; uniform float uAt; varying vec2 vUv; varying float vLit; void main() { vUv = uv; float ago = uAt - turn; vLit = 0.3 + 0.9 * step(0.0, ago) * exp(-ago * 0.28); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform sampler2D map; uniform float uMuch; varying vec2 vUv; varying float vLit; void main() { gl_FragColor = vec4(vec3(1.0, 0.68, 0.16) * (texture2D(map, vUv).a * vLit * uMuch), 1.0); }',
    }));
    this.mesh.name = 'gullspor';
    this.mesh.visible = false;
    parent.add(this.mesh);
  }

  update(delta, on) {
    const { uAt, uMuch } = this.mesh.material.uniforms;
    uMuch.value += ((on ? 1 : 0) - uMuch.value) * Math.min(1, delta * 2.5);
    this.mesh.visible = uMuch.value > 0.01;
    uAt.value = (uAt.value + delta * FAST) % (this.count + REST);
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.map.dispose();
  }
}
