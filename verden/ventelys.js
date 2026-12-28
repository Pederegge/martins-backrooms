// Ildfluer i mørket. Blir det svart mer enn et øyeblikk, fordi det neste stedet bygges, tennes de rundt deg, så du aldri står i et tomt, svart rom.
// Når bildet kommer, slukner de først. Klippene i filmene er kortere enn dette, og regnskapet har sin egen tavle.
import * as THREE from 'three';
import { LeafRoom } from './loevrom.js';

const MANY = 90;
const LATE = 0.7;            // sekunder med svart før de første tennes
const [COMES, GOES] = [1.2, 0.2]; // sekunder de bruker på å tennes og slukne
const LEAVES = 0.5;          // og så lenge bruker bladene på å komme når du er på vei til jungelen
const SWING = 1.5;           // så fort de kommer etter når du snur deg
const BLACK = 0.97;          // så tett må mørket være

export class WaitingLights {
  constructor(game) {
    this.game = game;
    this.dark = 0;
  }

  // Lages første gang det blir svart lenge, så ingen betaler for dem før de trengs.
  light() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3 * MANY), 3));
    g.setAttribute('seed', new THREE.BufferAttribute(Float32Array.from({ length: 4 * MANY }, (_, i) => ((i + 1) * 0.754877666 + (i % 4) * 0.569840291 * (i >> 2)) % 1), 4));
    this.uniforms = { uTime: { value: 0 }, uMuch: { value: 0 } };
    this.mesh = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */`
        attribute vec4 seed; uniform float uTime, uMuch; varying float vGlow;
        void main() {
          float turn = seed.x * 6.2832 + uTime * (0.03 + 0.05 * seed.w), far = 1.8 + 4.5 * seed.y;
          vec3 p = vec3(sin(turn) * far, -1.3 + 2.6 * seed.z + 0.16 * sin(uTime * (0.4 + 0.5 * seed.w) + seed.x * 40.0), cos(turn) * far);
          p.xz += 0.2 * vec2(sin(uTime * 0.6 + seed.y * 50.0), cos(uTime * 0.5 + seed.w * 50.0));
          float beat = 0.5 + 0.5 * sin(uTime * (0.9 + 0.9 * seed.z) + seed.w * 30.0);
          vGlow = smoothstep(seed.w * 0.7, seed.w * 0.7 + 0.3, uMuch) * (0.25 + 0.75 * beat * beat);
          vec4 v = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * v;
          gl_PointSize = clamp((46.0 + 46.0 * seed.y) * projectionMatrix[1][1] / max(0.5, -v.z), 3.0, 44.0);
        }`,
      fragmentShader: /* glsl */`
        varying float vGlow;
        void main() {
          float r = length(gl_PointCoord * 2.0 - 1.0);
          float soft = max(0.0, 1.0 - r);
          gl_FragColor = vec4((vec3(1.0, 0.62, 0.2) * soft * soft * 0.7 + vec3(1.0, 0.92, 0.7) * smoothstep(0.24, 0.05, r)) * vGlow, 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.renderOrder = 991.5; // over sløret og bladene
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.game.scene.add(this.mesh);
  }

  // Er du på vei til jungelen, står du mellom bladene og ikke i mørket.
  wood(delta, black) {
    const { game } = this;
    const goal = game.trip?.kind === 'kart' ? game.trip.target : (game.travelling || game.readying) && game.journey?.target;
    const comes = black && goal?.to === 'jungel';
    if (comes && !this.leaves) this.leaves = new LeafRoom(game.scene);
    if (!this.leaves) return;
    // Åpningen mellom bladene er der du ser, og kommer rolig etter når du snur deg. Er du flyttet, er den der med en gang.
    game.forward.set(0, 0, -1).transformDirection(game.camera.matrixWorld);
    const way = Math.atan2(game.forward.x, game.forward.z);
    const moved = this.leaves.mesh.position.distanceTo(game.head) > 1;
    if (!this.show || moved) this.way = way;
    this.way += Math.atan2(Math.sin(way - this.way), Math.cos(way - this.way)) * (1 - Math.exp(-SWING * delta));
    this.show = THREE.MathUtils.clamp((this.show ?? 0) + (comes ? delta / LEAVES : -delta / GOES), 0, 1);
    this.leaves.mesh.visible = this.show > 0;
    if (this.show) this.leaves.update(delta, game.head, this.way, this.show);
  }

  // Det som tegnes når resten ikke er klart.
  get shown() { return [this.mesh, this.leaves?.mesh]; }

  update(delta) {
    const { veil, words, quest, head } = this.game;
    const black = veil.visible && veil.material.opacity > BLACK && !words.visible && !quest?.finale?.board;
    this.dark = black ? this.dark + delta : 0;
    this.wood(delta, black);
    if (this.dark > LATE && !this.mesh) this.light();
    const { mesh, uniforms } = this;
    if (!mesh) return;
    if (black && !mesh.visible && this.dark > LATE) { mesh.position.copy(head); mesh.visible = true; }
    if (!mesh.visible) return;
    if (mesh.position.distanceTo(head) > 1) mesh.position.copy(head); // du er flyttet mens det var mørkt
    uniforms.uTime.value += delta;
    uniforms.uMuch.value = Math.max(0, Math.min(1, uniforms.uMuch.value + (black ? delta / COMES : -delta / GOES)));
    if (!black && uniforms.uMuch.value === 0) mesh.visible = false;
  }
}
