// Tavla i lobbyen med nuggetene du har funnet, og kronen du får når du har alle.
import * as THREE from 'three';
import { litMaterial } from '../monstre/figur.js';
import { TOTAL, foundAll, foundIn, hasNugget, nuggetMesh } from './nuggets.js';
import { NUGGETS, isSecret } from './skjult.js';
import * as look from './flater.js';
import { DIM, ON, blank, write } from './teknikk.js';

const [WIDE, HIGH] = [1.7, 1];
const MIDDLE = 0.92;          // høyden midt på tavla. Øynene er 75 cm over gulvet
const DOTS = 500;             // punkter per meter
const GAP = 0.112;            // meter mellom nuggetene
const SMALL = 0.26;           // så store er de på tavla, mot der du fant dem
const LIGHT = [0.42, 0.44, 0.42];
const GOLD = '#ffc53d';
// De hemmelige stedene har ikke noe navn før du har vært der og funnet noe.
const NAMES = { 'martins-kart': 'ROOMS', havet: 'SEA', ruinbyen: 'CITY', oya: 'ISLAND', bum: 'HOUSES', romskip: 'SHIP', tretopp: 'TREETOPS', klosser: 'BLOCKS', lava: 'LAVA' };
const ROWS = Object.keys(NAMES).filter((place) => NUGGETS[place]);

export class NuggetBoard {
  // parent er et sted ved veggen: x er bortover den, og z er ut i rommet.
  constructor(parent) {
    this.root = parent;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(WIDE + 0.08, HIGH + 0.08, 0.05), look.prop('#2b3134', { light: LIGHT, shine: 0.6 }));
    frame.position.set(0, MIDDLE, 0.1);
    const canvas = Object.assign(document.createElement('canvas'), { width: WIDE * DOTS, height: HIGH * DOTS });
    this.pen = canvas.getContext('2d');
    this.map = new THREE.CanvasTexture(canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(WIDE, HIGH), new THREE.MeshBasicMaterial({ map: this.map }));
    screen.position.set(0, MIDDLE, 0.127);
    parent.add(frame, screen);
    this.many = -1;
    this.update(); // ellers er den svart mens du våkner
  }

  // Tegnes på nytt bare når du har funnet noe siden sist.
  update() {
    if (this.many === foundAll()) return;
    this.many = foundAll();
    const { pen, map } = this;
    const { width: w, height: h } = map.image;
    blank(pen, w, h);
    write(pen, 'NUGGETS', 40, 46, 44, GOLD, { weight: 800 });
    write(pen, `${this.many}/${TOTAL}`, w - 40, 46, 44, GOLD, { align: 'right', weight: 800 });
    const found = [];
    ROWS.forEach((place, i) => {
      const secret = isSecret(place);
      const row = secret ? ROWS.slice(0, i).filter(isSecret).length : i;
      const x = secret ? w / 2 + 20 : 40;
      const y = secret ? 134 + row * 128 : 122 + row * 64;
      const known = !secret || foundIn(place);
      write(pen, known ? NAMES[place] : '???', x, y, 34, foundIn(place) ? ON : DIM, { weight: 700 });
      for (let n = 0; n < NUGGETS[place]; n++) {
        const [px, py] = [x + (secret ? 26 : 215) + n * GAP * DOTS, y + (secret ? 54 : 0)];
        if (hasNugget(`${place}-${n}`)) {
          const piece = nuggetMesh().geometry;
          piece.setIndex([...Array(piece.attributes.position.count).keys()]);
          found.push(piece.applyMatrix4(new THREE.Matrix4().makeRotationY(n * 1.7 + i).scale(new THREE.Vector3(SMALL, SMALL, SMALL)).setPosition(px / DOTS - WIDE / 2, MIDDLE + HIGH / 2 - py / DOTS, 0.15)));
        } else {
          pen.fillStyle = '#16241d';
          pen.beginPath();
          pen.arc(px, py, 19, 0, 7);
          pen.fill();
        }
      }
    });
    map.needsUpdate = true;
    if (this.gold) { this.gold.geometry.dispose(); this.root.remove(this.gold); }
    this.gold = null;
    if (!found.length) return;
    this.gold = new THREE.Mesh(look.join(found), nuggetMesh().material);
    this.root.add(this.gold);
  }

  dispose() { this.map.dispose(); }
}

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
