// Felles for de enorme figurene som spillet bøyer selv: leddene, og materialet som tar lys og tåke fra banen de står i.
// Alt regnes i figurens egne mål, der hvilestillingen er den fra Blender.
import * as THREE from 'three';

const inverse = new THREE.Quaternion();
const [dir, out, flat] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];

// Hvert ledd får en vridning i forhold til hvilestillingen (turn), og stedet det havner (at).
export class Joints {
  constructor(root) {
    // Figuren brukes om igjen når banen åpnes på nytt. Da må den tilbake til hvilestillingen først.
    root.traverse((o) => {
      if (!o.isBone) return;
      const rest = o.userData.rest ??= { at: o.position.clone(), turn: o.quaternion.clone() };
      o.position.copy(rest.at);
      o.quaternion.copy(rest.turn);
    });
    root.updateMatrixWorld(true);
    const home = root.matrixWorld.clone().invert();
    this.list = [];
    root.traverse((o) => {
      if (!o.isBone) return;
      const m = home.clone().multiply(o.matrixWorld);
      const joint = { bone: o, name: o.name, rest: new THREE.Vector3(), turned: new THREE.Quaternion(), turn: new THREE.Quaternion(), at: new THREE.Vector3(), parent: null };
      m.decompose(joint.rest, joint.turned, new THREE.Vector3());
      joint.at.copy(joint.rest);
      joint.parent = this.list.find((j) => j.bone === o.parent) ?? null;
      joint.step = joint.rest.clone().sub(joint.parent?.rest ?? new THREE.Vector3());
      this.list.push(joint);
    });
    // Three fjerner punktum i navnene, så Lår.L heter LårL her.
    this.by = Object.fromEntries(this.list.map((j) => [j.name.normalize('NFC'), j]));
    // Det som ligger over øverste ledd i fila.
    this.above = new THREE.Quaternion();
    const top = this.list[0].bone.parent;
    home.clone().multiply(top.matrixWorld).decompose(new THREE.Vector3(), this.above, new THREE.Vector3());
  }

  // Stedet et ledd havner når leddet over er på plass.
  place(name) {
    const j = this.by[name];
    if (j.parent) j.at.copy(j.step).applyQuaternion(j.parent.turn).add(j.parent.at);
    return j;
  }

  // Lengden på et ledd, fram til det neste.
  long(a, b) { return this.by[a].rest.distanceTo(this.by[b].rest); }

  // Vrir a slik at b havner i retning av target.
  point(a, b, target, base = null) {
    const j = this.by[a];
    if (base) j.turn.copy(base);
    dir.subVectors(this.by[b].rest, j.rest).applyQuaternion(j.turn).normalize();
    out.subVectors(target, j.at).normalize();
    j.turn.premultiply(inverse.setFromUnitVectors(dir, out));
    return j;
  }

  // To ledd og en ende: a bøyes ved b så c havner i target. bend er veien b peker ut.
  reach(a, b, c, target, bend, base) {
    const from = this.place(a).at;
    const [one, two] = [this.long(a, b), this.long(b, c)];
    dir.subVectors(target, from);
    const away = Math.min(dir.length(), (one + two) * 0.9985);
    dir.normalize();
    const along = (one * one - two * two + away * away) / (2 * away);
    out.copy(bend).addScaledVector(dir, -bend.dot(dir)).normalize();
    const knee = flat.copy(from).addScaledVector(dir, along).addScaledVector(out, Math.sqrt(Math.max(0, one * one - along * along))).clone();
    const end = from.clone().addScaledVector(dir, away);
    this.point(a, b, knee, base);
    this.place(b);
    this.point(b, c, end, base);
    return this.place(c);
  }

  // Leddene som ikke er bøyd selv, følger det over.
  follow(...names) { for (const n of names) this.place(n).turn.copy(this.by[n].parent.turn); }

  apply() {
    for (const j of this.list) {
      const { bone, parent } = j;
      // turn * hvile er stillingen i figuren. Knokkelen vil ha den i forhold til leddet over.
      inverse.copy(parent ? parent.turn : this.above);
      if (parent) inverse.multiply(parent.turned);
      bone.quaternion.copy(inverse.invert()).multiply(j.turn).multiply(j.turned);
      dir.copy(j.at);
      if (parent) dir.sub(parent.at);
      bone.position.copy(dir.applyQuaternion(inverse)).divide(this.size(bone.parent));
    }
  }

  size(o) { return (o.userData.own ??= o.isBone ? new THREE.Vector3(1, 1, 1) : new THREE.Vector3().setFromMatrixScale(o.matrix)); }
}

// Brukes når ingen gir lys og tåke, for eksempel på en prøveside.
export const PLAIN = {
  DUSTY: 'const vec3 uSunny = vec3(1.0), uSoft = vec3(0.3), uWay = vec3(0.39, 0.78, 0.49); const float uDim = 1.0, uBolt = 0.0; vec3 lightOn(vec3 n) { return uSoft + uSunny * max(dot(n, uWay), 0.0); } vec3 dusty(vec3 c, vec3 n, vec3 p) { return c * (0.35 + 0.65 * max(dot(n, normalize(vec3(0.4, 0.8, 0.5))), 0.0)); }',
  air: { uTime: { value: 0 } },
};

// extra er GLSL som kan endre fargen c, med n (normal), p (stedet i verden), o (stedet i hvilestillingen) og hue (hjørnefargen).
export function hide({ DUSTY, air }, { map = null, extra = '', uniforms = {}, side = THREE.FrontSide } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { ...air, ...uniforms, uMap: { value: map } }, side,
    defines: map ? { PICTURE: 1 } : {},
    vertexColors: !map,
    vertexShader: /* glsl */`
      #include <common>
      #include <skinning_pars_vertex>
      varying vec3 vN, vP, vO; varying vec2 vUv; varying vec4 vHue;
      void main() {
        vO = position; vUv = uv; vHue = vec4(1.0);
        #ifdef USE_COLOR_ALPHA
          vHue = color;
        #elif defined(USE_COLOR)
          vHue = vec4(color, 1.0);
        #endif
        #include <beginnormal_vertex>
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        vec4 w = modelMatrix * vec4(transformed, 1.0);
        vP = w.xyz; vN = mat3(modelMatrix) * objectNormal;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vN, vP, vO; varying vec2 vUv; varying vec4 vHue; uniform sampler2D uMap;
      ${DUSTY}
      float rnd(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
      float cloud(vec3 p) {
        vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(rnd(i), rnd(i + vec3(1, 0, 0)), f.x), mix(rnd(i + vec3(0, 1, 0)), rnd(i + vec3(1, 1, 0)), f.x), f.y),
          mix(mix(rnd(i + vec3(0, 0, 1)), rnd(i + vec3(1, 0, 1)), f.x), mix(rnd(i + vec3(0, 1, 1)), rnd(i + 1.0), f.x), f.y), f.z);
      }
      void main() {
        vec3 n = normalize(vN), p = vP, o = vO; vec4 hue = vHue;
        if (!gl_FrontFacing) n = -n;
        #ifdef PICTURE
          vec3 c = texture2D(uMap, vUv).rgb;
        #else
          vec3 c = hue.rgb;
        #endif
        vec3 shine = vec3(0.0);
        ${extra}
        gl_FragColor = vec4(dusty(c, n, p) + shine, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}
