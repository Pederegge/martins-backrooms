// Romvesenet utenfor vinduet i nødpoden. Det slår og klorer på ruta mens du prøver å starte, og ruta sprekker mer og mer.
// Den ryker aldri helt. Cockpiten rister ikke heller, for det gjør folk kvalme i brillene. Kontrollerne rister i stedet.
import * as THREE from 'three';
import { Figure, loadFigure } from './figur.js';
import { layArm } from './kjemper.js';
import { Fright } from './stemme.js';

const JOINTS = 10;
const HAND = 0.42;       // hvor stor armen er
const FACE = 1.35;       // og ansiktet
const SMASH = 0.11;      // sekunder fra hånden er løftet til den treffer
const CRACKS = 7;

const smooth = THREE.MathUtils.smoothstep;
const mix = THREE.MathUtils.lerp;
const DARK = { at: () => [0.05, 0.06, 0.07, 0, 0, 0, 0, 0, 0, 0] }; // ute i hangaren er det nesten ikke lys

// Kalles på forhånd, så det ikke hakker når scenen begynner.
export const loadWindowAttack = () => Promise.all(['./figurer/romvesen.glb', './figurer/romvesen-arm.glb'].map(loadFigure));

function crackedGlass(width, height) {
  const at = Array.from({ length: CRACKS }, () => new THREE.Vector3(0, 0, 0)); // x, y og hvor stor sprekken er
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.ShaderMaterial({
    uniforms: { uCracks: { value: at }, uSize: { value: new THREE.Vector2(width, height) } },
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 uCracks[${CRACKS}]; varying vec2 vAt;
      float rand(float n) { return fract(sin(n * 91.7) * 43758.5); }
      void main() {
        float line = 0.0;
        for (int i = 0; i < ${CRACKS}; i++) {
          vec3 k = uCracks[i];
          if (k.z <= 0.0) continue;
          vec2 p = vAt - k.xy;
          float r = length(p);
          float seed = float(i) * 13.0;
          float a = atan(p.y, p.x) / 6.2831853 + 0.5;
          // Stråler ut fra slaget, og ringer imellom, begge litt skjeve.
          float spokes = 13.0;
          float bent = a * spokes + 0.55 * abs(fract(r * 5.0 + rand(floor(a * 13.0) + seed)) - 0.5) + 0.25 * abs(fract(r * 17.0 + seed) - 0.5);
          float cell = floor(bent);
          float reach = k.z * (0.45 + 0.55 * rand(mod(cell, spokes) + seed));
          float near = abs(fract(bent) - 0.5) / spokes * 6.28 * r;
          line += smoothstep(0.0032, 0.0006, near) * smoothstep(reach, reach * 0.7, r);
          float ring = r / k.z * 4.0 + 0.5 * rand(cell + seed) + 0.7 * (fract(bent) - 0.5) * (rand(cell * 3.0 + seed) - 0.5);
          line += smoothstep(0.004, 0.001, abs(fract(ring) - 0.5) * k.z / 4.0) * step(0.45, rand(floor(ring) * 7.0 + cell + seed)) * smoothstep(k.z * 0.8, k.z * 0.3, r) * 0.7;
          line += smoothstep(0.035, 0.0, r) * 0.8;
        }
        line = min(1.0, line);
        if (line < 0.02) discard;
        gl_FragColor = vec4(vec3(0.62, 0.72, 0.76), line * 0.75);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.visible = false;
  return { mesh, at };
}

export class WindowAttack {
  // group er midt i ruta. Pluss Z er inn mot deg, og romvesenet er på den andre siden.
  // onHit(hardt) kalles for hvert slag, så cockpiten kan blinke og kontrollerne riste.
  constructor(group, context, { width = 1.6, height = 0.8, onHit = () => {} } = {}) {
    Object.assign(this, { group, width, height, onHit });
    this.fright = new Fright(context);
    this.glass = crackedGlass(width, height);
    group.add(this.glass.mesh);
    this.time = 0;
    this.hits = 0;
    this.arms = [];
    this.there = 0;
    loadWindowAttack().then(([face, arm]) => { if (!this.gone) this.build(face, arm); });
  }

  build(face, arm) {
    this.face = new Figure(face, DARK, { own: true, wet: 1.4 });
    this.group.add(this.face.root);
    this.arms = [-1, 1].map((side) => {
      const figure = new Figure(arm, DARK, { own: true, wet: 1.4 });
      figure.spot = new THREE.Vector3();
      this.group.add(figure.root);
      const joints = Array.from({ length: JOINTS }, (_, i) => figure.bones[`Ledd${i}`]);
      for (const j of joints) j.matrixAutoUpdate = j.matrixWorldAutoUpdate = false;
      const claws = Object.values(figure.bones).filter((o) => o.name.startsWith('Klo'));
      return { side, figure, joints, claws, straight: claws.map((c) => c.quaternion.clone()), clock: side < 0 ? 0.9 : 0, hand: new THREE.Vector3(side * 2, 0.6, -2.5), target: this.pick(side) };
    });
  }

  pick(side) { return new THREE.Vector3(side * this.width * (0.08 + 0.3 * Math.random()), this.height * (Math.random() * 0.45 - 0.02), 0); }

  // anger går fra 0 til 1 og styrer hvor fort slagene kommer. head er øynene dine i rommet.
  update(delta, anger, head) {
    this.time += delta;
    if (!this.face) return;
    this.there = Math.min(1, this.there + delta / 2.2);
    const { root } = this.face;
    const up = smooth(this.there, 0, 1);
    const push = Math.max(0, ...this.arms.map((o) => o.press ?? 0));
    // Ansiktet kommer opp foran ruta, og helt inntil når det slår.
    root.scale.setScalar(FACE);
    root.rotation.set(0.05, 0, 0.07 * Math.sin(this.time * 0.8));
    root.position.set(0, 0, 0);
    this.face.play('Stå', { speed: 1 + anger * 1.5 });
    this.face.uniforms.uTorch.value = 2.2;
    this.face.uniforms.uUnder.value = 0.6;
    this.face.update(delta, head);
    root.updateWorldMatrix(true, true);
    const mouth = this.group.worldToLocal((this.face.bones.Munn ?? this.face.bones.Hode).getWorldPosition(new THREE.Vector3()));
    root.position.set(0.12 * Math.sin(this.time * 0.6) - mouth.x, mix(-2.6, -0.16, up) - mouth.y, -0.85 + 0.3 * push - mouth.z);
    for (const arm of this.arms) this.swing(delta, arm, anger, up);
  }

  swing(delta, arm, anger, up) {
    const { side, hand, target, joints, figure, claws } = arm;
    const wind = mix(1.5, 0.75, anger);
    const hold = 0.55;
    arm.clock += this.there < 1 ? 0 : delta;
    const t = arm.clock;
    const back = new THREE.Vector3(side * 1.1 + target.x * 0.4, 0.75 + target.y, -1.5);
    let curl = 0.1;
    arm.press = 0;
    if (t < wind) hand.lerp(back.setY(back.y - 3 * (1 - up)), 1 - Math.exp(-delta * 5));
    else if (t < wind + SMASH) hand.lerpVectors(back, target, ((t - wind) / SMASH) ** 2);
    else if (t < wind + SMASH + hold) {
      if (!arm.hit) {
        arm.hit = true;
        this.smash(target, anger);
      }
      const k = (t - wind - SMASH) / hold;
      arm.press = 1 - k;
      hand.copy(target);
      hand.y -= 0.22 * k * k; // klørne sklir nedover glasset
      curl = 0.45;
    } else {
      arm.clock = 0;
      arm.hit = false;
      target.copy(this.pick(side));
    }
    arm.curl = mix(arm.curl ?? 0, curl, Math.min(1, delta * 14));
    claws.forEach((c, i) => c.quaternion.copy(arm.straight[i]).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), arm.curl * 0.8)));
    const from = new THREE.Vector3(side * 1.9, 0.2 - 3 * (1 - up), -3.4);
    const high = new THREE.Vector3(side * 2.1, 1.5 - 3 * (1 - up), -2.2);
    const near = new THREE.Vector3(hand.x + side * 0.25, hand.y + 0.35, hand.z - 0.95);
    // Håndflaten ligger mot glasset, så selve hånden stopper litt utenfor.
    const end = hand.clone().setZ(hand.z - 0.12);
    this.group.updateWorldMatrix(true, false);
    layArm(joints, (k, out) => {
      const s = 1 - k;
      out.set(0, 0, 0).addScaledVector(from, s * s * s).addScaledVector(high, 3 * s * s * k).addScaledVector(near, 3 * s * k * k).addScaledVector(end, k * k * k);
      return this.group.localToWorld(out);
    }, HAND);
    for (const c of claws) c.updateMatrixWorld(true);
    figure.spot.copy(this.group.localToWorld(end));
    figure.uniforms.uTorch.value = 1.9;
    figure.update(0, figure.spot);
  }

  smash(target, anger) {
    const crack = this.glass.at[this.hits % CRACKS];
    this.glass.mesh.visible = true;
    crack.set(target.x, target.y, Math.min(0.55, 0.16 + 0.05 * this.hits + 0.12 * Math.random()));
    this.hits++;
    this.fright.play('dunk', 0.9);
    this.fright.play('knas', 0.7, target.x, 1.5);
    if (this.hits % 3 === 0) this.fright.play('negler', 0.5, -target.x);
    if (this.hits % 4 === 1) this.fright.play('uhyre', 0.8, 0, 1.2);
    this.onHit(0.6 + 0.4 * anger);
  }

  // Poden drar. Hendene slipper taket.
  stop() {
    this.gone = true;
    this.fright.hush();
    this.face?.dispose();
    this.face?.root.removeFromParent();
    for (const { figure } of this.arms) { figure.dispose(); figure.root.removeFromParent(); }
    this.arms = [];
    this.face = null;
  }
}
