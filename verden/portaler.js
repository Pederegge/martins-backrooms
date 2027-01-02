// Portalene: en virvel med dybde, gnister som suges inn, lysstråler gjennom støvet, og skinnet på gulvet foran.
// Her er også reisen mellom kartene: ett blink, og så en tunnel av lys mens det nye kartet bygges.
import * as THREE from 'three';
import * as look from './flater.js';
import { PICTURE, Pictures } from './portalbilde.js';
import { roll } from './smaatt.js';

const SPARKS = 70;      // for hver portal
const MOTES = 26;       // støvkorn som henger i lyset

const SETTLES = 1.6;    // sekunder før stedet inne i en portal har snudd seg mot der du står nå

// Hvor du står, uten de små bevegelsene med hodet. Kalles for hvert bilde.
export function standAt(head, delta) {
  const at = look.shared.uStand.value;
  if (Math.hypot(head.x - at.x, head.z - at.z) > 4) at.copy(head); else at.lerp(head, 1 - Math.exp(-delta / SETTLES));
}

// Den flate utgaven står inne i en ramme på veggen, og fyller den. position er stedet i verden, og normalen er veien ut.
const FLAT = /* glsl */`
  attribute vec4 tint; attribute float seed;
  varying vec2 vUv, vLean; varying vec4 vTint; varying float vSeed, vDist;
  #ifdef SPOTS
    attribute vec3 foot; uniform vec3 uStand; varying vec3 vPlace, vEye, vStand; // foot er midt under portalen
  #endif
  void main() {
    vUv = uv; vSeed = seed; vTint = tint;
    vec3 way = position - cameraPosition;
    vec3 right = cross(vec3(0.0, 1.0, 0.0), normal);
    #ifdef SPOTS
      mat3 inwards = mat3(right, vec3(0.0, 1.0, 0.0), normal);
      vPlace = (position - foot) * inwards; vEye = (cameraPosition - foot) * inwards; vStand = (uStand - foot) * inwards;
    #endif
    vDist = length(way);
    way /= vDist;
    vLean = vec2(dot(way, right), way.y);
    gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
  }`;

// Selve åpningen. tint.a er hvor stengt den er: 1 er stengt, 0 er åpen.
// to er stedene portalene leder til. Da ser du stedet inne i dem, og det tilfeldige tallet til hver portal lages med material.seed(sted, tall).
export function opening({ flat = false, to = [] } = {}) {
  const pictures = new Pictures(to);
  const many = pictures.keys.length;
  const material = new THREE.ShaderMaterial({
    uniforms: many ? { ...look.shared, ...pictures.uniforms } : look.shared, transparent: true, depthWrite: false, defines: { ...(flat && { FLAT: '' }), ...(many && { SPOTS: many }) },
    vertexShader: flat ? FLAT : /* glsl */`
      ${look.BILLBOARD}
      varying vec2 vLean;
      #ifdef SPOTS
        uniform vec3 uStand; varying vec3 vPlace, vEye, vStand;
      #endif
      void main() {
        vUv = uv; vSeed = place.w; vTint = tint;
        vec3 at = facing(place.xyz, position.xy * size, true);
        #ifdef SPOTS
          // Stedet vender mot der du har stått en stund, likt for begge øynene. Ellers ble det flatt.
          vec3 out_ = normalize(vec3(uStand.x - place.x, 0.0, uStand.z - place.z) + 1e-4);
          mat3 inwards = mat3(cross(vec3(0.0, 1.0, 0.0), out_), vec3(0.0, 1.0, 0.0), out_);
          vec3 foot = place.xyz - vec3(0.0, 0.42 * size.y, 0.0);
          vPlace = (at - foot) * inwards; vEye = (cameraPosition - foot) * inwards; vStand = (uStand - foot) * inwards;
        #endif
        // Hvor skrått du ser på den. Da flytter lagene bak seg, som om det er et rom der inne.
        vec3 way = normalize(at - cameraPosition);
        vec3 right = normalize(vec3(-(place.z - cameraPosition.z), 0.0, place.x - cameraPosition.x) + 1e-4);
        vLean = vec2(dot(way, right), way.y);
        gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise;
      varying vec2 vUv, vLean; varying vec4 vTint; varying float vSeed, vDist;
      ${look.FINISH}
      #ifdef SPOTS
        varying vec3 vPlace, vEye, vStand;
        ${PICTURE}
      #endif
      void main() {
        vec2 p = (vUv - 0.5) * 2.5;
        #ifdef FLAT
          vec2 q6 = pow(abs(p) * 0.8, vec2(6.0));
          float r = 0.88 * pow(q6.x + q6.y, 1.0 / 6.0); // et rektangel med runde hjørner i stedet for en sirkel
        #else
          float r = length(p);
        #endif
        float turn = atan(p.y, p.x) / 6.2831853;
        float power = 1.0 - vTint.a;
        float a = textureLod(uNoise, vec2(turn * 3.0 - uTime * 0.07, uTime * 0.11 + vSeed), 1.0).r;
        float b = textureLod(uNoise, vec2(turn * 7.0 + uTime * 0.13, vSeed - uTime * 0.2), 0.0).g;
        float edge = 0.86 + power * (0.2 * (a - 0.5) + 0.1 * (b - 0.5));
        float body = smoothstep(edge, edge - 0.04, r);
        float swirl = 1.0; // hvor mye av virvelen som synes
        #ifdef SPOTS
          int spot = int(floor(vSeed)) - 1;
          float near = smoothstep(edge - 0.3, edge - 0.02, r); // inn mot kanten
          if (spot >= 0) swirl = mix(1.0, 0.04 + 0.45 * near * near, uShown);
        #endif
        // Fem lag nedover i tunnelen, hvert mindre og mørkere enn det forrige.
        vec3 inside = vec3(0.0);
        for (float i = 0.0; i < 4.0; i++) {
          if (swirl < 0.9 && i > 1.5) break; // med et bilde er to lag nok
          vec2 q = (p + vLean * (0.35 + 0.5 * i)) * (1.0 + 0.55 * i);
          float d = length(q);
          float t = atan(q.y, q.x) / 6.2831853;
          float n = textureLod(uNoise, vec2(t * 2.0 + d * (0.9 + 0.2 * i) - uTime * (0.05 + 0.02 * i), d * 0.4 + uTime * 0.13 + i * 0.37 + vSeed), 1.0).r;
          float arm = smoothstep(0.52, 0.74, n) * smoothstep(0.0, 0.4, d);
          inside += mix(vTint.rgb, vec3(0.75, 0.9, 1.0), 0.12 + 0.13 * i) * arm * (0.95 - 0.2 * i);
        }
        float core = exp(-dot(p + vLean * 1.6, p + vLean * 1.6) * 9.0);
        inside += (vTint.rgb * 0.7 + 0.5) * core * smoothstep(0.7, 1.0, swirl) * (0.8 + 0.2 * sin(uTime * 2.1));
        // Lyn langs kanten.
        float ring = abs(r - edge + 0.05);
        float bolt = smoothstep(0.035, 0.0, abs(r - edge + 0.07 + 0.16 * (b - 0.5)));
        float rim = exp(-ring * 13.0);
        vec3 c = inside * power * body * swirl;
        c += vTint.rgb * rim * (0.14 + 2.1 * power) * (0.3 + 0.7 * smoothstep(0.6, 1.0, swirl)) + vec3(1.0) * bolt * power * (swirl < 0.9 ? 0.35 : 0.9);
        #ifdef FLAT
          c = pow(c * 0.5, vec3(1.35)); // de står mange på rad, så de er roligere, og fargen går ikke over i hvitt
        #endif
        float outside = smoothstep(1.25, 0.9, r);
        c = mix(c, uFogColour * vTint.rgb * 0.4 * body, 0.55 * fogAmount(vDist));
        c = finish(c);
        #ifdef SPOTS
          // Bildet er tatt av den ferdige skjermen, så det skal ikke gjennom fargene en gang til.
          if (spot >= 0) {
            vec3 seen = placeBehind(spot, vPlace, vEye, vStand, near * near * 0.05 * vec2(a - 0.5, b - 0.5));
            // En stengt portal er mørk og nesten uten farger. Første gang i lobbyen er lyset i den også svakt.
            seen = mix(vec3(dot(seen, vec3(0.3, 0.6, 0.1))), seen, 0.3 + 0.7 * power) * mix(0.22, 1.0, power);
            c += mix(seen, uFogColour * 0.5, 0.4 * fogAmount(vDist)) * body * (1.0 - 0.55 * near * near) * uShown;
          }
        #endif
        gl_FragColor = vec4(c, max(body * 0.98, min(1.0, rim * outside * (0.25 + 0.75 * power))));
        #include <colorspace_fragment>
      }`,
  });
  return Object.assign(material, { pictures, seed: (key, chance = 0.4) => pictures.seed(key, chance) });
}

// Strålene som brer seg ut i støvet rundt.
export function rays() {
  return new THREE.ShaderMaterial({
    uniforms: look.shared, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      ${look.BILLBOARD}
      varying float vUp; // høyden over gulvet, så lyset toner ut i stedet for å bli kuttet der
      void main() {
        vUv = uv; vSeed = place.w; vTint = tint;
        vec3 at = facing(place.xyz, position.xy * size, true);
        vUp = at.y - place.y + tint.a;
        gl_Position = vDist < 26.0 ? projectionMatrix * viewMatrix * vec4(at, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise;
      varying vec2 vUv; varying vec4 vTint; varying float vSeed, vDist, vUp;
      ${look.FINISH}
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float r = length(p);
        float turn = atan(p.y, p.x) / 6.2831853;
        float beam = textureLod(uNoise, vec2(turn * 4.0 + uTime * 0.012, vSeed + uTime * 0.02), 0.0).r * textureLod(uNoise, vec2(turn * 9.0 - uTime * 0.02, vSeed), 0.0).g;
        float dusty = 0.55 + 0.9 * textureLod(uNoise, p * 0.45 + vec2(uTime * 0.012, -uTime * 0.02) + vSeed, 0.0).b;
        float fall = pow(max(1.0 - r, 0.0), 1.6);
        float light = fall * (0.12 + 1.5 * smoothstep(0.16, 0.5, beam)) * dusty * smoothstep(0.6, 2.4, vDist) * smoothstep(0.0, 0.9, vUp) * (1.0 - 0.7 * fogAmount(vDist));
        gl_FragColor = vec4(vTint.rgb * light * 0.62, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

// Gnister i spiral innover, og støvkorn som driver. tint.a er 0 for gnister og 1 for støv.
export function specks() {
  return new THREE.ShaderMaterial({
    uniforms: look.shared, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      uniform float uTime;
      ${look.BILLBOARD}
      varying float vLight;
      void main() {
        vUv = uv; vTint = tint;
        float s = place.w;
        vec3 centre;
        vec2 stretch = vec2(1.0);
        if (tint.a < 0.5) {
          float life = fract(uTime * (0.16 + 0.16 * fract(s * 17.0)) + s * 9.0);
          float r = mix(1.9 + 0.8 * fract(s * 5.0), 0.12, life * life * (1.6 - 0.6 * life));
          float turn = s * 40.0 + 2.6 / (r + 0.35) + uTime * 0.5;
          float deep = (fract(s * 71.0) - 0.5) * 1.6 * r;
          vec3 at = facing(place.xyz, vec2(cos(turn) * r * 0.8, sin(turn) * r), true);
          vec3 out_ = normalize(vec3(cameraPosition.x - place.x, 0.0, cameraPosition.z - place.z) + 1e-4);
          centre = at + out_ * (0.15 + deep * (1.0 - life));
          vLight = smoothstep(0.0, 0.2, life) * smoothstep(1.0, 0.8, life) * 1.5;
        } else {
          vec3 drift = vec3(sin(uTime * 0.11 + s * 50.0), sin(uTime * 0.07 + s * 91.0), cos(uTime * 0.09 + s * 73.0));
          vec3 home = vec3(fract(s * 13.0) - 0.5, fract(s * 29.0) - 0.5, fract(s * 53.0) - 0.5) * vec3(3.4, 2.4, 3.4);
          centre = place.xyz + home + drift * 0.35;
          vLight = 0.3 * (0.6 + 0.4 * sin(uTime * 0.8 + s * 60.0));
        }
        vec3 at = facing(centre, position.xy * size * stretch, false);
        vLight *= smoothstep(0.15, 0.6, vDist);
        gl_Position = vDist < 18.0 ? projectionMatrix * viewMatrix * vec4(at, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vUv; varying vec4 vTint; varying float vLight;
      void main() {
        float g = max(0.0, 1.0 - 2.0 * distance(vUv, vec2(0.5)));
        gl_FragColor = vec4((vTint.rgb + 0.35) * g * g * vLight, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

// Skinnet på gulvet: portalen speiles i det, brutt opp av ujevnhetene.
export function pool() {
  return new THREE.ShaderMaterial({
    uniforms: look.shared, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: /* glsl */`
      attribute vec4 place, tint; attribute vec2 size;
      varying vec2 vAt; varying vec3 vTint, vWorld, vMid;
      void main() {
        vAt = position.xy * 2.0; vTint = tint.rgb;
        vMid = place.xyz + vec3(0.0, 1.25, 0.0);
        vWorld = place.xyz + vec3(position.x * size.x, 0.015, position.y * size.y);
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise;
      varying vec2 vAt; varying vec3 vTint, vWorld, vMid;
      ${look.FINISH}
      void main() {
        vec2 bump = (texture2D(uNoise, vWorld.xz * 0.6).rg - 0.5) * 0.5;
        vec3 view = normalize(vWorld - cameraPosition);
        vec3 r = reflect(view, normalize(vec3(bump.x, 1.0, bump.y)));
        // Treffer den speilte strålen portalen?
        vec3 to = vMid - vWorld;
        float along = max(dot(to, r), 0.0);
        vec3 miss = to - r * along;
        float mirror = smoothstep(1.15, 0.2, length(miss * vec3(1.0, 0.75, 1.0)));
        float d = length(vAt);
        float light = 0.5 * pow(max(1.0 - d, 0.0), 2.0) * (0.75 + 0.25 * sin(uTime * 2.1)) + 0.75 * mirror * smoothstep(1.0, 0.5, d);
        gl_FragColor = vec4(vTint * light * (1.0 - fogAmount(distance(vWorld, cameraPosition))), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

const WIDE = 6; // lenger ut enn dette går ikke lyset, i meter

// Alt rundt en åpen portal. at er midten av åpningen, og ground er høyden på gulvet.
export function shineAround(at, ground, rgb, set) {
  const group = new THREE.Group();
  const [x, y, z] = at;
  const seed = roll(x * 3.1 + z);
  const specks_ = [];
  for (let i = 0; i < SPARKS + MOTES; i++) {
    const dusty = i >= SPARKS;
    const size = dusty ? 0.02 + 0.02 * roll(i) : 0.035 + 0.05 * roll(i + 0.5);
    specks_.push({ place: [x, y, z, roll(i * 1.7 + seed)], size: [size, size], tint: [...rgb, dusty ? 1 : 0] });
  }
  const rays = look.billboards([{ place: [x, y, z, seed], size: [5, 5], tint: [...rgb, y - ground] }], set.rays, WIDE);
  rays.renderOrder = -1; // bak åpningen, ellers dekker de stedet man ser gjennom den
  group.add(rays, look.billboards(specks_, set.specks, WIDE),
    look.billboards([{ place: [x, ground, z, seed], size: [5.6, 5.6], tint: [...rgb, 0] }], set.pool, WIDE));
  return group;
}

// Tunnelen du reiser gjennom. Den står rundt hodet, men følger ikke med når du snur deg.
export class Passage {
  constructor(scene) {
    this.uniforms = { uTime: look.shared.uTime, uNoise: look.shared.uNoise, uShow: { value: 0 }, uFlash: { value: 0 }, uAge: { value: 0 }, uColour: { value: new THREE.Vector3(0.6, 0.3, 1) } };
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.ShaderMaterial({
      uniforms: this.uniforms, side: THREE.BackSide, transparent: true, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */`
        uniform sampler2D uNoise; uniform float uShow, uFlash, uAge; uniform vec3 uColour;
        varying vec3 vWay;
        void main() {
          vec3 w = normalize(vWay);
          float off = length(w.xy);
          float deep = -w.z / max(off, 0.02);   // hvor langt inn i tunnelen denne strålen treffer
          float turn = atan(w.y, w.x) / 6.2831853;
          float z = deep * 0.16 + uAge * 0.42;
          float a = textureLod(uNoise, vec2(turn * 2.0 + deep * 0.03, z), 1.0).r;
          float b = textureLod(uNoise, vec2(turn * 5.0 - deep * 0.05, z * 1.9), 0.0).g;
          float streak = textureLod(uNoise, vec2(turn * 23.0, z * 0.35), 0.0).b;
          float fade = exp(-abs(deep) * 0.16);
          vec3 cloud = uColour * (0.05 + 1.25 * smoothstep(0.45, 0.8, a * 0.6 + b * 0.5));
          vec3 lines = mix(uColour, vec3(1.0), 0.6) * pow(smoothstep(0.5, 0.82, streak), 2.0) * 1.5;
          vec3 c = (cloud + lines) * fade;
          // Ringer av lys som kommer mot deg, og målet helt i enden.
          float ring = abs(fract(z * 0.5) - 0.5);
          c += uColour * smoothstep(0.03, 0.0, ring) * fade * 0.6;
          c += (uColour * 0.6 + 0.5) * exp(-off * off * 26.0) * step(w.z, 0.0) * (0.75 + 0.25 * sin(uAge * 2.0));
          // Støv i lufta.
          vec2 cell = vec2(turn * 60.0, z * 26.0);
          vec2 id = floor(cell);
          float rnd = fract(sin(dot(id, vec2(12.9898, 78.233))) * 43758.5453);
          c += vec3(0.9) * step(0.965, rnd) * smoothstep(0.45, 0.1, distance(fract(cell), vec2(0.5))) * fade;
          c = c / (1.0 + 0.35 * c) + (uColour * 0.35 + 0.65) * uFlash;
          // Den toner inn og ut over hele kula på likt. Vokste den fra midten, så man kanten av den i brillene, og rommet utenfor.
          float cover = smoothstep(0.0, 0.5, uShow);
          gl_FragColor = vec4(c, clamp(max(cover, uFlash * 1.2), 0.0, 1.0));
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 989;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  start(head, forward, rgb) {
    this.uniforms.uAge.value = 0;
    this.uniforms.uColour.value.set(...rgb);
    this.mesh.rotation.set(0, Math.atan2(-forward.x, -forward.z), 0);
    this.flashed = 0;
  }

  // show er hvor mye av synet tunnelen dekker, og flash er blinket. Begge fra 0 til 1.
  update(delta, head, show, flash) {
    this.mesh.visible = show > 0 || flash > 0;
    this.mesh.position.copy(head);
    this.mesh.scale.setScalar(0.5);
    this.uniforms.uAge.value += delta;
    this.uniforms.uShow.value = show;
    this.uniforms.uFlash.value = flash;
  }

  hide() { this.mesh.visible = false; }
}

// En portal som står for seg selv på et sted som er laget i kode. at er gulvet midt under den.
export function standing([x, low, z], rgb, to) {
  const set = { portal: opening({ to: [to] }), rays: rays(), specks: specks(), pool: pool() };
  const group = new THREE.Group();
  const door = look.billboards([{ place: [x, low + 1.3, z, set.portal.seed(to)], size: [2.3, 3.1], tint: [...rgb, 0] }], set.portal);
  const halo = shineAround([x, low + 1.3, z], low + 0.03, rgb, set);
  for (const m of [door, ...halo.children]) m.renderOrder = 12;
  group.add(door, halo);
  return group;
}
