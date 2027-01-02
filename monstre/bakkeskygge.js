// Skyggen på bakken under noe som står der. Den strekker seg bort fra lyset, og ligger etter bakken i en skråning.
import * as THREE from 'three';

const shade = new THREE.ShaderMaterial({
  uniforms: { uSeen: { value: 1 } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  vertexShader: 'varying vec2 vAt; void main() { vAt = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  // Tettest der føttene er (z = -0.45), og myk utover.
  fragmentShader: 'uniform float uSeen; varying vec2 vAt; void main() { float r = length(vAt), foot = length((vAt - vec2(0.0, -0.45)) / vec2(0.75, 0.5)); float a = 0.68 * pow(max(1.0 - r, 0.0), 1.2) + 0.4 * pow(max(1.0 - foot, 0.0), 1.5); gl_FragColor = vec4(0.0, 0.0, 0.0, min(a, 0.82) * uSeen); }',
});
const patch = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
const [UP, slope, place, size] = [new THREE.Vector3(0, 1, 0), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
const [face, spin] = [new THREE.Quaternion(), new THREE.Quaternion()];

// Hvor mye av disse myke flekkene som vises. Der figurene har ekte skygger, er de borte, se kastskygge.js.
export const blobs = { seen: 1 };

export class GroundShadow {
  constructor(parent) {
    this.mesh = new THREE.Mesh(patch, shade);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.updateMatrixWorld = () => {}; // den ligger på bakken, uansett hva figuren gjør
    this.seen = 1;
    this.mesh.onBeforeRender = () => { shade.uniforms.uSeen.value = this.seen; shade.uniformsNeedUpdate = true; };
    this.turn = 0;
    this.long = 1;
    parent.add(this.mesh);
  }

  // Lyset hentes fra figuren, se figur.js. ground svarer med hvor høyt bakken ligger, der den ikke er flat.
  lay(x, y, z, wide, figure, ground = null) {
    const six = figure.uniforms.uSix.value;
    this.seen = (1 - figure.uniforms.uHazeMix.value) * blobs.seen; // borte i tåka sammen med figuren
    this.mesh.visible = wide > 0.05 && blobs.seen > 0;
    if (!this.mesh.visible) return;
    const [ax, az] = [six[1].y - six[0].y, six[5].y - six[4].y]; // bort fra lyset
    const side = Math.min(1, Math.hypot(ax, az) / (0.02 + 0.5 * (six[0].y + six[1].y + six[4].y + six[5].y)));
    // Snur seg mykt når du bærer den fra én lampe til den neste.
    if (side > 0.08) {
      const off = Math.atan2(ax, az) - this.turn;
      this.turn += Math.atan2(Math.sin(off), Math.cos(off)) * 0.08;
    }
    this.long += (1 + 1.1 * side - this.long) * 0.08;
    const out = wide * 0.45 * this.long; // føttene står der skyggen begynner
    const [cx, cz] = [x + Math.sin(this.turn) * out, z + Math.cos(this.turn) * out];
    let at = y;
    slope.copy(UP);
    if (ground) {
      at = ground(cx, cz);
      slope.set(at - ground(cx + 0.3, cz), 0.3, at - ground(cx, cz + 0.3)).normalize();
    }
    face.setFromUnitVectors(UP, slope).multiply(spin.setFromAxisAngle(UP, this.turn));
    this.mesh.matrixWorld.compose(place.set(cx, at + 0.015, cz), face, size.set(wide, wide, wide * this.long));
  }
}
