// Kjøres i nettleseren av vaktbein.cjs. Gjør ferdige ganger (Mesh2Motion, CC0) om til steg for vakten med spyd.
// Bare føttene, hoften og knærne tas med. Beina til vakten er ikke like lange som menneskets, så alt måles i beinlengder.
import * as THREE from 'three';
import { GLTFLoader } from '../../vendor/loaders/GLTFLoader.js';

const MANY = 32; // stillinger i hver runde
const V = (...a) => new THREE.Vector3(...a);
const at = (o) => o.getWorldPosition(V());
const turnOf = (o) => o.getWorldQuaternion(new THREE.Quaternion());
const load = async (url) => { const f = await new GLTFLoader().setMeshoptDecoder(globalThis.unpack).loadAsync(url); f.scene.updateMatrixWorld(true); return f; };
const named = (root) => { const out = {}; root.traverse((o) => { out[o.name] ??= o; }); return out; };

// Hvor vakten har føttene når den står i ro, og hvor lange beina er.
function measure(scene) {
  const b = named(scene);
  const long = at(b.LårL).distanceTo(at(b.LeggL)) + at(b.LeggL).distanceTo(at(b.FotL));
  return { long, hip: at(b.Hofte), feet: [at(b.FotL), at(b.FotR)] };
}

function steps(source, clip, guard, { wide = 1, lift = 1, back = 0 }) {
  const b = named(source.scene);
  source.scene.updateMatrixWorld(true);
  const rest = [turnOf(b.foot_l), turnOf(b.foot_r)].map((q) => q.invert());
  const long = at(b.thigh_l).distanceTo(at(b.calf_l)) + at(b.calf_l).distanceTo(at(b.foot_l));
  const size = guard.long / long;
  const mixer = new THREE.AnimationMixer(source.scene);
  mixer.clipAction(clip).play();
  const poses = [];
  for (let i = 0; i < MANY; i++) {
    mixer.setTime((clip.duration * i) / MANY);
    source.scene.updateMatrixWorld(true);
    const feet = [b.foot_l, b.foot_r].map((f, k) => ({ at: at(f).multiplyScalar(size), turn: turnOf(f).multiply(rest[k]) }));
    poses.push({ hip: at(b.pelvis).multiplyScalar(size), feet, knees: [b.calf_l, b.calf_r].map((n) => at(n).multiplyScalar(size)), hips: [b.thigh_l, b.thigh_r].map((n) => at(n).multiplyScalar(size)) });
  }
  mixer.stopAllAction();
  mixer.uncacheRoot(source.scene);
  const mean = (f) => poses.reduce((s, p) => s + f(p), 0) / MANY;
  const middle = V(mean((p) => p.hip.x), mean((p) => p.hip.y), mean((p) => p.hip.z));
  const low = Math.min(...poses.flatMap((p) => p.feet.map((f) => f.at.y)));
  const out = poses.map((p) => ({
    hip: V(p.hip.x - middle.x, p.hip.y - middle.y, p.hip.z - middle.z),
    feet: p.feet.map((f, k) => {
      const home = guard.feet[k];
      return { at: V(home.x + (f.at.x - mean((o) => o.feet[k].at.x)) * wide, home.y + (f.at.y - low) * lift, f.at.z - middle.z + back), turn: f.turn };
    }),
  }));
  // Foten står når den er lavest. Farten bakover da er farten figuren må ha framover for at den ikke skal gli.
  const speeds = [];
  for (let i = 0; i < MANY; i++) for (const k of [0, 1]) {
    const [a, c] = [out[i].feet[k].at, out[(i + 1) % MANY].feet[k].at];
    if (Math.max(a.y, c.y) - guard.feet[k].y < 0.035) speeds.push([(c.x - a.x) * MANY / clip.duration, (c.z - a.z) * MANY / clip.duration]);
  }
  const mid = (c) => speeds.map((s) => s[c]).sort((x, y) => x - y)[speeds.length >> 1] ?? 0;
  const way = [-mid(0), -mid(1)];
  // Runden begynner når venstre fot er lengst fram i den veien figuren går, som i vaktens egne bevegelser.
  const pace = Math.hypot(...way) || 1;
  const reach = (p) => (p.feet[0].at.x * way[0] + p.feet[0].at.z * way[1]) / pace;
  const first = out.reduce((best, p, i) => (reach(p) > reach(out[best]) ? i : best), 0);
  return { long: clip.duration, way, poses: out.map((_, i) => out[(i + first) % MANY]) };
}

export async function make(list, guardUrl) {
  const guard = measure((await load(guardUrl)).scene);
  const clips = {};
  for (const { name, url, ...how } of list) {
    const file = await load(url);
    clips[name] = steps(file, file.animations[0], guard, how);
  }
  // 17 tall for hver stilling: hoften, og så stedet og vinkelen til hver fot.
  const names = Object.keys(clips);
  const data = new Int16Array(names.length * MANY * 17);
  let n = 0;
  for (const name of names) for (const p of clips[name].poses) {
    for (const v of p.hip) data[n++] = Math.round(v * 10000);
    for (const f of p.feet) { for (const v of f.at) data[n++] = Math.round(v * 10000); for (const v of f.turn) data[n++] = Math.round(v * 32000); }
  }
  let text = '';
  for (const byte of new Uint8Array(data.buffer)) text += String.fromCharCode(byte);
  return { data: btoa(text), info: { guard, clips: names.map((k) => ({ name: k, long: +clips[k].long.toFixed(3), way: clips[k].way.map((v) => +v.toFixed(3)), high: Math.max(...clips[k].poses.flatMap((p) => p.feet.map((f, i) => f.at.y - guard.feet[i].y))).toFixed(3), hip: [Math.min(...clips[k].poses.map((p) => p.hip.y)).toFixed(3), Math.max(...clips[k].poses.map((p) => p.hip.y)).toFixed(3)] })) } };
}
