// Slutten på arenaen. Hele stedet er et bilde romvesenene har laget. Konsollen på tribunen holder det oppe,
// og når den er ødelagt, løser murene seg opp i ruter og raser sammen. Bak dem er hangaren du egentlig er i.
import * as THREE from 'three';
import * as look from './flater.js';
import { LAMP, WARN, piece } from './teknikk.js';

const FALL = 5.5;       // sekunder til alt har falt
const LOW = 0.75;       // så høye ruiner står igjen. De viser hvor man fortsatt ikke kan gå
const BLOCKS = 170;
const NEARBY = 24;      // så langt unna skinner kula før du skal skyte den, i meter
const CALM = new THREE.Color(LAMP); // lampene på konsollen, og fargen de får når den er skutt i stykker
const HURT = new THREE.Color(WARN);

const roll = (n) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };

// Et eget eksemplar uten uniforms, for de skal deles, og speilbildene i dem kan ikke kopieres.
function twin(material) {
  const { uniforms } = material;
  material.uniforms = {};
  const m = material.clone();
  material.uniforms = uniforms;
  return m;
}

// Som en vanlig vegg, men den går i oppløsning rute for rute, ovenfra og ned.
export function crumbling(material, uBreak) {
  const m = twin(material);
  m.uniforms = { ...material.uniforms, uBreak };
  m.side = THREE.DoubleSide;
  m.fragmentShader = m.fragmentShader
    .replace('void main() {', `uniform float uBreak;
      float hash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
      void main() {
        vec3 cell = floor(vWorld / vec3(0.55, 0.42, 0.55) + 0.01);
        float when = 0.55 * hash(cell) + 0.45 * (1.0 - clamp(vWorld.y / 11.0, 0.0, 1.0)); // det øverste går først
        float stay = step(vWorld.y, ${LOW.toFixed(2)} + 0.5 * hash(vec3(cell.xz, 3.0)));
        float gone = uBreak * 1.25 - when;
        if (gone > 0.1 && stay < 0.5) discard;`)
    .replace('gl_FragColor = vec4(finish(c), 1.0);', `// Rett før en rute blir borte, ser du at den bare er lys.
        float edge = smoothstep(-0.12, 0.08, gone) * (1.0 - stay) * step(0.001, uBreak);
        float grid = step(0.9, fract(vWorld.y * 14.0)) + step(0.93, fract((vWorld.x + vWorld.z) * 9.0));
        c = mix(c, vec3(0.08, 0.9, 0.75) * (0.12 + 0.9 * grid), edge);
        gl_FragColor = vec4(finish(c), 1.0);`);
  return m;
}

// Sanden på gulvet. Den blir til det blanke, hvite gulvet romvesenene har, flis for flis fra konsollen og utover.
export function clearing(material, tiles, uBreak, from) {
  const m = twin(material);
  m.uniforms = { ...material.uniforms, uBreak, uTiles: { value: tiles }, uFrom: { value: new THREE.Vector2(from.x, from.z) } };
  m.fragmentShader = m.fragmentShader
    .replace('void main() {', `uniform float uBreak; uniform sampler2D uTiles; uniform vec2 uFrom;
      void main() {
        vec2 cell = floor(vWorld.xz / 0.5);
        float when = 0.75 * clamp(distance(cell * 0.5, uFrom) / 46.0, 0.0, 1.0) + 0.14 * fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
        float turned = smoothstep(0.0, 0.03, uBreak - 0.02 - when);
        float spark = turned * smoothstep(0.12, 0.03, uBreak - 0.02 - when);`)
    .replace('c *= vLight;', `float glare = max(vLight.r, max(vLight.g, vLight.b));
        // Hvite, blanke plater med tynne fuger. Noen av dem er ristene fra romskipet.
        vec2 plate = floor(vWorld.xz);
        vec2 edge = 0.5 - abs(fract(vWorld.xz) - 0.5);
        float side = min(edge.x, edge.y);
        float seam = smoothstep(0.004, 0.016, side);
        float one = fract(sin(dot(plate, vec2(41.7, 17.3))) * 9137.5);
        float worn = texture2D(uNoise, vWorld.xz * 0.11).g;
        vec3 clean = vec3(0.66, 0.73, 0.73) * (0.9 + 0.1 * one) * (0.78 + 0.36 * worn) * (0.86 + 0.14 * smoothstep(0.016, 0.05, side));
        clean = mix(clean, texture2D(uTiles, vWorld.xz * 0.5).rgb * vec3(1.1, 1.2, 1.2), step(0.86, one) * step(0.05, side));
        clean *= 0.2 + 0.8 * seam;
        // Vinduene i hangaren speiler seg svakt i det blanke gulvet.
        vec3 way = normalize(vWorld - cameraPosition);
        clean += vec3(0.5, 0.75, 0.72) * pow(1.0 - abs(way.y), 5.0) * (0.35 + 0.3 * worn) * seam;
        c = mix(c * vLight, clean * (0.55 + 0.4 * glare), turned);`)
    .replace('gl_FragColor = vec4(finish(c), 1.0);', `c = mix(c, vec3(0.35, 1.0, 0.9), 0.45 * spark);
        gl_FragColor = vec4(finish(c), 1.0);`);
  return m;
}

// Hangaren rundt: mørke plater, lysende striper og store vinduer der noen har sett på hele tiden.
function hangar(uBreak) {
  return new THREE.ShaderMaterial({
    uniforms: { ...look.shared, uBreak }, side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform float uBreak;
      varying vec3 vWay;
      ${look.FINISH}
      void main() {
        vec3 w = normalize(vWay);
        float around = atan(w.z, w.x) / 6.2831853 + 0.5;
        float up = w.y / max(length(w.xz), 0.05); // høyden på en rett vegg
        float n = texture2D(uNoise, vec2(around * 8.0, up * 1.3)).r;
        vec3 c = vec3(0.012, 0.017, 0.022) * (0.3 + 1.4 * n * n) ;
        float bay = around * 24.0;
        float x = fract(bay) - 0.5;
        float id = floor(bay);
        float rib = smoothstep(0.40, 0.43, abs(x));
        c = mix(c, vec3(0.03, 0.04, 0.047) * (0.4 + 1.0 * n) * (1.0 - 5.0 * abs(abs(x) - 0.47)), rib);
        c += vec3(0.05, 0.95, 0.7) * smoothstep(0.012, 0.0, abs(abs(x) - 0.385)) * (0.35 + 0.65 * pow(fract(up * 0.8 - uTime * 0.25 + id * 0.13), 5.0));
        for (float k = 0.0; k < 3.0; k++) c *= 1.0 - 0.6 * smoothstep(0.02, 0.0, abs(up - 0.18 - k * 0.42));
        // Vinduene, med skikkelser bak.
        vec2 p = vec2(x / 0.3, (up - 0.36) / 0.17);
        float glass = smoothstep(1.0, 0.94, max(abs(p.x), abs(p.y)));
        float who = fract(sin(id * 37.7) * 91.3);
        vec2 h = vec2(p.x - 0.5 * (who - 0.5), p.y + 0.12 + 0.05 * sin(uTime * 0.6 + id));
        float head = smoothstep(1.0, 0.9, length(vec2(h.x * (1.0 - 0.35 * h.y), h.y) / vec2(0.3, 0.42)));
        float body = smoothstep(0.02, -0.04, abs(h.x) - 0.16 - 0.55 * smoothstep(-0.3, -1.0, h.y)) * step(h.y, -0.1);
        vec3 room = vec3(0.62, 0.2, 0.04) * (0.1 + 0.6 * n * n) * smoothstep(1.25, 0.0, length(p * vec2(0.9, 1.0) - vec2(0.0, 0.35)));
        room = mix(room, vec3(0.012), max(head, body) * step(0.3, who));
        vec2 e = vec2(abs(h.x) - 0.12, h.y - 0.02 - 0.3 * abs(h.x));
        room += vec3(0.9, 1.0, 0.7) * smoothstep(1.0, 0.4, length(e / vec2(0.07, 0.035))) * step(0.3, who);
        c = mix(c, room, glass);
        // Taket er mørkt, med en ring av lys høyt oppe.
        c *= smoothstep(3.4, 1.0, up);
        c += vec3(0.1, 0.8, 0.65) * smoothstep(0.05, 0.0, abs(w.y - 0.93)) * 0.5;
        gl_FragColor = vec4(finish(c * smoothstep(0.0, 0.25, uBreak)), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

// Steinene som faller. at er der de løsner, og uClock er sekunder siden konsollen gikk i stykker.
function rubble(spots, uClock) {
  const g = new THREE.InstancedBufferGeometry();
  const box = new THREE.BoxGeometry(1, 1, 1);
  g.index = box.index;
  g.setAttribute('position', box.attributes.position);
  g.setAttribute('normal', box.attributes.normal);
  g.setAttribute('spot', new THREE.InstancedBufferAttribute(new Float32Array(spots.flatMap((s, i) => [...s, roll(i + 0.4)])), 4));
  g.instanceCount = spots.length;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...look.shared, uClock },
    vertexShader: /* glsl */`
      attribute vec4 spot; uniform float uClock; varying vec3 vN, vWorld;
      mat3 turn(vec3 a) { vec3 s = sin(a), c = cos(a); return mat3(c.y, 0.0, -s.y, 0.0, 1.0, 0.0, s.y, 0.0, c.y) * mat3(1.0, 0.0, 0.0, 0.0, c.x, s.x, 0.0, -s.x, c.x); }
      void main() {
        float t = max(0.0, uClock - spot.w * 3.0);
        float size = 0.16 + 0.34 * fract(spot.w * 7.7);
        float land = sqrt(max(0.0, spot.y - size * 0.3) / 4.9);
        float s = min(t, land);
        mat3 r = turn(vec3(spot.w * 9.0 + s * 3.0, spot.w * 30.0 + s * 1.5, 0.0));
        vN = r * normal;
        vec3 p = r * (position * size * vec3(1.0, 0.7, 1.3)) + vec3(spot.x, spot.y - 4.9 * s * s, spot.z);
        vWorld = p;
        gl_Position = t > 0.0 ? projectionMatrix * viewMatrix * vec4(p, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vN, vWorld;
      ${look.FINISH}
      void main() {
        vec3 c = vec3(0.3, 0.25, 0.18) * (0.35 + 0.4 * max(vN.y, 0.0) + 0.12 * vN.x);
        gl_FragColor = vec4(finish(mix(c, uFogColour * 0.05, fogAmount(distance(vWorld, cameraPosition)))), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  m.frustumCulled = false;
  return m;
}

function dust(uClock) {
  return new THREE.ShaderMaterial({
    uniforms: { ...look.shared, uClock }, transparent: true, depthWrite: false,
    vertexShader: /* glsl */`
      uniform float uClock;
      ${look.BILLBOARD}
      varying float vA;
      void main() {
        vUv = uv; vSeed = place.w;
        float t = max(0.0, uClock - 0.8 - place.w * 2.6);
        vA = smoothstep(0.0, 0.5, t) * smoothstep(7.0, 2.0, t) * 0.5;
        vec3 at = facing(place.xyz + vec3(0.0, 0.25 * t, 0.0), position.xy * size * (1.0 + 0.5 * t), true);
        vA *= smoothstep(1.0, 3.0, vDist);
        gl_Position = vA > 0.0 ? projectionMatrix * viewMatrix * vec4(at, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; varying vec2 vUv; varying float vSeed, vA;
      void main() {
        float n = texture2D(uNoise, vUv * 0.5 + vSeed * 5.0).r;
        gl_FragColor = vec4(vec3(0.16, 0.14, 0.11), vA * smoothstep(0.5, 0.1, distance(vUv, vec2(0.5))) * smoothstep(0.25, 0.7, n));
        #include <colorspace_fragment>
      }`,
  });
}

// Konsollen: en tung maskin med pult foran, og en kule av strøm som holdes på plass av to armer.
function machine() {
  const root = new THREE.Group();
  const body = piece('maskin', 'maskin', { light: [0.4, 0.42, 0.42], fade: 0.35, colour: CALM, glow: 1.6 });
  root.add(body);
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.4, 32, 20), new THREE.ShaderMaterial({
    uniforms: { ...look.shared, uHurt: { value: 0 }, uFlash: { value: 0 }, uAwake: { value: 0 } },
    vertexShader: 'varying vec3 vP, vN, vV; void main() { vP = position; vec4 v = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-v.xyz); gl_Position = projectionMatrix * v; }',
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform float uTime, uHurt, uFlash, uAwake; varying vec3 vP, vN, vV;
      void main() {
        vec2 uvN = vec2(atan(vP.z, vP.x) * 0.32, vP.y * 0.8);
        float a = texture2D(uNoise, uvN + vec2(uTime * 0.09, 0.0)).r - texture2D(uNoise, uvN * 1.7 - vec2(0.0, uTime * 0.13)).g;
        float bolt = smoothstep(0.05, 0.0, abs(a));
        vec3 base = mix(vec3(0.16, 1.0, 0.68), vec3(1.0, 0.2, 0.06), uHurt);
        float face = max(dot(normalize(vN), normalize(vV)), 0.0);
        float core = pow(face, 9.0);                 // hvitglødende innerst, nesten svart glass utenfor
        float mesh = smoothstep(0.93, 1.0, abs(sin(vP.y * 34.0))) * 0.25;
        vec3 c = base * (0.03 + 0.5 * pow(1.0 - face, 3.0) + 1.3 * bolt + mesh * (1.0 - face)) * (0.4 + 0.6 * uAwake)
          + mix(base, vec3(1.0), 0.35) * core * (0.5 + 1.1 * uAwake) + mix(base, vec3(0.7), 0.4) * bolt * face * uAwake + uFlash * vec3(0.7);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  orb.position.y = 2.15;
  root.add(orb);
  return { root, orb, body };
}

export class Illusion {
  // console er stedet på tribunen, walls er punkter der steinen løsner.
  constructor(spot, middle, walls, fallers) {
    this.group = new THREE.Group();
    this.uBreak = { value: 0 };
    this.uClock = { value: 0 };
    this.fallers = fallers;     // alt som blir borte sammen med illusjonen
    this.time = -1;             // under null står alt som det skal
    const { root, orb, body } = machine();
    Object.assign(this, { machine: root, orb, body });
    root.position.copy(spot);
    root.rotation.y = Math.atan2(middle - spot.x, middle - spot.z);
    this.group.add(root);
    this.target = { position: new THREE.Vector3(spot.x, spot.y + 2.15, spot.z), radius: 0.95 };
    this.halo = look.billboards([{ place: [spot.x, spot.y + 2.15, spot.z, 0], size: [7, 7], tint: [0.25, 2.9, 1.3, 0] }], look.halo());
    // Skinn blir vanligvis borte på 24 meter. Dette må synes fra hele arenaen når det er kula du skal skyte.
    const shine = this.halo.material;
    shine.uniforms = { ...shine.uniforms, uFar: this.uFar = { value: NEARBY } };
    shine.vertexShader = shine.vertexShader.replace('vDist < 24.0', 'vDist < uFar').replace('void main', 'uniform float uFar;\nvoid main');
    this.group.add(this.halo);
    this.hall = new THREE.Mesh(new THREE.SphereGeometry(48, 40, 24), hangar(this.uBreak));
    this.hall.position.set(middle, 0, middle);
    this.hall.renderOrder = 9; // rett før himmelen, som dekker den til illusjonen er borte
    this.stones = rubble(Array.from({ length: BLOCKS }, (_, i) => {
      const [x, z] = walls[Math.floor(roll(i + 0.2) * walls.length)];
      const out = 1 + 0.32 * roll(i + 0.6) ** 2 - 0.035;
      return [middle + (x - middle) * out, 1.4 + 7 * roll(i + 0.9), middle + (z - middle) * out];
    }), this.uClock);
    this.cloud = look.billboards(Array.from({ length: 34 }, (_, i) => {
      const [x, z] = walls[Math.floor(((i + roll(i)) / 34) * walls.length)];
      return { place: [middle + (x - middle) * 0.97, 1.1, middle + (z - middle) * 0.97, roll(i + 0.5)], size: [4.5, 3.2] };
    }), dust(this.uClock));
    this.group.add(this.hall, this.stones, this.cloud);
    this.mend();
  }

  // Alt er helt igjen.
  mend() {
    this.time = -1;
    this.hurt = 0;
    this.awake = false;
    this.uBreak.value = this.uClock.value = 0;
    this.hall.visible = this.stones.visible = this.cloud.visible = false;
    this.machine.visible = this.halo.visible = true;
    this.machine.rotation.z = 0;
    for (const m of this.fallers) m.visible = true;
    this.swap?.(false);
  }

  hit(part) {
    this.hurt = part;
    this.orb.material.uniforms.uFlash.value = 0.8;
  }

  shatter() {
    if (this.time >= 0) return;
    this.time = 0;
    this.hall.visible = this.stones.visible = this.cloud.visible = true;
    this.halo.visible = false;
    this.swap?.(true);
  }

  update(delta) {
    const { uFlash, uHurt, uAwake } = this.orb.material.uniforms;
    uFlash.value = Math.max(0, uFlash.value - delta * 2.5);
    uHurt.value += (this.hurt - uHurt.value) * Math.min(1, delta * 5);
    uAwake.value += ((this.awake ? 1 : 0) - uAwake.value) * Math.min(1, delta * 2);
    this.uFar.value = this.awake ? 70 : NEARBY;
    this.body.material.uniforms.uColour.value.copy(CALM).lerp(HURT, uHurt.value);
    this.orb.scale.setScalar(this.time < 0 ? 1 + 0.04 * Math.sin(look.shared.uTime.value * 3) : Math.max(0.001, 1 - this.time * 1.4));
    if (this.time < 0) return;
    this.time += delta;
    this.uClock.value = this.time;
    this.uBreak.value = Math.min(1, this.time / FALL);
    this.machine.rotation.z = -0.5 * Math.min(1, this.time * 0.8) ** 2;
    this.machine.visible = this.time < 3.2;
    if (this.uBreak.value >= 1) for (const m of this.fallers) m.visible = false;
  }
}
