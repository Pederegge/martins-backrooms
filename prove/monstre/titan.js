// Titanen i den ødelagte byen: en utmagret, kritthvit kjempe på 26 meter. Banen bestemmer hvor føttene står, og her bøyes resten etter det.
import * as THREE from 'three';
import { loadFigure } from './figur.js';
import { Joints, PLAIN, hide } from './ledd.js';
import { Spring } from './fjaer.js';
import { wrap } from '../verden/smaatt.js';

const WHOLE = 10;            // figuren er 2,6 meter i Blender
const SOLE = -0.055;         // midten av fotsålen, foran ankelen i hvilestillingen. Fram er pluss
const HAND = 0.23;           // fra håndleddet til midten av grepet
const ANKLE = 0.13;          // så høyt er ankelen over sålen
const HIGH = 1.33;           // hoften når den står rett
const NOSE = 0.52;           // så langt fra deg stopper ansiktet når den kikker, i figurens mål
const LOW = 0.25;            // og så høyt over bakken er hodeleddet da
const TUCK = 0.05;           // så langt trekkes skuldrene inn
const EYES = [0.054, 2.425, 0.398, 0.0085]; // øynene i hvilestillingen: til siden, opp, fram og radius
const HEEL = [0.15, 0.17, -0.07]; // hælsenen i hvilestillingen: til siden, opp og fram
const NAPE = [0, 2.17, 0.10];     // og nakken
const PALE = new THREE.Color(1, 0.82, 0.45);
const SIDES = [['L', 1], ['R', -1]];

const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);
const [a, b, target, bend, spot, face, palm, grip] = Array.from({ length: 8 }, () => new THREE.Vector3());
const [q, base] = [new THREE.Quaternion(), new THREE.Quaternion()];
const clamp = THREE.MathUtils.clamp;
const mix = THREE.MathUtils.lerp;
const smooth = THREE.MathUtils.smoothstep;
const near = (from, to, speed, delta) => mix(from, to, 1 - Math.exp(-speed * delta));

// Støv i sprekkene på nært hold, så huden tåler at foten lander rett foran deg.
const SKIN = /* glsl */`
  c = pow(c, vec3(0.62)) * 1.5; // kritthvit, også i støvete lys
  float close = smoothstep(26.0, 5.0, distance(cameraPosition, p));
  float fine = cloud(o * 95.0) * 0.55 + cloud(o * 260.0) * 0.45;
  c *= mix(1.0, 0.68 + 0.62 * fine, close);
  float crack = abs(cloud(o * 46.0) - 0.5);
  c *= 1.0 - 0.35 * close * smoothstep(0.06, 0.0, crack);
  // Rynker og sprekker som tar lyset, ikke bare farge.
  if (close > 0.02) {
    float folds = cloud(o * vec3(30.0, 74.0, 30.0));
    // Det som er mindre enn et punkt på skjermen, flates ut, ellers flimrer det.
    float rough = fwidth(crack), wavy = fwidth(folds);
    float high = close * (0.034 * 0.34 / (0.34 + 4.0 * rough) * smoothstep(0.0, 0.34 + 4.0 * rough, crack) + 0.040 * folds / (1.0 + 90.0 * wavy * wavy) + 0.008 * fine / (1.0 + 60.0 * rough * rough));
    vec3 px = dFdx(p), py = dFdy(p), r1 = cross(py, n), r2 = cross(n, px);
    float det = dot(px, r1);
    vec3 slope = sign(det) * (dFdx(high) * r1 + dFdy(high) * r2) / max(abs(det), 1e-9);
    n = normalize(n - slope / (1.0 + 0.7 * length(slope)));
    c *= 0.80 + 0.32 * smoothstep(0.25, 0.7, folds) * close + 0.20 * (1.0 - close);
  }
  // Det du kan skade den på, gløder: baksiden av anklene, og nakken når den ligger.
  vec3 heel = vec3(abs(o.x) - ${HEEL[0]}, o.y - ${HEEL[1]}, o.z - ${HEEL[2]});
  vec3 nape = vec3(o.x, o.y - ${NAPE[1]}, o.z - ${NAPE[2]});
  float raw = (o.x > 0.0 ? uSore.x : uSore.y) * exp(-dot(heel, heel) * 210.0) + uSore.z * exp(-dot(nape, nape) * 95.0);
  shine += vec3(1.0, 0.30, 0.07) * raw * (0.75 + 0.25 * fine) * 1.5;
  // Øynene lyser opp hulene de ligger i.
  vec3 hole = vec3(abs(o.x) - ${EYES[0]}, o.y - ${EYES[1]}, o.z - ${EYES[2]});
  shine += uGlow * uLid * 0.55 * exp(-dot(hole, hole) * 900.0) * c;`;
// Alfa 0 er øynene: to bleke lys dypt i hulene.
const TEETH = /* glsl */`
  if (hue.a < 0.5) {
    vec2 e = (vec2(o.x - sign(o.x) * ${EYES[0]}, o.y - ${EYES[1]})) / ${EYES[3]};
    float r = length(e - uLook * 0.45), lid = smoothstep(uLid * 1.1 + 0.06, uLid * 1.1 - 0.12, abs(e.y));
    vec3 light = mix(uGlow * 0.8, vec3(1.0, 0.97, 0.88), 0.6 * smoothstep(0.85, 0.40, r)) * (0.75 + 0.25 * uAwake);
    light *= mix(0.02, 1.0, smoothstep(0.20, 0.42, r)) * smoothstep(1.02, 0.5, length(e)) * smoothstep(0.62, 0.30, e.y + 0.25 * abs(e.x)); // en liten pupill som følger deg
    shine = light * lid; c = vec3(0.0);
  }`;

// SIZE er hvor stor den er. I byen er den 26 meter, og i arenaen er en mindre slektning, se kjempekamp.js.
export async function makeTitan(look = PLAIN, SIZE = WHOLE) {
  const file = await loadFigure(new URL('./figurer/titan-lett-2.glb', import.meta.url).href);
  const root = new THREE.Group();
  const body = file.scene;
  body.scale.setScalar(SIZE);
  root.add(body);
  const eyes = { uAwake: { value: 0 }, uGlow: { value: PALE.clone() }, uLook: { value: new THREE.Vector2() }, uLid: { value: 1 }, uSore: { value: new THREE.Vector3() } };
  const EYE_LIGHT = 'uniform float uAwake, uLid; uniform vec3 uGlow; uniform vec2 uLook; uniform vec3 uSore;\n';
  body.traverse((o) => {
    if (!o.isMesh) return;
    o.frustumCulled = false;
    const map = o.userData.skin ??= o.material.map ?? false; // figuren brukes om igjen når banen åpnes på nytt
    o.material = map ? hide(look, { map, extra: SKIN, uniforms: eyes }) : hide(look, { extra: TEETH, uniforms: eyes, side: THREE.DoubleSide });
    o.material.fragmentShader = EYE_LIGHT + o.material.fragmentShader;
  });
  body.scale.setScalar(1);
  const joints = new Joints(body);
  body.scale.setScalar(SIZE);
  const { by } = joints;
  const reach = joints.long('LårL', 'LeggL') + joints.long('LeggL', 'FotL');

  let time = 0;
  let fresh = true;
  let blink = 4;
  // Når en fot treffer bakken, synker hele kjempen sammen og reiser seg igjen. Hodet og armene kommer etter.
  const [drop, nod, sway] = [new Spring(26, 5), new Spring(18, 3.6), new Spring(14, 2.6)];
  const hips = new THREE.Vector3();
  const lean = { down: 0, grab: 0, hold: 0, x: 0, z: 0, yaw: 0, roar: 0, headX: 0, headY: 0, speed: 0, run: 0 };
  const feet = Object.fromEntries(SIDES.map(([side]) => [side, { yaw: 0, tilt: 0, was: new THREE.Vector3(), at: new THREE.Vector3(), swing: 0 }]));

  return {
    root,
    head: new THREE.Vector3(), // der hodet er nå, til lyd
    neck: new THREE.Vector3(), // nakken
    hands: { L: new THREE.Vector3(), R: new THREE.Vector3() }, // og fingrene

    // Neste stilling tas rett opp, uten å gli dit fra den forrige.
    reset() { fresh = true; },

    // peek: { at, much, low } får den ned på huk med hendene i bakken, så den ser inn til at under et tak. Føttene står der de står.
    // sore er hvor mye den venstre ankelen, den høyre og nakken gløder.
    // run: { much, hip, tilt } når den løper, se verden/titanlop.js. hip er der hoften er, og tilt hvor mye hver hæl er løftet.
    // reach: { side, at, much, hold, flat } strekker en hånd mot et sted. hold lukker den, og flat legger håndflaten ned på det.
    update(delta, { feet: soles, heading, look, roar = 0, peek = null, reach: grab = null, tint = PALE, sore = null, run = null }) {
      lean.run = near(lean.run, run?.much ?? 0, fresh ? 1e6 : 5, delta);
      const down = near(lean.down, clamp(peek?.much ?? 0, 0, 1), 7 * (fresh ? 1e6 : 1), delta);
      lean.down = down;
      const eye = face.copy(look);
      if (peek) eye.lerp(peek.at, smooth(down, 0, 0.5));
      time += delta;
      const speed = fresh ? 1e6 : 1;
      root.rotation.y = heading;
      // Alt under regnes i figurens egne mål, sett fra et punkt midt mellom føttene.
      const low = Math.min(soles.L.y, soles.R.y);
      root.position.set((soles.L.x + soles.R.x) / 2, low, (soles.L.z + soles.R.z) / 2);
      const [sin, cos] = [Math.sin(-heading), Math.cos(-heading)];
      const local = (from, to) => {
        const [x, z] = [from.x - root.position.x, from.z - root.position.z];
        return to.set(x * cos + z * sin, from.y - low, z * cos - x * sin).divideScalar(SIZE);
      };
      const weight = {};
      for (const [side] of SIDES) {
        const foot = feet[side];
        const rising = fresh || !delta ? 0 : (soles[side].y - foot.was.y) / delta;
        foot.was.copy(soles[side]);
        local(soles[side], foot.at);
        const up = foot.at.y;
        foot.high = Math.max(up, (foot.high ?? 0) * Math.exp(-2 * delta));
        if (up < 0.004 && foot.fell < -1 && !fresh) { drop.speed -= 0.34 * Math.min(1.6, foot.high * 2); nod.speed += 0.55 * Math.min(1.6, foot.high * 2); sway.speed += 0.9 * Math.min(1.6, foot.high * 2); foot.high = 0; }
        foot.fell = rising;
        weight[side] = 1 / (0.05 + up);
        // Foten vrir seg bare mens den er i lufta. Tærne henger når den løftes, og retter seg før den lander.
        if (fresh) foot.yaw = heading;
        else if (up > 0.03) foot.yaw += wrap(heading - foot.yaw) * (1 - Math.exp(-2.5 * delta));
        const hang = up < 0.004 ? 0 : clamp(up * 1.6, 0, 0.55) * (rising > -1.5 ? 1 : 0.25);
        foot.tilt = run ? mix(near(foot.tilt, hang, 6 * speed, delta), run.tilt[side], run.much) : near(foot.tilt, hang, 6 * speed, delta);
      }

      // Tyngden ligger over foten som står, og kroppen kommer tungt etter.
      const share = weight.L / (weight.L + weight.R);
      const ahead = feet.L.at.z * share + feet.R.at.z * (1 - share);
      const aside = (feet.L.at.x * share + feet.R.at.x * (1 - share)) * 0.62;
      hips.x = near(hips.x, aside, 2.6 * speed, delta);
      hips.z = near(hips.z, ahead * 0.55 + 0.02, 2.2 * speed, delta);
      let high = HIGH + 0.008 * Math.sin(time * 0.9);
      for (const [side, m] of SIDES) {
        const { at } = feet[side];
        const away = Math.hypot(at.x - hips.x - m * 0.15, at.z - SOLE - hips.z);
        high = Math.min(high, at.y + ANKLE + Math.sqrt(Math.max(0.12, (reach * 0.985) ** 2 - away * away)));
      }
      hips.y = near(hips.y, high, (high < hips.y ? 9 : 2.5) * speed, delta);
      if (run) {
        // I løp er hoften gitt. Den ruller fra ben til ben og går opp og ned med stegene.
        local(run.hip, a);
        hips.x = mix(hips.x, a.x + 0.35 * aside, run.much);
        hips.z = mix(hips.z, a.z, run.much);
        hips.y = mix(hips.y, a.y, run.much);
      }
      if (delta > 0) { drop.step(delta, 0); nod.step(delta, 0); sway.step(delta, 0); }
      const spread = clamp((feet.L.at.z - feet.R.at.z) * 0.55, -0.5, 0.5);
      lean.yaw = near(lean.yaw, -spread * (1 - 0.35 * lean.run), (3 + 9 * lean.run) * speed, delta);
      lean.z = near(lean.z, clamp((feet.L.at.y - feet.R.at.y) * 0.22, -0.12, 0.12), 3 * speed, delta);
      lean.roar = near(lean.roar, roar, 5 * speed, delta);
      // Der ansiktet skal være når den kikker: rett foran deg, lavt nede. Overkroppen ruller ned først, og så setter den seg på huk.
      const fold = smooth(down, 0, 0.8);
      const squat = clamp((down - 0.08) / 0.92, 0, 1);
      local(eye, spot);
      const bow = (1 - fold) * (0.10 + 0.10 * smooth(Math.hypot(eye.x - root.position.x, eye.z - root.position.z), 34, 8) - 0.16 * lean.roar + 0.17 * lean.run);

      const rot = by.Rot;
      rot.turn.identity();
      rot.at.copy(rot.rest);
      const hip = by.Hofte;
      hip.at.copy(hip.rest).add(a.set(hips.x, hips.y - 1.32 + Math.min(0.003, drop.at) * (1 - down), hips.z));
      hip.turn.setFromAxisAngle(Y, lean.yaw).multiply(q.setFromAxisAngle(Z, lean.z)).multiply(q.setFromAxisAngle(X, bow * 0.5 + 0.75 * fold + 0.10 * nod.at * (1 - fold)));
      const spine = (name, x, y, z) => joints.place(name).turn.copy(by[name].parent.turn).multiply(q.setFromAxisAngle(Y, y)).multiply(q.setFromAxisAngle(X, x)).multiply(q.setFromAxisAngle(Z, z));
      const breath = 0.014 * Math.sin(time * 1.1);
      spine('Rygg', bow * 0.6 + 0.45 * fold, -lean.yaw * 0.7, -lean.z * 0.9);
      spine('Bryst', bow * 0.9 + breath + 0.55 * fold + 0.35 * nod.at * (1 - fold), -lean.yaw * 0.8, -lean.z * 0.6);
      if (down > 0.001) {
        // Hoften flyttes dit den må for at hodet skal havne på rett sted, men aldri lenger enn bena rekker.
        joints.place('Hals');
        const to = joints.place('Hode').at;
        const flat = Math.max(0.001, Math.hypot(spot.x, spot.z));
        const far = clamp(flat - NOSE, 0.12, 1.05);
        a.set(clamp(spot.x / flat * far, -0.3, 0.3), (peek?.low ?? LOW) + 0.02 * Math.sin(time * 1.1), Math.max(0.1, spot.z / flat * far)).sub(to);
        const y = hip.at.y;
        hip.at.addScaledVector(a, squat);
        hip.at.y = mix(y, clamp(hip.at.y, peek?.low ? 0.24 : 0.42, y), squat);
        for (const [side, m] of SIDES) {
          const { at } = feet[side];
          const [x, z] = [hip.at.x + m * 0.15 - at.x, hip.at.z - at.z + SOLE];
          const most = Math.sqrt(Math.max(0.01, (reach * 0.96) ** 2 - (hip.at.y - ANKLE - at.y) ** 2));
          const away = Math.hypot(x, z);
          if (away > most) { hip.at.x -= x * (1 - most / away); hip.at.z -= z * (1 - most / away); }
        }
        joints.place('Rygg');
        joints.place('Bryst');
      }

      // Bena: hoften er gitt, og ankelen står over sålen.
      for (const [side, m] of SIDES) {
        const foot = feet[side];
        const turned = foot.yaw - heading;
        base.setFromAxisAngle(Y, turned);
        const sole = q.copy(base).multiply(new THREE.Quaternion().setFromAxisAngle(X, foot.tilt)).clone();
        // Når tærne henger, løftes hælen.
        target.set(0, ANKLE, SOLE).applyQuaternion(sole).add(foot.at);
        target.y += Math.max(0, Math.sin(foot.tilt)) * 0.10;
        bend.set(m * (0.10 + 0.12 * squat), 0.12 + 0.9 * squat, 1).applyQuaternion(base);
        joints.reach(`Lår${side}`, `Legg${side}`, `Fot${side}`, target, bend, base).turn.copy(sole);
        joints.place(`Tær${side}`).turn.copy(sole).multiply(q.setFromAxisAngle(X, foot.tilt * 0.5));
      }

      // Armene er lange og henger tett inntil kroppen, så den får plass mellom husene. De svinger motsatt av bena, litt på etterskudd.
      for (const [side, m] of SIDES) {
        const foot = feet[side];
        foot.swing = near(foot.swing, clamp(foot.at.z - hips.z, -0.6, 0.6) * (0.75 + 0.4 * lean.run), (2.2 + 7 * lean.run) * speed, delta);
        const wave = Math.sin(time * 0.8 + m) * 0.03;
        const wide = m * (-0.10 + 0.22 * lean.roar);
        const upper = joints.place(`Overarm${side}`);
        upper.at.addScaledVector(a.set(-m * TUCK, 0, 0.02).applyQuaternion(by.Bryst.turn), 1);
        upper.turn.copy(by.Hofte.turn).multiply(q.setFromAxisAngle(Z, wide + wave)).multiply(q.setFromAxisAngle(X, foot.swing * 0.8 + 0.02 - 0.45 * sway.at + 0.35 * lean.roar));
        const bent = -0.42 - 0.6 * Math.abs(sway.at) - 0.30 * Math.max(0, -foot.swing) - 0.55 * lean.roar - 0.75 * lean.run;
        joints.place(`Underarm${side}`).turn.copy(by[`Overarm${side}`].turn).multiply(q.setFromAxisAngle(X, bent)).multiply(q.setFromAxisAngle(Z, m * (-0.16 + 0.22 * lean.roar)));
        joints.place(`Hånd${side}`).turn.copy(by[`Underarm${side}`].turn).multiply(q.setFromAxisAngle(X, -0.12 + wave * 3 + 0.5 * lean.roar));
        joints.place(`Fingre${side}`).turn.copy(by[`Hånd${side}`].turn).multiply(q.setFromAxisAngle(X, -0.18 + 0.05 * Math.sin(time * 1.7 + m * 2) - 0.45 * lean.roar));
      }

      // Nede på huk står begge hendene i bakken, den ene lenger fram enn den andre. En hånd kan også strekke seg mot deg.
      lean.grab = near(lean.grab, grab?.much ?? 0, 18 * speed, delta);
      lean.hold = near(lean.hold, grab?.hold ?? 0, 12 * speed, delta);
      for (const [side, m] of SIDES) {
        const own = lean.grab > 0.01 && grab?.side === side;
        const rest = joints.place(`Hånd${side}`).at;
        const plant = smooth(down, 0.25, 0.95) * (own ? 1 - lean.grab : 1);
        const much = Math.max(plant, own ? lean.grab : 0);
        if (much < 0.01) continue;
        const chest = by.Bryst.at;
        target.set(chest.x + m * 0.27, 0.10, chest.z + (side === 'L' ? 0.60 : 0.36));
        if (own) {
          // Håndleddet stopper et stykke unna, så det er fingrene som når fram.
          local(grab.at, palm);
          a.subVectors(palm, by[`Overarm${side}`].at).setY(0).normalize();
          grip.copy(a);
          target.lerp(palm.addScaledVector(a, -HAND).add(b.set(0, grab.flat ? 0.06 : 0.03, 0)), lean.grab);
        }
        const goal = target.lerp(a.copy(rest), 1 - much).clone();
        const was = by[`Hånd${side}`].turn.clone();
        bend.set(m * mix(0.7, 0.22, down), mix(-0.6, 0.8, down), mix(-0.5, -0.8, down));
        joints.reach(`Overarm${side}`, `Underarm${side}`, `Hånd${side}`, goal, bend, by.Hofte.turn);
        // Flat hånd med sprikende fingre når den støtter seg, og rett fram når den griper.
        base.setFromAxisAngle(Y, m * 0.12).multiply(q.setFromAxisAngle(X, -1.35));
        if (own) base.slerp(new THREE.Quaternion().setFromAxisAngle(Y, Math.atan2(grip.x, grip.z)).multiply(q.setFromAxisAngle(X, grab.flat ? -1.5 : -1.8 + 0.35 * lean.hold)), lean.grab);
        by[`Hånd${side}`].turn.copy(was).slerp(base, much);
        joints.place(`Fingre${side}`).turn.copy(by[`Hånd${side}`].turn).multiply(q.setFromAxisAngle(X, own ? (grab.flat ? -0.05 : mix(-0.3, 1.5, lean.hold)) * lean.grab : 0.12 * Math.max(0, Math.sin(time * 1.3 + m))));
      }

      // Hodet følger deg. Det bøyer seg langt ned når du er nær.
      joints.place('Hals');
      a.copy(by.Hals.at).applyQuaternion(root.quaternion).multiplyScalar(SIZE).add(root.position);
      a.y += 0.25 * SIZE * (1 - 0.95 * fold); // nede på huk er hodet på høyde med nakken
      b.subVectors(eye, a);
      const yaw = clamp(wrap(Math.atan2(b.x, b.z) - heading), -1.25, 1.25);
      const tilt = clamp(-Math.atan2(b.y, Math.hypot(b.x, b.z)), -0.3, 1.25);
      lean.headY = near(lean.headY, yaw, 2.4 * speed, delta);
      lean.headX = near(lean.headX, tilt, 2.4 * speed, delta);
      // Små, brå rykk gjør at den aldri virker helt levende.
      const roll = 0.42 * fold * Math.sin(time * 0.5 + 0.8); // legger hodet på skakke for å se bedre
      const jerk = Math.max(0, Math.sin(time * 0.83) + Math.sin(time * 1.9) - 1.3) * Math.sin(time * 17) * 0.12;
      const aim = (k, roll, more = 0) => q.setFromAxisAngle(Y, lean.headY * k).multiply(new THREE.Quaternion().setFromAxisAngle(X, lean.headX * k + more)).multiply(new THREE.Quaternion().setFromAxisAngle(Z, roll));
      by.Hals.turn.copy(aim(0.5, 0.03 * Math.sin(time * 0.7))).multiply(q.setFromAxisAngle(X, 1.35 * fold));
      joints.place('Hode').turn.copy(aim(1, 0.07 * Math.sin(time * 0.6) + jerk * (1 - 0.6 * fold) + roll, 0.8 * nod.at * (1 - fold)));
      joints.place('Kjeve').turn.copy(by.Hode.turn).multiply(q.setFromAxisAngle(X, 0.05 + 0.12 * fold + 0.05 * Math.sin(time * 1.1) + 0.50 * lean.roar));
      joints.apply();
      this.head.copy(by.Hode.at).applyQuaternion(root.quaternion).multiplyScalar(SIZE).add(root.position);
      for (const [side] of SIDES) this.hands[side].copy(by[`Fingre${side}`].at).applyQuaternion(root.quaternion).multiplyScalar(SIZE).add(root.position);
      this.neck.copy(by.Hals.at).applyQuaternion(root.quaternion).multiplyScalar(SIZE).add(root.position);
      if (sore) eyes.uSore.value.copy(sore);
      eyes.uAwake.value = lean.roar;
      eyes.uGlow.value.copy(tint);
      // Pupillen er framme før hodet er det, og den blunker sjelden og sakte.
      eyes.uLook.value.set(clamp((yaw - lean.headY) * 1.6, -1, 1), clamp((lean.headX - tilt) * 1.6, -1, 1));
      blink -= delta;
      if (blink < -0.42) blink = 3 + Math.random() * 6;
      eyes.uLid.value = blink > 0 ? 1 + 0.2 * lean.roar : Math.abs(blink + 0.21) / 0.21;
      fresh = false;
    },

    dispose() {
      body.traverse((o) => { if (o.isMesh) o.material.dispose(); });
      root.removeFromParent();
    },
  };
}
