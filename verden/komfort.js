// Når du flyttes uten å dra deg fram selv, blir det mørkt helt ytterst i synsfeltet. Da blir man mindre kvalm i brillene.
// Drar du deg fram med armene, skjer det ingenting, for da kjenner kroppen at den beveger seg.
import * as THREE from 'three';

const [INNER, OUTER] = [0.4, 1.75]; // hvor langt ut ringen begynner og slutter, i radianer fra midten av bildet
const MOST = 0.8;

export class Comfort {
  constructor(camera) {
    // En krage rundt øynene. Midten er åpen, så brillene slipper å tegne noe over det du ser på.
    const g = new THREE.BufferGeometry();
    const [round, rings] = [40, 7];
    const at = [];
    const out = [];
    const index = [];
    for (let r = 0; r <= rings; r++) {
      for (let i = 0; i <= round; i++) {
        const [a, w] = [INNER + ((OUTER - INNER) * r) / rings, (i / round) * Math.PI * 2];
        at.push(Math.sin(a) * Math.cos(w), Math.sin(a) * Math.sin(w), -Math.cos(a));
        out.push(a);
        if (r < rings && i < round) { const k = r * (round + 1) + i; index.push(k, k + 1, k + round + 1, k + 1, k + round + 2, k + round + 1); }
      }
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    g.setAttribute('away', new THREE.Float32BufferAttribute(out, 1));
    g.setIndex(index);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { uMuch: { value: 0 } }, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: 'attribute float away; varying float vAway; void main() { vAway = away; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uMuch; varying float vAway; void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, ${MOST} * uMuch * smoothstep(1.0 - 0.55 * uMuch, 1.25 - 0.5 * uMuch, vAway)); }`,
    }));
    this.mesh.renderOrder = 890;
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    camera.add(this.mesh);
  }

  // much er hvor fort du flyttes av noe annet enn dine egne armer, fra 0 til 1.
  update(delta, much) {
    const { uMuch } = this.mesh.material.uniforms;
    uMuch.value += (much - uMuch.value) * Math.min(1, delta * (much > uMuch.value ? 7 : 3));
    this.mesh.visible = uMuch.value > 0.03;
  }
}
