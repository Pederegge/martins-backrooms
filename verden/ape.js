// Apene i cellene, både de ekte og kopiene. Kopiene er den samme apen med noe som er for mye av: en arm, et hode, et øye.
// Kroppen er en lett utgave av spiller.glb, laget med verktoy/fange.mjs, så fire av dem kan stå ved siden av hverandre.
import * as THREE from 'three';
import { Figure, loadFigure } from '../monstre/figur.js';
import { fuzz } from '../monstre/dotter.js';
import { aim, bendArm, fistAt, gripWith, handsOf } from '../monstre/kropp.js';
import { mark } from '../monstre/kjennetegn.js';
import { Alive, faceOf } from '../monstre/liv.js';
import { apeFile, chosenApe, smallApeFile } from '../monstre/valgt.js';
import { Bearing } from './apekropp.js';
import { RICH } from './svake.js';
import { wrap } from './smaatt.js';

const MAIN = /^(blaa|bo|kiki|pip)$/;
const STRIDE = 0.42;     // så langt kan hånda henge etter før den flyttes, i meter
const MIDDLE = 0.34;     // så høyt oppe er magen
const SOFT = 9;          // hvor fort hendene vrir seg over når den begynner med noe nytt
const GLIDES = [150, 17.5]; // og hvordan de flytter seg: sats, fart og så litt for langt. Stivhet og demping
const TURNS = 5;         // og så fort kan albuen minst svinge, i radianer i sekundet
const LIFT = 0.17;       // sekunder hvert håndflytt tar

// Et sprang: når i spranget, låret og leggen (0 er rett ned, positivt er fram), foten, hvor høyt kroppen er løftet fra sittende (1 er strake bein),
// hvor mye den lener seg fram, og hvor hendene er (ut, opp og fram). Den går ned i knærne, skyver fra, trekker beina opp i lufta og strekker dem mot bakken.
const LEAPS = [
  [0.00, 0.95, -0.80, 1.30, 0.62, 0.16, 0.30, 0.50, 0.10],
  [0.07, 1.45, -0.95, 1.40, 0.36, 0.30, 0.34, 0.42, -0.12],
  [0.16, -0.12, -0.25, 0.50, 1.00, 0.16, 0.26, 0.95, 0.32],
  [0.30, -0.30, -0.85, 0.00, 1.00, 0.06, 0.52, 1.28, 0.10],
  [0.55, 1.15, -0.35, 0.60, 0.92, 0.10, 0.66, 1.16, -0.02],
  [0.84, 0.62, 0.05, 1.10, 1.00, -0.04, 0.54, 0.92, 0.16],
  [1.00, 0.45, -0.30, 1.45, 0.88, 0.10, 0.34, 0.60, 0.26],
];
export const SETS = 0.16; // så stor del av spranget står den på bakken og tar sats

// Formen i spranget etter t, fra 0 til 1.
export function leapAt(t, out = []) {
  const i = Math.max(1, LEAPS.findIndex((s) => s[0] >= t));
  const [a, b] = [LEAPS[i - 1], LEAPS[i]];
  const k = THREE.MathUtils.smoothstep(t, a[0], b[0]);
  for (let j = 1; j < a.length; j++) out[j - 1] = a[j] + (b[j] - a[j]) * k;
  return out;
}

const V = (...a) => new THREE.Vector3(...a);
const clamp = THREE.MathUtils.clamp;
const smooth = THREE.MathUtils.smoothstep;
const FLUNG = 1.3;   // så langt glir ikke hånda midt i en kollbøtte
const CUT = 1.2;     // flytter apen seg så langt på ett bilde, er det et nytt bilde i en film, og da skal hendene være framme med en gang
const STRETCH = 1.3; // så mye lengre enn ellers kan en arm bli når hånda skal et sted
const [v, w, w2] = [V(), V(), V()];
const turn = new THREE.Quaternion();
const lean = new THREE.Euler();

// Det en kopi kan ha for mye av. root er knokkelen som får en kopi, og parent den kopien vokser ut av.
// side sier hvilken arm det er, og at hvor hånda holdes når den sitter stille, målt fra bakken under apen.
const EXTRAS = {
  arm: [{ root: 'OverarmR', parent: 'Bryst', place: [-0.13, 0.02, 0.05], scale: 0.95, side: 'R', at: [-0.42, 0.98, 0.2] }],
  armer: [
    { root: 'OverarmL', parent: 'Rygg', place: [0.13, 0.1, 0.03], scale: 0.85, side: 'L', at: [0.4, 0.3, 0.26] },
    { root: 'OverarmR', parent: 'Rygg', place: [-0.13, 0.1, 0.03], scale: 0.85, side: 'R', at: [-0.4, 0.3, 0.26] },
  ],
  hode: [{ root: 'Hode', parent: 'Bryst', place: [0.17, 0.18, 0.03], turn: [0.1, 0.35, -0.5], scale: 0.62 }],
  oye: [{ root: 'Hode', only: 'øyne', parent: 'Hode', place: [0.055, 0.179, 0.080], scale: 0.6, half: true }],
  hand: [{ root: 'HåndL', parent: 'Bryst', place: [0.13, 0.13, 0.02], turn: [0.1, 0, -0.35], scale: 0.9 }],
  haler: [
    { root: 'Hale1', parent: 'Hofte', place: [0.09, 0.03, -0.1], turn: [0, 0, -0.75], scale: 1.25 },
    { root: 'Hale1', parent: 'Hofte', place: [-0.09, 0.03, -0.1], turn: [0, 0, 1.5], scale: 1.25 },
  ],
};
// Bo har ingen hale, så han får to ører til. Hatten til Pip dekker pannen, så øyet hans sitter lavere.
const OWN = {
  bo: { haler: [{ root: 'ØreL', parent: 'Hode', place: [0.165, 0.265, 0.02], turn: [0, 0, 0.8], scale: 1.15 }, { root: 'ØreR', parent: 'Hode', place: [-0.165, 0.265, 0.02], turn: [0, 0, -0.8], scale: 1.15 }] },
  pip: { oye: [{ ...EXTRAS.oye[0], place: [0.036, 0.146, 0.108] }] },
};
export const PLAIN = ['arm', 'armer', 'hode'];   // lett å se
export const SUBTLE = ['oye', 'hand', 'haler'];  // da må du se nøye

// Vennene har hver sin kropp, i samme rekkefølge som i FRIENDS i apeliv.js: Bo er gorilla, Kiki er samme slags ape som deg, og Pip er kapusiner.
export const BODIES = ['bo', 'kiki', 'pip'];
export const bodyOf = (file, who) => file.friends?.[who?.id] ?? file;

// Målene som skiller dem fra den vanlige apen. wide er hvor mye bredere kroppen er, deep hvor mye lenger fram magen går, out hvor hendene
// settes når den går, room hvor mye mer plass den trenger rundt seg, og crown hvor hendene ligger når den holder dem over hodet. Alt er i meter på en ape i full størrelse, og wide er ganger.
const PLAIN_BUILD = { wide: 1, deep: 0, out: 0.3, room: 0, crown: 0.8 };
const BUILDS = { bo: { wide: 1.6, deep: 0.06, out: 0.44, room: 0.22, crown: 0.68 }, pip: { wide: 0.86, deep: -0.02, out: 0.26, room: 0, crown: 0.8 },
  // Medspillerne, se medspillere.js.
  gibbon: { wide: 0.88, deep: -0.02, out: 0.38, room: 0.05, crown: 0.95 }, orang: { wide: 1.45, deep: 0.07, out: 0.44, room: 0.2, crown: 0.84 }, tamarin: { wide: 0.80, deep: -0.03, out: 0.25, room: 0, crown: 0.8 }, mandrill: { wide: 1.4, deep: 0.03, out: 0.42, room: 0.18, crown: 0.84 } };

// De ligner på apen du har valgt, så kopiene kan være kopier av deg. Medspillerne har valgt hver sin, se medspillere.js.
// Uten navn er det den du har valgt, og da følger kroppene til vennene med, se bodyOf.
const files = new Map();
export function loadApes(ape = null) {
  if (ape) return loadApe(ape);
  return Promise.all([loadApe(chosenApe()), ...BODIES.map((b) => loadApe(b).catch((error) => { console.warn(b, error); return null; }))]).then(([mine, ...friends]) => {
    mine.friends = friends;
    return mine;
  });
}

function loadApe(ape) {
  if (files.has(ape)) return files.get(ape);
  const file = Promise.all([smallApeFile(ape), apeFile(ape)].map(loadFigure)).then(([light, whole]) => {
    const looks = {};
    whole.scene.traverse((o) => { if (o.isMesh) looks[o.name] = o.userData.original?.isMaterial ? o.userData.original : o.material; });
    let body = null;
    light.scene.traverse((o) => { if (o.isMesh && looks[o.name]) o.material = looks[o.name]; if (o.isSkinnedMesh) body ??= o; });
    // Beina finnes bare i den hele figuren. Skjelettet er det samme, så de kan festes på den lette også.
    whole.scene.traverse((o) => {
      if (!o.isSkinnedMesh || !o.name.startsWith('Bein') || light.scene.getObjectByName(o.name)) return;
      const legs = new THREE.SkinnedMesh(o.geometry, looks[o.name]);
      legs.name = o.name;
      body.parent.add(legs);
      legs.bind(body.skeleton, o.bindMatrix);
    });
    light.ape = ape;
    return light;
  });
  files.set(ape, file);
  file.catch(() => { files.delete(ape); });
  return file;
}

// Apene som lever akkurat nå, så teksten kan holde seg unna ansiktene deres. Se plass.js.
const stage = new Map();
export function onStage() {
  for (const [ape, at] of stage) if (performance.now() - at > 500) stage.delete(ape);
  return stage.keys();
}

export class Chimp {
  constructor(file, light, group, { x, z, heading, extra = null, legs = false, whole = false }) {
    this.figure = new Figure(file, light, { own: true, whole: whole && ((name) => !name.startsWith(legs ? 'Stubb' : 'Bein')) });
    this.figure.uniforms.uFur.value = 1;
    this.ape = file.ape;
    this.build = BUILDS[file.ape] ?? PLAIN_BUILD;
    faceOf(this.figure, file.ape);
    // Med bein er de slik de var før romvesenene tok dem.
    const { meshes } = this.figure;
    for (const m of meshes.filter((m) => m.name.startsWith(legs ? 'Stubb' : 'Bein'))) { m.removeFromParent(); meshes.splice(meshes.indexOf(m), 1); }
    mark(this.figure, file.ape, legs);
    if (RICH) fuzz(this.figure, MAIN.test(file.ape) ? { many: 2300, reach: 1.5 } : {}); // de du kjenner, har tettest pels
    this.alive = new Alive(this.figure);
    this.root = this.figure.root;
    group.add(this.root);
    Object.assign(this, { x, z, heading, extra, height: 0, ground: 0, spin: 0, time: Math.random() * 20, grown: 1, pace: 0, nod: V(), limbs: [] });
    this.eyes = this.figure.meshes.filter((m) => m.name.includes('øyne'));
    const { bones } = this.figure;
    this.own = ['L', 'R'].map((side) => ({ side, bones, out: side === 'L' ? this.build.out : -this.build.out, ahead: 0.16, big: 1 }));
    this.figure.play('Stå');
    this.figure.mixer.update(this.time);
    this.root.updateWorldMatrix(true, true);
    this.learnLegs(legs);
    this.bearing = new Bearing(this, legs);
    for (const e of OWN[file.ape]?.[extra] ?? EXTRAS[extra] ?? []) this.sprout(e);
    this.place();
    this.figure.update(0, this.root.position); // så den har lys på seg fra det første bildet, også mens du er på vei inn
  }

  // Lar en del vokse ut en gang til. Den nye delen bruker de samme punktene som den første, bare med egne knokler.
  sprout({ root, only = '', parent, place, turn: way = [0, 0, 0], scale, side, at, half = false }) {
    const { figure } = this;
    const first = figure.bones[root];
    const twin = first.clone(true);
    const pairs = new Map();
    const pair = (a, b) => { pairs.set(a, b); a.children.forEach((c, i) => pair(c, b.children[i])); };
    pair(first, twin);
    figure.bones[parent].add(twin);
    twin.position.set(...place);
    if (parent !== 'Hode') twin.position.multiply(v.set(this.build.wide, 1, 1 + 4 * this.build.deep)); // utenpå en bredere kropp
    if (parent === root) twin.quaternion.identity();
    twin.quaternion.multiply(turn.setFromEuler(lean.set(...way)));
    twin.scale.setScalar(scale);
    for (const mesh of [...figure.meshes]) {
      if (mesh.userData.twin || !mesh.isSkinnedMesh || (only && !mesh.name.includes(only))) continue;
      const { skeleton, geometry } = mesh;
      const at0 = skeleton.bones.indexOf(first);
      if (at0 < 0) continue;
      const mine = new Set(skeleton.bones.flatMap((b, i) => (pairs.has(b) ? [i] : [])));
      const { skinIndex, skinWeight, position } = geometry.attributes;
      const inside = (i) => {
        let sum = 0;
        for (let k = 0; k < 4; k++) if (mine.has(skinIndex.getComponent(i, k))) sum += skinWeight.getComponent(i, k);
        return sum > 0.45 && (!half || position.getX(i) < 0); // bare det ene øyet
      };
      const index = [];
      for (let i = 0; i < geometry.index.count; i += 3) {
        const three = [0, 1, 2].map((k) => geometry.index.getX(i + k));
        if (three.every(inside)) index.push(...three);
      }
      if (!index.length) continue;
      const g = new THREE.BufferGeometry();
      for (const [name, a] of Object.entries(geometry.attributes)) g.setAttribute(name, a);
      g.setIndex(index);
      // Punkter som også hørte til resten av kroppen, følger roten av den nye delen i stedet.
      const bones = skeleton.bones.map((b) => pairs.get(b) ?? twin);
      const inverses = skeleton.boneInverses.map((m, i) => (mine.has(i) ? m : skeleton.boneInverses[at0]).clone());
      const copy = new THREE.SkinnedMesh(g, mesh.material);
      copy.name = mesh.name;
      copy.userData = { twin: true, original: mesh.userData.original };
      copy.frustumCulled = false;
      mesh.parent.add(copy);
      copy.bind(new THREE.Skeleton(bones, inverses), mesh.bindMatrix);
      figure.meshes.push(copy);
      if (mesh.name.includes('øyne')) this.eyes.push(copy);
    }
    const limb = { twin, scale, at, size: 1, grows: !only };
    if (side) {
      const bones = {};
      for (const [a, b] of pairs) bones[a.name] = b;
      this.own.push({ side, bones, out: at[0] * 1.25, ahead: -0.05, big: scale, extra: limb, at });
    }
    this.limbs.push(limb);
  }

  // Hvor lange beina er, og hvordan de ligger når den sitter.
  learnLegs(legs) {
    this.shanks = ['L', 'R'].map((side) => [`Lår${side}`, `Legg${side}`, `Fot${side}`].map((n) => this.figure.bones[n]).filter(Boolean).map((bone) => ({ bone, home: bone.quaternion.clone(), at: bone.getWorldPosition(V()) })));
    const [[thigh, shin, foot]] = this.shanks;
    this.leap = 0;
    if (!foot) { this.shanks = []; return; }
    const [upper, lower] = [thigh.at.distanceTo(shin.at), shin.at.distanceTo(foot.at)];
    this.rises = Math.max(0, (legs ? upper + lower + 0.03 : upper) - (thigh.at.y - this.root.position.y)); // stubbene er korte
  }

  // Beina i et sprang. form er fra leapAt.
  spring(form) {
    if (!this.shanks.length) return;
    const [thigh, shin, foot] = form;
    for (const [i, side] of this.shanks.entries()) {
      const s = i ? -1 : 1;
      for (const { bone, home } of side) bone.quaternion.copy(home);
      side[0].bone.parent.updateWorldMatrix(true, true);
      const late = 0.12 * s * Math.min(1, Math.abs(thigh)); // beina gjør aldri akkurat det samme
      for (const [j, a, out] of [[0, thigh + late, 0.22], [1, shin + late, 0.06], [2, shin + foot, 0.08]]) {
        const { bone, home } = side[j];
        aim(bone, w.set(s * out, -Math.cos(a), Math.sin(a)).normalize().applyQuaternion(this.root.quaternion));
        if (this.leap < 1) { bone.quaternion.copy(turn.copy(home).slerp(bone.quaternion, this.leap)); bone.updateWorldMatrix(false, true); }
      }
    }
  }

  // En kopi uten noe ekstra får to armer til idet den slutter å late som. De vokser ut av ryggen.
  burst() {
    for (const e of EXTRAS.armer) this.sprout(e);
    for (const l of this.limbs) l.size = 0.05;
  }

  place() {
    this.root.position.set(this.x, this.ground + this.height, this.z);
    this.root.rotation.set((this.tip ?? 0) + this.spin, this.heading, this.bank ?? 0, 'YXZ');
    // I en kollbøtte snurrer den rundt magen, ikke rundt gulvet.
    if (this.spin) this.root.position.add(v.set(0, MIDDLE, 0)).sub(w.set(0, MIDDLE, 0).applyQuaternion(this.root.quaternion));
  }

  // Et sted i verden, målt fra bakken under apen: bortover, oppover og framover.
  spot(right, up, ahead, out = V()) {
    const [s, c] = [Math.sin(this.heading), Math.cos(this.heading)];
    return out.set(this.x + right * c + ahead * s, this.ground + up, this.z - right * s + ahead * c);
  }

  // Kopien slutter å late som. Øynene blir svarte, og alt som er for mye, vokser.
  unmask() {
    this.bare = true;
    for (const m of this.eyes) m.material.color.setRGB(0.05, 0.01, 0.01);
  }

  // look er punktet den ser på, om noe. hands er steder hendene skal være, som { L, R }.
  // moving er sant når den drar seg fram på armene. air er sant i lufta. sits er sant når den sitter og ikke gjør noe. leap er formen i et sprang, se leapAt.
  update(delta, eye, { look = null, hands = null, moving = false, air = false, roll = 0, nod = null, mood = 'calm', leap = null, sits = false } = {}) {
    stage.set(this, performance.now());
    const { figure } = this;
    this.alive.mood = mood; // ansiktet, se MOODS i liv.js
    if (this.bare) figure.uniforms.uWrong.value = Math.min(1, figure.uniforms.uWrong.value + delta * 1.7);
    this.time += delta;
    if (air) moving = false; // i lufta tar den ikke i bakken
    this.pace += ((moving ? 1 : 0) - this.pace) * Math.min(1, delta * (air ? 30 : 6));
    this.grown += ((this.bare ? 1.3 : 1) - this.grown) * Math.min(1, delta * 2.5);
    const { bearing } = this;
    bearing.undo();
    this.back ??= this.root.quaternion.clone().invert();
    bearing.carry(delta, !this.spin && !leap && !air); // hvor høyt den går, og hvor mye den heller
    if (leap) { this.form = leap; this.pace = 0; }
    const leapt = this.leap;
    this.leap = clamp(this.leap + (leap ? 9 : -6) * delta, 0, 1);
    if (this.leap) { this.height += this.leap * this.form[3] * this.rises * this.root.scale.y; this.tip += this.leap * this.form[4]; }
    this.cut = this.seen ? this.seen.distanceTo(w.set(this.x, this.ground, this.z)) > CUT : false;
    (this.seen ??= V()).set(this.x, this.ground, this.z);
    this.place();
    figure.update(delta, eye);
    this.alive.update(delta, { eye: look });
    if (this.closed) figure.uniforms.uBlink.value = 1; // når den koser seg eller er lei seg
    for (const l of this.limbs) {
      if (l.size < 1) l.size = Math.min(1, l.size + delta * 1.6);
      l.twin.scale.setScalar(l.scale * l.size * (l.grows ? this.grown : 1));
    }
    this.root.updateWorldMatrix(true, true);

    if (this.leap) this.spring(this.form);
    else if (leapt || this.trod) for (const { bone, home } of this.shanks.flat()) bone.quaternion.copy(home);
    this.back = turn.copy(this.root.quaternion).invert().clone();
    this.tick = delta;
    // Der hendene er tegnet, før ryggen bøyer seg. En hånd som støtter i bakken, blir stående der.
    const idle = !moving && this.pace <= 0.3 && !this.spin && !air && !this.leap;
    if (idle) for (const arm of this.own) if (!arm.extra && !hands?.[arm.side]) this.settle(arm);
    bearing.bend(delta, { hands, mood, eye, still: Boolean(this.spin || this.leap), calm: Boolean(nod) });
    this.posed = Boolean(nod);
    this.trod = !this.leap && this.pace > 0.02;
    if (this.trod) bearing.tread(delta);
    else if (!this.leap) bearing.sits(delta, sits && !this.spin);

    // Hodet snur seg rolig mot det den ser på.
    const { Hode } = figure.bones;
    const want = v.set(0, 0, roll);
    if (nod) want.set(nod.x, nod.y, nod.z);
    else if (look) {
      Hode.getWorldPosition(w);
      const [dx, dz] = [look.x - w.x, look.z - w.z];
      want.x = clamp(-Math.atan2(look.y - w.y - 0.1, Math.hypot(dx, dz)), -0.5, 0.5) - this.tip;
      want.z -= this.bank ?? 0;
      want.y = clamp(wrap(Math.atan2(dx, dz) - this.heading), -1.1, 1.1);
    }
    else want.x = -0.9 * this.tip;
    this.nod.set(...bearing.turns(delta, want, Boolean(nod)));
    bearing.keep(Hode);
    Hode.quaternion.premultiply(bearing.steady()).multiply(turn.setFromEuler(lean.set(this.nod.x, this.nod.y, this.nod.z, 'YXZ')));

    if (moving || (this.pace > 0.3 && !air)) this.crawl(delta);
    else {
      for (const arm of this.own) {
        arm.foot = null;
        const own = !arm.extra && hands?.[arm.side];
        if (own) this.hold(arm, own, own.way ?? w.set(0, 1, 0), own.elbow ?? null, 'tak'); // way er dit fingrene peker, og elbow dit albuen peker
        else if (!arm.extra) this.loosen(arm, idle);
        else if (arm.extra) {
          const sway = 0.04 * Math.sin(this.time * 1.3 + arm.out * 9);
          this.hold(arm, this.spot(arm.at[0] + sway, arm.at[1] + sway, arm.at[2]), w.set(0, arm.at[1] > 0.6 ? 1 : -1, 0.3).normalize());
        }
      }
    }
    Hode.updateWorldMatrix(false, true);
  }

  // En neve rundt noe: at er midten av det den holder i, fingers dit fingrene peker før de lukkes, og thumb dit tommelen peker, langs skaftet.
  fist(side, at, fingers, thumb, { hold = 1, elbow = null } = {}) {
    const f = fingers.clone().normalize();
    const along = thumb.clone().addScaledVector(f, -thumb.dot(f)).normalize();
    const big = this.root.scale.x * (this.build.palm ?? 1);
    return Object.assign(at.clone().sub(fistAt(side, { position: V() }, f, along, big, V())), { way: f, elbow, grip: { fingers: f, thumb: along, hold } });
  }

  grips(arm, grip) {
    arm.grip = grip ?? arm.grip;
    const to = grip ? 1 : 0;
    arm.shut = (arm.shut ?? 0) + (to - (arm.shut ?? 0)) * Math.min(1, this.tick * 14);
    if (!arm.grip || arm.shut < 0.01) return;
    gripWith(this.figure, this.held ??= handsOf(this.figure), arm.side, arm.grip, arm.shut, arm.shut * arm.grip.hold);
    if (!grip && arm.shut < 0.02) arm.grip = null;
  }

  // Ingen har bestemt hvor hånda skal være. Da henger den slik den er tegnet, og glir dit fra der den var.
  loosen(arm, idle) {
    const palm = arm.bones[`Hånd${arm.side}`];
    if (!palm) return;
    const { bearing } = this;
    if (idle && arm.home && bearing.near > 0) {
      const at = bearing.rest(this.tick, arm, v.copy(arm.home), this.root.scale.y, Boolean(this.extra) || this.posed).applyQuaternion(this.root.quaternion).add(this.root.position);
      this.hold(arm, at.clone(), arm.point, null, 'ro');
      return;
    }
    if (arm.kind !== 'ro' || arm.off?.lengthSq() > 1e-5) this.hold(arm, palm.getWorldPosition(V()), V(0, 1, 0).applyQuaternion(palm.getWorldQuaternion(turn)), null, 'ro');
    else arm.at0 = this.near(palm.getWorldPosition(arm.at0 ?? V()));
  }

  // Husker hvor en ledig hånd er tegnet, og dit fingrene peker.
  settle(arm) {
    const palm = arm.bones[`Hånd${arm.side}`];
    if (!palm) return;
    palm.updateWorldMatrix(true, false);
    arm.home = this.near(palm.getWorldPosition(arm.home ?? V()));
    arm.point = (arm.point ?? V()).set(0, 1, 0).applyQuaternion(palm.getWorldQuaternion(turn));
  }

  // Et sted sett fra kroppen, og tilbake igjen.
  near(p) { return p.sub(this.root.position).applyQuaternion(this.back); }

  // Hopper målet for hånda, begynner den der den var og glir over til det nye.
  soften(arm, position, direction, kind) {
    const goal = this.near(position.clone());
    if (arm.at0) {
      // En hånd som går fort, hopper ikke. Det er bare et hopp når den er et annet sted enn farten dens skulle tilsi. Ellers ble den hengende igjen midt i alt den gjorde.
      const next = arm.goal ? w2.copy(arm.goal) : goal;
      if (arm.goal && arm.pace) next.add(arm.pace);
      const jump = arm.kind !== kind || (kind === 'tak' && !arm.fresh && goal.distanceTo(next) > Math.max(0.05, 5 * this.tick));
      if (jump) { (arm.off ??= V()).copy(arm.at0).sub(goal); (arm.drift ??= V()).multiplyScalar(0.5); if (this.cut || (this.spin && arm.off.length() > FLUNG)) { arm.off.set(0, 0, 0); arm.drift.set(0, 0, 0); } }
      arm.pace = jump || !arm.goal ? null : (arm.pace ?? V()).copy(goal).sub(arm.goal);
      arm.fresh = jump;
    }
    arm.kind = kind;
    arm.goal = goal.clone();
    if (arm.off) goal.add(this.glides(arm));
    arm.at0 = goal.clone();
    const way = direction.clone().applyQuaternion(this.back);
    arm.way = arm.way ? arm.way.lerp(way, 1 - Math.exp(-1.5 * SOFT * this.tick)).normalize() : way;
    return { position: goal.applyQuaternion(this.root.quaternion).add(this.root.position), direction: arm.way.clone().applyQuaternion(this.root.quaternion) };
  }

  // Det som er igjen av veien fram. Hånda begynner mykt, går fort på midten og litt forbi før den er framme.
  glides({ off, drift }) {
    for (let left = Math.min(this.tick, 0.1); left > 1e-5; left -= 0.012) {
      const t = Math.min(left, 0.012);
      drift.addScaledVector(off, -GLIDES[0] * t).multiplyScalar(Math.exp(-GLIDES[1] * t));
      off.addScaledVector(drift, t);
    }
    return off;
  }

  // Dit albuen peker: ned, litt ut og litt bakover, om ikke hånda sier noe annet. Den svinger over, så den aldri spretter til den andre siden når armen går forbi.
  crook(arm, position, elbow) {
    const out = arm.side === 'L' ? 1 : -1;
    const [s, c] = [Math.sin(this.heading), Math.cos(this.heading)];
    const dir = position.clone().sub(arm.bones[`Overarm${arm.side}`].getWorldPosition(V())).normalize();
    const across = (p) => p.addScaledVector(dir, -p.dot(dir)).normalize();
    const want = across(elbow ? elbow.clone() : V(c * out * 0.5 - s * 0.3, -1, -s * out * 0.5 - c * 0.3));
    if (arm.crook) {
      const was = across(arm.crook.clone().applyQuaternion(this.root.quaternion));
      const turned = was.angleTo(want);
      const most = Math.max(TURNS * this.tick, turned * (1 - Math.exp(-16 * this.tick)));
      if (turned > most) want.copy(was.applyAxisAngle(dir, (V().crossVectors(was, want).dot(dir) < 0 ? -1 : 1) * Math.min(most, 3 * TURNS * this.tick)));
    }
    arm.crook = want.clone().applyQuaternion(this.back);
    return want;
  }

  hold(arm, position, direction, elbow = null, kind = 'gå') {
    if (!arm.extra) ({ position, direction } = this.soften(arm, position, direction, kind));
    if (!arm.extra) elbow = this.crook(arm, position, elbow);
    // Armen begynner i vanlig lengde hver gang, og bendArm strekker den hvis den må.
    if (!arm.extra) arm.bones[`Overarm${arm.side}`].scale.setScalar(arm.big);
    // En venn som strekker seg, får en litt lengre arm, men aldri en tykk eller en lang som et tau (Peder 31.12.2026: armen til Pip gikk helt bort til laptopen, og Bo fikk en kjempearm i high fiven).
    bendArm(arm.bones, arm.side, { position, direction, elbow, most: kind === 'gå' ? undefined : STRETCH + (this.spin ? 0 : Math.min(0.7, 2.5 * (arm.off?.length() ?? 0))) }, this.heading, arm.big * (arm.extra ? arm.extra.size * this.grown : 1), !arm.extra);
  }

  // Hendene settes i gulvet, en etter en, og kroppen dras etter. Med flere armer ser det ut som en edderkopp.
  crawl(delta) {
    const ahead = w.set(Math.sin(this.heading), 0, Math.cos(this.heading)).clone();
    this.first ??= Math.random() < 0.5 ? 0 : 1;
    let busy = this.own.filter((a) => a.step < 1).length;
    // Når det går fort, flyttes hendene fortere og settes lenger fram, så ingen arm blir hengende igjen langt bak.
    const { bearing } = this;
    const speed = Math.min(5, bearing.speed);
    // Jo fortere, jo lengre skritt. Går den på beina også, er skuldrene lenger framme.
    const stride = bearing.gait * STRIDE * (1 + 0.24 * Math.max(0, Math.min(3.2, speed) - 1.2));
    const lift = Math.min(LIFT, (0.3 * stride) / STRIDE / Math.max(speed, 0.1));
    const before = bearing.legs && !this.bare ? 0.2 * this.root.scale.y * this.pace : 0;
    this.own.forEach((arm, i) => {
      if (arm.at?.[1] > 0.6) { // armen fra brystet står ikke på gulvet. Den griper etter deg
        const grab = 0.08 * Math.sin(this.time * 5);
        this.hold(arm, this.spot(arm.out * 0.7 + grab, 1.15 + grab, 0.5), ahead);
        return;
      }
      if (arm.foot && Math.abs(arm.foot.y - this.ground - 0.03) > 0.3) arm.foot.y = this.ground + 0.03 + 0.3 * Math.sign(arm.foot.y - this.ground); // hopper den, blir hånda med
      const goal = this.spot(arm.out * 1.25, 0.03, arm.ahead + before + stride * 0.45 + 0.06 * speed);
      if (!arm.foot) { arm.foot = goal.clone().addScaledVector(ahead, arm.extra ? 0 : -stride * (i === this.first ? 0.9 : 0.35)); arm.step = 1; } // den ene er allerede på vei
      if (arm.step < 1) {
        arm.step = Math.min(1, arm.step + delta / lift);
        arm.foot.lerpVectors(arm.from, goal, smooth(arm.step, 0, 1)).setY(this.ground + 0.03 + 0.2 * Math.sin(Math.PI * arm.step));
        if (arm.step === 1 && !arm.extra) bearing.lands(0.6 + 0.25 * speed);
      } else if (arm.foot.distanceTo(goal) > stride && busy < Math.ceil(this.own.length / 2) && this.last !== i) {
        arm.from = arm.foot.clone();
        arm.step = 0;
        busy++;
        this.last = i;
        this.onStep?.(arm.foot);
      }
      // Armene fra ryggen har albuene høyt oppe, som beina på en edderkopp.
      this.hold(arm, arm.foot, ahead, arm.extra ? this.spot(arm.out * 2, 1.6, -0.2).sub(this.root.position).normalize() : null);
    });
  }

  dispose() {
    this.worn?.material.dispose();
    this.figure.dispose();
  }
}
