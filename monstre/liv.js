// Det som gjør apen levende: øyne med dybde og glans, blunking, et blikk som søker deg, og ører som rykker til.
import * as THREE from 'three';
import { between } from '../verden/smaatt.js';
import { Mimic, actingEye, actingFace, giveFace } from './mimikk.js';

export const EYE = 'Øye'; // materialet på øynene. Bildet på det er bare iris og pupill

const DEPTH = 0.13;         // hvor dypt inne i øyet irisen ligger
const [SMALL, OPENS] = [0.5, 1.25]; // hvor mye irisen krymper av redsel, og hvor høy munnen er når den er helt åpen, i halve munnbredder
// Fargen på øyelokkene. De som er mørke i ansiktet, har mørke lokk.
const LIDS = { bo: [0.40, 0.275, 0.29], gibbon: [0.105, 0.070, 0.085], orang: [0.50, 0.23, 0.16], brole: [0.20, 0.10, 0.10], tamarin: [0.11, 0.075, 0.105], mandrill: [0.15, 0.10, 0.09] };
export const lidOf = (name) => new THREE.Vector3(...(LIDS[name] ?? [0.86, 0.60, 0.46]));

// Øyet er en blank kuppel med irisen innenfor. Glansen er festet i forhold til den som ser, så øynene alltid har liv.
export function livingEye(shader, acts = false) {
  if (acts) { actingEye(shader, { depth: DEPTH }); return; }
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform float uBlink;\nuniform vec3 uLid;\nuniform vec4 uMood;\nuniform vec2 uGaze;\nuniform float uWrong;\nfloat vLid;')
    .replace('#include <map_fragment>', `
      vec2 e = vec2(vMapUv.x * 2.0 - 1.0, 1.0 - vMapUv.y * 2.0); // opp er opp
      vec3 look = normalize(vView);
      vec3 px = dFdx(vView); vec3 py = dFdy(vView);
      vec2 ux = dFdx(vMapUv); vec2 uy = dFdy(vMapUv);
      float turned = sign(ux.x * uy.y - uy.x * ux.y);
      vec2 inward = vec2(dot(look, normalize((px * uy.y - py * ux.y) * turned)), dot(look, normalize((py * ux.x - px * uy.x) * turned)));
      vec2 at = vMapUv - uGaze * vec2(0.5, -0.5) + inward * ${DEPTH.toFixed(2)} * (1.0 - 0.6 * dot(e, e));
      // Redd: irisen blir liten, og det hvite synes rundt den.
      at = 0.5 + (at - 0.5) * (1.0 + ${SMALL.toFixed(2)} * uMood.y);
      float ring = length(at * 2.0 - 1.0);
      diffuseColor *= mix(texture2D(map, clamp(at, 0.01, 0.99)), vec4(0.93, 0.95, 0.97, 1.0), smoothstep(0.88, 0.95, ring) * smoothstep(0.05, 0.3, uMood.y));
      // Skygge under det øvre lokket, og mørkere mot kanten.
      diffuseColor.rgb *= mix(0.38, 1.0, smoothstep(0.80, 0.0, e.y)) * (1.0 - 0.45 * smoothstep(0.62, 0.95, length(e)));
      // Lokkene: et øvre som kommer ned, og et nedre som møter det.
      // Et smil løfter det nedre lokket. Lukker den øynene mens den smiler, blir de til buer som peker opp.
      // Er den trist, henger det øvre lokket ytterst. Er den modig eller sint, er det lavest innerst mot nesa.
      float outer = e.x * sign(vSpot.x);
      float bow = mix(0.22, -0.42, uMood.x);
      float shut = mix(-0.40, 0.12, uMood.x);
      float upper = mix(1.3 - 0.86 * abs(uMood.z) - 0.78 * uMood.z * outer, shut, uBlink) + mix(-0.10, bow, uBlink) * e.x * e.x;
      float lower = mix(-1.3 + 0.86 * uMood.x, shut - 0.06, uBlink) + mix(0.22 - 0.36 * uMood.x, bow, uBlink) * e.x * e.x;
      float soft = fwidth(e.y) * 1.2;
      vLid = max(smoothstep(-soft, soft, e.y - upper), smoothstep(-soft, soft, lower - e.y));
      float lash = smoothstep(0.17, 0.05, abs(e.y - upper - 0.02));
      diffuseColor.rgb = mix(diffuseColor.rgb, mix(uLid, vec3(0.05, 0.02, 0.02), lash), vLid);
      // Kopien har svarte øyne med et lite, bleikt punkt som alltid er rettet mot deg.
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.004), uWrong);
      vLid = max(vLid, uWrong);`)
    .replace('outgoingLight = film(outgoingLight);', `
      // Speilingen ligger utenpå kuppelen og flytter seg litt når du gjør det.
      vec2 glint = e - inward * vec2(0.22, -0.22);
      float big = length((glint - vec2(-0.17, 0.25)) / vec2(0.19, 0.21));
      float small = length((glint - vec2(0.24, -0.27)) / vec2(0.08, 0.09));
      float lit = clamp(dot(vSix, vec3(0.45)) + 0.12, 0.12, 1.0);
      outgoingLight += (1.0 - vLid) * lit * (smoothstep(1.08, 0.88, big) + 0.55 * smoothstep(1.15, 0.75, small));
      outgoingLight = film(outgoingLight);
      outgoingLight += uWrong * vec3(1.0, 0.86, 0.70) * smoothstep(0.13, 0.05, length(e - uGaze * 0.8 + inward * 0.25));`);
}

// Munnen til apene: [høyde midt på, halve bredden, hvor mye hjørnene er løftet, om den kan åpnes], målt på figuren i meter.
const MOUTHS = { blaa: [0.653, 0.051, 0.026, 1], anime: [0.636, 0.027, 0.009, 1], baby: [0.647, 0.047, 0.008, 1], loeve: [0.6676, 0.038, 0.010, 1], natt: [0.6424, 0.028, 0.008, 1], r3: [0.655, 0.060, 0.018, 0], r4: [0.6467, 0.030, 0.010, 1], stjerne: [0.660, 0.040, 0.012, 1], kiki: [0.653, 0.046, 0.021, 1], pip: [0.6347, 0.054, 0.020, 1], bo: [0.6417, 0.062, 0.018, 0],
  gibbon: [0.656, 0.040, 0.014, 0], orang: [0.6443, 0.060, 0.018, 1], brole: [0.6787, 0.056, 0.015, 0], tamarin: [0.6409, 0.026, 0.007, 1], mandrill: [0.6266, 0.047, 0.017, 1], saki: [0.6473, 0.041, 0.014, 1] };
export const FACE = 'Pels Hodet'; // materialet på hodet til apene
export const mouthOf = (name) => new THREE.Vector4(...(MOUTHS[name] ?? MOUTHS.blaa));

// Holdningen som er malt i ansiktet: hvor mye høyere smilet går på den ene siden [jevnt, ytterst], og hvor mye det ene brynet er løftet og begge heller innover.
// Når den er redd eller trist, trekkes alt dette tilbake, så den ikke flirer i de alvorlige scenene.
const LEANS = { blaa: [0.009, 0.027, 0.014, 0.012], bo: [0.022, 0.033, 0.020, 0.024], kiki: [0.009, 0.025, 0.028, 0.014], pip: [0.0115, 0.030, 0.022, 0.014] };
export const leanOf = (name) => new THREE.Vector4(...(LEANS[name] ?? [0, 0, 0, 0]));
// Slik ser den ut når ingenting spesielt skjer: hvor langt lokkene er nede, et lite smil, og et modig drag over øynene.
const RESTS = { blaa: [0.08, 0.16, -0.08], bo: [0.66, 0, 0], kiki: [0.16, 0.26, -0.08], pip: [0.16, 0.12, -0.12] };

// Gir en figur ansiktet til apen den er.
export function faceOf(figure, name) {
  const { uMouth, uLid, uLean } = figure.uniforms;
  uMouth.value = mouthOf(name);
  uLid.value = lidOf(name);
  uLean.value = leanOf(name);
  figure.rests = RESTS[name] ?? null;
  figure.acts = giveFace(figure, name); // tegnes munnen og brynene av mimikk.js?
}

const WRONG = `
      // En kopi som har sluttet å late som: gliset går helt ut i kinnene, fullt av tynne tenner, og huden mister fargen.
      if (uWrong > 0.01) {
        float ash = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15));
        diffuseColor.rgb = mix(diffuseColor.rgb, ash * vec3(0.74, 0.86, 0.90), 0.55 * uWrong);
        vec2 hole = vec2(abs(vSpot.x) - 0.086, vSpot.y - 0.748);
        if (vSpot.z > 0.05) {
          float veins = abs(sin(atan(hole.y, hole.x) * 9.0 + 3.0 * sin(length(hole) * 60.0)));
          float ring = length(hole * vec2(1.0, 0.8));
          diffuseColor.rgb *= 1.0 - uWrong * (0.75 * smoothstep(0.085, 0.045, ring) + 0.5 * smoothstep(0.25, 0.0, veins) * smoothstep(0.13, 0.06, ring));
          float wide = mix(uMouth.y, 0.158, uWrong), u = vSpot.x / wide;
          if (abs(u) < 1.0) {
            float gape = (0.030 + 0.030 * uMood.w) * uWrong * sqrt(1.0 - u * u) + 0.004 * uWrong;
            float line = 0.648 + 0.055 * uWrong * u * u;
            float top = line + 0.42 * gape, low = line - gape, y = vSpot.y, edge = fwidth(y) + 0.0002;
            float inside = smoothstep(-edge, edge, top - y) * smoothstep(-edge, edge, y - low);
            float a = abs(fract(vSpot.x * 62.0) - 0.5) * 2.0, b = abs(fract(vSpot.x * 62.0 + 0.5) - 0.5) * 2.0;
            float upper = top - gape * 0.95 * (1.0 - pow(a, 1.6)), lower = low + gape * 0.75 * (1.0 - pow(b, 1.6));
            float tooth = max(smoothstep(-edge, edge, y - upper), smoothstep(-edge, edge, lower - y));
            vec3 bone = mix(vec3(0.80, 0.74, 0.52), vec3(0.34, 0.20, 0.13), smoothstep(0.35, 1.0, max((y - line) / (0.42 * gape), (line - y) / gape)));
            vec3 gap = mix(vec3(0.012, 0.002, 0.003), bone, tooth);
            diffuseColor.rgb = mix(diffuseColor.rgb, gap, inside);
            diffuseColor.rgb *= 1.0 - 0.6 * uWrong * (1.0 - inside) * smoothstep(0.014, 0.0, max(y - top, low - y));
          }
        }
      }`;

// Munnen åpner seg under streken som er malt der, og hjørnene kan henge.
export function livingMouth(shader, acts = false) {
  if (acts) { actingFace(shader); shader.fragmentShader = shader.fragmentShader.replace('// SLUTT PÅ ANSIKTET', WRONG); return; }
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nuniform vec4 uMood;\nuniform vec4 uMouth;\nuniform vec4 uLean;')
    .replace('if (vCut > 0.5)', `if (position.z > 0.08 && head > 0.5) {
        float side = position.x / uMouth.y, off = position.y - uMouth.x;
        float droop = max(uMood.z, 0.0) * uMouth.z * (0.9 - 2.3 * min(side * side, 1.0)) + 0.35 * uMood.x * uMouth.z * min(side * side, 1.0);
        transformed.y += droop * exp(-off * off * 900.0) * (1.0 - smoothstep(1.0, 1.9, abs(side)));
        // Det skjeve smilet og det løftede brynet hører til når den har det bra.
        float grave = min(1.0, uMood.y + max(uMood.z, 0.0)), near_ = clamp(side, -1.0, 1.0), smirk = uLean.x * near_ + uLean.y * max(near_, 0.0) * near_;
        float from = position.y - uMouth.x - uMouth.z * near_ * near_ - smirk;
        transformed.y -= grave * smirk * exp(-from * from * (from < 0.0 ? 1100.0 : 420.0)) * (1.0 - smoothstep(1.0, 2.2, abs(side))) * (1.0 - smoothstep(0.045, 0.085, position.y - uMouth.x));
        // Brynene: innerst opp når den er trist, innerst ned når den er modig, og begge opp når den er redd.
        float far = (abs(position.x) - 0.095) / 0.045, up = position.y - 0.862;
        transformed.y += (0.011 * uMood.y - 0.013 * uMood.z * clamp(far, -1.2, 1.2)) * exp(-up * up * 1100.0) * exp(-far * far * far * far * 0.35);
        float cocked = uLean.z * step(position.x, 0.0), over = up - cocked;
        transformed.y -= grave * (cocked + uLean.w * clamp(far, -1.2, 1.2)) * exp(-over * over * 300.0) * exp(-far * far * far * far * 0.35);
      }
      if (vCut > 0.5)`);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform vec4 uMood;\nuniform vec4 uMouth;\nuniform vec4 uLean;\nuniform float uWrong;')
    .replace('#include <map_fragment>', `#include <map_fragment>
      if (uMood.w * uMouth.w * (1.0 - uWrong) > 0.02 && vSpot.z > 0.08) {
        float side = vSpot.x / uMouth.y;
        float wide = mix(0.92, 0.62, uMood.y); // redd: en liten, rund munn
        float round = sqrt(max(0.0, 1.0 - (side * side) / (wide * wide)));
        float line = uMouth.x + uMouth.z * side * side + (1.0 - min(1.0, uMood.y + max(uMood.z, 0.0))) * (uLean.x * side + uLean.y * max(side, 0.0) * side);
        float deep = uMood.w * uMouth.y * ${OPENS.toFixed(2)} * round;
        float down = line + 0.10 * uMouth.y * round - vSpot.y;
        float edge = fwidth(vSpot.y) + 0.0002;
        float inside = smoothstep(-edge, edge, down) * smoothstep(-edge, edge, deep - down) * step(abs(side), wide);
        float tongue = smoothstep(-edge, edge, down - uMood.w * uMouth.y * ${OPENS.toFixed(2)} * (0.56 + 0.35 * side * side));
        vec3 colour = mix(vec3(0.105, 0.010, 0.014), vec3(0.62, 0.17, 0.18), tongue);
        diffuseColor.rgb = mix(diffuseColor.rgb, colour, inside);
      }
${WRONG}`);
}

// Slik ser ansiktet ut når den kjenner på noe: smil, redsel, tristhet (under null er modig) og åpen munn, fra 0 til 1.
export const MOODS = {
  calm: [0.12, 0, 0, 0], happy: [0.55, 0, 0, 0.35], laugh: [0.95, 0, 0, 0.95], cosy: [1, 0, 0, 0], busy: [0.35, 0, 0, 0.06],
  scared: [0, 0.9, 0.35, 0.4], horror: [0, 1, 0.7, 0.95], sad: [0, 0, 1, 0], brave: [0, 0, -0.8, 0.45], grin: [0.3, 1, -1, 1], // en kopi som har sluttet å late som
};

// Når den er i en av disse, har den sitt eget, faste uttrykk oppå.
const EASY = new Set(['calm', 'happy', 'laugh', 'busy']);
const leaned = [0, 0, 0, 0];
function leaning(mood, [, smile, bold]) {
  leaned[0] = Math.min(1, mood[0] + smile);
  leaned[1] = mood[1];
  leaned[2] = mood[2] + bold;
  leaned[3] = mood[3];
  return leaned;
}

const [v, w] = [new THREE.Vector3(), new THREE.Vector3()];
const q = new THREE.Quaternion();
const Z = new THREE.Vector3(0, 0, 1);

export class Alive {
  constructor(figure) {
    this.figure = figure;
    this.wait = between(1.5, 3.5);
    this.shut = 0;
    this.heavy = 0;
    this.glance = new THREE.Vector2();
    this.gaze = new THREE.Vector2();
    this.hold = 0;
    this.mood = 'calm';
    this.mix = null; // en blanding av uttrykk i stedet for mood, se mimikk.js
    this.talk = 0; // sekunder igjen av lyden den lager
    this.ears = ['L', 'R'].flatMap((side) => {
      const bone = figure.bones[`Øre${side}`];
      return bone ? [{ bone, home: bone.quaternion.clone(), way: side === 'L' ? 1 : -1, wait: between(2, 6), time: 9 }] : [];
    });
  }

  // Den lager en lyd, og munnen følger med.
  say(seconds = 0.45) { this.talk = Math.max(this.talk, seconds); }

  // De som fortsatt har ansiktet malt på.
  painted(delta, relaxed) {
    const { figure } = this;
    const { rests } = figure;
    // Ansiktet glir fra det ene til det andre. Redsel kommer fort, og resten litt roligere.
    const aim = relaxed ? leaning(MOODS[this.mood], rests) : MOODS[this.mood] ?? MOODS.calm;
    const now = figure.uniforms.uMood.value;
    const open = this.talk > 0 ? Math.max(aim[3], 0.55 + 0.35 * Math.sin(this.talk * 23)) : aim[3];
    const quick = 1 - Math.exp(-(aim[1] > 0.5 ? 16 : 7) * delta);
    now.x += (aim[0] - now.x) * quick;
    now.y += (aim[1] - now.y) * quick;
    now.z += (aim[2] - now.z) * quick;
    now.w += (open - now.w) * (1 - Math.exp(-18 * delta));
  }

  // eye er stedet apen ser på. Uten det ser den rett fram.
  update(delta, { eye = null } = {}) {
    const { figure, gaze } = this;
    const acts = figure.acts ? (this.mimic ??= new Mimic(figure)) : null;
    const { rests } = figure;
    const relaxed = !acts && rests && EASY.has(this.mood);
    this.talk -= delta;
    const now = figure.uniforms.uMood.value;
    if (acts) {
      if (acts.update(delta, this.mood, this.mix, this.talk, now.w) && this.shut <= 0 && Math.random() < 0.7) this.wait = 0; // blikket skifter med et blunk
    } else this.painted(delta, relaxed);
    const quick = 1 - Math.exp(-(now.y > 0.5 ? 16 : 7) * delta);
    // Blunker hvert tredje sekund eller så, noen ganger to ganger på rad.
    this.wait -= delta;
    if (this.wait < 0) { this.shut = 0.0001; this.wait = Math.random() < 0.2 ? 0.28 : between(2.2, 5); }
    if (this.shut > 0) this.shut += delta;
    const t = this.shut;
    figure.uniforms.uBlink.value = t < 0.07 ? t / 0.07 : t < 0.11 ? 1 : Math.max(0, 1 - (t - 0.11) / 0.13);
    if (t > 0.24) this.shut = 0;
    // Halvt lukkede øyne til vanlig. De åpner seg med en gang den blir redd, og smiler den, er det smilet som lukker dem.
    this.heavy += ((relaxed ? rests[0] * (1 - 0.6 * now.x) : 0) - this.heavy) * quick;
    figure.uniforms.uBlink.value = Math.max(figure.uniforms.uBlink.value, this.heavy);
    // Blikket holder seg på deg, med små, raske hopp.
    this.hold -= delta;
    if (this.hold < 0) {
      this.hold = between(0.5, 2.2);
      const far = Math.random() < 0.2 ? 0.16 : 0.035;
      this.glance.set(between(-far, far), between(-far, far) * 0.6);
    }
    v.set(0, 0, 1);
    if (eye) {
      const { Hode, Øyne } = figure.bones;
      v.copy(eye).sub((Øyne ?? Hode).getWorldPosition(w)).applyQuaternion(figure.root.getWorldQuaternion(q).invert());
    }
    const side = Math.atan2(v.x, v.z);
    const up = Math.atan2(v.y, Math.hypot(v.x, v.z));
    const want = this.glance;
    const keen = 1 - Math.exp(-28 * delta);
    gaze.x += (THREE.MathUtils.clamp(side * 0.22, -0.13, 0.13) + want.x - gaze.x) * keen;
    gaze.y += (THREE.MathUtils.clamp(up * 0.22, -0.10, 0.10) + want.y - gaze.y) * keen;
    figure.uniforms.uGaze.value.copy(gaze);
    for (const ear of this.ears) {
      ear.wait -= delta;
      ear.time += delta;
      if (ear.wait < 0) { ear.wait = between(2.5, 8); ear.time = 0; }
      const much = ear.time < 0.6 ? Math.exp(-6 * ear.time) * Math.sin(ear.time * 30) * 0.28 : 0;
      ear.bone.quaternion.copy(ear.home).multiply(q.setFromAxisAngle(Z, (much + (figure.sway?.ears.at ?? 0)) * ear.way));
    }
  }
}
