// Det vennene dine holder i hendene. Hver melding om hvor du er, har med hva du holder og hvordan det sitter i hånden, og hos de andre følger det hånden din.
// Lekene i lobbyen og Sandbox og tingene på toppen av jungelen har sine egne meldinger, se lekenett.js, lekeplass.js og toppleker.js.
import * as THREE from 'three';
import { elvenShape } from '../monstre/alvebue.js';
import { litMaterial } from '../monstre/figur.js';
import { throwable } from '../monstre/kastevaapen.js';
import { fistAt } from '../monstre/kropp.js';
import { growth, kiteMesh, kiteUniforms } from '../monstre/ridderskjold.js';
import { paint } from '../monstre/smie.js';
import { LOOKS, swordLook } from '../monstre/sverdpynt.js';
import { crafted, hammerCraft, launcherCraft, pipeCraft, pistolCraft, spearCraft, swordCraft } from '../monstre/vaapenformer.js';
import { swordShape } from './borgvaapen.js';
import { tinted } from './duellanter.js';
import { SHAPES } from './duellting.js';
import { nut } from './kokos.js';
import { whole } from './maskingevaer.js';
import { NAMES } from './rom.js';
import { Pile } from './ruinlys.js';
import { padShape } from './sofakrok.js';
import { clubShape, spearShape } from './villsanking.js';

const SIZE = 11;      // så mange tall er det for hver ting: slag, hvor den sitter, noe ekstra, størrelse, plass og retning
const MOST = 4;       // så mange ting på en gang
const FAR = 3;        // lenger unna hånden enn dette er tull, i meter
const LONG = 1;       // lenger enn dette rekker ikke armen på skjerm
const SLACK = -0.4;   // er skjoldet lenger til venstre enn dette på skjerm, er det ikke løftet, og da sitter det på armen
const OUT = 0.4;      // skjoldet er så mye over et helt tall når det er slått helt ut
const LEAN = 0.32;    // pistolgrepet heller litt bakover
const [HEAD, LEFT, RIGHT] = [0, 1, 2]; // det tingen sitter fast i. På skjerm er alt festet til hodet
const PLACE = { L: LEFT, R: RIGHT };
const SIDE = [null, 'L', 'R'];

const [p, q, x, y, z] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
const [frame, back, own] = [new THREE.Matrix4(), new THREE.Matrix4(), new THREE.Matrix4()];
const one = new THREE.Vector3(1, 1, 1);
const short = (v) => Math.round(v * 1000) / 1000;

const shape = (...paint) => { const pile = new Pile(); for (const f of paint) f(pile, new THREE.Matrix4()); return tinted(pile.geometry()); };
const plain = (geometry) => ({ build: ({ lit }) => lit(geometry()) });
// Våpnene ser ut som dine egne, men med litt færre flater.
const smith = (build, place = (g) => g) => ({ build: ({ six }) => new THREE.Mesh(place(crafted(build, { far: true }).geometry()), paint({ six })) });
// Hvordan neven ligger rundt skaftet: fingrene og tommelen, i tingens egne retninger. Uten er hånden bare lukket.
const SHAFT = { fingers: [1, 0, 0], thumb: [0, 1, 0] };
const AHEAD = { fingers: [0, 0, -1], thumb: [0, 1, 0] };
const PISTOL = { fingers: [0, -Math.sin(LEAN), -Math.cos(LEAN)], thumb: [0, Math.cos(LEAN), -Math.sin(LEAN)] };

// Rekkefølgen er det som sendes, så nye ting legges til sist. extra er et tall til, for eksempel hvor mange deler skjoldet har.
const THINGS = [
  { name: 'hammer', grip: SHAFT, ...smith(hammerCraft) },
  { name: 'sverd', grip: SHAFT, build: blade },
  { name: 'blaster', grip: PISTOL, build: ({ seat, six }) => crafted(pistolCraft, { far: true }, NAMES[seat].colour).mesh(paint({ six })) },
  { name: 'skjold', arm: true, build: ({ extra, six }) => { const level = THREE.MathUtils.clamp(Math.round(extra), 1, 4); const uniforms = { ...kiteUniforms(level), uSix: six }; return Object.assign(kiteMesh(level, uniforms), { grow: (grown) => { uniforms.uGrow.value = growth(level, grown); } }); } },
  { name: 'spyd', ...smith(spearCraft, (g) => g.rotateY(Math.PI)) },
  { name: 'bue', grip: AHEAD, build: ({ six }) => elvenShape().mesh(paint({ six })) },
  { name: 'bazooka', ...smith(launcherCraft) },
  { name: 'kokosnøtt', ...plain(() => tinted(nut())) },
  { name: 'ananas', ...plain(() => shape(SHAPES.pine)) },
  { name: 'kastespyd', ...smith(spearCraft) },
  { name: 'steinting', ...plain(() => shape((pile, at) => pile.add(new THREE.IcosahedronGeometry(0.09, 1), at, [0.6, 0.58, 0.55]))) },
  { name: 'klubbe', grip: SHAFT, ...plain(() => shape(clubShape)) },
  { name: 'steinspyd', grip: SHAFT, ...plain(() => shape(spearShape)) },
  { name: 'kontroller', ...plain(() => tinted(padShape('#e0672a'))) },
  { name: 'lava', build: () => throwable('lava') },
  { name: 'stein', build: () => throwable('stein') },
  { name: 'nett', build: () => throwable('nett') },
  { name: 'monsterspyd', build: () => throwable('spyd') },
  { name: 'nøttesprøyte', grip: PISTOL, ...plain(() => shape(whole)) },
  { name: 'kokosmine', ...plain(() => shape((p) => SHAPES.mine(p))) },
  { name: 'stinkfrukt', ...plain(() => shape((p) => SHAPES.stinker(p))) },
  { name: 'jernrør', grip: SHAFT, ...smith(pipeCraft) },
  ...[1, 2, 3].map((level) => ({ name: `borgsverd${level}`, grip: SHAFT, ...plain(() => shape((p) => swordShape(Object.assign(p, { as: () => p }), level))) })),
];
const CODE = Object.fromEntries(THINGS.map(({ name }, i) => [name, i]));
const THROWN = { nuts: 'kokosnøtt', pines: 'ananas', spears: 'kastespyd', mines: 'kokosmine', gas: 'stinkfrukt' };

// Sverdet, med pynten fra butikken. Ditt eget har mange flere deler, men det er for tungt å tegne hos alle.
function blade({ look, six }) {
  if (!LOOKS[look]) return new THREE.Mesh(crafted(swordCraft, { far: true }).geometry().scale(1.15, 1.25, 1.15).translate(0, 0.036, 0), paint({ six }));
  const { blade: edge, hilt } = swordLook(look, { uTime: { value: 1 }, uPower: { value: 1 }, uFlash: { value: 0 }, uColour: { value: new THREE.Color(0) } });
  return new THREE.Group().add(edge, hilt);
}

// --- Det du holder ---

// Alt du har i hendene nå. Hver er [slag, tingen, side, extra].
export function* carried(game) {
  const { quest, inVR } = game;
  const { chapter, lobby, smash } = quest ?? {};
  const arms = chapter?.arms;
  for (const h of [lobby?.hammer, game.banner, arms?.banner]) if (h?.side) yield ['hammer', h.model, h.side];
  const { sword, blaster, kite, loose, bow, launcher: tube } = game;
  if (sword?.owned && !sword.stone && !sword.taken && !sword.filmed) yield ['sverd', sword.root, 'R'];
  if (blaster?.owned) yield ['blaster', blaster.root, game.gunHand ?? 'L'];
  if (kite?.owned) yield ['skjold', kite.group, 'L', kite.level + OUT * Math.min(1, kite.grown)]; // desimalene sier hvor stort det er nå
  if (loose?.held) yield ['spyd', loose.held.hold, loose.side];
  for (const b of [bow, chapter?.archery?.bow]) if (b?.owned) yield ['bue', b.root, 'L'];
  for (const b of [tube, arms?.rockets]) if (b?.owned) yield ['bazooka', b.root, 'R'];
  if (arms?.gat?.owned) yield ['nøttesprøyte', arms.gat.root, 'R'];
  for (const b of [arms?.pipe, chapter?.pipe]) if (b?.owned) yield ['jernrør', b.root, 'R'];
  // Det som kastes. På skjerm ligger det klart foran deg.
  for (const t of [chapter?.throwing, smash?.throwing]) for (const [side, mesh] of Object.entries(t?.held ?? {})) if (mesh) yield [t.sound === 'kokos' ? 'kokosnøtt' : 'steinting', mesh, side];
  const { throws } = chapter ?? {};
  const kind = THROWN[throws?.kind];
  if (kind) for (const mesh of [throws.held.R, throws.held.L, throws.held.mus, throws.palm[throws.kind]]) if (mesh?.visible) { yield [kind, mesh, throws.side]; break; }
  const tool = chapter?.gathering?.tool;
  if (tool) yield [chapter.gathering.forged ? `borgsverd${chapter.gathering.forged}` : chapter.gathering.sharp ? 'steinspyd' : 'klubbe', tool, 'R'];
  const { sofa } = lobby ?? {};
  if (sofa?.seated) yield ['kontroller', sofa.pads[sofa.seated.side].mesh, inVR ? 'R' : null];
  const flung = game.cast?.powers?.throws.held;
  if (flung) yield [flung.kind === 'spyd' ? 'monsterspyd' : flung.kind, flung.mesh, 'R'];
}

const basis = (position, direction, up, out) => {
  z.copy(direction).negate().normalize();
  x.crossVectors(up, z).normalize();
  return out.makeBasis(x, y.crossVectors(z, x), z).setPosition(position);
};

const shows = (o, scene) => { for (; o; o = o.parent) { if (!o.visible) return false; if (o === scene) return true; } return false; };

// Tallene som sendes med plasseringen, eller ingenting når hendene er tomme.
export function handful(game, hands) {
  const out = [];
  for (const [name, root, side, extra = 0] of carried(game)) {
    if (out.length >= MOST * SIZE) break;
    if (!root || !shows(root, game.scene)) continue;
    const hand = game.inVR ? hands?.[side] : null;
    if (game.inVR && !hand?.up) continue;
    root.updateWorldMatrix(true, false);
    if (hand) basis(hand.position, hand.direction, hand.up, frame);
    else frame.compose(game.head, game.camera.getWorldQuaternion(q), one);
    own.multiplyMatrices(back.copy(frame).invert(), root.matrixWorld).decompose(p, q, x);
    if (p.length() > FAR) continue;
    out.push(CODE[name], hand ? PLACE[side] : HEAD, short(extra), short(x.x), ...[p.x, p.y, p.z, q.x, q.y, q.z, q.w].map(short));
  }
  return out.length ? out : null;
}

// --- Det vennen holder ---

// Deler opp tallene fra en venn. Alt som ikke gir mening, kastes.
export function unpack(list) {
  if (!Array.isArray(list) || list.length % SIZE || list.length > MOST * SIZE || !list.every((v) => Number.isFinite(v) && Math.abs(v) < 100)) return [];
  const out = [];
  for (let i = 0; i < list.length; i += SIZE) {
    const [code, at, extra, size, ...rest] = list.slice(i, i + SIZE);
    const position = new THREE.Vector3(...rest);
    const turn = new THREE.Quaternion(...rest.slice(3));
    if (!THINGS[code] || ![HEAD, LEFT, RIGHT].includes(at) || size <= 0 || size > 3 || position.length() > FAR || turn.length() < 0.5) continue;
    out.push({ code, at, extra, size, position, turn: turn.normalize() });
  }
  return out;
}

export class Handful {
  constructor(guest, scene) { Object.assign(this, { guest, scene, made: new Map(), list: [] }); }

  // from og to er det vennen holdt i de to meldingene rundt nå, og s hvor langt det er mellom dem.
  // Setter tingene på plass, og svarer med hendene slik de er når de holder dem. På skjerm har vennen ingen hender å sende, så der er de der tingen er.
  place(from, to, s) {
    const { guest } = this;
    const hands = { ...guest.hands };
    this.list = [];
    for (const [i, t] of to.entries()) {
      const hand = guest.hands[SIDE[t.at]];
      if (t.at !== HEAD && !hand) continue;
      if (hand) basis(hand.position, hand.direction, hand.up, frame); else frame.compose(guest.head, guest.facing, one);
      const old = from[i]?.code === t.code && from[i].at === t.at ? from[i] : t;
      const turn = old.turn.clone().slerp(t.turn, s).premultiply(q.setFromRotationMatrix(frame));
      const position = old.position.clone().lerp(t.position, s).applyMatrix4(frame);
      const { grip, arm } = THINGS[t.code];
      const side = SIDE[t.at] ?? (t.position.x < 0 ? 'L' : 'R');
      if (!hand && !arm && guest.hands[side]) continue; // hånden vinker, og da er tingen lagt bort så lenge
      this.list.push({ ...t, extra: THREE.MathUtils.lerp(old.extra, t.extra, s), position, turn, slack: arm && !hand && t.position.x < SLACK });
      if (arm && !hand && !hands.L && !this.list.at(-1).slack) {
        // Løftet på skjerm: armen ligger på tvers bak skjoldet.
        const right = x.crossVectors(guest.forward, guest.upward).normalize();
        hands.L = { position: position.clone().addScaledVector(z.set(0, 0, 1).applyQuaternion(turn), -0.07).addScaledVector(right, 0.03), direction: right.clone(), up: guest.upward.clone(), hold: 1 };
      }
      if (arm || (!hand && (hands[side] || t.position.length() > LONG))) continue;
      const fingers = new THREE.Vector3(...(grip ?? AHEAD).fingers).applyQuaternion(turn);
      const thumb = new THREE.Vector3(...(grip ?? AHEAD).thumb).applyQuaternion(turn);
      if (hand) hands[side] = { ...hand, hold: 1, ...(grip && { fingers, thumb }) };
      else {
        const free = grip ? {} : { fingers: guest.forward.clone(), thumb: guest.upward.clone() };
        const held = { position: new THREE.Vector3(), direction: guest.forward.clone(), up: guest.upward.clone(), hold: 1, fingers, thumb, ...free };
        held.position = position.clone().multiplyScalar(2).sub(fistAt(side, { position }, held.fingers, held.thumb, 1, new THREE.Vector3()));
        hands[side] = held;
      }
    }
    return hands;
  }

  // Hendene ble flyttet, og det de holder, følger med.
  shift(moved) { for (const t of this.list) { const by = moved[SIDE[t.at]]; if (by) t.position.add(by); } }

  update(on) {
    for (const root of this.made.values()) root.visible = false;
    if (!on) return;
    const { list, made } = this;
    for (const { code, extra, size, position, turn, slack } of list) {
      if (slack) this.strap(position, turn);
      const key = THINGS[code].arm ? `${code}:${Math.round(extra)}` : code;
      if (!made.has(key)) made.set(key, this.make(code, extra));
      const root = made.get(key);
      root.visible = true;
      root.position.copy(position);
      root.quaternion.copy(turn);
      root.scale.setScalar(size);
      root.children[0].grow?.(THREE.MathUtils.clamp((extra - Math.round(extra)) / OUT, 0, 1));
    }
  }

  // Skjoldet utenpå underarmen, vendt bort fra kroppen.
  strap(position, turn) {
    const { body } = this.guest;
    const arm = body.forearm('L');
    if (!arm) return;
    y.copy(arm.from).sub(arm.to).normalize();
    x.set(Math.cos(body.turn), 0, -Math.sin(body.turn)); // mot venstre
    z.copy(x).addScaledVector(y, -x.dot(y)).normalize();
    position.copy(arm.from).lerp(arm.to, 0.6).addScaledVector(z, arm.thick + 0.02);
    turn.setFromRotationMatrix(frame.makeBasis(x.crossVectors(y, z), y, z));
  }

  make(code, extra) {
    const { guest, scene } = this;
    const { uniforms } = guest.body.figure;
    const root = new THREE.Group();
    const lit = (geometry) => new THREE.Mesh(geometry, litMaterial(new THREE.MeshBasicMaterial({ vertexColors: true }), uniforms));
    root.add(THINGS[code].build({ lit, extra, seat: guest.seat, look: guest.wears?.blade, six: uniforms.uSix }));
    root.traverse((o) => { o.frustumCulled = false; });
    scene.add(root);
    return root;
  }

  dispose() {
    for (const root of this.made.values()) { root.removeFromParent(); root.traverse((o) => { o.material?.dispose(); }); }
    this.made.clear();
  }
}
