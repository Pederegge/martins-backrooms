// Vannet og lyset rundt blekkspruten i stormen: sjøen renner av armene og haka i forheng, øynene har et skinn i regnet, og foten står i en sky av sprut.
// To tegnekall til sammen. Skummet og lyset nede i vannet regnes ut i sjøen selv, se beast i sjo.js.
import * as THREE from 'three';
import { DUSTY, air } from './ruinlys.js';
import { shared } from './flater.js';
import { FOAM } from './bolger.js';
import { beast } from './sjo.js';
import { ARMS } from '../monstre/blekksprut.js';

const FALLS = [0.2, 0.34, 0.48, 0.62, 0.76]; // så langt ute på armen det renner, fra 0 til 1
const CHIN = 3;                               // og så mange forheng under haka
const MANY = ARMS * FALLS.length + CHIN;
const v = new THREE.Vector3();

function quads(count, more) {
  const g = new THREE.InstancedBufferGeometry();
  const plane = new THREE.PlaneGeometry(1, 1);
  g.index = plane.index;
  g.setAttribute('position', plane.attributes.position);
  for (const [name, size] of Object.entries(more)) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(count * size), size));
  g.instanceCount = count;
  return g;
}

export class Drench {
  constructor(group, kraken, big) {
    Object.assign(this, { kraken, big, due: 0 });
    // Et forheng henger fra toppen sin. at er toppen og bredden, og how er lengden, hvor tett det er, og et tilfeldig tall.
    this.falls = new THREE.Mesh(quads(MANY, { at: 4, how: 3 }), new THREE.ShaderMaterial({
      uniforms: { ...air, ...FOAM }, transparent: true, depthWrite: false,
      vertexShader: /* glsl */`
        attribute vec4 at; attribute vec3 how; varying vec2 vAt; varying vec2 vHow; varying vec3 vP;
        void main() {
          float t = 0.5 - position.y;
          vec3 away = at.xyz - cameraPosition, side = normalize(vec3(-away.z, 0.0, away.x));
          // Vinden tar det mer og mer jo lenger ned det kommer, og det sprer seg.
          vP = at.xyz + side * position.x * at.w * (0.75 + 0.9 * t) + vec3(3.4, 0.0, 5.0) * t * t * how.x * 0.05 - vec3(0.0, how.x * t, 0.0);
          vP -= normalize(away) * at.w * 0.35;
          vAt = vec2(position.x * 2.0, t); vHow = how.yz;
          gl_Position = how.y > 0.01 ? projectionMatrix * viewMatrix * vec4(vP, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
        }`,
      fragmentShader: /* glsl */`
        uniform sampler2D uFoam; varying vec2 vAt; varying vec2 vHow; varying vec3 vP;
        ${DUSTY}
        void main() {
          float fall = sqrt(vAt.y + 0.02);
          float a = texture2D(uFoam, vec2(vAt.x * 0.34 + vHow.y, fall * 0.55 - uTime * 0.34)).r, fine = texture2D(uFoam, vec2(vAt.x * 0.8 + vHow.y * 3.0, fall * 0.9 - uTime * 0.6)).r;
          float thick = smoothstep(0.32 + 0.3 * vAt.y, 0.75, a * 0.6 + fine * 0.5) * smoothstep(1.0, 0.45, abs(vAt.x)) * smoothstep(0.0, 0.22, vAt.y + 0.16 * (a - 0.5) - 0.12 * vAt.x * vAt.x) * smoothstep(1.0, 0.5, vAt.y);
          vec3 c = uSoft * 2.2 + uSunny * (0.75 + 0.5 * a) + uBolt * 0.6 + vec3(0.015, 0.06, 0.055) * exp(-max(vP.y, 0.0) * 0.03);
          gl_FragColor = vec4(tone(c), thick * vHow.x);
          #include <colorspace_fragment>
        }`,
    }));
    // Skinnet rundt øynene, som i tåke og regn.
    this.halo = new THREE.Mesh(quads(2, { at: 4 }), new THREE.ShaderMaterial({
      uniforms: { ...air, uNoise: shared.uNoise, uMuch: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */`
        attribute vec4 at; varying vec2 vAt;
        void main() {
          vec3 view = normalize(at.xyz - cameraPosition), side = normalize(vec3(-view.z, 0.0, view.x)), up = cross(side, view);
          vAt = position.xy * 2.0;
          vec3 p = at.xyz - view * at.w * 0.95 + (side * position.x * 1.5 + up * position.y) * at.w;
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */`
        uniform sampler2D uNoise; uniform float uTime, uMuch, uDim; varying vec2 vAt;
        void main() {
          float r = length(vAt), n = texture2D(uNoise, vAt * 0.18 + vec2(uTime * 0.03, uTime * 0.11)).r;
          float glow = pow(max(1.0 - r, 0.0), 2.4) * (0.6 + 0.8 * n) + 0.5 * exp(-abs(vAt.y) * 26.0) * pow(max(1.0 - abs(vAt.x), 0.0), 2.0);
          gl_FragColor = vec4(vec3(0.80, 0.48, 0.12) * glow * uMuch * uDim, 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    for (const [m, order] of [[this.falls, 3], [this.halo, 6]]) { m.frustumCulled = false; m.renderOrder = order; group.add(m); }
    this.wet = new Float32Array(ARMS);
    this.high = new Float32Array(ARMS);
    this.hide();
  }

  hide() { this.falls.visible = this.halo.visible = false; beast.value.z = 0; this.wet.fill(0); }

  // up er hvor mye av den som er oppe av vannet. En arm som nettopp har vært nede i sjøen, drypper mest.
  update(delta, { body, up, arms, limbs, spray, time }) {
    const { kraken, big } = this;
    beast.value.set(body.x, body.z, up, 4.6 * big);
    this.falls.visible = up > 0.05;
    this.halo.visible = up > 0.3;
    const { at, how } = this.falls.geometry.attributes;
    let k = 0;
    const hang = (x, y, z, wide, long, much, seed) => { at.setXYZW(k, x, y, z, wide); how.setXYZ(k++, Math.min(long, Math.max(y + 1, 0.1)), much, seed); };
    arms.forEach((arm, i) => {
      const lift = delta ? (arm.tip.y - this.high[i]) / delta : 0;
      this.high[i] = arm.tip.y;
      const goal = arm.tip.y < 4 ? 1 : Math.min(1, 0.42 + Math.max(0, lift) * 0.03);
      this.wet[i] += (goal - this.wet[i]) * Math.min(1, delta * (goal > this.wet[i] ? 5 : 0.35));
      FALLS.forEach((t, n) => {
        kraken.spot(i, t, v);
        const there = limbs[i] || t < 0.5;
        hang(v.x, v.y - 0.5 * big * (1 - t), v.z, big * (2.7 - 1.7 * t), big * (4.5 + 2.5 * ((i * 3 + n * 5) % 4) / 3), there && v.y > 3 ? up * this.wet[i] * 0.8 : 0, i * 0.37 + n * 0.21);
      });
    });
    const { head } = kraken;
    for (let i = 0; i < CHIN; i++) hang(head.x + (i - 1) * 1.7 * big, head.y - 1.2 * big, head.z + 2.6 * big, 1.5 * big, 6 * big, up * 0.5, 5 + i * 0.4);
    at.needsUpdate = how.needsUpdate = true;
    // Øynene er i figurens egne mål.
    const eyes = this.halo.geometry.attributes.at;
    kraken.root.updateMatrixWorld();
    kraken.eyes.forEach((e, i) => { v.copy(e).applyMatrix4(kraken.root.matrixWorld); eyes.setXYZW(i, v.x, v.y, v.z, 5.2 * big); });
    eyes.needsUpdate = true;
    this.halo.material.uniforms.uMuch.value = up * (0.05 + 0.01 * Math.sin(time * 1.7));
    // Sjøen slår mot kroppen og står opp som hvit røyk rundt foten.
    this.due -= delta;
    if (this.due < 0 && up > 0.4) {
      this.due = 0.13;
      const w = (Math.random() - 0.5) * 2.6;
      const r = (2.2 + 1.6 * Math.random()) * big;
      spray.puff(body.x + Math.sin(w) * r, 2, body.z + Math.cos(w) * r, (2 + 1.6 * Math.random()) * big, 2.2 + Math.random(), 2, 3 + 5 * Math.random(), 1);
    }
  }

  dispose() { this.hide(); for (const m of [this.falls, this.halo]) { m.geometry.dispose(); m.material.dispose(); m.removeFromParent(); } }
}
