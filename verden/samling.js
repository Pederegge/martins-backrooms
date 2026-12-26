// Kronen du får når du har alle nuggetene. Selve nuggetene står i samleboka i lobbyen, se samlebok.js.
import * as THREE from 'three';
import { litMaterial } from '../monstre/figur.js';
import { TOTAL, foundAll } from './nuggets.js';

function crownShape() {
  const [spikes, around] = [6, 48];
  const spots = [];
  const index = [];
  for (const [side, r] of [[0, 1], [1, 0.9]]) for (let i = 0; i <= around; i++) {
    const a = (i / around) * Math.PI * 2;
    const tip = Math.abs((((i / around) * spikes) % 1) - 0.5) * 2;
    spots.push(Math.sin(a) * r, 0, Math.cos(a) * r, Math.sin(a) * r * 1.14, 0.42 + 0.6 * tip, Math.cos(a) * r * 1.14);
    if (i === around) continue;
    const k = (side * (around + 1) + i) * 2;
    index.push(...(side ? [k, k + 1, k + 2, k + 1, k + 3, k + 2] : [k, k + 2, k + 1, k + 1, k + 2, k + 3]));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(spots, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

// Har du alle nuggetene, eller leder du i et av spillene, har apen din en krone. Du ser den i speilet, og alle andre steder der hodet ditt vises.
export function crown(me, leads = false) {
  if (!me) return;
  const on = leads || foundAll() >= TOTAL;
  if (me.crowned) {
    // Tar noen andre ledelsen, er den borte.
    if (me.crowned.root && me.crowned.on !== on) { me.crowned.on = on; me.crowned.root.scale.setScalar(on ? 1 : 0); }
    return;
  }
  if (!on) return;
  me.crowned = { on: true };
  const { figure } = me;
  const bone = figure.bones.Hode ?? figure.bones.Hodet;
  const heads = figure.meshes.filter((m) => m.name.startsWith('Hodet') && !m.name.includes('pels') && !m.userData.pynt);
  if (!bone || !heads.length) return;
  me.root.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const spot = new THREE.Vector3();
  // Målt i knokkelen til hodet, så den følger med når du ser rundt deg.
  const mesh = new THREE.Mesh(crownShape(), litMaterial(new THREE.MeshStandardMaterial({ color: '#ffb81f', emissive: '#6b4300', side: THREE.DoubleSide }), figure.uniforms));
  for (const head of heads) for (let i = 0; i < head.geometry.attributes.position.count; i += 3) box.expandByPoint(me.root.worldToLocal(head.localToWorld(head.getVertexPosition(i, spot))));
  const r = 0.27 * Math.min(box.max.x - box.min.x, box.max.z - box.min.z);
  box.getCenter(spot).setY(box.max.y - r * 1.2);
  mesh.name = 'Hodet krone';
  mesh.visible = false;
  mesh.matrix.copy(bone.matrixWorld).invert().multiply(me.root.matrixWorld).multiply(new THREE.Matrix4().makeScale(r, r, r).setPosition(spot));
  mesh.matrixAutoUpdate = false;
  mesh.frustumCulled = false;
  const root = new THREE.Group(); // figuren bestemmer selv når hodet synes, så kronen slås av med størrelsen
  root.add(mesh);
  bone.add(root);
  me.crowned.root = root;
  figure.meshes.push(mesh);
}
