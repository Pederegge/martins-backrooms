// Lager den grove utgaven av en figur som brukes på avstand: bare en ny liste over trekanter mellom de hjørnene figuren har fra før.
// Må kjøres på nytt når figuren endres.
//   npm i @gltf-transform/core @gltf-transform/extensions meshoptimizer
//   node fjern.mjs ../figurer/vakt-2.glb Kropp 1800 ../figurer/vakt-2-fjern.bin
import fs from 'fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptSimplifier } from 'meshoptimizer';

const WEIGHT = 1;
const [from, name, triangles, to] = process.argv.slice(2);
await MeshoptSimplifier.ready;
const file = await new NodeIO().registerExtensions(ALL_EXTENSIONS).read(from);
const [part] = file.getRoot().listMeshes().find((m) => m.getName() === name).listPrimitives();
const points = new Float32Array(part.getAttribute('POSITION').getArray());
// Plassen i bildet veier tungt, ellers får armene fargen til rustningen.
const uv = new Float32Array(part.getAttribute('TEXCOORD_0').getArray());
const [index, error] = MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(part.getIndices().getArray()), points, 3, uv, 2, [WEIGHT, WEIGHT], null, triangles * 3, 1, ['Permissive', 'Prune']);
fs.writeFileSync(to, new Uint16Array(index));
console.log(`${index.length / 3} trekanter, avvik ${error.toFixed(3)}`);
