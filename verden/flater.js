// Utseendet på alt i verdenen: vegger, vann, ild, røyk og lamper.
// Lyset ligger ferdig i hvert hjørne av hver flate (se lys.js), så skjermkortet har lite å regne på.
import * as THREE from 'three';
import { HEIGHT, SIZE, CELL } from './bane.js';

const WORLD = SIZE * CELL;

// Felles tall som alle flatene leser. Endres ett sted, og gjelder overalt.
export const shared = {
  uTime: { value: 0 },
  uLevels: { value: new THREE.Vector4(1, 1, 1, 1) }, // styrken på fast lys, flimmer A, flimmer B og ild
  uAmbient: { value: new THREE.Color() },
  uGain: { value: 1 },
  uFog: { value: 0 },
  uFogColour: { value: new THREE.Color() },
  uNoise: { value: null },
  uLamps: { value: null },
};

// Mykt støybilde uten skjøter. Brukes til skitt, bølger, flammer og røyk.
export function makeNoise(size = 256) {
  const data = new Uint8Array(size * size * 4);
  for (let channel = 0; channel < 4; channel++) {
    const sum = new Float32Array(size * size);
    for (let octave = 0, cells = 4, weight = 1; octave < 5; octave++, cells *= 2, weight *= 0.55) {
      const grid = Float32Array.from({ length: cells * cells }, () => Math.random() - 0.5);
      for (let y = 0; y < size; y++) {
        const fy = (y / size) * cells;
        const y0 = Math.floor(fy);
        const ty = (fy - y0) ** 2 * (3 - 2 * (fy - y0));
        for (let x = 0; x < size; x++) {
          const fx = (x / size) * cells;
          const x0 = Math.floor(fx);
          const tx = (fx - x0) ** 2 * (3 - 2 * (fx - x0));
          const at = (i, j) => grid[((y0 + j) % cells) * cells + ((x0 + i) % cells)];
          const top = at(0, 0) + (at(1, 0) - at(0, 0)) * tx;
          const bottom = at(0, 1) + (at(1, 1) - at(0, 1)) * tx;
          sum[y * size + x] += (top + (bottom - top) * ty) * weight;
        }
      }
    }
    for (let i = 0; i < sum.length; i++) data[i * 4 + channel] = Math.max(0, Math.min(255, 127.5 + sum[i] * 190));
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

const LIT_VERTEX = /* glsl */`
  attribute vec3 lightS, lightA, lightB;
  attribute vec2 lightF; // ild og hjørneskygge
  uniform vec4 uLevels;
  uniform float uGain;
  uniform vec3 uAmbient;
  vec3 bakedLight() {
    vec3 l = lightS * uLevels.x + lightA * uLevels.y + lightB * uLevels.z + vec3(1.0, 0.42, 0.1) * lightF.x * uLevels.w;
    return (l * uGain + uAmbient) * lightF.y;
  }`;

const FINISH = /* glsl */`
  uniform float uFog, uTime;
  uniform vec3 uFogColour;
  float fogAmount(float d) { return 1.0 - exp(-pow(d * uFog, 1.35)); }
  vec3 finish(vec3 c) {
    c = c / (1.0 + 0.3 * c);
    // Litt korn, så mørke flater ikke får synlige striper.
    float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    return max(c + (grain - 0.5) * c * 0.02 + (grain - 0.5) / 2000.0, 0.0);
  }`;

// Vegger, gulv og tak.
export function surface(map, { trim = null, dirt = 1, bright = 1, lit = 0, shadows = false, ...rest } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { ...shared, uMap: { value: map }, uTrim: { value: new THREE.Color(trim ?? 0) }, uDirt: { value: dirt }, uBright: { value: bright }, uLit: { value: lit } },
    defines: { ...(trim && { TRIM: '' }), ...(lit && { LIT: '' }), ...(shadows && { SHADOWS: '' }) },
    vertexShader: /* glsl */`
      ${LIT_VERTEX}
      varying vec2 vUv; varying vec3 vLight, vWorld;
      void main() {
        vUv = uv;
        vLight = bakedLight();
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uMap, uNoise;
      uniform vec3 uTrim;
      uniform float uDirt, uBright, uLit;
      varying vec2 vUv; varying vec3 vLight, vWorld;
      ${FINISH}
      void main() {
        vec3 c = texture2D(uMap, vUv).rgb;
        #ifdef LIT // grønne lysstriper i bildet lyser av seg selv
          vec3 strip = c * uLit * smoothstep(0.2, 0.45, c.g - max(c.r, c.b)) * (0.75 + 0.25 * sin(uTime * 0.9 + vWorld.x * 0.4 + vWorld.z * 0.4));
        #endif
        #ifdef TRIM
          float board = 1.0 - smoothstep(0.094, 0.1, vWorld.y);
          c = mix(c, uTrim * (0.8 + 0.4 * smoothstep(0.06, 0.09, vWorld.y)), board);
          c *= 1.0 - 0.45 * smoothstep(0.02, 0.0, abs(vWorld.y - 0.105));
        #endif
        // Store flekker som går på tvers av mønsteret, så det ikke ser kopiert ut.
        float dirt = texture2D(uNoise, vWorld.xz * 0.047 + vWorld.y * vec2(0.071, 0.033)).r;
        c *= uBright * mix(1.0, 0.62 + 0.62 * smoothstep(0.25, 0.7, dirt), uDirt);
        c *= vLight;
        #ifdef SHADOWS // noe stort og mørkt som beveger seg over taket
          float shade = texture2D(uNoise, vWorld.xz * 0.021 + uTime * vec2(0.011, -0.007)).b * 0.6 + texture2D(uNoise, vWorld.xz * 0.055 - uTime * vec2(0.017, 0.012)).a * 0.4;
          c *= 0.16 + 0.84 * smoothstep(0.4, 0.62, shade);
        #endif
        #ifdef LIT
          c += strip;
        #endif
        float f = fogAmount(distance(vWorld, cameraPosition));
        c = mix(c, uFogColour * (0.02 + vLight * 0.55), f);
        gl_FragColor = vec4(finish(c), 1.0);
        #include <colorspace_fragment>
      }`,
    ...rest,
  });
}

export function lampPanel(map) {
  return new THREE.ShaderMaterial({
    uniforms: { ...shared, uMap: { value: map } },
    vertexShader: /* glsl */`
      attribute vec4 glow; // farge og gruppe
      uniform vec4 uLevels;
      varying vec2 vUv; varying vec3 vGlow, vWorld;
      void main() {
        vUv = uv;
        float level = glow.a < 0.5 ? uLevels.x : glow.a < 1.5 ? uLevels.y : glow.a < 2.5 ? uLevels.z : glow.a < 3.5 ? uLevels.w : 0.04;
        vGlow = glow.rgb * (0.03 + level);
        vWorld = position;
        gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uMap;
      varying vec2 vUv; varying vec3 vGlow, vWorld;
      ${FINISH}
      void main() {
        vec3 c = texture2D(uMap, vUv).rgb * vGlow * 1.5;
        c = mix(c, uFogColour * vGlow, 0.7 * fogAmount(distance(vWorld, cameraPosition)));
        gl_FragColor = vec4(finish(c), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

export function water() {
  return new THREE.ShaderMaterial({
    uniforms: shared,
    transparent: true,
    vertexShader: /* glsl */`
      ${LIT_VERTEX}
      varying vec3 vLight, vWorld; varying float vDeep;
      void main() {
        vLight = bakedLight();
        vDeep = uv.x; // 1 der vannet er dypt
        vWorld = position;
        gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise, uLamps;
      uniform vec4 uLevels;
      varying vec3 vLight, vWorld; varying float vDeep;
      ${FINISH}
      void main() {
        vec2 wave = texture2D(uNoise, vWorld.xz * 0.19 + uTime * vec2(0.012, 0.008)).rg
                  + texture2D(uNoise, vWorld.zx * 0.31 - uTime * vec2(0.009, 0.014)).ba - 1.0;
        vec3 n = normalize(vec3(wave.x * 0.06, 1.0, wave.y * 0.06));
        vec3 toPoint = vWorld - cameraPosition;
        float d = length(toPoint);
        vec3 r = reflect(toPoint / d, n);
        r.y = max(r.y, 0.03);
        // Hvor treffer speilstrålen taket? Der slår vi opp om det henger en lampe.
        float far = (${HEIGHT.toFixed(2)} - vWorld.y) / r.y;
        vec4 lamp = texture2D(uLamps, (vWorld.xz + r.xz * far) / ${WORLD.toFixed(1)});
        float level = lamp.a > 0.9 ? uLevels.x : lamp.a > 0.6 ? uLevels.y : uLevels.z;
        vec3 mirror = lamp.rgb * level * 2.6 * exp(-far * 0.12) + vLight * 0.32;
        float fresnel = 0.07 + 0.93 * pow(1.0 - clamp(dot(-toPoint / d, n), 0.0, 1.0), 4.0);
        vec3 deep = mix(vec3(0.05, 0.16, 0.15), vec3(0.012, 0.05, 0.075), vDeep) * vLight * (1.0 + 1.6 * wave.x);
        vec3 c = mix(deep, mirror, fresnel);
        float f = fogAmount(d);
        c = mix(c, uFogColour * (0.02 + vLight * 0.55), f);
        gl_FragColor = vec4(finish(c), max(mix(mix(0.5, 0.86, vDeep), 0.96, fresnel), f));
        #include <colorspace_fragment>
      }`,
  });
}

// --- Ting som alltid snur seg mot deg ---

// Hver ting har et sted, en størrelse og et tilfeldig tall. Alle tegnes i én omgang.
export function billboards(items, material) {
  const plane = new THREE.PlaneGeometry(1, 1);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.index = plane.index;
  geometry.setAttribute('position', plane.attributes.position);
  geometry.setAttribute('uv', plane.attributes.uv);
  geometry.setAttribute('place', new THREE.InstancedBufferAttribute(new Float32Array(items.flatMap((i) => i.place)), 4));
  geometry.setAttribute('size', new THREE.InstancedBufferAttribute(new Float32Array(items.flatMap((i) => i.size)), 2));
  geometry.setAttribute('tint', new THREE.InstancedBufferAttribute(new Float32Array(items.flatMap((i) => i.tint ?? [1, 1, 1, 0])), 4));
  geometry.instanceCount = items.length;
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  return mesh;
}

const BILLBOARD = /* glsl */`
  attribute vec4 place, tint; // sted og tilfeldig tall, farge og gruppe
  attribute vec2 size;
  varying vec2 vUv; varying vec4 vTint; varying float vSeed, vNear, vDist;
  vec3 facing(vec3 centre, vec2 offset, bool upright) {
    vec3 away = centre - cameraPosition;
    vDist = length(away);
    if (upright) away.y = 0.0;
    vec3 forward = normalize(away + vec3(0.0, 0.0, 1e-4));
    vec3 right = normalize(cross(forward, vec3(0.0, 1.0, 0.0)) + vec3(1e-5, 0.0, 0.0));
    vec3 up = cross(right, forward);
    return centre + right * offset.x + up * offset.y;
  }`;

export function flame() {
  return new THREE.ShaderMaterial({
    uniforms: shared, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      ${BILLBOARD}
      void main() {
        vUv = uv; vSeed = place.w;
        gl_Position = projectionMatrix * viewMatrix * vec4(facing(place.xyz, position.xy * size, true), 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise;
      uniform vec4 uLevels;
      varying vec2 vUv; varying float vSeed, vDist;
      ${FINISH}
      void main() {
        float t = uTime + vSeed * 31.0;
        vec2 p = vec2(vUv.x - 0.5, vUv.y);
        float wobble = texture2D(uNoise, vec2(vUv.x * 0.35 + vSeed, vUv.y * 0.35 - t * 0.33)).r - 0.5;
        float lick = texture2D(uNoise, vec2(vUv.x * 0.9 - vSeed, vUv.y * 0.55 - t * 0.62)).g;
        p.x += wobble * 0.55 * p.y;
        float width = 0.36 * pow(max(1.0 - p.y, 0.0), 0.75) * smoothstep(-0.08, 0.16, p.y);
        float body = smoothstep(width, width * 0.15, abs(p.x));
        float heat = body * smoothstep(0.1 + 0.85 * p.y, 0.5 + 0.75 * p.y, lick + 0.42 * body);
        heat *= smoothstep(1.0, 0.72, vUv.y);
        vec3 c = mix(vec3(0.9, 0.12, 0.01), vec3(1.0, 0.52, 0.08), smoothstep(0.1, 0.6, heat));
        c = mix(c, vec3(1.0, 0.88, 0.5), smoothstep(0.6, 1.0, heat * (1.15 - p.y)));
        c *= heat * 1.7 * uLevels.w * (1.0 - 0.8 * fogAmount(vDist));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

// En oval virvel som man går inn i.
export function portal() {
  return new THREE.ShaderMaterial({
    uniforms: shared, transparent: true, depthWrite: false,
    vertexShader: /* glsl */`
      ${BILLBOARD}
      void main() {
        vUv = uv; vSeed = place.w; vTint = tint;
        gl_Position = projectionMatrix * viewMatrix * vec4(facing(place.xyz, position.xy * size, true), 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise;
      varying vec2 vUv; varying vec4 vTint; varying float vSeed, vDist;
      ${FINISH}
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        float turn = atan(p.y, p.x) / 6.2831853;
        // To lag med støy som skrur seg innover i hver sin fart. Heltall rundt gir ingen skjøt.
        float a = textureLod(uNoise, vec2(turn * 2.0 + r * 0.9 - uTime * 0.05, r * 0.45 + uTime * 0.12 + vSeed), 1.0).r;
        float b = textureLod(uNoise, vec2(turn * 3.0 + r * 1.4 - uTime * 0.09, r * 0.8 + uTime * 0.2), 1.0).g;
        float edge = 0.86 + 0.16 * (a - 0.5);
        float body = smoothstep(edge, edge - 0.07, r);
        float rim = smoothstep(edge - 0.32, edge - 0.02, r) * body;
        float swirl = smoothstep(0.42, 0.72, a * 0.6 + b * 0.5) * smoothstep(0.05, 0.5, r);
        // vTint.a er hvor stengt portalen er. En stengt portal er nesten svart, med en svak ring.
        float power = 1.0 - vTint.a;
        vec3 c = vTint.rgb * (0.02 + power * (0.03 + 1.1 * swirl) + (0.12 + 1.38 * power) * rim) + vec3(0.6) * rim * swirl * power;
        c = mix(c, uFogColour * vTint.rgb * 0.4, 0.7 * fogAmount(vDist));
        gl_FragColor = vec4(finish(c), body * 0.97);
        #include <colorspace_fragment>
      }`,
  });
}

export function embers() {
  return new THREE.ShaderMaterial({
    uniforms: shared, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      uniform float uTime;
      ${BILLBOARD}
      void main() {
        vUv = uv;
        float life = fract(uTime * (0.22 + 0.2 * place.w) + place.w * 17.0);
        vSeed = life;
        vec3 centre = place.xyz + vec3(sin(place.w * 90.0 + life * 5.0) * 0.28 * life, life * 1.5, cos(place.w * 57.0 + life * 4.0) * 0.28 * life);
        gl_Position = projectionMatrix * viewMatrix * vec4(facing(centre, position.xy * size * (1.0 - life), false), 1.0);
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vUv; varying float vSeed;
      void main() {
        float glow = smoothstep(0.5, 0.1, distance(vUv, vec2(0.5)));
        gl_FragColor = vec4(vec3(1.0, 0.4, 0.08) * glow * (1.0 - vSeed) * 1.6, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

// Skjæret rundt en lampe. Blir sterkere når det er tåke i lufta.
export function halo() {
  return new THREE.ShaderMaterial({
    uniforms: shared, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      uniform vec4 uLevels;
      ${BILLBOARD}
      void main() {
        vUv = uv;
        float level = tint.a < 0.5 ? uLevels.x : tint.a < 1.5 ? uLevels.y : tint.a < 2.5 ? uLevels.z : uLevels.w;
        vTint = vec4(tint.rgb * level, 1.0);
        gl_Position = projectionMatrix * viewMatrix * vec4(facing(place.xyz, position.xy * size, false), 1.0);
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vUv; varying vec4 vTint; varying float vDist;
      ${FINISH}
      void main() {
        float g = max(0.0, 1.0 - 2.0 * distance(vUv, vec2(0.5)));
        float strength = (0.05 + min(uFog * 3.0, 0.4)) * smoothstep(0.3, 1.8, vDist) * (1.0 - fogAmount(vDist) * 0.8);
        gl_FragColor = vec4(vTint.rgb * g * g * g * strength, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

export function mist() {
  return new THREE.ShaderMaterial({
    uniforms: shared, transparent: true, depthWrite: false,
    vertexShader: /* glsl */`
      uniform float uTime;
      ${BILLBOARD}
      void main() {
        vUv = uv; vSeed = place.w; vTint = tint;
        vec3 centre = place.xyz + 0.35 * vec3(sin(uTime * 0.13 + place.w * 40.0), 0.25 * sin(uTime * 0.17 + place.w * 20.0), cos(uTime * 0.11 + place.w * 60.0));
        vec3 at = facing(centre, position.xy * size, true);
        // Nær og langt unna forsvinner røyken. Det sparer brillene for mye arbeid.
        vNear = smoothstep(0.5, 2.2, vDist) * smoothstep(17.0, 11.0, vDist);
        gl_Position = vNear > 0.0 ? projectionMatrix * viewMatrix * vec4(at, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise;
      varying vec2 vUv; varying vec4 vTint; varying float vSeed, vNear;
      ${FINISH}
      void main() {
        float n = texture2D(uNoise, vUv * 0.42 + vSeed * 7.0 + uTime * vec2(0.008, -0.005)).r;
        float shape = smoothstep(0.5, 0.05, distance(vUv, vec2(0.5)));
        float a = shape * smoothstep(0.28, 0.75, n) * 0.8 * vNear;
        gl_FragColor = vec4(finish(uFogColour * vTint.rgb), a);
        #include <colorspace_fragment>
      }`,
  });
}

// Et øye som alltid ser rett på deg. Det blunker sakte, og noen av dem lukker seg en stund.
export function eyes() {
  return new THREE.ShaderMaterial({
    uniforms: shared, transparent: true, depthWrite: false,
    vertexShader: /* glsl */`
      ${BILLBOARD}
      void main() {
        vUv = uv; vSeed = place.w; vTint = tint;
        gl_Position = projectionMatrix * viewMatrix * vec4(facing(place.xyz, position.xy * size, false), 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise;
      varying vec2 vUv; varying vec4 vTint; varying float vSeed, vDist; // vTint.a er 1 for øynene på himmelen
      ${FINISH}
      void main() {
        vec2 p = (vUv - 0.5) * 2.2;
        float t = uTime + vSeed * 97.0;
        // Åpent det meste av tiden. Blunker, og er av og til lukket i mange sekunder.
        float blink = smoothstep(0.0, 0.05, abs(fract(t * (0.09 + 0.06 * vSeed)) - 0.5));
        float awake = smoothstep(-0.72, -0.5, sin(t * 0.13 + vSeed * 40.0));
        float open = blink * awake * 0.72;
        float lid = open * sqrt(max(0.0, 1.0 - p.x * p.x)) * (1.0 - 0.18 * p.x * sign(vSeed - 0.5));
        float skin = smoothstep(1.0, 0.72, length(p * vec2(0.92, 1.25)));
        float ball = smoothstep(lid, lid - 0.06, abs(p.y)) * step(0.02, open);
        // Blikket rykker litt til siden, slik ekte øyne gjør.
        float beat = floor(t * 1.7);
        vec2 dart = 0.07 * (fract(sin(vec2(beat, beat + 7.0) * 43.7) * 1731.3) - 0.5);
        vec2 q = p - dart;
        float r = length(q);
        float a = atan(q.y, q.x);
        float vein = textureLod(uNoise, vec2(a * 0.95, r * 0.22 + vSeed), 0.0).g;
        vec3 white = mix(vec3(0.74, 0.68, 0.5), vec3(0.55, 0.05, 0.03), smoothstep(0.52, 0.68, vein) * smoothstep(0.35, 0.95, r));
        float fibre = textureLod(uNoise, vec2(a * 1.59, r * 0.4 + vSeed * 3.0), 0.0).r;
        vec3 iris = vTint.rgb * (0.35 + 1.5 * fibre) * smoothstep(0.47, 0.38, r);
        float slit = smoothstep(0.09, 0.05, abs(q.x) + 0.12 * q.y * q.y * 3.0) * smoothstep(0.4, 0.34, abs(q.y));
        vec3 eye = mix(white, iris + vTint.rgb * 0.15, smoothstep(0.47, 0.43, r)) * (1.0 - slit);
        eye *= 1.0 - 0.75 * smoothstep(0.4, 1.0, length(p));
        eye *= smoothstep(-0.02, 0.22, lid - p.y);           // skygge fra det øvre lokket
        eye += 0.8 * smoothstep(0.09, 0.03, distance(p, vec2(-0.16, 0.18)));
        vec3 flesh = vec3(0.05, 0.035, 0.03) * (0.5 + vein);
        vec3 c = mix(flesh, eye * 0.62, ball);
        c = mix(c, uFogColour * 0.05, vTint.a > 0.5 ? 0.35 : 0.8 * fogAmount(vDist));
        float alpha = max(ball, skin * (vTint.a > 0.5 ? 0.35 : 0.9));
        gl_FragColor = vec4(finish(c), alpha);
        #include <colorspace_fragment>
      }`,
  });
}

// Kraftfelt: sekskanter av lys. uPower går fra 1 til 0 når det slås av.
export function field(colour = [0.2, 1, 0.45], strength = 1) {
  return new THREE.ShaderMaterial({
    uniforms: { ...shared, uPower: { value: 1 }, uColour: { value: new THREE.Vector3(...colour) }, uStrength: { value: strength } },
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      varying vec2 vUv; varying vec3 vWorld;
      void main() {
        vUv = uv; // meter bortover, og 0 til 1 oppover
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform float uPower, uStrength; uniform vec3 uColour;
      varying vec2 vUv; varying vec3 vWorld;
      ${FINISH}
      float hex(vec2 p) {
        p = abs(p);
        return max(dot(p, vec2(0.5, 0.8660254)), p.x);
      }
      void main() {
        vec2 p = vec2(vUv.x, vWorld.y) * 3.4;
        vec2 s = vec2(1.0, 1.7320508);
        vec2 a = mod(p, s) - s * 0.5, b = mod(p - s * 0.5, s) - s * 0.5;
        vec2 cell = dot(a, a) < dot(b, b) ? a : b;
        float line = smoothstep(0.4, 0.49, hex(cell));
        vec2 id = p - cell;
        float n = texture2D(uNoise, id * 0.031 + uTime * vec2(0.02, 0.033)).r;
        float wave = smoothstep(0.12, 0.0, abs(fract(vWorld.y * 0.22 - uTime * 0.16) - 0.5));
        float hole = smoothstep(uPower - 0.15, uPower + 0.02, n * 0.7 + 0.25);   // slukner rute for rute
        float edge = smoothstep(0.93, 1.0, vUv.y) + smoothstep(0.05, 0.0, vUv.y);
        float light = 0.05 + 0.5 * line * (0.35 + n) + 0.25 * wave + 0.12 * smoothstep(0.5, 0.75, n) + 0.4 * edge;
        light *= uPower >= 1.0 ? 1.0 : (1.0 - hole);
        gl_FragColor = vec4(uColour * light * uStrength * smoothstep(0.0, 0.3, uPower), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

// Løse ting: bordet, nøkkelen, poden. light er lyset der tingen står, glow er hvor mye den lyser selv.
export function prop(colour, { glow = 0, light = [0.25, 0.3, 0.28], shine = 0.5, ...rest } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { ...shared, uColour: { value: new THREE.Color(colour) }, uGlow: { value: glow }, uLight: { value: new THREE.Vector3(...light) }, uShine: { value: shine } },
    vertexShader: /* glsl */`
      varying vec3 vNormal2, vWorld;
      void main() {
        vNormal2 = mat3(modelMatrix) * normal;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uColour, uLight; uniform float uGlow, uShine;
      varying vec3 vNormal2, vWorld;
      ${FINISH}
      void main() {
        vec3 n = normalize(vNormal2);
        vec3 view = normalize(cameraPosition - vWorld);
        if (dot(n, view) < 0.0) n = -n;
        float top = 0.45 + 0.55 * n.y * 0.5 + 0.275;
        float rim = pow(1.0 - max(dot(n, view), 0.0), 3.0);
        float spark = pow(max(dot(reflect(-view, n), normalize(vec3(0.2, 1.0, 0.1))), 0.0), 24.0);
        vec3 c = uColour * uLight * top + uLight * (0.35 * rim + spark) * uShine;
        float pulse = 0.82 + 0.18 * sin(uTime * 2.2);
        c += uColour * uGlow * pulse * (0.45 + 0.9 * rim);
        c = mix(c, uFogColour * uLight * 0.6, fogAmount(distance(vWorld, cameraPosition)) * (uGlow > 0.0 ? 0.5 : 1.0));
        gl_FragColor = vec4(finish(c), 1.0);
        #include <colorspace_fragment>
      }`,
    ...rest,
  });
}

// Himmelen over bum-kartet: skumring under en kuppel som romvesenene har bygget.
export function sky() {
  return new THREE.ShaderMaterial({
    uniforms: shared, side: THREE.BackSide, depthWrite: false,
    vertexShader: /* glsl */`
      varying vec3 vWay;
      void main() {
        vWay = position;
        gl_Position = projectionMatrix * viewMatrix * vec4(cameraPosition + position * 60.0, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise;
      varying vec3 vWay;
      ${FINISH}
      void main() {
        vec3 w = normalize(vWay);
        float up = max(w.y, 0.0);
        vec3 c = mix(vec3(0.075, 0.12, 0.085), vec3(0.008, 0.012, 0.026), smoothstep(0.0, 0.55, up));
        vec2 flat_ = w.xz / (up + 0.22);
        float cloud = texture2D(uNoise, flat_ * 0.11 + uTime * 0.003).r * 0.6 + texture2D(uNoise, flat_ * 0.27 - uTime * 0.005).g * 0.4;
        c *= 0.35 + 1.5 * smoothstep(0.35, 0.72, cloud);
        // Ribbene i kuppelen.
        float around = atan(w.z, w.x) * 24.0 / 6.2831853;
        float rib = smoothstep(0.03, 0.0, abs(fract(around) - 0.5) * (1.0 - up)) + smoothstep(0.012, 0.0, abs(fract(up * 6.0) - 0.5) * 0.4);
        c += vec3(0.02, 0.1, 0.05) * rib * (0.25 + 0.4 * cloud);
        gl_FragColor = vec4(finish(c), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

// Tuster av høyt gress. tint er lyset der de står.
export function tufts() {
  return new THREE.ShaderMaterial({
    uniforms: shared, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      uniform float uTime;
      ${BILLBOARD}
      void main() {
        vUv = uv; vSeed = place.w; vTint = tint;
        vec3 at = facing(place.xyz + vec3(0.0, size.y * 0.5, 0.0), position.xy * size, true);
        at.xz += 0.09 * uv.y * uv.y * vec2(sin(uTime * 1.1 + place.x), cos(uTime * 0.9 + place.z));
        gl_Position = vDist < 24.0 ? projectionMatrix * viewMatrix * vec4(at, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vUv; varying vec4 vTint; varying float vSeed, vDist;
      ${FINISH}
      void main() {
        float x = vUv.x * 7.0 + vSeed * 9.0;
        float id = floor(x);
        float tall = 0.45 + 0.55 * fract(sin(id * 91.7 + vSeed * 50.0) * 437.5);
        float bend = (fract(id * 0.37 + vSeed) - 0.5) * 0.7 * vUv.y;
        float blade = abs(fract(x) - 0.5 - bend * 0.5);
        if (blade > 0.42 * (1.0 - vUv.y / tall)) discard;
        vec3 c = mix(vec3(0.05, 0.09, 0.03), vec3(0.2, 0.28, 0.1), vUv.y) * (0.7 + 0.6 * fract(id * 0.71)) * vTint.rgb * 3.0;
        c = mix(c, uFogColour * vTint.rgb * 0.6, fogAmount(vDist));
        gl_FragColor = vec4(finish(c), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}
