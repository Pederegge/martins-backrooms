// En mørk, dyp jungel rundt deg, bak tavla mellom banene. Bladene står i rommet i ekte avstand, så de flytter seg mot hverandre når du rører hodet.
// Foran deg er det en lysning med litt måneskinn, og langt inne blinker det ildfluer.
import * as THREE from 'three';

const FAR = 9;                  // meter ut til mørket bak bladene
const MOVED = 0.6;              // går du lenger enn dette, kommer jungelen etter
const LAYERS = [                // fra det bakerste til det nærmeste: antall, avstand, størrelse, hvor lyst det er, og hvor stor lysningen er i radianer
  { many: 130, far: [6.2, 7.6], size: [3, 4.4], light: 0.62, clear: 0.3 },
  { many: 110, far: [4.4, 5.6], size: [2.3, 3.4], light: 0.8, clear: 0.52 },
  { many: 90, far: [3, 3.9], size: [1.7, 2.5], light: 0.72, clear: 0.74 },
  { many: 60, far: [2.1, 2.7], size: [1.3, 1.9], light: 0.24, clear: 0.98 },
];
// Hvor bladene ligger på bildet, som er en mindre utgave av jungel-blader-2.webp: banan, monstera, bregne og bredt.
const [BANANA, MONSTERA, FERN, BROAD] = [[0.5, 0], [0.75, 0], [0.5, 0.5], [0.75, 0.5]];
const KINDS = [BANANA, MONSTERA, FERN, BROAD, BANANA, MONSTERA];
const FLIES = 40;

// Det samme hver gang, så det ikke er noe som må prøves på nytt.
const luck = (n) => { let h = Math.imul(n + 1, 0x9e3779b1); h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); return ((h ^ (h >>> 16)) >>> 0) / 2 ** 32; };

// Alle bladene i én form, med de bakerste først, for de tegnes oppå hverandre uten dybde. Lysningen er mot minus z.
function foliage() {
  const plane = new THREE.PlaneGeometry(1, 1, 2, 5).translate(0, 0.5, 0);
  const [at, uv, shade, index] = [[], [], [], []];
  const [m, p, way] = [new THREE.Matrix4(), new THREE.Vector3(), new THREE.Vector3()];
  let n = 0;
  for (const { many, far, size, light, clear } of LAYERS) for (let i = 0; i < many; i++) {
    const roll = (k) => luck(n * 9 + k);
    // De fleste står i en krans rundt lysningen, og resten hele veien rundt deg. side og up er radianer fra der du ser.
    const ring = i < many * 0.7;
    const turn = (i / (many * 0.7)) * 2 * Math.PI * 5 + roll(0) * 0.6;
    const off = clear + roll(1) * 0.75;
    const side = ring ? Math.cos(turn) * off : (roll(0) < 0.5 ? -1 : 1) * (clear + 0.6 + roll(1) * (Math.PI - clear - 0.6));
    const up = ring ? Math.sin(turn) * off : (roll(7) - 0.5) * 2.2;
    way.set(Math.sin(side) * Math.cos(up), Math.sin(up), -Math.cos(side) * Math.cos(up));
    const long = size[0] + (size[1] - size[0]) * roll(3);
    const [u, w] = KINDS[Math.floor(roll(4) * KINDS.length)];
    // Bladet peker inn mot lysningen, og henger litt.
    const point = Math.atan2(-up, -side) - Math.PI / 2 + (roll(5) - 0.5) * 1.1;
    p.copy(way).multiplyScalar(far[0] + (far[1] - far[0]) * roll(2));
    m.lookAt(new THREE.Vector3(), way, THREE.Object3D.DEFAULT_UP);
    m.multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler((roll(6) - 0.5) * 0.7, Math.PI + (roll(8) - 0.5) * 0.9, 0)));
    m.multiply(new THREE.Matrix4().makeRotationZ(-point));
    const start = at.length / 3;
    const { position, uv: from } = plane.attributes;
    for (let k = 0; k < position.count; k++) {
      const [x, y] = [position.getX(k), position.getY(k)];
      const v = new THREE.Vector3(x * long * 0.5, (y - 0.5) * long, -0.22 * long * y * y - 0.1 * long * Math.abs(x)).applyMatrix4(m).add(p);
      at.push(v.x, v.y, v.z);
      uv.push(u + from.getX(k) * 0.25, w + from.getY(k) * 0.5);
      shade.push(light * (0.7 + 0.6 * roll(6)), y, roll(2));
    }
    index.push(...[...plane.index.array].map((k) => k + start));
    n++;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('shade', new THREE.Float32BufferAttribute(shade, 3));
  g.setIndex(index);
  return g;
}

const PLACE = 'gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);';
const FLAT = { transparent: true, depthTest: false, depthWrite: false };
// Måneskinnet i lysningen, regnet ut fra retningen.
const MOON = 'float moon(vec3 d) { return pow(max(0.0, dot(d, normalize(vec3(0.0, 0.16, -1.0)))), 7.0); }';

export class LeafRoom {
  constructor(scene, head) {
    this.uniforms = { uTime: { value: 0 }, uShow: { value: 0 }, uGrown: { value: 0 }, uMap: { value: null } };
    const { uniforms } = this;
    const sky = new THREE.Mesh(new THREE.SphereGeometry(FAR, 24, 16), new THREE.ShaderMaterial({
      uniforms, ...FLAT, side: THREE.BackSide,
      vertexShader: `varying vec3 vWay; void main() { vWay = position; vec3 p = position; ${PLACE} }`,
      fragmentShader: `varying vec3 vWay; uniform float uShow; ${MOON}
        void main() {
          vec3 d = normalize(vWay);
          gl_FragColor = vec4(vec3(0.0010, 0.0032, 0.0030) + vec3(0.012, 0.058, 0.056) * moon(d), uShow);
          #include <colorspace_fragment>
        }`,
    }));
    const leaves = new THREE.Mesh(foliage(), new THREE.ShaderMaterial({
      uniforms, ...FLAT, side: THREE.DoubleSide,
      vertexShader: `attribute vec3 shade; varying vec2 vUv; varying vec3 vShade, vWay; uniform float uTime;
        void main() {
          vUv = uv; vShade = shade; vWay = position;
          vec3 p = position;
          p.y += shade.y * shade.y * 0.05 * sin(uTime * (0.5 + 0.4 * shade.z) + shade.z * 40.0);
          p.x += shade.y * shade.y * 0.04 * sin(uTime * 0.6 + shade.z * 70.0);
          ${PLACE}
        }`,
      fragmentShader: `uniform sampler2D uMap; uniform float uShow, uGrown; varying vec2 vUv; varying vec3 vShade, vWay; ${MOON}
        void main() {
          vec4 leaf = texture2D(uMap, vUv);
          float a = smoothstep(0.35, 0.65, leaf.a);
          if (a < 0.01) discard;
          float light = moon(normalize(vWay));
          float grey = dot(leaf.rgb, vec3(0.3, 0.6, 0.1));
          vec3 c = mix(vec3(grey), leaf.rgb, 0.7) * vec3(0.5, 1.0, 0.86) * vShade.x * (0.035 + 0.75 * light) * (0.55 + 0.6 * vShade.y);
          gl_FragColor = vec4(c, a * uShow * uGrown);
          #include <colorspace_fragment>
        }`,
    }));
    const [spot, seed] = [[], []];
    for (let i = 0; i < FLIES; i++) {
      const [turn, up, far] = [(luck(i + 500) - 0.5) * 3.4, (luck(i + 600) - 0.5) * 1.3, 2.6 + 3 * luck(i + 700)];
      spot.push(Math.sin(turn) * Math.cos(up) * far, Math.sin(up) * far, -Math.cos(turn) * Math.cos(up) * far);
      seed.push(luck(i + 800));
    }
    const dots = new THREE.BufferGeometry();
    dots.setAttribute('position', new THREE.Float32BufferAttribute(spot, 3));
    dots.setAttribute('seed', new THREE.Float32BufferAttribute(seed, 1));
    const flies = new THREE.Points(dots, new THREE.ShaderMaterial({
      uniforms, ...FLAT, blending: THREE.AdditiveBlending,
      vertexShader: `attribute float seed; varying float vOn; uniform float uTime;
        void main() {
          vec3 p = position + 0.25 * vec3(sin(uTime * 0.4 + seed * 50.0), sin(uTime * 0.31 + seed * 90.0), cos(uTime * 0.36 + seed * 70.0));
          vOn = pow(0.5 + 0.5 * sin(uTime * (0.8 + seed) + seed * 60.0), 3.0);
          ${PLACE}
          gl_PointSize = 26.0 / gl_Position.w;
        }`,
      fragmentShader: `varying float vOn; uniform float uShow;
        void main() { float k = max(0.0, 1.0 - 2.0 * length(gl_PointCoord - 0.5)); gl_FragColor = vec4(vec3(0.75, 1.0, 0.35) * k * k * vOn * uShow, 1.0); }`,
    }));
    this.group = new THREE.Group();
    for (const mesh of [sky, leaves, flies]) { Object.assign(mesh, { renderOrder: 991, frustumCulled: false }); this.group.add(mesh); } // over mørket og under tavla
    [leaves, flies].forEach((mesh, i) => { mesh.renderOrder += 0.1 * (i + 1); });
    this.group.position.copy(head);
    scene.add(this.group);
    new THREE.TextureLoader().load(new URL('bilder/loevrom-1.webp', import.meta.url).href, (map) => {
      if (this.gone) { map.dispose(); return; }
      map.anisotropy = 4;
      map.colorSpace = THREE.SRGBColorSpace;
      this.map = uniforms.uMap.value = map;
    });
  }

  // Tegner jungelen før alt annet, så ting med dybde kan stå foran den, som i den store butikken.
  behind() {
    for (const { material } of this.group.children) {
      material.transparent = false;
      if (material.blending === THREE.NormalBlending) material.blending = THREE.CustomBlending; // ellers slås blandingen av
    }
    this.group.children.forEach((mesh, i) => { mesh.renderOrder = -10 + i; });
  }

  // way er retningen lysningen ligger i. Den settes én gang, så jungelen står stille når du snur deg.
  face(way) { this.group.rotation.y = way + Math.PI; }

  // at er der hodet er.
  update(delta, at, show) {
    const { uniforms, group } = this;
    if (group.position.distanceTo(at) > MOVED) group.position.copy(at);
    uniforms.uTime.value += delta;
    uniforms.uShow.value = show;
    if (this.map) uniforms.uGrown.value = Math.min(1, uniforms.uGrown.value + delta * 3);
  }

  dispose() {
    this.gone = true;
    this.group.removeFromParent();
    for (const { geometry, material } of this.group.children) { geometry.dispose(); material.dispose(); }
    this.map?.dispose();
  }
}
