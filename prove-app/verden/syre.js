// Syren blekkspruten spytter: seige klumper som drar tråder etter seg og går i stykker når de treffer vannet.
import * as THREE from 'three';
import { air, DUSTY } from './ruinlys.js';

const DROPS = 11;      // den store klumpen, og dråpene som henger etter
const GRAVITY = 9;
const SPLASH = 1.1;    // så lenge plasket er i lufta
const from = new THREE.Vector3();
const smooth = THREE.MathUtils.smoothstep;
const roll = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

export class Acid {
  constructor(group, count = 3) {
    const g = new THREE.InstancedBufferGeometry();
    const ball = new THREE.IcosahedronGeometry(1, 5);
    g.setAttribute('position', ball.attributes.position);
    const n = count * DROPS;
    this.at = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage); // sted og størrelse
    this.go = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage); // retning, og hvor langt den er dratt ut
    g.setAttribute('at', this.at);
    g.setAttribute('go', this.go);
    g.instanceCount = n;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: air,
      vertexShader: /* glsl */`
        attribute vec4 at, go; uniform float uTime; varying vec3 vN, vP, vO;
        float lump(vec3 p, float s) { return 0.13 * sin(p.x * 3.1 + uTime * 5.0 + s) * sin(p.y * 2.7 - uTime * 4.1 + s * 1.7) + 0.09 * sin(p.z * 5.3 + p.y * 3.9 + uTime * 7.3 + s * 2.3) + 0.05 * sin(p.x * 8.7 - p.z * 7.1 + s); }
        vec3 shape(vec3 p, vec3 way, float s) {
          p *= 1.0 + lump(p, s);
          float along = dot(p, way), back = max(-along, 0.0);
          // Bakenden trekkes ut til en tråd, og hele klumpen blir smalere når den går fort.
          vec3 side = (p - way * along) * (1.0 - 0.72 * smoothstep(0.0, 1.0, back) * min(go.w, 1.0)) / sqrt(1.0 + 0.35 * go.w);
          return side + way * (along - back * go.w * 1.6);
        }
        void main() {
          float s = float(gl_InstanceID) * 2.39;
          vec3 way = normalize(go.xyz + 1e-5), n = normalize(position), t = normalize(cross(n, abs(n.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0))), b = cross(n, t);
          vec3 p = shape(n, way, s);
          vN = normalize(cross(shape(normalize(n + 0.06 * t), way, s) - p, shape(normalize(n + 0.06 * b), way, s) - p));
          vO = n; vP = at.xyz + p * at.w;
          gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
        }`,
      fragmentShader: /* glsl */`
        varying vec3 vN, vP, vO;
        ${DUSTY}
        void main() {
          vec3 n = normalize(vN), eye = normalize(cameraPosition - vP);
          if (dot(n, eye) < 0.0) n = -n;
          float face = dot(n, eye), rim = pow(1.0 - face, 2.5);
          float clot = sin(vO.x * 7.0 + uTime * 2.0) * sin(vO.y * 6.0 - uTime * 1.4) * sin(vO.z * 8.0 + 1.0);
          // Tykk i midten og tynn i kanten, så lyset slipper gjennom der. Mørke klumper driver rundt inni.
          vec3 c = mix(vec3(0.06, 0.09, 0.012), vec3(0.17, 0.26, 0.03), 1.0 - face);
          c = mix(c, vec3(0.03, 0.05, 0.02), smoothstep(0.1, 0.45, clot) * face);
          vec3 lit = c * (lightOn(n) * 1.6 + firesOn(vP, n)) + vec3(0.15, 0.30, 0.02) * (0.07 + 0.6 * rim);
          // Blank som olje: månen i toppen og himmelen i kanten.
          float shine = pow(max(dot(n, normalize(eye + uWay)), 0.0), 90.0);
          lit += uSunny * shine * 2.6 + airAt(reflect(-eye, n)) * (0.12 + 0.75 * rim) + uBolt * vec3(0.5, 0.6, 0.6) * pow(max(dot(n, normalize(eye + vec3(0.2, 1.0, 0.1))), 0.0), 30.0);
          gl_FragColor = vec4(tone(throughAir(lit, vP)), 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    group.add(this.mesh);
    this.list = Array.from({ length: count }, () => ({ start: new THREE.Vector3(), end: new THREE.Vector3(), rise: 7, k: -1, hit: -1 }));
  }

  // Banen til en klump. k går fra 0 der den spyttes ut, til 1 der den treffer.
  along({ start, end, rise }, k, out) {
    out.lerpVectors(start, end, k);
    out.y += rise * Math.sin(Math.PI * k);
    return out;
  }

  // Klump i er på vei. start følger det den spyttes fra bare i det den slipper.
  fly(i, start, end, k) {
    const a = this.list[i];
    if (a.k < 0) a.start.copy(start);
    a.end.copy(end);
    a.k = k;
    a.hit = -1;
  }

  burst(i) {
    const a = this.list[i];
    if (a.k < 0) return;
    a.k = -1;
    a.hit = 0;
  }

  // Klumper i lufta tas bort. Plask som er i gang, får falle ferdig.
  clear() { for (const a of this.list) a.k = -1; }

  // Plasket går rundt hodet ditt, og aldri inn i øynene.
  update(delta, head) {
    let any = false;
    this.list.forEach((a, i) => {
      if (a.hit >= 0 && (a.hit += delta) > SPLASH) a.hit = -1;
      any ||= a.k >= 0 || a.hit >= 0;
      for (let n = 0; n < DROPS; n++) {
        const at = i * DROPS + n;
        const [r, s, q] = [roll(at * 3 + 1), roll(at * 3 + 2), roll(at * 3 + 3)];
        if (a.k >= 0) {
          // Dråpene henger etter i den samme banen, og er mindre jo lenger bak de er.
          const k = a.k - (n ? 0.02 + 0.017 * n : 0);
          const size = n ? 0.09 + 0.2 * r * (1 - n / DROPS) : 0.52;
          this.along(a, Math.max(k, 0), c);
          this.along(a, Math.max(k, 0) + 0.02, from).sub(c);
          const loose = n ? 0.12 + 0.5 * (n / DROPS) : 0;
          this.at.setXYZW(at, c.x + (s - 0.5) * loose, c.y + (q - 0.5) * loose, c.z + (r - 0.5) * loose, k > 0 ? size : 0);
          this.go.setXYZW(at, from.x, from.y, from.z, n ? 1.1 + r : 0.75);
        } else if (a.hit >= 0) {
          const [t, turn, out, up] = [a.hit, (n / DROPS) * Math.PI * 2 + s, 1.4 + 2.2 * r, 2.6 + 3.2 * q];
          const [vx, vz] = [Math.cos(turn) * out, Math.sin(turn) * out];
          const y = up * t - 0.5 * GRAVITY * t * t;
          this.at.setXYZW(at, a.end.x + vx * (t + 0.12), a.end.y - 0.4 + y, a.end.z + vz * (t + 0.12), y > -0.5 ? (0.05 + 0.08 * s) * (1 - 0.5 * (t / SPLASH)) * smooth(Math.hypot(a.end.x + vx * t - head.x, a.end.z + vz * t - head.z), 0.3, 1.1) : 0);
          this.go.setXYZW(at, vx, up - GRAVITY * t, vz, 0.8);
        } else this.at.setW(at, 0);
      }
    });
    this.mesh.visible = any;
    if (any) this.at.needsUpdate = this.go.needsUpdate = true;
  }

  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
const c = new THREE.Vector3();
