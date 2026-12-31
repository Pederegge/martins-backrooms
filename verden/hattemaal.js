// Måler hodet på en ape, og setter hatter ned på panna i stedet for oppå hodet. Brukes av hatter.js (veggen i garderoben) og pynt-paa.js (butikken og kistene).
// Alt er i figurens egne mål, slik den står i Blender: y er opp og z er fram, i meter. Pannen er en halv kule over kanten av hatten.
import * as THREE from 'three';

const RIM = 0.066;       // så langt over øynene går kanten av hatten
const NARROWS = 0.97;    // pannen er litt smalere der enn midt på hodet
const LEAN = 0.1;        // hatten lener seg litt bakover, i radianer
const SNUG = 0.965;      // håret under hatten legges inntil hodet, så ingenting stikker gjennom
const TUFT = 0.12;       // og så langt over kanten slutter ørene
const PLAIN = { x: 0.075, y: 0.745, z: 0.2, top: 0.815 };

// Hvordan hver hatt sitter. inner er halve bredden på åpningen, slik den er laget, og snug hvor stor del av hodet den skal gå rundt: 1 er helt nede på panna, 0,6 er oppå.
// high gjør den lavere eller høyere, up og back er hvor åpningen er målt fra øynene, og bare lar håret stikke opp.
const HATS = {
  party: { inner: 0.62, snug: 0.62 }, propeller: { inner: 0.9, snug: 1.03 }, blades: { inner: 0.9, snug: 1.03 }, cowboy: { inner: 0.8, snug: 1, high: 0.9 }, coconut: { inner: 0.95, snug: 1.06 },
  top: { inner: 0.76, snug: 0.95, high: 0.9 }, pirate: { inner: 0.85, snug: 1.05 }, wizard: { inner: 0.8, snug: 1, high: 0.75 }, viking: { inner: 0.93, snug: 1.06 },
  redehatt: { inner: 0.145, snug: 0.8, up: 0.215, back: 0.19 }, klosshatt: { inner: 0.115, snug: 0.6, up: 0.208, back: 0.19 }, smeltehjelm: { inner: 0.18, snug: 1.05, up: 0.178, back: 0.19 },
  kokkehatt: { inner: 0.155, snug: 0.97, high: 0.8, up: 0.19, back: 0.19 }, pipehatt: { inner: 0.125, snug: 0.66, up: 0.183, back: 0.19 },
  exithatt: { inner: 0.148, snug: 1.02, high: 0.9, up: 0.185, back: 0.19 }, kjegle: { inner: 0.128, snug: 0.72, up: 0.2, back: 0.19 }, banankasse: { inner: 0.14, snug: 0.72, up: 0.2, back: 0.19 },
  gladiatorhjelm: { inner: 0.166, snug: 1.06, up: 0.19, back: 0.19 },
  fruktkurv: { inner: 0.125, snug: 0.7, up: 0.19, back: 0.19 }, trehoder: { inner: 0.105, snug: 0.6, up: 0.195, back: 0.19 },
  kremtopp: { inner: 0.16, snug: 0.85, up: 0.165, back: 0.13 }, pirathatt: { inner: 0.145, snug: 1.02, up: 0.155, back: 0.195 },
  junglekrone: { inner: 0.13, snug: 0.96, up: 0.185, back: 0.19, bare: true }, gullkrone: { inner: 0.118, snug: 0.88, up: 0.2, back: 0.19, bare: true },
};
export const fits = (name) => name in HATS;

const spot = new THREE.Vector3();
const flat = new THREE.Matrix4();

// Hvor øynene er på denne apen.
export function eyesOf(figure) {
  const mesh = figure.meshes.find((m) => m.name.normalize('NFC').includes('øyne'));
  if (!mesh) return PLAIN;
  if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
  const { min, max } = mesh.geometry.boundingBox;
  return { x: max.x - (max.y - min.y) * 0.46, y: (min.y + max.y) / 2, z: max.z, top: max.y };
}

// Hvor mye hvert punkt følger hodet. Ørene har egne knokler, så de er ikke med.
function onHead({ geometry, skeleton }, bone, most = 0.6) {
  const at = skeleton?.bones.indexOf(bone) ?? -1;
  const { skinIndex, skinWeight } = geometry.attributes;
  if (at < 0 || !skinIndex) return null;
  return (i) => { let w = 0; for (let k = 0; k < 4; k++) if (skinIndex.getComponent(i, k) === at) w += skinWeight.getComponent(i, k); return w > most; };
}

const skulls = new WeakMap();
// Hodet uten hår: rim er høyden på kanten, z midten, wide og deep halve bredden og lengden der, og high hvor høyt det går over kanten.
export function skullOf(figure) {
  if (skulls.has(figure)) return skulls.get(figure);
  const bone = figure.bones.Hode ?? figure.bones.Hodet;
  const eyes = eyesOf(figure);
  const [front, points] = [[], []];
  let inverse = null;
  for (const m of figure.meshes) {
    if (m.userData.pynt || / ?strek$/.test(m.name) || m.name.normalize('NFC').includes('øyne')) continue;
    const mine = onHead(m, bone);
    if (!mine) continue;
    inverse ??= m.skeleton.boneInverses[m.skeleton.bones.indexOf(bone)];
    const { position } = m.geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      const y = position.getY(i);
      if (y < eyes.y || !mine(i)) continue;
      if (y < eyes.top + 0.03 && Math.abs(position.getX(i)) < 0.05) front.push(position.getZ(i));
      points.push([position.getX(i), y, position.getZ(i)]);
    }
  }
  let skull = null;
  if (inverse && front.length > 4) {
    front.sort((a, b) => a - b);
    const [back, face] = [front[0], front.at(-1)];
    const half = NARROWS * (face - back) / 2;
    skull = { bone, inverse, eyes, rim: eyes.top + RIM, z: (face + back) / 2, wide: half, deep: half * 0.96, high: 0 };
    // Toppen regnes ut fra punktene litt ut til siden. Håret stikker opp, så de laveste gjelder.
    const guess = points.map(([x, y, z]) => [Math.hypot(x / skull.wide, (z - skull.z) / skull.deep), y - skull.rim]).filter(([r, y]) => y > 0 && r > 0.35 && r < 0.75).map(([r, y]) => y / Math.sqrt(1 - r * r)).sort((a, b) => a - b);
    skull.high = THREE.MathUtils.clamp(guess[Math.floor(guess.length * 0.3)] ?? 0.6 * half, 0.5 * half, 0.72 * half);
  }
  skulls.set(figure, skull);
  return skull;
}

// Setter hatten på hodet. Svarer med stedet den skal henge i.
export function seat(figure, name) {
  const skull = skullOf(figure);
  if (!skull) return null;
  const { inner, snug, high = 1, up = null, back = 0 } = HATS[name];
  const size = [skull.wide, skull.deep].map((half) => (snug * half) / inner);
  const place = new THREE.Group();
  const y = skull.rim + skull.high * Math.sqrt(Math.max(0, 1 - snug * snug)) - (snug < 0.9 ? 0.012 : 0);
  place.position.set(0, y, skull.z);
  place.rotation.x = -LEAN;
  place.scale.set(size[0], high * (size[0] + size[1]) / 2, size[1]);
  const holder = new THREE.Group();
  holder.applyMatrix4(skull.inverse);
  holder.add(place);
  if (up !== null) { // de fra butikken er laget ut fra øynene
    const inside = new THREE.Group();
    inside.position.set(0, -(skull.eyes.y + up), -(skull.eyes.z - back));
    place.add(inside);
    skull.bone.add(holder);
    return { holder, inside };
  }
  skull.bone.add(holder);
  return { holder, inside: place };
}

// Så høyt over øynene det øverste på hatten er. Navneskiltet henger over det. Kroppen måles bare når den har fått noe annet på.
export function crest(me) {
  const skull = skullOf(me.figure);
  if (!skull) return 0;
  const key = skull.bone.children.reduce((sum, o) => sum + o.id, 0);
  if (me.crested?.key !== key) me.crested = { key, high: measured(skull) };
  return me.crested.high * Math.max(1, me.headed ?? 1);
}

function measured({ bone, inverse, eyes }) {
  const out = inverse.clone().invert();
  bone.updateWorldMatrix(true, true);
  const home = bone.matrixWorld.clone().invert();
  let high = eyes.y;
  bone.traverse((m) => {
    if (!/^Hodet (hatt|pynt)$/.test(m.name)) return;
    flat.multiplyMatrices(home, m.matrixWorld).premultiply(out);
    const { position } = m.geometry.attributes;
    for (let i = 0; i < position.count; i++) high = Math.max(high, spot.fromBufferAttribute(position, i).applyMatrix4(flat).y);
  });
  return high - eyes.y;
}

// --- Håret under hatten ---

// Apene av samme slag deler form, så den som får hatt, får sin egen. why er hvem som ba om det, for hatten fra veggen og den fra butikken byttes hver for seg.
const tucked = new WeakMap();
export function tuck(figure, why, name) {
  if (HATS[name].bare) return;
  const skull = skullOf(figure);
  if (!skull) return;
  let mine = tucked.get(figure);
  if (!mine) {
    mine = { why: new Set(), meshes: [] };
    const made = new Map();
    for (const m of figure.meshes) {
      const near = !m.userData.pynt && onHead(m, skull.bone, 0.05); // hårtustene følger ørene litt også
      if (!near) continue;
      const was = m.geometry;
      if (!made.has(was)) made.set(was, pressed(was, near, skull));
      const now = made.get(was);
      if (now) { m.geometry = now; mine.meshes.push([m, was, now]); }
    }
    tucked.set(figure, mine);
  }
  mine.why.add(why);
}

export function untuck(figure, why) {
  const mine = tucked.get(figure);
  if (!mine) return;
  mine.why.delete(why);
  if (mine.why.size) return;
  for (const [m, was, now] of mine.meshes) { if (m.geometry === now) m.geometry = was; now.dispose(); }
  tucked.delete(figure);
}

// En utgave av formen der alt over kanten på hatten ligger inntil hodet.
function pressed(geometry, near, skull) {
  const position = geometry.attributes.position.clone();
  let any = false;
  for (let i = 0; i < position.count; i++) {
    spot.fromBufferAttribute(position, i);
    const y = spot.y - skull.rim;
    if (y < 0.004 || (y < TUFT && !near(i))) continue; // helt oppe er alt hår, også det som følger ørene
    const far = Math.hypot(spot.x / skull.wide, y / skull.high, (spot.z - skull.z) / skull.deep) / SNUG;
    if (far <= 1) continue;
    position.setXYZ(i, spot.x / far, skull.rim + y / far, skull.z + (spot.z - skull.z) / far);
    any = true;
  }
  if (!any) return null;
  const g = new THREE.BufferGeometry().setIndex(geometry.index);
  for (const [name, attribute] of Object.entries(geometry.attributes)) g.setAttribute(name, name === 'position' ? position : attribute);
  for (const { start, count, materialIndex } of geometry.groups) g.addGroup(start, count, materialIndex);
  g.userData = geometry.userData;
  return g;
}
