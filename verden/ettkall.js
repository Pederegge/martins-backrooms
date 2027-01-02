// En ape som står litt unna, tegnet i ett eneste kall: kroppen, øynene, hatten og det den har på seg er én form, med færre flater jo lenger unna den er.
// Pelsen, drakta, munnen og blinkingen er de samme som på den hele figuren, for den bruker det samme skjelettet og de samme tallene. Brukes når mange er samlet, se flertall.js.
import * as THREE from 'three';
import { litMaterial } from '../monstre/figur.js';
import { EYE } from '../monstre/liv.js';
import { coarse } from './grovt.js';

// Punkter i samme rute blir ett. Tallene er i meter på figuren: kroppen, og det den har på seg, for hver av de tre utgavene.
export const TIERS = [[0.027, 0.012], [0.043, 0.019], [0.066, 0.031]];
const SEAMS = [14, 9, 6];  // bildet på huden er delt i så mange ruter, så det ikke strekkes over sømmene
const [EYES, THINGS] = [3, 4]; // nummeret på delen, etter de tre bildene på kroppen

const [v, n] = [new THREE.Vector3(), new THREE.Vector3()];
const [place, turned] = [new THREE.Matrix4(), new THREE.Matrix3()];
const SIZES = { position: 3, normal: 3, uv: 2, skinIndex: 4, skinWeight: 4, part: 1, head: 1, _strek: 1, tint: 3 };

const blank = (many) => Object.fromEntries(Object.entries(SIZES).map(([name, size]) => [name, new (name === 'skinIndex' ? Uint16Array : Float32Array)(many * size)]));

// Tallene i en egenskap rett ut, for å spørre om ett og ett tar mye lengre tid.
const plain = (a) => (a.isInterleavedBufferAttribute || a.normalized ? Float32Array.from({ length: a.count * a.itemSize }, (_, i) => a.getComponent(Math.floor(i / a.itemSize), i % a.itemSize)) : a.array);

// Alle delene etter hverandre, i kroppens egne mål. what er [{ mesh, part }].
function gather(what, body) {
  const all = what.reduce((sum, { mesh }) => sum + mesh.geometry.attributes.position.count, 0);
  const out = blank(all);
  const index = new Uint32Array(what.reduce((sum, { mesh: { geometry: g } }) => sum + (g.userData.base ?? (g.index ?? g.attributes.position).count), 0));
  const { bones, boneInverses } = body.skeleton;
  let [from, last] = [0, 0];
  for (const { mesh, part } of what) {
    const { geometry: { index: list, attributes: at } } = mesh;
    const many = at.position.count;
    const three = mesh.geometry.userData.base ?? (list ?? at.position).count; // uten dottene i pelsen, se dotter.js
    for (let i = 0; i < three; i++) index[last + i] = from + (list ? list.array[i] : i);
    last += three;
    out.position.set(plain(at.position), 3 * from);
    out.normal.set(plain(at.normal), 3 * from);
    if (at.uv) out.uv.set(plain(at.uv), 2 * from);
    if (mesh.isSkinnedMesh) { out.skinIndex.set(plain(at.skinIndex), 4 * from); out.skinWeight.set(plain(at.skinWeight), 4 * from); }
    else { // den henger i en knokkel, og følger bare den
      place.identity();
      let o = mesh;
      while (o && !o.isBone) { o.updateMatrix(); place.premultiply(o.matrix); o = o.parent; }
      const bone = Math.max(0, bones.indexOf(o));
      place.premultiply(boneInverses[bone].clone().multiply(body.bindMatrix).invert());
      turned.getNormalMatrix(place);
      for (let i = from; i < from + many; i++) {
        v.fromArray(out.position, 3 * i).applyMatrix4(place).toArray(out.position, 3 * i);
        n.fromArray(out.normal, 3 * i).applyMatrix3(turned).normalize().toArray(out.normal, 3 * i);
        out.skinIndex[4 * i] = bone;
        out.skinWeight[4 * i] = 1;
      }
    }
    if (part === undefined) for (const name of ['part', 'head', '_strek']) { if (at[name]) out[name].set(plain(at[name]), from); } else out.part.fill(part, from, from + many);
    if (part === THINGS) { const c = plain(at.color); for (let i = 0; i < many; i++) for (let k = 0; k < 3; k++) out.tint[3 * (from + i) + k] = c[at.color.itemSize * i + k]; } else out.tint.fill(1, 3 * from, 3 * (from + many));
    from += many;
  }
  return { ...out, index };
}

// Husker den første i hver rute, der ruta er to heltall. En vanlig Map tok flere ganger så lang tid.
const mix = (h, k) => { const a = Math.imul(h ^ k, 0x5bd1e995); return a ^ (a >>> 15); };
export class Cells {
  constructor(many) {
    this.wide = 1024;
    while (this.wide < 2 * many) this.wide *= 2;
    [this.a, this.b, this.at] = [new Int32Array(this.wide), new Int32Array(this.wide), new Int32Array(this.wide).fill(-1)];
  }

  first(a, b, i) {
    let k = mix(mix(17, a | 0), b | 0) & (this.wide - 1);
    while (this.at[k] >= 0) {
      if (this.a[k] === (a | 0) && this.b[k] === (b | 0)) return this.at[k];
      k = (k + 1) & (this.wide - 1);
    }
    this.a[k] = a; this.b[k] = b; this.at[k] = i;
    return i;
  }
}

// Færre flater. Punkter i samme rute flyttes til det samme stedet, også der bildet har en søm, så det blir ingen sprekker.
export function fewer(all, tier) {
  const { position: p, skinIndex, skinWeight, part, uv, normal, tint } = all;
  const many = part.length;
  const [near, far] = [new Cells(many), new Cells(many)];
  const [spot, kept] = [new Uint32Array(many), new Uint32Array(many)];
  const sums = new Float64Array(many * 4);
  const seams = SEAMS[tier];
  for (let i = 0; i < many; i++) {
    let bone = skinIndex[4 * i];
    let most = skinWeight[4 * i];
    for (let k = 1; k < 4; k++) if (skinWeight[4 * i + k] > most) { most = skinWeight[4 * i + k]; bone = skinIndex[4 * i + k]; }
    const size = TIERS[tier][part[i] < EYES ? 0 : 1];
    const [x, y, z] = [p[3 * i], p[3 * i + 1], p[3 * i + 2]];
    const at = ((Math.round(x / size) + 512) << 20) ^ ((Math.round(y / size) + 512) << 10) ^ (Math.round(z / size) + 512);
    const who = part[i] * 128 + bone;
    const s = spot[i] = near.first(at, who, i);
    const seam = part[i] < THINGS
      ? mix(mix(who, Math.round(uv[2 * i] * seams)), Math.round(uv[2 * i + 1] * seams))
      : mix(mix(mix(who, Math.round(tint[3 * i] * 30)), Math.round(tint[3 * i + 1] * 30)), Math.round(normal[3 * i + 1]) * 4 + Math.round(normal[3 * i + 2]));
    kept[i] = far.first(at, seam, i);
    sums[4 * s] += x; sums[4 * s + 1] += y; sums[4 * s + 2] += z; sums[4 * s + 3]++;
  }
  // Punktet nærmest midten av ruta står for alle der.
  const [best, least] = [new Int32Array(many).fill(-1), new Float64Array(many).fill(Infinity)];
  for (let i = 0; i < many; i++) {
    const s = 4 * spot[i];
    const d = (p[3 * i] - sums[s] / sums[s + 3]) ** 2 + (p[3 * i + 1] - sums[s + 1] / sums[s + 3]) ** 2 + (p[3 * i + 2] - sums[s + 2] / sums[s + 3]) ** 2;
    if (d < least[spot[i]]) { least[spot[i]] = d; best[spot[i]] = i; }
  }
  const [order, number, index] = [[], new Int32Array(many).fill(-1), []];
  const known = new Cells(all.index.length / 3);
  const given = (i) => { if (number[i] < 0) { number[i] = order.length; order.push(i); } return number[i]; };
  for (let i = 0; i < all.index.length; i += 3) {
    const [a, b, c] = [all.index[i], all.index[i + 1], all.index[i + 2]];
    if (spot[a] === spot[b] || spot[b] === spot[c] || spot[a] === spot[c]) continue;
    let [d, e, f] = [given(kept[a]), given(kept[b]), given(kept[c])];
    if (e < d && e < f) [d, e, f] = [e, f, d]; else if (f < d && f < e) [d, e, f] = [f, d, e]; // den samme trekanten, uansett hvor den begynner
    if (known.first((d << 16) ^ e, f, i) !== i) continue;
    index.push(d, e, f);
  }
  const out = blank(order.length);
  for (const [name, size] of Object.entries(SIZES)) {
    const moved = name === 'position' || name.startsWith('skin');
    const [to, from] = [out[name], all[name]];
    for (let j = 0; j < order.length; j++) {
      const i = moved ? best[spot[order[j]]] : order[j];
      for (let k = 0; k < size; k++) to[j * size + k] = from[i * size + k];
    }
  }
  return { ...out, index };
}

function geometryOf(all) {
  const g = new THREE.BufferGeometry();
  for (const [name, size] of Object.entries(SIZES)) g.setAttribute(name, new THREE.BufferAttribute(all[name], size));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(all.index), 1)); // det er alltid langt færre enn 65 536 punkter igjen
  return g;
}

// Øynene er enklere enn i liv.js, men lokkene, blikket og blinket i dem er med. Det den har på seg, har sin egen farge.
function whole(sewn, eyes, acts) {
  return function together(shader) {
    sewn(shader);
    shader.uniforms.uEyes = { value: eyes };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 tint;\nvarying vec3 vTint_;')
      .replace('#include <begin_vertex>', 'vTint_ = tint;\n#include <begin_vertex>');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform sampler2D uEyes;\n${acts ? '' : 'uniform float uBlink;\n'}uniform vec3 uLid;\nuniform vec2 uGaze;\nvarying vec3 vTint_;`)
      .replace('if (uDress.x + uDress.y', `float glint_ = 0.0;
      vec4 iris_ = texture2D(uEyes, clamp(vMapUv - uGaze * vec2(0.5, -0.5), 0.01, 0.99));
      if (vPart > ${THINGS - 0.5}) diffuseColor.rgb = vTint_;
      else if (vPart > ${EYES - 0.5}) {
        vec2 e = vec2(vMapUv.x * 2.0 - 1.0, 1.0 - vMapUv.y * 2.0);
        diffuseColor.rgb = iris_.rgb * mix(0.38, 1.0, smoothstep(0.80, 0.0, e.y)) * (1.0 - 0.45 * smoothstep(0.62, 0.95, length(e)));
${acts ? `vec2 edge_ = lids_(e, e.x * sign(vSpot.x), vSpot.x, uBlink);
        float lid = max(step(edge_.x, e.y), step(e.y, edge_.y));` : `float upper = mix(1.3 - 0.86 * abs(uMood.z) - 0.78 * uMood.z * e.x * sign(vSpot.x), mix(-0.40, 0.12, uMood.x), uBlink);
        float lid = max(step(upper, e.y), step(e.y, mix(-1.3 + 0.86 * uMood.x, mix(-0.46, 0.06, uMood.x), uBlink)));`}
        diffuseColor.rgb = mix(diffuseColor.rgb, ${acts ? 'mix(uLid, vec3(0.05, 0.02, 0.02), smoothstep(0.20, 0.08, abs(e.y - edge_.x - 0.03)))' : 'uLid'}, lid);
        ${acts ? 'float brow = brow_(vSpot); diffuseColor.rgb = mix(diffuseColor.rgb, uFaceFur, brow); lid = max(lid, brow);' : ''}
        glint_ = (1.0 - lid) * smoothstep(1.2, 0.8, length((e - vec2(-0.17, 0.25)) / vec2(0.2, 0.22)));
      } else if (uDress.x + uDress.y`)
      .replace('if (!gl_FrontFacing && dot', 'if (vPart < 2.5 && !gl_FrontFacing && dot')
      .replace('mix(flat2, vSix, 0.25)', 'mix(flat2, vSix, vPart > 2.5 ? 1.0 : 0.25)')
      // De som ikke har strek, er mørkere i kanten, så de skiller seg fra det bak.
      .replace('outgoingLight = film(outgoingLight);', `outgoingLight *= 1.0 - 0.35 * step(vPart, 2.5) * smoothstep(0.72, 0.86, 1.0 - max(0.0, -dot(normalize(vView), normalize(vWn)))) * smoothstep(3.0, 6.0, length(vView));
        outgoingLight += glint_ * clamp(dot(vSix, vec3(0.45)) + 0.12, 0.12, 1.0);
        outgoingLight = film(outgoingLight);`);
  };
}

export class OneCall {
  // Svarer med null når figuren ikke er sydd sammen, og da brukes den slik den er.
  static of(body) {
    const { figure } = body;
    const flesh = figure.meshes.find((m) => m.geometry.attributes.part && m.userData.sewn);
    return flesh ? new OneCall(figure, flesh) : null;
  }

  constructor(figure, flesh) {
    const seen = figure.meshes.filter((m) => m !== flesh && m.material.side !== THREE.BackSide);
    const eyes = seen.find((m) => m.isSkinnedMesh && m.userData.original?.name === EYE && m.material.map);
    // Glasset i romhjelmen og propellen som snurrer, er for seg selv.
    this.things = seen.filter((m) => m.userData.pynt && m.material.userData.glow && m.geometry.attributes.color && !m.userData.spins);
    this.parts = [flesh, ...(eyes ? [eyes] : []), ...this.things];
    this.rest = seen.filter((m) => m.userData.pynt && !this.things.includes(m) && !m.name.startsWith('Hodet'));
    this.outlines = figure.meshes.filter((m) => m.userData.pynt && m.material.side === THREE.BackSide);
    this.whole = { flesh, eyes };
    this.made = [];
    this.tier = null;
    const material = litMaterial(flesh.userData.original, figure.uniforms, whole(flesh.userData.sewn, eyes?.material.map ?? flesh.material.map, figure.acts));
    material.side = THREE.DoubleSide;
    this.mesh = new THREE.SkinnedMesh(this.shape(0), material);
    this.mesh.name = 'Alt i ett';
    for (const k of ['position', 'quaternion', 'scale']) this.mesh[k].copy(flesh[k]);
    this.mesh.bind(flesh.skeleton, flesh.bindMatrix);
    this.mesh.frustumCulled = this.mesh.visible = false;
    flesh.parent.add(this.mesh);
    // Streken rundt den som er nærmest, både på den hele figuren og på den i ett kall. Den trenger aldri alle flatene.
    this.pen = figure.meshes.find((m) => m.name === `${flesh.name} strek`);
    if (!this.pen) return;
    this.pen.geometry = coarse(flesh.geometry);
    this.line = new THREE.SkinnedMesh(this.mesh.geometry, this.pen.material);
    this.line.name = 'Alt i ett strek';
    for (const k of ['position', 'quaternion', 'scale']) this.line[k].copy(flesh[k]);
    this.line.bind(flesh.skeleton, flesh.bindMatrix);
    this.line.frustumCulled = this.line.visible = false;
    flesh.parent.add(this.line);
  }

  // Hver utgave lages av den forrige, så bare den første tar tid.
  shape(tier) {
    if (!this.made[tier]) {
      const { flesh, eyes } = this.whole;
      const from = tier ? (this.shape(tier - 1), this.made[tier - 1].data) : gather([{ mesh: flesh }, ...(eyes ? [{ mesh: eyes, part: EYES }] : []), ...this.things.map((mesh) => ({ mesh, part: THINGS }))], flesh);
      const data = fewer(from, tier);
      this.made[tier] = { data, geometry: geometryOf(data) };
    }
    return this.made[tier].geometry;
  }

  // tier er 0, 1 eller 2, eller null for den hele figuren.
  show(tier) {
    if (tier === this.tier) return;
    const on = tier !== null;
    if (on) this.mesh.geometry = this.shape(tier);
    if (on !== (this.tier !== null)) {
      this.mesh.visible = on;
      for (const m of [...this.parts, ...this.rest]) m.visible = !on;
      if (on) for (const m of this.outlines) m.visible = false;
    }
    this.tier = tier;
    this.ink(this.inked);
  }

  // Strek rundt den eller ikke.
  ink(on = true) {
    this.inked = on;
    if (!this.pen) return;
    this.pen.visible = on && this.tier === null;
    this.line.visible = on && this.tier === 0;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.line?.removeFromParent();
    this.mesh.material.dispose();
    for (const m of this.made) m?.geometry.dispose();
  }
}
