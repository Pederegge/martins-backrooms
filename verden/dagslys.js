// Lyset i de hemmelige verdenene: skygger fra sola, relieff i treverk og stein, løv som lyser når sola står bak, og stråler.
// Alt der står stille, så skyggene tegnes bare én gang, sett fra sola.
import * as THREE from 'three';
import { DUSTY, KIND, air } from './ruinlys.js';
import { PUSH, shared } from './flater.js';
import { LIGHT } from './svake.js';

const WIDE = LIGHT ? 1024 : 2048;
export const shading = { uShadeMap: { value: null }, uShadeView: { value: new THREE.Matrix4() }, uShadeOn: { value: 0 } };

// Hvor mye av sola som når fram til et sted, fra 0 til 1.
export const SHADE = /* glsl */`
  uniform highp sampler2DShadow uShadeMap; uniform mat4 uShadeView; uniform float uShadeOn;
  float reaches(vec3 p, vec3 n) {
    if (uShadeOn < 0.5) return 1.0;
    vec3 q = (uShadeView * vec4(p + n * 0.06, 1.0)).xyz;
    if (min(q.x, q.y) < 0.0 || max(q.x, max(q.y, q.z)) > 1.0) return 1.0;
    float s = 0.0;
    for (int i = 0; i < 4; i++) s += texture(uShadeMap, q + vec3(float(i & 1) - 0.5, float(i >> 1) - 0.5, 0.0) * vec3(0.0009, 0.0009, 0.0));
    return s * 0.25;
  }`;

export class Shade {
  // casters er det som kaster skygge: { geometry, map } der map er bildet av løvet, hvis det er løv.
  constructor(renderer, casters, middle, way, reach = 48) {
    this.renderer = renderer;
    this.scene = new THREE.Scene();
    const solid = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 3 });
    for (const { geometry, map } of casters) {
      const mesh = new THREE.Mesh(geometry, map ? new THREE.MeshBasicMaterial({ map, alphaTest: 0.5, colorWrite: false, side: THREE.DoubleSide }) : solid);
      mesh.frustumCulled = false;
      this.scene.add(mesh);
    }
    this.camera = new THREE.OrthographicCamera(-reach, reach, reach, -reach, 1, 190);
    this.camera.position.copy(middle).addScaledVector(new THREE.Vector3(...way).normalize(), 95);
    this.camera.lookAt(middle);
    this.camera.updateMatrixWorld(true);
    this.target = new THREE.WebGLRenderTarget(WIDE, WIDE, { depthTexture: new THREE.DepthTexture(WIDE, WIDE, THREE.UnsignedIntType) });
    Object.assign(this.target.depthTexture, { compareFunction: THREE.LessEqualCompare, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  }

  use() {
    const { renderer, camera } = this;
    if (!this.drawn) {
      this.drawn = true;
      const { enabled } = renderer.xr;
      const before = renderer.getRenderTarget();
      renderer.xr.enabled = false;
      renderer.setRenderTarget(this.target);
      renderer.clear();
      renderer.render(this.scene, camera);
      renderer.setRenderTarget(before);
      renderer.xr.enabled = enabled;
    }
    shading.uShadeMap.value = this.target.depthTexture;
    shading.uShadeView.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse);
    shading.uShadeOn.value = 1;
  }

  dispose() {
    this.scene.traverse((o) => o.material?.dispose());
    this.target.dispose();
    this.target.depthTexture.dispose();
    if (shading.uShadeMap.value === this.target.depthTexture) { shading.uShadeMap.value = null; shading.uShadeOn.value = 0; }
  }
}

// Det som ikke er tre: stoff, strå, metall, leire, frukt og stein. Mønsteret ligger i uv, så det følger med når noen tar tingen opp. Fire meter er 1 i uv.
const STUFF = /* glsl */`
      float shine_ = 0.0, tight_ = 20.0;
      if (vKind > 6.5) {           // tre under tak: ingen mose
        c = mix(raw_, vec3(h), uPale) * vTint * uBright * (0.8 + 0.4 * spots.r);
        shine_ = 0.05;
      } else if (vKind > 0.5) {
        n = flat_;
        c = vTint * 0.2;
        vec2 at = vUv * 4.0;
        float hi = 0.0, deep = 0.0; // hvor høyt det er akkurat her, og hva det betyr i meter
        vec2 big = texture2D(uNoise, at * 0.7).rg;
        float grain = texture2D(uNoise, at * 5.3).g, edge = 1.0 - max(dot(n, v), 0.0);
        if (vKind < 1.5) {         // vevd stoff
          vec2 q = at * 520.0;
          float seen = smoothstep(1.6, 0.4, max(fwidth(q.x), fwidth(q.y))) * uFine;
          float thread = mix(0.5, 0.5 + 0.25 * (sin(q.x) * sign(sin(q.y * 0.5)) + sin(q.y)), seen), tuft = texture2D(uNoise, at * vec2(8.0, 6.0)).r;
          hi = 0.6 * thread + 0.4 * tuft; deep = 0.003;
          c *= (0.7 + 0.34 * thread) * (0.84 + 0.32 * tuft) * (0.8 + 0.4 * big.r);
          c *= 0.84 + 0.5 * edge * edge;
          c = max(mix(vec3(dot(c, vec3(0.35, 0.5, 0.15))), c, 1.22), 0.0); // sola bleker, så fargen må være mettet
        } else if (vKind < 2.5) {  // strå, som ligger langs v
          float stem = texture2D(uNoise, vec2(at.x * 7.0, at.y * 0.35)).g, thin = texture2D(uNoise, vec2(at.x * 19.0, at.y * 0.8 + 0.3)).r;
          hi = stem + 0.7 * thin; deep = 0.02;
          float lit = smoothstep(0.55, 1.15, hi);
          c *= mix(vec3(0.3, 0.26, 0.24), vec3(1.65, 1.55, 1.3), lit) * (0.7 + 0.6 * big.r);
          c = mix(c, c * vec3(0.78, 0.84, 0.66), smoothstep(0.52, 0.72, big.g) * 0.5); // litt grønske der det er fuktig
          shine_ = 0.1 * lit; tight_ = 12.0;
        } else if (vKind < 3.5) {  // gull, messing og jern
          vec3 back = reflect(-v, n);
          float worn = smoothstep(0.35, 0.65, big.r * 0.6 + grain * 0.4);
          c *= 0.5 + 2.1 * smoothstep(-0.15, 0.85, back.y + 0.12 * (grain - 0.5)) + 1.3 * pow(max(dot(back, uWay), 0.0), 3.0);
          c *= 0.55 + 0.6 * worn;
          hi = grain; deep = 0.0008; shine_ = 0.9; tight_ = 40.0;
        } else if (vKind < 4.5) {  // brent leire med glasur
          float ring = texture2D(uNoise, vec2(vUv.y * 90.0, 0.37)).r;
          hi = ring; deep = 0.0016;
          c *= (0.75 + 0.5 * big.r) * (0.84 + 0.32 * ring);
          c = mix(c, c * 0.45 + vec3(0.05, 0.03, 0.015), smoothstep(0.63, 0.7, grain) * 0.7);
          shine_ = 0.35; tight_ = 34.0; c += c * edge * edge * 0.6;
        } else if (vKind < 5.5) {  // frukt, og hattene på soppene
          c *= (0.78 + 0.44 * big.r) * (0.92 + 0.16 * grain);
          c = mix(c, c * c * 1.6 + 0.01, smoothstep(0.58, 0.72, texture2D(uNoise, at * 2.3).g) * 0.3);
          c += c * edge * edge * 0.8;
          hi = grain; deep = 0.001; shine_ = 0.3; tight_ = 26.0;
        } else {                   // stein
          vec3 q = vP * 0.55, w = flat_ * flat_;
          vec4 rock = texture2D(uNoise, q.zy) * w.x + texture2D(uNoise, q.xz) * w.y + texture2D(uNoise, q.xy) * w.z;
          q *= 6.0;
          vec4 fine = texture2D(uNoise, q.zy) * w.x + texture2D(uNoise, q.xz) * w.y + texture2D(uNoise, q.xy) * w.z;
          float crack = smoothstep(0.03, 0.0, abs(rock.g - 0.5)) * smoothstep(0.42, 0.55, rock.r) * smoothstep(9.0, 3.0, far);
          hi = 0.7 * rock.r + 0.5 * fine.r - 0.25 * crack; deep = 0.05;
          c *= (0.55 + 0.75 * rock.r + 0.35 * (fine.g - 0.5)) * (1.0 - 0.3 * crack);
          c = mix(c, vec3(0.42, 0.43, 0.33) * (0.6 + 0.5 * fine.r), smoothstep(0.62, 0.68, rock.b * 0.6 + fine.b * 0.4) * 0.5); // lav
          c = mix(c, vec3(0.13, 0.2, 0.03) * (0.5 + 1.2 * fine.r), grown);
          c *= mix(vec3(0.86, 0.9, 0.95), vec3(1.0, 0.94, 0.84), fine.b);
        }
        if (near > 0.0) {
          vec3 a = cross(py, n), b = cross(n, px); float det = dot(px, a);
          vec3 slope = (dFdx(hi) * a + dFdy(hi) * b) * sign(det);
          n = normalize(n - slope * min(deep * near / max(abs(det), 1e-9), 0.9 / max(length(slope), 1e-9)));
        }
      }`;

// Bytter ut lyset i et materiale fra ruinlys.js (grit eller gritMany). relief er hvor dypt bildet er, i meter,
// moss er hvor mye mose det er på det som vender opp, worn er hvor slitt og ujevnt det er, og warm er hvor mye av lyset som slippes gjennom i skyggen.
// more er tillegg fra andre filer, som jungly() i villglans.js: { uniforms, head, skin, sun, light }.
export function rich(material, { relief = 0.02, moss = 0, worn = 0.3, shade = true, warm = 0.1, more = null, kinds = false } = {}) {
  if (kinds) material.vertexShader = material.vertexShader.replace('void main() {', 'varying float vKind; void main() {').replace('vTint = tint;', `vKind = floor(tint.r / ${KIND}.0); vTint = tint - vec3(vKind * ${KIND}.0, 0.0, 0.0);`);
  Object.assign(material.uniforms, shade ? shading : {}, { uNoise: shared.uNoise, uFine: shared.uFine }, more?.uniforms);
  material.fragmentShader = /* glsl */`
    uniform sampler2D uMap, uNoise; uniform float uPale, uBright, uWet, uFine; varying vec3 vN, vP, vTint; varying vec2 vUv;
    ${DUSTY}
    ${shade ? SHADE : ''}
    ${more?.head ?? ''}
    float high(vec2 at) { return dot(texture2D(uMap, at).rgb, vec3(0.35, 0.5, 0.15)); }
    ${kinds ? 'varying float vKind;' : ''}
    void main() {
      vec3 n = normalize(vN), v = cameraPosition - vP; float far = length(v); v /= far;
      if (!gl_FrontFacing) n = -n;
      vec3 flat_ = n;
      float grown = 0.0; // hvor mye mose det er her
      vec3 raw_ = texture2D(uMap, vUv).rgb;
      float h = dot(raw_, vec3(0.35, 0.5, 0.15));
      // Det lyse i bildet stikker opp og det mørke ligger ned, så lyset treffer hver åre og hver sprekk ulikt.
      vec3 px = dFdx(vP), py = dFdy(vP); vec2 ux = dFdx(vUv), uy = dFdy(vUv);
      float near = smoothstep(15.0, 3.0, far) * uFine;
      if (near > 0.0) {
        vec3 a = cross(py, n), b = cross(n, px);
        vec3 t = a * ux.x + b * uy.x, s = a * ux.y + b * uy.y;
        float size = inversesqrt(max(max(dot(t, t), dot(s, s)), 1e-20));
        const float E = 0.004;
        n = normalize(n - (t * (high(vUv + vec2(E, 0.0)) - h) + s * (high(vUv + vec2(0.0, E)) - h)) * size * near * ${(relief / 0.004).toFixed(2)});
      }
      vec3 c = mix(raw_, vec3(h), uPale) * vTint * uBright;
      vec4 spots = texture2D(uNoise, vP.xz * 0.11 + vP.y * 0.07);
      c *= 1.0 - ${worn.toFixed(2)} * smoothstep(0.62, 0.36, spots.r) - ${(worn * 0.5).toFixed(2)} * smoothstep(0.6, 0.4, texture2D(uNoise, vP.xz * 0.53 + vP.yy * 0.4).g);
      ${moss ? `float green = smoothstep(0.52, 0.68, spots.g * 0.6 + texture2D(uNoise, vP.xz * 0.9 + vP.yy * 0.7).r * 0.4 + 0.16 * flat_.y - 0.12 * h) * ${moss.toFixed(2)};
      c = mix(c, vec3(0.2, 0.3, 0.07) * (0.5 + 1.1 * texture2D(uNoise, vP.xz * 2.7 + vP.yy * 2.1).g), green); grown = green;` : ''}
      ${more?.skin ?? ''}
      ${kinds ? STUFF : ''}
      float open = ${shade ? `mix(${warm.toFixed(2)}, 1.0, reaches(vP, flat_))` : '1.0'};
      ${more?.sun ?? ''}
      vec3 light = uSoft * (0.72 + 0.4 * n.y) + uSunny * max(dot(n, uWay), 0.0) * open + gazeOn(vP, n);
      ${more?.light ?? ''}
      c *= light;
      ${kinds ? 'if (shine_ > 0.0) c += shine_ * light * (0.25 + 0.75 * open) * pow(max(dot(reflect(-uWay, n), v), 0.0), tight_);' : ''}
      c += (uWet + 0.05) * light * open * pow(max(dot(reflect(-uWay, n), v), 0.0), 18.0) * 0.6;
      gl_FragColor = vec4(tone(throughAir(c, vP)), 1.0);
      #include <colorspace_fragment>
    }`;
  return material;
}

// Malte klosser: årene i treet synes i lyset, og kantene er runde og har en fuge mellom seg. tiles er hvor mange bilder det er bortover og nedover.
export function blocky(material, [cols, rows], { shade = true, smooth = false } = {}) {
  Object.assign(material.uniforms, shading, { uNoise: shared.uNoise });
  material.fragmentShader = /* glsl */`
    uniform sampler2D uMap, uNoise; uniform float uBright; varying vec3 vN, vP, vTint; varying vec2 vUv;
    ${DUSTY}
    ${SHADE}
    float high(vec2 at) { return dot(texture2D(uMap, at).rgb, vec3(0.35, 0.5, 0.15)); }
    void main() {
      vec3 n = normalize(vN), flat_ = n, v = cameraPosition - vP; float far = length(v); v /= far;
      vec3 c = texture2D(uMap, vUv).rgb;
      float line = 1.0;
      ${smooth ? '' : `float near = smoothstep(24.0, 5.0, far);
      if (near > 0.0) {
        vec3 px = dFdx(vP), py = dFdy(vP); vec2 ux = dFdx(vUv), uy = dFdy(vUv);
        vec3 a = cross(py, n), b = cross(n, px);
        float det = dot(px, a); det = abs(det) < 1e-12 ? 1e-12 : det;
        const vec2 GRID = vec2(${cols.toFixed(1)}, ${rows.toFixed(1)});
        vec3 t = (a * ux.x + b * uy.x) * GRID.x / det, s = (a * ux.y + b * uy.y) * GRID.y / det;
        vec2 per = max(vec2(length(t), length(s)), 1e-4), at = fract(vUv * GRID);  // bilder per meter
        t /= per.x; s /= per.y;
        vec2 to = min(at, 1.0 - at) / per, dot_ = 1.0 / (GRID * 256.0);            // meter til kanten
        vec2 slope = vec2(high(vUv + vec2(dot_.x, 0.0)) - high(vUv - vec2(dot_.x, 0.0)), high(vUv + vec2(0.0, dot_.y)) - high(vUv - vec2(0.0, dot_.y))) * step(0.03, to) * 1.3;
        vec2 rim = smoothstep(vec2(0.06), vec2(0.0), to) * sign(0.5 - at);
        n = normalize(n - (t * (slope.x + rim.x * 0.75) + s * (slope.y + rim.y * 0.75)) * near);
        line = 1.0 - 0.45 * near * smoothstep(0.016, 0.004, min(to.x, to.y));
      }`}
      c *= vTint * uBright * line * (0.8 + 0.4 * texture2D(uNoise, vP.xz * 0.045 + vP.y * 0.03).r);
      float open = ${shade ? 'mix(0.06, 1.0, reaches(vP, flat_))' : '1.0'};
      vec3 light = uSoft * (0.75 + 0.35 * n.y) + uSunny * max(dot(n, uWay), 0.0) * open + gazeOn(vP, n);
      // Et lag klarlakk: sola gir et skarpt glimt, og kantene speiler himmelen.
      vec3 back = reflect(-v, n); float coat = 0.04 + 0.96 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
      c = c * light + uSunny * open * (0.09 * pow(max(dot(back, uWay), 0.0), 22.0) + 0.5 * pow(max(dot(back, uWay), 0.0), 220.0)) + clearAir(back) * coat * (0.5 - 0.36 * max(flat_.y, 0.0)) * (0.4 + 0.6 * open);
      gl_FragColor = vec4(tone(throughAir(c, vP)), 1.0);
      #include <colorspace_fragment>
    }`;
  return material;
}

// more er tillegg fra andre filer: { uniforms, head, sun, skin }, der sun står i vertex shaderen.
// Løv av flate kort. Normalen peker ut fra midten av busken, så den blir rund i lyset, og sola skinner gjennom bladene.
export function leafy(map, { bright = 1.5, sway = 1, more = null } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { ...air, ...shading, uPush: shared.uPush, uMap: { value: map }, ...more?.uniforms },
    side: THREE.DoubleSide, alphaToCoverage: true,
    vertexShader: /* glsl */`
      attribute vec3 tint; uniform float uTime; varying vec3 vP, vTint, vN; varying vec2 vUv; varying float vSun;
      ${PUSH}
      ${SHADE}
      ${more?.head ?? ''}
      void main() {
        vec3 w = position;
        vSun = mix(0.12, 1.0, reaches(w + uWayOut(), vec3(0.0)));
        ${more?.sun ?? ''}
        w += pushed(vec3(w.x, w.y - 0.3, w.z), 0.8) * ${(0.75 * sway).toFixed(2)};
        float gust = 0.6 + 0.6 * sin(uTime * 0.31 + w.x * 0.05 + w.z * 0.07);
        w += ${sway.toFixed(2)} * gust * vec3(sin(uTime * 1.7 + w.x * 0.8 + w.z * 0.5) * 0.06, sin(uTime * 2.3 + w.x * 1.7 + w.y) * 0.035, cos(uTime * 1.3 + w.z * 0.7) * 0.06);
        vP = w; vN = normal; vTint = tint${more ? ' * hue' : ''}; vUv = uv;
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0);
      }`.replace('uWayOut()', 'normal * 0.25'),
    fragmentShader: /* glsl */`
      uniform sampler2D uMap; varying vec3 vP, vTint, vN; varying vec2 vUv; varying float vSun;
      ${DUSTY}
      void main() {
        vec4 t = texture2D(uMap, vUv);
        float a = (t.a - 0.4) / max(fwidth(t.a), 0.0001) + 0.5;
        if (a < 0.05) discard;
        vec3 c = t.rgb * vTint * ${bright.toFixed(2)} * (0.3 + 0.7 * smoothstep(0.35, 0.95, t.a));
        vec3 n = normalize(vN), to = normalize(vP - cameraPosition);
        float through = pow(max(dot(to, uWay), 0.0), 3.0);
        vec3 light = uSoft * (0.8 + 0.5 * n.y) + uSunny * vSun * (0.12 + 0.62 * max(dot(n, uWay) * 0.75 + 0.25, 0.0));
        c = c * light + c * vec3(1.15, 1.2, 0.35) * uSunny * vSun * through * ${more ? '1.5' : '0.9'};
        gl_FragColor = vec4(tone(throughAir(c, vP)), min(a, 1.0));
        #include <colorspace_fragment>
      }`,
  });
}

// Stråler av sol gjennom støvet. list er { at, wide, long }: stedet de treffer, bredden og hvor langt opp de går.
export function shafts(list, way, tint = [1, 0.8, 0.5], much = 0.2, clear = 0) { // clear: så mange meter fra øynene er strålen borte
  const up = new THREE.Vector3(...way).normalize();
  const [position, at, index] = [[], [], []];
  list.forEach(({ at: foot, wide, long }, i) => {
    const k = i * 4;
    for (const [s, t] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { position.push(foot[0] + up.x * long * t, foot[1] + up.y * long * t, foot[2] + up.z * long * t); at.push(s, t, wide, (i * 0.37) % 1); }
    index.push(k, k + 1, k + 2, k, k + 2, k + 3);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('at', new THREE.Float32BufferAttribute(at, 4));
  g.setIndex(index);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...air, uNoise: shared.uNoise, uTint: { value: new THREE.Vector3(...tint) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      attribute vec4 at; uniform vec3 uWay; varying vec3 vAt; varying float vNear;${clear ? ' varying vec3 vP;' : ''}
      void main() {
        vec3 side = normalize(cross(position - cameraPosition, uWay) + 1e-5);
        vec3 p = position + side * at.x * at.z * (0.6 + 0.5 * at.y);
        vAt = vec3(at.xy, at.w); vNear = smoothstep(1.5, 6.0, length(position + uWay * 3.0 - cameraPosition));
        ${clear ? 'vP = p;' : ''}
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform float uTime, uDim; uniform vec3 uTint; varying vec3 vAt; varying float vNear;${clear ? ' varying vec3 vP;' : ''}
      void main() {
        float edge = 1.0 - vAt.x * vAt.x;
        float streak = texture2D(uNoise, vec2(vAt.x * 0.16 + vAt.z + uTime * 0.004, vAt.z * 3.0 + vAt.y * 0.03)).r;
        float a = edge * edge * smoothstep(0.3, 0.75, streak) * smoothstep(0.0, 0.12, vAt.y) * smoothstep(1.0, 0.45, vAt.y) * vNear * uDim;
        ${clear ? `a *= smoothstep(${clear.toFixed(1)}, ${(clear * 3.5).toFixed(1)}, distance(vP, cameraPosition));` : ''}
        gl_FragColor = vec4(uTint * a * ${much.toFixed(2)}, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 13;
  return mesh;
}

// En stamme eller en stor grein som er rund i lyset, med furer nedover og litt sving. Legges i en Pile.
export function trunk(pile, x, z, r, from, to, seed, { sides = 12, flare = 0.55, tint = [1, 0.96, 0.88] } = {}) {
  const roll = (n) => { const s = Math.sin((n + seed) * 12.9898 + 4.1) * 43758.5453; return s - Math.floor(s); };
  const parts = Math.max(4, Math.round((to - from) / 4.5));
  const g = new THREE.CylinderGeometry(1, 1, 1, sides, parts, true);
  const { position, uv } = g.attributes;
  const round = Math.max(2, Math.round(r * 3));
  const bend = Array.from({ length: parts + 1 }, (_, i) => (i && i < parts ? [(roll(i) - 0.5) * r * 0.3, (roll(i * 3) - 0.5) * r * 0.3] : [0, 0]));
  for (let i = 0; i < position.count; i++) {
    const t = position.getY(i) + 0.5;
    const row = Math.round(t * parts);
    const a = (i % (sides + 1)) % sides / sides * Math.PI * 2;
    const wide = r * (1 + flare * (1 - t) ** 3) * (1 + 0.085 * Math.sin(a * 5 + seed + t * 3) + 0.05 * Math.sin(a * 9 + seed * 2 - t * 5) + 0.07 * (roll(row * 7) - 0.5));
    const y = from + (to - from) * t;
    position.setXYZ(i, x + bend[row][0] + Math.sin(a) * wide, y, z + bend[row][1] + Math.cos(a) * wide);
    uv.setXY(i, uv.getX(i) * round, y * 0.22);
  }
  g.computeVertexNormals();
  // Sømmen bak skal ikke synes.
  const { normal } = g.attributes;
  const [a, b] = [new THREE.Vector3(), new THREE.Vector3()];
  for (let i = 0; i < position.count; i += sides + 1) {
    a.fromBufferAttribute(normal, i).add(b.fromBufferAttribute(normal, i + sides)).normalize();
    normal.setXYZ(i, a.x, a.y, a.z);
    normal.setXYZ(i + sides, a.x, a.y, a.z);
  }
  pile.add(g, new THREE.Matrix4(), tint);
}

// Et teppe av dis langt nede, som driver sakte.
export function mist(y, middle, reach, tint, much = 0.8) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(reach * 2, reach * 2).rotateX(-Math.PI / 2).translate(middle[0], y, middle[1]), new THREE.ShaderMaterial({
    uniforms: { ...air, uNoise: shared.uNoise, uTint: { value: new THREE.Vector3(...tint) } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform vec3 uTint; varying vec3 vP;
      ${DUSTY}
      void main() {
        vec2 q = vP.xz * 0.018;
        float a = texture2D(uNoise, q + uTime * vec2(0.003, 0.0016)).r, b = texture2D(uNoise, q * 2.6 - uTime * vec2(0.004, 0.002)).g;
        float thick = smoothstep(0.3, 0.7, a * 0.68 + b * 0.32);
        float ahead = texture2D(uNoise, q + uWay.xz * 0.02 + uTime * vec2(0.003, 0.0016)).r;
        vec3 c = uTint * (uSoft * 1.6 + uSunny * (0.22 + 0.9 * clamp(a - ahead + 0.25, 0.0, 0.6)));
        gl_FragColor = vec4(tone(throughAir(c, vP)), thick * ${much.toFixed(2)});
        #include <colorspace_fragment>
      }`,
  }));
  mesh.renderOrder = 2;
  return mesh;
}

// Lamper man kan se, som lyser på flatene rundt seg. Brukes på et materiale fra rich().
export function lamplit(material, lamps, tint = [1.5, 0.8, 0.36]) {
  material.uniforms.uLamps = { value: lamps.map((at) => new THREE.Vector3(...at)) };
  material.fragmentShader = material.fragmentShader.replace('void main() {', `uniform vec3 uLamps[${lamps.length}];
    void main() {`).replace('c *= light;', `for (int i = 0; i < ${lamps.length}; i++) {
        vec3 d = uLamps[i] - vP; float q = dot(d, d);
        if (q < 90.0) light += vec3(${tint.map((k) => k.toFixed(2)).join(', ')}) * (max(dot(n, d) * inversesqrt(q), 0.0) + 0.12) * max(0.0, 1.0 - q / 90.0) * 2.2 / (1.0 + 0.3 * q);
      }
      c *= light;`);
  return material;
}
