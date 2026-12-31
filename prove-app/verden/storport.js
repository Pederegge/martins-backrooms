// Porten til historien i lobbyen: tre steg med mørkt stål ut fra veggen, nesten opp til taket, med gull i kantene og lys som løper opp mot navnet.
// Den står i gate i lobby.js. Der er x bortover veggen, z ut i rommet, og null midt i åpningen. Kraftfeltet i åpningen lages i oppdrag.js.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import * as look from './flater.js';

const [HALF, TALL, CUT] = [0.88, 2.34, 0.2]; // halve åpningen, høyden og det skrå hjørnet. Den går litt inn foran endene av veggene
const BEHIND = [1.3, 3.72, 0, 0.3];           // karmen på den andre siden, ute i gangen
const BACK = -0.22;                          // og så langt går den gjennom veggen
// Stegene, innerst først: halve bredden, høyden, hvor langt ut i rommet de går, og det skrå hjørnet øverst.
const STEPS = [[1.17, 2.42, 0.5, 0.26], [1.37, 3.04, 0.36, 0.3], [1.55, 3.56, 0.22, 0.46]];
export const PILLARS = [-1, 1].map((s) => ({ along: s * 1.28, wide: 0.54, deep: 0.5, high: TALL }));
export const CLOCK = { size: [1.16, 0.29], at: [0, 3.27, STEPS[2][2] + 0.016] };
const NAME = { size: [2.5, 0.5], at: [0, 2.735, STEPS[1][2] + 0.03] }; // lavt nok til at taklampene ikke henger foran når du ser den fra hallen
const [GOLD, HOT] = [[1, 0.66, 0.2], [1, 0.9, 0.62]];
const RINGS = [1.25, 1.6, 1.95];             // buene på gulvet foran
const SLEEPS = 0.45;                         // den første gangen er lobbyen mørk

// Omrisset av en port som er åpen mot gulvet, med skrå hjørner øverst.
function outline(half, high, cut, way = new THREE.Shape()) {
  way.moveTo(-half, 0);
  for (const [x, y] of [[-half, high - cut], [-half + cut, high], [half - cut, high], [half, high - cut], [half, 0]]) way.lineTo(x, y);
  way.closePath();
  return way;
}

function block([half, high, , cut], from, to) {
  const shape = outline(half, high, cut);
  shape.holes.push(outline(HALF, TALL, CUT, new THREE.Path()));
  const g = new THREE.ExtrudeGeometry(shape, { depth: to - from, bevelEnabled: false }).translate(0, 0, from);
  g.setIndex([...Array(g.attributes.position.count).keys()]); // look.join vil ha en
  return g;
}

// En lysende strek langs omrisset. glow er fargen.
function line(half, high, cut, wide, z, glow) {
  const shape = outline(half, high, cut);
  shape.holes.push(outline(half - wide, high - wide, cut - wide * 0.4, new THREE.Path()));
  return tint(new THREE.ShapeGeometry(shape).translate(0, 0, z), glow);
}

function tint(g, glow) {
  g.setAttribute('glow', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => glow).flat(), 3));
  for (const name of ['normal', 'uv']) g.deleteAttribute(name);
  return g.index ? g.toNonIndexed() : g;
}

// Navnet i gull.
function name() {
  const canvas = Object.assign(document.createElement('canvas'), { width: 1280, height: 256 });
  const pen = canvas.getContext('2d');
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.font = '900 190px ui-rounded, system-ui, sans-serif';
  const gold = pen.createLinearGradient(0, 50, 0, 206);
  for (const [at, colour] of [[0, '#fff6d2'], [0.45, '#ffd45a'], [0.55, '#f0a51e'], [1, '#ffe08a']]) gold.addColorStop(at, colour);
  pen.shadowColor = '#ff9d1a';
  pen.shadowBlur = 34;
  pen.fillStyle = gold;
  pen.fillText('THE STORY', 640, 134, 1200);
  pen.shadowBlur = 0;
  pen.fillText('THE STORY', 640, 134, 1200);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

export class StoryPort {
  constructor(parent, asleep) {
    this.time = 0;
    this.group = new THREE.Group();
    parent.add(this.group);
    const steel = look.join([...STEPS.map((s) => block(s, 0, s[2])), block(BEHIND, BACK, 0)]);
    // Ribber oppover sidene, og en fot under hver.
    const parts = [steel];
    parts.push(new THREE.BoxGeometry(2.9, 0.03, 0.85).translate(0, 0.012, BACK - 0.42)); // en stålplate på gulvet utenfor
    for (const s of [-1, 1]) {
      parts.push(new THREE.BoxGeometry(0.62, 0.14, 0.62).translate(s * 1.29, 0.07, 0.31));
      for (const y of [0.75, 1.35, 1.95]) parts.push(new THREE.BoxGeometry(0.2, 0.05, 0.03).translate(s * 1.45, y, 0.225));
    }
    this.group.add(new THREE.Mesh(look.join(parts), look.prop('#39434b', { light: [0.5, 0.47, 0.4], shine: 0.8 })));

    const dim = (c, k) => c.map((v) => v * k);
    const lines = [line(HALF + 0.045, TALL + 0.03, CUT + 0.01, 0.035, STEPS[0][2] + 0.004, HOT), line(STEPS[1][0], STEPS[1][1], STEPS[1][3], 0.022, STEPS[1][2] + 0.004, dim(GOLD, 0.8)), line(STEPS[2][0] - 0.02, STEPS[2][1] - 0.02, STEPS[2][3], 0.03, STEPS[2][2] + 0.004, GOLD)];
    // Buer på gulvet, som en scene foran porten.
    for (const [i, r] of RINGS.entries()) lines.push(tint(new THREE.RingGeometry(r - 0.035, r, 48, 1, Math.PI, Math.PI).rotateX(-Math.PI / 2).translate(0, 0.016, 0.1), dim(GOLD, 0.95 - 0.22 * i)));
    this.look = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uMuch: { value: asleep ? SLEEPS : 1 } },
      side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      vertexShader: 'attribute vec3 glow; varying vec3 vGlow, vAt; void main() { vGlow = glow; vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      // Lyset løper inn over gulvet, opp langs sidene og møtes over navnet.
      fragmentShader: `uniform float uTime, uMuch; varying vec3 vGlow, vAt;
        void main() {
          float way = vAt.y > 0.05 ? 2.0 + vAt.y + max(0.0, 1.5 - abs(vAt.x)) * step(2.3, vAt.y) : 2.0 - length(vAt.xz);
          float run = fract(way / 6.0 - uTime * 0.28);
          gl_FragColor = vec4(vGlow * uMuch * (0.62 + 1.1 * pow(run, 7.0)), 1.0);
          #include <colorspace_fragment>
        }`,
    });
    this.group.add(new THREE.Mesh(mergeGeometries(lines), this.look));

    // Skjæret på veggen rundt, og på gulvet foran. Begge er malt på.
    const wall = tint(new THREE.PlaneGeometry(4.9, 4.4).translate(0, 1.5, 0.03), dim(GOLD, 0.85));
    const floor = tint(new THREE.PlaneGeometry(4.6, 2.8).rotateX(-Math.PI / 2).translate(0, 0.018, 1.4), dim(GOLD, 0.75));
    this.glow = new THREE.ShaderMaterial({
      uniforms: { uMuch: this.look.uniforms.uMuch },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
      vertexShader: 'attribute vec3 glow; varying vec3 vGlow, vAt; void main() { vGlow = glow; vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uMuch; varying vec3 vGlow, vAt;
        void main() {
          float wall = length(vec2(max(abs(vAt.x) - 1.4, 0.0), max(vAt.y - 3.2, 0.0))) / 0.95;
          float floor = length(vec2(vAt.x / 2.2, vAt.z / 2.7));
          float far = clamp(1.0 - (vAt.y > 0.02 ? wall : floor), 0.0, 1.0);
          gl_FragColor = vec4(vGlow * uMuch * far * far, 1.0);
        }`,
    });
    this.group.add(new THREE.Mesh(mergeGeometries([wall, floor]), this.glow));

    if (!asleep) {
      this.map = name();
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(...NAME.size), new THREE.MeshBasicMaterial({ map: this.map, transparent: true, toneMapped: false }));
      sign.position.set(...NAME.at);
      this.group.add(sign);
    }
  }

  update(delta) {
    this.time += delta;
    this.look.uniforms.uTime.value = this.time;
  }
}
