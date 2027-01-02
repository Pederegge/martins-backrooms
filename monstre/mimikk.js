// Ansiktsuttrykkene til apene. Hodet er bygget uten munn og bryn (BLANK=1 i verktoy/lag_spiller.py), og begge deler tegnes her.
// Slik har apen bare én munn, og streken er like skarp uansett hvor nær du er. I ro ser ansiktet ut som det Peder valgte.
// Vil du ha et uttrykk: sett alive.mood til et navn i LOOKS, eller alive.mix til en blanding, for eksempel { fierce: 0.7, pain: 0.3 }.
// I en film der klokka kan gå begge veier: pose(figure, blanding), som setter ansiktet rett dit uten å gli.
import * as THREE from 'three';
import { between } from '../verden/smaatt.js';

// Målene på ansiktet i meter, skrevet ut av lag_spiller.py. En ape som ikke står her, har fortsatt det malte ansiktet.
// mouth: høyde, halv bredde, bue, skjevhet, smil til siden, strek. brow: ut fra midten, høyde, halv lengde, tykkelse, helling, bue, og det ene brynet: løft og helling.
// deep: hvor høy munnen er når open er 1. rest: det som er annerledes når apen er i ro, se LOOKS. fang: en spiss hjørnetann når den flirer.
// rim: den mørke kanten rundt øynene. Tre rader som gjør et punkt om til avstand fra midten av øyet i radier, radiene, tykkelsen og hvor mørk den er.
const FACES = {
  blaa: { mouth: [0.65338, 0.0525, 13.69, 0, 0, 0.0036], brow: [0.08929, 0.83291, 0.02392, 0.00759, -0.16, 7.53, 0.01594, 0.08], stroke: [0.0946, 0.0153, 0.0153], fur: [0.0415, 0.0972, 0.2793], deep: 0.0368, rest: { lid: 0.02 } },
  bo: { mouth: [0.64171, 0.064, 6.07, 0, 0, 0.0027], brow: [0.06084, 0.79259, 0.03164, 0.01138, -0.16, 9.86, 0.02312, 0.12], stroke: [0.0946, 0.0153, 0.0153], fur: [0.0078, 0.0036, 0.0141], deep: 0.031, rest: { lid: 0.46 } },
  kiki: { mouth: [0.66295, 0.0573, 6.9, 0, 0, 0.0036], brow: [0.08929, 0.82334, 0.03029, 0.00976, -0.26, 7.53, 0.05262, 0.36], stroke: [0.0946, 0.0153, 0.0153], fur: [0.203, 0.0272, 0.0591], deep: 0.036, rest: { lid: 0.16, tilt: 0.28, open: 0.42, teeth: 0.42, wide: -0.10 }, fang: 1 },
  pip: { mouth: [0.63453, 0.0569, 7, 0, 0, 0.004], brow: [0.10464, 0.85103, 0.02706, 0.00889, -0.16, 6.65, 0.03248, 0.22], stroke: [0.0946, 0.0153, 0.0153], fur: [0.1369, 0.0601, 0.0357], deep: 0.037,
    rim: [[14.4748, -0, -1.7966, -1.1091], [-2.1162, -2.1986, -17.0498, 5.1098], [-0.1884, 11.9517, -1.5178, -8.6015], [0.06856, 0.05773, 0.08299], 0.9923, 0.887], rest: { lid: 0.05, tilt: 0.1 } },
  gibbon: { mouth: [0.65601, 0.0412, 6.13, 0, 0, 0.0033], brow: [0.08224, 0.83664, 0.02643, 0.00774, 0.16, 8.17, 0, 0], stroke: [0.0174, 0.0049, 0.0072], fur: [0.8992, 0.8787, 0.8385], deep: 0.034,
    rim: [[18.2474, -0, -2.3967, -1.0642], [-2.7429, -3.0337, -20.883, 5.6946], [-0.294, 15.6743, -2.2384, -11.3239], [0.05434, 0.04699, 0.06315], 0.8077, 0.887], rest: { open: 0.6 } },
  orang: { mouth: [0.64427, 0.0617, 3.58, 0, 0, 0.0028], brow: [0.0579, 0.81042, 0.01762, 0.00621, 0.16, 9.53, 0, 0], stroke: [0.0946, 0.0153, 0.0153], fur: [0.1355, 0.016, 0.0036], deep: 0.037,
    rim: [[25.9302, -0, -5.3752, -0.6382], [-5.1457, -3.753, -24.8232, 6.5025], [-0.6946, 23.1141, -3.3506, -16.7573], [0.03776, 0.03902, 0.0428], 0.7552, 0.903] },
  brole: { mouth: [0.67867, 0.0575, 3.5, 0, 0, 0.0032], brow: [0.07703, 0.8413, 0.0214, 0.008, 0.06, 8.41, 0, 0], stroke: [0.022, 0.0031, 0.0049], fur: [0.0305, 0.0021, 0.0045], deep: 0.043,
    rim: [[18.9959, -0, -4.2779, -0.682], [-4.7407, -3.7745, -21.0508, 6.4317], [-0.6318, 16.4404, -2.8055, -11.7692], [0.05136, 0.04565, 0.05992], 0.8559, 0.903], rest: { open: 0.85, wide: 0.14 } },
  tamarin: { mouth: [0.64091, 0.0265, 7.15, 0, 0, 0.0038], brow: [0.09734, 0.86077, 0.01678, 0.00599, 0.34, 7.15, 0, 0], stroke: [0.0331, 0.0072, 0.01], fur: [0.8787, 0.8385, 0.7614], deep: 0.0185,
    rim: [[14.4325, -0, -1.702, -1.0529], [-2.0888, -2.8089, -17.713, 5.3526], [-0.2262, 12.2621, -1.9178, -8.7778], [0.06881, 0.05538, 0.08056], 0.9231, 0.887] },
  mandrill: { mouth: [0.62664, 0.0485, 5.56, 0, 0, 0.0028], brow: [0.06042, 0.80287, 0.02266, 0.00792, 0.02, 9.53, 0, 0], stroke: [0.0174, 0.0039, 0.0049], fur: [0.0123, 0.018, 0.0045], deep: 0.034,
    rim: [[25.0381, -0, -5.4633, -0.6386], [-5.4588, 1.0434, -25.0174, 2.9535], [0.2028, 23.3466, 0.9295, -17.671], [0.03902, 0.03902, 0.0428], 0.7552, 0.903] },
  saki: { mouth: [0.64729, 0.0423, 5.96, 0, 0, 0.0034], brow: [0.08157, 0.83761, 0.02115, 0.00668, -0.04, 7.94, 0.0151, 0], stroke: [0.0946, 0.0153, 0.0153], fur: [0.0123, 0.0078, 0.0202], deep: 0.0296 },
  anime: { mouth: [0.63587, 0.0279, 11.92, 0, 0, 0.0038], brow: [0.11077, 0.88594, 0.01678, 0.00656, 0.22, 7.15, 0, 0], stroke: [0.0946, 0.0153, 0.0153], fur: [0.0305, 0.1646, 0.7994], deep: 0.0196,
    rim: [[10.8516, -0, -1.9977, -0.7784], [-3.3547, -1.8343, -18.223, 5.0024], [-0.161, 8.9839, -0.8746, -6.5346], [0.09063, 0.05371, 0.11077], 1.6783, 1] },
  baby: { mouth: [0.64636, 0.0478, 4.03, 0, 0, 0.0031], brow: [0.06273, 0.82909, 0.01364, 0.00533, 0.22, 8.8, 0, 0], stroke: [0.0946, 0.0153, 0.0153], fur: [0.7614, 0.4665, 0.3263], deep: 0.0334,
    rim: [[17.891, -0, -4.0027, -0.4078], [-4.9503, -3.3294, -22.1265, 6.1478], [-0.541, 16.8733, -2.4179, -12.1895], [0.05455, 0.04364, 0.05864], 1.3636, 1] },
  loeve: { mouth: [0.66797, 0.0387, 7.71, 0, 0, 0.0032], brow: [0.07989, 0.84558, 0.01427, 0.00558, 0.22, 8.41, 0, 0], stroke: [0.0946, 0.0153, 0.0153], fur: [0.7281, 0.2162, 0.0582], deep: 0.0271,
    rim: [[14.9828, -0, -2.7812, -0.6956], [-3.725, -2.9152, -20.0671, 5.4687], [-0.3479, 13.345, -1.8741, -9.6431], [0.06562, 0.0485, 0.07418], 1.4266, 1] },
  natt: { mouth: [0.64276, 0.0287, 9.4, 0, 0, 0.0033], brow: [0.09384, 0.86171, 0.0149, 0.00582, 0.22, 8.06, 0, 0], stroke: [0.0946, 0.0153, 0.0153], fur: [0.074, 0.0788, 0.1646], deep: 0.0201,
    rim: [[12.3841, -0, -2.6631, -0.6655], [-4.1401, -1.4504, -19.2525, 4.4343], [-0.1728, 11.1591, -0.8035, -8.2033], [0.07894, 0.05064, 0.08937], 1.4895, 1] },
  r3: { mouth: [0.65895, 0.054, 5.45, 0, 0, 0.0033], brow: [0.06462, 0.8293, 0.02203, 0.00949, 0.1, 8.17, 0, 0], stroke: [0.0946, 0.0153, 0.0153], fur: [0.0036, 0.0141, 0.087], deep: 0.042, rest: { open: 0.75, wide: 0.12 } },
  r4: { mouth: [0.64796, 0.0307, 9.41, 0, 0, 0.0036], brow: [0.0861, 0.85683, 0.02073, 0.00705, 0.18, 7.53, 0, 0], stroke: [0.0946, 0.0153, 0.0153], fur: [0.0036, 0.0141, 0.087], deep: 0.0215,
    rim: [[16.3944, -0, -1.9082, -1.0271], [-2.2509, -2.2589, -19.3386, 5.1743], [-0.1778, 13.2556, -1.5277, -9.6186], [0.06059, 0.05102, 0.07494], 0.8769, 0.887] },
  stjerne: { mouth: [0.66137, 0.0404, 7.38, 0, 0, 0.0033], brow: [0.09086, 0.85724, 0.0149, 0.00582, 0.22, 8.06, 0, 0], stroke: [0.0946, 0.0153, 0.0153], fur: [0.1308, 0.1301, 0.432], deep: 0.0283,
    rim: [[13.4558, -0, -2.5817, -0.7346], [-3.7021, -1.9713, -19.2953, 4.83], [-0.2216, 11.7194, -1.1548, -8.5511], [0.07299, 0.05064, 0.0849], 1.4895, 1] },
};

// Alt som kan røre seg. _l og _r er venstre og høyre side av apen.
// in og out: innerste og ytterste del av brynet opp eller ned. pinch: brynene mot hverandre. arch: mer bue.
// lid: øvre lokk ned (under null er vidåpent). tilt: lokket lavest mot nesa, under null ytterst. low: nedre lokk opp.
// open: gapet. wide: bredere eller smalere. up: munnvikene, der 1 er som i ro og under null henger de. snarl: overleppa opp. teeth: 0.4 er de øverste, 1 er sammenbitt.
// round: rund munn. keep: hvor mye av det skjeve smilet og brynet som er igjen. aside: munnen til siden. cheek: kinnene opp. tongue, wet: blanke øyne. small: liten iris. dark: store pupiller. flush: røde kinn. crease: rynken mellom brynene.
const NAMES = ['in_l', 'in_r', 'out_l', 'out_r', 'arch', 'pinch', 'lid_l', 'lid_r', 'tilt', 'low_l', 'low_r', 'open', 'wide', 'up_l', 'up_r', 'snarl', 'teeth', 'round', 'keep', 'aside', 'cheek', 'tongue', 'wet', 'small', 'dark', 'flush', 'crease'];
const AT = Object.fromEntries(NAMES.map((n, i) => [n, i]));
const PAIRS = ['in', 'out', 'lid', 'low', 'up'];
const REST = { up: 1, keep: 1, tongue: 0.6 };

// Et uttrykk er det som skiller seg fra ro. Øynene og brynene sier hva den føler, og munnen hvor mye.
export const LOOKS = {
  calm: { lid: 0.05 },
  happy: { in: 0.25, out: 0.35, lid: 0.10, low: 0.24, open: 0.42, wide: 0.16, up: 1.25, keep: 0.7, teeth: 0.36, cheek: 0.6, flush: 0.3, dark: 0.35 },
  laugh: { in: 0.5, out: 0.55, arch: 0.5, lid: 1, low: 0.60, open: 0.95, wide: 0.30, up: 1.35, keep: 0.35, teeth: 0.30, cheek: 1, flush: 0.6, tongue: 1 },
  cosy: { in: 0.35, out: 0.1, arch: 0.4, lid: 1.05, low: 0.55, up: 1.05, keep: 0.45, wide: 0.05, cheek: 0.8, flush: 0.7 },
  busy: { in: -0.30, out: 0.05, pinch: 0.35, lid: 0.26, low: 0.16, wide: -0.22, up: 0.35, keep: 0.45, aside: 0.35 },
  brave: { in: -0.80, out: 0.18, pinch: 0.6, lid: 0.24, tilt: 0.55, low: 0.22, up: 0.75, wide: 0.02, open: 0.20, teeth: 0.95, keep: 0.6, crease: 0.45 },
  proud: { in: -0.12, out: 0.25, lid: 0.34, low: 0.26, up: 1.05, wide: 0.12, keep: 0.8, cheek: 0.6, flush: 0.2 },
  scared: { in: 1.05, out: -0.10, pinch: 0.45, lid: -0.25, open: 0.24, wide: -0.05, up: -0.35, keep: 0, teeth: 0.85, small: 0.75, crease: 0.15 },
  horror: { in: 1.25, out: 0.55, pinch: 0.15, lid: -0.4, open: 1.05, wide: -0.24, up: -0.10, round: 0.9, keep: 0, small: 1, tongue: 0.7 },
  surprise: { in: 0.95, out: 0.95, arch: 0.7, lid: -0.35, open: 0.55, wide: -0.48, up: 0.1, round: 1, keep: 0, small: 0.45 },
  sad: { in: 1.05, out: -0.55, pinch: 0.45, lid: 0.30, tilt: -0.55, low: 0.16, wide: -0.24, up: -0.75, keep: 0, wet: 1, dark: 0.6 },
  hurt: { in: -0.55, out: -0.25, pinch: 0.9, lid_l: 1.08, lid_r: 0.42, low_l: 0.62, low_r: 0.40, tilt: 0.25, open: 0.38, wide: 0.22, up: 0.05, teeth: 1, keep: 0, aside: 0.35, cheek: 0.7, crease: 0.8 },
  tired: { in: 0.65, out: -0.20, lid: 0.44, low: 0.10, open: 0.50, wide: -0.20, up: 0.15, round: 0.5, keep: 0.2, tongue: 1, flush: 0.6 },
  fierce: { in: -1.05, out: 0.45, pinch: 1, lid: 0.32, tilt: 0.85, low: 0.36, open: 0.36, wide: 0.20, up: 0.05, snarl: 0.55, teeth: 1, keep: 0, cheek: 0.35, crease: 1, small: 0.1 },
  roar: { in: -1.15, out: 0.75, pinch: 1, lid: 0.22, tilt: 0.95, low: 0.34, open: 1.15, wide: 0.12, up: 0.25, snarl: 0.8, teeth: 0.34, keep: 0, cheek: 0.6, tongue: 0.9, crease: 1, small: 0.2 },
  doubt: { in_l: -0.45, in_r: 0.75, out_l: -0.05, out_r: 0.95, pinch: 0.2, lid_l: 0.40, lid_r: 0.12, low: 0.12, wide: -0.18, up: 0.1, keep: 0.2, aside: -0.6 },
  grin: { in: -0.9, out: 0.6, pinch: 0.6, lid: -0.2, tilt: 0.4, small: 1, keep: 0 }, // en kopi som har sluttet å late som. Gliset tegnes i liv.js
};
const RAW = Object.fromEntries(Object.entries(LOOKS).map(([name, look]) => {
  const all = NAMES.map((n) => { const [base, side] = n.split('_'); return look[n] ?? (side && PAIRS.includes(base) ? look[base] ?? REST[base] : REST[n]) ?? 0; });
  return [name, all];
}));

// Hvor mye av sin egen ro apen beholder i et uttrykk. Bo har tunge øyelokk også når han er glad, men ikke når han er redd.
const OWN = { calm: 1, happy: 0.75, laugh: 0.2, busy: 0.85, proud: 0.9, brave: 0.5, doubt: 0.6, tired: 0.5, surprise: 0, cosy: 0 };
const FULL = new Set(['open', 'teeth', 'wide']); // men den flirer bare når den er i ro
const own = (face, name) => {
  const all = [...RAW[name]], much = OWN[name] ?? 0;
  for (const [k, v] of Object.entries(face.rest ?? {})) {
    if (FULL.has(k) && name !== 'calm') continue;
    for (const n of PAIRS.includes(k) ? [`${k}_l`, `${k}_r`] : [k]) all[AT[n]] += v * much;
  }
  // Sitter brynene nesten oppe i pelsen, går de ikke like langt opp, for der synes de ikke.
  const room = Math.min(1, Math.max(0.5, (0.885 - face.brow[1]) / 0.05));
  for (const n of ['in_l', 'in_r', 'out_l', 'out_r']) if (all[AT[n]] > 0) all[AT[n]] *= room;
  return all;
};

// Hvor fort hver del svarer, og hvor mye den svinger over. Brynene og øynene går først, så kommer munnen.
const [BROW, LID, MOUTH] = [[24, 0.72], [30, 0.95], [17, 0.68]];
const PACE = NAMES.map((n) => (/^(in|out|arch|pinch|crease)/.test(n) ? BROW : /^(lid|tilt|low|small|dark|wet)/.test(n) ? LID : MOUTH));

const uniform = (value) => ({ value });
const v4 = (...a) => new THREE.Vector4(...a);
export const canAct = (name) => Boolean(FACES[name]);

// Gir figuren et ansikt som kan røre seg. Svarer nei når apen fortsatt har det malte.
export function giveFace(figure, name) {
  const face = FACES[name];
  const { uniforms } = figure;
  figure.looks = face && (face.looks ??= Object.fromEntries(Object.keys(RAW).map((k) => [k, own(face, k)])));
  if (!face) { for (const k of Object.keys(uniforms)) if (k.startsWith('uFace')) delete uniforms[k]; return false; }
  const { mouth: m, brow: b } = face;
  Object.assign(uniforms, {
    uFaceBrow: uniform([v4(), v4()]), uFaceLid: uniform([v4(), v4()]), uFaceMouth: uniform(v4()), uFaceLips: uniform(v4()), uFaceMore: uniform(v4()), uFaceEyes: uniform(v4()),
    uFaceM: uniform([v4(m[0], m[1], m[2], m[3]), v4(m[4], m[5], face.deep, face.fang ?? 0)]), uFaceB: uniform([v4(...b.slice(0, 4)), v4(...b.slice(4))]),
    uFaceRim: uniform([0, 1, 2].map((i) => v4(...(face.rim?.[i] ?? [0, 0, 0, 0])))), uFaceBall: uniform(v4(...(face.rim?.[3] ?? [1, 1, 1]), face.rim?.[4] ?? 0)),
    uFaceRound: uniform(face.rim?.[5] ?? 0), uFaceInk: uniform(new THREE.Vector3(...face.stroke)), uFaceFur: uniform(new THREE.Vector3(...face.fur)),
  });
  uniforms.uMood.value.set(0, 0, 0, 0); // w er hvor høyt en venn snakker, se gjest.js
  write(uniforms, figure.looks.calm);
  return true;
}

function write(u, c) {
  const g = (n) => c[AT[n]];
  for (const [i, s] of ['l', 'r'].entries()) {
    u.uFaceBrow.value[i].set(g(`in_${s}`), g(`out_${s}`), g('arch'), g('pinch'));
    u.uFaceLid.value[i].set(g(`lid_${s}`), g('tilt'), g(`low_${s}`), Math.min(1, Math.max(0, g('cheek'))));
  }
  u.uFaceMouth.value.set(Math.max(0, g('open')), g('wide'), g('up_l'), g('up_r'));
  u.uFaceLips.value.set(g('snarl'), g('teeth'), g('round'), g('keep'));
  u.uFaceMore.value.set(g('aside'), g('cheek'), g('tongue'), g('wet'));
  u.uFaceEyes.value.set(Math.max(0, g('small')), g('dark'), g('flush'), g('crease'));
}

// Blander uttrykk. Det som mangler på å bli 1, er ro.
const mixed = new Float32Array(NAMES.length);
function blend(looks, mix, out = mixed) {
  let sum = 0;
  for (const k in mix) if (looks[k]) sum += mix[k];
  const big = Math.max(1, sum);
  for (let i = 0; i < NAMES.length; i++) {
    let v = looks.calm[i] * Math.max(0, 1 - sum);
    for (const k in mix) if (looks[k]) v += (looks[k][i] * mix[k]) / big;
    out[i] = v;
  }
  return out;
}

// Setter ansiktet rett dit det skal være. more er tillegg til enkelte deler, som { open: 0.2 }.
export function pose(figure, mix, more = null) {
  const c = blend(figure.looks ?? RAW, mix);
  if (more) for (const [k, v] of Object.entries(more)) for (const n of PAIRS.includes(k) ? [`${k}_l`, `${k}_r`] : [k]) if (n in AT) c[AT[n]] += v;
  write(figure.uniforms, c);
}

const only = {};
export class Mimic {
  constructor(figure) {
    this.figure = figure;
    this.now = Float32Array.from(figure.looks.calm);
    this.speed = new Float32Array(NAMES.length);
    this.goal = new Float32Array(NAMES.length);
    this.time = Math.random() * 60;
    this.beat = 0;       // sekunder til den holder uttrykket litt annerledes
    this.much = 1;
    this.sound = 0;      // sekunder igjen av lyden munnen former nå
    this.shape = [0, 0];
    this.mood = null;
  }

  // Svarer med sant når den akkurat byttet uttrykk, for da blunker den gjerne.
  update(delta, mood, mix, talk, voice = 0) {
    const { goal, now, speed } = this;
    this.time += delta;
    const changed = !mix && mood !== this.mood;
    if (changed) { this.mood = mood; this.beat = between(1.2, 2.6); this.much = 1; }
    // Ingen holder det samme uttrykket helt stille.
    this.beat -= delta;
    if (this.beat < 0) { this.beat = between(1.4, 4); this.much = between(0.78, 1.06); }
    if (mix) blend(this.figure.looks, mix, goal);
    else {
      for (const k in only) delete only[k];
      only[RAW[mood] ? mood : 'calm'] = this.much;
      blend(this.figure.looks, only, goal);
      // Øyne som er igjen, er helt igjen. På gløtt ser den søvnig ut.
      for (const n of ['lid_l', 'lid_r']) { const shut = this.figure.looks[mood]?.[AT[n]] ?? 0; if (shut > 0.9) goal[AT[n]] = shut; }
      if (this.much > 1) this.much = 1;
    }
    const t = this.time;
    const drift = 0.05 * Math.sin(t * 0.9) + 0.04 * Math.sin(t * 2.3 + 1);
    goal[AT.in_l] += drift; goal[AT.out_r] += 0.05 * Math.sin(t * 1.3 + 2); goal[AT.up_l] += 0.06 * Math.sin(t * 0.7 + 4); goal[AT.aside] += 0.05 * Math.sin(t * 0.53);
    if (mood === 'laugh' && !mix) { const ha = Math.sin(t * 30) * (0.55 + 0.45 * Math.sin(t * 1.9)); goal[AT.open] += 0.16 * ha; goal[AT.cheek] += 0.2 * ha; }
    if (mood === 'tired' && !mix) goal[AT.open] += 0.22 * Math.sin(t * 9);
    if (mood === 'horror' || mood === 'scared') { goal[AT.wide] += 0.05 * Math.sin(t * 41); goal[AT.open] += 0.03 * Math.sin(t * 37); }
    // Den snakker: hver lyd har sin egen munn, og ingen av dem er like lange.
    this.sound -= delta;
    if (talk > 0 || voice > 0.02) {
      if (this.sound < 0) { this.sound = between(0.07, 0.15); this.shape = this.shape[0] > 0.45 ? [between(0.08, 0.3), between(-0.4, 0.3)] : [between(0.5, 0.95), between(-0.35, 0.25)]; }
      const loud = Math.max(talk > 0 ? 1 : 0, Math.min(1, voice * 1.3));
      goal[AT.open] = Math.max(goal[AT.open] * 0.4, this.shape[0] * loud);
      goal[AT.wide] += this.shape[1] * loud;
      goal[AT.teeth] *= 0.5; goal[AT.round] = Math.max(goal[AT.round], this.shape[1] < -0.2 ? 0.8 : 0);
    }
    // Fjærer i små steg, så det ser likt ut uansett hvor mange bilder i sekundet det går.
    const steps = Math.min(8, Math.max(1, Math.ceil(delta / 0.012)));
    const step = Math.min(delta, 0.096) / steps;
    const hurry = talk > 0 || voice > 0.02 ? 1.9 : mood === 'horror' || mood === 'surprise' || mood === 'hurt' ? 1.5 : 1;
    for (let i = 0; i < now.length; i++) {
      const [w0, z] = PACE[i];
      const w = w0 * hurry;
      for (let k = 0; k < steps; k++) { speed[i] += (w * w * (goal[i] - now[i]) - 2 * z * w * speed[i]) * step; now[i] += speed[i] * step; }
    }
    write(this.figure.uniforms, now);
    return changed;
  }
}

// ---- Tegningen ----
const HEADER = 'uniform vec4 uFaceBrow[2], uFaceLid[2], uFaceM[2], uFaceB[2], uFaceMouth, uFaceLips, uFaceMore, uFaceEyes, uFaceRim[3], uFaceBall; uniform float uFaceRound; uniform vec3 uFaceInk, uFaceFur;';
const BROWS = `
  // Hvor mye av brynet som dekker et punkt. Det brukes både på hodet og på øynene, så et bryn kan gå ned foran øyet.
  float brow_(vec3 p) {
    int i = p.x > 0.0 ? 0 : 1;
    vec4 b = i == 0 ? uFaceBrow[0] : uFaceBrow[1];
    float own = float(i) * clamp(uFaceLips.w, 0.0, 1.0), long_ = uFaceB[0].z;
    float bx = abs(p.x) - uFaceB[0].x + 0.013 * b.w;
    float lift = 0.020 * mix(b.x, b.y, smoothstep(-1.0, 1.0, bx / long_));
    float tilt = uFaceB[1].x + own * uFaceB[1].w, bend = uFaceB[1].y * (1.0 + b.z);
    float line = uFaceB[0].y + own * uFaceB[1].z + lift - tilt * bx - bend * bx * bx;
    float steep = 0.015 * (b.y - b.x) / long_ - tilt - 2.0 * bend * bx;
    float off = length(vec2(max(abs(bx) - long_, 0.0), (p.y - line) / sqrt(1.0 + steep * steep)));
    float thick = uFaceB[0].w * (1.0 + 0.22 * b.w * smoothstep(0.6, -1.0, bx / long_)), soft = fwidth(p.y) + fwidth(p.x) * 0.5 + 0.0003;
    return smoothstep(thick + soft, thick - soft, off);
  }`;

const LIPS = `
  // Kanten av overleppa og underleppa på et sted bortover munnen.
  vec2 lips_(float x) {
    float half_ = uFaceM[0].y, u = clamp((x - 0.014 * uFaceMore.x) / (half_ * (1.0 + 0.45 * uFaceMouth.y)), -1.0, 1.0), at = u * half_;
    float corner = mix(uFaceMouth.w, uFaceMouth.z, smoothstep(-0.5, 0.5, u));
    float line = uFaceM[0].x + uFaceM[0].z * at * at * corner * 0.82 + uFaceLips.w * (uFaceM[0].w * at + uFaceM[1].x * max(at, 0.0) * at);
    // Et stort gap med hengende munnviker åpner seg fra midten og ikke over nesa.
    line -= 0.010 * max(0.0, -corner) * (1.0 - u * u) * -0.6;
    float q = 1.0 - u * u, bowl = mix(pow(q, 0.80), sqrt(q), uFaceLips.z);
    return vec2(line + 0.013 * uFaceLips.x * q * (0.35 + 1.9 * u * u) * min(1.0, uFaceMouth.x * 4.0) + 0.007 * uFaceMouth.x * bowl, line - uFaceM[1].z * uFaceMouth.x * bowl);
  }`;

// Lokkene: et punkt på øyet er dekket når det er over det øvre eller under det nedre. outer er bortover, der pluss er ut fra nesa.
const LIDDED = `
  vec2 lids_(vec2 e, float outer, float side, float blink) {
    vec4 lid = side > 0.0 ? uFaceLid[0] : uFaceLid[1];
    float shut = mix(-0.40, 0.10, lid.w), bow = mix(0.24, -0.42, lid.w), down = max(clamp(lid.x, -0.5, 1.0), blink), up = max(clamp(lid.z, 0.0, 0.9), smoothstep(0.70, 1.0, down));
    float tilt = lid.y * (1.0 - down * down) * 0.62;
    return vec2(mix(0.96, shut, down) + tilt * outer - 0.20 * abs(tilt) + mix(-0.34, bow, down * down) * e.x * e.x, mix(-1.05, shut + 0.01, up) + mix(0.10 - 0.42 * lid.z, bow, up) * e.x * e.x);
  }`;

export function actingFace(shader) {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>\n${HEADER}\nuniform float uWrong;`)
    .replace('if (vCut > 0.5)', `if (position.z > 0.02 && head > 0.5) {
        // Kjeven går ned når den gaper, og kinnene løfter seg i et smil.
        float jaw_ = smoothstep(uFaceM[0].x + 0.004, uFaceM[0].x - 0.045, position.y) * smoothstep(0.02, 0.10, position.z) * smoothstep(0.150, 0.050, abs(position.x));
        transformed.y -= 0.032 * uFaceMouth.x * jaw_ * (1.0 - uWrong);
        vec2 puff_ = vec2(abs(position.x) - 0.098, position.y - 0.690);
        transformed += normal * 0.0075 * clamp(uFaceMore.y, 0.0, 1.2) * exp(-dot(puff_, puff_) * 900.0);
      }
      if (vCut > 0.5)`);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\nuniform vec4 uMood, uMouth;\nuniform float uWrong, uBlink;\n${HEADER}\n${BROWS}\n${LIPS}\n${LIDDED}`)
    .replace('#include <map_fragment>', `#include <map_fragment>
      if (vSpot.z > 0.06 && vHead > 0.5) {
        vec3 p_ = vSpot;
        float soft_ = fwidth(p_.y) + 0.5 * fwidth(p_.x) + 0.0002;
        // Varme i kinnene.
        vec2 rosy_ = vec2(abs(p_.x) - 0.118, p_.y - 0.678) / vec2(0.042, 0.030);
        diffuseColor.rgb *= mix(vec3(1.0), vec3(1.0, 0.66, 0.60), 0.6 * clamp(uFaceEyes.z, 0.0, 1.0) * exp(-dot(rosy_, rosy_)));
        // Huden er mørk helt inntil øyet, mest oppe der vippene er. Kanten blekner når øyet er igjen.
        if (uFaceRound > 0.0 && abs(p_.y - 0.75) < 0.16) {
          vec4 at_ = vec4(abs(p_.x), p_.yz, 1.0);
          vec3 ball_ = vec3(dot(uFaceRim[0], at_), dot(uFaceRim[1], at_), dot(uFaceRim[2], at_));
          float size_ = length(ball_), rim_ = size_ * (size_ - 1.0) / max(length(ball_ / uFaceBall.xyz), 0.001) / uFaceBall.w, above_ = smoothstep(-0.6, 0.7, ball_.z);
          float shut_ = max(uBlink, p_.x > 0.0 ? uFaceLid[0].x : uFaceLid[1].x);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.0331, 0.0100, 0.0086), uFaceRound * smoothstep(0.0012 + 0.0022 * above_ + 0.5 * soft_, 0.0004 + 0.0014 * above_ - 0.5 * soft_, rim_) * (1.0 - 0.85 * smoothstep(0.35, 0.95, shut_)));
        }
        // Rynken mellom brynene.
        float fold_ = abs(abs(p_.x + 0.05 * (p_.y - 0.81)) - 0.0105 - 0.10 * (p_.y - 0.81));
        diffuseColor.rgb *= vec3(1.0) - vec3(0.12, 0.24, 0.26) * clamp(uFaceEyes.w, 0.0, 1.0) * smoothstep(0.0042 + soft_, 0.0, fold_) * smoothstep(0.021, 0.006, abs(p_.y - 0.812));
        diffuseColor.rgb = mix(diffuseColor.rgb, uFaceFur, brow_(p_));
        float half_ = uFaceM[0].y * (1.0 + 0.45 * uFaceMouth.y), x_ = p_.x - 0.014 * uFaceMore.x, u_ = x_ / half_;
        if (abs(u_) < 1.6 && uWrong < 0.5) {
          vec2 lip_ = lips_(p_.x), next_ = lips_(p_.x + 0.0015), last_ = lips_(p_.x - 0.0015);
          vec2 steep_ = clamp((next_ - last_) / 0.003, -4.0, 4.0), way_ = abs(p_.y - lip_) / sqrt(1.0 + steep_ * steep_);
          float past_ = max(abs(x_) - half_, 0.0), gap_ = lip_.x - lip_.y;
          float in_ = smoothstep(-soft_, soft_, lip_.x - p_.y) * smoothstep(-soft_, soft_, p_.y - lip_.y) * step(abs(u_), 1.0) * smoothstep(0.0005, 0.003, gap_);
          float down_ = clamp((lip_.x - p_.y) / max(gap_, 0.0001), 0.0, 1.0), teeth_ = clamp(uFaceLips.y, 0.0, 1.0);
          // Under underleppa er det en myk skygge, og smilet lager en liten grop i hver munnvik.
          float under_ = (lip_.y - 0.0075 - p_.y) / 0.0050;
          diffuseColor.rgb *= 1.0 - 0.13 * exp(-under_ * under_) * smoothstep(0.75, 0.2, abs(u_));
          vec2 dent_ = vec2(abs(x_) - half_ - 0.0045 + 90.0 * pow(p_.y - lip_.x - 0.001, 2.0) * 0.5, p_.y - lip_.x - 0.001);
          diffuseColor.rgb *= 1.0 - 0.38 * clamp(uFaceMore.y, 0.0, 1.0) * smoothstep(0.0026 + soft_, 0.0, abs(dent_.x)) * smoothstep(0.012, 0.004, abs(dent_.y));
          // Inni: mørkest øverst, med tunga nederst.
          vec3 mouth_ = mix(vec3(0.030, 0.003, 0.006), vec3(0.150, 0.014, 0.022), down_);
          vec2 tip_ = vec2(u_ / 0.66, (down_ - 1.12) / mix(0.20, 0.55, clamp(uFaceMore.z, 0.0, 1.0)));
          float on_ = smoothstep(1.06, 0.94, length(tip_));
          mouth_ = mix(mouth_, vec3(0.70, 0.17, 0.19) * (1.0 - 0.28 * smoothstep(0.05, 0.0, abs(u_)) * smoothstep(1.0, 0.4, length(tip_))), on_);
          // Tennene. Fram til halvveis er det bare de øverste, og så møtes de.
          float top_ = min(0.72 * teeth_, 0.48), low_ = max(0.0, teeth_ - 0.55) * 1.07, s_ = soft_ / max(gap_, 0.001);
          float tooth_ = step(0.01, teeth_) * max(smoothstep(top_ + s_, top_ - s_, down_), step(0.01, low_) * smoothstep(1.0 - low_ - s_, 1.0 - low_ + s_, down_));
          // Hjørnetanna til dem som har en, bare i et flir.
          float fang_ = uFaceM[1].w * smoothstep(0.1, 0.3, teeth_) * smoothstep(0.7, 0.5, teeth_) * step(0.2, uFaceMouth.z);
          tooth_ = max(tooth_, fang_ * smoothstep(-s_, s_, 0.72 * (1.0 - abs(u_ - 0.50) / 0.13) - down_));
          float slot_ = abs(fract(u_ * 3.5 + (down_ > 0.5 ? 0.5 : 0.0)) - 0.5) * half_ / 3.5;
          vec3 white_ = vec3(0.90, 0.87, 0.80) * (1.0 - 0.35 * smoothstep(0.75, 1.0, abs(u_))) * (1.0 - 0.30 * smoothstep(0.0011 + soft_, 0.0002, slot_) * smoothstep(0.6, 0.9, teeth_));
          mouth_ = mix(mouth_, white_, tooth_ * smoothstep(0.004, 0.009, gap_));
          diffuseColor.rgb = mix(diffuseColor.rgb, mouth_, in_);
          // Streken rundt, tynnest i munnvikene.
          float pen_ = uFaceM[1].y * mix(1.0, 0.55, smoothstep(0.0, 0.006, gap_)) * (1.0 - 0.72 * smoothstep(0.62, 1.0, abs(u_)));
          float ink_ = smoothstep(pen_ + soft_ * 0.6 + 0.0004, pen_ - soft_ * 0.6, length(vec2(past_, min(way_.x, way_.y))));
          diffuseColor.rgb = mix(diffuseColor.rgb, uFaceInk, 0.95 * ink_);
        }
      }
      // SLUTT PÅ ANSIKTET`);
}

export function actingEye(shader, { depth }) {
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\nuniform float uBlink;\nuniform vec3 uLid;\nuniform vec2 uGaze;\nuniform float uWrong;\nfloat vLid;\n${HEADER}\n${BROWS}\n${LIDDED}`)
    .replace('#include <map_fragment>', `
      vec2 e = vec2(vMapUv.x * 2.0 - 1.0, 1.0 - vMapUv.y * 2.0); // opp er opp
      vec3 look = normalize(vView);
      vec3 px = dFdx(vView); vec3 py = dFdy(vView);
      vec2 ux = dFdx(vMapUv); vec2 uy = dFdy(vMapUv);
      float turned = sign(ux.x * uy.y - uy.x * ux.y);
      vec2 inward = vec2(dot(look, normalize((px * uy.y - py * ux.y) * turned)), dot(look, normalize((py * ux.x - px * uy.x) * turned)));
      vec2 at = (vMapUv - uGaze * vec2(0.5, -0.5) + inward * ${depth.toFixed(2)} * (1.0 - 0.6 * dot(e, e)) - 0.5) * 2.0;
      float small_ = clamp(uFaceEyes.x, 0.0, 1.0);
      at *= 1.0 + 0.55 * small_;
      float ring = length(at);
      at *= pow(max(ring, 0.02), 0.45 * clamp(uFaceEyes.y, 0.0, 1.0)); // pupillen vokser, men ikke irisen
      diffuseColor *= mix(texture2D(map, clamp(0.5 + 0.5 * at, 0.01, 0.99)), vec4(0.93, 0.95, 0.97, 1.0), smoothstep(0.88, 0.95, ring) * smoothstep(0.03, 0.2, small_));
      diffuseColor.rgb *= mix(0.38, 1.0, smoothstep(0.80, 0.0, e.y)) * (1.0 - 0.45 * smoothstep(0.62, 0.95, length(e)));
      vec2 edge_ = lids_(e, e.x * sign(vSpot.x), vSpot.x, uBlink);
      float soft = fwidth(e.y) * 1.2;
      float upper_ = smoothstep(-soft, soft, e.y - edge_.x), lower_ = smoothstep(-soft, soft, edge_.y - e.y);
      // Lokket kaster en liten skygge på øyet.
      diffuseColor.rgb *= 1.0 - 0.45 * smoothstep(0.30, 0.0, edge_.x - e.y) * smoothstep(0.95, 0.75, edge_.x);
      vLid = max(upper_, lower_);
      float lash = smoothstep(0.15, 0.05, abs(e.y - edge_.x - 0.02)) + 0.55 * lower_ * smoothstep(0.09, 0.02, abs(edge_.y - e.y));
      float round_ = e.y - edge_.x; // lokket er rundt: lysere midt på, og en fold øverst
      vec3 skin_ = uLid * (1.0 - 0.16 * smoothstep(0.35, 0.05, round_) - 0.20 * smoothstep(0.10, 0.0, abs(round_ - 0.52)) * step(0.0, round_) * (1.0 - uBlink));
      diffuseColor.rgb = mix(diffuseColor.rgb, mix(skin_, vec3(0.05, 0.02, 0.02), min(1.0, lash)), vLid);
      float brow = brow_(vSpot);
      diffuseColor.rgb = mix(diffuseColor.rgb, uFaceFur, brow);
      vLid = max(vLid, brow);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.004), uWrong);
      vLid = max(vLid, uWrong);`)
    .replace('outgoingLight = film(outgoingLight);', `
      vec2 glint = e - inward * vec2(0.22, -0.22);
      float wet_ = clamp(uFaceMore.w, 0.0, 1.0);
      float big = length((glint - vec2(-0.17, 0.25)) / (vec2(0.19, 0.21) * (1.0 + 0.18 * wet_)));
      float small = length((glint - vec2(0.24, -0.27)) / (vec2(0.08, 0.09) * (1.0 + 0.9 * wet_)));
      float lit = clamp(dot(vSix, vec3(0.45)) + 0.12, 0.12, 1.0);
      // Tårer som samler seg over det nedre lokket.
      float pool_ = wet_ * smoothstep(0.055, 0.02, abs(e.y - edge_.y - 0.13 - 0.02 * sin(e.x * 9.0))) * smoothstep(0.75, 0.45, abs(e.x));
      outgoingLight += (1.0 - vLid) * lit * (smoothstep(1.08, 0.88, big) + 0.55 * smoothstep(1.15, 0.75, small) + 0.75 * pool_);
      outgoingLight = film(outgoingLight);
      outgoingLight += uWrong * vec3(1.0, 0.86, 0.70) * smoothstep(0.13, 0.05, length(e - uGaze * 0.8 + inward * 0.25));`);
}
