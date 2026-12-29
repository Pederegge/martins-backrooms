// Det du ser før hver bølge i Build to survive: et skilt over hver port med hvem som kommer og hvor mange, og piler som løper innover stien de kommer på.
// Begge deler er borte mens bølgen varer, så det er plass til monstrene.
import * as THREE from 'three';
import { LANES } from './borg.js';
import { air } from './ruinlys.js';
import { PALE, RED, SUN, backdrop, panel, write } from './tavlestil.js';
import { ground } from './villmark.js';

const [WIDE, HIGH] = [512, 256];
const UP = 4.25;                // så høyt henger skiltet, rett over porten
const STEP = 0.5;               // meter mellom hvert punkt i pilene

// Et ansikt per slag, så du kjenner dem igjen når de kommer. Midten er null, og de er omtrent 40 til hver side.
const eyes = (pen, x, y, r) => { pen.fillStyle = '#ff5b42'; for (const s of [-1, 1]) { pen.beginPath(); pen.arc(s * x, y, r, 0, 6.3); pen.fill(); } };
const head = (pen, w, h, colour) => { pen.fillStyle = colour; pen.beginPath(); pen.ellipse(0, 0, w, h, 0, 0, 6.3); pen.fill(); };
export const FACES = {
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
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, (2 * HIGH) / WIDE), new THREE.MeshBasicMaterial({ map, transparent: true, fog: false }));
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
    pen.save();
    pen.beginPath();
    pen.roundRect(10, 10, WIDE - 20, HIGH - 20, 30);
    pen.clip();
    backdrop(pen, WIDE, HIGH, RED);
    pen.restore();
    panel(pen, 10, 10, WIDE - 20, HIGH - 20, { tone: RED, round: 30, edge: 9 });
    const kinds = Object.keys(FACES).filter((k) => list[k]);
    const room = (WIDE - 40) / kinds.length;
    const big = Math.min(1.45, room / 100);
    kinds.forEach((k, i) => {
      pen.save();
      pen.translate(20 + room * (i + 0.5), 112);
      pen.scale(big, big);
      FACES[k](pen);
      pen.restore();
      write(pen, `x${list[k]}`, 20 + room * (i + 0.5), 208, 58, PALE, { align: 'center', weight: 900, room });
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

// Merkene over dem som er langt unna: et rundt skilt med ansiktet på, så du ser hvem som kommer og hvor. Tyven har gull rundt. De blir borte når du er nær.
const [CELL, KINDS] = [128, Object.keys(FACES)];
const [HIDES, SHOWS] = [7, 11];  // meter: nærmere enn det første er merket borte, og lenger unna enn det andre er det helt framme
export class Tokens {
  constructor(group, many) {
    const canvas = Object.assign(document.createElement('canvas'), { width: CELL * KINDS.length, height: CELL * 2 });
    const pen = canvas.getContext('2d');
    KINDS.forEach((k, i) => [RED, SUN].forEach((tone, row) => {
      pen.save();
      pen.translate((i + 0.5) * CELL, (row + 0.5) * CELL - 8);
      pen.beginPath();
      pen.moveTo(-15, 40); pen.lineTo(0, 68); pen.lineTo(15, 40);
      pen.fillStyle = tone;
      pen.fill();
      pen.beginPath();
      pen.arc(0, 0, 50, 0, 6.3);
      pen.fillStyle = '#0d1b26';
      pen.fill();
      pen.lineWidth = 9;
      pen.strokeStyle = tone;
      pen.stroke();
      pen.translate(0, k === 'hornet' || k === 'kjempe' ? 8 : 0);
      const big = { liten: 1.35, vanlig: 1, kryper: 0.92, stor: 0.95 }[k] ?? 0.74;
      pen.scale(big, big);
      FACES[k](pen);
      pen.restore();
    }));
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.place = new THREE.InstancedBufferAttribute(new Float32Array(many * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.look = new THREE.InstancedBufferAttribute(new Float32Array(many * 3), 3).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('place', this.place);
    g.setAttribute('look', this.look);
    g.instanceCount = 0;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { uMap: { value: map } }, transparent: true, depthWrite: false,
      vertexShader: `attribute vec4 place; attribute vec3 look; varying vec2 vAt; varying float vSeen; void main() {
        vAt = vec2((look.x + position.x + 0.5) / ${KINDS.length}.0, (1.0 - look.y + position.y) / 2.0); vSeen = look.z;
        vec4 at = viewMatrix * vec4(place.xyz, 1.0); at.xy += position.xy * place.w; gl_Position = projectionMatrix * at; }`,
      fragmentShader: `uniform sampler2D uMap; varying vec2 vAt; varying float vSeen; void main() {
        vec4 c = texture2D(uMap, vAt); if (c.a * vSeen < 0.03) discard; gl_FragColor = vec4(c.rgb / max(c.a, 0.01), c.a * vSeen); 
        #include <colorspace_fragment>
      }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 11;
    group.add(this.mesh);
  }

  update(foes, eye, time) {
    let n = 0;
    for (const f of foes) {
      if (!f.there) continue;
      const far = Math.hypot(f.x - eye.x, f.z - eye.z);
      const seen = f.loot ? 1 : Math.min(1, (far - HIDES) / (SHOWS - HIDES));
      if (seen <= 0) continue;
      const big = Math.min(2.6, 0.35 + 0.042 * far) * (f.breed.boss ? 1.5 : 1);
      this.place.setXYZW(n, f.x, f.m.root.position.y + 1.95 * f.size + 0.15 + (f.loot ? 0.55 : 0) + 0.06 * big * Math.sin(time * 4 + n), f.z, big);
      this.look.setXYZ(n++, KINDS.indexOf(f.kind), f.loot ? 1 : 0, seen);
    }
    this.mesh.geometry.instanceCount = n;
    this.mesh.visible = n > 0;
    this.place.needsUpdate = this.look.needsUpdate = true;
  }

  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.uniforms.uMap.value.dispose(); this.mesh.material.dispose(); }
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
