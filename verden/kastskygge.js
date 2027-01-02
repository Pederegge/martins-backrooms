// Ekte skygger på sanden i arenaen: armer, bein, horn og haler, fra ilden og fra hver av de to lyskasterne, og contact shadows der noe står.
// Hver figur er en håndfull avrundede pinner, én for hvert bein i skjelettet. De legges flatt ut på sanden slik lyset ser dem, og tegnes én gang i ett bilde
// som sanden leser, se DUNES i flater.js. Det koster ett tegnekall for alle figurene til sammen, og ikke ett per øye.
import * as THREE from 'three';
import { shared } from './flater.js';
import { bakeHearth } from './ildskygger.js';
import { blobs } from '../monstre/bakkeskygge.js';

const SIZE = 1024;
const MANY = 900;       // så mange skygger av bein er det plass til
const FAR = 9;          // lengste skyggen, i meter
const INSIDE = 3.4;     // så langt inne i munnen på masken ilden står, se ildskygger.js
const LOOK = 0.4;       // sekunder mellom hver gang det letes etter nye figurer
const THIN = 0.028;     // bein tynnere enn dette kaster ikke skygge, i meter
const [FLAME, FIRST, , CONTACT] = [0, 1, 2, 3]; // hva skyggen kommer fra: ilden, de to lyskasterne, og himmelen rett over

const [v, a, b, p, q] = Array.from({ length: 5 }, () => new THREE.Vector3());
const m = new THREE.Matrix4();
const shapes = new WeakMap();

// Hvor tykt og langt hvert bein er, målt i punktene som henger på det. Regnes ut én gang for hver form.
function sticks(mesh) {
  const { geometry, skeleton } = mesh;
  if (shapes.has(geometry)) return shapes.get(geometry);
  const { position, skinIndex, skinWeight } = geometry.attributes;
  const step = Math.max(1, Math.floor(position.count / 2500));
  const near = new Map();
  for (let i = 0; i < position.count; i += step) {
    let [most, at] = [0, 0];
    for (let k = 0; k < 4; k++) { const w = skinWeight.getComponent(i, k); if (w > most) [most, at] = [w, skinIndex.getComponent(i, k)]; }
    if (most < 0.34 || !skeleton.boneInverses[at]) continue;
    v.fromBufferAttribute(position, i).applyMatrix4(mesh.bindMatrix).applyMatrix4(skeleton.boneInverses[at]);
    if (!near.has(at)) near.set(at, { n: 0, box: new THREE.Box3() });
    const one = near.get(at);
    one.n++; one.box.expandByPoint(v);
  }
  const list = [];
  for (const [bone, { n, box }] of near) {
    if (n < 6) continue;
    const size = box.getSize(new THREE.Vector3()).toArray(), middle = box.getCenter(new THREE.Vector3());
    const long = size.indexOf(Math.max(...size)), [s, t] = size.filter((_, i) => i !== long);
    const thick = 0.2 * (s + t), half = Math.max(0, size[long] / 2 - thick * 0.35);
    const end = new THREE.Vector3().setComponent(long, half);
    list.push({ name: skeleton.bones[bone].name, thick, a: middle.clone().sub(end), b: middle.clone().add(end) });
  }
  shapes.set(geometry, list);
  return list;
}

const shown = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };

export class CastShadows {
  // bowls er ildfatene og lamps lyskasterne. still er det som alltid står der: { x, z, high, thick }. fires er det som speiler seg i vannet, se water() i flater.js.
  constructor(middle, wide, bowls, lamps, still, fires) {
    this.blocks = [...still.map(({ x, z, high, thick }) => ({ x, z, r: thick, high })), ...bowls.map(({ x, z, y }) => ({ x, z, r: 0.34, high: y - 0.3 }))];
    Object.assign(this, { middle, wide, bowls, lamps, still, figures: [], wait: 0, n: 0 });
    this.target = new THREE.WebGLRenderTarget(SIZE, SIZE, { depthBuffer: false });
    this.camera = new THREE.Camera();
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    for (const name of ['ends', 'form', 'much']) g.setAttribute(name, this[name] = new THREE.InstancedBufferAttribute(new Float32Array(MANY * 4), 4).setUsage(THREE.DynamicDrawUsage));
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true,
      blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      uniforms: { uAt: { value: new THREE.Vector3(middle, middle, 2 / wide) } },
      vertexShader: /* glsl */`
        attribute vec4 ends; // de to endene på sanden
        attribute vec4 form; // hvor bred skyggen er i hver ende, og hvor myk
        attribute vec4 much; // hvor mørk i hver ende, og hvilket lys
        uniform vec3 uAt;
        varying vec2 vAt; flat varying vec2 vLong; flat varying vec4 vForm; flat varying vec3 vMuch;
        void main() {
          vec2 way = ends.zw - ends.xy; float far = length(way); way = far > 1e-3 ? way / far : vec2(1.0, 0.0);
          float out_ = max(form.x + form.z, form.y + form.w);
          vAt = vec2(position.x > 0.0 ? far + out_ : -out_, position.y * out_);
          vLong = vec2(far, 1.0 / max(far * far, 1e-4)); vForm = form; vMuch = much.xyz;
          gl_Position = vec4((ends.xy + way * vAt.x + vec2(-way.y, way.x) * vAt.y - uAt.xy) * uAt.z, 0.0, 1.0);
        }`,
      fragmentShader: /* glsl */`
        varying vec2 vAt; flat varying vec2 vLong; flat varying vec4 vForm; flat varying vec3 vMuch;
        void main() {
          float h = clamp(vAt.x * vLong.x * vLong.y, 0.0, 1.0);
          float wide = mix(vForm.x, vForm.y, h), soft = mix(vForm.z, vForm.w, h);
          float dark = mix(vMuch.x, vMuch.y, h) * (1.0 - smoothstep(wide - soft, wide + soft, length(vec2(vAt.x - h * vLong.x, vAt.y))));
          vec4 which = vec4(equal(vec4(vMuch.z), vec4(0.0, 1.0, 2.0, 3.0)));
          gl_FragColor = which * dark;
        }`,
    }));
    this.mesh.frustumCulled = false;
    shared.uCast.value = this.target.texture;
    fires.forEach((f, i) => shared.uFires.value[i].set(f.x, f.y, f.z, f.w));
  }

  // Tønnene med ild på sanden lyser også, og de står lavt, så skyggene blir lange.
  light(x, z) { this.bowls = [...this.bowls, { x, y: 1.75, z, low: true }]; }

  // Alle med skjelett som er i rommet: monstre, venner, andre spillere og din egen kropp.
  find(scene) {
    const all = new Map();
    scene.traverse((o) => {
      if (!o.isSkinnedMesh || !o.skeleton?.bones.length || o.geometry.isInstancedBufferGeometry) return;
      const list = sticks(o);
      if (!list.length) return;
      let root = o.skeleton.bones[0];
      while (root.parent?.isBone) root = root.parent;
      const names = all.get(root) ?? all.set(root, new Map()).get(root);
      for (const s of list) {
        const old = names.get(s.name);
        if (!old || old.s.thick < s.thick) names.set(s.name, { s, mesh: o, bone: o.skeleton.bones.find((x) => x.name === s.name) });
      }
    });
    this.figures = [...all.values()].map((names) => [...names.values()]);
  }

  put(ax, az, bx, bz, ra, rb, sa, sb, da, db, which) {
    if (this.n >= MANY || Math.max(da, db) < 0.02) return;
    const i = 4 * this.n++;
    this.ends.array.set([ax, az, bx, bz], i);
    this.form.array.set([ra, rb, sa, sb], i);
    this.much.array.set([da, db, which, 0], i);
  }

  // En pinne fra a til b. from er lyset, strong hvor mørk skyggen er ved foten, og big hvor stort lyset er, så skyggen blir mykere jo høyere opp det er som skygger.
  cast(from, thick, strong, big, which) {
    let [lx, lz, la, lb, ra, rb, sa, sb] = [0, 0, 0, 0, 0, 0, 0, 0];
    const end = (e, out) => {
      const h = Math.max(0, e.y), t = Math.min(from.y / Math.max(from.y - h, 0.3), 6);
      let [x, z] = [from.x + (e.x - from.x) * t, from.z + (e.z - from.z) * t];
      const long = Math.hypot(x - e.x, z - e.z), cut = long > FAR ? FAR / long : 1;
      x = e.x + (x - e.x) * cut; z = e.z + (z - e.z) * cut;
      const off = Math.min(long, FAR);
      out.set(x, off, z);
      const soft = 0.03 + big * off;
      return [thick * Math.min(t, 1.8), Math.min(soft, 0.5), strong * (1 - 0.75 * off / FAR) * Math.min(1, thick * 2.2 / soft + 0.15)];
    };
    [ra, sa, la] = end(a, p); [rb, sb, lb] = end(b, q);
    this.put(p.x, p.z, q.x, q.z, ra, rb, sa, sb, la, lb, which);
  }

  // steady er for det som alltid står der. Skyggene det kaster fra ilden, er regnet ut på forhånd, se ildskygger.js.
  stick(thick, steady = false) {
    if (Math.max(a.y, b.y) < -0.05 || a.y > 6) return; // nede i sanden, eller høyt oppe
    const [x, z] = [(a.x + b.x) / 2, (a.z + b.z) / 2];
    // De to ildene som lyser mest her. Midt på sanden er det like langt til alle, og da er skyggene svake.
    let all = 0.055, [one, two, w1, w2] = [null, null, 0, 0];
    for (const f of this.bowls) {
      const d2 = (f.x - x) ** 2 + (f.z - z) ** 2 + f.y * f.y, w = (f.low ? 2.2 : 1) * Math.max(0, 1 - Math.sqrt(d2) / 22) ** 2 / (d2 * 0.6 + 3); // tønnene lyser lengst ut over sanden
      all += w;
      if (w > w1) { [two, w2] = [one, w1]; [one, w1] = [f, w]; } else if (w > w2) [two, w2] = [f, w];
    }
    if (one && !steady) this.cast(one, thick, Math.min(0.92, 3.1 * w1 / all), 0.045, FLAME);
    if (two && !steady) this.cast(two, thick, Math.min(0.75, 2.6 * w2 / all), 0.045, FLAME);
    // Ilden i munnen på masken. Den som står i lyset derfra, får en lang skygge ut på sanden.
    const { mouth } = this;
    if (mouth && !steady) {
      const [dx, dz] = [x - mouth.x, z - mouth.z], front = -(dx * mouth.out.x + dz * mouth.out.z), side = Math.abs(dx * mouth.out.z - dz * mouth.out.x);
      if (front > -1 && side < mouth.half * (front + INSIDE) / INSIDE) this.cast({ x: mouth.x + mouth.out.x * INSIDE, y: 1.9, z: mouth.z + mouth.out.z * INSIDE }, thick, 0.95 * Math.max(0, 1 - front / 24), 0.03, FLAME);
    }
    this.lamps.forEach((l, i) => { if (Math.hypot(l.at.x - x, l.at.z - z) < l.wide * 1.9) this.cast(l, thick, 0.94, 0.018, FIRST + i); });
    // Contact shadow: mørkest der noe tar i sanden, og en videre, mykere skygge under kroppen.
    const near = (e) => Math.max(0, 1 - Math.max(0, e.y - thick * 0.6) / 1.15) ** 1.5, wide = (e) => 0.12 + 0.28 * Math.max(0, e.y), r = thick * 1.2 + 0.11;
    this.put(a.x, a.z, b.x, b.z, r, r, wide(a), wide(b), near(a), near(b), CONTACT);
  }

  update(delta, game) {
    const on = shared.uRich.value;
    blobs.seen = 1 - on;
    if (on <= 0) return;
    this.hearth ??= bakeHearth(game.renderer, this.middle, this.wide, this.bowls.map((f) => (f.low ? f : { ...f, y: f.y + 0.45 })), this.blocks, this.mouth);
    if ((this.wait -= delta) <= 0) { this.wait = LOOK; this.find(game.scene); }
    this.n = 0;
    for (const { x, z, high, thick } of this.still) { a.set(x, 0, z); b.set(x, high, z); this.stick(thick, true); }
    for (const figure of this.figures) {
      for (const { s, mesh, bone } of figure) {
        if (!bone || !shown(mesh)) continue;
        m.copy(bone.matrixWorld);
        const e = m.elements, size = Math.hypot(e[0], e[1], e[2]); // et bein som er krympet bort, har ingen skygge
        if (s.thick * size < THIN) continue;
        a.copy(s.a).applyMatrix4(m); b.copy(s.b).applyMatrix4(m);
        this.stick(s.thick * size);
      }
    }
    // Hodet ditt er ikke med i din egen kropp, for du ser ut av det.
    const { head } = game;
    a.set(head.x, head.y - 0.02, head.z); b.set(head.x, head.y + 0.08, head.z);
    this.stick(0.12);
    this.render(game.renderer);
  }

  render(renderer) {
    for (const x of [this.ends, this.form, this.much]) { x.clearUpdateRanges(); x.addUpdateRange(0, this.n * 4); x.needsUpdate = true; }
    this.mesh.geometry.instanceCount = this.n;
    const { autoClear } = renderer, { enabled } = renderer.xr;
    const before = renderer.getRenderTarget(), colour = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha();
    renderer.xr.enabled = false;
    renderer.autoClear = false;
    renderer.setRenderTarget(this.target);
    renderer.setClearColor(0x000000, 0);
    renderer.clear(true, false, false);
    renderer.setClearColor(colour, alpha);
    if (this.n) renderer.render(this.mesh, this.camera);
    renderer.setRenderTarget(before);
    renderer.autoClear = autoClear;
    renderer.xr.enabled = enabled;
  }

  dispose() {
    blobs.seen = 1;
    shared.uMoonlight.value.w = shared.uBlaze.value.w = 0;
    this.target.dispose();
    this.hearth?.dispose();
    if (shared.uHearth.value === this.hearth?.texture) shared.uHearth.value = null;
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    for (const f of shared.uFires.value) f.w = 0;
    if (shared.uCast.value === this.target.texture) shared.uCast.value = null;
  }
}
