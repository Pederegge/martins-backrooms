// Plasmablasteren. Den er i høyre hånd når du ikke har sverd, og ellers i venstre: et kort, tungt våpen fullt av smeltet, lyseblått plasma.
// Trykk, og den skyter med en gang. Hold inne, så lader den opp. Slipp når den synger, og det kommer en stor kule som sprenges.
// Magasinet har ROUNDS skudd. Er det tomt, blir sluttstykket stående åpent til du trekker det tilbake og slipper.
// Du trenger bare å få tak et sted ved det og dra litt, og Y på samme kontroller lader også.
// Fiendene slipper mer plasma, se ammo.js. På skjermen lader du med Z, eller ved å klikke når den er tom.
// Minibossen skyter også. Kulene dens er store og trege, og du kan slå dem tilbake med sverdet.
import * as THREE from 'three';
import { HEIGHT } from '../verden/bane.js';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { loadFigure } from './figur.js';
import { fistAt } from './kropp.js';
import { HOLDS, LOADS } from './ladninger.js';
import { DARK, Kit, MIRROR, MIRROR_UNIFORMS, STEEL } from './klinge.js';

const AGAIN = 0.36;      // sekunder mellom skuddene. Tettere blir det mer enn tre glimt i sekundet
const [CALM, SOFT] = [1, 0.02]; // skyter noen igjen før så mange sekunder er gått, lyser glimtene bare så mye. Tre glimt per skudd ble ti blink i sekundet
export const ROUNDS = 8; // så mange skudd er det i magasinet
export const SPARE = 8;  // så mange har du i reserve når du får den
export const CARRY = 24;         // og så mange kan du bære
const COSTS = 4;         // et ladet skudd bruker så mange
const DEAR = 3;          // og så mange av ild, strøm eller syre
const DRY = 3.5;         // er du helt tom, lager den ett skudd selv hvert så mange sekunder, så du aldri står fast
const TRAVEL = 0.10;     // så langt går sluttstykket bakover, i meter
const HANDLE = [0, 0.165, 0.105]; // midten av håndtaket på det, målt fra hånden som holder
const NEAR = 0.25;       // så nær må den andre hånden være for å få tak. Armene forsterker, så det er 15 cm i stua
const WIDE = 0.42;       // og så nær når den er tom (25 cm i stua). Da er det ladingen du vil
const PULLED = 0.05;     // så langt må det trekkes for å lade, 3 cm i stua
const TUG = 0.02;        // står det alt åpent, holder det å dra så langt
const ASKEW = 0.7;       // drar du skjevt, teller så mye av veien
const SNAP = 0.25;       // sekunder til det smeller fram av seg selv når det er trukket langt nok
const QUICK = 0.75;      // sekunder ladingen tar med knappen
const PRESS = 0.22;      // så lenge må du holde før den begynner å lade
const FULL = 1.0;        // og så lenge til den er fulladet
const FAST = 21;         // farten på kulene dine, i meter i sekundet
const HEAVY = 15;        // og på den store
const SLOW = 3.4;        // og på dem som kommer mot deg
const FAR = 40;
const LEAN = 0.3;        // så mye heller grepet, i radianer
const MANY = 17;         // så mange kuler kan være i lufta
export const BLAST = 2.2; // så langt ut den store kulen når når den sprenges

const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
const spread = new THREE.Vector3();
const random = (much) => spread.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(2 * much);
const ahead = new THREE.Vector3(0, 0, -1);
const upward = new THREE.Vector3(0, 1, 0);
const [stretch, turned, placed, NOTHING] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Matrix4(), new THREE.Matrix4().makeScale(0, 0, 0)];
const clamp = THREE.MathUtils.clamp;
const mix = THREE.MathUtils.lerp;

const NOISE = `float hash(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); }
  float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y); }
  float boil(vec2 p) { return 0.6 * soft(p) + 0.3 * soft(p * 2.3 + 7.0) + 0.1 * soft(p * 5.1); }`;
// Smeltet plasma: hvitglødende i sprekkene, lyseblått rundt, og en mørk, størknet skorpe som flyter oppå.
// heat er hvor varmt det er, fra 0 til 1, og n hvor det er sprekk (0) og skorpe (1).
const MOLTEN = `vec3 molten(float n, float heat) {
    vec3 c = mix(vec3(0.004, 0.02, 0.07), vec3(0.02, 0.24, 0.85), smoothstep(0.75, 0.45, n) * smoothstep(0.0, 0.35, heat));
    c = mix(c, vec3(0.16, 0.78, 1.0), smoothstep(0.58, 0.36, n) * smoothstep(0.15, 0.6, heat));
    return mix(c, vec3(0.90, 1.0, 1.0) * 1.25, smoothstep(0.42, 0.20, n) * smoothstep(0.35, 0.9, heat));
  }`;
const PLASMA = [0.12, 0.62, 1];       // lyset fra plasmaet
// Ild, strøm og syre har samme form som plasmaet, men sin egen farge. uOwn er 1 når fargen er en annen enn den blå.
const DYE = 'uniform vec3 uDye; uniform float uOwn; vec3 dye(vec3 c) { float most = max(c.r, max(c.g, c.b)); return mix(c, uDye * most * 1.15 + vec3(0.75) * c.r, uOwn); }';
const dyes = () => ({ uDye: { value: new THREE.Vector3(1, 1, 1) }, uOwn: { value: 0 } });
const tint = ({ uDye, uOwn }, load) => { uOwn.value = load ? 1 : 0; if (load) uDye.value.set(...LOADS[load].colour); };
const MUZZLE = [0, 0.088, -0.40];     // foran munningen, målt fra hånden
const GUN = './figurer/blaster.glb';

// Sluttstykket: en sal over bakre del av løpet, med et tverrgående håndtak å gripe i, og et lite vindu som viser hvor mange skudd du har.
const GUNMETAL = [0.17, 0.19, 0.23]; // blåstål som resten av våpenet
// Merket på ladningen: en flamme, et lyn eller en dråpe.
export const BADGES = { ild: 'M0-34C6-18 24-10 22 10A22 22 0 0 1-22 10C-23-2-14-8-12-18-6-14-4-10-3-6 3-14 3-24 0-34Z', strom: 'M8-34-18 6H-3L-9 34 19-8H4Z', syre: 'M0-34C10-16 22-4 22 11A22 22 0 0 1-22 11C-22-4-10-16 0-34Z' };
export function badge(pen, load, count = null) {
  pen.save();
  pen.fillStyle = LOADS[load].css;
  if (count !== null) { pen.font = '800 58px system-ui, sans-serif'; pen.fillText(count, 38, 44); }
  pen.translate(count === null ? 0 : 92, count === null ? 0 : 40);
  pen.fill(new Path2D(BADGES[load]));
  pen.restore();
}

function slideMesh() {
  const kit = new Kit();
  const box = (at, size, tint, turn) => kit.add(new THREE.BoxGeometry(...size), tint, { at, turn });
  box([0, 0.152, 0.075], [0.066, 0.018, 0.150], DARK);
  for (const s of [-1, 1]) box([s * 0.047, 0.137, 0.075], [0.010, 0.040, 0.144], GUNMETAL, [0, 0, s * 0.42]);
  for (let i = 0; i < 6; i++) box([0, 0.163, 0.020 + i * 0.012], [0.052, 0.006, 0.0055], STEEL);
  // Håndtaket stikker ut på begge sider, riflet ytterst.
  kit.add(new THREE.CylinderGeometry(0.0085, 0.0085, 0.150, 12), STEEL, { at: [0, 0.165, 0.112], turn: [0, 0, Math.PI / 2] });
  for (const s of [-1, 1]) {
    kit.add(new THREE.CylinderGeometry(0.0150, 0.0135, 0.030, 14), DARK, { at: [s * 0.078, 0.165, 0.112], turn: [0, 0, Math.PI / 2] });
    for (const d of [-0.009, 0, 0.009]) kit.add(new THREE.TorusGeometry(0.0148, 0.0018, 5, 14), STEEL, { at: [s * 0.078 + d, 0.165, 0.112], turn: [0, Math.PI / 2, 0] });
  }
  box([0, 0.172, 0.132], [0.062, 0.042, 0.012], DARK, [-0.35, 0, 0]);
  const root = kit.mesh(new THREE.ShaderMaterial({
    uniforms: { ...MIRROR_UNIFORMS, uCall: { value: 0 } },
    vertexShader: 'attribute vec3 tint; varying vec3 vTint, vN, vWorld; void main() { vTint = tint; vN = mat3(modelMatrix) * normal; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float uCall; varying vec3 vTint, vN, vWorld; ${MIRROR}
      void main() {
        vec3 n = normalize(vN), view = normalize(cameraPosition - vWorld);
        gl_FragColor = vec4(vTint * room(reflect(-view, n)) * 1.1 + vTint * (0.16 + 0.10 * n.y) + vec3(1.0, 0.46, 0.05) * uCall * (0.75 + 0.75 * pow(1.0 - abs(dot(n, view)), 2.0)), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  const canvas = Object.assign(document.createElement('canvas'), { width: 128, height: 80 });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.054, 0.034), new THREE.MeshBasicMaterial({ map }));
  face.position.set(0, 0.1745, 0.1386);
  face.rotation.x = -0.35;
  root.add(face);
  root.userData.call = root.material.uniforms.uCall; // det lyser når det vil bli trukket
  let shown = '';
  // rounds er i magasinet, og spare er det du har i reserve. Med load viser det hvor mange du har av den ladningen, og merket for den.
  root.userData.write = (rounds, spare, load = null) => {
    if (shown === (shown = `${rounds}/${spare}/${load}`)) return;
    const pen = canvas.getContext('2d');
    pen.fillStyle = '#04080c';
    pen.fillRect(0, 0, 128, 80);
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    if (load) { badge(pen, load, rounds); map.needsUpdate = true; return; }
    pen.fillStyle = rounds ? '#7fe4ff' : '#ff5a30';
    pen.font = '800 58px system-ui, sans-serif';
    pen.fillText(rounds, 42, 44);
    pen.fillStyle = spare ? '#3f93b4' : '#ff5a30';
    pen.font = '700 32px system-ui, sans-serif';
    pen.fillText(spare, 98, 46);
    map.needsUpdate = true;
  };
  return root;
}

const READ = 5; // så nær må du være for å lese tallet, i meter

// Slår sammen delene av samme metall til én, så de tegnes i ett kall.
function sew(root, list, mark = null) {
  const shapes = list.map((m) => { m.updateMatrix(); const g = m.geometry.clone().applyMatrix4(m.matrix); mark?.(g, m); return g; });
  const mesh = new THREE.Mesh(mergeGeometries(shapes), list[0].material);
  root.remove(...list);
  root.add(mesh);
}

// Et helt våpen som bare ligger der, ett kall for hvert materiale.
export function sewn(root) {
  const parts = root.children.filter((m) => m.isMesh && m.visible && !m.children.length);
  for (const material of new Set(parts.map((m) => m.material))) {
    const list = parts.filter((m) => m.material === material);
    if (list.length > 1) sew(root, list);
  }
  return root;
}

// Våpenet er bygget i Blender (verktoy/lag_blaster.py). Løpet peker langs minus Z, og hånden er i origo.
// still er for den som bare ligger der: da sys delene sammen, og tallet i det lille vinduet tegnes først når du er nær nok til å lese det.
export function blasterMesh({ still = false } = {}) {
  const root = new THREE.Group();
  const uniforms = { uTime: { value: 0 }, uFlash: { value: 0 }, uCharge: { value: 0 }, uHot: { value: 0 }, uLeft: { value: 1 }, ...dyes() };
  const plasma = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: 'varying vec3 vAt; void main() { vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTime, uCharge, uHot, uFlash, uLeft; varying vec3 vAt; ${NOISE} ${MOLTEN} ${DYE}
      void main() {
        // Det siger bakover i kammeret og nedover i magasinet. Under lading går alt fortere.
        float run = uTime * (0.5 + 1.5 * uCharge);
        vec2 p = vec2(vAt.z + vAt.x * 0.7, vAt.y) * 44.0;
        float n = 0.6 * boil(p + vec2(-run * 1.6, run * 0.7)) + 0.4 * boil(p * 1.9 + vec2(run, run * 1.3));
        // Magasinet tømmes mens du skyter.
        float full = vAt.y < -0.012 ? smoothstep(0.03, -0.03, (vAt.y + 0.172) / 0.16 - uLeft) : 1.0;
        float heat = (0.62 + 0.3 * uCharge + 0.5 * uFlash) * mix(0.12, 1.0, full);
        vec3 c = molten(n - 0.12 * uCharge - 0.2 * uFlash, heat);
        c = mix(c, vec3(1.0, 0.30, 0.05) * (0.3 + 1.2 * n), uHot * step(-0.012, vAt.y));
        gl_FragColor = vec4(dye(c), 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const moved = { uBarrel: { value: new THREE.Vector3() }, uPull: { value: 0 } }; // så langt løpet og avtrekkeren har flyttet seg
  const armour = (map) => new THREE.ShaderMaterial({
    uniforms: { ...MIRROR_UNIFORMS, ...uniforms, ...moved, uMap: { value: map } },
    vertexShader: 'attribute float part; uniform vec3 uBarrel; uniform float uPull; varying vec2 vUv; varying vec3 vN, vWorld, vAt; void main() { vUv = uv; vAt = position; vN = mat3(modelMatrix) * normal; vec4 w = modelMatrix * vec4(position + (part > 1.5 ? vec3(0.0, 0.0, uPull) : uBarrel * part), 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform sampler2D uMap; uniform float uFlash, uHot, uCharge; varying vec2 vUv; varying vec3 vN, vWorld, vAt; ${MIRROR} ${DYE}
      void main() {
        vec3 n = normalize(vN), view = normalize(cameraPosition - vWorld), tint = texture2D(uMap, vUv).rgb;
        vec3 c = tint * room(reflect(-view, n)) * 2.3 + tint * (0.30 + 0.22 * n.y);
        // Lyset fra kammeret og munningen legger seg på metallet, og munningen gløder rødt når den er varm.
        float near = exp(-24.0 * length(vAt - vec3(0.0, 0.07, -0.13))) + 1.6 * uFlash * exp(-9.0 * length(vAt - vec3(0.0, 0.09, -0.36)));
        c += tint * dye(vec3(0.12, 0.62, 1.0)) * near * (1.6 + 2.0 * uCharge) + vec3(1.0, 0.16, 0.02) * uHot * smoothstep(-0.24, -0.35, vAt.z) * 0.45;
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const parts = {};
  loadFigure(GUN).then((file) => {
    let steel = null;
    file.scene.traverse((o) => {
      if (!o.isMesh) return;
      steel ??= o.material.map && armour(o.material.map);
      const mesh = parts[o.name] = new THREE.Mesh(o.geometry, o.name === 'Plasma' ? plasma : (steel ??= armour(o.material.map)));
      mesh.position.copy(o.position);
      mesh.quaternion.copy(o.quaternion);
      root.add(mesh);
    });
    // Alt metallet er ett stykke. Løpet og avtrekkeren rører seg når du skyter, og punktene deres vet hvilken del de hører til.
    const metal = Object.values(parts).filter((m) => m.material === steel);
    const part = (m) => (m === parts.Lop ? 1 : m === parts.Avtrekker ? 2 : 0);
    sew(root, metal, (g, m) => g.setAttribute('part', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(part(m)), 1)));
  }).catch(console.error);
  // Kulen som vokser foran munningen, og glansen rundt.
  const [orb, blob] = [boltMesh(PLASMA), blobMesh()];
  orb.position.set(...MUZZLE);
  blob.position.set(...MUZZLE);
  const slide = slideMesh();
  slide.userData.write(ROUNDS, SPARE);
  root.add(orb, blob, slide);
  if (still) slide.add(new THREE.LOD().addLevel(slide.children[0], 0).addLevel(new THREE.Group(), READ));
  return {
    root, uniforms, slide,
    // Hvilken ladning den har i seg. Uten er det vanlig plasma.
    load(kind) {
      tint(uniforms, kind);
      tint(blob.material.uniforms, kind);
      orb.material.uniforms.uColour.value.set(...(kind ? LOADS[kind].colour : PLASMA));
    },
    // spent er hvor mye av magasinet som er brukt, charge hvor mye den har ladet, og open hvor langt bak sluttstykket er. Alt fra 0 til 1.
    update(delta, { spent = 0, charge = 0, open = 0, flash = 0, kick = 0 } = {}) {
      uniforms.uTime.value += delta * (1 + 2 * charge);
      uniforms.uFlash.value = flash;
      uniforms.uCharge.value = Math.max(charge, 0.35 * flash);
      uniforms.uLeft.value = mix(uniforms.uLeft.value, 1 - spent, Math.min(1, delta * 12));
      slide.position.z = TRAVEL * Math.max(open, 0.55 * Math.min(1, kick) ** 2); // det slår bakover for hvert skudd
      this.lid = mix(this.lid ?? 0, open, Math.min(1, delta * 14));
      const shake = charge > 0.9 ? 0.0014 * Math.sin(uniforms.uTime.value * 60) : 0;
      moved.uBarrel.value.set(shake, 0, 0.042 * Math.min(1, kick) ** 2 - 0.012 * charge); // løpet slår bakover
      moved.uPull.value = 0.006 * Math.max(charge > 0 ? 1 : 0, kick);
      orb.visible = charge > 0.03 || flash > 0.05;
      orb.material.uniforms.uSize.value = 0.16 * charge + 0.24 * flash * (1 - charge);
      orb.material.uniforms.uTime.value += delta * (1 + 2 * charge);
      blob.visible = charge > 0.05;
      blob.scale.setScalar(0.004 + 0.095 * charge);
      blob.material.uniforms.uTime.value += delta * (1 + 2 * charge);
      orb.position.x = blob.position.x = shake;
    },
  };
}

// En klump av smeltet plasma som bølger og drypper. Den er tett, ikke bare lys, så du ser at det er noe som flyr.
// Den er 1 i radius, og framover er minus Z.
function blobMesh() {
  const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 5), new THREE.ShaderMaterial({
    uniforms: { uTime: { value: Math.random() * 20 }, uLong: { value: 0 }, ...dyes() },
    vertexShader: `uniform float uTime, uLong; varying vec3 vAt, vN, vV;
      float lump(vec3 p) { return sin(p.x * 2.9 + uTime * 7.0) * sin(p.y * 3.3 - uTime * 5.0) + 0.6 * sin(p.z * 4.1 + uTime * 11.0) * sin(p.x * 5.3 + 1.0 + uTime * 3.0) + 0.35 * sin(p.y * 8.0 + p.z * 6.0 - uTime * 13.0); }
      vec3 shape(vec3 p) {
        vec3 q = p * (1.0 + 0.17 * lump(p));
        float back = max(0.0, p.z);                       // bakenden trekkes ut til en seig dråpe
        q.xy *= 1.0 - 0.62 * uLong * back * back;
        q.xy += 0.22 * uLong * back * back * vec2(sin(uTime * 17.0 + p.z * 3.0), cos(uTime * 14.0 + p.z * 4.0));
        q.z += 2.1 * uLong * back * back;
        return q;
      }
      void main() {
        vAt = position;
        vec3 n = normalize(position), t = normalize(abs(n.y) < 0.9 ? cross(n, vec3(0.0, 1.0, 0.0)) : cross(n, vec3(1.0, 0.0, 0.0))), u = cross(n, t);
        vec3 p = shape(n);
        vec3 slope = cross(shape(normalize(n + 0.06 * t)) - p, shape(normalize(n + 0.06 * u)) - p);
        vN = normalMatrix * normalize(slope * sign(dot(slope, n)));
        vec4 w = modelViewMatrix * vec4(p, 1.0);
        vV = -w.xyz;
        gl_Position = projectionMatrix * w;
      }`,
    fragmentShader: `uniform float uTime; varying vec3 vAt, vN, vV; ${NOISE} ${MOLTEN} ${DYE}
      void main() {
        float face = max(dot(normalize(vN), normalize(vV)), 0.0);
        vec3 p = vAt * 1.9;
        float flow = uTime * 2.2;
        // To retninger, så det ikke blir en skjøt på kulen.
        float n = mix(boil(p.xy * 1.6 + vec2(0.0, flow)), boil(vec2(atan(p.y, p.x) * 1.3, p.z * 1.5 - flow * 1.6)), smoothstep(0.9, 0.3, abs(vAt.z)));
        float crack = abs(n - 0.5) * 3.4;                 // sprekkene mellom flakene av skorpe
        vec3 c = molten(clamp(crack * 0.9 + 0.12, 0.0, 1.0), 1.0);
        c += vec3(0.10, 0.60, 1.0) * pow(1.0 - face, 2.0) * 1.1 + vec3(0.7, 0.95, 1.0) * pow(face, 14.0) * 0.35;
        gl_FragColor = vec4(dye(c), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.visible = false;
  return mesh;
}

// Klatter av plasma: de drypper av kulene, spruter der de treffer, faller, og blir liggende og kjølner.
const GLOBS = 90;
class Globs {
  constructor(scene) {
    const g = new THREE.IcosahedronGeometry(1, 2);
    this.heat = new THREE.InstancedBufferAttribute(new Float32Array(GLOBS), 1);
    g.setAttribute('heat', this.heat);
    this.mesh = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({
      uniforms: dyes(),
      vertexShader: 'attribute float heat; varying float vHeat; varying vec3 vN, vV, vAt; void main() { vHeat = heat; mat4 m = modelViewMatrix * instanceMatrix; float seed = fract(float(gl_InstanceID) * 0.618) * 6.28; vec3 p = position; float w0 = atan(p.z, p.x); p.xz *= 1.0 + 0.30 * sin(w0 * 2.0 + seed) + 0.22 * sin(w0 * 3.0 - seed * 2.0) + 0.12 * sin(w0 * 5.0 + seed * 3.0); vAt = p + seed; vec4 w = m * vec4(p, 1.0); vN = mat3(m) * (normal / vec3(dot(instanceMatrix[0], instanceMatrix[0]), dot(instanceMatrix[1], instanceMatrix[1]), dot(instanceMatrix[2], instanceMatrix[2]))); vV = -w.xyz; gl_Position = projectionMatrix * w; }',
      fragmentShader: `varying float vHeat; varying vec3 vN, vV, vAt; ${NOISE} ${MOLTEN} ${DYE}
        void main() {
          float face = max(dot(normalize(vN), normalize(vV)), 0.0);
          gl_FragColor = vec4(dye(molten(0.1 + 2.4 * abs(boil(vAt.xz * 1.7 + vAt.y) - 0.5) + 0.25 * (1.0 - vHeat), vHeat) + vec3(0.08, 0.5, 1.0) * vHeat * pow(1.0 - face, 2.0)), 1.0);
          #include <colorspace_fragment>
        }`,
    }), GLOBS);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    scene.add(this.mesh);
    this.list = Array.from({ length: GLOBS }, () => ({ age: 1, life: 1, size: 0, at: new THREE.Vector3(), speed: new THREE.Vector3(), floor: 0, flat: 0 }));
    this.next = 0;
  }

  throw(at, speed, size, floor, life = 1.6) {
    const o = this.list[this.next];
    this.next = (this.next + 1) % GLOBS;
    o.at.copy(at);
    o.speed.copy(speed);
    Object.assign(o, { age: 0, life: life * (0.7 + 0.6 * Math.random()), size: size * (0.5 + Math.random()), floor, flat: 0 });
  }

  update(delta) {
    let live = false;
    this.list.forEach((o, i) => {
      if (o.age >= 1) { this.mesh.setMatrixAt(i, NOTHING); return; }
      live = true;
      o.age += delta / o.life;
      if (o.at.y > o.floor + 0.012) {
        o.speed.y -= 9.5 * delta;
        o.at.addScaledVector(o.speed, delta);
        if (o.at.y <= o.floor + 0.012) o.at.y = o.floor + 0.012;
      } else o.flat = Math.min(1, o.flat + delta * 9); // den flyter utover når den lander
      const s = o.size * Math.min(1, (1 - o.age) * 5);
      const fast = o.flat > 0 ? 0 : Math.min(1.2, o.speed.length() * 0.16);
      turned.setFromUnitVectors(upward, fast > 0.05 ? stretch.copy(o.speed).normalize() : upward);
      placed.compose(o.at, turned, stretch.set(s * (1 + 1.3 * o.flat) * (1 - 0.25 * fast), s * (1 + fast) * (1 - 0.8 * o.flat), s * (1 + 1.3 * o.flat) * (1 - 0.25 * fast)));
      this.mesh.setMatrixAt(i, placed);
      this.heat.setX(i, Math.max(0, 1 - o.age * 1.15));
    });
    this.mesh.visible = live;
    if (!live) return;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.heat.needsUpdate = true;
  }

  clear() { for (const o of this.list) o.age = 1; this.mesh.visible = false; }
}

// Lyset kulen kaster på gulvet under seg, og glimtet rundt et treff.
function gleam() {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { uOn: { value: 0 }, uColour: { value: new THREE.Vector3(...PLASMA) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
    vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float uOn; uniform vec3 uColour; varying vec2 vAt; void main() { float r = dot(vAt, vAt); gl_FragColor = vec4(uColour * uOn * exp(-4.5 * r) * smoothstep(1.0, 0.6, r), 1.0);\n#include <colorspace_fragment>\n}',
  }));
  mesh.visible = false;
  return mesh;
}

// En kule av plasma, sett fra alle kanter: hvit kjerne, kokende skall og en hale som river seg løs.
function boltMesh(colour) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    uniforms: { uColour: { value: new THREE.Vector3(...colour) }, uTail: { value: new THREE.Vector3() }, uSize: { value: 0.1 }, uTime: { value: Math.random() * 20 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `uniform vec3 uTail; uniform float uSize; varying vec2 vAt; varying float vLong;
      void main() {
        vAt = position.xy * 2.0;
        vec3 middle = modelMatrix[3].xyz;
        vec3 way = normalize(cameraPosition - middle);
        vec3 along = uTail - way * dot(uTail, way);
        float span = length(along);
        vec3 up = span > 0.001 ? along / span : vec3(0.0, 1.0, 0.0);
        vec3 aside = normalize(cross(up, way));
        float wide = uSize * 1.7;
        vLong = (span + 2.0 * wide) / (2.0 * wide); // hvor mange ganger lengre enn den er bred
        vec3 p = middle + aside * vAt.x * wide + up * (vAt.y * 0.5 + 0.5) * (span + 2.0 * wide) - up * wide;
        vAt.y = (vAt.y * 0.5 + 0.5) * 2.0 * vLong - 1.0; // kulen er rundt 0, og halen går oppover
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `uniform vec3 uColour; uniform float uTime; varying vec2 vAt; varying float vLong; ${NOISE}
      void main() {
        vec2 p = vAt * 1.7;
        float drawn = smoothstep(1.0, 1.5, vLong); // 0 er en rund kule som står stille
        float back = max(0.0, p.y) * drawn;
        float fade = clamp(1.0 - back / max(0.01, 1.7 * (2.0 * vLong - 1.0)), 0.0, 1.0);
        float n = boil(vec2(p.x * 1.6 + 3.0, p.y * 1.1 - uTime * 7.0));
        float w = boil(vec2(p.x * 0.8, p.y * 0.7 - uTime * 5.0)) - 0.5;
        // Avstand til kulen og halen, revet opp av støyen.
        float r = length(vec2((p.x + w * 0.5 * min(back, 2.0)) / mix(0.35, 1.0, fade), p.y > 0.0 ? p.y * (1.0 - drawn) : p.y));
        float body = r + 0.45 * (n - 0.5) * (1.0 + 0.6 * back);
        float shell = smoothstep(1.0, 0.45, body) * fade;
        float core = smoothstep(0.62, 0.15, body + 0.35 * back);
        float halo = exp(-2.2 * r * r) * fade * 0.35 * smoothstep(1.7, 1.1, max(abs(p.x), max(-p.y, p.y * (1.0 - drawn))));
        vec3 c = uColour * (shell * (0.7 + 0.9 * n) + halo) + mix(vec3(1.0), uColour, 0.2) * core * 1.2;
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.visible = false;
  return mesh;
}

// Der plasmaet treffer: et skall som sprenger seg utover, og et sår som gløder og blir kaldt.
class Splash {
  constructor(scene) {
    this.rest = 0;
    const make = (geometry, fragmentShader, more = {}) => {
      const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
        uniforms: { uAge: { value: 1 }, uSeed: { value: 0 }, uFlow: { value: 0 }, uPlasma: { value: 1 }, uSoft: { value: 1 }, uColour: { value: new THREE.Vector3() } }, transparent: true, depthWrite: false,
        vertexShader: `uniform float uSeed; varying vec2 vUv; varying vec3 vN, vV; void main() { vUv = uv; vec3 p = position; ${more.lumpy ? 'p *= 0.75 + 0.30 * sin(p.x * 3.1 + uSeed) * sin(p.y * 3.7 - uSeed) + 0.22 * sin(p.z * 5.3 + uSeed * 2.0) + 0.12 * sin(p.x * 9.0 + p.y * 8.0);' : ''} vec4 w = modelViewMatrix * vec4(p, 1.0); vN = normalMatrix * normal; vV = -w.xyz; gl_Position = projectionMatrix * w; }`,
        fragmentShader: `uniform float uAge, uSeed, uPlasma, uSoft; uniform vec3 uColour; varying vec2 vUv; varying vec3 vN, vV; ${NOISE} ${MOLTEN} ${fragmentShader}`, ...more.look,
      }));
      mesh.visible = false;
      mesh.frustumCulled = false;
      scene.add(mesh);
      return { mesh, age: 1, life: 1, size: 1 };
    };
    this.balls = Array.from({ length: 4 }, () => make(new THREE.IcosahedronGeometry(1, 5), `void main() {
      float face = abs(dot(normalize(vN), normalize(vV)));
      float n = boil(vUv * vec2(9.0, 7.0) + uSeed + uAge * 1.5);
      float torn = smoothstep(0.25 + uAge * 0.7, 0.45 + uAge * 0.7, n);
      float hot = pow(1.0 - uAge, 3.0);
      vec3 c = uColour * (0.3 + 1.1 * n + 0.9 * pow(1.0 - face, 1.5)) + mix(vec3(1.0), uColour, 0.2) * hot * (0.25 + 0.8 * smoothstep(0.45, 0.75, n)) * face;
      gl_FragColor = vec4(c * torn * (1.0 - uAge) * smoothstep(0.15, 0.85, face) * 0.6 * uSoft, 1.0);
      #include <colorspace_fragment>
    }`, { lumpy: true, look: { blending: THREE.AdditiveBlending } }));
    // Såret: plasmaet klasker ut til en klatt, renner nedover veggen, og størkner til en mørk skorpe.
    this.scars = Array.from({ length: 8 }, () => make(new THREE.PlaneGeometry(1, 1), `uniform float uFlow; void main() {
      vec2 p = (vUv * 2.0 - 1.0) * 1.25 - vec2(0.0, 0.45 * uFlow);
      float w = atan(p.y, p.x), r = length(p);
      float out_ = 1.0 - pow(1.0 - clamp(uAge * 14.0, 0.0, 1.0), 3.0);
      float edge = (0.20 + 0.20 * soft(vec2(w * 2.2 + uSeed, uSeed)) + 0.22 * pow(soft(vec2(w * 5.0 - uSeed, 3.0 + uSeed)), 4.0) + 0.10 * uAge * (1.0 - uFlow)) * out_;
      float d = (edge - r) * 6.0;
      // Strimene. Hver av dem har sin egen lengde og fart, og en tung dråpe nederst.
      for (int i = 0; i < 6; i++) {
        float k = float(i), x = (k - 2.5) * 0.095 + 0.05 * (hash(vec2(k, uSeed)) - 0.5);
        float end = -(0.22 + 1.40 * hash(vec2(k * 3.1, uSeed))) * (1.0 - exp(-uAge * (3.0 + 5.0 * hash(vec2(k, 2.0 + uSeed))))) * uFlow;
        float side = abs(p.x - x - 0.012 * sin(p.y * 14.0 + k * 2.0));
        float wide = 0.026 + 0.022 * smoothstep(0.16, 0.0, p.y - end);
        float s = p.y > end ? wide - side : wide - length(vec2(side, p.y - end));
        if (p.y < 0.05) d = max(d, s * 26.0 * uFlow);
      }
      float on = smoothstep(0.0, 0.16, d), thick = smoothstep(0.0, 0.9, d);
      float n = boil(p * 7.0 + vec2(uSeed, uSeed + uAge * 2.5 * uFlow));
      float heat = clamp(1.25 * exp(-uAge * 3.4) + 0.35 * thick * exp(-uAge * 2.8), 0.0, 1.0);
      vec3 c = uPlasma > 0.5 ? molten(0.12 + 1.9 * abs(n - 0.5) + 0.45 * (1.0 - thick) * uAge, heat) : mix(vec3(0.02), uColour * (0.6 + n), heat);
      c += vec3(0.05, 0.10, 0.14) * smoothstep(0.55, 0.75, n) * on;    // blank skorpe
      float glow = uSoft * exp(-5.0 * r) * heat * (1.0 - on) * smoothstep(1.2, 0.7, max(abs(vUv.x * 2.0 - 1.0), abs(vUv.y * 2.0 - 1.0)) * 1.25);
      float gone = 1.0 - smoothstep(0.8, 1.0, uAge);
      gl_FragColor = vec4((c * on + uColour * glow * 0.6) * gone, on * gone);
      #include <colorspace_fragment>
    }`, { look: { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } }));
    this.lights = Array.from({ length: 4 }, () => { const mesh = gleam(); scene.add(mesh); return { mesh, on: 0 }; });
    this.turn = 0;
  }

  // way er veien kulen kom, og flat er flaten den traff, om den traff en.
  hit(at, colour, size, flat = null, plasma = true) {
    const soft = this.rest > 0 ? SOFT : 1;
    this.rest = CALM;
    const ball = this.balls[this.turn % this.balls.length];
    this.start(ball, at, colour, size * 0.75, 0.26 + 0.10 * size);
    ball.mesh.material.uniforms.uSoft.value = soft;
    ball.mesh.rotation.set(Math.random() * 6, Math.random() * 6, 0);
    if (flat) {
      const scar = this.scars[this.turn % this.scars.length];
      const wall = Math.abs(flat.y) < 0.5;
      this.start(scar, at, colour, 1.1 + 1.0 * size, plasma ? 6 : 4);
      scar.mesh.position.addScaledVector(flat, 0.03);
      if (wall) {
        scar.mesh.position.y -= 0.18 * scar.size; // plass til strimene
        scar.mesh.quaternion.setFromRotationMatrix(placed.makeBasis(stretch.crossVectors(upward, flat), upward, flat));
      } else scar.mesh.quaternion.setFromUnitVectors(a.set(0, 0, 1), flat);
      scar.mesh.scale.setScalar(scar.size);
      scar.mesh.material.uniforms.uFlow.value = wall ? 1 : 0;
      scar.mesh.material.uniforms.uPlasma.value = plasma ? 1 : 0;
      scar.mesh.material.uniforms.uSoft.value = soft;
      const light = this.lights[this.turn % this.lights.length];
      light.on = Math.sqrt(soft);
      light.mesh.position.copy(at).addScaledVector(flat, 0.025);
      light.mesh.quaternion.copy(scar.mesh.quaternion);
      light.mesh.scale.setScalar(1.1 + 1.0 * size);
      light.mesh.material.uniforms.uColour.value.copy(colour);
    }
    this.turn++;
  }

  start(o, at, colour, size, life) {
    Object.assign(o, { age: 0, life, size });
    o.mesh.position.copy(at);
    o.mesh.visible = true;
    o.mesh.material.uniforms.uColour.value.copy(colour);
    o.mesh.material.uniforms.uSeed.value = Math.random() * 40;
  }

  update(delta) {
    this.rest = Math.max(0, this.rest - delta);
    for (const o of [...this.balls, ...this.scars]) {
      if (!o.mesh.visible) continue;
      o.age += delta / o.life;
      o.mesh.visible = o.age < 1;
      o.mesh.material.uniforms.uAge.value = Math.min(1, o.age);
    }
    for (const o of this.lights) {
      o.on = Math.max(0, o.on - delta * 1.6);
      o.mesh.visible = o.on > 0;
      o.mesh.material.uniforms.uOn.value = 0.6 * o.on * o.on;
    }
    for (const o of this.balls) if (o.mesh.visible) o.mesh.scale.setScalar(o.size * (1 - (1 - o.age) ** 3) + 0.02);
  }

  clear() {
    for (const o of [...this.balls, ...this.scars]) { o.age = 1; o.mesh.visible = false; }
    for (const o of this.lights) { o.on = 0; o.mesh.visible = false; }
  }
}

// Siktet: en ring av lys der skuddet kommer til å treffe, og en svak stråle fra munningen og et stykke fram.
// Ringen er like stor uansett avstand. Den blir rød og trekker seg sammen når den ligger på en fiende.
class Sight {
  constructor(scene) {
    this.uniforms = { uOn: { value: 0 }, uLock: { value: 0 }, uCharge: { value: 0 }, uHot: { value: 0 } };
    const look = { transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending };
    this.ring = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: this.uniforms, ...look,
      vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uOn, uLock, uCharge, uHot; varying vec2 vAt;
        float line(float d, float w) { return smoothstep(w + 0.035, w, abs(d)); }
        void main() {
          float r = length(vAt), w = atan(vAt.x, vAt.y) / 6.2832; w += step(w, 0.0);
          float big = mix(0.74, 0.52, uLock);
          float gaps = smoothstep(0.035, 0.055, abs(fract(w * 4.0 + 0.5) - 0.5)); // fire åpninger i ringen
          float shape = smoothstep(0.10, 0.06, r) + line(r - big, 0.030) * gaps;
          vec2 q = abs(vAt);
          shape += line(min(q.x, q.y), 0.020) * step(big - 0.14, max(q.x, q.y)) * step(max(q.x, q.y), big + 0.12);
          shape += line(r - 0.90, 0.045) * step(w, uCharge) * step(0.01, uCharge);          // fylles mens du lader
          vec3 c = mix(vec3(0.25, 0.80, 1.0), vec3(1.0, 0.16, 0.08), uLock);
          c = mix(c, vec3(1.0, 0.42, 0.05) * 0.45, uHot);
          gl_FragColor = vec4(c * min(shape, 1.0) * uOn, 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    this.beam = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), new THREE.ShaderMaterial({
      uniforms: this.uniforms, ...look, depthTest: true, side: THREE.DoubleSide,
      vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uOn, uLock, uHot; varying vec2 vAt; void main() {
        float a = pow(1.0 - vAt.y, 1.6) * smoothstep(1.0, 0.0, abs(vAt.x * 2.0 - 1.0)) * smoothstep(0.0, 0.04, vAt.y);
        gl_FragColor = vec4(mix(vec3(0.12, 0.50, 0.75), vec3(0.75, 0.10, 0.05), uLock) * a * uOn * (1.0 - 0.8 * uHot) * 0.55, 1.0);
        #include <colorspace_fragment>
      }`,
    }));
    this.ring.renderOrder = 850;
    for (const o of [this.ring, this.beam]) { o.frustumCulled = false; o.visible = false; scene.add(o); }
    this.far = 8;
  }

  // way er skuddets vei, far hvor langt det går før det treffer noe, og locked om det er en fiende.
  update(delta, { on, from, way, far = 8, locked = false, eyes, charge = 0, hot = false, beam = true }) {
    const { uniforms } = this;
    uniforms.uOn.value = on ? Math.min(1, uniforms.uOn.value + delta * 6) : 0;
    this.ring.visible = on;
    this.beam.visible = on && beam;
    if (!on) return;
    const soft = Math.min(1, delta * 18);
    uniforms.uLock.value += ((locked ? 1 : 0) - uniforms.uLock.value) * soft;
    uniforms.uHot.value += ((hot ? 1 : 0) - uniforms.uHot.value) * soft;
    uniforms.uCharge.value = charge;
    this.far += (far - this.far) * soft; // ringen glir utover og innover, den hopper ikke
    this.ring.position.copy(from).addScaledVector(way, this.far);
    this.ring.scale.setScalar(Math.max(0.05, 0.034 * this.ring.position.distanceTo(eyes)));
    this.ring.quaternion.setFromRotationMatrix(placed.lookAt(eyes, this.ring.position, upward));
    const long = Math.min(6, this.far);
    // Strålen er en smal strimmel som snur flatsiden mot deg.
    const aside = stretch.subVectors(eyes, from).cross(way).normalize();
    this.beam.quaternion.setFromRotationMatrix(placed.makeBasis(aside, way, c.crossVectors(aside, way)));
    this.beam.position.copy(from);
    this.beam.scale.set(0.012, long, 1);
  }
}

export class Blaster {
  constructor(scene) {
    this.model = blasterMesh();
    this.root = this.model.root;
    this.root.visible = false;
    this.owned = false;
    this.bolts = Array.from({ length: MANY }, (_, i) => ({ mesh: boltMesh(i < 6 ? PLASMA : [1, 0.2, 0.06]), blob: i < 6 ? blobMesh() : null, light: gleam(), mine: i < 6, live: false, at: new THREE.Vector3(), way: new THREE.Vector3(), gone: 0 }));
    this.sight = new Sight(scene);
    this.splash = new Splash(scene);
    this.globs = new Globs(scene);
    scene.add(this.root, ...this.bolts.flatMap((o) => [o.mesh, o.light, ...(o.blob ? [o.blob] : [])]));
    this.onSound = () => {}; // 'lad', 'damp' og 'klar'
    this.reset();
  }

  // Fullt magasin og litt i reserve, slik det er når du får den.
  refill() {
    this.rounds = ROUNDS;
    this.spare = Math.max(this.spare ?? 0, SPARE);
  }

  // Du fant mer plasma. Svarer med hvor mye det ble plass til.
  gain(n, most = CARRY) {
    const was = this.spare;
    this.spare = Math.max(was, Math.min(most, was + n));
    return this.spare - was;
  }

  // Du fant ild, strøm eller syre. Den settes i med en gang.
  take(load, n) {
    const was = this.extra[load];
    this.extra[load] = Math.min(HOLDS, was + n);
    if (this.extra[load] > was) this.put(load);
    return this.extra[load] - was;
  }

  put(load) {
    this.load_ = load;
    this.holding = false;
    this.model.load(load);
  }

  // Bytter til den neste ladningen du har. Etter den siste kommer det vanlige plasmaet.
  swap() {
    const have = [null, ...Object.keys(LOADS).filter((k) => this.extra[k] > 0)];
    if (have.length < 2) return false;
    this.put(have[(have.indexOf(this.loaded) + 1) % have.length]);
    this.onSound('bytte');
    return true;
  }

  // Hva som er i den nå: ild, strøm, syre eller ingenting ekstra.
  get loaded() { return this.load_ && this.extra[this.load_] > 0 ? this.load_ : null; }

  // Så mange skudd kan du skyte før du må lade.
  get shots() { return this.loaded ? this.extra[this.loaded] : this.rounds; }

  reset() {
    this.spare = 0;
    this.extra = { ild: 0, strom: 0, syre: 0 };
    this.put(null);
    this.refill();
    this.wait = this.dry = this.rest = 0;
    this.open = 0;          // hvor langt bak sluttstykket er, fra 0 til 1
    this.grip = null;       // hvor den andre hånden tok tak i det
    this.cocked = 0;        // så lenge har det vært trukket langt nok til å lade
    this.close = false;     // den andre hånden er nær nok til å ta tak
    this.busy = 0;          // ladingen med knappen
    this.flash = 0;
    this.kick = 0;
    this.held = this.paid = 0;
    this.holding = false;
    this.splash.clear();
    this.globs.clear();
    for (const o of this.bolts) this.stop(o);
  }

  stop(bolt) {
    bolt.live = bolt.mesh.visible = bolt.light.visible = false;
    if (bolt.blob) bolt.blob.visible = false;
  }

  // Hvor mye den har ladet, fra 0 til 1.
  get charge() { return this.holding && this.shots + this.paid >= this.dear ? clamp((this.held - PRESS) / FULL, 0, 1) : 0; }

  get empty() { return this.shots <= 0; }

  // Så mange skudd koster det store.
  get dear() { return this.loaded ? DEAR : COSTS; }

  // Er den tom og den andre hånden nær? Da er grepet til å lade med, ikke til å klatre med.
  get wants() { return this.close && this.empty; }

  // Fyller magasinet fra reserven.
  load() {
    const more = Math.min(ROUNDS - this.rounds, this.spare);
    this.rounds += more;
    this.spare -= more;
    return more;
  }

  // Den andre hånden trekker sluttstykket. pull er sann mens den griper. Svarer sant så lenge den har tak.
  rack(hand, pull, delta = 0) {
    const { root } = this;
    if (!this.owned || !root.visible || !hand) { this.letGo(); this.close = false; return false; }
    const at = root.worldToLocal(a.copy(hand.position).addScaledVector(hand.direction, 0.07));
    if (this.grip === null) {
      const able = this.busy <= 0 && this.rounds < ROUNDS && this.spare > 0;
      const was = this.close;
      this.close = able && at.distanceTo(b.set(...HANDLE).setZ(HANDLE[2] + TRAVEL * this.open)) < (this.empty ? WIDE : NEAR);
      if (this.close && !was && this.empty) this.onSound('ved');
      // Er den tom, gjør det ikke noe om hånden alt var lukket da den kom.
      const takes = this.close && pull && (this.empty || !this.pulling);
      this.pulling = pull;
      if (!takes) return false;
      this.grip = at.clone();
      this.from = this.open;
      this.cocked = 0;
      this.onSound('grep');
      return true;
    }
    this.pulling = pull;
    if (!pull) { this.letGo(); return false; }
    const back = at.z - this.grip.z;
    const pulled = Math.max(back, ASKEW * at.distanceTo(this.grip));
    this.open = clamp(this.from + pulled / TRAVEL, 0, 1);
    // Står det alt åpent, er det nok å dra litt til.
    if (this.cocked) this.cocked += delta;
    else if (pulled > (this.from < 0.5 ? PULLED : TUG)) { this.cocked = 0.001; this.onSound('trekk'); }
    if (this.cocked > SNAP) { this.letGo(); return false; }
    return true;
  }

  // Hånden slapp sluttstykket. Var det trukket langt nok, smeller det fram og magasinet er fullt.
  letGo() {
    if (this.grip === null) return;
    this.grip = null;
    if (this.cocked) this.shut();
    this.cocked = 0;
  }

  shut() {
    const more = this.load();
    this.wait = 0.12;
    this.onSound(more ? 'ladet' : 'tom');
  }

  // Lader med knappen.
  reload() {
    if (this.busy > 0 || this.grip !== null || this.rounds === ROUNDS || !this.spare || !this.owned) return false;
    this.busy = QUICK;
    this.holding = false;
    this.onSound('trekk');
    return true;
  }

  // Holder den i hånden side, eller nede på den siden av bildet på skjermen.
  carry(delta, hand, camera, big = 1, side = 'L') {
    const { root } = this;
    this.splash.update(delta);
    this.globs.update(delta);
    this.wait = Math.max(0, this.wait - delta);
    this.rest = Math.max(0, this.rest - delta);
    const was = this.held;
    if (this.holding && this.owned) this.held += delta;
    if (was < PRESS && this.held >= PRESS && this.shots + this.paid >= this.dear) this.onSound('lad');
    if (this.busy > 0) { this.busy -= delta; if (this.busy <= 0) this.shut(); }
    this.dry = this.owned && this.empty && !this.spare ? this.dry + delta : 0;
    if (this.dry > DRY) { this.rounds = 1; this.dry = 0; this.onSound('ladet'); }
    // Er det tomt, står det åpent. Ellers smeller det fram igjen.
    if (this.grip === null) {
      const goal = this.busy > 0 ? Math.sin(Math.PI * clamp(this.busy / QUICK, 0, 1)) : this.empty ? 0.8 : 0;
      this.open = this.busy > 0 ? Math.max(goal, this.empty ? 0.8 : 0) : mix(this.open, goal, Math.min(1, delta * 30));
    }
    this.flash = Math.max(0, this.flash - delta * 6);
    this.kick = Math.max(0, this.kick - delta * 3.6);
    root.shown = root.visible;
    root.visible = this.owned && Boolean(hand || camera);
    if (!root.visible) return;
    const kick = this.kick * this.kick;
    if (hand) {
      const up = hand.up ?? THREE.Object3D.DEFAULT_UP;
      // Neven ligger rundt pistolgrepet, som heller litt bakover.
      hand.thumb = up.clone().multiplyScalar(Math.cos(LEAN)).addScaledVector(hand.direction, Math.sin(LEAN));
      hand.fingers = hand.direction.clone().multiplyScalar(Math.cos(LEAN)).addScaledVector(up, -Math.sin(LEAN));
      hand.hold = 0.92;
      hand.position.addScaledVector(hand.direction, -0.10 * kick);
      fistAt(side, hand, hand.fingers, hand.thumb, big, root.position).addScaledVector(up, 0.042 * big).addScaledVector(hand.direction, 0.028 * big);
      root.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(a.set(0, 0, 0), hand.direction, up));
    } else {
      const to = side === 'R' ? 1 : -1;
      this.across = root.shown ? mix(this.across, to, Math.min(1, delta * 16)) : to; // bytter den hånd, glir den over
      root.position.set(0.23 * this.across, -0.27, -0.46 + 0.17 * kick).applyMatrix4(camera.matrixWorld);
      camera.getWorldQuaternion(root.quaternion);
      root.rotateY(0.10 * this.across);
    }
    root.rotateX(0.34 * kick - 0.05 * Math.sin(Math.min(1, this.kick) * Math.PI)); // munningen slår opp, og faller litt for langt ned igjen
    root.rotateZ(0.05 * kick);
    root.scale.setScalar(big);
    root.updateMatrixWorld(true);
    this.model.slide.userData.write(this.shots, this.spare, this.loaded);
    // Er den tom, puster et gult lys i sluttstykket. Det lyser helt når hånden er nær nok.
    this.calls = (this.calls ?? 0) + delta;
    const calls = this.empty && this.spare && this.busy <= 0 && !this.cocked ? (this.close || this.grip !== null ? 1 : 0.4 + 0.25 * Math.sin(this.calls * 5)) : 0;
    this.model.slide.userData.call.value = mix(this.model.slide.userData.call.value, calls, Math.min(1, delta * 14));
    this.model.update(delta, { spent: 1 - this.shots / (this.loaded ? HOLDS : ROUNDS), charge: this.charge, open: this.open, flash: this.flash, kick: this.kick });
  }

  // Munningen og veien løpet peker.
  barrel(from, way) {
    from.set(...MUZZLE).applyMatrix4(this.root.matrixWorld);
    way.copy(ahead).applyQuaternion(this.root.quaternion);
  }

  get ready() { return this.owned && this.root.visible && this.wait <= 0 && !this.empty && this.busy <= 0 && this.grip === null; }

  // Et trykk skyter med en gang, dit løpet peker. Svarer 'skudd' når det gikk av.
  fire(aim = null) {
    this.held = 0;
    this.holding = this.ready;
    this.paid = this.ready ? 1 : 0; // det første skuddet er med i det store
    return this.ready ? this.shot(aim, 0) : false;
  }

  // Slipper avtrekkeren. Er den ladet nok, kommer den store kulen. Svarer 'stor' da.
  release(aim = null) {
    const { charge } = this;
    this.holding = false;
    this.held = 0;
    return charge > 0.55 && this.owned && this.root.visible && this.grip === null ? this.shot(aim, charge) : false;
  }

  shot(aim, charge) {
    const from = a.set(...MUZZLE).applyMatrix4(this.root.matrixWorld);
    const way = b.copy(ahead).applyQuaternion(this.root.quaternion);
    if (aim) way.copy(aim).sub(from).normalize();
    if (charge) this.send(from, way, true, HEAVY, 0.24 + 0.12 * charge, charge, { load: this.loaded });
    else this.send(from, way, true, undefined, undefined, 0, { load: this.loaded });
    this.wait = charge ? 0.5 : AGAIN;
    const { loaded } = this;
    this.fired = loaded;    // spillet lager lyden
    const cost = charge ? this.dear - this.paid : 1;
    if (loaded) {
      this.extra[loaded] = Math.max(0, this.extra[loaded] - cost);
      if (!this.extra[loaded]) { this.put(null); this.onSound('bytte'); } // tilbake til det vanlige
    }
    else this.rounds = Math.max(0, this.rounds - cost);
    if (this.empty) this.onSound('tomt');
    this.flash = this.rest > 0 ? 0.15 : 0.5;
    this.rest = CALM;
    this.kick = charge ? 1.35 : 1;
    // Litt av plasmaet spruter ut av munningen sammen med kulen.
    for (let i = 0; i < (charge ? 10 : 5); i++) this.globs.throw(from, c.copy(way).multiplyScalar(2.5 + 4 * Math.random()).add(random(1.6)), 0.012, this.floor ?? 0, 0.9);
    return charge ? 'stor' : 'skudd';
  }

  // who er den som skjøt, og spit er spytt i stedet for plasma. costs er at den tar liv, og ghost at den bare vises.
  send(from, way, mine, speed = mine ? FAST : SLOW, size = mine ? 0.12 : 0.26, heavy = 0, { who = null, spit = false, kind = 'plasma', load = null, ghost = false, costs = false } = {}) {
    const bolt = this.bolts.find((o) => o.mine === mine && !o.live);
    if (!bolt) return;
    Object.assign(bolt, { live: true, soft: this.rest > 0 ? SOFT : 0.15, gone: 0, speed, size, back: false, weak: false, heavy, who, spit, kind, load, ghost, costs });
    bolt.at.copy(from);
    bolt.way.copy(way).normalize();
    const { uTail, uSize, uColour } = bolt.mesh.material.uniforms;
    uColour.value.set(...(mine ? (load ? LOADS[load].colour : PLASMA) : spit ? [0.42, 0.62, 0.04] : [1, 0.2, 0.06]));
    if (mine) { tint(bolt.blob.material.uniforms, load); tint(this.globs.mesh.material.uniforms, load); }
    bolt.tail = mine ? (heavy ? 2.2 : 1.3) : 0.5;
    bolt.drip = 0;
    uTail.value.copy(bolt.way).multiplyScalar(-0.01);
    uSize.value = size;
  }

  // Kulen har truffet. flat er retningen ut fra flaten.
  burst(bolt, at, flat = null, floor = 0) {
    if (bolt.kind === 'gatling') return; // de kommer så tett at det ville blinket
    this.splash.hit(at, bolt.mesh.material.uniforms.uColour.value, bolt.heavy ? BLAST * 0.8 : bolt.mine ? 0.65 : 0.8, flat, bolt.mine && !bolt.load);
    if (!bolt.mine) return;
    // Klattene spretter ut fra flaten, eller til alle kanter når den traff noe levende.
    const away = flat ? flat.clone() : bolt.way.clone().multiplyScalar(-0.5);
    for (let i = 0; i < (bolt.heavy ? 34 : 14); i++) {
      this.globs.throw(at, c.copy(away).multiplyScalar(1 + 2 * Math.random()).add(random(bolt.heavy ? 3.6 : 2.2)).setY(c.y + 1.2 + Math.random()), bolt.heavy ? 0.036 : 0.026, floor, 2.4);
    }
  }

  // Flytter kulene. touch(kule, fra) svarer ja når kulen har truffet noe.
  fly(delta, bane, touch) {
    for (const bolt of this.bolts) {
      if (!bolt.live) continue;
      const from = a.copy(bolt.at);
      const step = bolt.speed * delta;
      bolt.at.addScaledVector(bolt.way, step);
      bolt.gone += step;
      // Halen vokser ut bak kulen, så den ikke stikker inn i løpet.
      bolt.mesh.material.uniforms.uTail.value.copy(bolt.way).multiplyScalar(-Math.min(bolt.tail, bolt.gone * 0.8 + 0.01));
      bolt.mesh.material.uniforms.uTime.value += delta;
      const floor = this.floor = bane.floorUnder?.(bolt.at.x, bolt.at.z, from.y) ?? bane.groundAt?.(bolt.at.x, bolt.at.z) ?? 0;
      const wall = bolt.at.y < HEIGHT && bane.wallsBetween(from.x, from.z, bolt.at.x, bolt.at.z) > 0;
      const down = bolt.at.y < floor + 0.02;
      const hit = touch(bolt, from, wall || down);
      if (wall || down) {
        let flat = b.set(0, 1, 0);
        if (wall) flat = Math.abs(bolt.way.x) > Math.abs(bolt.way.z) ? b.set(-Math.sign(bolt.way.x), 0, 0) : b.set(0, 0, -Math.sign(bolt.way.z));
        this.burst(bolt, from, flat.clone(), floor);
      } else if (hit) this.burst(bolt, bolt.at, null, floor);
      if (hit || wall || down || bolt.gone > FAR) this.stop(bolt);
      else {
        bolt.mesh.position.copy(bolt.at);
        bolt.mesh.visible = true;
        const high = bolt.at.y - floor;
        bolt.light.visible = high < 3 && bolt.kind !== 'gatling';
        bolt.light.position.set(bolt.at.x, floor + 0.03, bolt.at.z);
        bolt.light.rotation.x = -Math.PI / 2;
        bolt.light.scale.setScalar(0.7 + 0.5 * high + 2 * bolt.size);
        bolt.light.material.uniforms.uOn.value = 0.75 * bolt.soft * Math.max(0, 1 - high / 3);
        bolt.light.material.uniforms.uColour.value.copy(bolt.mesh.material.uniforms.uColour.value);
        if (!bolt.blob) continue;
        bolt.blob.visible = true;
        bolt.blob.position.copy(bolt.at);
        bolt.blob.quaternion.setFromUnitVectors(ahead, bolt.way);
        bolt.blob.scale.setScalar(bolt.size * 0.85);
        bolt.blob.material.uniforms.uTime.value += delta;
        bolt.blob.material.uniforms.uLong.value = Math.min(1, bolt.gone / 1.5);
        // Det drypper av den hele veien.
        bolt.drip += step;
        if (bolt.drip > (bolt.heavy ? 0.3 : 0.6)) {
          bolt.drip = 0;
          this.globs.throw(bolt.at, c.copy(bolt.way).multiplyScalar(bolt.speed * 0.22).add(random(0.5)), bolt.size * 0.16, floor, 1.3);
        }
      }
    }
  }
}

// Hvor nær kommer veien fra from til to et punkt?
export function passes(from, to, point) {
  const line = to.clone().sub(from);
  const t = THREE.MathUtils.clamp(point.clone().sub(from).dot(line) / Math.max(1e-6, line.lengthSq()), 0, 1);
  return line.multiplyScalar(t).add(from).distanceTo(point);
}
