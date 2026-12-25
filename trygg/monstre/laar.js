// Lårene med bandasje, tatt ut av figuren av apen, så de ser like ut på operasjonsbenken som på kroppen din.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { loadFigure } from './figur.js';

const HIP = 0.09; // så høyt over gulvet hoften er når apen sitter

// Gir form og bilde. Hoften er i origo, lårene peker mot -z, og alt er size ganger så stort som på kroppen.
export async function thighs(size) {
  const file = await loadFigure(new URL('./figurer/spiller.glb', import.meta.url).href);
  file.scene.updateMatrixWorld(true);
  const parts = [];
  let map = null;
  file.scene.traverse((o) => {
    if (!o.isMesh || !o.name.startsWith('Stubber')) return;
    map ??= o.material.map;
    const { position, normal, uv } = o.geometry.attributes;
    const g = new THREE.BufferGeometry();
    // Verdiene kan være pakket, så de leses ut som vanlige tall.
    for (const [name, from, n] of [['position', position, 3], ['normal', normal, 3], ['uv', uv, 2]]) {
      const out = new Float32Array(from.count * n);
      for (let i = 0; i < from.count; i++) for (let k = 0; k < n; k++) out[i * n + k] = from.getComponent(i, k);
      g.setAttribute(name, new THREE.BufferAttribute(out, n));
    }
    g.setIndex(o.geometry.index.clone());
    parts.push(g.applyMatrix4(o.matrixWorld));
  });
  const geometry = mergeGeometries(parts);
  geometry.translate(0, -HIP, 0).rotateY(Math.PI).scale(size, size, size);
  return { geometry, map };
}
