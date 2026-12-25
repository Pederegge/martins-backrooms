// Sjøen utenfor stranden og i stormen. De samme bølgene regnes ut her og i skjermkortet, så båten ligger riktig i vannet.
import * as THREE from 'three';
import { DUSTY, air } from './ruinlys.js';

export const LEVEL = -0.32;   // vannflaten, i meter
// Bølgene: retning (x, z), lengde i meter, høyde i full storm, og fart.
const WAVES = [[0.12, 0.99, 130, 4, 9], [0.25, 0.97, 46, 2.3, 6.4], [-0.62, 0.78, 27, 1.25, 5.2], [0.86, 0.5, 15, 0.55, 4.0], [-0.95, 0.3, 8.3, 0.24, 3.0]];

export const wild = { value: 0.07 };                     // 0.07 er rolig sjø, og 1 er full storm
export const boat = { value: new THREE.Vector4(0, 0, 0, 0) }; // x, z, og hvor mye sjøen er dempet rundt båten

// Tsunamien: z der den er høyest, høyden, og hvor lang bakken er på forsiden (høyere z) og på baksiden. Høyde 0 er ingen.
export const wall = { value: new THREE.Vector4(0, 0, 1, 1) };

const smooth = THREE.MathUtils.smoothstep;

// Den lengste bølgen er selve havet som løfter seg. Den tar båten og alt annet med seg, så den dempes bare halvparten så mye.
const LONG = 100;

// some er hvor mange av bølgene som skal være med, regnet fra den lengste.
export function heightAt(x, z, some = WAVES.length, time = air.uTime.value) {
  let [h, swell] = [0, 0];
  for (const [a, b, long, high, speed] of WAVES.slice(0, some)) {
    const s = 0.5 + 0.5 * Math.sin((a * x + b * z - speed * time) * (6.2832 / long));
    if (long > LONG) swell += high * (2 * s * s - 0.75);
    else h += high * (2 * s * s - 0.75);
  }
  const b = boat.value;
  // Rett rundt båten er bølgene lave. Da ser du fjellene av vann, men magen din slipper dem.
  const calm = b.z ? 0.2 + 0.8 * smooth(Math.hypot(x - b.x, (z - b.y) * 0.75), 5, 24) : 1;
  const w = wall.value;
  const t = w.y ? Math.min(1, z > w.x ? (z - w.x) / w.z : (w.x - z) / w.w) : 1;
  return LEVEL + (h * calm + swell * (0.5 + 0.5 * calm)) * wild.value + w.y * (0.5 + 0.5 * Math.cos(Math.PI * t));
}

export class Sea {
  constructor(noise) {
    const [rings, sides] = [54, 72];
    const position = [];
    const index = [];
    for (let j = 0; j <= rings; j++) for (let i = 0; i <= sides; i++) {
      const r = 0.6 * j + 260 * (j / rings) ** 3.2;
      const a = (i / sides) * Math.PI * 2;
      position.push(Math.cos(a) * r, 0, Math.sin(a) * r);
      if (j < rings && i < sides) { const k = j * (sides + 1) + i; index.push(k, k + 1, k + sides + 1, k + 1, k + sides + 2, k + sides + 1); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    g.setIndex(index);
    this.uniforms = { ...air, uNoise: noise, uWild: wild, uBoat: boat, uWall: wall, uAt: { value: new THREE.Vector2() } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, side: THREE.DoubleSide,
      vertexShader: /* glsl */`
        uniform float uTime, uWild; uniform vec4 uBoat, uWall; uniform vec2 uAt; varying vec3 vP; varying vec2 vSlope; varying float vCrest, vWall;
        void main() {
          vec2 p = position.xz + uAt; float h = 0.0, all = 0.0; vec2 slope = vec2(0.0);
          float away = length(position.xz);
          float calm = uBoat.z > 0.0 ? 0.2 + 0.8 * smoothstep(5.0, 24.0, length((p - uBoat.xy) * vec2(1.0, 0.75))) : 1.0;
          ${WAVES.map(([a, b, long, high, speed]) => `{
            float k = ${(6.2832 / long).toFixed(5)}, f = (${a.toFixed(3)} * p.x + ${b.toFixed(3)} * p.y - ${speed.toFixed(2)} * uTime) * k, s = 0.5 + 0.5 * sin(f);
            float lift = ${long > LONG ? '0.5 + 0.5 * calm' : 'calm'};
            float fine = 1.0 - smoothstep(${(long * 2.2).toFixed(1)}, ${(long * 5).toFixed(1)}, away);
            h += ${high.toFixed(3)} * (2.0 * s * s - 0.75) * fine * lift; all += ${high.toFixed(3)} * (2.0 * s * s - 0.75) * fine * ${long > LONG ? '0.4' : '1.0'};
            slope += lift * vec2(${a.toFixed(3)}, ${b.toFixed(3)}) * ${high.toFixed(3)} * 2.0 * s * cos(f) * k * fine;
          }`).join('\n')}
          vCrest = all * uWild; vSlope = slope * uWild;
          float side = p.y > uWall.x ? uWall.z : -uWall.w, along = min((p.y - uWall.x) / side, 1.0);
          vWall = uWall.y > 0.0 ? 0.5 + 0.5 * cos(3.14159 * along) : 0.0;
          vSlope.y -= uWall.y * 1.5708 / side * sin(3.14159 * along);
          vP = vec3(p.x, ${LEVEL.toFixed(2)} + h * uWild + uWall.y * vWall, p.y);
          gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
        }`,
      fragmentShader: /* glsl */`
        uniform sampler2D uNoise; uniform float uWild; uniform vec4 uBoat, uWall; varying vec3 vP; varying vec2 vSlope; varying float vCrest, vWall;
        ${DUSTY}
        void main() {
          // Det skal ikke være vann inne i båten.
          vec2 inside = abs(vP.xz - uBoat.xy + vec2(0.0, 0.1));
          if (uBoat.z > 0.0 && inside.y < 2.5 && inside.x < 0.86 * sqrt(max(0.0, 1.0 - pow(max(0.0, uBoat.y - vP.z) / 2.9, 2.4)))) discard;
          vec2 p = vP.xz; float d = distance(vP, cameraPosition);
          vec2 a = texture2D(uNoise, p * 0.11 + uTime * vec2(0.03, 0.045)).rg - 0.5, b = texture2D(uNoise, p * 0.037 - uTime * vec2(0.013, 0.02)).rg - 0.5;
          vec2 ripple = (a * 0.9 + b * 1.1) * (0.35 + 0.75 * uWild) / (1.0 + d * 0.02);
          vec3 n = normalize(vec3(-vSlope.x - ripple.x, 1.0, -vSlope.y - ripple.y));
          vec3 v = normalize(cameraPosition - vP);
          float f = 0.03 + 0.97 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
          vec3 r = reflect(-v, n); r.y = abs(r.y) + 0.04;
          vec3 light = uSoft + uSunny * 0.35 + uBolt * 0.6;
          // Vannet er tykt og mørkt, og litt grønnere der lyset går gjennom toppen av bølgen.
          vec3 c = light * mix(vec3(0.05, 0.075, 0.085), vec3(0.12, 0.26, 0.25), smoothstep(0.2, 2.6, vCrest) * 0.8 * (1.0 - 0.7 * vWall));
          c = mix(c, airAt(normalize(r)), f * 0.85);
          c += uSunny * pow(max(dot(r, uWay), 0.0), 60.0) * 0.8;
          float foam = texture2D(uNoise, p * 0.19 + uTime * 0.015).r * 0.6 + texture2D(uNoise, p * 0.53 - uTime * 0.02).g * 0.4;
          float edge = smoothstep(1.5, 3.6, vCrest) * 0.55 + 0.1 * uWild;
          // Skum langs stranden og rundt båten.
          edge += smoothstep(8.4, 12.2, p.y) * step(uBoat.z, 0.5) * (0.6 + 0.3 * sin(uTime * 0.9 + p.x * 0.2));
          // Kammen på tsunamien er hvit, og skummet renner i striper ned forsiden.
          if (uWall.y > 0.0) {
            float run = texture2D(uNoise, vec2(p.x * 0.09, (p.y - uWall.x) * 0.007 - uTime * 0.035)).r * 0.65 + texture2D(uNoise, vec2(p.x * 0.31, (p.y - uWall.x) * 0.02 - uTime * 0.07)).g * 0.35;
            edge += smoothstep(0.88, 1.0, vWall) * 0.9 + smoothstep(0.46, 0.66, run) * smoothstep(0.05, 0.5, vWall) * 0.75;
            c *= 0.55 + 0.75 * smoothstep(0.3, 0.6, run);
            c += light * vec3(0.012, 0.05, 0.048) * smoothstep(0.55, 1.0, vWall);
          }
          float hull = length((p - uBoat.xy) * vec2(1.0, 0.48));
          edge += uBoat.z * uBoat.w * smoothstep(2.6, 1.0, hull) * 0.7;
          c = mix(c, light * (0.55 + 0.6 * foam), smoothstep(0.24, 0.62, foam * 0.55 + edge * 0.5 - 0.1) * 0.8);
          float shore = 1.0 - smoothstep(10.5, 12.4, p.y) * step(uBoat.z, 0.5);
          gl_FragColor = vec4(tone(throughAir(c, vP)), mix(0.35, 0.985, shore));
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
  }

  update(x, z) { this.uniforms.uAt.value.set(Math.round(x / 2) * 2, Math.round(z / 2) * 2); }
}
