// Ekte ting til øya, ruinbyen og stormen: kasser, tønner, steiner, vrak og planter (verktoy/uteting.py). Alt deler ett bilde, så en hel leir tegnes i noen få.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/loaders/GLTFLoader.js';
import { DUSTY, Pile, air, picture } from './ruinlys.js';

// Plantene i bilder/planter.webp fra venstre, og hvor høye de er i forhold til bredden.
export const PLANT = { bregne: [0, 0.3], busk: [1, 0.78], gress: [2, 0.42], kratt: [3, 0.57] };

let shapes;
export function loadThings(renderer) {
  shapes ??= new GLTFLoader().loadAsync(new URL('./modeller/uteting.glb', import.meta.url).href).then((gltf) => {
    const out = {};
    gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse((o) => {
      if (!o.isMesh) return;
      const { position, normal, uv } = o.geometry.attributes;
      const [how, name] = o.name.split('-');
      (out[name] ??= {})[how === 'fjern' ? 'far' : 'near'] = { position: position.array, normal: normal.array, uv: uv.array, index: o.geometry.index.array };
      o.geometry.dispose();
    });
    return out;
  });
  shapes.catch(() => { shapes = null; });
  const map = picture('uteting', { repeat: false, renderer, along: 4 }).then((m) => {
    if (m.flipY) { m.flipY = false; m.anisotropy = 4; m.needsUpdate = true; renderer?.initTexture(m); }
    return m;
  });
  return Promise.all([shapes, map]).then(([s, m]) => ({ shapes: s, map: m }));
}

const roll = (n) => { const s = Math.sin(n * 12.9898 + 4.1) * 43758.5453; return s - Math.floor(s); };

// Samler tingene i biter på piece meter. Bitene bak deg tegnes ikke, de langt unna tegnes grovere, og lenger unna enn gone er de borte i tåka.
export class Things {
  constructor(shapes, { piece = 18, near = 11, gone = 0 } = {}) { Object.assign(this, { shapes, piece, near, gone, bits: new Map(), shade: new Pile() }); }

  // floor er høyden på bakken rundt tingen. Med den får tingen en myk skygge der den står.
  add(name, [x, y, z], { turn = 0, size = 1, tilt = 0, roll: lean = 0, tint = 1, floor = null, wide = null } = {}) {
    const shape = this.shapes[name];
    if (!shape) return this;
    const key = `${Math.floor(x / this.piece)} ${Math.floor(z / this.piece)}`;
    if (!this.bits.has(key)) this.bits.set(key, [new Pile(), new Pile()]);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, turn, lean, 'YXZ'));
    const [v, n] = [new THREE.Vector3(), new THREE.Vector3()];
    const colour = Array.isArray(tint) ? tint : [tint, tint, tint];
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    let [side, deep, tall] = [0, 0, 0.001]; // hvor langt den stikker ut til siden og framover
    for (const [k, how] of ['near', 'far'].entries()) {
      const s = shape[how];
      const pile = this.bits.get(key)[k];
      const first = pile.position.length / 3;
      for (let i = 0; i < s.position.length; i += 3) {
        v.fromArray(s.position, i).multiplyScalar(size).applyQuaternion(q);
        n.fromArray(s.normal, i).applyQuaternion(q);
        if (!k) { side = Math.max(side, Math.abs(v.x * cos - v.z * sin)); deep = Math.max(deep, Math.abs(v.x * sin + v.z * cos)); tall = Math.max(tall, v.y); }
        // Mørkere nederst, der det kommer lite lys til.
        const low = 0.55 + 0.45 * Math.min(1, Math.max(0, v.y) / Math.min(0.35, tall * 0.7 + 0.05));
        pile.position.push(v.x + x, v.y + y, v.z + z);
        pile.normal.push(n.x, n.y, n.z);
        pile.tint.push(colour[0] * low, colour[1] * low, colour[2] * low);
      }
      for (const t of s.uv) pile.uv.push(t);
      for (const i of s.index) pile.index.push(i + first);
    }
    if (floor) {
      const [w, d] = [side, deep].map((far) => Math.min(far, wide ?? 99) * 1.35 + 0.1);
      const at = (a, b) => { const [px, pz] = [x + a * w * cos + b * d * sin, z - a * w * sin + b * d * cos]; return [px, floor(px, pz) + 0.025, pz]; };
      this.shade.quad(at(-1, 1), at(1, 1), at(1, -1), at(-1, -1), [1, 1, 1], [[0, 0], [1, 0], [1, 1], [0, 1]]);
    }
    return this;
  }

  meshes(material) {
    const group = new THREE.Group();
    for (const [near, far] of this.bits.values()) {
      const both = new THREE.LOD();
      const made = [near, far].map((p) => p.geometry());
      made[0].computeBoundingSphere();
      const at = made[0].boundingSphere.center.clone();
      const wide = made[0].boundingSphere.radius;
      for (const g of made) { g.translate(-at.x, -at.y, -at.z); g.computeBoundingSphere(); }
      both.addLevel(new THREE.Mesh(made[0], material), 0).addLevel(new THREE.Mesh(made[1], material), Math.min(wide, this.piece * 0.7) + this.near, 0.06);
      if (this.gone) both.addLevel(new THREE.Object3D(), this.gone, 0.03);
      both.position.copy(at);
      group.add(both);
    }
    if (!this.shade.empty) { const m = this.shade.mesh(shadows()); m.renderOrder = 1; group.add(m); }
    return group;
  }
}

// Én ting satt sammen av flere, til noe som flytter på seg. Den tegnes grovere når den er lenger unna enn far.
export function bunch(shapes, material, list, far = 30) {
  const things = new Things(shapes, { piece: Infinity });
  for (const [name, at, how] of list) things.add(name, at, how);
  const both = new THREE.LOD();
  for (const [i, p] of [...things.bits.values()][0].entries()) both.addLevel(new THREE.Mesh(p.geometry(), material), i * far, 0.06);
  return both;
}

// Myke skygger på bakken under tingene.
function shadows() {
  return new THREE.ShaderMaterial({
    uniforms: air, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
    vertexShader: 'varying vec2 vUv; varying vec3 vP; void main() { vUv = uv; vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      varying vec2 vUv; varying vec3 vP;
      ${DUSTY}
      void main() {
        float r = length(vUv * 2.0 - 1.0);
        float far = distance(vP, cameraPosition);
        gl_FragColor = vec4(tone(throughAir(vec3(0.0), vP)), 0.72 * smoothstep(1.0, 0.35, r) * smoothstep(34.0, 20.0, far));
        #include <colorspace_fragment>
      }`,
  });
}

// En plante av to kort på kryss. kind er navnet i PLANT, og wide er bredden i meter.
export function plant(pile, kind, [x, y, z], wide, seed, tone = [1, 1, 1]) {
  const [k, tall] = PLANT[kind];
  const high = wide * tall * (0.85 + 0.3 * roll(seed + 9));
  const uv = [[k / 4 + 0.003, 0], [(k + 1) / 4 - 0.003, 0], [(k + 1) / 4 - 0.003, 1], [k / 4 + 0.003, 1]];
  for (const a of [seed, seed + 1.4 + 0.4 * roll(seed)]) {
    const [c, d] = [Math.cos(a) * wide / 2, Math.sin(a) * wide / 2];
    pile.quad([x - c, y, z - d], [x + c, y, z + d], [x + c, y + high, z + d], [x - c, y + high, z - d], tone, uv);
  }
}
