// Siktet på skjermen når du kaster kokosnøtter: en ring der nøtta lander, og en svak bue av prikker dit.
// Ringen er åpen når du bommer. Treffer du en blink, blir den gul og hel, så det ses på formen også. I brillene er det ikke noe sikte.
import * as THREE from 'three';

const FALL = 9;      // det samme som i kast.js
const DOTS = 24;
const FIRST = 0.35;  // så mange meter ut begynner prikkene, så de ikke dekker nøtta du holder

const at = new THREE.Vector3();
const was = new THREE.Vector3();

const along = (from, speed, t, fall = FALL) => at.copy(speed).multiplyScalar(t).add(from).setY(from.y + speed.y * t - 0.5 * fall * t * t);

// Hvor et kast stopper: der det er etter seconds, eller i det første det møter på veien. Med fall 0 er det blikket som følges.
export function landing(from, speed, stops, seconds, fall = FALL) {
  was.copy(from);
  for (let t = 0.02; t < seconds; t += 0.02) {
    const hit = stops(was, along(from, speed, t, fall));
    if (hit) return { at: hit.clone(), time: t, free: false };
    was.copy(at);
  }
  return { at: along(from, speed, seconds, fall).clone(), time: seconds, free: true };
}

export class NutSight {
  constructor(group) {
    this.uniforms = { uOn: { value: 0 }, uSure: { value: 0 } };
    const flat = { uniforms: this.uniforms, transparent: true, depthWrite: false, depthTest: false };
    this.ring = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      ...flat,
      vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uOn, uSure; varying vec2 vAt;
        float line(float d, float w) { return smoothstep(w + 0.05, w, abs(d)); }
        void main() {
          float r = length(vAt), w = atan(vAt.y, vAt.x) / 6.2832;
          float gaps = max(uSure, smoothstep(0.05, 0.075, abs(fract(w * 4.0) - 0.5)));
          float dot = 0.11 + 0.05 * uSure, thick = 0.05 + 0.04 * uSure;
          float shape = max(smoothstep(dot + 0.05, dot, r), line(r - 0.74, thick) * gaps);
          float edge = max(smoothstep(dot + 0.14, dot + 0.05, r), line(r - 0.74, thick + 0.07) * gaps); // mørk kant, så den ses mot lys himmel
          vec3 c = mix(vec3(1.0, 0.95, 0.84), vec3(1.0, 0.66, 0.06), uSure);
          gl_FragColor = vec4(mix(vec3(0.06, 0.03, 0.01), c, shape), max(shape * 0.95, edge * 0.55) * uOn);
          #include <colorspace_fragment>
        }`,
    }));
    this.dots = new THREE.Points(new THREE.BufferGeometry(), new THREE.ShaderMaterial({
      ...flat,
      vertexShader: `attribute float aPart; varying float vPart; void main() { vPart = aPart;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = mix(9.0, 4.5, aPart) * projectionMatrix[1][1] * 0.75; }`,
      fragmentShader: `uniform float uOn, uSure; varying float vPart; void main() {
        float r = length(gl_PointCoord - 0.5) * 2.0;
        vec3 c = mix(vec3(1.0, 0.95, 0.84), vec3(1.0, 0.70, 0.12), uSure);
        gl_FragColor = vec4(mix(vec3(0.06, 0.03, 0.01), c, smoothstep(0.8, 0.55, r)), smoothstep(1.0, 0.75, r) * smoothstep(-0.1, 0.15, vPart) * mix(0.42, 0.7, uSure) * uOn);
        #include <colorspace_fragment>
      }`,
    }));
    const { geometry } = this.dots;
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DOTS * 3), 3));
    geometry.setAttribute('aPart', new THREE.BufferAttribute(Float32Array.from({ length: DOTS }, (_, i) => i / (DOTS - 1)), 1));
    this.at = new THREE.Vector3();
    for (const [o, order] of [[this.dots, 17], [this.ring, 18]]) { o.frustumCulled = false; o.visible = false; o.renderOrder = order; group.add(o); }
  }

  // from og speed er kastet slik det blir om du klikker nå, og end er det landing() svarte. sure er om det treffer en blink.
  update(delta, on, from, speed, end, sure, camera) {
    const { uOn, uSure } = this.uniforms;
    uOn.value = on ? Math.min(1, uOn.value + delta * 5) : 0;
    this.ring.visible = this.dots.visible = on;
    if (!on) return;
    const fresh = uOn.value < 0.25;
    uSure.value += ((sure ? 1 : 0) - uSure.value) * (fresh ? 1 : Math.min(1, delta * 20));
    this.at.lerp(end.at, fresh ? 1 : Math.min(1, delta * 26)); // glir over på blinken, den hopper ikke
    this.ring.position.copy(this.at);
    this.ring.quaternion.copy(camera.quaternion);
    this.ring.scale.setScalar(0.034 * Math.max(1.5, at.setFromMatrixPosition(camera.matrixWorld).distanceTo(this.at)));
    const spots = this.dots.geometry.attributes.position;
    const near = Math.min(FIRST / speed.length(), 0.5 * end.time);
    // Tettest nær deg, for der ser buen lengst ut.
    for (let i = 0; i < DOTS; i++) spots.setXYZ(i, ...along(from, speed, THREE.MathUtils.lerp(near, 0.95 * end.time, (i / (DOTS - 1)) ** 2.4)).toArray());
    spots.needsUpdate = true;
  }

  dispose() { for (const o of [this.ring, this.dots]) { o.removeFromParent(); o.geometry.dispose(); o.material.dispose(); } }
}
