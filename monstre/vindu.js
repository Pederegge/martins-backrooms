// Et av de enorme romvesenene har fått tak i nødpoden. Ansiktet er større enn ruta. Den ene hånden holder fast i poden,
// den andre slår på ruta mens du prøver å starte, og ruta sprekker mer og mer. Når poden drar, mister det taket og blir slynget av.
// Den ryker aldri helt. Cockpiten rister ikke heller, for det gjør folk kvalme i brillene. Kontrollerne rister i stedet.
import { formOf } from './livsform.js';
import * as THREE from 'three';
import { Figure, loadFigure } from './figur.js';
import { gape } from './gap.js';
import { layArm } from './kjemper.js';
import { Fright } from './stemme.js';

const JOINTS = 10;
const HAND = 0.85;       // hvor stor armen er
const FACE = 3.7;        // og ansiktet
const AWAY = 2.1;        // så langt utenfor ruta er munnen
const MOUTH = -0.34;     // og så høyt. Under er nesa på flyet, og den ligger romvesenet over
const SLIP = 1.1;        // sekunder fingrene sklir når poden drar
const THROWN = 2.6;      // og så lenge faller det bakover etterpå
const SMASH = 0.16;      // sekunder fra hånden er løftet til den treffer
const CRACKS = 7;
// Armene: hold er der på ruta hånden klorer seg fast, i deler av bredden og høyden. Den uten slår. late er hvor sint det må være før den kommer.
const ARMS = [{ side: -1, hold: [-0.34, 0.1] }, { side: 1 }, { side: -1, hold: [-0.17, 0.4], late: 0.3 }, { side: 1, hold: [0.38, 0.3], late: 0.55 }];
const CLOSER = 0.5;      // så mye nærmere ruta presser ansiktet seg når det er på det sinteste
const BIGGER = 1.28;     // og så mye større er det da

const [turn, lean] = [new THREE.Quaternion(), new THREE.Euler()];
const ASIDE = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -1.75);
const BEHIND = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 1.3).multiply(ASIDE);
const smooth = THREE.MathUtils.smoothstep;
const mix = THREE.MathUtils.lerp;
const DARK = { at: () => [0.05, 0.06, 0.07, 0, 0, 0, 0, 0, 0, 0] }; // ute i hangaren er det nesten ikke lys

// Kalles på forhånd, så det ikke hakker når scenen begynner.
export const loadWindowAttack = () => Promise.all(['./figurer/romvesen-2.glb', './figurer/romvesen-arm.glb'].map(loadFigure));

export function crackedGlass(width, height) {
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
    this.face = new Figure(face, DARK, { own: true, wet: 1.4, form: formOf('romvesen') });
    this.face.root.visible = false; // til den er på plass første gang
    this.group.add(this.face.root);
    this.arms = ARMS.map(({ side, hold = null, late = 0 }) => {
      const figure = new Figure(arm, DARK, { own: true, wet: 1.4, form: formOf('romvesen') });
      figure.spot = new THREE.Vector3();
      this.group.add(figure.root);
      const joints = Array.from({ length: JOINTS }, (_, i) => figure.bones[`Ledd${i}`]);
      for (const j of joints) j.matrixAutoUpdate = j.matrixWorldAutoUpdate = false;
      const claws = Object.values(figure.bones).filter((o) => o.name.startsWith('Klo'));
      return { side, hold, late, up: late ? 0 : 1, figure, joints, claws, straight: claws.map((c) => c.quaternion.clone()), clock: side < 0 ? 0.9 : 0, hand: new THREE.Vector3(side * 2, 0.6, -2.5), target: this.pick(side) };
    });
  }

  pick(side) { return new THREE.Vector3(side * this.width * (0.08 + 0.3 * Math.random()), this.height * (Math.random() * 0.45 - 0.02), 0); }

  // Poden drar. Fingrene sklir nedover glasset, og så blir det slynget av. gone er true når det er borte.
  letGo() {
    if (this.loose !== undefined) return;
    this.loose = 0;
    this.fright.play('negler', 0.8);
    this.fright.play('uhyre', 0.9, 0, 0.7);
  }

  // anger går fra 0 til 1 og styrer hvor fort slagene kommer. head er øynene dine i rommet.
  update(delta, anger, head) {
    this.time += delta;
    if (this.loose !== undefined) this.loose += delta;
    if (this.loose > SLIP + THROWN) this.vanish();
    if (!this.face) { if (this.loose > 0) this.vanish(); return; }
    this.there = Math.min(1, this.there + delta / 2.8);
    const { root } = this.face;
    const up = smooth(this.there, 0, 1);
    const slip = smooth(this.loose ?? 0, 0, SLIP);
    const fall = Math.max(0, (this.loose ?? 0) - SLIP); // sekunder siden taket røk
    const push = Math.max(0, ...this.arms.map((o) => o.press ?? 0));
    // Ansiktet stiger opp foran ruta, tungt og sakte, og ser fra side til side etter deg.
    this.close = (this.close ?? 0) + (smooth(anger, 0.25, 1) - (this.close ?? 0)) * Math.min(1, delta * 1.2); // jo nærmere dere er å slippe unna, jo mer dekker det
    const { close } = this;
    root.scale.setScalar(FACE * mix(1, BIGGER, close));
    turn.setFromEuler(lean.set(0.08 - 0.12 * slip, 0.10 * Math.sin(this.time * 0.37), 0.05 * Math.sin(this.time * 0.5)));
    // Vinden tar det: kroppen slår ut til siden og så bakover, over kalesjen og forbi deg.
    turn.slerp(ASIDE, smooth(fall, 0, 0.9)).slerp(BEHIND, smooth(fall, 0.5, 1.6));
    root.quaternion.copy(turn);
    root.position.set(0, 0, 0);
    this.face.play('Stå', { speed: 0.5 + anger * 0.5 });
    this.face.uniforms.uTorch.value = 2.6;
    this.face.uniforms.uUnder.value = 0.6;
    this.face.update(delta, head);
    gape(this.face, Math.min(1, 0.25 + 0.6 * push + 0.5 * slip)); // det gaper mot deg når det slår
    this.face.uniforms.uHazeMix.value = 0; // tåka hører til banen du kom fra
    root.visible = true;
    root.updateWorldMatrix(true, true);
    const mouth = this.group.worldToLocal((this.face.bones.Munn ?? this.face.bones.Hode).getWorldPosition(new THREE.Vector3()));
    const at = this.at = new THREE.Vector3(0.22 * Math.sin(this.time * 0.37) * (1 - slip), mix(-6, MOUTH - 0.12 * close, up) - 0.1 * slip, -AWAY + CLOSER * close + 0.25 * push - 0.3 * slip);
    at.x -= 1.9 * smooth(fall, 0, 0.9);
    at.y += 2.7 * smooth(fall, 0, 0.9);
    at.z += 6 * Math.max(0, fall - 0.35) ** 2 - 0.5 * smooth(fall, 0, 0.5);
    root.position.copy(at).sub(mouth);
    for (const arm of this.arms) {
      if (arm.late) arm.up += ((anger > arm.late ? 1 : 0) - arm.up) * Math.min(1, delta * 2.2);
      this.swing(delta, arm, anger, up * arm.up, slip, fall);
    }
  }

  swing(delta, arm, anger, up, slip, fall) {
    const { side, hold: at, hand, target, joints, figure, claws } = arm;
    const wind = mix(2.6, 1.3, anger);
    const hold = 0.7;
    arm.press = 0;
    let curl = 0.1;
    figure.root.visible = up > 0.01;
    if (at) {
      // Denne hånden klorer seg fast i poden og flytter litt på grepet.
      const grip = new THREE.Vector3(this.width * at[0] + 0.03 * Math.sin(this.time * 0.9 + 9 * at[1]), this.height * at[1] + 0.02 * Math.sin(this.time * 1.3 + 9 * at[0]) - 5 * (1 - up), 0);
      hand.lerp(grip, 1 - Math.exp(-delta * 6));
      curl = 0.55 + 0.12 * Math.sin(this.time * 2.1);
    } else {
      arm.clock += this.there < 1 || slip > 0 ? 0 : delta;
      const t = arm.clock;
      const ready = new THREE.Vector3(0.9 + target.x * 0.4, 1.0 + target.y - 5 * (1 - up), -1.7);
      if (slip > 0) hand.lerp(target, 1 - Math.exp(-delta * 9));
      else if (t < wind) hand.lerp(ready, 1 - Math.exp(-delta * 3.2));
      else if (t < wind + SMASH) hand.lerpVectors(ready, target, ((t - wind) / SMASH) ** 2);
      else if (t < wind + SMASH + hold) {
        if (!arm.hit) {
          arm.hit = true;
          this.smash(target, anger);
        }
        const k = (t - wind - SMASH) / hold;
        arm.press = 1 - k;
        hand.copy(target);
        hand.y -= 0.16 * k * k; // klørne sklir nedover glasset
        curl = 0.45;
      } else {
        arm.clock = 0;
        arm.hit = false;
        target.copy(this.pick(side));
      }
    }
    const reach = hand.clone();
    // Skuldrene og armene følger kroppen når den blir slynget rundt.
    const on = (x, y, z) => new THREE.Vector3(x, y, z).applyQuaternion(turn).add(this.at);
    if (slip > 0) {
      // Klørne graver seg fast og sklir, og så slipper hånden og strekker seg etter flyet.
      curl = mix(0.8, 0.05, Math.min(1, fall * 2));
      reach.y -= 0.34 * slip;
      reach.lerp(on(side * 1.5, 1.6, 1.2), smooth(fall, 0.05, 0.55));
    }
    arm.curl = mix(arm.curl ?? 0, curl, Math.min(1, delta * 10));
    claws.forEach((c, i) => c.quaternion.copy(arm.straight[i]).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), arm.curl * 0.8)));
    const from = on(side * 1.1, -1.7, -1.9);
    const high = arm.late ? on(side * 1.9, 2.5, -1.2) : on(side * 2.7, 1.6, -1.3);
    // Hånden kommer ovenfra og legger seg flatt mot glasset. Ingenting stikker inn til deg.
    const near = new THREE.Vector3(reach.x + side * 0.4, reach.y + 1.25, reach.z - 0.75);
    const end = reach.clone().setZ(reach.z - (at ? 0.46 : 0.40) * (1 - smooth(fall, 0, 0.4)));
    this.group.updateWorldMatrix(true, false);
    layArm(joints, (k, out) => {
      const s = 1 - k;
      out.set(0, 0, 0).addScaledVector(from, s * s * s).addScaledVector(high, 3 * s * s * k).addScaledVector(near, 3 * s * k * k).addScaledVector(end, k * k * k);
      return this.group.localToWorld(out);
    }, HAND);
    for (const c of claws) c.updateMatrixWorld(true);
    figure.spot.copy(this.group.localToWorld(end));
    figure.uniforms.uTorch.value = 2.2;
    figure.update(0, figure.spot);
    figure.uniforms.uHazeMix.value = 0;
  }

  smash(target, anger) {
    const crack = this.glass.at[this.hits % CRACKS];
    this.glass.mesh.visible = true;
    crack.set(target.x, target.y, Math.min(0.55, 0.22 + 0.06 * this.hits + 0.12 * Math.random()));
    this.hits++;
    this.fright.play('dunk', 1, 0, 0.7);
    this.fright.play('nedslag', 0.5, target.x, 1.2);
    this.fright.play('knas', 0.7, target.x, 1.5);
    if (this.hits % 3 === 0) this.fright.play('negler', 0.5, -target.x);
    if (this.hits % 4 === 1) this.fright.play('uhyre', 0.8, 0, 0.75);
    this.onHit(0.6 + 0.4 * anger);
  }

  // Alt er slutt, også lyden.
  stop() {
    this.vanish();
    this.fright.hush();
  }

  // Figuren er langt borte, og tas bort. Sprekkene i glasset blir til den som eier vinduet, skjuler dem.
  vanish() {
    if (this.gone) return;
    this.gone = true;
    this.face?.dispose();
    this.face?.root.removeFromParent();
    for (const { figure } of this.arms) { figure.dispose(); figure.root.removeFromParent(); }
    this.arms = [];
    this.face = null;
  }
}
