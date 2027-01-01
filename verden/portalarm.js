// Alarmen når porten til ruinbyen går opp: sirene, horn, røde varsellys som roterer på stolpene og tårnene, og lys som blir mørkere og rødere.
// Alle lysene er én tegning. De går rundt en halv gang i sekundet, så ingenting blinker fort.
import * as THREE from 'three';
import { WALL, tops } from './ruinby.js';
import { MOODS, air, setMood } from './ruinlys.js';

const TURNS = 0.5;                 // omdreininger i sekundet
const HORN = [0.6, 9];             // sekunder til det første støtet, og mellom dem
const GATE = [[37.9, 11.2, WALL.z1 + 1.3], [26.1, 11.2, WALL.z1 + 1.3], [37.6, 25, WALL.z1 + 1], [26.4, 25, WALL.z1 + 1]];
const DUSK = { low: [0.1, 0.05, 0.05], glow: [0.5, 0.17, 0.1], high: [0.06, 0.045, 0.06], sun: [1.15, 0.5, 0.32], soft: [0.12, 0.09, 0.105] };
const NAMES = { uLow: 'low', uGlowing: 'glow', uHigh: 'high', uSunny: 'sun', uSoft: 'soft' };

function beacons(spots) {
  const plane = new THREE.PlaneGeometry(1, 1);
  const g = new THREE.InstancedBufferGeometry();
  g.index = plane.index;
  g.setAttribute('position', plane.attributes.position);
  // Hvert lys er et skinn og to stråler som peker hver sin vei.
  const lamps = spots.flatMap(([x, y, z], i) => [0, 1, 2].map((kind) => [x, y, z, i * 1.9 + kind * 10]));
  g.setAttribute('lamp', new THREE.InstancedBufferAttribute(new Float32Array(lamps.flat()), 4));
  g.setAttribute('kind', new THREE.InstancedBufferAttribute(new Float32Array(lamps.map((_, i) => i % 3)), 1));
  g.instanceCount = lamps.length;
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...air, uOn: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      attribute vec4 lamp; attribute float kind; uniform float uTime, uOn, uThick; varying vec2 vAt; varying float vKind, vMuch;
      void main() {
        vAt = position.xy * 2.0; vKind = kind;
        float turn = uTime * ${(TURNS * Math.PI * 2).toFixed(3)} + lamp.w - kind * 10.0;
        vec3 way = vec3(sin(turn), -0.13, cos(turn));
        vec3 eye = cameraPosition - lamp.xyz; float far = length(eye); eye /= far;
        vec3 at;
        if (kind < 0.5) {
          // Skinnet er sterkest når strålen peker mot deg.
          float faces = pow(abs(dot(normalize(way.xz), normalize(eye.xz + 1e-4))), 14.0);
          vec3 right = normalize(cross(eye, vec3(0.0, 1.0, 0.0)) + 1e-5), up = cross(right, eye);
          float s = (1.3 + 0.022 * far) * (1.0 + 1.5 * faces);
          at = lamp.xyz + eye * 0.35 + (right * position.x + up * position.y) * s;
          vMuch = 0.75 + 1.1 * faces;
        } else {
          way.xz *= kind < 1.5 ? 1.0 : -1.0; way = normalize(way);
          float along = position.y + 0.5;
          vec3 across = normalize(cross(way, eye) + 1e-5);
          at = lamp.xyz + way * along * 12.0 + across * position.x * mix(0.25, 3.4, along);
          vMuch = 0.46 * smoothstep(1.5, 6.0, distance(at, cameraPosition));
        }
        vMuch *= uOn * exp(-far * uThick * 0.6);
        gl_Position = uOn > 0.0 ? projectionMatrix * viewMatrix * vec4(at, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform float uDim; varying vec2 vAt; varying float vKind, vMuch;
      void main() {
        float r = length(vAt), a;
        if (vKind < 0.5) a = pow(max(1.0 - r, 0.0), 2.6) + 1.4 * smoothstep(0.16, 0.05, r);
        else { float t = vAt.y * 0.5 + 0.5; a = pow(max(1.0 - abs(vAt.x), 0.0), 1.6) * (1.0 - t) * (1.0 - t); }
        gl_FragColor = vec4(mix(vec3(0.85, 0.07, 0.03), vec3(1.0, 0.45, 0.3), vKind < 0.5 ? smoothstep(0.2, 0.04, r) : 0.0) * a * vMuch * uDim, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 5;
  return mesh;
}

export class GateAlarm {
  constructor(group, sound) {
    Object.assign(this, { sound, time: 0, much: 0, on: false, next: HORN[0] });
    this.mesh = beacons([...GATE, ...tops().map(([x, y, z]) => [x, y + 0.75, z])]);
    group.add(this.mesh);
  }

  start() {
    if (this.on) return;
    Object.assign(this, { on: true, time: 0, next: HORN[0] });
    this.sound.prepare?.('horn', 'sirene');
  }

  update(delta, head) {
    if (!this.on) return;
    this.time += delta;
    this.much = Math.min(1, this.much + delta / 1.4);
    this.mesh.visible = true;
    this.mesh.material.uniforms.uOn.value = this.much;
    // Hele byen blir mørkere og rødere, og puster rolig i takt med lysene.
    const part = this.much * (0.8 + 0.2 * Math.sin(this.time * TURNS * Math.PI * 2));
    for (const [name, key] of Object.entries(NAMES)) MOODS.by[key].forEach((v, i) => { air[name].value.setComponent(i, THREE.MathUtils.lerp(v, DUSK[key][i], part)); });
    // Sirenen henger på muren, så du hører hvilken vei porten er. Den er lavere når du står rett under.
    const at = [32, 14, WALL.z1];
    this.wail ??= this.sound.hold?.('sirene', at, { reach: 46 });
    this.wail?.set({ level: 0.55 * this.much * Math.min(1, 0.45 + Math.hypot(head.x - 32, head.z - WALL.z1) / 60) });
    if ((this.next -= delta) > 0) return;
    this.next = HORN[1];
    this.sound.from?.('horn', at, { level: 2, rate: 0.62, reach: 46 });
  }

  // Stille og vanlig lys igjen.
  stop() {
    this.wail?.stop();
    this.wail = null;
    if (this.on) setMood('by');
    Object.assign(this, { on: false, much: 0 });
    this.mesh.visible = false;
  }
}
