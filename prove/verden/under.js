// Inne i bølgen og under vann etter at båten er veltet: først hvitt, kokende skum fra alle kanter, og så mørke, bobler og et svakt lys oppe ved flaten. Alt henger foran øynene og står stille,
// og det er lyset og boblene som beveger seg, så ingen blir kvalm.
import * as THREE from 'three';
import { FOAM } from './bolger.js';

const LONG = 7;       // sekunder til det er helt svart igjen
const CHURN = 1.5;    // så lenge er du inne i skummet før det mørkner
const MANY = 170;
const smooth = THREE.MathUtils.smoothstep;

// Omrisset av båten sett nedenfra, med spiss baug og motoren bak.
function shadowOfBoat() {
  const s = new THREE.Shape();
  s.moveTo(0, 1.9);
  s.bezierCurveTo(0.45, 1.25, 0.68, 0.5, 0.66, -0.3);
  s.lineTo(0.58, -1.5);
  for (const [x, y] of [[0.17, -1.5], [0.15, -1.85], [-0.15, -1.85], [-0.17, -1.5], [-0.58, -1.5], [-0.66, -0.3]]) s.lineTo(x, y);
  s.bezierCurveTo(-0.68, 0.5, -0.45, 1.25, 0, 1.9);
  return new THREE.ExtrudeGeometry(s, { depth: 0.4, bevelSize: 0.08, bevelThickness: 0.12, bevelSegments: 2 }).translate(0, 0, -0.2).rotateX(Math.PI / 2);
}

export class Drowning {
  constructor(game) {
    this.game = game;
    this.time = 0;
    this.group = new THREE.Group();
    this.uniforms = { uTime: { value: 0 }, uMuch: { value: 0 } };
    const common = { uniforms: this.uniforms, transparent: true, depthTest: false, depthWrite: false };
    const g = new THREE.BufferGeometry();
    const seeds = Float32Array.from({ length: MANY * 3 }, () => Math.random());
    g.setAttribute('position', new THREE.BufferAttribute(seeds, 3));
    const bubbles = new THREE.Points(g, new THREE.ShaderMaterial({
      ...common, blending: THREE.AdditiveBlending,
      vertexShader: `uniform float uTime; varying float vMuch;
        void main() {
          float a = position.x * 6.2832, up = fract(position.y + uTime * (0.10 + 0.16 * position.z));
          float r = 0.5 + 2.4 * fract(position.z * 7.3);
          vec3 p = vec3(sin(a) * r + 0.12 * sin(uTime * 3.0 + a * 5.0), up * 5.0 - 2.4, -1.3 - abs(cos(a)) * r);
          vec4 v = modelViewMatrix * vec4(p, 1.0);
          vMuch = smoothstep(0.0, 0.15, up) * smoothstep(1.0, 0.7, up);
          gl_Position = projectionMatrix * v;
          gl_PointSize = (4.0 + 17.0 * pow(fract(position.x * 9.1), 2.5)) * projectionMatrix[1][1] / -v.z;
        }`,
      fragmentShader: `uniform float uMuch; varying float vMuch;
        void main() {
          vec2 q = gl_PointCoord * 2.0 - 1.0; float r = length(q);
          float rim = smoothstep(0.55, 0.88, r) * smoothstep(1.0, 0.9, r) * (0.55 - 0.45 * q.y);
          float spark = smoothstep(0.24, 0.0, length(q - vec2(-0.32, -0.4)));
          gl_FragColor = vec4(vec3(0.42, 0.66, 0.7) * (rim + spark) * vMuch * uMuch, 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    // Lyset oppe ved flaten, med båten som en mørk skygge foran.
    const light = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.ShaderMaterial({
      ...common, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec2 vAt; void main() { vAt = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uTime, uMuch; varying vec2 vAt;
        void main() {
          float r = length(vAt), a = atan(vAt.y, vAt.x);
          float rays = 0.75 + 0.25 * sin(a * 9.0 + uTime * 0.7) * sin(a * 5.0 - uTime * 0.4);
          gl_FragColor = vec4(vec3(0.07, 0.2, 0.22) * pow(max(1.0 - r, 0.0), 1.6) * rays * uMuch, 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    light.position.set(0, 2.1, -4.4);
    light.rotation.x = 0.3;
    this.light = light;
    this.hull = new THREE.Mesh(shadowOfBoat(), new THREE.MeshBasicMaterial({ color: 0x010304, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide }));
    [light, this.hull, bubbles].forEach((m, i) => { m.renderOrder = 992 + i; m.frustumCulled = false; this.group.add(m); });
    this.group.visible = false;
    game.camera.add(this.group);
    this.churn = this.foam();
    game.scene.add(this.churn);
    this.veil = game.veil.material.color.clone();
    this.cues = [[0.1, 'plaskstor', 1.2], [0.5, 'bobler', 1.4], [1.7, 'bobler', 1.1], [2.4, 'hjerte', 0.8], [3.4, 'bobler', 0.6], [3.6, 'hjerte', 0.7], [4.8, 'hjerte', 0.55], [6, 'hjerte', 0.4]];
  }

  // Skummet er et skall rundt hodet. Det følger deg, men snur seg ikke når du ser deg rundt. Det velter mot deg ovenfra og forfra.
  foam() {
    this.fill = { uFill: { value: 0 }, uDeep: { value: 0 }, uTime: this.uniforms.uTime, ...FOAM };
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(1.6, 40, 24), new THREE.ShaderMaterial({
      uniforms: this.fill, transparent: true, depthTest: false, depthWrite: false, side: THREE.BackSide,
      vertexShader: 'varying vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */`
        uniform sampler2D uFoam; uniform float uFill, uDeep, uTime; varying vec3 vWay;
        const vec3 FROM = vec3(0.0, 0.64, -0.768), SIDE = vec3(1.0, 0.0, 0.0), UP = vec3(0.0, 0.768, 0.64);
        // Skummet strømmer ut fra stedet bølgen kommer fra. To lag som bytter på, så det aldri hopper.
        vec4 rush(vec2 p, float size, float pace, float off) {
          vec4 o = vec4(0.0);
          float way = off * 5.0 + 0.6; p = mat2(cos(way), sin(way), -sin(way), cos(way)) * p; // hvert lag ligger sin vei, ellers danner de et rutenett
          for (int i = 0; i < 2; i++) {
            float t = fract(uTime * pace + off + 0.5 * float(i));
            o += texture2D(uFoam, p * size * (1.5 - 1.1 * t) + off * 3.7 + 0.31 * float(i)) * (1.0 - abs(2.0 * t - 1.0));
          }
          return o;
        }
        void main() {
          vec3 w = normalize(vWay);
          float ahead = dot(w, FROM), r = acos(clamp(ahead, -1.0, 1.0)) / 3.14159;
          vec2 p = vec2(dot(w, SIDE), dot(w, UP)) / (1.25 + ahead);
          vec2 bend = 0.22 * vec2(sin(p.y * 2.3 + 1.7 * sin(p.x * 1.9 + 0.6) + uTime * 0.4), sin(p.x * 2.7 + 1.3 * sin(p.y * 2.1) - uTime * 0.5));
          float big = rush(p + bend * 1.6, 0.26, 0.8, 0.0).r, mid = rush(p - bend * 1.3, 0.6, 1.05, 0.4).r, fine = rush(p + bend * 0.7, 1.5, 1.3, 0.7).r;
          float net = smoothstep(0.12, 0.78, big * 0.5 + mid * 0.42 + fine * 0.34);
          float a = smoothstep(0.0, 0.16, uFill * 1.75 - r * 0.85 - (1.0 - net) * 0.55);
          float hollow = smoothstep(0.55, 0.05, net + 0.35 * (0.4 - r));
          vec3 white = vec3(0.36, 0.43, 0.445) * (0.2 + 1.1 * net * net) * (1.0 - 0.6 * r), green = vec3(0.012, 0.085, 0.085);
          vec3 c = mix(mix(white, green, hollow * 0.85), green * (0.3 + net), uDeep * 0.8);
          gl_FragColor = vec4(c, a * (1.0 - uDeep));
          #include <colorspace_fragment>
        }`,
    }));
    mesh.renderOrder = 996;
    mesh.frustumCulled = false;
    mesh.visible = false;
    return mesh;
  }

  // Bølgen slår over deg. much går fra 0 til 1, og da er alt hvitt.
  swallow(much) {
    this.churn.visible = much > 0;
    this.churn.position.copy(this.game.head);
    this.fill.uFill.value = much;
    this.uniforms.uTime.value = 0.9 * much;
  }

  // Svarer sant når det er over og helt svart.
  update(delta) {
    const { game } = this;
    const t = this.time += delta;
    while (this.cues.length && t > this.cues[0][0]) { const [, name, level] = this.cues.shift(); game.sound.from(name, game.head.toArray(), { level }); }
    this.group.visible = true;
    this.swallow(1);
    this.fill.uDeep.value = smooth(t, CHURN * 0.6, CHURN + 1.1);
    this.churn.visible = t < CHURN + 1.1;
    game.veil.visible = true;
    game.veil.material.opacity = 1;
    game.veil.material.color.setRGB(0.002, 0.012, 0.016).multiplyScalar(1 - smooth(t, LONG - 1.6, LONG - 0.3));
    this.uniforms.uTime.value = 0.9 + t;
    this.uniforms.uMuch.value = smooth(t, CHURN * 0.5, CHURN + 0.8) * (1 - smooth(t, LONG - 1.8, LONG - 0.3));
    // Du synker sakte, så lyset blir mindre, og båten legger seg rundt der oppe.
    this.light.scale.setScalar(1.15 - 0.5 * smooth(t, 0, LONG));
    this.hull.visible = t > CHURN && t < LONG - 0.8;
    const s = Math.max(0, t - CHURN);
    this.hull.position.set(0.5 - 0.22 * s, 1.55 + 0.08 * s, -4.2 - 0.25 * s);
    this.hull.rotation.set(0.5, 0.7 + 0.1 * s, Math.PI * (0.35 + 0.65 * smooth(s, 0, 3.6)));
    this.hull.material.opacity = smooth(s, 0, 0.8);
    return t >= LONG;
  }

  dispose() {
    this.group.removeFromParent();
    this.churn.removeFromParent();
    this.churn.geometry.dispose();
    this.churn.material.dispose();
    this.group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
    this.game.veil.material.color.copy(this.veil);
  }
}
