// Kjøres i nettleseren av mylder.cjs. Lager de lette apene til mylder.js: færre flater, farge på punktene i stedet for bilder, og bevegelsene regnet ut på forhånd.
import * as THREE from 'three';
import { Chimp, loadApes } from '../ape.js';
import { CLIPS } from './mylder-klipp.js';

const { MeshoptSimplifier: simple } = globalThis.meshopt;
const RATE = 12;         // stillinger i sekundet
// Trekanter i hver del: på nært hold, lenger unna, og langt unna der man bare ser omrisset og øynene. Ansiktet får mest, for det er det man ser på.
const SHARE = { Hodet: [2100, 420, 150], 'Hodet_øyne': [300, 90, 24], Kropp: [900, 320, 130], Stubber: [200, 60, 16] };
const TINGS = 4;
// Tre sett med bevegelser, for armene er ikke like lange. De andre låner settet til den som ligner mest.
const SETS = ['saki', 'orang', 'gibbon'];
const KINDS = [['gibbon', 2], ['orang', 1], ['brole', 0], ['tamarin', 0], ['mandrill', 1], ['saki', 0], ['baby', 0], ['loeve', 0]];
const STILL = new Set(['tromme', 'bukk', 'gryte', 'ball', 'spann', 'tau', 'kar', 'nott']); // disse følger ikke med når kroppen lener seg

const V = (...a) => new THREE.Vector3(...a);
const M = () => new THREE.Matrix4();
const light = { bane: null, at: () => new Float32Array(10), strongest: () => [] };

const pixels = new Map();
function sampler(texture) {
  if (!texture) return () => [1, 1, 1];
  if (!pixels.has(texture)) {
    const { image } = texture;
    const c = new OffscreenCanvas(256, 256);
    const pen = c.getContext('2d', { willReadFrequently: true });
    pen.imageSmoothingQuality = 'high';
    pen.drawImage(image, 0, 0, 256, 256);
    pixels.set(texture, pen.getImageData(0, 0, 256, 256).data);
  }
  const data = pixels.get(texture);
  const wrap = (v) => ((v % 1) + 1) % 1;
  return (u, v) => { const [x, y] = [u, v].map((t, i) => Math.min(255, Math.floor(wrap(t) * 256))); const i = 4 * (y * 256 + x); return [data[i], data[i + 1], data[i + 2]].map((b) => new THREE.Color().setRGB(b / 255, 0, 0, THREE.SRGBColorSpace).r); };
}

// Alle delene av en ape i én form, med steder i hvilestilling.
function whole(file, used) {
  const out = { position: [], normal: [], colour: [], bones: [], weights: [], line: [], eye: [], index: {} };
  file.scene.updateMatrixWorld(true);
  file.scene.traverse((o) => {
    if (!o.isSkinnedMesh || o.name.startsWith('Bein')) return;
    const look = o.userData.original?.isMaterial ? o.userData.original : o.material;
    const tone = sampler(look.map);
    const { position, normal, uv, skinIndex, skinWeight, _strek } = o.geometry.attributes;
    const p = V();
    const spots = new Map(); // punktene på hver side av en søm blir til ett
    const own = [];
    for (let i = 0; i < position.count; i++) {
      const key = [position.getX(i), position.getY(i), position.getZ(i)].map((v) => Math.round(v * 5000)).join();
      if (spots.has(key)) { own.push(spots.get(key)); continue; }
      spots.set(key, out.position.length / 3);
      own.push(out.position.length / 3);
      p.fromBufferAttribute(position, i).applyMatrix4(o.bindMatrix);
      out.position.push(p.x, p.y, p.z);
      p.fromBufferAttribute(normal, i).transformDirection(o.bindMatrix);
      out.normal.push(p.x, p.y, p.z);
      out.colour.push(...tone(uv.getX(i), uv.getY(i)).map((c, k) => c * look.color.getComponent?.(k) || c * [look.color.r, look.color.g, look.color.b][k]));
      const list = [0, 1, 2, 3].map((k) => [skinWeight.getComponent(i, k), skinIndex.getComponent(i, k)]).sort((a, b) => b[0] - a[0]);
      out.bones.push(list[0][1], list[1][0] > 0 ? list[1][1] : list[0][1]);
      out.weights.push(list[0][0] / (list[0][0] + list[1][0]));
      used.add(list[0][1]).add(list[1][0] > 0 ? list[1][1] : list[0][1]);
      out.eye.push(o.name.includes('øyne') ? 1 : 0);
      out.line.push(_strek ? _strek.getX(i) : 0);
    }
    out.index[o.name] = Array.from({ length: o.geometry.index.count }, (_, i) => own[o.geometry.index.getX(i)]);
  });
  return out;
}

// Færre trekanter, men øynene og mønsteret i ansiktet beholdes.
function fewer(g, far) {
  const n = g.position.length / 3;
  const extra = new Float32Array(n * 6);
  for (let i = 0; i < n; i++) extra.set([...g.normal.slice(3 * i, 3 * i + 3), ...g.colour.slice(3 * i, 3 * i + 3)], 6 * i);
  return Object.entries(g.index).flatMap(([name, index]) => {
    const [out] = simple.simplifyWithAttributes(new Uint32Array(index), new Float32Array(g.position), 3, extra, 6, [0.2, 0.2, 0.2, 1.6, 1.6, 1.6], null, SHARE[name][far] * 3, far > 1 ? 1 : 0.5, []);
    return [...out];
  });
}

function pack(g, index, hull) {
  const seen = new Map();
  const list = [];
  const put = (i, line) => { const key = `${i} ${line}`; if (!seen.has(key)) { seen.set(key, list.length); list.push([i, line]); } return seen.get(key); };
  const order = [...index].map((i) => put(i, 0));
  // Streken rundt er den samme formen vrengt og litt større.
  for (let i = 0; i < hull.length; i += 3) { const t = [hull[i], hull[i + 2], hull[i + 1]]; if (t.every((k) => g.line[k] > 0)) order.push(...t.map((k) => put(k, 1))); }
  const n = list.length;
  const [place, normal, colour, bones] = [new Float32Array(n * 3), new Int8Array(n * 4), new Uint8Array(n * 4), new Uint8Array(n * 4)];
  list.forEach(([i, line], j) => {
    place.set(g.position.slice(3 * i, 3 * i + 3), 3 * j);
    normal.set([...g.normal.slice(3 * i, 3 * i + 3).map((v) => Math.round(v * 127)), 127 * g.eye[i]], 4 * j);
    colour.set([...g.colour.slice(3 * i, 3 * i + 3).map((v) => Math.round(255 * Math.sqrt(Math.min(1, v)))), line ? Math.round(255 * Math.min(1, g.line[i])) : 0], 4 * j);
    bones.set([g.bones[2 * i], g.bones[2 * i + 1], Math.round(255 * g.weights[i]), 0], 4 * j);
  });
  return { place, normal, colour, bones, index: new Uint16Array(order) };
}

function body(c, first) {
  const m = M();
  if (first.hang) return m.makeRotationZ((c.swing ?? 0) + (c.flip ? Math.PI : 0)).multiply(M().makeTranslation(...(c.flip ? [0, -0.02, 0] : [-0.1, -1.06, -0.02])));
  m.makeTranslation(c.x ?? 0, c.up ?? 0, c.z ?? 0).multiply(M().makeRotationY(c.turn ?? 0)).multiply(M().makeRotationZ((c.roll ?? 0) + (c.flip ? Math.PI : 0)));
  const about = (h, r) => m.multiply(M().makeTranslation(0, h, 0)).multiply(r).multiply(M().makeTranslation(0, -h, 0));
  if (c.spin) about(0.42, M().makeRotationX(c.spin));
  if (c.cart) about(0.55, M().makeRotationZ(c.cart));
  if (c.tip) about(0.2, M().makeRotationX(c.tip));
  return m;
}

function bake(file, names, kept) {
  const group = new THREE.Group();
  const out = [];
  for (const name of names) {
    const clip = CLIPS[name];
    const many = Math.max(8, Math.round(clip.long * RATE));
    const chimp = new Chimp(file, light, group, { x: 0, z: 0, heading: 0 });
    chimp.ground = 0;
    chimp.time = 0;
    const mesh = chimp.figure.meshes.find((m) => m.isSkinnedMesh);
    const eye = V(0, 0.75, 3);
    const steps = 3; // mellom hver stilling som skrives, så det er mykt
    for (let i = -many; i < many; i++) {
      for (let s = 1; s <= steps; s++) {
        const k = ((((i - 1 + s / steps) / many) % 1) + 1) % 1;
        const c = clip.do(k);
        const held = body(c, clip).invert();
        const put = (side) => (c.grounded === true || c.grounded === side ? V(...c[side]).applyMatrix4(held) : V(...c[side]));
        chimp.update(clip.long / many / steps, eye, { hands: { L: put('L'), R: put('R') }, nod: V(c.nod ?? 0, c.headTurn ?? 0, c.headRoll ?? 0), mood: c.mood ?? 'calm' });
        if (s < steps || i < 0) continue;
        const X = body(c, clip);
        group.updateMatrixWorld(true);
        mesh.skeleton.update();
        const row = [];
        const write = (m) => row.push(...[0, 1, 2].flatMap((r) => [m.elements[r], m.elements[4 + r], m.elements[8 + r], m.elements[12 + r]]));
        for (const b of kept) write(M().fromArray(mesh.skeleton.boneMatrices, 16 * b).premultiply(X));
        for (let t = 0; t < TINGS; t++) {
          const it = c.ting?.[t];
          if (!it) { write(M().makeScale(0, 0, 0)); continue; }
          const m = M().compose(V(it[1], it[2], it[3]), new THREE.Quaternion().setFromEuler(new THREE.Euler(it[4], it[5], it[6], 'YXZ')), V(1, 1, 1));
          write(STILL.has(it[0]) ? m : m.premultiply(X));
        }
        out.push(row);
      }
    }
    chimp.dispose();
  }
  return out;
}

export async function make() {
  await simple.ready;
  const names = Object.keys(CLIPS);
  const used = new Set();
  const files = {};
  for (const n of new Set([...SETS, ...KINDS.map(([k]) => k)])) files[n] = await loadApes(n);
  const bodies = KINDS.map(([kind, set]) => ({ kind, set, g: whole(files[kind], used) }));
  const kept = [...used].sort((a, b) => a - b);
  const inverses = (file) => { let s = null; file.scene.traverse((o) => { if (o.isSkinnedMesh) s ??= o.skeleton; }); return s.boneInverses; };
  // Den som låner bevegelser, får skuldre og hender flyttet dit de er på den den låner av.
  for (const { kind, set, g } of bodies) {
    const [own, theirs] = [inverses(files[kind]), inverses(files[SETS[set]])];
    const shift = own.map((m, i) => theirs[i].clone().invert().multiply(m));
    const [p, q] = [V(), V()];
    for (let i = 0; i < g.weights.length; i++) {
      const w = g.weights[i];
      p.fromArray(g.position, 3 * i).applyMatrix4(shift[g.bones[2 * i]]).multiplyScalar(w);
      q.fromArray(g.position, 3 * i).applyMatrix4(shift[g.bones[2 * i + 1]]).multiplyScalar(1 - w);
      p.add(q).toArray(g.position, 3 * i);
    }
    g.bones = g.bones.map((b) => kept.indexOf(b));
  }
  const parts = [];
  let size = 0;
  const add = (array) => { const at = size; parts.push([at, array]); size += Math.ceil(array.byteLength / 4) * 4; return [at, array.length]; };
  const head = { rate: RATE, rows: kept.length + TINGS, bones: kept.length, clips: {}, kinds: [], sets: [] };
  let row = 0;
  for (const n of names) { const many = Math.max(8, Math.round(CLIPS[n].long * RATE)); head.clips[n] = { from: row, many, long: CLIPS[n].long, ting: things(CLIPS[n]) }; row += many; }
  for (const { kind, set, g } of bodies) {
    const [near, far, speck] = [0, 1, 2].map((k) => fewer(g, k));
    head.kinds.push({ kind, set, near: Object.fromEntries(Object.entries(pack(g, near, far)).map(([k, a]) => [k, add(a)])), far: Object.fromEntries(Object.entries(pack(g, far, [])).map(([k, a]) => [k, add(a)])), speck: Object.fromEntries(Object.entries(pack(g, speck, [])).map(([k, a]) => [k, add(a)])), many: [near.length / 3, far.length / 3, speck.length / 3] });
  }
  for (const s of SETS) { const rows = bake(files[s], names, kept); head.sets.push(add(Uint16Array.from(rows.flat(), (v) => THREE.DataUtils.toHalfFloat(v)))); head.frames = rows.length; }
  const text = new TextEncoder().encode(JSON.stringify(head).padEnd(Math.ceil(JSON.stringify(head).length / 4) * 4));
  const all = new Uint8Array(4 + text.length + size);
  new DataView(all.buffer).setUint32(0, text.length, true);
  all.set(text, 4);
  for (const [at, a] of parts) all.set(new Uint8Array(a.buffer, a.byteOffset, a.byteLength), 4 + text.length + at);
  let s = '';
  for (let i = 0; i < all.length; i += 30000) s += String.fromCharCode(...all.subarray(i, i + 30000));
  return { data: btoa(s), info: { frames: head.frames, rows: head.rows, kinds: head.kinds.map((k) => [k.kind, ...k.many, k.near.place[1] / 3]) } };
}
const things = (clip) => (clip.do(0.1).ting ?? []).map(([name]) => name);
