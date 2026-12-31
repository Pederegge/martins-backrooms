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
const BITS = 48;
const LUNGE = { every: [4.2, 2.6], back: 0.55, hit: 0.13, holds: 0.75, far: 0.34 }; // det stanger hodet i ruta: sekundene mellom når det er rolig og sint, satsen, støtet, hvile mot glasset, og hvor langt fram det går i meter
const CREEP = [2.2, 0.7];// sekunder mellom hver gang en sprekk vokser av seg selv, når det er rolig og når det er sint
// Armene: hold er der på ruta hånden klorer seg fast, i deler av bredden og høyden. Den uten slår. late er hvor sint det må være før den kommer.
const ARMS = [{ side: -1, hold: [-0.45, -0.02] }, { side: 1 }, { side: -1, hold: [-0.36, 0.43], late: 0.3 }, { side: 1, hold: [0.45, 0.36], late: 0.55 }]; // de holder i kantene, så øynene synes
const CLOSER = 0.5;      // så mye nærmere ruta presser ansiktet seg når det er på det sinteste
const BIGGER = 1.28;     // og så mye større er det da

const [turn, lean] = [new THREE.Quaternion(), new THREE.Euler()];
const [piece, spun, big] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3()];
const ASIDE = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -1.75);
const BEHIND = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 1.3).multiply(ASIDE);
const smooth = THREE.MathUtils.smoothstep;
const mix = THREE.MathUtils.lerp;
const DARK = { at: () => [0.05, 0.06, 0.07, 0, 0, 0, 0, 0, 0, 0] }; // ute i hangaren er det nesten ikke lys

// Kalles på forhånd, så det ikke hakker når scenen begynner.
export const loadWindowAttack = () => Promise.all(['./figurer/romvesen-2.glb', './figurer/romvesen-arm.glb'].map(loadFigure));

export function crackedGlass(width, height, arched = false) { // arched: buet øverst, som rammen i cockpiten
  const at = Array.from({ length: CRACKS }, () => new THREE.Vector3(0, 0, 0)); // x, y og hvor stor sprekken er
  const fog = new THREE.Vector4(0, 0, 0.4, 0); // pust på glasset: x, y, hvor bred den er, og hvor tett
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.ShaderMaterial({
    uniforms: { uCracks: { value: at }, uSize: { value: new THREE.Vector2(width, height) }, uFog: { value: fog }, uArch: { value: arched ? 1 : 0 } },
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 uCracks[${CRACKS}]; uniform vec4 uFog; uniform vec2 uSize; uniform float uArch; varying vec2 vAt;
      float rand(float n) { return fract(sin(n * 91.7) * 43758.5); }
      void main() {
        if (uArch > 0.5 && length(vec2(vAt.x, max(vAt.y, 0.0)) / uSize) > 0.5) discard;
        float line = 0.0, dark = 0.0, milk = 0.0;
        for (int i = 0; i < ${CRACKS}; i++) {
          vec3 k = uCracks[i];
          if (k.z <= 0.0) continue;
          vec2 p = vAt - k.xy;
          float r = length(p), seed = float(i) * 13.0;
          // Stråler ut fra slaget. Hver av dem har sin egen retning, lengde og knekk, noen få går langt, og de er tykkest innerst.
          float s = (atan(p.y, p.x) / 6.2831853 + 0.5) * 8.0, own = floor(s);
          for (float d = -1.0; d < 1.5; d += 1.0) {
            float c = mod(own + d, 8.0) + seed, luck = rand(c * 1.7 + 3.1);
            float reach = k.z * (0.22 + 1.9 * luck * luck * luck);
            float bend = 0.5 + 0.85 * (rand(c) - 0.5);
            // Knekkene er i meter, så de er like små langt ute som innerst.
            float kink = 0.05 * (rand(c + 0.5) - 0.5) * abs(fract(r * 2.3 + luck) * 2.0 - 1.0) + 0.012 * (abs(fract(r * 7.0 + luck * 5.0) * 2.0 - 1.0) - 0.5) * rand(c + 0.9);
            float gap = (s - own - d - bend) / 8.0 * 6.2831853 * r - kink * min(1.0, r * 6.0);
            float wide = mix(0.0036, 0.0006, min(1.0, r / reach)), on = smoothstep(reach, reach * 0.82, r);
            line = max(line, smoothstep(wide + 0.0012, wide * 0.4, abs(gap)) * on);
            dark = max(dark, smoothstep(wide * 2.0 + 0.003, wide, abs(gap - 0.003)) * on);
          }
          // Knust rundt midten: korte buer mellom strålene.
          float cell = own + seed, ring = r / k.z * 6.5 + 1.1 * rand(cell) + 0.9 * (fract(s) - 0.5) * (rand(cell * 3.0) - 0.5);
          line = max(line, smoothstep(0.0036, 0.001, abs(fract(ring) - 0.5) * k.z / 6.5) * step(0.5, rand(floor(ring) * 7.0 + cell)) * smoothstep(k.z * 0.62, k.z * 0.2, r) * 0.8);
          milk = max(milk, smoothstep(k.z * 0.3, 0.0, r) * (0.3 + 0.5 * rand(floor(ring) + cell * 5.0)));
        }
        vec2 q = (vAt - uFog.xy) / vec2(uFog.z, uFog.z * 0.62);
        float mist = uFog.w * smoothstep(1.0, 0.15, length(q) + 0.1 * sin(q.x * 7.0 + q.y * 4.0) + 0.06 * sin(q.y * 15.0 - q.x * 9.0)) * (0.92 + 0.08 * rand(floor(vAt.x * 260.0) + floor(vAt.y * 260.0) * 37.0));
        float a = max(max(line * 0.92, milk * 0.5), dark * 0.45);
        vec3 c = mix(vec3(0.01, 0.014, 0.016), vec3(0.74, 0.86, 0.9), max(line, milk * 0.8));
        c = mix(vec3(0.5, 0.58, 0.58), c, a / max(0.001, a + mist * (1.0 - a)));
        a += mist * (1.0 - a);
        if (a < 0.02) discard;
        gl_FragColor = vec4(c, a);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.visible = false;
  return { mesh, at, fog };
}

// Glassbitene som løsner på innsiden når det slår. De faller ned foran pulten og kommer aldri helt inn til deg.
function splinters() {
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 1, 0, -0.7, -0.6, 0.1, 0.6, -0.4, -0.1, 0, 1, 0, 0.6, -0.4, -0.1, 0.9, 0.5, 0.15], 3));
  const m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: 0xb9d6dc, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide }), BITS);
  Object.assign(m, { frustumCulled: false, count: 0, visible: false, renderOrder: 2 });
  return m;
}

export class WindowAttack {
  // group er midt i ruta. Pluss Z er inn mot deg, og romvesenet er på den andre siden.
  // onHit(hardt) kalles for hvert slag, så cockpiten kan blinke og kontrollerne riste.
  constructor(group, context, { width = 1.6, height = 0.8, onHit = () => {} } = {}) {
    Object.assign(this, { group, width, height, onHit });
    this.fright = new Fright(context);
    this.glass = crackedGlass(1.38 * width, 1.6 * height, true); // litt større enn ruta, så sprekkene går helt ut i rammen
    this.bits = splinters();
    this.flakes = [];
    this.butt = -1.5; // sekunder inn i neste støt med hodet
    this.creep = CREEP[0];
    group.add(this.glass.mesh, this.bits);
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
    this.shed(0, 0.1, 20);
  }

  // anger går fra 0 til 1 og styrer hvor fort slagene kommer. head er øynene dine i rommet.
  update(delta, anger, head) {
    this.time += delta;
    this.wear(delta, anger);
    if (this.loose !== undefined) this.loose += delta;
    if (this.loose > SLIP + THROWN) this.vanish();
    if (!this.face) { if (this.loose > 0) this.vanish(); return; }
    this.there = Math.min(1, this.there + delta / 2.8);
    const { root } = this.face;
    const up = smooth(this.there, 0, 1);
    const slip = smooth(this.loose ?? 0, 0, SLIP);
    const fall = Math.max(0, (this.loose ?? 0) - SLIP); // sekunder siden taket røk
    const lunge = this.ram(delta, anger);
    const push = Math.max(0, lunge, ...this.arms.map((o) => o.press ?? 0));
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
    this.face.uniforms.uTorch.value = 2.6 + 1.2 * Math.max(0, lunge);
    this.face.uniforms.uUnder.value = 0.6;
    this.face.update(delta, head);
    gape(this.face, Math.min(1, 0.25 + 0.6 * push + 0.5 * slip)); // det gaper mot deg når det slår
    this.face.uniforms.uHazeMix.value = 0; // tåka hører til banen du kom fra
    root.visible = true;
    root.updateWorldMatrix(true, true);
    const mouth = this.group.worldToLocal((this.face.bones.Munn ?? this.face.bones.Hode).getWorldPosition(new THREE.Vector3()));
    const at = this.at = new THREE.Vector3(0.22 * Math.sin(this.time * 0.37) * (1 - slip), mix(-6, MOUTH - 0.12 * close + 0.1 * Math.max(0, lunge), up) - 0.1 * slip, -AWAY + CLOSER * close + 0.25 * Math.max(0, ...this.arms.map((o) => o.press ?? 0)) * (1 - Math.abs(lunge)) + LUNGE.far * lunge - 0.3 * slip);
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
    const wind = mix(1.9, 0.8, anger);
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

  // Det trekker hodet tilbake, og så stanger det munnen i ruta og blir hengende der og puster. Svarer med hvor langt fram det er, fra -1 til 1.
  ram(delta, anger) {
    const { back, hit, holds, every } = LUNGE;
    if (this.there < 1 || this.loose !== undefined) { this.butt = -1; return 0; }
    this.butt += delta;
    const t = this.butt;
    if (t < 0) return 0;
    if (t < back) {
      if (!this.warned) { this.warned = true; this.fright.play('uhyre', 0.75, 0, 0.85 + 0.15 * Math.random()); }
      return -0.55 * smooth(t, 0, back);
    }
    if (t < back + hit) return mix(-0.55, 1, ((t - back) / hit) ** 2);
    if (this.warned) {
      this.warned = false;
      this.smash(new THREE.Vector3(this.at.x + 0.1 * (Math.random() - 0.5), 0.02 + 0.12 * Math.random(), 0), Math.max(0.7, anger), true);
      this.fright.play('glefs', 0.8, 0, 0.7);
      this.glass.fog.set(this.at.x, -0.08, 0.5, 0.62);
    }
    const k = (t - back - hit) / holds;
    if (k >= 1) this.butt = -mix(...every, anger) * (0.8 + 0.4 * Math.random());
    return 1 - smooth(k, 0.45, 1);
  }

  // Sprekkene vokser i rykk mellom slagene, pusten på ruta blir borte igjen, og bitene faller.
  wear(delta, anger) {
    const { glass: { at, fog }, flakes, bits } = this;
    fog.w *= Math.exp(-0.55 * delta);
    fog.z += 0.03 * delta;
    if (this.hits && this.loose === undefined && (this.creep -= delta) <= 0) {
      this.creep = mix(...CREEP, anger) * (0.6 + 0.8 * Math.random());
      const crack = at[Math.floor(Math.random() * Math.min(this.hits, CRACKS))];
      crack.z = Math.min(0.85, crack.z + 0.05 + 0.08 * anger);
      this.fright.play('knas', 0.35 + 0.45 * anger, crack.x, 1.5 + 0.7 * Math.random());
      this.shed(crack.x, crack.y, 2);
    }
    this.flakes = flakes.filter((f) => {
      f.speed.y -= 3.2 * delta;
      f.at.addScaledVector(f.speed, delta);
      f.turn += f.spin * delta;
      return f.at.y > -this.height * 0.75;
    });
    this.flakes.forEach((f, i) => bits.setMatrixAt(i, piece.compose(f.at, spun.setFromAxisAngle(f.axis, f.turn), big.setScalar(f.size))));
    bits.count = this.flakes.length;
    bits.visible = bits.count > 0;
    bits.instanceMatrix.needsUpdate = true;
  }

  // Så mange biter løsner der.
  shed(x, y, count) {
    for (let i = 0; i < count && this.flakes.length < BITS; i++) {
      this.flakes.push({ at: new THREE.Vector3(x + 0.16 * (Math.random() - 0.5), y + 0.16 * (Math.random() - 0.5), 0.02), speed: new THREE.Vector3(0.5 * (Math.random() - 0.5), 0.5 * Math.random(), 0.05 + 0.25 * Math.random()), axis: new THREE.Vector3().randomDirection(), turn: 6 * Math.random(), spin: 4 + 9 * Math.random(), size: 0.003 + 0.009 * Math.random() ** 2 });
    }
  }

  smash(target, anger, head = false) {
    const crack = this.glass.at[this.hits % CRACKS];
    this.glass.mesh.visible = true;
    crack.set(target.x, target.y, Math.min(0.75, 0.2 + 0.05 * this.hits + 0.12 * Math.random() + (head ? 0.12 : 0)));
    this.shed(target.x, target.y, head ? 14 : 7);
    this.hits++;
    this.fright.play('dunk', 1, 0, 0.7);
    this.fright.play('nedslag', 0.5, target.x, 1.2);
    this.fright.play('knas', 1, target.x, 1.25);
    if (head) { this.fright.play('knas', 0.9, -target.x, 0.85); this.fright.play('dunk', 1, 0, 0.5); }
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
    this.bits.removeFromParent();
    this.bits.geometry.dispose();
    this.bits.material.dispose();
    this.face?.dispose();
    this.face?.root.removeFromParent();
    for (const { figure } of this.arms) { figure.dispose(); figure.root.removeFromParent(); }
    this.arms = [];
    this.face = null;
  }
}
