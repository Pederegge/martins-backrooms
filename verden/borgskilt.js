// Det du ser før hver bølge i Build to survive: et skilt over hver port med hvem som kommer og hvor mange, og piler som løper innover stien de kommer på.
// Begge deler er borte mens bølgen varer, så det er plass til monstrene.
import * as THREE from 'three';
import { LANES } from './borg.js';
import { air } from './ruinlys.js';
import { ground } from './villmark.js';

const [WIDE, HIGH] = [512, 256];
const UP = 4.25;                // så høyt henger skiltet, rett over porten
const STEP = 0.5;               // meter mellom hvert punkt i pilene
const INK = '#2a1508';

// Et ansikt per slag, så du kjenner dem igjen når de kommer. Midten er null, og de er omtrent 40 til hver side.
const eyes = (pen, x, y, r) => { pen.fillStyle = '#ff5b42'; for (const s of [-1, 1]) { pen.beginPath(); pen.arc(s * x, y, r, 0, 6.3); pen.fill(); } };
const head = (pen, w, h, colour) => { pen.fillStyle = colour; pen.beginPath(); pen.ellipse(0, 0, w, h, 0, 0, 6.3); pen.fill(); };
const FACES = {
  liten(pen) { head(pen, 21, 24, '#c9d4da'); eyes(pen, 8, -3, 5); },
  vanlig(pen) { head(pen, 28, 36, '#aebcc6'); eyes(pen, 11, -6, 6); },
  kryper(pen) { pen.strokeStyle = '#9fd18a'; pen.lineWidth = 8; for (const s of [-1, 1]) for (const y of [-4, 14]) { pen.beginPath(); pen.moveTo(0, y); pen.lineTo(s * 36, y - 16); pen.lineTo(s * 44, y + 16); pen.stroke(); } head(pen, 25, 23, '#9fd18a'); eyes(pen, 10, -3, 5); },
  stor(pen) { head(pen, 42, 40, '#c8a27c'); eyes(pen, 15, -9, 6); },
  hornet(pen) { pen.fillStyle = '#fff1cf'; for (const s of [-1, 1]) { pen.beginPath(); pen.moveTo(s * 10, -24); pen.quadraticCurveTo(s * 40, -26, s * 42, -56); pen.quadraticCurveTo(s * 16, -48, s * 2, -30); pen.fill(); } head(pen, 31, 36, '#d18a8a'); eyes(pen, 12, -6, 6); },
  kjempe(pen) { head(pen, 46, 46, '#b98be0'); pen.fillStyle = '#ffd23c'; pen.beginPath(); [[-36, -34], [-40, -66], [-18, -50], [0, -72], [18, -50], [40, -66], [36, -34]].forEach(([x, y]) => pen.lineTo(x, y)); pen.fill(); eyes(pen, 17, -8, 8); },
};

export class Warnings {
  constructor(group) {
    this.group = group;
    this.shown = 0;
    this.boards = LANES.map((lane) => {
      const canvas = Object.assign(document.createElement('canvas'), { width: WIDE, height: HIGH });
      const map = new THREE.CanvasTexture(canvas);
      map.colorSpace = THREE.SRGBColorSpace;
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2.6, (2.6 * HIGH) / WIDE), new THREE.MeshBasicMaterial({ map, transparent: true, fog: false }));
      const { x, z } = lane.at(lane.gate);
      mesh.position.set(x, ground.at(x, z) + UP, z);
      mesh.visible = false;
      group.add(mesh);
      return { mesh, map, pen: canvas.getContext('2d') };
    });
    this.trail = arrows();
    group.add(this.trail);
  }

  // counts er hvor mange det kommer av hvert slag på hver av stiene, eller null der ingen kommer.
  tell(counts) {
    this.counts = counts;
    counts.forEach((list, i) => { if (list) this.draw(this.boards[i], list); });
    this.trail.material.uniforms.uOn.value.fromArray(counts.map((c) => (c ? 1 : 0)));
  }

  draw({ pen, map }, list) {
    pen.clearRect(0, 0, WIDE, HIGH);
    pen.beginPath();
    pen.roundRect(8, 8, WIDE - 16, HIGH - 16, 34);
    pen.fillStyle = '#7a4a26';
    pen.fill();
    pen.lineWidth = 10;
    pen.strokeStyle = '#ffcf5a';
    pen.stroke();
    const kinds = Object.keys(FACES).filter((k) => list[k]);
    const room = (WIDE - 40) / kinds.length;
    const big = Math.min(1.45, room / 100);
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    kinds.forEach((k, i) => {
      pen.save();
      pen.translate(20 + room * (i + 0.5), 112);
      pen.scale(big, big);
      FACES[k](pen);
      pen.restore();
      pen.font = '900 58px ui-rounded, system-ui, sans-serif';
      pen.lineWidth = 12;
      pen.lineJoin = 'round';
      pen.strokeStyle = INK;
      pen.strokeText(`x${list[k]}`, 20 + room * (i + 0.5), 206, room);
      pen.fillStyle = '#fff1cf';
      pen.fillText(`x${list[k]}`, 20 + room * (i + 0.5), 206, room);
    });
    map.needsUpdate = true;
  }

  update(delta, on, eye) {
    this.shown = Math.min(1, Math.max(0, this.shown + (on ? delta : -delta) * 2.5));
    this.trail.visible = this.shown > 0;
    this.trail.material.uniforms.uMuch.value = this.shown;
    this.boards.forEach(({ mesh }, i) => {
      mesh.visible = this.shown > 0 && Boolean(this.counts?.[i]);
      if (!mesh.visible) return;
      mesh.scale.setScalar(this.shown);
      mesh.rotation.y = Math.atan2(eye.x - mesh.position.x, eye.z - mesh.position.z);
    });
  }

  dispose() {
    for (const { mesh, map } of this.boards) { mesh.removeFromParent(); mesh.geometry.dispose(); mesh.material.dispose(); map.dispose(); }
    this.trail.removeFromParent();
    this.trail.geometry.dispose();
    this.trail.material.dispose();
  }
}

// Pilene på bakken, for alle stiene i ett.
function arrows() {
  const [place, way, lane, index] = [[], [], [], []];
  LANES.forEach((l, n) => {
    const from = place.length / 3;
    const steps = Math.floor((l.long - 2.4) / STEP);
    for (let i = 0; i <= steps; i++) {
      const s = 2 + i * STEP;
      const { x, z, dx, dz } = l.at(s);
      for (const side of [-1, 1]) {
        const [a, b] = [x - dz * 0.42 * side, z + dx * 0.42 * side];
        place.push(a, ground.at(a, b) + 0.2, b);
        way.push(side, s);
        lane.push(n === 0 ? 1 : 0, n === 1 ? 1 : 0, n === 2 ? 1 : 0);
      }
      const k = from + i * 2;
      if (i < steps) index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(place, 3));
  g.setAttribute('way', new THREE.Float32BufferAttribute(way, 2));
  g.setAttribute('lane', new THREE.Float32BufferAttribute(lane, 3));
  g.setIndex(index);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { uTime: air.uTime, uMuch: { value: 0 }, uOn: { value: new THREE.Vector3() } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'attribute vec2 way; attribute vec3 lane; uniform vec3 uOn; varying vec2 vWay; varying float vOn; void main() { vWay = way; vOn = dot(lane, uOn); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTime, uMuch; varying vec2 vWay; varying float vOn; void main() {
      float at = fract(vWay.y / 1.9 + uTime * 0.7 - abs(vWay.x) * 0.24);
      float a = smoothstep(0.0, 0.05, at) * smoothstep(0.3, 0.24, at) * smoothstep(1.0, 0.86, abs(vWay.x)) * vOn * uMuch;
      if (a < 0.02) discard;
      gl_FragColor = vec4(vec3(1.0, 0.36, 0.14), a * 0.8); }`,
  }));
  mesh.renderOrder = 3;
  mesh.visible = false;
  return mesh;
}
