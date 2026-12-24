// Tek-armbåndet på høyre arm. Evnene er minnekort som settes inn i det.
import * as THREE from 'three';
import { SKILLS } from './evner.js';

const CLOSE = 0.24;       // så nær armbåndet må kortet være for å gå inn, i meter
const SLIDE = 0.45;       // sekunder det tar å gli inn
const CARD = [0.05, 0.075, 0.006];
const IDS = Object.keys(SKILLS);
const up = new THREE.Vector3(0, 1, 0);
const [a, b, c, side] = Array.from({ length: 4 }, () => new THREE.Vector3());
const m = new THREE.Matrix4();

// Lyset i rommet er bakt på forhånd, så skyggene på armbåndet males rett på hjørnene.
function shaded(geometry, dark, bright) {
  const { normal } = geometry.attributes;
  const colours = new Float32Array(normal.count * 3);
  const colour = new THREE.Color();
  for (let i = 0; i < normal.count; i++) {
    colour.set(dark).lerp(new THREE.Color(bright), 0.5 + 0.5 * normal.getZ(i));
    colour.toArray(colours, i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  return geometry;
}

// Et minnekort med avkuttet hjørne og gullkontakter.
function cardPicture(colour) {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 96;
  const pen = canvas.getContext('2d');
  pen.fillStyle = '#10161a';
  pen.fillRect(0, 0, 64, 96);
  pen.fillStyle = colour;
  pen.fillRect(8, 34, 48, 50);
  pen.fillStyle = 'rgba(0, 0, 0, 0.45)';
  for (let i = 0; i < 4; i++) pen.fillRect(14, 42 + i * 10, 36 - ((i * 13) % 20), 4);
  pen.fillStyle = '#c9a44a';
  for (let i = 0; i < 5; i++) pen.fillRect(8 + i * 10, 6, 7, 18);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

export class Bracelet {
  constructor() {
    this.root = new THREE.Group();
    this.metal = new THREE.MeshBasicMaterial({ vertexColors: true });
    this.glow = new THREE.MeshBasicMaterial({ color: 0x3dff9a });
    this.empty = new THREE.MeshBasicMaterial({ color: 0x07100c });
    // Y går langs armen mot hånden, og Z peker ut fra oversiden av armen.
    const add = (geometry, material, x = 0, y = 0, z = 0) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(x, y, z);
      this.root.add(mesh);
      return mesh;
    };
    add(shaded(new THREE.CylinderGeometry(0.052, 0.058, 0.15, 16, 1, true), 0x0c1012, 0x5b666b), this.metal);
    for (const y of [-0.075, 0.075]) add(new THREE.TorusGeometry(y < 0 ? 0.058 : 0.053, 0.004, 6, 20), this.glow, 0, y).rotation.x = Math.PI / 2;
    add(shaded(new THREE.BoxGeometry(0.092, 0.13, 0.03), 0x101517, 0x788389), this.metal, 0, 0, 0.056);
    // Sju spor, ett for hver evne. Kortene står ut av dem.
    this.cards = new Map();
    this.slots = new Map();
    IDS.forEach((id, i) => {
      const x = (i % 4) * 0.0205 - 0.0307 + (i > 3 ? 0.0102 : 0);
      const y = i > 3 ? -0.035 : 0.025;
      this.slots.set(id, add(new THREE.BoxGeometry(0.016, 0.044, 0.004), this.empty, x, y, 0.071));
      const material = new THREE.MeshBasicMaterial({ map: cardPicture(SKILLS[id].colour) });
      const card = new THREE.Mesh(new THREE.BoxGeometry(...CARD), material);
      card.visible = false;
      this.cards.set(id, card);
      this.root.add(new THREE.Mesh(new THREE.BoxGeometry(0.013, 0.038, 0.012), new THREE.MeshBasicMaterial({ color: SKILLS[id].colour })));
      this.root.children.at(-1).position.set(x, y, 0.075);
      this.slots.get(id).userData.plug = this.root.children.at(-1);
    });
    this.loose = new THREE.Group(); // kortene som ikke er satt inn ennå, ute i rommet
    this.loose.add(...this.cards.values());
    this.waiting = []; // navn på evnene du har funnet, men ikke satt inn
    this.slide = 0;
    this.time = 0;
  }

  give(id) { this.waiting.push(id); }

  clear() {
    this.waiting.length = 0;
    this.slide = 0;
  }

  // arm er { from, to, size }: albuen og håndleddet. Svarer med navnet på evnen når et kort er satt inn.
  // Uten hender, som på skjermen, går kortet inn av seg selv.
  update(delta, { arm, hand, camera, skills, visible }) {
    this.time += delta;
    this.root.visible = visible && Boolean(arm);
    for (const card of this.cards.values()) card.visible = false;
    if (arm) {
      a.subVectors(arm.to, arm.from).normalize();
      // Oversiden vender mot øynene, så langt armen tillater det.
      c.copy(camera.position).applyMatrix4(camera.parent?.matrixWorld ?? m.identity()).sub(arm.to);
      c.addScaledVector(a, -c.dot(a)).normalize();
      if (c.lengthSq() < 0.5) c.copy(up);
      side.crossVectors(a, c);
      this.root.quaternion.setFromRotationMatrix(m.makeBasis(side, a, c));
      this.root.position.lerpVectors(arm.from, arm.to, 0.74);
      this.root.scale.setScalar(arm.size);
    }
    for (const [id, slot] of this.slots) {
      const { plug } = slot.userData;
      plug.visible = skills.owned.has(id);
      // Den valgte evnen stikker mest ut. Den som hviler, er mørk.
      plug.scale.z = id === skills.chosen ? 2.2 : 1;
      plug.material.color.set(SKILLS[id].colour).multiplyScalar(skills.ready(id) ? 1 : skills.active(id) ? 0.75 + 0.25 * Math.sin(this.time * 9) : 0.18);
    }
    const id = this.waiting[0];
    if (!id || !visible) return null;
    const card = this.cards.get(id);
    card.visible = true;
    const goal = b.copy(this.root.position);
    if (hand) {
      if (this.slide === 0) {
        card.position.copy(hand.position).addScaledVector(hand.direction, 0.16);
        card.position.y += 0.16; // over klokka på håndleddet
        card.scale.setScalar(1.7);
        if (!arm || card.position.distanceTo(goal) > CLOSE) {
          card.quaternion.copy(camera.quaternion).premultiply(camera.parent.quaternion);
          return null;
        }
      }
    } else if (this.slide === 0) {
      card.position.set(0, -0.05, -0.6).applyMatrix4(camera.matrixWorld);
      card.scale.setScalar(1.7);
    }
    if (!arm) goal.set(0.35, -0.4, -0.7).applyMatrix4(camera.matrixWorld);
    this.slide += delta;
    const t = Math.min(1, this.slide / (hand ? SLIDE : SLIDE * 2.5));
    card.position.lerp(goal, t * t);
    card.scale.setScalar(1.7 - 1.3 * t);
    card.quaternion.setFromRotationMatrix(camera.matrixWorld);
    if (t < 1) return null;
    this.slide = 0;
    this.waiting.shift();
    card.visible = false;
    return id;
  }
}
