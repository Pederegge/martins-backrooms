// Hva hver figur er laget av. Før hadde alle samme hud. Nå har død hud, stein, skall, slim, pels og metall hver sin måte å ta imot lys på,
// øynene har dybde og lyser på ansiktet, og langt unna går figuren mot mørkt i stedet for å bli blek som lufta.
// Krokene, kantene og hvor nær hvert punkt er noe som lyser, regnes ut én gang fra formen. Ingen ekstra tegnekall.
import * as THREE from 'three';

// kin er stoffet. gloss: hvor våt eller blank, dust: støv og skitt, vein: årer, sprekker eller render. a er fargen over huden, b er støvet, og c er lyset som bor i den.
// Fargene er dempet med vilje: monstrene skal være mørke og skumle.
const SAND = [0.105, 0.080, 0.050];
export const FORMS = {
  vanlig: { kin: 'dod', gloss: 0.35, dust: 0.75, vein: 0.7, a: [0.95, 0.86, 0.74], b: SAND, c: [0.9, 0.42, 0.10], motes: 'sand' },
  liten: { kin: 'dod', gloss: 0.6, dust: 0.35, vein: 1.2, a: [1.05, 0.86, 0.82], b: SAND, c: [0.85, 0.30, 0.10], motes: 'sand' },
  stor: { kin: 'dod', gloss: 0.4, dust: 0.6, vein: 0.8, a: [0.86, 0.76, 0.56], b: [0.055, 0.058, 0.030], c: [0.75, 0.55, 0.16], motes: 'sand' },
  kriger: { kin: 'dod', gloss: 0.5, dust: 0.45, vein: 0.9, a: [0.88, 0.62, 0.52], b: [0.085, 0.062, 0.045], c: [1.0, 0.26, 0.05], motes: 'sand' },
  skjold: { like: 'kriger' },
  kryper: { kin: 'dod', gloss: 1.2, dust: 0.15, vein: 0.6, a: [0.62, 0.60, 0.62], b: SAND, c: [0.95, 0.75, 0.35], motes: 'sand' },
  hornet: { kin: 'dod', gloss: 0.4, dust: 0.65, vein: 0.8, a: [0.90, 0.78, 0.64], b: SAND, c: [0.95, 0.34, 0.06], motes: 'sand' },
  spytter: { kin: 'dod', gloss: 1.0, dust: 0.25, vein: 0.8, a: [0.86, 0.92, 0.60], b: SAND, c: [0.42, 0.55, 0.05], sac: 1, motes: 'syre' },
  kjempe: { kin: 'dod', gloss: 0.6, dust: 0.45, vein: 1.5, a: [0.86, 0.80, 0.78], b: SAND, c: [0.95, 0.30, 0.07], motes: 'pust' },
  sag: { kin: 'slim', gloss: 0.9, dust: 0.3, vein: 0.5, a: [0.80, 0.72, 0.78], b: [0.03, 0.026, 0.022], c: [0.16, 0.05, 0.20], metal: ['Metall'], motes: 'gnist' },
  sagmann: { kin: 'dod', gloss: 0.8, dust: 0.12, vein: 0.4, a: [1.20, 1.08, 1.12], b: [0.022, 0.019, 0.016], c: [0.95, 0.55, 0.18], metal: ['Sager'], motes: 'eksos' },
  mutant: { kin: 'pels', gloss: 0.5, dust: 0.15, vein: 0.5, a: [0.90, 1.02, 1.12], b: [0.05, 0.04, 0.028], c: [0.9, 0.6, 0.25], motes: 'fluer' },
  vakt: { kin: 'skall', gloss: 0.75, dust: 0.35, vein: 0.3, a: [0.80, 0.74, 0.86], b: [0.10, 0.08, 0.06], c: [0.9, 0.85, 0.35] },
  skjelett: { kin: 'skall', gloss: 0.3, dust: 0.6, vein: 0.5, a: [1.0, 0.92, 0.78], b: SAND, c: [0.10, 0.45, 0.80], motes: 'sand' },
  ildmaker: { kin: 'dod', gloss: 0.5, dust: 0.3, vein: 0.5, a: [1.0, 0.92, 0.74], b: [0.045, 0.036, 0.028], c: [1.0, 0.36, 0.05], metal: ['Utstyr'], motes: 'glor' },
  boddel: { kin: 'metall', steel: 0.22, gloss: 0.6, dust: 0.35, vein: 0.5, a: [1.20, 1.36, 1.02], b: SAND, c: [1.0, 0.30, 0.05], motes: 'pust' },
  mester: { kin: 'metall', gloss: 1.1, dust: 0.5, vein: 0.4, a: [1.0, 0.88, 0.74], b: SAND, c: [1.0, 0.45, 0.08], motes: 'pust' },
  golem: { kin: 'stein', gloss: 0.1, dust: 0.8, vein: 1.0, a: [0.62, 0.60, 0.58], b: [0.035, 0.05, 0.018], c: [1.0, 0.30, 0.035], motes: 'glor' },
  edderkopp: { kin: 'skall', gloss: 1.1, dust: 0.25, vein: 0.2, a: [0.62, 0.52, 0.46], b: [0.12, 0.10, 0.08], c: [0.70, 0.13, 0.02], hair: 1, dark: 1 },
  krabbe: { kin: 'skall', gloss: 0.8, dust: 0.55, vein: 1.0, a: [0.62, 0.66, 0.66], b: [0.075, 0.072, 0.056], c: [0.42, 0.62, 0.40], slit: 'y', motes: 'drypp' },
  orm: { kin: 'slim', gloss: 1.0, dust: 1.1, vein: 0.6, a: [0.84, 0.66, 0.56], b: SAND, c: [0.36, 0.12, 0.04], motes: 'sand' },
  romvesen: { kin: 'slim', gloss: 1.2, dust: 0.0, vein: 1.0, a: [0.62, 0.72, 0.68], b: [0, 0, 0], c: [0.06, 0.26, 0.20], slit: 'x', motes: 'drypp' },
  // Produsenten, se produsent.js. Pigmentet er viktigere enn slimet, så den er lysere og blankere enn de andre i slekten.
  produsent: { kin: 'slim', gloss: 0.65, dust: 0.0, vein: 0.25, a: [1.45, 1.45, 1.40], b: [0, 0, 0], c: [1.0, 0.46, 0.05], slit: 'y' },
  flaggermus: { kin: 'pels', gloss: 0.4, dust: 0.0, vein: 1.0, a: [0.92, 0.80, 0.78], b: [0, 0, 0], c: [0.85, 0.62, 0.12], wing: 0.34, slit: 'x' },
  bukk: { kin: 'pels', gloss: 0.35, dust: 0.7, vein: 0.6, a: [0.80, 0.70, 0.62], b: SAND, c: [1.0, 0.36, 0.06], slit: 'y', motes: 'damp' },
};
// Rynker og porer på nært hold, se SKIN i figur.js. Skall, stein og pels har sitt eget.
export const FOLDS = { dod: 1, slim: 0.7, metall: 0.15 };
export const formOf = (name) => { const f = FORMS[name]; return f?.like ? FORMS[f.like] : f ?? null; };

const EYES = /^(Pupiller|Øyne|Øye|Iris|Glød|RåttenØyne)/;
const PLAIN = /^(Tenner|Gap|Huler|Råtten|Sverd|Spyd|Lykt|Dress|Gull|Glass|Sigar)/; // tenner og våpen er som før
// Stoffet på en del av figuren, eller null når den skal være som før.
// painted er øyne som er malt med iris fra før. De skal være som de er.
export function kinOf(form, name, painted = false) {
  if (!form) return null;
  const part = name.normalize('NFC');
  if (EYES.test(part)) return painted ? null : form.kin === 'stein' ? 'glo' : 'oye';
  if (form.metal?.includes(part)) return 'metall';
  return PLAIN.test(part) ? null : form.kin;
}

const WELD = 2e3; // punkter nærmere hverandre enn en halv millimeter er samme sted, også over en skjøt i bildet
// Punktene samlet etter sted, og naboene deres.
function welded(geometry) {
  const { position } = geometry.attributes;
  const ids = new Map(), at = new Int32Array(position.count);
  for (let i = 0; i < position.count; i++) {
    const key = `${Math.round(position.getX(i) * WELD)},${Math.round(position.getY(i) * WELD)},${Math.round(position.getZ(i) * WELD)}`;
    let id = ids.get(key);
    if (id === undefined) ids.set(key, (id = ids.size));
    at[i] = id;
  }
  return { at, count: ids.size };
}
const corners = ({ index, attributes: { position } }) => (index ? { count: index.count, get: (i) => index.getX(i) } : { count: position.count, get: (i) => i });

// Hvert øye for seg: midten og hvor stort det er.
function balls(mesh) {
  const { geometry } = mesh, { position } = geometry.attributes;
  const { at, count } = welded(geometry), tri = corners(geometry);
  const root = Int32Array.from({ length: count }, (_, i) => i);
  const find = (i) => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; };
  for (let i = 0; i < tri.count; i += 3) { const a = find(at[tri.get(i)]); root[find(at[tri.get(i + 1)])] = a; root[find(at[tri.get(i + 2)])] = a; }
  const all = new Map(), p = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) { const k = find(at[i]); if (!all.has(k)) all.set(k, new THREE.Box3()); all.get(k).expandByPoint(p.fromBufferAttribute(position, i)); }
  const list = new Map([...all].map(([k, box]) => { const s = box.getSize(new THREE.Vector3()); return [k, { mid: box.getCenter(new THREE.Vector3()), wide: Math.max(s.x, s.y, s.z) / 2 || 1 }]; }));
  return { list, of: (i) => list.get(find(at[i])) };
}

// Skriver ned formen i punktene. På huden: x er hvor langt det er til noe som lyser, målt i øyets egen bredde, og w er krok (under null) eller kant (over null).
// På øynene: xyz er stedet på øyet, fra -1 til 1.
export function study(meshes, kins) {
  if (meshes.every((m, i) => !kins[i] || m.geometry.attributes.lag)) return;
  const lights = [];
  const p = new THREE.Vector3(), q = new THREE.Vector3(), n = new THREE.Vector3();
  meshes.forEach((mesh, m) => {
    if (kins[m] !== 'oye' && kins[m] !== 'glo') return;
    const { geometry } = mesh, { position } = geometry.attributes, eyes = balls(mesh);
    if (kins[m] === 'glo') { const skip = Math.max(1, Math.floor(position.count / 260)); for (let i = 0; i < position.count; i += skip) lights.push({ mid: new THREE.Vector3().fromBufferAttribute(position, i), wide: 0.05 }); }
    else for (const eye of eyes.list.values()) if (eye.wide > 0.004) lights.push(eye);
    const out = new Float32Array(position.count * 4);
    for (let i = 0; i < position.count; i++) { const eye = eyes.of(i); p.fromBufferAttribute(position, i).sub(eye.mid).divideScalar(eye.wide).toArray(out, i * 4); }
    geometry.setAttribute('lag', new THREE.BufferAttribute(out, 4));
  });
  meshes.forEach((mesh, m) => {
    const { geometry } = mesh;
    if (!kins[m] || geometry.attributes.lag) return;
    const { position, normal } = geometry.attributes;
    const { at, count } = welded(geometry), tri = corners(geometry);
    let bend = new Float32Array(count);
    const many = new Float32Array(count), first = new Int32Array(count).fill(-1);
    for (let i = 0; i < position.count; i++) if (first[at[i]] < 0) first[at[i]] = i;
    const pairs = [];
    for (let i = 0; i < tri.count; i += 3) for (let k = 0; k < 3; k++) { const a = at[tri.get(i + k)], b = at[tri.get(i + (k + 1) % 3)]; if (a !== b) pairs.push(a, b); }
    for (let i = 0; i < pairs.length; i += 2) {
      const [a, b] = [pairs[i], pairs[i + 1]];
      p.fromBufferAttribute(position, first[a]); q.fromBufferAttribute(position, first[b]).sub(p).normalize();
      bend[a] -= n.fromBufferAttribute(normal, first[a]).dot(q); many[a]++;
      bend[b] += n.fromBufferAttribute(normal, first[b]).dot(q); many[b]++;
    }
    for (let i = 0; i < count; i++) bend[i] /= many[i] || 1;
    // Jevnes litt ut, så det blir en myk skygge og ikke trekanter.
    for (let round = 0; round < 2; round++) {
      const next = bend.slice(), sum = new Float32Array(count).fill(1);
      for (let i = 0; i < pairs.length; i += 2) { const [a, b] = [pairs[i], pairs[i + 1]]; next[a] += bend[b]; next[b] += bend[a]; sum[a]++; sum[b]++; }
      for (let i = 0; i < count; i++) next[i] /= sum[i];
      bend = next;
    }
    const lit = new Float32Array(count).fill(99);
    for (let i = 0; i < count; i++) { p.fromBufferAttribute(position, first[i]); for (const { mid, wide } of lights) { const d = p.distanceToSquared(mid) / (wide * wide); if (d < lit[i]) lit[i] = d; } }
    const out = new Float32Array(position.count * 4);
    for (let i = 0; i < position.count; i++) { out[i * 4] = Math.min(12, Math.sqrt(lit[at[i]])); out[i * 4 + 3] = bend[at[i]]; }
    geometry.setAttribute('lag', new THREE.BufferAttribute(out, 4));
  });
}

const clock = { value: 0 };
let last = 0;
export const bodyUniforms = (form) => ({
  uClock: clock, uBody: { value: new THREE.Vector4(form.gloss, form.dust, form.vein, form.wing ?? form.steel ?? 0) }, uMade: { value: new THREE.Vector4(form.hair ?? 0, form.dark ?? 0, form.slit === 'x' ? 1 : form.slit === 'y' ? 2 : 0, form.sac ?? 0) },
  uSkinA: { value: new THREE.Vector3(...form.a) }, uSkinB: { value: new THREE.Vector3(...form.b) }, uSkinC: { value: new THREE.Vector3(...form.c) },
});
export function tickBodies(now = performance.now()) { clock.value += Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now; if (clock.value > 1000) clock.value -= 1000; }

const TOOLS = /* glsl */`
  uniform float uClock; uniform vec4 uBody, uMade; uniform vec3 uSkinA, uSkinB, uSkinC;
  varying vec4 vLag;
  // Lyset som kommer fra en retning, og gjenskinnet av de to sterkeste lampene.
  vec3 room_(vec3 n) { vec3 q = n * n; return q.x * (n.x > 0.0 ? uSix[0] : uSix[1]) + q.y * (n.y > 0.0 ? uSix[2] : uSix[3]) + q.z * (n.z > 0.0 ? uSix[4] : uSix[5]); }
  // Det samme i et blankt gjenskinn, der sterkt lys rett ovenfra ellers ble hvit maling.
  vec3 gleam_(vec3 n) { vec3 c = room_(n); return c / (1.0 + 0.8 * max(c.r, max(c.g, c.b))); }
  vec3 lamps_(vec3 n, vec3 eye, float sharp) {
    vec3 sum = vec3(0.0);
    for (int i = 0; i < 2; i++) { vec3 to = normalize(uKeyAt[i] - cameraPosition - vView); sum += uKey[i] * pow(max(dot(n, normalize(to + eye)), 0.0), sharp) * step(0.0, dot(n, to)); }
    return sum;
  }`;

// Felles for alle stoffene. Krokene blir mørke, og kantene fanger lys.
const START = /* glsl */`
        float far_ = length(vView), near_ = uFine * smoothstep(13.0, 4.0, far_);
        vec3 eye_ = -vView / far_, glare_ = vec3(0.0), live_ = vec3(0.0);
        if (dot(wN, eye_) < -0.2) wN = -wN;
        float pit_ = smoothstep(0.02, 0.26, -vLag.w), peak_ = smoothstep(0.10, 0.42, vLag.w), rough_ = 1.0;
        vec2 p1_ = vSpot.xy + vSpot.z * vec2(0.71, 0.62), p2_ = vSpot.zy * vec2(1.0, 0.93) - vSpot.x * vec2(0.66, 0.74);
        vec2 slow_ = texture2D(uNoise, p1_ * 0.7).rg * 0.5 + texture2D(uNoise, p2_ * 0.8).gr * 0.5;
        vec2 fast_ = texture2D(uNoise, p1_ * 3.3).rg * 0.5 + texture2D(uNoise, p2_ * 3.7).gr * 0.5;
        vec3 dent_ = vec3(texture2D(uNoise, p1_ * 1.9).r, texture2D(uNoise, p2_ * 1.9 + 0.37).r, texture2D(uNoise, p1_.yx * 2.1 + 0.71).r) - 0.5;
        // Det som er malt mørkt, som øyehuler og svelg, skal bli liggende mørkt.
        float paint_ = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b));
        outgoingLight *= uSkinA * mix(0.30, 0.82, smoothstep(0.02, 0.40, paint_));`;
const DUST = /* glsl */`
        // Støv og skitt legger seg på det som vender opp, og nederst.
        float dust_ = uBody.y * smoothstep(0.42, 0.90, slow_.r * 0.55 + fast_.g * 0.35 + 0.34 * max(wN.y, 0.0) + 0.22 * smoothstep(0.5, 0.0, vSpot.y) - 0.10 * peak_);
        dust_ = min(dust_ * 0.8, 0.6) * smoothstep(0.03, 0.14, paint_) * (1.0 - pit_);
        outgoingLight = mix(outgoingLight, uSkinB * (0.6 + 0.8 * fast_.r), dust_);`;
const END = /* glsl */`
        // Ute er det ingen lampe som former kroppen. Da må himmelen gjøre det: mer lys ovenfra, ellers blir figuren kullsvart.
        float open_ = 1.0 - smoothstep(0.1, 0.8, dot(uKey[0] + uKey[1], vec3(1.0)) / (0.02 + dot(uSix[2] + uSix[0] + uSix[4], vec3(0.33))));
        six = room_(wN) * mix(0.72, 0.22, pit_) * mix(1.0, 2.0 + 0.7 * wN.y, open_); // mindre lys fra alle kanter, så lampene former kroppen
        // Lyset fra øynene eller gløden faller på det som er rundt.
        live_ += uSkinC * outgoingLight * 5.0 * exp(-vLag.x * 0.75) * (1.0 - uMade.y);`;

const KIN = {
  // Tørr hud strukket over bein. Senene ligger i mørket mellom, og er det eneste våte.
  dod: /* glsl */`
        wN = normalize(wN + near_ * 0.75 * dent_);
        float line_ = abs(slow_.r + fast_.g - 1.0), web_ = fwidth(line_);
        float vein_ = (1.0 - smoothstep(0.0, 0.05 + 2.0 * web_, line_)) * 0.05 / (0.05 + web_) * uBody.z;
        outgoingLight *= (1.0 - 0.78 * pit_) * (0.70 + 0.6 * fast_.r) * (1.0 - 0.5 * min(vein_, 1.0));
        outgoingLight = mix(outgoingLight, outgoingLight * 1.25 + vec3(0.050, 0.042, 0.028), peak_ * (1.0 - 0.3 * uBody.x) * smoothstep(0.03, 0.14, paint_));
        ${DUST}
        float wet_ = uBody.x * (0.25 + 0.95 * pit_ + 0.35 * smoothstep(0.5, 0.7, slow_.g)) * (1.0 - dust_);
        glare_ = wet_ * (lamps_(wN, eye_, 38.0) * 0.40 + gleam_(reflect(-eye_, wN)) * 0.13 * pow(1.0 - max(dot(wN, eye_), 0.0), 2.0));
        // Syra i sekken lyser svakt gjennom huden, og mer når den puster inn.
        if (uMade.w > 0.0) { float sac_ = smoothstep(0.03, 0.12, min(diffuseColor.r, diffuseColor.g) - diffuseColor.b * 1.4); live_ += uSkinC * sac_ * (0.16 + 0.12 * sin(uClock * 2.1)) * (0.35 + 0.9 * slow_.g) * (1.0 - 0.6 * min(vein_, 1.0)); }`,
  // Ru stein med lag og sprekker. Nær gløden er den svidd svart.
  stein: /* glsl */`
        vec3 chip_ = floor((dent_ + 0.5) * 7.0) / 7.0 - 0.43;
        wN = normalize(wN + (0.35 + 0.65 * near_) * (0.9 * chip_ + 0.5 * dent_));
        float band_ = texture2D(uNoise, vec2(vSpot.x * 0.3 + vSpot.z * 0.2, vSpot.y * 2.6 + slow_.r)).g;
        float line_ = abs(slow_.g + 0.6 * fast_.r - 0.80), web_ = fwidth(line_);
        float crack_ = (1.0 - smoothstep(0.0, 0.035 + 1.5 * web_, line_)) * 0.05 / (0.05 + web_);
        float hot_ = exp(-vLag.x * 0.42), beat_ = 0.62 + 0.38 * sin(uClock * 1.7 - vSpot.y * 5.0);
        outgoingLight = mix(outgoingLight, vec3(dot(outgoingLight, vec3(0.33))), 0.6) * (0.45 + 0.75 * band_) * (0.6 + 0.8 * fast_.g) * (1.0 - 0.8 * pit_) * (1.0 - 0.85 * crack_);
        outgoingLight *= 1.0 - 0.80 * hot_;
        outgoingLight = mix(outgoingLight, uSkinB * (0.5 + fast_.r), uBody.y * (1.0 - hot_) * smoothstep(0.45, 0.8, wN.y * 0.6 + slow_.r * 0.5)); // mose på toppen
        float dust_ = 0.0;
        // Leddene er malt som glør. De er skorpe med lys i sprekkene.
        float seam_ = smoothstep(0.10, 0.30, diffuseColor.r - diffuseColor.b), melt_ = smoothstep(0.40, 0.62, slow_.r * 0.3 + fast_.g * 0.7) * beat_ + 0.10;
        outgoingLight *= 1.0 - 0.96 * seam_;
        live_ += seam_ * mix(vec3(0.07, 0.012, 0.004), vec3(1.0, 0.30, 0.03), melt_ * melt_);
        live_ += (1.0 - seam_) * uSkinC * (1.6 * crack_ * smoothstep(0.22, 0.75, hot_) + 0.09 * hot_ * hot_) * beat_;`,
  // Hardt, blankt skall. Buster langs kanten på edderkoppen, rur og vann på krabben.
  skall: /* glsl */`
        wN = normalize(wN + near_ * (0.28 * dent_ + 0.30 * uBody.z * (vec3(fast_, slow_.r) - 0.5)));
        float spot_ = smoothstep(0.60, 0.72, fast_.r + 0.35 * (slow_.g - 0.5));
        outgoingLight *= (0.55 + 0.8 * slow_.r) * (1.0 - 0.80 * pit_) * (1.0 - 0.35 * spot_);
        ${DUST}
        float edge_ = 1.0 - max(dot(wN, eye_), 0.0);
        float run_ = uBody.z * smoothstep(0.52, 0.72, texture2D(uNoise, vec2(vSpot.x * 2.6 + vSpot.z * 2.1, vSpot.y * 0.35 + uClock * 0.16)).r);
        float slick_ = uBody.x * (1.0 - 0.8 * dust_) * (0.55 + 0.45 * slow_.g + 0.7 * run_);
        glare_ = slick_ * (0.25 + 1.1 * smoothstep(0.42, 0.62, fast_.g)) * (lamps_(wN, eye_, 130.0) * 0.75 + lamps_(wN, eye_, 18.0) * 0.05 + gleam_(reflect(-eye_, wN)) * (0.03 + 0.30 * pow(edge_, 4.0)));
        glare_ *= mix(vec3(1.0), vec3(0.75, 0.9, 1.1) + 0.35 * outgoingLight / (0.02 + dot(outgoingLight, vec3(0.33))), 0.5 * edge_);
        if (uMade.x > 0.0) { float hair_ = texture2D(uNoise, vec2(vSpot.x * 17.0 + vSpot.z * 13.0, vSpot.y * 21.0)).r; outgoingLight += uMade.x * near_ * smoothstep(0.55, 0.95, edge_) * smoothstep(0.5, 0.7, hair_) * vec3(0.10, 0.075, 0.05); }`,
  // Slimete hud som slipper lys gjennom seg. Der sanden har satt seg fast, er den matt.
  slim: /* glsl */`
        vec3 film_ = vec3(texture2D(uNoise, p1_ * 1.3 + vec2(0.0, uClock * 0.013)).r, texture2D(uNoise, p2_ * 1.3 + vec2(0.0, uClock * 0.011)).g, slow_.g) - 0.5;
        vec3 smooth_ = wN;
        wN = normalize(wN + (0.3 + 0.7 * near_) * (0.55 * dent_ + 0.55 * film_));
        outgoingLight *= (0.45 + 0.9 * slow_.r) * (0.65 + 0.6 * fast_.r) * (1.0 - 0.75 * pit_);
        ${DUST}
        float thin_1 = 1.0 - max(dot(smooth_, eye_), 0.0);
        glare_ = uBody.x * (1.0 - dust_) * (0.35 + 0.65 * smoothstep(0.35, 0.65, slow_.g)) * (lamps_(wN, eye_, 80.0) * 0.8 + lamps_(wN, eye_, 12.0) * 0.05 + gleam_(reflect(-eye_, wN)) * (0.05 + 0.30 * thin_1 * thin_1));
        live_ += outgoingLight * vec3(1.5, 0.75, 0.6) * room_(-eye_) * thin_1 * thin_1 * 0.7 * (1.0 - dust_); // lyset bak
        // Små prikker som tennes og slukner i bølger, som på dyr fra dypet.
        vec3 cell_ = floor(vSpot * 34.0), in_ = fract(vSpot * 34.0) - 0.5;
        float dot_ = smoothstep(0.36, 0.05, length(in_)) * step(0.86, fract(sin(dot(cell_, vec3(12.99, 78.23, 37.7))) * 43758.5)) * near_;
        live_ += uSkinC * uBody.z * dot_ * pow(0.5 + 0.5 * sin(uClock * 1.2 - vSpot.y * 4.0 + slow_.r * 5.0), 4.0) * (1.0 - dust_);`,
  // Pels i strå og tuster. Vingene er tynne nok til at lyset skinner gjennom, og da synes årene.
  pels: /* glsl */`
        float wing_ = uBody.w > 0.0 ? smoothstep(uBody.w, uBody.w + 0.08, abs(vSpot.x)) : 0.0;
        float comb_ = texture2D(uNoise, vec2(vSpot.x * 27.0 + vSpot.z * 23.0 + slow_.r * 3.0, vSpot.y * 4.2)).g, tuft_ = texture2D(uNoise, vec2(vSpot.x * 8.0 - vSpot.z * 7.1 + slow_.g * 2.0, vSpot.y * 2.3)).r;
        float strand_ = (comb_ + tuft_ - 1.0) * (1.0 - wing_);
        wN = normalize(wN + near_ * (vec3(strand_, -0.35 * abs(strand_), strand_ * 0.7) * 0.5 + 0.25 * dent_));
        outgoingLight *= mix((0.72 + 1.5 * near_ * strand_), 0.8 + 0.5 * fast_.r, wing_) * (1.0 - 0.75 * pit_);
        ${DUST}
        vec3 along_ = normalize(vec3(0.15, -1.0, 0.1) - wN * dot(vec3(0.15, -1.0, 0.1), wN) + 1e-3);
        float sheen_ = pow(max(0.0, 1.0 - pow(dot(along_, normalize(eye_ + vec3(0.0, 0.8, 0.0))), 2.0)), 7.0);
        glare_ = (1.0 - wing_) * uBody.x * gleam_(vec3(0.0, 1.0, 0.0)) * sheen_ * (0.01 + 0.06 * max(0.0, strand_ + 0.25)) * max(0.0, 0.4 + wN.y);
        float lugg_ = pow(1.0 - max(dot(wN, eye_), 0.0), 3.0) * (1.0 - wing_);
        glare_ += lugg_ * (outgoingLight + 0.012) * (uKey[0] + uKey[1] + gleam_(wN)) * 0.45 * (0.2 + 1.6 * max(0.0, strand_ + 0.2));
        if (wing_ > 0.0) {
          float line_ = abs(slow_.r + 0.7 * fast_.g - 0.85), web_ = fwidth(line_), vein_ = 1.0 - smoothstep(0.02, 0.10 + 2.0 * web_, line_);
          vec3 back_ = room_(-eye_);
          for (int i = 0; i < 2; i++) back_ += uKey[i] * pow(max(0.0, -dot(eye_, normalize(uKeyAt[i] - cameraPosition - vView))), 2.0) * 2.0;
          live_ += wing_ * back_ * vec3(0.26, 0.075, 0.035) * (1.0 - 0.75 * vein_ * uBody.z) * (0.5 + 0.7 * slow_.g) * (1.0 - pit_);
        }`,
  // Metall der den er grå, og slitt lær der den er brun. Kantene er skrapt blanke.
  metall: /* glsl */`
        float most_ = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b)), least_ = min(outgoingLight.r, min(outgoingLight.g, outgoingLight.b));
        float steel_ = smoothstep(0.52, 0.25, (most_ - least_) / (most_ + 0.01)) * (uBody.w > 0.0 ? uBody.w : 1.0);
        wN = normalize(wN + near_ * mix(0.7, 0.22, steel_) * dent_);
        float scratch_ = smoothstep(0.62, 0.75, texture2D(uNoise, vec2(vSpot.x * 7.0 + vSpot.y * 5.0, vSpot.z * 6.0 - vSpot.y * 1.7)).r) * near_;
        outgoingLight *= (0.6 + 0.7 * slow_.r) * (1.0 - 0.8 * pit_);
        outgoingLight = mix(outgoingLight, outgoingLight * 1.5 + 0.02, (peak_ * 0.9 + 0.3 * scratch_) * mix(0.5, 1.0, steel_));
        outgoingLight = mix(outgoingLight, outgoingLight * vec3(1.15, 0.7, 0.45), steel_ * smoothstep(0.55, 0.75, slow_.g) * 0.7); // rust
        ${DUST}
        float edge_ = 1.0 - max(dot(wN, eye_), 0.0), worn_ = (0.5 + 0.8 * peak_ + 0.4 * scratch_) * (1.0 - 0.85 * dust_) * uBody.x;
        glare_ = worn_ * mix(vec3(1.0), 0.5 + outgoingLight * 6.0, 0.6) * (lamps_(wN, eye_, mix(16.0, 60.0, steel_)) * mix(0.06, 0.8, steel_) + gleam_(reflect(-eye_, wN)) * mix(0.05, 0.30, steel_) * (0.4 + 0.9 * edge_ * edge_));`,
};

// Øyet: mørk ring, glød som ligger inne i det, og et vått gjenskinn. dark er de som er helt svarte og bare fanger lyset, som på edderkoppen.
const EYEBALL = /* glsl */`
        float far_ = length(vView); vec3 eye_ = -vView / far_, live_, glare_;
        if (dot(wN, eye_) < 0.0) wN = -wN; // noen øyne har normaler som peker innover
        float deep_ = max(dot(wN, eye_), 0.0), slit_ = 1.0;
        if (uMade.z > 0.5) slit_ = smoothstep(0.05, 0.16, abs(uMade.z < 1.5 ? vLag.x : vLag.y));
        slit_ = mix(1.0, slit_, smoothstep(14.0, 5.0, far_)); // langt unna er det bare et lys
        float ember_ = pow(deep_, 3.0) * (0.86 + 0.14 * sin(uClock * 1.3 + vSpot.y * 9.0));
        live_ = uSkinC * mix((0.10 + 1.25 * ember_) * slit_, 0.06 + 0.9 * pow(deep_, 6.0), uMade.y) + uSkinC.grb * 0.0;
        live_ += vec3(0.30, 0.24, 0.12) * pow(deep_, 12.0) * slit_ * (1.0 - uMade.y);
        glare_ = lamps_(wN, eye_, 160.0) * 0.9 + gleam_(reflect(-eye_, wN)) * (0.03 + 0.25 * pow(1.0 - deep_, 3.0));
        outgoingLight *= 0.02;`;
// Gløden mellom steinene: gult innerst, mørkt rødt ytterst, og en skorpe som driver over.
const MOLTEN = /* glsl */`
        float far_ = length(vView); vec3 eye_ = -vView / far_, live_, glare_ = vec3(0.0);
        vec2 m1_ = vSpot.xy + vSpot.z * vec2(0.71, 0.62);
        float melt_ = texture2D(uNoise, m1_ * 2.3 + vec2(0.0, uClock * 0.02)).r * 0.6 + texture2D(uNoise, m1_.yx * 5.1 - vec2(uClock * 0.03, 0.0)).g * 0.4;
        float heat_ = smoothstep(0.32, 0.70, melt_) * (0.62 + 0.38 * sin(uClock * 1.7 - vSpot.y * 5.0));
        if (vHead > 0.5 && dot(vLag.xyz, vLag.xyz) > 0.0) { if (dot(wN, eye_) < 0.0) wN = -wN; heat_ = 0.35 + 0.85 * pow(max(dot(wN, eye_), 0.0), 2.5) * (0.8 + 0.4 * melt_); }
        live_ = uGlow / max(uGlow.r, max(uGlow.g, max(uGlow.b, 0.01))) * mix(vec3(0.09, 0.02, 0.01), vec3(1.05, 0.70 + 0.35 * heat_ * heat_, 0.2), heat_ * heat_);
        outgoingLight *= 0.02;`;

// Setter stoffet inn i skyggeleggeren til figuren, se litMaterial i figur.js.
export function embody(shader, kin, uniforms) {
  Object.assign(shader.uniforms, uniforms, { uWet: { value: 0 } });
  shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 lag;\nvarying vec4 vLag;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLag = lag;');
  const own = kin === 'oye' ? EYEBALL : kin === 'glo' ? MOLTEN : `${START}${KIN[kin]}${END}`;
  shader.fragmentShader = shader.fragmentShader
    .replace('void main() {', `${TOOLS}\nvoid main() {`)
    .replace('// STOFF', own)
    .replace('uRim * 0.62', 'uRim * 0.20')
    // Lufta mellom dere: figuren går mot mørkt, og det som lyser i den, holder seg lengst.
    .replace('six + torch) + sheen + uGlow, uHaze * (0.02 + six * 0.55), uHazeMix);', `six + torch) + sheen${kin === 'stein' ? ' * (1.0 - seam_)' : ''} + glare_ + live_ * (1.0 - uPale), uHaze * (0.02 + six * 0.55) * 0.42 + live_ * 0.6, uHazeMix * 0.85);`);
}
