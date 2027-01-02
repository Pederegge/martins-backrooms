// Mange ting som står stille og har samme materiale, tegnet i ett kall. For brillene er det kallene som koster, og alt tegnes en gang for hvert øye.
// Formene legges etter hverandre i én stor, der de står i rommet, og for hvert øye sies det hvilke deler av den som skal tegnes. Tingene selv står der de sto:
// den som skjuler dem, skjærer i dem eller tar dem bort, gjør det som før, og det gjelder her også. Flyttes en ting, eller får den ny form, tegner den seg selv igjen.
import * as THREE from 'three';

const LEAST = 3;         // færre like ting enn dette er ikke verdt det
const RUNS = 200;        // og så mange strekk av en stor form tegnes hver for seg, se runs i skjerming.js. Er det flere, tegnes alt fra det første til det siste
const STEP = 1;          // meter du må gå før rekkefølgen regnes om. Det nærmeste tegnes først, så det bak slipper
const AWAY = new THREE.Sphere(new THREE.Vector3(0, -1e7, 0), 0); // en kule ingen kan se
const STILL = new THREE.Matrix4();
const { onBeforeRender: PLAIN } = THREE.Object3D.prototype;
const frustum = new THREE.Frustum();
const pair = new THREE.FrustumArray(); // begge øynene, når de tegnes i ett (?multiview)
const view = new THREE.Matrix4();
const turn = new THREE.Matrix3();
const spot = new THREE.Vector3();
const eye = new THREE.Vector3();

const shapeOf = ({ attributes }) => Object.keys(attributes).sort().map((k) => `${k}${attributes[k].itemSize}${attributes[k].normalized}${attributes[k].array.constructor.name}`).join();

// Et kast av tallene i a gjennom m, for det som ikke står der det er laget.
function placed(a, m, normal) {
  const out = new a.array.constructor(a.count * 3);
  for (let i = 0; i < a.count; i++) {
    spot.fromBufferAttribute(a, i);
    if (normal) spot.applyMatrix3(m).normalize(); else spot.applyMatrix4(m);
    spot.toArray(out, i * 3);
  }
  return out;
}

// three.js sine egne materialer slår opp hvor hver del står. Her står alle der de skal, så alle får det samme svaret.
function lookup(many) {
  const where = new THREE.DataTexture(new Float32Array(STILL.elements), 4, 1, THREE.RGBAFormat, THREE.FloatType);
  const which = new THREE.DataTexture(new Uint32Array(many), many, 1, THREE.RedIntegerFormat, THREE.UnsignedIntType);
  where.needsUpdate = which.needsUpdate = true;
  return [where, which];
}

// Bare det som har én form. Spillets egne flater kan ha mønster som følger formen, så de må stå der de er laget.
function fits(o) {
  const { geometry: g, material: m } = o;
  return o.isMesh && !o.isSkinnedMesh && !o.isInstancedMesh && !o.isBatchedMesh && o.frustumCulled && !o.userData.within && o.boundingSphere === undefined && o.onBeforeRender === PLAIN
    && (o.matrixWorld.equals(STILL) ? m.isShaderMaterial || m.isMeshBasicMaterial : m.isMeshBasicMaterial && !m.transparent && o.matrixWorld.determinant() > 0 && ['position', 'normal'].every((k) => !g.attributes[k] || g.attributes[k].array instanceof Float32Array))
    && !m.vertexShader?.includes('batching') && (!m.transparent || m.polygonOffset) // rekkefølgen på det gjennomsiktige synes, bortsett fra det som ligger klistret oppå noe
    && !g.isInstancedBufferGeometry && !g.groups.length && !Object.keys(g.morphAttributes).length && g.attributes.position?.count > 0
    && Object.values(g.attributes).every((a) => a.isBufferAttribute && a.usage === THREE.StaticDrawUsage);
}

class Together extends THREE.Mesh {
  constructor(list, xr) {
    const [{ geometry: first, material, renderOrder }] = list;
    const whole = new THREE.BufferGeometry();
    const points = list.reduce((n, { geometry: { attributes: { position } } }) => n + position.count, 0);
    const corners = list.reduce((n, { geometry: { index, attributes: { position } } }) => n + (index ?? position).count, 0);
    for (const [name, { itemSize, normalized, array }] of Object.entries(first.attributes)) {
      const all = new array.constructor(points * itemSize);
      let at = 0;
      for (const { matrixWorld: m, geometry: { attributes: { [name]: a } } } of list) {
        const moved = (name === 'position' || name === 'normal') && !m.equals(STILL);
        all.set(moved ? placed(a, name === 'normal' ? turn.getNormalMatrix(m) : m, name === 'normal') : a.array.subarray(0, a.count * itemSize), at);
        at += a.count * itemSize;
      }
      whole.setAttribute(name, new THREE.BufferAttribute(all, itemSize, normalized));
    }
    // Mønsteret i stoffet og treverket følger tingen, ikke rommet, se litMaterial i figur.js.
    if (material.userData.glow) for (const [name, from] of [['spot', 'position'], ['along', 'normal']]) {
      const all = new Float32Array(points * 3);
      let at = 0;
      for (const { geometry: { attributes: { [from]: a } } } of list) { if (a) all.set(a.array.subarray(0, a.count * 3), at); at += points && 3 * (a?.count ?? 0); }
      whole.setAttribute(name, new THREE.BufferAttribute(all, 3));
    }
    const index = new (points > 65535 ? Uint32Array : Uint16Array)(corners);
    const parts = [];
    let [from, base] = [0, 0];
    for (const o of list) {
      const { geometry: g } = o;
      const { count } = g.index ?? g.attributes.position;
      for (let i = 0; i < count; i++) index[from + i] = base + (g.index ? g.index.array[i] : i);
      if (!g.boundingSphere) g.computeBoundingSphere();
      parts.push({ o, g, at: o.matrixWorld.clone(), ball: g.boundingSphere.clone().applyMatrix4(o.matrixWorld), from, count, index: g.index, version: g.attributes.position.version, order: g.index?.version });
      from += count;
      base += g.attributes.position.count;
    }
    whole.setIndex(new THREE.BufferAttribute(index, 1));
    whole.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Infinity);
    super(whole, material);
    const most = parts.length + Math.min(2000, parts.reduce((sum, { count }) => sum + Math.min(RUNS, Math.ceil(count / 9)), 0));
    const [where, which] = lookup(most); // også til egne flater, for noen bytter materiale på alt mens de tegner
    // three.js tegner flere deler i ett kall for sine egne BatchedMesh. Det er bare den delen av dem som brukes her.
    Object.assign(this, {
      line: renderOrder, isBatchedMesh: true, _multiDrawStarts: new Int32Array(most), _multiDrawCounts: new Int32Array(most), _multiDrawCount: 0, _matricesTexture: where, _indirectTexture: which, _colorsTexture: null,
      parts, renderOrder: renderOrder - (material.transparent ? 0.5 : 0), wide: index.BYTES_PER_ELEMENT, at: new THREE.Vector3(Infinity, 0, 0),
    });
    this.name = 'sammekall';
    this.frustumCulled = false; // hver del sjekkes for seg
    const { layers } = this;
    layers.test = (other) => Boolean(layers.mask & other.mask) && this.any(other, xr);
    whole.addEventListener('dispose', () => { all.delete(this); where.dispose(); which.dispose(); });
    for (const { o } of parts) { o.userData.within = this; o.boundingSphere = AWAY; }
  }

  // three.js spør om dette før noe tegnes. Er alt skjult eller bak deg, blir det ikke noe kall.
  any(layers, xr) {
    const both = xr.isPresenting && xr.getCamera();
    const known = both && both.layers === layers; // bildet som dekker begge øynene
    if (known) frustum.setFromProjectionMatrix(view.multiplyMatrices(both.projectionMatrix, both.matrixWorldInverse), both.coordinateSystem, both.reversedDepth);
    return this.parts.some((p) => p.o.layers.mask & layers.mask && (!known || frustum.intersectsSphere(p.ball)) && this.shown(p.o));
  }

  // Er tingen flyttet eller byttet ut, tegner den seg selv fra neste bilde.
  same({ o, g, at, index, version, order }) { return o.geometry === g && g.index === index && index?.version === order && g.attributes.position.version === version && o.material === this.material && o.renderOrder === this.line && o.matrixWorld.equals(at); }

  disband() {
    this.visible = false;
    for (const p of this.parts) if (p.gone === undefined) this.leave(p, -1);
    this.parts = [];
  }

  // Skjermkortet spørres én gang om det gikk bra, for det tar tid å svare.
  onAfterRender(renderer) {
    if (this.asked) return;
    this.asked = true;
    const error = renderer.getContext().getError();
    if (error) giveUp(`Error ${error}`);
  }

  // Den tegnes herfra ut dette bildet, for three.js har alt gått forbi den.
  leave(p, frame) {
    p.gone = frame;
    delete p.o.boundingSphere;
    delete p.o.userData.within;
  }

  // Kalles rett før det tegnes, en gang for hvert øye, og for speil og alt annet som tegner rommet.
  onBeforeRender(renderer, scene, camera) {
    if (!this.asked) renderer.getContext().getError(); // det som var galt fra før, er ikke vårt
    const { frame } = renderer.info.render;
    let gone = false;
    for (const p of this.parts) {
      if (p.gone === undefined && !this.same(p)) this.leave(p, frame);
      gone ||= p.gone !== undefined && p.gone !== frame;
    }
    if (gone) this.parts = this.parts.filter((p) => p.gone === undefined || p.gone === frame);
    eye.setFromMatrixPosition(camera.matrixWorld);
    if (!this.material.transparent && eye.distanceTo(this.at) > STEP) { // det gjennomsiktige beholder rekkefølgen det ble laget i
      this.at.copy(eye);
      for (const p of this.parts) p.far = p.ball.center.distanceTo(eye) - p.ball.radius;
      this.parts.sort((a, b) => a.far - b.far);
    }
    const seen = camera.isArrayCamera ? pair.setFromArrayCamera(camera) : frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem, camera.reversedDepth);
    let n = 0;
    let left = this.parts.length;
    for (const { o, g, ball, from, count } of this.parts) {
      left--;
      if (!(o.layers.test(camera.layers) && seen.intersectsSphere(ball) && this.shown(o))) continue;
      const { runs } = o.userData;
      if (runs) {
        const few = runs.length > RUNS || n + runs.length + left > this._multiDrawStarts.length ? [[runs[0][0], runs.at(-1)[1]]] : runs;
        for (const [a, b] of few) {
          this._multiDrawStarts[n] = (from + a) * this.wide;
          this._multiDrawCounts[n++] = b - a;
        }
        continue;
      }
      const { start, count: most } = g.drawRange;
      const many = Math.min(count - start, most);
      if (many <= 0) continue;
      this._multiDrawStarts[n] = (from + start) * this.wide;
      this._multiDrawCounts[n++] = many;
    }
    this._multiDrawCount = n;
  }

  shown(o) {
    for (let p = o; p; p = p.parent) {
      if (!p.visible) return false;
      if (p === this.parent) return true;
    }
    return false; // tatt bort
  }
}

// Tåler ikke skjermkortet dette, tegnes alt hver for seg som før. Da laster stedet uansett.
const all = new Set();
let broken = false;
function giveUp(why) {
  if (broken) return;
  broken = true;
  console.error(`Drawn one by one. ${why}`);
  for (const one of all) one.disband();
  all.clear();
}

// Sier fra på én linje når en skyggelegger ikke lar seg bygge, og ikke med hele koden, som three.js gjør.
export function guard(renderer) {
  renderer.debug.onShaderError = (gl, program, vertex, fragment) => {
    const log = [gl.getProgramInfoLog(program), gl.getShaderInfoLog(vertex), gl.getShaderInfoLog(fragment)].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim().slice(0, 300);
    if (/^#define USE_BATCHING$/m.test(gl.getShaderSource(vertex) ?? '')) giveUp(`Shader: ${log}`); else console.error(`Shader: ${log}`);
  };
}

// Samler det som kan samles i root. Kalles når stedet er bygget og det fortsatt er mørkt.
export function gather(root, renderer) {
  if (broken || !renderer.extensions.has('WEBGL_multi_draw')) return;
  root.updateMatrixWorld(true);
  const same = new Map();
  root.traverse((o) => {
    if (!o.isMesh || Array.isArray(o.material) || !fits(o)) return;
    const key = `${o.material.uuid} ${o.renderOrder} ${shapeOf(o.geometry)}`;
    if (!same.has(key)) same.set(key, []);
    same.get(key).push(o);
  });
  for (const list of same.values()) {
    if (list.length < LEAST) continue;
    try { const one = new Together(list, renderer.xr); root.add(one); all.add(one); } catch (error) { console.error(error); } // da tegnes de hver for seg som før
  }
}
