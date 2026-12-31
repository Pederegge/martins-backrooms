// Den store butikken bak ENTER SHOP: et eget rom i jungelen der apen din står stort på en scene. Det du har på deg, er til venstre, alt som finnes, til høyre, og antrekkene dine nederst.
// Alt kan prøves gratis, også det du ikke eier. Det du prøver, er bare på apen her inne til du har kjøpt det.
// I brillene står rommet stille rundt deg, og du peker med hånden. På skjerm fyller det hele bildet, og du bruker musa, tastene eller en håndkontroll.
// Hva som selges, står i varer.js, kjøpet i oppgaver.js, og bildene i rombilder.js.
import * as THREE from 'three';
import { chosenApe } from '../monstre/valgt.js';
import { Chimp, loadApes } from './ape.js';
import { swordLook } from '../monstre/sverdpynt.js';
import { dressPet, undressPet } from './dyrepynt.js';
import { formOf, petKind, petOwned, petWear, sizeOf } from './dyret.js';
import { loadKind, plainPet } from './dyrevenn.js';
import { FIGURES, choose } from './figurer.js';
import { HandTrail } from './haandspor.js';
import { crest } from './hattemaal.js';
import { HATS, chooseHat, chosenHat, hatMesh, hatOff, open, putHat } from './hatter.js';
import { putWhole, strip, whole } from './helstil.js';
import { Catwalk } from './catwalk.js';
import { drawHidden } from './klargjoring.js';
import { waitsFor } from './laaser.js';
import { canvasTexture } from './kosmos.js';
import { wayTo } from './lagret.js';
import { LeafRoom } from './loevrom.js';
import { ICE, METAL, SUN, beams, limelight, lights, pane, tinted } from './lysramme.js';
import { nameTag } from './medspillere.js';
import { LEVELS } from './nivaaer.js';
import { happened } from './hendt.js';
import { buy, goal, owns, points, priceOf, putOn, saveFor, worn } from './oppgaver.js';
import { bareClothes, live, loose, takeOff, wear } from './pynt-paa.js';
import { roleSign } from './rolletegn.js';
import { METALS } from './pokaler.js';
import { chest, medal, picture, sheetOf } from './rombilder.js';
import { WORLDS } from './skjult.js';
import { SLOTS, STYLE, keepLook, looks, restyle, roleOf, styled } from './stil.js';
import { myLook } from './miniklone.js';
import { Parade } from './moteshow.js';
import { Poser, handAt } from './poseringer.js';
import { MONO } from './teknikk.js';
import { GOODS, PETSTUFF, furOf, goodOf, metalOf, partsIn } from './varer.js';

// Er den åpen for alle? false viser knappen bare med ?closet i adressen.
const READY = true;
export const roomy = () => READY || new URLSearchParams(location.search).has('closet');

const PICTURES = 'chimps.stilbilder';
const [LEAF, PALE, SOFT, INK, TILE] = ['#7dffb8', '#e8f7ff', '#8fb6c4', '#1c1206', '#12303d'];
// Målene på tavlene, i punkter. På skjerm legges de ut på et bilde som er minst så høyt og så bredt.
const [LEFT, RIGHT, FOOT] = [[560, 1120], [860, 1120], [2100, 240]];
const [LEAST, EDGE] = [[2180, 1460], 30];
const DEEP = 2;                         // så langt fra øynene alt står på skjerm
const FADE = 0.22;                      // sekunder med mørke på vei inn og ut
const NEW = 2.6;                        // sekunder apen jubler når du har kjøpt noe
const SURE = 4;                         // så lenge du har på deg til å svare på om du er sikker
const [ACROSS, DOWN] = [4, 4];          // ruter på hylla
const SHOT = 200;                       // bildet av et antrekk
const WALL = { party: 'Party hat', propeller: 'Propeller hat', cowboy: 'Cowboy hat', coconut: 'Coconut hat', top: 'Top hat', pirate: 'Captain hat', wizard: 'Wizard hat', viking: 'Viking helmet' };
const ROWS = [['set', 'SETS'], ['suit', 'COSTUME'], ['hat', 'HAT'], ['face', 'FACE'], ['hands', 'HANDS'], ['buddy', 'BUDDY'], ['trail', 'TRAIL'], ['blade', 'SWORD'], ['medal', 'MEDAL'], ['ape', 'APE'], ['fur', 'COLOR'], ['mark', 'PATTERN'], ['paint', 'FACE PAINT'], ['head', 'HEAD SIZE'], ['role', 'ROLE'], ['pet', 'PET']];
const PET = ['pethat', 'petneck'];      // raden til dyret har begge plassene. Den er bare med når du har et dyr
const PET_HIGH = 0.78;                  // så høyt dyret er på scenen, for en ape på en meter
const SEWN = ['suit', 'hands', 'set'];  // det som er malt på apen, og ikke har en form for seg selv
const FREE = ['ape', ...Object.keys(STYLE)];
const V = (...a) => new THREE.Vector3(...a);
const [from, way, at, quat] = [V(), V(), V(), new THREE.Quaternion()];
const around = new THREE.Box3();
const [FORWARD, UP] = [V(0, 0, -1), V(0, 1, 0)];
const rgb = (c) => `#${new THREE.Color(...c).getHexString()}`;

// Det som finnes i en rad. free er det som er gratis, wall en hatt fra veggen, og good en vare.
const last = (g) => (g.chest || g.story || g.crew ? 1 : g.level || g.book || g.cups || !g.price ? 2 : 0);
function thingsIn(row) {
  if (row === 'ape') return FIGURES.filter((f) => f.side === 'good' && !f.pal).map((f) => ({ id: f.id, name: f.name, free: true, tile: `ape-${f.id}` }));
  if (row === 'mark') return STYLE.mark.map((s) => { const good = furOf(s.id); return { id: good?.id ?? s.id, mark: s.id, name: good?.name ?? s.name, good, free: !good, tile: s.id ? `mark-${s.id}` : `ape-${chosenApe()}` }; });
  if (row === 'role') return STYLE.role.map((s) => ({ id: s.id, name: s.name, free: true, role: s.id }));
  if (FREE.includes(row)) return STYLE[row].map((s) => ({ id: s.id, name: s.name, free: true, tile: s.id ? `${row}-${s.id}` : `ape-${chosenApe()}`, rgb: s.rgb }));
  const goods = (row === 'pet' ? PETSTUFF : GOODS.filter((g) => g.slot === (row === 'set' ? 'pack' : row))).sort((a, b) => last(a) - last(b)).map((g) => ({ id: g.id, name: g.name, good: g, tile: g.id }));
  return row === 'hat' ? [...goods, ...HATS.map((h) => ({ id: `hat-${h.kind}`, name: WALL[h.kind], wall: h, tile: `hat-${h.kind}` }))] : goods;
}
const parts = (pack) => partsIn(pack).filter((g) => g.slot !== 'build');
const has = (t) => t.free || (t.wall ? open(t.wall) : owns(t.id));
const howTo = ({ good, wall }) => (wall ? `Find ${wall.needs} nuggets` : PETSTUFF.includes(good) ? 'Your pet finds it in the jungle' : good.story ? wayTo(good) : good.crew ? `Fill ${good.crew === 1 ? 'a basket' : `${good.crew} baskets`}, alone or together` : good.cups ? waitsFor(good.win) || `Win a trophy in ${good.win}` : good.chest ? `Treasure in ${WORLDS[good.chest]}` : good.level ? `Become a ${LEVELS[good.level - 1].name}` : `Find ${good.book} things for the book`);

let shots = null;
function pictures() {
  if (!shots) { try { shots = JSON.parse(localStorage.getItem(PICTURES)) ?? {}; } catch { shots = {}; } }
  return shots;
}
// Leirbålet kan lagre et annet antrekk på samme plass, og da gjelder ikke bildet lenger.
const pictureOf = (i) => (pictures()[i]?.of === JSON.stringify(looks()[i]) ? pictures()[i].src : null);
const images = new Map();
function shotOf(src, ready) {
  if (!src) return null;
  if (!images.has(src)) { const image = new Image(); image.onload = ready; image.src = src; images.set(src, image); }
  return images.get(src).naturalWidth ? images.get(src) : null;
}

// En tavle med ruter man kan trykke på. spots er rutene, i punkter.
class Board {
  constructor(root, [w, h]) {
    const { pen, map } = canvasTexture(w, h);
    map.anisotropy = 4;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: false, toneMapped: false }));
    this.mesh.renderOrder = 10;
    Object.assign(this, { pen, map, w, h, spots: [] });
    root.add(this.mesh);
  }

  // u er meter per punkt.
  put(x, y, z, u, turn = 0, tilt = 0) {
    this.mesh.position.set(x, y, z);
    this.mesh.rotation.set(tilt, turn, 0, 'YXZ');
    this.mesh.scale.setScalar(u);
  }

  // Der strålen treffer, i punkter fra hjørnet oppe til venstre.
  hit(origin, direction) {
    this.mesh.getWorldQuaternion(quat).invert();
    const p = this.mesh.worldToLocal(from.copy(origin));
    const d = way.copy(direction).applyQuaternion(quat);
    if (d.z > -0.05 || p.z < 0) return null;
    const t = -p.z / d.z;
    const [x, y] = [p.x + d.x * t + this.w / 2, this.h / 2 - p.y - d.y * t];
    return x < 0 || y < 0 || x > this.w || y > this.h ? null : { x, y, board: this, spot: this.spots.find((s) => x >= s.x - 5 && x <= s.x + s.w + 5 && y >= s.y - 5 && y <= s.y + s.h + 5) ?? null, far: t * this.mesh.scale.x };
  }

  text(words, x, y, size, colour = PALE, { align = 'left', room = Infinity, weight = 800 } = {}) {
    const { pen } = this;
    pen.font = `${weight} ${size}px ${MONO}`;
    // Lange navn blir mindre, ikke klemt sammen.
    const wide = pen.measureText(words).width;
    if (wide > room) pen.font = `${weight} ${Math.floor((size * room) / wide)}px ${MONO}`;
    Object.assign(pen, { textAlign: align, textBaseline: 'middle', fillStyle: colour });
    pen.fillText(words, x, y);
  }

  plate(x, y, w, h, colour, round = 16) { const { pen } = this; pen.fillStyle = colour; pen.beginPath(); pen.roundRect(x, y, w, h, round); pen.fill(); }

  // En knapp. gold er den det er meningen å trykke på.
  key(id, words, [x, y, w, h], run, { gold = false, size = 34, off = false } = {}) {
    this.plate(x, y, w, h, gold ? SUN : TILE);
    const lines = words.split('\n');
    lines.forEach((line, i) => this.text(line, x + w / 2, y + h / 2 + 2 + (i - (lines.length - 1) / 2) * size * 1.15, size, gold ? INK : off ? '#3f6470' : LEAF, { align: 'center', room: w - 20 }));
    if (!off) this.spots.push({ id, x, y, w, h, run });
  }

  begin() { this.spots = []; pane(this.pen, this.w, this.h, ICE, 40); }
  end() { this.map.needsUpdate = true; }
  dispose() { this.map.dispose(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

export class ShopRoom {
  // done kalles når du går ut igjen.
  constructor(game, done = () => {}) {
    Object.assign(this, { game, done, row: 'suit', page: 0, filter: 'all', pick: null, tries: {}, past: [], turn: 0.42, push: 0, spin: 0, party: 0, dance: 0, beat: 0, arrive: 3, dip: 0, time: 0, power: 0, inside: false, saving: false, sure: null, word: '', wordLeft: 0, open: true, chosen: false, stirred: true, held: { fire: true, back: true, stick: true } });
    this.feeling = game.feeling;
    this.trip = game.trip = { kind: 'slutt', time: 0, moved: true, speed: 0 };
    this.root = new THREE.Group();
    this.people = new THREE.Group();
    this.root.visible = this.people.visible = false;
    this.fit = 1; // så mye mindre apen er for at hatten skal få plass
    game.scene.add(this.root, this.people);
    this.boards = { left: new Board(this.root, LEFT), right: new Board(this.root, RIGHT), foot: new Board(this.root, FOOT) };
    this.glow = this.outline();
    this.stage();
    this.trail = new HandTrail(this.people);
    const ray = new THREE.CylinderGeometry(0.0015, 0.004, 1, 6).rotateX(-Math.PI / 2).translate(0, 0, -0.5);
    this.rays = ['L', 'R'].map((side) => { const mesh = new THREE.Mesh(ray, new THREE.MeshBasicMaterial({ color: 0xffd257, transparent: true, opacity: 0.6, fog: false, toneMapped: false })); Object.assign(mesh, { visible: false, frustumCulled: false, renderOrder: 12 }); game.scene.add(mesh); return { side, mesh }; });
    sheetOf(() => { this.stirred = true; });
    this.pick = this.now('suit');
    this.pitch = game.camera.rotation.x;
    game.note.visible = false;
    game.freeMouse();
  }

  get alone() { return true; }
  get mood() { return this.feeling ?? { tension: 0, hunted: false }; }
  get list() { return []; }
  // Musa og tastene går hit så lenge du er her, se starts i spill.js.
  get choices() { return this; }
  // Bare dette tegnes når du er inne, se drawLittle() i spill.js.
  get board() { return this.inside; }
  get sees() { return [this.root, this.people, this.leaves.group, ...this.rays.map((r) => r.mesh)]; }

  // Rammen rundt det du peker på. Den flyttes, så tavlene slipper å tegnes på nytt.
  outline() {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      uniforms: { uSize: { value: new THREE.Vector2(100, 100) } }, transparent: true, depthWrite: false, depthTest: false,
      vertexShader: 'uniform vec2 uSize; varying vec2 vAt; void main() { vAt = position.xy * (uSize + 24.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(vAt, 0.0, 1.0); }',
      fragmentShader: 'uniform vec2 uSize; varying vec2 vAt; void main() { vec2 q = abs(vAt) - uSize * 0.5 + 16.0; float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 16.0; float line = smoothstep(2.0, 0.0, abs(d - 1.0) - 3.0); float soft = 0.35 * smoothstep(12.0, 0.0, d) * step(0.0, d); gl_FragColor = vec4(0.91, 0.98, 1.0, max(line, soft)); }',
    }));
    Object.assign(mesh, { visible: false, renderOrder: 11, frustumCulled: false });
    return mesh;
  }

  // Scenen er laget rundt null, for en ape på en meter, og flyttes av place().
  stage() {
    const disc = (r, y, colour) => tinted(new THREE.CircleGeometry(r, 64).rotateX(-Math.PI / 2).translate(0, y, 0), colour);
    const side = (top, low, high, y, colour) => tinted(new THREE.CylinderGeometry(top, low, high, 64, 1, true).translate(0, y, 0), colour);
    const ring = (a, b, y, colour) => tinted(new THREE.RingGeometry(a, b, 64).rotateX(-Math.PI / 2).translate(0, y, 0), colour);
    this.disc = lights([side(0.47, 0.51, 0.07, -0.035, METAL), disc(0.47, 0, '#1a242c'), disc(0.4, 0.001, '#54422a'), disc(0.26, 0.0015, '#6b5233'), ring(0.4, 0.43, 0.002, '#ffe2a0'), side(0.51, 0.51, 0.014, -0.068, ICE)]);
    const shade = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.62).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec2 vAt; void main() { vAt = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 vAt; void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, 0.8 * smoothstep(0.0, 0.8, 1.0 - length(vAt))); }' }));
    shade.position.y = 0.003;
    const cone = new THREE.CylinderGeometry(0.16, 0.56, 2.1, 40, 1, true).translate(0, 1.05, 0);
    cone.setAttribute('tint', new THREE.Float32BufferAttribute(Array.from({ length: cone.attributes.position.count }, () => [0.8, 0.62, 0.36]).flat(), 3));
    this.beam = beams([cone]);
    this.show = new THREE.Group();
    this.shade = shade;
    this.show.add(this.disc, shade, this.beam);
    this.root.add(this.show);
    this.walk = new Catwalk(this.show);
    this.poser = new Poser();
  }

  // Setter alt på plass foran deg. På skjerm etter størrelsen på bildet, i brillene i en bue rundt deg.
  place() {
    const { game, root, boards, show } = this;
    const { camera } = game;
    this.vr = game.inVR;
    this.aspect = camera.aspect;
    if (this.facing === undefined) {
      this.facing = Math.atan2(-game.forward.x, -game.forward.z);
      this.eye = game.head.clone();
    }
    root.position.copy(this.eye);
    root.rotation.y = this.facing;
    if (this.vr) {
      const u = 0.00092;
      const swing = (angle, far) => [Math.sin(angle) * far, -Math.cos(angle) * far];
      const [[lx, lz], [rx, rz]] = [swing(-0.6, 1.35), swing(0.68, 1.35)];
      boards.left.put(lx, -0.06, lz, u, 0.6);
      boards.right.put(rx, -0.06, rz, u, -0.68);
      boards.foot.put(0, -0.62, -0.92, 0.0006, 0, -0.6);
      this.size = 1.12;
      show.position.set(0, -0.68, -1.9);
    } else {
      const high = Math.max(LEAST[1], LEAST[0] / camera.aspect);
      const u = (2 * DEEP * Math.tan((camera.fov * Math.PI) / 360)) / high;
      const wide = high * camera.aspect;
      const top = high / 2 - (high - LEFT[1] - FOOT[1] - 20) / 2;
      const middle = (top - LEFT[1] / 2) * u;
      boards.left.put((-wide / 2 + EDGE + LEFT[0] / 2) * u, middle, -DEEP, u);
      boards.right.put((wide / 2 - EDGE - RIGHT[0] / 2) * u, middle, -DEEP, u);
      boards.foot.put(0, (top - LEFT[1] - 20 - FOOT[1] / 2) * u, -DEEP, u);
      const room = wide - LEFT[0] - RIGHT[0] - 2 * EDGE;
      this.size = Math.min(680, room * 0.95) * u;
      show.position.set(this.parade ? 0 : ((LEFT[0] - RIGHT[0]) / 2) * u, (top - LEFT[1] + 175) * u, -DEEP);
      camera.rotation.x = 0;
      camera.rotation.y = this.facing - game.body.rotation.y;
    }
    for (const b of Object.values(boards)) b.mesh.material.depthTest = this.vr; // på skjerm skal ingen kameraer stikke fram foran tavlene
    show.scale.setScalar(this.size);
    root.updateMatrixWorld(true);
    this.spot = show.getWorldPosition(V());
    this.leaves.face(this.facing + Math.PI);
    this.stirred = true;
  }

  // --- Det du har på deg ---

  // Tingen du har på i en rad, eller det du prøver.
  now(row) {
    if (row === 'set') return null;
    if (row === 'pet') return this.now(PET[0]) ?? this.now(PET[1]);
    if (this.tries[row]) return this.tries[row];
    return this.mine(row);
  }

  mine(row) {
    const list = thingsIn(row);
    if (row === 'ape') return list.find((t) => t.id === chosenApe()) ?? null;
    if (row === 'mark') return list.find((t) => t.mark === styled().mark);
    if (FREE.includes(row)) return list.find((t) => t.id === styled()[row]);
    if (row === 'hat' && chosenHat()) return list.find((t) => t.wall?.kind === chosenHat()) ?? null;
    return list.find((t) => t.good && t.id === worn()[row]) ?? null;
  }

  get look() {
    const good = (row) => this.now(row)?.good?.id ?? null;
    return { ...Object.fromEntries(['suit', 'hat', 'face', 'hands', 'buddy', 'medal', 'blade'].map((row) => [row, good(row)])), style: { ...styled(), mark: this.now('mark').mark } };
  }

  async fetch() {
    const ape = this.ape = chosenApe();
    const file = await loadApes(ape);
    if (this.gone || this.ape !== ape) return;
    this.clear();
    this.twin = new Chimp(file, this.game.figureLight ?? this.game.world.light, this.people, { x: this.spot.x, z: this.spot.z, heading: 0, legs: true, whole: true });
    this.wore = null;
  }

  clear() {
    this.parade?.dispose();
    this.parade = null;
    this.putAway();
    this.toyed = null;
    if (!this.twin) return;
    this.bared = false;
    if (this.hat) hatOff(this.hat);
    this.hat = null;
    takeOff(this.twin);
    this.twin.dispose();
    this.twin = null;
  }

  // Tingen som skal vises for seg selv, når ITEM ONLY er på.
  get lone() {
    const { pick } = this;
    return (this.only || (this.row === 'pet' && this.kind === 'klone')) && pick && !FREE.includes(this.row) && (!pick.good?.chest || has(pick)) ? pick : null;
  }

  dress() {
    const { twin, lone } = this;
    const sewn = lone && SEWN.includes(this.row);
    const only = sewn ? Object.fromEntries(this.row === 'set' ? parts(lone.id).map((g) => [g.slot, g.id]) : [[this.row, lone.id]]) : null;
    const look = only ?? this.look;
    const wall = sewn ? null : this.now('hat')?.wall?.kind ?? null;
    const key = JSON.stringify([look, wall, sewn && 'bare']);
    if (key === this.wore) return;
    this.wore = key;
    if (this.hat) hatOff(this.hat);
    twin.figure.bones.Hode?.scale.setScalar(1); // hatten måles på et vanlig hode, og vokser med det
    this.hat = putHat(twin.figure, twin.root, wall);
    wear(twin, look, { head: true, hatted: Boolean(wall), armed: true });
    if (Boolean(sewn) !== Boolean(this.bared)) { this.bared = sewn; bareClothes(twin, Boolean(sewn)); }
    this.game.cold = true;
  }

  // Tingen for seg selv, stor og sakte rundt over scenen. Det som er sydd, vises av apen uten apen i.
  toy(delta) {
    const { lone, spot, size } = this;
    const own = lone && !SEWN.includes(this.row) ? lone : null;
    const key = own ? `${this.row} ${own.id}` : '';
    if (key !== this.toyed) {
      this.toyed = key;
      this.putAway();
      if (own && this.row !== 'trail') {
        const inside = new THREE.Group();
        if (own.wall) inside.add(hatMesh(own.wall.kind)); else if (this.row === 'blade') {
          const { blade, hilt } = swordLook(own.id, { uTime: { value: 1 }, uPower: { value: 6 }, uFlash: { value: 0 }, uColour: { value: new THREE.Color(0) } });
          inside.add(blade, hilt);
          inside.rotation.z = -0.5;
        } else inside.add(loose(this.row === 'medal' ? `${own.id}-${metalOf(own.id)}` : own.id));
        inside.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(inside, true);
        const wide = box.getSize(V());
        const big = Math.min(0.86 / wide.y, 0.86 / Math.max(wide.x, wide.z));
        box.getCenter(at);
        inside.position.sub(at);
        const holder = new THREE.Group();
        holder.add(inside);
        holder.scale.setScalar(big * size);
        this.item = new THREE.Group();
        this.item.add(holder);
        this.people.add(this.item);
        this.game.cold = true;
      }
    }
    if (this.item) {
      this.item.position.set(spot.x, spot.y + (0.64 + 0.02 * Math.sin(this.beat * 1.6)) * size, spot.z);
      this.item.rotation.y = this.facing + this.turn - 0.42 + 0.6 * Math.sin(this.beat * 0.7) + 2 * Math.PI * this.spin;
    }
    return Boolean(own);
  }

  // Skiltet med rollen, slik vennene ser det over hodet ditt. Her står det foran på scenen mens du velger, for over hatten er det ikke plass.
  signed() {
    const role = this.row === 'role' && this.twin ? roleOf(styled()) : null;
    if (role !== (this.sign?.role ?? null)) {
      if (this.sign) { this.sign.tag.removeFromParent(); this.sign.tag.material.map.dispose(); this.sign.tag.material.dispose(); }
      this.sign = role ? { role, tag: nameTag('YOU', undefined, role) } : null;
      if (role) { Object.assign(this.sign.tag.material, { opacity: 1, depthTest: false }); Object.assign(this.sign.tag, { visible: true, renderOrder: 20 }); this.root.add(this.sign.tag); }
    }
    if (!role) return;
    const { tag } = this.sign;
    const { spot, size, facing } = this;
    tag.scale.set(0.44 * size, 0.11 * tag.userData.tall * size, 1);
    this.root.worldToLocal(tag.position.set(spot.x + 0.5 * size * Math.sin(facing), spot.y + 0.1 * size, spot.z + 0.5 * size * Math.cos(facing)));
  }

  putAway() {
    if (!this.item) return;
    this.item.removeFromParent();
    this.item.traverse((o) => { if (o.material && !o.material.userData.glow) o.material.dispose(); }); // formene og malingen deles med resten av spillet
    this.item = null;
  }

  // --- Dyret ---

  // Dyret du har med deg. Er Max med i stedet, kommer det første du har.
  get kind() { return petKind() ?? GOODS.find((g) => g.pet && owns(g.id))?.pet ?? null; }

  // Henter dyret til scenen når raden er framme. Den lille klonen har klærne dine, og hentes på nytt når de er byttet.
  async fetchPet() {
    const { kind } = this;
    const form = formOf(kind);
    const want = kind === 'klone' ? `${kind} ${JSON.stringify(myLook())}` : `${kind}${form}`;
    if (!kind || this.petWant === want) return;
    this.petWant = want;
    const file = await loadKind(kind, undefined, form);
    if (this.gone || this.petWant !== want) return;
    this.dropPet();
    this.pet = plainPet(file, kind, this.game.figureLight ?? this.game.world.light, this.people, { x: this.spot.x, z: this.spot.z, ground: this.spot.y, form });
    this.game.cold = true;
  }

  dropPet() {
    if (!this.pet) return;
    undressPet(this.pet);
    this.pet.dispose();
    this.pet = null;
  }

  // Dyret står på scenen i stedet for apen, med det du prøver på.
  petting(delta, alone) {
    const { pet, spot, size, game } = this;
    if (this.row === 'pet') this.fetchPet().catch((error) => console.error(error));
    if (!pet) return false;
    const shown = this.row === 'pet' && !alone;
    pet.root.visible = shown;
    if (!shown) { pet.shadow.mesh.visible = false; return false; }
    const key = JSON.stringify(PET.map((slot) => this.now(slot)?.id ?? null));
    if (pet.wears !== key) { if (pet.wears) pet.jump(); pet.wears = key; const [hat, neck] = JSON.parse(key); dressPet(pet, { neck, hat }); game.cold = true; }
    const glad = this.party > 0 || this.dance > 0;
    if (glad && pet.hop > 0.7) pet.jump();
    const s = 1 - this.spin;
    const heading = this.facing + this.turn + 2 * Math.PI * (this.spin ? s * s * (3 - 2 * s) : 0);
    Object.assign(pet, { x: spot.x, z: spot.z, ground: spot.y, heading, size: (PET_HIGH / pet.own.crown[0]) * (0.85 + 0.15 * Math.min(1.5, sizeOf(pet.kind) / 1.18)) * size });
    Object.assign(pet.last, { x: spot.x, z: spot.z, heading }); // scenen snurrer, dyret går ikke
    const away = Math.abs(Math.atan2(Math.sin(this.turn), Math.cos(this.turn))) > 1.4;
    pet.update(delta, game.head, { pose: 'stand', look: this.spin || away ? null : game.head, happy: glad ? 1 : 0.6 });
    limelight(pet.figure, spot, at.set(Math.sin(this.facing), 0, Math.cos(this.facing)), 1, this.power, spot.y + 1.7 * size);
    return true;
  }

  // Showet: menyene går bort, og apene kommer fram én og én. Se moteshow.js.
  begin() {
    if (this.parade || !this.twin) return;
    Object.assign(this, { only: false, spin: 0, turn: 0, party: 0, dance: 0, arrive: 0, saving: false, sure: null, wordLeft: 0, dip: 1 });
    this.toy(0);
    this.dress();
    if (this.pet) { this.pet.root.visible = false; this.pet.shadow.mesh.visible = false; }
    if (this.sign) this.sign.tag.visible = false;
    this.trail.update(0, null, this.twin.figure.bones);
    this.twin.root.visible = true;
    this.parade = new Parade(this);
    this.place();
    this.walk.shower(4);
  }

  // Tilbake til hylla, med det du så, hvis du vil prøve det.
  end(look = null) {
    if (!this.parade) return;
    this.parade.dispose();
    this.parade = null;
    Object.assign(this, { turn: 0.42, dip: 1 });
    if (this.sign) this.sign.tag.visible = true;
    this.place();
    if (!look) return;
    this.remember();
    for (const id of look.goods) { const g = goodOf(id); this.on(g.slot, thingsIn(g.slot).find((t) => t.id === id)); }
    this.filter = 'all';
    this.go(look.row);
    this.pick = thingsIn(look.row).find((t) => t.id === look.id) ?? this.pick;
    [this.spin, this.page] = [1, Math.max(0, Math.floor(this.shelf.findIndex((t) => t.id === look.id) / (ACROSS * DOWN)))];
  }

  act(delta) {
    const { twin, spot, game } = this;
    this.dress();
    const size = this.size * this.fit;
    const alone = this.toy(delta);
    this.spin = Math.max(0, this.spin - delta * 1.2);
    this.party = Math.max(0, this.party - delta);
    this.dance = Math.max(0, this.dance - delta);
    this.power += (1 - this.power) * Math.min(1, delta * 3);
    const s = 1 - this.spin;
    const glad = this.party > 0;
    const step = this.dance > 0 ? this.beat * 7.2 : 0;
    // Når du kommer inn, går apen din det siste stykket fram. Velger du noe med en gang, står den der alt.
    this.arrive = Math.max(0, this.arrive - delta * 1.7);
    // Ellers stiller den seg opp i en ny positur av og til. Viser den hanskene eller sporet, trenger den hendene til det.
    const idle = !glad && !step && !this.arrive && !this.spin && !alone && this.row !== 'pet' && this.row !== 'hands' && !(this.row === 'trail' && this.now('trail'));
    const pose = this.poser.update(delta, idle, () => this.walk.shower(5));
    const hop = (glad ? 0.09 * Math.abs(Math.sin(this.party * 9)) : step ? 0.05 * Math.abs(Math.sin(step)) : this.poser.hop) * size;
    twin.x = spot.x - this.arrive * size * Math.sin(this.facing);
    twin.z = spot.z - this.arrive * size * Math.cos(this.facing);
    twin.root.scale.setScalar(size);
    twin.ground = spot.y + hop;
    twin.heading = this.facing + this.turn + (step ? 0.45 * Math.sin(step / 2) : this.poser.turn) + 2 * Math.PI * (this.spin ? s * s * (3 - 2 * s) : 0);
    const hand = (x, y, z) => twin.spot(x * size, y * size, z * size);
    let hands = null;
    if (glad) hands = { L: hand(0.3, 0.95, 0.12), R: hand(-0.3, 0.95, 0.12) };
    else if (step) hands = { L: hand(0.36, 0.55 + 0.3 * Math.sin(step), 0.22), R: hand(-0.36, 0.55 - 0.3 * Math.sin(step), 0.22) };
    else if (this.row === 'trail' && this.now('trail')) { const w = this.beat * 4.2; hands = { L: hand(0.36 + 0.13 * Math.cos(w), 0.62 + 0.2 * Math.sin(w), 0.2), R: hand(-0.36 - 0.13 * Math.cos(w), 0.62 - 0.2 * Math.sin(w), 0.2) }; }
    else if (this.row === 'hands') hands = this.lone ? { L: hand(0.2, 0.62, 0.42), R: hand(-0.2, 0.62, 0.42) } : { L: hand(0.3, 0.55, 0.24), R: hand(-0.3, 0.55, 0.24) };
    else if (this.now('blade')) hands = { ...(pose && { L: handAt(twin, pose.L, size) }), R: Object.assign(hand(-0.42, 0.42, 0.3), { way: twin.spot(-0.6, -1, 0.4).sub(twin.spot(0, 0, 0)).normalize() }) };
    else if (pose) hands = { L: handAt(twin, pose.L, size), R: handAt(twin, pose.R, size) };
    const away = Math.abs(Math.atan2(Math.sin(this.turn), Math.cos(this.turn))) > 1.4;
    twin.update(delta, game.head, { moving: this.arrive > 0, look: this.spin || step || away ? null : game.head, hands, mood: glad || step ? 'laugh' : 'happy' });
    twin.figure.bones.Hode?.scale.setScalar(twin.headed ?? 1);
    // Høye hatter på store hoder skal også få plass på skjermen, så da blir apen litt mindre.
    const skull = twin.figure.bones.Hode;
    if (skull && !this.vr) {
      skull.getWorldPosition(at);
      const hair = at.y + (0.1 * (twin.headed ?? 1) + crest(twin)) * size;
      around.setFromObject(skull);
      const top = Math.max(hair, around.max.y);
      if (!around.isEmpty()) around.getCenter(at);
      const { camera } = game;
      camera.getWorldPosition(from);
      const far = at.sub(from).dot(camera.getWorldDirection(way)) - 0.3 * size; // hodet er nærmere øyet enn scenen
      const room = from.y + 0.94 * far * Math.tan((camera.fov * Math.PI) / 360);
      this.fit += (Math.min(1, (this.fit * (room - twin.ground)) / (top - twin.ground)) - this.fit) * Math.min(1, delta * 8);
    }
    if (this.hat?.blades) this.hat.blades.rotation.y += delta * 9;
    limelight(twin.figure, twin.root.position, at.set(Math.sin(this.facing), 0, Math.cos(this.facing)), 1, this.power, spot.y + 1.7 * size);
    this.walk.lit(twin.figure);
    live(twin, delta);
    twin.root.visible = !this.petting(delta, alone) && !alone && this.row !== 'pet';
    this.signed();
    // Sporet for seg selv tegnes av to hender som ikke synes.
    const free = alone && this.row === 'trail';
    if (free) for (const [side, k] of [['L', 1], ['R', -1]]) {
      const w = this.beat * 3.4 * k;
      const hand = (this.unseen ??= { FingreL: new THREE.Object3D(), FingreR: new THREE.Object3D() })[`Fingre${side}`];
      hand.position.copy(spot).add(at.set(k * (0.2 + 0.17 * Math.cos(w)), 0.62 + 0.3 * Math.sin(w), 0.1).multiplyScalar(size).applyAxisAngle(UP, this.facing));
      hand.updateMatrixWorld();
    }
    const kind = free ? this.pick.id : (this.row === 'trail' && !alone) || glad || step ? this.now('trail')?.id ?? null : null;
    this.trail.update(delta, alone && !free ? null : kind, free ? this.unseen : twin.figure.bones);
    this.beam.material.uniforms.uPower.value = this.power;
    this.beam.material.uniforms.uTime.value = this.beat;
  }

  // Et lite bilde av apen med det den har på, til antrekkene.
  portrait() {
    const { twin, game, size, spot } = this;
    const { renderer } = game;
    const [w, h] = [2 * SHOT, 2 * SHOT]; // tegnes dobbelt så stort og krympes, så kantene blir myke
    const target = new THREE.WebGLRenderTarget(w, h);
    target.texture.colorSpace = renderer.outputColorSpace;
    target.isXRRenderTarget = true;
    target.texture.internalFormat = 'RGBA8'; // ellers blir fargene lysnet to ganger
    const camera = new THREE.PerspectiveCamera(28, w / h, 0.1, 20);
    const face = twin.heading - 0.3;
    camera.position.set(spot.x + Math.sin(face) * 2.75 * size, spot.y + 0.75 * size, spot.z + Math.cos(face) * 2.75 * size);
    camera.lookAt(spot.x, spot.y + 0.6 * size, spot.z);
    camera.updateMatrixWorld(true);
    const [alpha, trail] = [renderer.getClearAlpha(), this.trail.mesh.visible];
    const before = renderer.getClearColor(new THREE.Color());
    const dots = new Uint8Array(4 * w * h);
    this.trail.mesh.visible = false;
    renderer.setClearColor(0, 0);
    try {
      drawHidden(renderer, this.people, camera, target);
      renderer.readRenderTargetPixels(target, 0, 0, w, h, dots);
    } finally {
      renderer.setClearColor(before, alpha);
      this.trail.mesh.visible = trail;
      target.dispose();
    }
    const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
    const pen = canvas.getContext('2d');
    const data = pen.createImageData(w, h);
    for (let y = 0; y < h; y++) data.data.set(dots.subarray(4 * w * (h - 1 - y), 4 * w * (h - y)), 4 * w * y);
    pen.putImageData(data, 0, 0);
    const small = Object.assign(document.createElement('canvas'), { width: SHOT, height: SHOT });
    small.getContext('2d').drawImage(canvas, 0, 0, SHOT, SHOT);
    return small.toDataURL('image/webp', 0.8);
  }

  // --- Det du gjør ---

  // Husker hvordan du så ut, til UNDO.
  remember() {
    this.past.push({ look: whole(), tries: { ...this.tries }, pet: petWear() });
    if (this.past.length > 30) this.past.shift();
  }

  tell(word, seconds = 3) { this.word = word; this.wordLeft = seconds; this.stirred = true; }

  go(row) {
    this.row = row;
    this.pick = row === 'set' ? null : this.now(row);
    const i = this.shelf.findIndex((t) => t.id === this.pick?.id && Boolean(t.wall) === Boolean(this.pick?.wall));
    this.page = Math.max(0, Math.floor(i / (ACROSS * DOWN)));
    if (['fur', 'mark', 'suit'].includes(row) === false && Math.cos(this.turn) < 0.3) this.turn = 0.42; // ansiktet må synes når det er det du ser på
  }

  get shelf() { return thingsIn(this.row).filter((t) => this.filter === 'all' || (this.filter === 'mine' ? has(t) : !has(t) && Boolean(t.good?.price))); }

  // Hvor tingen sitter. Det er raden, men til dyret er det to plasser i den samme.
  slotOf(t) { return this.row === 'pet' ? t.good.slot : this.row; }

  isOn(t) {
    if (this.row === 'set') return parts(t.id).every((g) => this.now(g.slot)?.id === g.id);
    return this.now(this.slotOf(t))?.id === t.id;
  }

  // Trykk på en ting: den kommer på apen. Er den din, har du den på ordentlig, ellers prøver du den.
  take(t) {
    this.sure = null;
    this.arrive = 0;
    const same = this.isOn(t);
    this.pick = t;
    if (!has(t)) happened('prov', t.id);
    if (same) return;
    if (t.good?.chest && !has(t)) return; // hva som er i kista, er en overraskelse
    this.remember();
    if (t.free) { delete this.tries[this.row]; if (this.row === 'ape') choose(this.game, t.id); else restyle({ [this.row]: t.id }); } else if (this.row === 'set') for (const g of parts(t.id)) this.on(g.slot, thingsIn(g.slot).find((one) => one.id === g.id));
    else this.on(this.slotOf(t), t);
    if (!['fur', 'paint', 'head', 'role'].includes(this.row)) this.spin = 1;
  }

  on(row, t) {
    if (!has(t)) { this.tries[row] = t; return; }
    delete this.tries[row];
    if (row === 'mark') { restyle({ mark: t.mark }); return; }
    if (t.wall) { chooseHat(t.wall.kind); return; }
    if (row === 'hat') chooseHat(null); // hatten fra veggen går foran, så den må av
    putOn(t.id);
  }

  off(row) {
    this.remember();
    if (this.tries[row]) { delete this.tries[row]; return; }
    if (row === 'mark') { restyle({ mark: null }); return; }
    if (row === 'hat') chooseHat(null);
    strip(row);
  }

  // Knappen under hylla.
  press() {
    const { pick, game } = this;
    if (!pick) return;
    if (has(pick)) {
      if (this.isOn(pick)) { if (this.row === 'set') { for (const g of parts(pick.id)) this.off(g.slot); } else this.off(this.slotOf(pick)); } else this.take(pick);
      return;
    }
    const price = pick.good && priceOf(pick.id);
    if (!pick.good?.price) return;
    if (points() < price) { saveFor(pick.id); game.sound.once(goal() ? 'ping' : 'knapp'); return; }
    if (this.sure?.id !== pick.id) { this.sure = { id: pick.id, left: SURE }; return; }
    this.sure = null;
    if (!buy(pick.id)) return;
    this.past = []; // et kjøp kan ikke angres, og da skal ikke UNDO se ut som det
    for (const g of this.row === 'set' ? parts(pick.id) : [pick.good]) this.on(g.slot, thingsIn(g.slot).find((t) => t.id === g.id));
    [this.party, this.spin] = [NEW, 1];
    this.tell('It is yours forever!', 4);
    this.walk.shower(6);
    game.sound.once('jubel');
    game.sound.once('sjimp-glad');
    game.shudder?.(0.7, 220);
  }

  undo() {
    const was = this.past.pop();
    if (!was) return;
    this.tries = was.tries;
    putWhole(this.game, was.look);
    for (const [slot, id] of [['petneck', was.pet.neck], ['pethat', was.pet.hat]]) if (id) putOn(id); else strip(slot);
    this.pick = this.now(this.row);
  }

  // Noe helt annet, bare av det du eier. Apen og rollen blir som de er.
  surprise() {
    this.remember();
    this.tries = {};
    this.only = false;
    const any = (list) => list[Math.floor(Math.random() * list.length)];
    const pet = this.row === 'pet'; // da er det bare dyret som får noe nytt
    if (pet) for (const slot of PET) { const own = thingsIn(slot).filter(has); if (own.length && Math.random() < 0.8) this.on(slot, any(own)); else strip(slot); }
    else this.mixUp(any);
    this.pick = this.now(this.row);
    [this.spin, this.party] = [1, 1.2];
    this.game.sound.once('sjimp-glad');
  }

  mixUp(any) {
    for (const row of ['fur', 'mark', 'paint', 'head']) restyle({ [row]: Math.random() < (row === 'head' ? 0.7 : 0.45) ? null : row === 'mark' ? any(thingsIn('mark').filter(has)).mark : any(STYLE[row]).id });
    for (const row of ['suit', 'hat', 'face', 'hands', 'buddy', 'trail', 'blade']) {
      const own = thingsIn(row).filter(has);
      if (own.length && Math.random() < 0.7) this.on(row, any(own)); else { if (row === 'hat') chooseHat(null); strip(row); }
    }
  }

  // Et antrekk: lagre det du har på, eller ta på det som er lagret.
  slot(i) {
    const look = looks()[i];
    if (this.saving || !look) {
      if (look && this.sure?.slot !== i) { this.sure = { slot: i, left: SURE }; this.tell(`Replace outfit ${i + 1}?\nPress it again.`, SURE); return; }
      Object.assign(this, { saving: false, sure: null, only: false }); // bildet er av apen
      const trying = Object.keys(this.tries).length > 0;
      this.tries = {}; // bare det du eier, kan lagres
      this.pick = this.now(this.row);
      keepLook(i, whole());
      this.shoot = i;
      this.tell(trying ? `Outfit ${i + 1} saved,\nwith what you own.` : `Outfit ${i + 1} saved!`);
      return;
    }
    this.remember();
    this.tries = {};
    putWhole(this.game, look);
    this.pick = this.now(this.row);
    [this.spin, this.party] = [1, 1];
    this.only = false;
  }

  // --- Tegningene ---

  draw() {
    const { left, right } = this.boards;
    for (const b of [left, right]) b.mesh.visible = !this.parade;
    if (this.parade) { left.spots = []; right.spots = []; this.drawShow(); } else { this.drawLeft(); this.drawRight(); this.drawFoot(); }
    const { focus } = this;
    if (focus && !this.boards[focus.board].spots.some((s) => s.id === focus.id)) this.focus = null;
  }

  thing(b, t, x, y, size, dark = false) {
    const { pen } = b;
    pen.save();
    if (dark) pen.filter = 'brightness(.5) saturate(.6)';
    if (t.rgb) { pen.fillStyle = rgb(t.rgb); pen.beginPath(); pen.arc(x + size / 2, y + size / 2, size * 0.36, 0, 7); pen.fill(); pen.lineWidth = 4; pen.strokeStyle = 'rgba(232, 247, 255, .5)'; pen.stroke(); }
    else if (t.good?.cups) medal(pen, t.good.tint, x + size / 2, y + size / 2, size * 0.9, has(t), METALS[metalOf(t.id) - 1]);
    else if (t.good?.chest && !has(t)) chest(pen, x + size / 2, y + size / 2, size * 0.32, false);
    else if (t.role) roleSign(pen, t.role, x, y, size);
    else if (t.role === null) { pen.lineWidth = 8; pen.strokeStyle = '#3f6470'; pen.beginPath(); pen.arc(x + size / 2, y + size / 2, size * 0.26, 0, 7); pen.moveTo(x + size * 0.32, y + size * 0.68); pen.lineTo(x + size * 0.68, y + size * 0.32); pen.stroke(); }
    else picture(pen, t.tile, x, y, size);
    pen.restore();
  }

  drawLeft() {
    const b = this.boards.left;
    b.begin();
    b.text('YOU WEAR', 48, 76, 46, SUN);
    const [w, h, gap] = [222, 113, 10];
    ROWS.filter(([row]) => row !== 'pet' || petOwned()).forEach(([row, name], i) => {
      const [x, y] = [48 + (i % 2) * (w + 20), 116 + Math.floor(i / 2) * (h + gap)];
      const on = row === this.row;
      const t = this.now(row);
      const trying = Boolean(this.tries[row]) || (row === 'pet' && PET.some((slot) => this.tries[slot]));
      const both = row === 'pet' ? PET.map((slot) => this.now(slot)).filter(Boolean) : [];
      b.plate(x, y, w, h, on ? SUN : TILE);
      if (row === 'set') { for (const [k, id] of ['godteri', 'robot', 'pirat'].entries()) picture(b.pen, id, x + 18 + k * 56, y + 2, 78); } else if (both.length > 1) both.forEach((one, k) => this.thing(b, one, x + w / 2 - 76 + k * 76, y + 3, 76)); else if (t) this.thing(b, t, x + w / 2 - 38, y + 3, 76); else b.text('+', x + w / 2, y + 42, 50, on ? INK : '#3f6470', { align: 'center' });
      if (trying) { b.plate(x + w - 66, y + 8, 58, 30, LEAF, 8); b.text('TRY', x + w - 37, y + 24, 22, INK, { align: 'center' }); }
      b.text(name, x + w / 2, y + h - 18, 26, on ? INK : LEAF, { align: 'center', room: w - 16 });
      b.spots.push({ id: row, x, y, w, h, run: () => this.go(row) });
    });
    b.end();
  }

  drawRight() {
    const b = this.boards.right;
    const [W, H] = RIGHT;
    b.begin();
    b.text(ROWS.find(([row]) => row === this.row)[1], 48, 76, 46, SUN, { room: 330 });
    b.text(points().toLocaleString('en'), W - 48, 76, 58, SUN, { align: 'right' });
    b.text('POINTS', W - 48 - b.pen.measureText(points().toLocaleString('en')).width - 20, 82, 26, SOFT, { align: 'right' });
    const free = FREE.includes(this.row) && this.row !== 'mark';
    if (free) b.text(this.row === 'role' ? 'Friends see it under your name.' : 'All of it is free.', 48, 146, 32, LEAF);
    else {
      let x = 48;
      for (const [id, name, w] of [['all', 'ALL', 120], ['mine', 'MINE', 140], ['get', 'CAN GET', 200]]) { b.key(`filter-${id}`, name, [x, 116, w, 62], () => { this.filter = id; this.page = 0; }, { gold: this.filter === id, size: 32 }); x += w + 12; }
      const all = thingsIn(this.row);
      b.text(`${all.filter(has).length} OF ${all.length}`, W - 48, 148, 32, SOFT, { align: 'right' });
    }
    const shelf = free ? thingsIn(this.row) : this.shelf;
    const many = Math.ceil(shelf.length / (ACROSS * DOWN));
    this.page = Math.min(this.page, Math.max(0, many - 1));
    const [w, h, gap, top] = [182, 168, 12, 194];
    if (!shelf.length) b.text(this.filter === 'mine' ? 'Nothing yet.' : 'You have it all!', W / 2, top + 250, 40, SOFT, { align: 'center' });
    shelf.slice(this.page * ACROSS * DOWN, (this.page + 1) * ACROSS * DOWN).forEach((t, i) => {
      const [x, y] = [48 + (i % ACROSS) * (w + gap), top + Math.floor(i / ACROSS) * (h + gap)];
      const [on, own] = [this.isOn(t), has(t)];
      const price = t.good?.price && priceOf(t.id);
      b.plate(x, y, w, h, on ? SUN : t.id === this.pick?.id ? '#235367' : TILE);
      if (on) b.plate(x + 6, y + 6, w - 12, h - 46, '#2c2410', 11);
      this.thing(b, t, x + (w - 124) / 2, y + 4, 124, !own && !price && !t.good?.chest);
      b.text(t.free ? t.name.toUpperCase() : own ? 'YOURS' : price ? String(price) : t.good?.chest ? 'TREASURE' : t.wall ? `${t.wall.needs} NUGGETS` : t.good?.story ? 'STORY' : t.good?.crew ? 'BASKET' : this.row === 'pet' ? 'A GIFT' : 'TO WIN', x + w / 2, y + h - 20, price && !own ? 32 : 26, on ? INK : own ? LEAF : price ? SUN : SOFT, { align: 'center', room: w - 14 });
      b.spots.push({ id: `tile-${t.id}`, x, y, w, h, run: () => this.take(t) });
    });
    const low = top + DOWN * (h + gap) + 8;
    b.plate(48, low, W - 96, 3, 'rgba(84, 228, 255, .25)', 1);
    if (many > 1) for (const [step, x] of [[-1, W - 196], [1, W - 116]]) b.key(`page${step}`, step < 0 ? '‹' : '›', [x, low + 14, 68, 56], () => { this.page = (this.page + step + many) % many; }, { size: 44 });
    this.drawPick(b, low + 14);
    if (H < low) return;
    b.end();
  }

  // Det du ser på: navnet, hva det koster eller hvor du får det, og knappen.
  drawPick(b, y) {
    const { pick } = this;
    if (this.wordLeft > 0) { this.word.split('\n').forEach((line, i) => b.text(line, 48, y + 36 + i * 44, 36, LEAF, { room: 600 })); return; }
    if (this.row === 'pet' && this.kind === 'klone' && !pick) { ['Mini you wears', 'what you wear.'].forEach((line, i) => b.text(line, 48, y + 36 + i * 44, 34, SOFT)); return; }
    if (!pick) { b.text(this.row === 'pet' ? 'Pick something for your pet.' : this.row === 'set' ? 'Pick a set to try it on.' : 'Pick something to try it on.', 48, y + 40, 34, SOFT); return; }
    b.text(pick.name, 48, y + 32, 42, PALE, { room: 540 });
    if (pick.free) return;
    const [own, on] = [has(pick), this.isOn(pick)];
    const price = pick.good?.price && priceOf(pick.id);
    const short = price - points();
    const hint = own ? (on ? (this.row === 'pet' ? 'Your pet has it on' : 'You have it on') : 'It is yours') : price ? (short > 0 ? `${short} more points to go` : on ? (this.row === 'pet' ? 'Your pet is trying it on' : 'You are trying it on') : `${price} points`) : howTo(pick);
    b.text(hint, 48, y + 84, 30, own ? LEAF : SOFT, { room: 500 });
    const box = [RIGHT[0] - 48 - 260, y + 70, 260, 84];
    if (own) b.key('act', on ? 'TAKE OFF' : 'WEAR IT', box, () => this.press(), { gold: !on, size: 38 });
    else if (price) b.key('act', this.sure?.id === pick.id ? 'SURE?' : short > 0 ? (goal() === pick.id ? 'SAVING UP' : 'SAVE FOR IT') : `BUY  ${price}`, box, () => this.press(), { gold: short <= 0 || goal() === pick.id, size: short > 0 ? 32 : 38 });
  }

  // Tavla mens apene går: hva den forrest har på seg, og tre knapper.
  drawShow() {
    const b = this.boards.foot;
    const { parade } = this;
    const [y, h] = [42, 156];
    const [name, more] = parade.title;
    b.begin();
    b.key('back', 'TO THE\nSHOP', [46, y, 220, h], () => this.end(), { size: 38 });
    b.text(name.toUpperCase(), 306, more ? 98 : 122, 54, SUN, { room: 830 });
    if (more) b.text(more, 306, 164, 32, SOFT, { room: 830 });
    b.key('still', parade.still ? 'GO ON' : 'STAND\nSTILL', [1170, y, 220, h], () => parade.toggle(), { gold: parade.still, size: 38 });
    b.key('next', 'NEXT', [1402, y, 220, h], () => parade.next(), { size: 40 });
    b.key('try', 'TRY IT ON', [1634, y, 420, h], () => this.end(parade.front?.look), { gold: parade.canTry, size: 50, off: !parade.canTry });
    b.end();
  }

  drawFoot() {
    const b = this.boards.foot;
    const [y, h] = [42, 156];
    b.begin();
    b.key('back', 'BACK', [46, y, 160, h], () => this.leave(), { size: 38 });
    for (let i = 0; i < SLOTS; i++) {
      const [x, w] = [220 + i * 134, 124];
      const look = looks()[i];
      const asks = this.sure?.slot === i;
      b.plate(x, y, w, h, asks ? SUN : this.saving ? '#235367' : TILE);
      const image = look && shotOf(pictureOf(i), () => { this.stirred = true; });
      if (image) b.pen.drawImage(image, x + 4, y + 8, 116, 116);
      else b.text(look ? String(i + 1) : '+', x + w / 2, y + 66, 60, look ? SUN : '#3f6470', { align: 'center' });
      b.text(asks ? 'REPLACE?' : look ? `OUTFIT ${i + 1}` : 'SAVE HERE', x + w / 2, y + h - 18, 22, asks ? INK : look ? LEAF : SOFT, { align: 'center', room: w - 10 });
      b.spots.push({ id: `slot-${i}`, x, y, w, h, run: () => this.slot(i) });
    }
    b.key('save', this.saving ? 'PICK\nONE' : 'SAVE', [1034, y, 124, h], () => { this.saving = !this.saving; this.sure = null; }, { gold: this.saving, size: 38 });
    b.key('undo', 'UNDO', [1168, y, 124, h], () => this.undo(), { off: !this.past.length, size: 38 });
    b.key('dance', 'DANCE', [1302, y, 134, h], () => { this.dance = 5; this.only = false; }, { size: 38 });
    b.key('only', this.only ? 'ON\nAPE' : 'ITEM\nONLY', [1446, y, 124, h], () => { this.only = !this.only; if (this.only && !this.pick) this.tell('Now pick something.'); }, { gold: this.only, size: 38, off: FREE.includes(this.row) });
    b.key('catwalk', 'CATWALK', [1580, y, 238, h], () => this.begin(), { gold: true, size: 42 });
    b.key('surprise', 'SURPRISE\nME!', [1828, y, 226, h], () => this.surprise(), { size: 38 });
    b.end();
  }

  // --- Mus, taster og hender ---

  aim(hit) {
    this.focus = hit?.spot ? { board: Object.keys(this.boards).find((k) => this.boards[k] === hit.board), id: hit.spot.id } : null;
  }

  strike(origin, direction) {
    return Object.values(this.boards).filter((b) => b.mesh.visible).map((b) => b.hit(origin, direction)).filter(Boolean).sort((a, b) => a.far - b.far)[0] ?? null;
  }

  use() {
    const { focus } = this;
    const spot = focus && this.boards[focus.board].spots.find((s) => s.id === focus.id);
    if (!spot || !this.inside || this.leaving) return;
    this.game.sound?.once('knapp');
    this.wordLeft = 0;
    spot.run();
    this.stirred = true;
  }

  under(e) {
    const { game } = this;
    const { left, top, width, height } = game.renderer.domElement.getBoundingClientRect();
    const direction = V(((e.clientX - left) / width) * 2 - 1, 1 - ((e.clientY - top) / height) * 2, 0.5).unproject(game.camera).sub(game.head).normalize();
    return this.strike(game.head, direction);
  }

  // Dra i apen for å snu den.
  hover(e) {
    if (!this.inside || this.game.inVR) return;
    const hit = this.under(e);
    if (e.buttons & 1) { if (!hit || this.dragged) { this.dragged = (this.dragged ?? 0) + Math.abs(e.movementX); this.turn += e.movementX * 0.012; } return; }
    this.dragged = 0;
    this.aim(hit);
    this.game.renderer.domElement.style.cursor = hit?.spot ? 'pointer' : hit ? '' : 'grab';
  }

  click(e) {
    const dragged = this.dragged > 6;
    this.dragged = 0;
    if (this.time < 0.4 || dragged || !e) return;
    this.aim(this.under(e));
    this.use();
  }

  key(code) {
    const step = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] }[code];
    if (step) this.step(...step);
    else if (code === 'Enter' || code === 'Space') this.use();
    else if (code === 'Escape' || code === 'KeyB' || code === 'Backspace') this.leave();
    else if (code === 'KeyQ' || code === 'KeyE') this.push = code === 'KeyQ' ? -1.6 : 1.6;
    return true;
  }

  // Til den nærmeste ruta i en retning, på alle tavlene, slik de står på skjermen.
  step(dx, dy) {
    const spots = Object.entries(this.boards).flatMap(([board, b]) => b.spots.map((s) => { const p = b.mesh.localToWorld(V(s.x + s.w / 2 - b.w / 2, b.h / 2 - s.y - s.h / 2, 0)); this.root.worldToLocal(p); return { board, id: s.id, x: p.x, y: -p.y }; }));
    const here = spots.find((s) => s.board === this.focus?.board && s.id === this.focus.id);
    if (!here) { this.focus = spots.find((s) => s.id === `tile-${this.pick?.id}`) ?? spots.find((s) => s.id === this.row); return; }
    let near = Infinity;
    for (const s of spots) {
      const along = (s.x - here.x) * dx + (s.y - here.y) * dy;
      const far = along + 2.5 * Math.abs((s.x - here.x) * dy + (s.y - here.y) * dx);
      if (along > 0.02 && far < near) { near = far; this.focus = { board: s.board, id: s.id }; }
    }
  }

  // Hendene i brillene. Strålen viser hva du peker på, stikka snur apen, og B eller Y går ut.
  point(delta) {
    const { game, held } = this;
    const hands = game.hands();
    let [best, fire, back] = [null, false, false];
    for (const { side, mesh } of this.rays) {
      const hand = hands[side];
      const pad = [...(game.renderer.xr.getSession?.()?.inputSources ?? [])].find((s) => (s.handedness === 'left' ? 'L' : 'R') === side)?.gamepad;
      mesh.visible = Boolean(hand);
      if (!hand) continue;
      const hit = this.strike(hand.position, hand.direction);
      mesh.position.copy(hand.position);
      mesh.quaternion.setFromUnitVectors(FORWARD, at.copy(hand.direction).normalize());
      mesh.scale.z = hit?.far ?? 0.5;
      const down = Boolean(pad?.buttons[0]?.pressed || pad?.buttons[4]?.pressed);
      if (hit?.spot && (!best || down)) best = hit;
      fire ||= down;
      back ||= Boolean(pad?.buttons[5]?.pressed);
      const x = pad?.axes[2] ?? 0;
      if (Math.abs(x) > 0.25) this.turn += x * delta * 3;
    }
    const was = this.focus && `${this.focus.board} ${this.focus.id}`;
    this.aim(best);
    if (this.focus && was !== `${this.focus.board} ${this.focus.id}`) game.shudder?.(0.15, 12);
    if (fire && !held.fire) this.use();
    if (back && !held.back) this.leave();
    Object.assign(held, { fire, back });
  }

  frame() {
    const { focus, glow } = this;
    const b = focus && this.boards[focus.board];
    const spot = b?.spots.find((s) => s.id === focus.id);
    glow.visible = Boolean(spot);
    if (!spot) return;
    if (glow.parent !== b.mesh) b.mesh.add(glow);
    glow.position.set(spot.x + spot.w / 2 - b.w / 2, b.h / 2 - spot.y - spot.h / 2, 1);
    glow.material.uniforms.uSize.value.set(spot.w, spot.h);
  }

  // --- Hvert bilde ---

  leave() { if (this.parade) { this.end(); this.stirred = true; return; } if (this.inside && !this.leaving) { this.leaving = 0.001; this.sure = null; } }

  veil(much) {
    const { veil } = this.game;
    veil.visible = much > 0.001;
    veil.material.opacity = Math.min(1, much);
  }

  update(delta) {
    const { game } = this;
    this.time += delta;
    if (!this.inside) {
      this.veil(this.time / FADE);
      if (this.time < FADE) return;
      this.inside = true;
      this.leaves = new LeafRoom(game.scene, game.head);
      this.leaves.behind();
      this.root.visible = this.people.visible = true;
    }
    if (this.leaving) {
      this.leaving += delta;
      this.veil(this.leaving / FADE);
      if (this.leaving > FADE) { this.finish(); return; }
    } else { this.dip = Math.max(0, this.dip - delta / (2 * FADE)); this.veil(Math.max(this.dip, 1 - (this.time - FADE) / FADE)); } // dip er et kort mørke når menyene kommer og går
    if (this.vr !== game.inVR || (!this.vr && this.aspect !== game.camera.aspect)) this.place();
    this.beat += delta;
    this.leaves.update(delta, game.head, 1);
    if (this.ape !== chosenApe()) this.fetch().catch((error) => console.error(error));
    if (game.inVR) this.point(delta); else for (const { mesh } of this.rays) mesh.visible = false;
    if (this.push) { const k = this.push * Math.min(1, delta * 6); this.turn += k; this.push -= k; if (Math.abs(this.push) < 0.01) this.push = 0; }
    this.beam.material.uniforms.uPower.value = this.power;
    if (this.parade) this.march(delta); else if (this.twin) this.act(delta);
    if (this.shoot !== undefined && this.twin && !this.spin && this.wore !== null) this.keepShot();
    if (this.wordLeft > 0 && (this.wordLeft -= delta) <= 0) this.stirred = true;
    if (this.sure && (this.sure.left -= delta) <= 0) { this.sure = null; this.stirred = true; }
    if (this.stirred) { this.stirred = false; this.draw(); }
    const { parade } = this;
    this.shade.visible = parade ? parade.walkers.some((w) => w.z > -0.4) : this.arrive < 0.4;
    this.walk.update(delta, game.head, { power: this.power, show: parade ? 1 : 0, feet: parade?.feet ?? (this.arrive > 0.4 ? [{ x: 0, z: -this.arrive, much: 1 }] : []), open: parade?.open ?? 0, busy: Boolean(parade) && !parade.still, quiet: Boolean(parade?.still) });
    this.frame();
  }

  march(delta) {
    const { parade } = this;
    this.power += (1 - this.power) * Math.min(1, delta * 3);
    this.spin = Math.max(0, this.spin - delta * 1.2);
    const still = parade.still;
    parade.update(delta);
    if (still !== parade.still) this.stirred = true;
    const front = parade.front;
    const trail = front?.mine ? this.now('trail')?.id : front?.trail;
    this.trail.update(delta, front ? trail ?? null : null, (front?.me ?? this.twin).figure.bones);
    this.beam.material.uniforms.uTime.value = this.beat;
  }

  keepShot() {
    const i = this.shoot;
    this.shoot = undefined;
    try {
      pictures()[i] = { of: JSON.stringify(looks()[i]), src: this.portrait() };
      localStorage.setItem(PICTURES, JSON.stringify(shots));
    } catch (error) { console.warn(error); } // da står nummeret der i stedet
    this.stirred = true;
  }

  finish() {
    const { game } = this;
    this.dispose();
    game.quest.finale = null;
    if (game.trip === this.trip) game.endTrip();
    if (!game.inVR) game.camera.rotation.x = this.pitch;
    game.lock();
    this.done();
  }

  dispose() {
    if (this.sign) { this.sign.tag.material.map.dispose(); this.sign.tag.material.dispose(); this.sign = null; }
    if (this.gone) return;
    this.gone = true;
    this.open = false;
    this.clear();
    this.dropPet();
    this.trail.dispose();
    this.leaves?.dispose();
    for (const b of Object.values(this.boards)) b.dispose();
    for (const { mesh } of this.rays) { mesh.removeFromParent(); mesh.geometry.dispose(); mesh.material.dispose(); }
    this.walk.dispose();
    this.show.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
    this.glow.geometry.dispose();
    this.glow.material.dispose();
    this.root.removeFromParent();
    this.people.removeFromParent();
    this.game.renderer.domElement.style.cursor = '';
  }
}
