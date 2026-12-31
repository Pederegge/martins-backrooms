// Den store sjøormen i havet: mørk, våt hud på nært hold, og en svart skygge i vannet langt unna.
// Før fikk hele kroppen samme tåke, målt fra ett punkt, og den ble grå som vannet bak. Her regnes tåka for hvert punkt,
// og den går mot svart i stedet for grått. Helt i det fjerne løser skyggen seg opp i vannet.
import * as THREE from 'three';
import { dots } from '../verden/prikker.js';

export const SEEN = 88; // så langt unna synes den, i meter
const FADE = [52, 86];  // her løser den seg opp
const EYE = [0.41, 0.44, 0.165]; // øynene på modellen

const GONE = `float gone(float far) { return 1.0 - smoothstep(${FADE[0].toFixed(1)}, ${FADE[1].toFixed(1)}, far); }`;

// Alt lyset på den. skin er 1 på hud og finner, og 0 på tenner, øyne og agn.
const DEEP = /* glsl */`
        {
          float far = length(vView), skin = uHide;
          vec3 v = -vView / far, at = vView + cameraPosition;
          if (dot(wN, v) < 0.0) wN = -wN; // tennene, finnene og stilken har normaler som peker innover
          vec3 n = wN;
          vec3 raw_ = diffuseColor.rgb;
          float grey = dot(raw_, vec3(0.3, 0.55, 0.15));
          // Folder og knuter i huden. De blir borte når de er mindre enn et punkt på skjermen.
          vec2 s1 = vSpot.xy + vSpot.z * vec2(0.31, 1.0), s2 = vSpot.yx * vec2(1.0, 0.8) + vSpot.z * vec2(0.93, -0.27);
          float big_ = texture2D(uNoise, s1 * 0.21).r * 0.6 + texture2D(uNoise, s2 * 0.33).g * 0.4;
          float small_ = texture2D(uNoise, s1 * 1.3).r * 0.5 + texture2D(uNoise, s2 * 1.7).g * 0.5;
          float near_ = smoothstep(34.0, 8.0, far);
          vec3 dent = vec3(texture2D(uNoise, s1 * 0.47).r, texture2D(uNoise, s2 * 0.47 + 0.37).r, texture2D(uNoise, s1.yx * 0.52 + 0.71).r) - 0.5;
          // Dype rynker på tvers, årer mellom dem, og bleke arr og rur der noe har festet seg.
          vec2 f1 = vSpot.xy * vec2(0.9, 1.3) + vSpot.z * vec2(0.4, 2.9), f2 = vSpot.yx * vec2(2.2, 1.7) + vSpot.z * vec2(1.9, -0.6);
          float fold_ = abs(texture2D(uNoise, f1).r + texture2D(uNoise, f2).g - 1.0), thin_ = fwidth(fold_);
          float crease_ = (1.0 - smoothstep(0.0, 0.15 + 2.0 * thin_, fold_)) * 0.12 / (0.12 + thin_);
          float scar = smoothstep(0.80, 0.95, texture2D(uNoise, s2 * 2.3 + 0.13).r * 0.6 + big_ * 0.45);
          vec3 fine_ = vec3(texture2D(uNoise, s1 * 3.1).r, texture2D(uNoise, s2 * 3.1 + 0.37).r, texture2D(uNoise, s1.yx * 3.4 + 0.71).r) - 0.5;
          n = normalize(n + skin * near_ * (1.3 * dent + 1.1 * fine_ * smoothstep(24.0, 7.0, far)));
          // Mørk rygg, enda mørkere flekker, og en blek, syk buk.
          vec3 hide = mix(raw_, grey * vec3(0.72, 0.95, 1.0), 0.55) * mix(0.35, 0.85, smoothstep(0.30, 0.75, big_)) * (0.35 + 1.3 * small_) * (1.0 - 0.85 * crease_);
          hide = mix(hide, vec3(0.16, 0.20, 0.18), 0.45 * scar);
          vec3 c = mix(raw_ * mix(vec3(0.30, 0.27, 0.20), vec3(0.95, 0.93, 0.80), smoothstep(0.35, 0.7, small_)), hide, skin); // skitne tenner
          // Lyset kommer ovenfra gjennom bølgene, og spiller over ryggen i tynne striper. Dypt nede er det nesten borte.
          float down = exp(min(at.y, 0.0) * 0.035);
          vec2 w = at.xz * 0.055;
          float net = abs(texture2D(uNoise, w + uTide * 0.011).r - texture2D(uNoise, w * 1.27 - uTide * 0.009 + 0.4).r);
          net = pow(1.0 - min(net * 3.2, 1.0), 5.0);
          float top = max(n.y, 0.0);
          vec3 lit = vec3(0.10, 0.50, 0.62) * down * (0.16 + 0.9 * top * top + 2.6 * net * smoothstep(0.1, 0.8, n.y));
          lit += vec3(0.05, 0.13, 0.17) * (0.35 + 0.65 * max(dot(n, v), 0.0)) * smoothstep(26.0, 3.0, far); // litt lys fra deg, så du ser den når den er nær
          vec3 deep = c * lit;
          // Våt og slimete: blanke streker der huden vender mot flaten, og en tynn kant av lys rundt hele kroppen.
          vec3 r = reflect(-v, n);
          float edge = pow(1.0 - max(dot(wN, v), 0.0), 3.0) * (0.4 + 0.9 * small_);
          deep += skin * vec3(0.20, 0.62, 0.70) * (0.10 * pow(max(r.y, 0.0), 7.0) + 1.3 * pow(max(r.y, 0.0), 42.0)) * (0.25 + 0.75 * down) * (0.15 + 1.1 * small_) * (1.0 - crease_);
          deep += vec3(0.015, 0.10, 0.12) * edge * edge * (0.1 + 0.9 * smoothstep(-0.5, 0.8, n.y)) * (0.35 + 0.65 * down);
          // Lyset fra agnet og øynene faller på ansiktet.
          if (uLamp.g > 0.0) {
            vec3 to = uLampAt - at; float d = length(to);
            deep += uLamp * vec3(0.6, 0.8, 0.8) * (c * 1.5 * max(0.0, dot(n, to / d) * 0.85 + 0.15) + 0.25 * pow(max(0.0, dot(n, normalize(to / d + v))), 28.0)) / (0.5 + 0.22 * d * d);
          }
          float eye_ = length(vec3(abs(vSpot.x) - ${EYE[0]}, vSpot.y - ${EYE[1]}, vSpot.z - ${EYE[2]}));
          vec3 stare = mix(vec3(0.20, 0.34, 0.30), vec3(0.75, 0.10, 0.02), uFury);
          deep += skin * stare * (0.14 + 0.16 * uFury) * exp(-eye_ * 12.0) * (0.4 + 0.6 * small_);
          deep += uAura * (0.05 + 0.8 * edge * edge);
          // Øyet: blekt og sykt med en smal spalte, og rødt når den jager.
          if (skin < 0.5 && eye_ < 0.075) {
            vec3 e = (vSpot - vec3(sign(vSpot.x) * ${EYE[0]}, ${EYE[1]}, ${EYE[2]})) / 0.05;
            float slit = smoothstep(0.10, 0.26, abs(e.z) + 0.12 * abs(e.y));
            deep = (c * 0.12 + mix(vec3(0.20, 0.27, 0.13), vec3(0.85, 0.09, 0.01), uFury) * (0.35 + 0.65 * smoothstep(0.95, 0.2, length(e.yz)))) * slit + vec3(0.25, 0.4, 0.4) * pow(max(r.y, 0.0), 50.0);
          } else deep += (1.0 - skin) * uGlow;
          // Tåka: farge og lys forsvinner først, og igjen står en svart skygge.
          float murk = 1.0 - exp(-pow(far * 0.030, 1.5));
          vec3 shade = vec3(0.0006, 0.0050, 0.0085) + vec3(0.004, 0.030, 0.040) * edge * smoothstep(-0.2, 0.9, n.y) * down;
          outgoingLight = mix(deep, shade, murk);
          diffuseColor.a = gone(far);
        }
        #include <opaque_fragment>`;

// Kler figuren. Svarer med det som skal oppdateres hvert bilde.
export function deepen(figure) {
  const own = { uTide: { value: 0 }, uFury: { value: 0 } };
  for (const mesh of figure.meshes) {
    const { material } = mesh;
    const soft = !/Øyne|Tenner|Perle|Tråder/.test(mesh.name.normalize('NFC')); // hud, finner og stilk
    const before = material.onBeforeCompile, key = material.customProgramCacheKey();
    material.onBeforeCompile = (shader) => {
      before(shader);
      Object.assign(shader.uniforms, own, { uHide: { value: soft ? 1 : 0 } });
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', `uniform float uTide, uFury, uHide;\n${GONE}\nvoid main() {`)
        .replace('#include <opaque_fragment>', DEEP);
    };
    material.customProgramCacheKey = () => `${key} dyp`;
    material.transparent = true; // bare for å løse seg opp langt unna
    material.forceSinglePass = true; // ellers tegnes tosidige deler to ganger
    mesh.renderOrder = -4;       // før manetene, boblene og lysstrålene, som er gjennomsiktige på ordentlig
  }
  return own;
}

const FLECKS = 110;
// Bobler og slam som river seg løs fra kroppen og blir hengende i vannet der den har svømt. 1 tegnekall.
export class Wake {
  constructor(parent) {
    const g = new THREE.BufferGeometry();
    this.spots = new THREE.BufferAttribute(new Float32Array(FLECKS * 4), 4); // sted, og når den slapp
    this.ways = new THREE.BufferAttribute(new Float32Array(FLECKS * 4), 4);  // fart, og hvor stor. Under null er slam
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(FLECKS * 3), 3));
    g.setAttribute('spot', this.spots);
    g.setAttribute('way', this.ways);
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: { uNow: { value: 0 }, uHigh: { value: 900 } }, transparent: true, depthWrite: false,
      vertexShader: /* glsl */`attribute vec4 spot, way; uniform float uNow, uHigh; varying float vA, vMud; ${GONE}
        void main() {
          float age = (uNow - spot.w) / 5.0; vMud = step(way.w, 0.0);
          vec3 at = spot.xyz + way.xyz * 5.0 * (age - 0.35 * age * age) + vec3(sin(uNow * 2.0 + spot.x * 9.0), 0.0, cos(uNow * 1.7 + spot.z * 9.0)) * 0.05;
          vec4 c = viewMatrix * vec4(at, 1.0); float far = length(c.xyz);
          vA = spot.w > 0.0 && age < 1.0 ? smoothstep(0.0, 0.06, age) * smoothstep(1.0, 0.5, age) * smoothstep(0.8, 2.5, far) * gone(far + 22.0) : 0.0;
          gl_Position = vA > 0.0 ? projectionMatrix * c : vec4(2.0, 2.0, 2.0, 1.0);
          gl_PointSize = clamp(abs(way.w) * (1.0 + vMud * 2.2 * age) * uHigh * projectionMatrix[1][1] * 0.5 / max(far, 0.5), 1.5, 90.0);
        }`,
      fragmentShader: /* glsl */`varying float vA, vMud; void main() {
          vec2 at = gl_PointCoord * 2.0 - 1.0; float r = length(at); if (r > 1.0) discard;
          float ring = smoothstep(0.55, 0.9, r) * smoothstep(1.0, 0.9, r) + smoothstep(0.35, 0.0, length(at + vec2(0.35, 0.35)));
          vec4 c = mix(vec4(0.16, 0.46, 0.52, ring * 0.55), vec4(0.004, 0.016, 0.022, 0.42 * (1.0 - r) * (1.0 - r)), vMud);
          gl_FragColor = vec4(c.rgb, c.a * vA);
          #include <colorspace_fragment>
        }`,
    }));
    this.points.onBeforeRender = (renderer) => { this.points.material.uniforms.uHigh.value = (renderer.getRenderTarget()?.height ?? renderer.domElement.height) / dots(); }; // prikker.js ganger med dots()
    this.points.frustumCulled = false;
    this.points.renderOrder = -3;
    parent.add(this.points);
    this.next = 0;
    this.due = 0;
  }

  // along(meter bakover, ut) gir et sted langs kroppen.
  update(delta, now, speed, along, long) {
    this.points.material.uniforms.uNow.value = now;
    this.due = Math.min(6, this.due + delta * (4 + 5 * Math.min(speed, 3.6)));
    if (this.due < 1) return;
    while (this.due >= 1) {
      this.due--;
      const i = this.next = (this.next + 1) % FLECKS;
      const mud = i % 3 === 0;
      const s = Math.random() ** 1.4 * long;
      along(s, spot);
      const turn = Math.random() * Math.PI * 2, wide = 1.45 * (1 - 0.7 * (s / long) ** 2);
      this.spots.setXYZW(i, spot.x + Math.cos(turn) * wide, spot.y + Math.sin(turn) * wide, spot.z + Math.sin(turn * 3) * wide, now);
      this.ways.setXYZW(i, (Math.random() - 0.5) * 0.3, mud ? -0.12 : 0.35 + Math.random() * 0.5, (Math.random() - 0.5) * 0.3, mud ? -(0.7 + Math.random() * 0.8) : 0.05 + Math.random() ** 2 * 0.16);
    }
    this.spots.needsUpdate = this.ways.needsUpdate = true;
  }

  clear() { for (let i = 0; i < FLECKS; i++) this.spots.setW(i, -1); this.spots.needsUpdate = true; }

  dispose() { this.points.geometry.dispose(); this.points.material.dispose(); this.points.removeFromParent(); }
}

const spot = new THREE.Vector3();
