// Gule håndavtrykk på det man kan klatre på: stammer, kanter, stiger og vegger. De er like på alle baner.
// Er marks på banen 0, som i den store jungelen, er det ingen. Er det et annet tall, er det bare de så mange nærmeste, helt inntil deg.
// Bare det som er nær deg, har dem, og de tones inn, så skogen ikke blir full av dem. Alt er ett tegnekall.
import * as THREE from 'three';
import { CELL } from './bane.js';
import { canvasTexture } from './kosmos.js';
import { Terrain } from './terreng.js';

const NEAR = 9;                // så langt unna letes det, i meter
const MOST = 72;               // flest avtrykk på en gang
const AGAIN = 0.45;            // sekunder mellom hver gang det letes
const BESIDE = 4;              // og så langt unna der det bare skal være noen få
const APART = 2.8;             // så langt er det mellom to på en kant eller en vegg
const HIGH = 1.25;             // så høyt over bakken er de på en stamme
const LOWEST = 1;              // lavere kanter enn dette går du bare opp på
const NONE = [];

const roll = (a, b, c = 0) => { const s = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453; return s - Math.floor(s); };

// Et avtrykk av en apehånd, malt med tykk maling: håndflaten, fire fingre og en tommel som står langt ut.
function print() {
  const { pen, map } = canvasTexture(128, 128);
  pen.clearRect(0, 0, 128, 128);
  pen.strokeStyle = pen.fillStyle = '#ffffff';
  pen.lineCap = 'round';
  pen.beginPath();
  pen.ellipse(62, 84, 25, 23, 0, 0, 7);
  pen.fill();
  for (const [x0, y0, x1, y1, w] of [[44, 68, 32, 32, 13], [57, 62, 52, 16, 14], [71, 62, 75, 18, 14], [83, 70, 97, 37, 12], [42, 92, 15, 78, 14]]) {
    pen.lineWidth = w;
    pen.beginPath();
    pen.moveTo(x0, y0);
    pen.lineTo(x1, y1);
    pen.stroke();
  }
  pen.globalCompositeOperation = 'destination-out'; // der malingen ikke tok
  for (let i = 0; i < 26; i++) { pen.globalAlpha = 0.35 + 0.5 * roll(i, 1); pen.beginPath(); pen.ellipse(128 * roll(i, 2), 128 * roll(i, 3), 1.5 + 4 * roll(i, 4), 0.8 + 1.6 * roll(i, 5), 3 * roll(i, 6), 0, 7); pen.fill(); }
  map.needsUpdate = true;
  return map;
}

export class ClimbMarks {
  constructor(game) {
    this.game = game;
    this.wait = 0;
    const g = new THREE.InstancedBufferGeometry();
    const flat = new THREE.PlaneGeometry(1, 1, 5, 1);
    g.index = flat.index;
    g.setAttribute('position', flat.attributes.position);
    g.setAttribute('uv', flat.attributes.uv);
    this.place = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4); // x, y, z og veien ut
    this.form = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 3), 3);  // bredden på stammen, skjevheten og hvilken hånd
    g.setAttribute('place', this.place);
    g.setAttribute('form', this.form);
    g.instanceCount = 0;
    this.lit = { value: 0 };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { uMap: { value: print() }, uLit: this.lit, uHead: { value: new THREE.Vector3() } }, transparent: true, depthWrite: false,
      vertexShader: `attribute vec4 place; attribute vec3 form; uniform vec3 uHead; varying vec2 vUv; varying float vFar;
        void main() {
          vUv = vec2(form.z > 0.0 ? uv.x : 1.0 - uv.x, uv.y);
          vec2 p = position.xy * 0.3;
          p = mat2(cos(form.y), sin(form.y), -sin(form.y), cos(form.y)) * p;
          float a = place.w;
          vec3 at = place.xyz + vec3(0.0, p.y, 0.0);
          if (form.x > 0.0) { a += p.x / form.x; at.xz += vec2(sin(a), cos(a)) * form.x; }
          else at.xz += vec2(cos(a), -sin(a)) * p.x + vec2(sin(a), cos(a)) * 0.02;
          vFar = distance(uHead, place.xyz);
          vec4 v = viewMatrix * vec4(at, 1.0);
          gl_Position = projectionMatrix * v;
          vec4 near = projectionMatrix * (v + vec4(normalize(-v.xyz) * min(0.16, -v.z * 0.3), 0.0)); // barken er ujevn, så merket trekkes litt fram
          gl_Position.z = near.z / near.w * gl_Position.w;
        }`,
      fragmentShader: `uniform sampler2D uMap; uniform float uLit; varying vec2 vUv; varying float vFar;
        void main() {
          float a = texture2D(uMap, vUv).a * smoothstep(8.0, 5.5, vFar);
          if (a < 0.02) discard;
          gl_FragColor = vec4(vec3(1.0, 0.6, 0.02) * (0.72 + 0.6 * uLit), a * 0.92);
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 3;
    this.mesh.name = 'klatremerker';
    game.scene.add(this.mesh);
  }

  // glow er fra 0 til 1: lyser de ekstra, fordi du skal lære det nå?
  update(delta, on, glow = 0) {
    const { game, mesh } = this;
    this.wait -= delta;
    this.lit.value = glow * (0.5 + 0.5 * Math.sin(performance.now() * 0.005));
    if (on && (this.wait <= 0 || this.bane !== game.bane)) { this.wait = AGAIN; this.bane = game.bane; this.fill(this.find(game.bane, game.head)); }
    mesh.visible = on && mesh.geometry.instanceCount > 0;
    mesh.material.uniforms.uHead.value.copy(game.head);
  }

  fill(list) {
    const n = Math.min(MOST, list.length);
    for (let i = 0; i < n; i++) {
      const m = list[i];
      this.place.setXYZW(i, m.x, m.y, m.z, m.a);
      this.form.setXYZ(i, m.r ?? 0, m.lean, m.hand);
    }
    this.mesh.geometry.instanceCount = n;
    this.place.needsUpdate = this.form.needsUpdate = true;
  }

  find(bane, head) {
    if (bane.marks !== undefined) return bane.marks ? this.edges(bane, head, (x, z) => (bane.earthAt ?? bane.earth)?.call(bane, x, z) ?? 0).filter((m) => m.far < BESIDE).slice(0, bane.marks) : NONE;
    const out = [];
    const land = (x, z) => (bane.earthAt ?? bane.earth)?.call(bane, x, z) ?? 0;
    for (const t of bane.trunksNear?.(head.x, head.z, NEAR) ?? bane.trunks ?? NONE) {
      const far = Math.hypot(t.x - head.x, t.z - head.z) - t.r;
      if (t.log || t.bounce || far > NEAR) continue;
      const low = Math.max(land(t.x, t.z), t.low ?? -Infinity);
      if (t.top - low < LOWEST) continue;
      // Avtrykk rundt stammen, i trinn oppover, så du ser ett samme hvor du kommer fra. Er den høy, er det flere der du er på vei opp.
      const steps = [HIGH, ...(head.y - low > 2.2 ? [Math.round((head.y - low) / 1.1) * 1.1 + 0.4] : [])];
      const many = t.prints ?? 4; // stammen du lærer på, har flere
      steps.forEach((up, k) => { for (let i = 0; i < many; i++) {
        const y = low + Math.min(up - 0.2 + 0.2 * (i % 5), t.top - low - 0.2);
        out.push({ x: t.x, y, z: t.z, r: t.r + 0.01, a: 6.283 * (i * (many > 4 ? 0.382 : 0.25) + roll(t.x, t.z, k)), lean: 0.5 * (roll(t.x, t.z, i + 4) - 0.5), hand: i % 2 ? 1 : -1, far });
      } });
    }
    out.sort((a, b) => a.far - b.far);
    return [...out.slice(0, MOST - 24), ...this.edges(bane, head, land)];
  }

  // Kantene og veggene. De velges etter hvor de står og ikke etter hvor du er, så de ikke flytter seg mens du ser på.
  edges(bane, head, land) {
    const all = [];
    const add = (x, y, z, a) => {
      const far = Math.hypot(x - head.x, z - head.z);
      if (far < NEAR && Math.abs(y - head.y) < 4.5) all.push({ x, y, z, a, far, lean: 0.4 * (roll(x, z, 2) - 0.5), hand: roll(x, z, 3) > 0.5 ? 1 : -1, first: roll(x, z, y) });
    };
    const along = (ax, az, bx, bz, each) => { const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 3)); for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; each(ax + (bx - ax) * t, az + (bz - az) * t); } };
    for (const r of bane.rims ?? NONE) add(r.x, r.y, r.z, r.a); // banen kan si selv hvor det er noe å ta tak i
    const { pieces, walls } = this.around(bane, head);
    for (const p of pieces) {
      if (p.gone || p.slick || p.x0 > head.x + NEAR || p.x1 < head.x - NEAR || p.z0 > head.z + NEAR || p.z1 < head.z - NEAR) continue;
      for (const [ax, az, bx, bz, a] of [[p.x0, p.z0, p.x1, p.z0, Math.PI], [p.x0, p.z1, p.x1, p.z1, 0], [p.x0, p.z0, p.x0, p.z1, -Math.PI / 2], [p.x1, p.z0, p.x1, p.z1, Math.PI / 2]]) {
        along(ax, az, bx, bz, (x, z) => {
          const h = Terrain.heightOf(p, x, z);
          const [ox, oz] = [x + Math.sin(a) * 0.3, z + Math.cos(a) * 0.3];
          if (h - land(ox, oz) < LOWEST) return;
          if (pieces.some((q) => q !== p && !q.gone && ox > q.x0 && ox < q.x1 && oz > q.z0 && oz < q.z1 && Terrain.heightOf(q, ox, oz) > h - LOWEST && Terrain.heightOf(q, ox, oz) < h + 2)) return;
          add(x, h - (p.solid ? 0.3 : 0.14), z, a);
        });
      }
    }
    for (const w of walls) {
      const [ax, az, bx, bz, lo, hi, thick] = w;
      if (w.slick || hi - lo < 1.4) continue;
      const a = Math.atan2(bz - az, -(bx - ax)); // vinkelrett på veggen, og så den siden du er på
      along(ax, az, bx, bz, (x, z) => {
        const out = (head.x - x) * Math.sin(a) + (head.z - z) * Math.cos(a) > 0 ? a : a + Math.PI;
        const y = Math.max(lo, land(x, z)) + 1.35;
        if (y < hi - 0.1) add(x + Math.sin(out) * thick, y, z + Math.cos(out) * thick, out);
      });
    }
    all.sort((a, b) => a.first - b.first);
    const kept = [];
    for (const m of all) if (!kept.some((k) => Math.hypot(k.x - m.x, k.z - m.z, k.y - m.y) < APART)) kept.push(m);
    return kept.sort((a, b) => a.far - b.far).slice(0, 24);
  }

  // Det som finnes av dekk og vegger rundt deg. Hvert slags kart har sin egen måte å ordne dem på.
  around(bane, head) {
    const [pieces, walls] = [new Set(), new Set()];
    const each = (then) => { for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) then(head.x + i * CELL, head.z + j * CELL); };
    if (bane.close) each((x, z) => {
      const near = bane.close(x, z);
      for (const p of near?.pieces ?? NONE) pieces.add(p);
      for (const w of near?.panels ?? NONE) if (!w.leaf) walls.add(Object.assign([w.ax, w.az, w.bx, w.bz, w.lo, w.hi, 0.07], { slick: false }));
    });
    else if (bane.holdAt) {
      if (bane.climb) for (const p of bane.pieces) pieces.add(p);
      if (bane.grid) each((x, z) => { if (x > 0 && z > 0) for (const w of bane.near('walls', x, z)) if (w.length < 8) walls.add(w); });
    }
    return { pieces: [...pieces], walls: [...walls].map((w) => (w[6] === undefined ? Object.assign([...w.slice(0, 6), 0.2], { slick: w.slick }) : w)) };
  }
}
