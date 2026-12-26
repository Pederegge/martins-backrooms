// Det som gjør apen levende: øyne med dybde og glans, blunking, et blikk som søker deg, og ører som rykker til.
import * as THREE from 'three';

export const EYE = 'Øye'; // materialet på øynene. Bildet på det er bare iris og pupill

const DEPTH = 0.13;         // hvor dypt inne i øyet irisen ligger
const LID = 'vec3(0.86, 0.60, 0.46)';

// Øyet er en blank kuppel med irisen innenfor. Glansen er festet i forhold til den som ser, så øynene alltid har liv.
export function livingEye(shader) {
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform float uBlink;\nuniform vec2 uGaze;\nfloat vLid;')
    .replace('#include <map_fragment>', `
      vec2 e = vec2(vMapUv.x * 2.0 - 1.0, 1.0 - vMapUv.y * 2.0); // opp er opp
      vec3 look = normalize(vView);
      vec3 px = dFdx(vView); vec3 py = dFdy(vView);
      vec2 ux = dFdx(vMapUv); vec2 uy = dFdy(vMapUv);
      float turned = sign(ux.x * uy.y - uy.x * ux.y);
      vec2 inward = vec2(dot(look, normalize((px * uy.y - py * ux.y) * turned)), dot(look, normalize((py * ux.x - px * uy.x) * turned)));
      vec2 at = vMapUv - uGaze * vec2(0.5, -0.5) + inward * ${DEPTH.toFixed(2)} * (1.0 - 0.6 * dot(e, e));
      diffuseColor *= texture2D(map, clamp(at, 0.01, 0.99));
      // Skygge under det øvre lokket, og mørkere mot kanten.
      diffuseColor.rgb *= mix(0.38, 1.0, smoothstep(0.80, 0.0, e.y)) * (1.0 - 0.45 * smoothstep(0.62, 0.95, length(e)));
      // Lokkene: et øvre som kommer ned, og et nedre som møter det.
      float upper = mix(1.3, -0.40, uBlink) + mix(-0.10, 0.22, uBlink) * e.x * e.x;
      float lower = mix(-1.3, -0.46, uBlink) + 0.22 * e.x * e.x;
      float soft = fwidth(e.y) * 1.2;
      vLid = max(smoothstep(-soft, soft, e.y - upper), smoothstep(-soft, soft, lower - e.y));
      float lash = smoothstep(0.17, 0.05, abs(e.y - upper - 0.02));
      diffuseColor.rgb = mix(diffuseColor.rgb, mix(${LID}, vec3(0.05, 0.02, 0.02), lash), vLid);`)
    .replace('outgoingLight = film(outgoingLight);', `
      // Speilingen ligger utenpå kuppelen og flytter seg litt når du gjør det.
      vec2 glint = e - inward * vec2(0.22, -0.22);
      float big = length((glint - vec2(-0.17, 0.25)) / vec2(0.19, 0.21));
      float small = length((glint - vec2(0.24, -0.27)) / vec2(0.08, 0.09));
      float lit = clamp(dot(vSix, vec3(0.45)) + 0.12, 0.12, 1.0);
      outgoingLight += (1.0 - vLid) * lit * (smoothstep(1.08, 0.88, big) + 0.55 * smoothstep(1.15, 0.75, small));
      outgoingLight = film(outgoingLight);`);
}

const between = (a, b) => a + Math.random() * (b - a);
const [v, w] = [new THREE.Vector3(), new THREE.Vector3()];
const q = new THREE.Quaternion();
const Z = new THREE.Vector3(0, 0, 1);

export class Alive {
  constructor(figure) {
    this.figure = figure;
    this.wait = between(1.5, 3.5);
    this.shut = 0;
    this.glance = new THREE.Vector2();
    this.gaze = new THREE.Vector2();
    this.hold = 0;
    this.ears = ['L', 'R'].flatMap((side) => {
      const bone = figure.bones[`Øre${side}`];
      return bone ? [{ bone, home: bone.quaternion.clone(), way: side === 'L' ? 1 : -1, wait: between(2, 6), time: 9 }] : [];
    });
  }

  // eye er stedet apen ser på. Uten det ser den rett fram.
  update(delta, { eye = null } = {}) {
    const { figure, gaze } = this;
    // Blunker hvert tredje sekund eller så, noen ganger to ganger på rad.
    this.wait -= delta;
    if (this.wait < 0) { this.shut = 0.0001; this.wait = Math.random() < 0.2 ? 0.28 : between(2.2, 5); }
    if (this.shut > 0) this.shut += delta;
    const t = this.shut;
    figure.uniforms.uBlink.value = t < 0.07 ? t / 0.07 : t < 0.11 ? 1 : Math.max(0, 1 - (t - 0.11) / 0.13);
    if (t > 0.24) this.shut = 0;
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
