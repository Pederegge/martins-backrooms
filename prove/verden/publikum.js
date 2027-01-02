// Tilskuerne i arenaen: romvesener kledd som romere. De sitter på benkene, følger deg med blikket,
// og reiser seg og jubler når noe skjer. Formene er laget med verktoy/publikum.py.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/loaders/GLTFLoader.js';
import * as look from './flater.js';
import { LIGHT } from './svake.js';

const KINDS = ['senator', 'soldat', 'hette', 'patrisier'];
const NEAR = LIGHT ? 6 : 10;   // så nær må de være for å tegnes med alle detaljene, i meter
const MOST = LIGHT ? 10 : 26;   // men aldri flere enn så mange, ellers blir det for tungt når du står inntil benkene
const [CLOSE, MANY] = [17, 60]; // og når det ekstra til Quest 3 er på, se svake.js
const FEW = 5;
const STRIDE = 0.8; // og så langt går du før det regnes ut på nytt
const [ASIDE, TURNED] = [Math.cos(75 * Math.PI / 180), Math.cos(8 * Math.PI / 180)]; // i brillene tegnes de som er innenfor 75 grader fra der du ser, og det regnes ut på nytt når du har snudd deg åtte
const ALWAYS = 2.5;  // og de som er nærmere enn dette, uansett

const eye = new THREE.Vector3(), ahead = new THREE.Vector3();
let file = null;
export function loadCrowd() {
  return (file ??= new GLTFLoader().loadAsync(new URL('./modeller/publikum.glb', import.meta.url).href)
    .then((gltf) => Object.fromEntries(gltf.scene.children.map((mesh) => [mesh.name, mesh.geometry])))
    .catch((error) => { file = null; throw error; }));
}

function material() {
  return new THREE.ShaderMaterial({
    uniforms: { ...look.shared, uCheer: { value: 0 }, uBoo: { value: 0 }, uBreak: { value: 0 }, uHide: { value: 0 }, uSeated: { value: 0 } }, // uHide 1 er bare omrisset, uten ansikt og øyne. uSeated 1 holder dem på benken
    vertexShader: /* glsl */`
      attribute vec4 color;  // stoff, hvor åpent det er, kroppsdel og kjeve
      attribute vec4 place;  // stedet de sitter, og et tilfeldig tall
      attribute vec4 pose;   // hvilken vei de ser, om de står, størrelsen og hva slags tilskuer det er
      attribute vec4 fire;   // veien mot ilden, og hvor sterk den er
      uniform float uTime, uCheer, uBoo, uSeated;
      varying vec3 vN, vWorld, vAt; varying float vOpen, vRim;
      flat varying float vMatter, vSeed, vKind, vBlink; flat varying vec4 vFire;
      mat2 turn(float a) { float s = sin(a), c = cos(a); return mat2(c, s, -s, c); }
      void main() {
        float seed = place.w, more = fract(seed * 17.31), third = fract(seed * 91.7);
        float part = floor(color.b * 8.0 + 0.5);
        vMatter = floor(color.r * 8.0 + 0.5); vOpen = color.g; vSeed = seed; vKind = pose.w; vFire = fire; vAt = position;
        vBlink = step(0.04, fract(uTime * (0.12 + 0.1 * more) + seed * 9.0));
        vec3 p = position, n = normal;

        // Jubelen brer seg bortover benkene, og ikke alle blir like ivrige.
        float joy = smoothstep(0.35 * more, 0.35 * more + 0.6, uCheer);
        float cross = smoothstep(0.3 * more, 0.3 * more + 0.6, uBoo) * step(0.25, third);
        float beat = uTime * (5.0 + 2.4 * seed) + seed * 40.0;
        float up = max(pose.y, max(joy * step(0.38, third), cross * step(0.6, third)) * (1.0 - uSeated));
        float hop = joy * up * abs(sin(beat * 0.6)) * 0.07;

        if (part == 1.0) {
          p.y -= 0.045 * color.a * step(vMatter, 5.5 + step(6.5, vMatter) * 9.0) * (0.12 + 0.6 * cross + joy * (0.7 + 0.3 * sin(beat)));
          // Hodet følger spilleren, så langt nakken rekker.
          vec3 to = cameraPosition - place.xyz - vec3(0.0, 0.8 + 0.6 * up, 0.0);
          float yaw = atan(to.x, to.z) - pose.x;
          yaw = clamp(atan(sin(yaw), cos(yaw)), -1.0, 1.0) * (0.75 + 0.25 * sin(uTime * 0.21 + seed * 50.0));
          float nod = clamp(atan(-to.y, length(to.xz)), -0.35, 0.6) + 0.05 * sin(uTime * 0.8 + seed * 30.0) - 0.12 * joy * sin(beat);
          yaw += 0.35 * cross * sin(uTime * 5.0 + seed * 30.0); // de rister på hodet
          float tilt = 0.13 * sin(uTime * 0.37 + seed * 70.0);
          p.y -= 0.6;
          p.xy = turn(tilt) * p.xy; n.xy = turn(tilt) * n.xy;
          p.yz = turn(nod) * p.yz; n.yz = turn(nod) * n.yz;
          p.xz = turn(-yaw) * p.xz; n.xz = turn(-yaw) * n.xz;
          p.y += 0.6;
        } else if (part > 1.0) {
          // Noen klapper, noen slår i lufta med en neve, og noen strekker begge armene opp.
          float side = part == 2.0 ? 1.0 : -1.0, way = floor(more * 3.0), lift = 0.0, close = 0.0, straight = 0.0;
          if (way == 0.0) { lift = 0.95; close = 0.3 + 0.16 * sin(beat * 1.6); }
          else if (way == 1.0) { lift = side == (third > 0.5 ? 1.0 : -1.0) ? 2.3 + 0.4 * sin(beat) : 0.1; straight = step(1.0, lift) * (0.75 + 0.35 * sin(beat)); }
          else { lift = 2.35 + 0.22 * sin(beat); close = -0.35; straight = 0.9; }
          lift = lift * joy + 0.03 * sin(uTime * 0.9 + seed * 20.0) - 0.45 * up * (1.0 - joy);
          // Albuen rettes ut, og så svinger hele armen om skulderen.
          // Misfornøyde strekker den ene hånda fram og vender den ned, som et romersk tommel ned.
          float down = cross * step(0.5, side * (third > 0.6 ? 1.0 : -1.0) + 0.5);
          straight = max(straight * joy, down * 0.9);
          lift += down * (1.25 + 0.22 * sin(uTime * 6.0 + seed * 40.0));
          vec3 elbow = vec3(side * 0.275, 0.2, 0.09);
          float bend = straight * smoothstep(0.05, 0.13, p.z);
          p -= elbow; p.yz = turn(bend) * p.yz; n.yz = turn(bend) * n.yz; p += elbow;
          vec3 joint = vec3(side * 0.2, 0.44, 0.0);
          p -= joint;
          p.yz = turn(-lift) * p.yz; n.yz = turn(-lift) * n.yz;
          float across = side * (close * joy - 1.05 * down);
          p.xz = turn(across) * p.xz; n.xz = turn(across) * n.xz;
          float out_ = side * joy * smoothstep(1.2, 2.2, lift) * 0.42; // løftede armer går litt ut til siden, klar av busken
          p.xy = turn(-out_) * p.xy; n.xy = turn(-out_) * n.xy;
          p += joint;
        }
        // Når de reiser seg, rettes knærne ut, og tøyet henger rett ned.
        if (part == 0.0) {
          float low = smoothstep(0.17, 0.09, position.y);
          p.z -= up * low * max(0.0, position.z - 0.02) * 0.78;
        }
        // De puster, vugger og lener seg fram mot kampen.
        float lean = (0.05 + 0.1 * third) * (1.0 - up) + 0.05 * joy * sin(beat * 0.6) + 0.015 * sin(uTime * 1.3 + seed * 60.0);
        float above = max(p.y, 0.0);
        p.z += above * lean;
        p.x += above * (0.035 * sin(uTime * 0.6 + seed * 44.0) + 0.05 * joy * sin(beat * 0.5));
        p.y += up * 0.66 + hop;
        p.xz = turn(-pose.x) * p.xz * pose.z; n.xz = turn(-pose.x) * n.xz;
        p.y *= pose.z;
        vRim = color.a; vN = n; vWorld = p + place.xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vN, vWorld, vAt; varying float vOpen, vRim;
      flat varying float vMatter, vSeed, vKind, vBlink; flat varying vec4 vFire;
      uniform sampler2D uNoise; uniform vec4 uLevels; uniform float uCheer, uBreak, uFine, uHide;
      ${look.FINISH}
      void main() {
        vec3 n = normalize(vN), view = cameraPosition - vWorld; float d = length(view); view /= d;
        float pick = fract(vSeed * 37.7), other = fract(vSeed * 5.13);
        vec4 rough = texture2D(uNoise, vAt.xy * 0.9 + vAt.z * vec2(0.6, 0.8) + vSeed);
        vec4 fine = texture2D(uNoise, vAt.xy * 3.7 + vAt.zx * 2.3);
        vec3 c = vec3(0.0), glow = vec3(0.0); float shine = 0.0, tight = 18.0;
        if (vMatter < 0.5) {        // hud: bleik, grå, grønn eller blålig, med flekker og årer
          c = pick < 0.35 ? vec3(0.62, 0.66, 0.52) : pick < 0.6 ? vec3(0.44, 0.56, 0.42) : pick < 0.82 ? vec3(0.6, 0.53, 0.5) : vec3(0.42, 0.5, 0.6);
          c *= 0.62 + 0.75 * rough.g;
          float vein = smoothstep(0.05, 0.0, abs(rough.r - 0.5)) * uFine;
          c = mix(c, vec3(0.2, 0.07, 0.13), 0.35 * vein);
          shine = 0.22;
        } else if (vMatter < 1.5) { // hovedplagget
          c = vKind < 0.5 ? mix(vec3(0.8, 0.74, 0.62), vec3(0.62, 0.55, 0.44), pick)
            : vKind < 1.5 ? mix(vec3(0.42, 0.025, 0.02), vec3(0.3, 0.02, 0.045), pick)
            : vKind < 2.5 ? (other < 0.6 ? vec3(0.15, 0.022, 0.032) : vec3(0.05, 0.055, 0.075))
            : (other < 0.5 ? vec3(0.22, 0.04, 0.24) : vec3(0.05, 0.16, 0.17));
          c *= 0.7 + 0.45 * fine.g;
          shine = vKind > 2.5 ? 0.22 : 0.04; tight = 9.0;
        } else if (vMatter < 2.5) { // kanter og sjerf
          c = vKind < 0.5 ? (pick < 0.7 ? vec3(0.3, 0.02, 0.12) : vec3(0.36, 0.03, 0.03)) : vKind < 2.5 ? vec3(0.4, 0.24, 0.07) : vec3(0.72, 0.64, 0.5);
          c *= 0.75 + 0.4 * fine.g; shine = 0.12;
        } else if (vMatter < 3.5) { // bronse eller stål, med irr i sprekkene
          c = (pick < 0.6 ? vec3(0.42, 0.24, 0.09) : vec3(0.27, 0.27, 0.28)) * (0.55 + 0.6 * rough.b);
          c = mix(c, vec3(0.08, 0.17, 0.13), 0.7 * smoothstep(0.55, 0.3, vOpen) * step(pick, 0.6));
          shine = 1.5; tight = 26.0;
        } else if (vMatter < 4.5) { // hjelmbusken er rød eller svart, ellers er det gull
          if (vKind > 0.5 && vKind < 1.5) { c = (other < 0.75 ? vec3(0.55, 0.03, 0.02) : vec3(0.05, 0.045, 0.05)) * (0.5 + 0.9 * fine.r); shine = 0.05; }
          else { c = vec3(0.62, 0.38, 0.1); shine = 1.5; tight = 22.0; }
        } else if (vMatter < 5.5) c = vec3(0.03, 0.004, 0.005);
        else if (vMatter < 6.5) {   // øynene
          vec3 hue = pick < 0.6 ? vec3(1.0, 0.44, 0.09) : pick < 0.85 ? vec3(0.6, 1.0, 0.3) : vec3(1.0, 0.1, 0.05);
          c = vec3(0.015); shine = 0.7; tight = 60.0;
          glow = hue * vBlink * (0.34 + 0.35 * uCheer) * (0.06 + 2.2 * pow(1.0 - vRim, 1.6)) * (1.0 + 0.04 * d);
        } else { c = vec3(0.62, 0.56, 0.38); shine = 0.4; }

        float open = vOpen * vOpen, level = uLevels.w * vFire.w, dark = smoothstep(0.35, 0.08, vFire.w);
        glow *= mix(1.0, step(fract(vSeed * 53.7), 0.167), dark); // i mørket lyser bare ett av seks øyepar
        // Myke folder i tøyet, som små bølger i flaten.
        if (vMatter > 0.5 && vMatter < 2.5 && uFine > 0.5) {
          float fold = cos((vAt.x * 0.8 + vAt.y * 0.35 + vAt.z * 0.4) * 88.0 + 5.0 * rough.r);
          n = normalize(n + vec3(0.2, 0.05, 0.12) * fold); open *= 0.86 + 0.14 * fold;
        }
        vec3 warm = vec3(1.0, 0.5, 0.2), l = vFire.xyz;
        vec3 light = warm * level * open * (1.15 * smoothstep(-0.15, 1.0, dot(n, l)) + 0.06);
        light = light / (1.0 + 0.55 * dot(light, vec3(0.5))); // de nærmest ilden skal ikke bli hvite
        light += vec3(0.055, 0.065, 0.08) * vOpen * (0.6 + 0.4 * n.y) * (1.0 - 0.35 * dark); // natta over kuppelen
        float edge = pow(1.0 - max(dot(n, view), 0.0), 3.0) * vOpen;
        c = mix(vec3(dot(c, vec3(0.33))), c, 0.72) * 0.68; // støvete og slitt, så de ikke ser ut som leker
        c *= light;
        c += (0.5 * warm * level + vec3(0.02, 0.05, 0.05)) * edge * (0.12 + 0.1 * shine); // faklene bak dem tegner en kant
        c += warm * level * open * shine * 0.55 * pow(max(dot(n, normalize(l + view)), 0.0), tight) * mix(vec3(1.0), vec3(1.0, 0.8, 0.5), step(1.0, shine));
        // Svakt lys bakfra fra buegangen: bare hodet og skuldrene får en kant.
        c += dark * uLevels.w * vec3(0.17, 0.135, 0.11) * vOpen * smoothstep(0.25, 0.95, dot(n, l)) * (0.3 + 0.7 * pow(1.0 - max(dot(n, view), 0.0), 1.5));
        c += glow;
        c = mix(c, vec3(0.0012, 0.0022, 0.003) * (1.0 + 1.6 * smoothstep(2.0, 7.0, d)) + (vec3(0.045, 0.08, 0.095) * edge + warm * 0.03 * open * vFire.w * pow(max(n.y, 0.0), 2.0)) * smoothstep(0.1, 0.9, n.y), uHide);
        // Når illusjonen ryker, er de bare lys, og så er de borte.
        if (uBreak > 0.0) {
          if (fract(vWorld.y * 9.0 + vSeed * 7.0) < uBreak * 2.2 - vSeed * 0.6) discard;
          c = mix(c, vec3(0.1, 0.9, 0.7) * (dot(c, vec3(1.6)) + 0.12 * edge), min(1.0, uBreak * 4.0));
        }
        c = mix(c, uFogColour * (0.05 + 0.12 * vFire.w), 0.6 * fogAmount(d));
        gl_FragColor = vec4(finish(c, vWorld, vec3(0.05 + 0.12 * vFire.w)), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

// people er [{ place: [x, y, z, tilfeldig], turn, stand, size, kind, fire: [x, y, z, styrke] }].
export class Crowd {
  constructor(shapes, people, { most = MOST } = {}) {
    this.most = most;
    this.group = new THREE.Group();
    this.material = material();
    this.at = new THREE.Vector3(Infinity, 0, 0);
    this.flocks = KINDS.map((name, kind) => {
      const members = people.filter((p, i) => p.kind === kind && (p.keep || !(LIGHT && i % 3 === 1)));
      const [near, far] = [name, `${name}-fjern`].map((shape) => {
        const geometry = new THREE.InstancedBufferGeometry();
        geometry.index = shapes[shape].index;
        for (const key of ['position', 'normal', 'color']) geometry.setAttribute(key, shapes[shape].attributes[key]);
        for (const key of ['place', 'pose', 'fire']) geometry.setAttribute(key, new THREE.InstancedBufferAttribute(new Float32Array(members.length * 4), 4).setUsage(THREE.DynamicDrawUsage));
        const mesh = new THREE.Mesh(geometry, this.material);
        mesh.frustumCulled = false; // de sitter hele veien rundt
        this.group.add(mesh);
        return mesh;
      });
      return { members, near, far };
    });
    // Rett før hvert bilde vet vi hvem som ser. three spør bare det som har isLOD om det, og denne har ingen form selv.
    const watch = Object.assign(new THREE.Object3D(), { isLOD: true, autoUpdate: true, update: (camera) => this.seen(camera) });
    this.group.children.unshift(watch);
    watch.parent = this.group;
    this.sort(new THREE.Vector3());
  }

  // Bare de du ser mot, tegnes i brillene. Alle andre kameraer, som kartet, filmene og reprisen, får alle sammen.
  seen(camera) {
    if (!camera.isArrayCamera) {
      if (this.way) { this.way = null; this.sort(this.at); }
      return;
    }
    const e = camera.matrixWorld.elements;
    eye.set(e[12], e[13], e[14]);
    ahead.set(-e[8], -e[9], -e[10]).normalize();
    if (this.rich === look.shared.uRich.value > 0.5 && this.way && this.way.dot(ahead) > TURNED && this.at.distanceToSquared(eye) < STRIDE * STRIDE) return;
    (this.way ??= new THREE.Vector3()).copy(ahead);
    this.at.copy(eye);
    this.sort(eye);
  }

  // Er noen på dette stedet utenfor det du ser?
  behind(p) {
    const [x, y, z] = [p.place[0] - this.at.x, p.place[1] + 0.8 - this.at.y, p.place[2] - this.at.z];
    const far = Math.hypot(x, y, z);
    return far > ALWAYS && x * this.way.x + y * this.way.y + z * this.way.z < ASIDE * far;
  }

  // De nærmeste får alle detaljene, resten den enkle utgaven.
  sort(eye) {
    this.rich = look.shared.uRich.value > 0.5;
    const [reach, most] = this.rich ? [CLOSE, Math.round(this.most * MANY / MOST)] : [NEAR, this.most];
    const far2 = (p) => (p.place[0] - eye.x) ** 2 + (p.place[1] - eye.y) ** 2 + (p.place[2] - eye.z) ** 2;
    const closest = new Set(this.flocks.flatMap(({ members }) => members.map((p) => [far2(p), p]).filter(([d]) => d < reach * reach)).sort((a, b) => a[0] - b[0]).slice(0, most).map(([, p]) => p));
    for (const { members, near, far } of this.flocks) {
      // En fin utgave av hver slags er to tegnekall. Er det bare et par av dem langt unna, holder den enkle.
      if (this.rich && this.way) { const few = members.filter((p) => closest.has(p) && !this.behind(p)); if (few.length < FEW && few.every((p) => far2(p) > NEAR * NEAR)) for (const p of few) closest.delete(p); }
      const counts = [0, 0];
      for (const p of members) {
        if (this.way && this.behind(p)) continue;
        const close = closest.has(p);
        const { attributes } = (close ? near : far).geometry;
        const i = 4 * counts[close ? 0 : 1]++;
        attributes.place.array.set(p.place, i);
        attributes.pose.array.set([p.turn, p.stand, p.size, p.kind], i);
        attributes.fire.array.set(p.fire, i);
      }
      [near, far].forEach((mesh, k) => {
        mesh.geometry.instanceCount = counts[k];
        mesh.visible = counts[k] > 0;
        for (const key of ['place', 'pose', 'fire']) mesh.geometry.attributes[key].needsUpdate = true;
      });
    }
  }

  update(delta, cheering, booing, eye) {
    const { uCheer, uBoo } = this.material.uniforms;
    uCheer.value += (Number(cheering) - uCheer.value) * Math.min(1, delta * 2.5);
    uBoo.value += ((booing ? 1 : 0) - uBoo.value) * Math.min(1, delta * 2.5);
    if (!eye || this.way || !this.group.visible || this.at.distanceToSquared(eye) < STRIDE * STRIDE) return;
    this.at.copy(eye);
    this.sort(eye);
  }
}
