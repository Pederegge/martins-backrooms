// Sporet til bonusverdenene på de vanlige kartene: gyllent lys som siver ut under den falske veggen, eller en smal søyle av gull over huset og taket der portalen står.
// Det er samme lys som over skattekisten der inne. Alt er ett tegnekall per bane. Er skatten tatt, er lyset borte.
import * as THREE from 'three';
import { CELL } from './bane.js';
import { emptied } from './kiste.js';
import * as look from './flater.js';
import { SECRETS, isBonus, isSecret } from './skjult.js';

const WAITS = 22;     // så lenge er du på banen før Mango sier fra, i sekunder
const REACH = 9;      // så langt fra portalen kan den falske veggen være, i ruter
const [OUT, UP] = [1.1, 0.5]; // så langt siver lyset ut over gulvet og opp langs veggen, i meter
const TALL = 26;      // høyden på søylen

// Den falske veggen som skjuler portalen, eller null når portalen ikke står bak en.
function falseWall(bane, px, py) {
  let best = null;
  for (let y = py - REACH; y <= py + REACH; y++) for (let x = px - REACH; x <= px + REACH; x++) for (const vertical of [true, false]) {
    if (x < 0 || y < 0 || bane.edge(vertical, x, y) !== 2) continue;
    const far = Math.hypot(x - px, y - py);
    if (!best || far < best.far) best = { far, vertical, x, y };
  }
  return best;
}

export class SecretTrail {
  constructor(quest) {
    this.quest = quest;
    const { bane } = quest;
    this.time = 0;
    this.worlds = isSecret(bane.key) || !bane.edge ? [] : bane.things.filter((t) => t.type === 'portal' && isBonus(t.to) && SECRETS[t.to].from === bane.key && !emptied(t.to));
    if (!this.worlds.length) return;
    const [position, uv, way, index] = [[], [], [], []];
    // Et kort med fire hjørner. way er retningen kortet snus rundt, og kind er 0 for det som siver ut og 1 for søylen.
    const card = (corners, kind) => {
      const first = position.length / 3;
      corners.forEach(([x, y, z, u, v]) => { position.push(x, y, z); uv.push(u, v); way.push(kind); });
      index.push(first, first + 1, first + 2, first + 2, first + 1, first + 3);
    };
    for (const t of this.worlds) {
      const wall = bane.floor ? falseWall(bane, t.x, t.y) : null;
      if (wall) {
        const [x, z] = [wall.x * CELL, wall.y * CELL];
        const at = (along, out, up, u, v) => { const [a, b] = wall.vertical ? [x + out, z + along] : [x + along, z + out]; return [a, bane.groundAt(...(wall.vertical ? [x + Math.sign(out) * 0.5, z + 1] : [x + 1, z + Math.sign(out) * 0.5])) + up, b, u, v]; };
        for (const s of [-1, 1]) {
          card([at(0, s * 0.09, 0.025, -1, 0), at(CELL, s * 0.09, 0.025, 1, 0), at(-0.35, s * OUT, 0.025, -1.35, 1), at(CELL + 0.35, s * OUT, 0.025, 1.35, 1)], 0);
          card([at(0, s * 0.1, 0.02, -1, 0), at(CELL, s * 0.1, 0.02, 1, 0), at(0, s * 0.1, UP, -1, 1), at(CELL, s * 0.1, UP, 1, 1)], 0);
        }
      } else {
        const [x, z] = [(t.x + 0.5) * CELL, (t.y + 0.5) * CELL];
        const low = (bane.topAt ?? bane.groundAt).call(bane, x, z) + (bane.roofAt?.(t.x, t.y) ? 3.4 : 3);
        card([[x, low, z, -1, 0], [x, low, z, 1, 0], [x, low + TALL, z, -1, 1], [x, low + TALL, z, 1, 1]], 1);
      }
    }
    const g = new THREE.BufferGeometry().setIndex(index);
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('kind', new THREE.Float32BufferAttribute(way, 1));
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: look.shared, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: /* glsl */`
        attribute float kind;
        varying vec2 vUv; varying vec3 vAt; varying float vKind;
        void main() {
          vUv = uv; vKind = kind; vAt = position;
          vec2 to = normalize(cameraPosition.xz - position.xz);
          float far = distance(cameraPosition.xz, position.xz);
          vAt.xz += kind * uv.x * vec2(-to.y, to.x) * (0.3 + 0.012 * far);
          gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0);
        }`,
      fragmentShader: /* glsl */`
        uniform sampler2D uNoise; uniform float uTime;
        varying vec2 vUv; varying vec3 vAt; varying float vKind;
        void main() {
          float far = distance(vAt, cameraPosition), light;
          if (vKind > 0.5) {
            float dust = texture2D(uNoise, vec2(vUv.x * 0.12, vAt.y * 0.03 - uTime * 0.012)).b;
            light = pow(max(0.0, 1.0 - abs(vUv.x)), 2.4) * smoothstep(0.0, 0.12, vUv.y) * pow(1.0 - vUv.y, 1.3) * (0.45 + 0.9 * dust) * smoothstep(3.0, 9.0, far) * 0.9;
          } else {
            float rays = texture2D(uNoise, vec2(vUv.x / (1.0 + 0.35 * vUv.y) * 0.4 + uTime * 0.008, uTime * 0.011)).b;
            light = pow(1.0 - vUv.y, 2.2) * smoothstep(1.35, 0.8, abs(vUv.x)) * (0.35 + 1.1 * smoothstep(0.3, 0.7, rays)) * smoothstep(26.0, 14.0, far);
          }
          gl_FragColor = vec4(mix(vec3(1.0, 0.68, 0.2), vec3(1.0, 0.5, 0.08), vKind) * light * (0.88 + 0.12 * sin(uTime * 1.7)), 1.0);
          #include <colorspace_fragment>
          gl_FragColor.a = vKind > 0.5 ? min(1.0, light * 1.25) : 0.0; // mot blå himmel blir gull ellers hvitt
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
    quest.group.add(this.mesh);
  }

  update(delta) {
    const { worlds, quest: { game } } = this;
    if (!worlds.length || this.told || game.trip || game.scare) return;
    this.time += delta;
    if (this.time < WAITS || game.note?.visible || game.words?.visible) return;
    this.told = true;
    // Står du alt ved en portal, har Mango fortalt om den.
    if (worlds.every((t) => this.quest.pointed.has(t.to))) return;
    game.say(worlds.length > 1 ? `${worlds.length} secret worlds here!\nFollow the gold light.` : 'A secret world is here!\nFollow the gold light.', 5);
  }
}
