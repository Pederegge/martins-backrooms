// Rommene man ser inn i gjennom vinduene høyt oppe i ruinbyen, der ingen kan klatre.
// Hvert rom er bare en flate bak hullet i veggen. Vegger, gulv og tak regnes ut for hver piksel, så det koster nesten ingenting å ha hundrevis.
import * as THREE from 'three';
import { DUSTY, air } from './ruinlys.js';
import { LIT, roomLight } from './ruinflate.js';
import { shared } from './flater.js';

const EXTRA = 0.2; // så mye større enn hullet flaten er, så man ikke ser forbi den på skrå

// holes er [{ at: Vector3 midt i hullet, across: [x, z] langs veggen, wide, high, room: bredden på rommet, floor: ned til gulvet, roof: opp til taket, seed }]
export function rooms(holes, map) {
  const plane = new THREE.PlaneGeometry(1, 1);
  const g = new THREE.InstancedBufferGeometry();
  g.index = plane.index;
  g.setAttribute('position', plane.attributes.position);
  const add = (name, size, of) => g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(holes.flatMap(of)), size));
  add('at', 4, (h) => [...h.at.toArray(), h.seed]);
  add('hole', 4, (h) => [...h.across, h.wide / 2, h.high / 2]);
  add('size', 3, (h) => [h.room / 2, h.floor, h.roof]);
  g.instanceCount = holes.length;
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...air, uRoom: roomLight, uNoise: shared.uNoise, uMap: { value: map } },
    vertexShader: /* glsl */`
      attribute vec4 at, hole; attribute vec3 size;
      varying vec3 vP, vFrom; flat varying vec3 vEye, vSize, vSun, vOut, vAt; flat varying vec2 vHole; flat varying float vSeed;
      uniform vec3 uWay;
      void main() {
        vec3 across = vec3(hole.x, 0.0, hole.y), out_ = vec3(-hole.y, 0.0, hole.x), eye = cameraPosition - at.xyz;
        vFrom = vec3(position.xy * 2.0 * (hole.zw + ${EXTRA.toFixed(2)}), 0.0);
        vP = at.xyz + across * vFrom.x + vec3(0.0, vFrom.y, 0.0);
        vEye = vec3(dot(eye, across), eye.y, dot(eye, out_));  // hvor du står, sett fra hullet
        vSun = vec3(dot(uWay, across), uWay.y, dot(uWay, out_));
        vSize = size; vHole = hole.zw; vSeed = at.w; vOut = out_; vAt = at.xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uMap, uNoise; varying vec3 vP, vFrom; flat varying vec3 vEye, vSize, vSun, vOut, vAt; flat varying vec2 vHole; flat varying float vSeed;
      ${DUSTY}
      ${LIT}
      float hash(float n) { return fract(sin(n * 91.7) * 437.5); }
      void main() {
        vec3 way = normalize(vFrom - vEye);
        float deep = 2.8 + 1.4 * hash(vSeed);
        vec3 lo = vec3(-vSize.x, -vSize.y, -deep), hi = vec3(vSize.x, vSize.z, 0.0);
        vec3 far = max((lo - vFrom) / way, (hi - vFrom) / way);
        float t = min(min(far.x, far.y), far.z);
        vec3 p = vFrom + way * t, n;
        vec2 uv;
        if (t == far.z) { n = vec3(0.0, 0.0, 1.0); uv = p.xy; }
        else if (t == far.x) { n = vec3(-sign(way.x), 0.0, 0.0); uv = p.zy; }
        else { n = vec3(0.0, -sign(way.y), 0.0); uv = p.xz; }
        vec2 from = vec2(hash(vSeed + 1.0), hash(vSeed + 2.0)) * 7.0;
        float blur = log2(max(length(vEye) * 0.35, 1.0));
        vec3 c = textureLod(uMap, uv * 0.3 + from, blur).rgb;
        float spots = texture2D(uNoise, uv * 0.09 + from).r;
        // Pussen har falt av i flekker, og gulvet er fullt av støv og stein.
        c *= n.y > 0.5 ? vec3(0.75, 0.68, 0.6) : mix(vec3(0.62, 0.5, 0.42), vec3(1.05, 1.0, 0.94), smoothstep(0.38, 0.5, spots));
        // I noen rom er det en døråpning innerst.
        float door = 0.0;
        if (n.z > 0.5 && hash(vSeed + 3.0) > 0.45) {
          vec2 d = vec2(abs(p.x - (hash(vSeed + 4.0) - 0.5) * vSize.x) - 0.48, p.y + vSize.y - 2.05);
          door = smoothstep(0.03, -0.03, max(d.x, d.y));
        }
        // Mørkere inn mot hjørnene.
        vec3 gap = min(p - lo, hi - p);
        gap = mix(gap, vec3(9.0), abs(n));
        float corner = 0.45 + 0.55 * smoothstep(0.0, 0.9, min(gap.x, min(gap.y, gap.z + 0.4)));
        // Himmellyset kommer inn gjennom hullet og blir svakere innover.
        vec2 lit = litAt(vAt + vOut * 0.9);
        vec3 to = vec3(clamp(p.xy, -vHole, vHole), 0.0) - p;
        float away = dot(to, to);
        float sees = (0.35 + 0.65 * max(dot(n, to) / sqrt(away + 0.01), 0.0)) * 4.0 * vHole.x * vHole.y / (3.14 * away + 2.4);
        vec3 light = uSoft * lit.r * sees * 2.2 + uSoft * 0.1 + uSunny * 0.02 + uBolt * vec3(0.5, 0.6, 0.7) * sees;
        // Sola faller inn gjennom hullet og lager en flekk på veggen eller gulvet.
        if (vSun.z > 0.05) {
          vec2 s = abs((p + vSun * (-p.z / vSun.z)).xy) - vHole;
          float patch_ = smoothstep(0.09, -0.09, max(s.x, s.y));
          light += uSunny * lit.g * (patch_ * max(dot(n, vSun), 0.0) + 0.1 * sees);
        }
        c *= light * corner * 1.5 * (1.0 - 0.93 * door);
        // I noen få brenner det et lite bål.
        if (hash(vSeed + 5.0) > 0.94) {
          vec3 fire = vec3((hash(vSeed + 6.0) - 0.5) * vSize.x, 0.22 - vSize.y, -deep * 0.62), f = fire - p;
          float flick = 0.85 + 0.1 * sin(uTime * 5.1 + vSeed * 9.0) + 0.05 * sin(uTime * 8.3 + vSeed);
          c += (0.12 + 0.2 * spots) * corner * (1.0 - door) * vec3(1.0, 0.42, 0.13) * flick * (0.4 + 0.6 * max(dot(n, normalize(f)), 0.0)) * 2.2 / (0.5 + dot(f, f));
          vec3 off = fire - vFrom; off -= way * dot(off, way);
          c += vec3(1.6, 0.62, 0.16) * flick * exp(-dot(off * vec3(1.0, 0.7, 1.0), off) * 34.0);
        }
        // Filler av et gardin henger igjen i noen av hullene.
        if (hash(vSeed + 7.0) > 0.66) {
          vec2 q = vFrom.xy + way.xy / max(-way.z, 0.2) * 0.12;
          float side = hash(vSeed + 8.0) > 0.5 ? 1.0 : -1.0, down = (vHole.y - q.y) / (2.0 * vHole.y);
          q.x += 0.1 * down * down * sin(uTime * 1.6 + vSeed * 20.0 + down * 3.0);
          float torn = 0.5 + 0.22 * sin(q.x * 9.0 + vSeed) + 0.16 * sin(q.x * 23.0 + vSeed * 3.0) + 0.1 * sin(q.x * 51.0);
          float cloth = step(-0.05, down) * smoothstep(0.02, -0.02, down - 0.35 - 0.9 * torn * torn - 0.25 * hash(vSeed + 9.0)) * smoothstep(-0.02, 0.02, q.x * side - vHole.x * (0.05 + 0.5 * down + 0.1 * sin(q.y * 11.0 + vSeed)));
          float fold = 0.72 + 0.28 * sin(q.x * 30.0 + 2.0 * down);
          vec3 lin = mix(vec3(0.3, 0.25, 0.2), vec3(0.24, 0.1, 0.07), step(0.6, hash(vSeed + 10.0))) * fold;
          c = mix(c, lin * (uSoft * lit.r * 1.3 + uSunny * lit.g * max(vSun.z, 0.0) * 0.8), cloth);
        }
        gl_FragColor = vec4(tone(throughAir(c, vP)), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  return mesh;
}
