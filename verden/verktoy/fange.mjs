// Lager monstre/figurer/fange.glb: apen i en lett utgave, så fire av dem kan stå ved siden av hverandre på Quest 2.
// Bildene er ikke med. De hentes fra spiller.glb når spillet kjører, se verden/ape.js.
// Kjør i en mappe med pakkene:  npm i @gltf-transform/core @gltf-transform/functions @gltf-transform/extensions meshoptimizer
//   node fange.mjs <spiller.glb> <fange.glb> [hvor stor del av kroppen som beholdes, 0.75 for Bo]
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const need = createRequire(`${process.cwd()}/`);
const from = (name) => import(pathToFileURL(need.resolve(name)).href);
const { NodeIO } = await from('@gltf-transform/core');
const { simplifyPrimitive, prune, weld } = await from('@gltf-transform/functions');
const { EXTTextureWebP } = await from('@gltf-transform/extensions');
const { MeshoptSimplifier } = await from('meshoptimizer');

// Hvor stor del av trekantene hver del beholder. Hårstrå er løse blader og kan ikke forenkles. Kroppen må være fin i albuene, ellers stikker den mørke streken gjennom.
const KEEP = { Kropp: 0.52, Hodet: 0.42, 'Hodet øyne': 0.3, Stubber: 0.13, 'Hodet hår': 1 };

const [source, target, body] = process.argv.slice(2);
if (body) KEEP.Kropp = Number(body);
const io = new NodeIO().registerExtensions([EXTTextureWebP]);
const doc = await io.read(source);
await MeshoptSimplifier.ready;
await doc.transform(weld());
for (const node of doc.getRoot().listNodes()) {
  const mesh = node.getMesh();
  if (!mesh) continue;
  const ratio = KEEP[node.getName().normalize('NFC')];
  if (!ratio) { node.dispose(); mesh.dispose(); continue; }
  for (const p of mesh.listPrimitives()) {
    for (const name of p.listSemantics()) if (name === '_PELS') p.setAttribute(name, null); // lengden på pelsen, for den har de ikke
    if (ratio < 1) simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio, error: 0.03 });
    console.log(node.getName(), p.getIndices().getCount() / 3);
  }
}
for (const clip of doc.getRoot().listAnimations()) if (clip.getName().normalize('NFC') !== 'Stå') clip.dispose();
for (const t of doc.getRoot().listTextures()) t.dispose();
await doc.transform(prune({ keepAttributes: true, keepLeaves: true }));
await io.write(target, doc);
