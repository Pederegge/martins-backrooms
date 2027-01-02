// Det aller første: en sølepytt på stien, og apen som ser på deg nede i den mens du spiser en banan. Den er deg. Bananen får du ikke ha i fred, se leder.js.
//
// Speilbildet er en kopi av kroppen din som står opp ned under bakken. Først tegnes bakken, så skjæres det et hull i den,
// så apen, og til slutt legges flaten over hullet igjen. Da trengs ikke noe ekstra bilde, slik lobbyspeilet må ha.
import { tell } from './fortell.js';
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import * as look from './flater.js';
import { START } from './jungel.js';
import { CELL } from './bane.js';
import { solid } from './kosmos.js';
import { Figure, loadFigure } from '../monstre/figur.js';
import { faceOf } from '../monstre/liv.js';
import { apeFile, chosenApe } from '../monstre/valgt.js';
import { grow } from '../monstre/pels.js';

const AHEAD = 0.72;        // så langt foran føttene ligger pytten
const SIZE = [0.92, 0.72]; // halve bredden og halve lengden
// Et ekte speil på bakken viser deg bare når du ser rett ned. Dette heller litt mot deg, så du ser deg selv når du ser ned på skrå.
const LEAN = 0.68;
const BIGGER = 1.35;       // og det er litt større enn i virkeligheten, så ansiktet synes godt
const BITES = 2;
const PATIENCE = 40;       // sekunder før det går videre uansett
const [DOWN, CORNER] = [-0.35, [-0.5, -0.72]]; // ser du så langt ned, flytter Mango seg dit: til venstre og ned, i meter
const STAYS = 5;             // så nær må du være for å se speilbildet etterpå
const AWAY = 2.7;          // går du din vei, går det også videre
const [NEAR, OFF] = [0.24, 0.34]; // så nær munnen må hånden for å ta en bit, i meter, og så langt bort før den neste
const CHEW = 0.9;
const LEFT = [14, 10, 6]; // hvor mye som er igjen av bananen etter hver bit

const smooth = THREE.MathUtils.smoothstep;
const V = (...a) => new THREE.Vector3(...a);
const back = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.PI);
const grown = new THREE.Matrix4();
const [a, b] = [V(), V()];
const [q, r] = [new THREE.Quaternion(), new THREE.Quaternion()];

// Kanten på pytten er ujevn. Den samme formen brukes av alle lagene.
const SHAPE = `float edge(vec2 p) { float t = atan(p.y, p.x); return length(p) * (1.0 + 0.1 * sin(t * 3.0 + 0.6) + 0.06 * sin(t * 5.0 + 2.0) + 0.05 * (texture2D(uNoise, p * 0.35).r - 0.5)); }`;
const layer = (uniforms, body, more) => new THREE.ShaderMaterial({
  uniforms: { uNoise: look.shared.uNoise, uTime: look.shared.uTime, ...uniforms },
  vertexShader: 'varying vec2 vP; varying vec3 vW; void main() { vP = position.xz; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: `uniform sampler2D uNoise; uniform float uTime, uDusk; uniform vec3 uRing; varying vec2 vP; varying vec3 vW; ${SHAPE} void main() { float e = edge(vP); ${body} }`, ...more,
});

// Bananen står på høykant langs y: skallet nederst, og selve bananen øverst.
function bananaParts() {
  const curve = new THREE.QuadraticBezierCurve3(V(0, -0.1, 0.02), V(0, 0.02, -0.035), V(0, 0.15, 0.035));
  const tube = (from, to, thick) => {
    const g = new THREE.TubeGeometry(curve, 14, 1, 8);
    const at = g.attributes.position;
    for (let i = 0; i < at.count; i++) {
      const u = Math.floor(i / 9) / 14;
      const mid = curve.getPoint(u);
      const end = Math.min(1, 0.3 + 5 * u) * Math.min(1, 0.25 + 4 * (1 - u));
      a.fromBufferAttribute(at, i).sub(mid).multiplyScalar(thick * end).add(mid);
      at.setXYZ(i, a.x, a.y, a.z);
    }
    g.computeVertexNormals();
    g.setDrawRange(from * 48, (to - from) * 48);
    return g;
  };
  // Tre fliker av skallet henger ned over hånden.
  const flaps = [0, 2.1, 4.2].map((turn) => {
    const g = new THREE.PlaneGeometry(0.036, 0.1, 2, 6);
    const at = g.attributes.position;
    for (let i = 0; i < at.count; i++) {
      const d = 0.5 - at.getY(i) / 0.1; // 0 er festet, og 1 er spissen
      at.setXYZ(i, at.getX(i) * (1 - 0.75 * d), 0.028 * Math.sin(d * 3) - 0.075 * d * d, 0.018 + 0.05 * Math.sin(d * 1.9));
    }
    g.computeVertexNormals();
    return g.rotateY(turn);
  });
  const root = curve.getPoint(6 / 14);
  return { peel: tube(0, 6, 0.021), flaps: mergeGeometries(flaps).translate(root.x, root.y, root.z), flesh: tube(6, 14, 0.0165), curve };
}

export class Puddle {
  constructor(game, bane, group, uniforms, light) {
    Object.assign(this, { game, time: 0, bites: 0, chewing: 0, armed: true, over: 0, done: false });
    const [x, z] = [(START.x + 0.5) * CELL, (START.y + 0.5) * CELL - AHEAD];
    // Flaten må ligge over alle ujevnhetene i bakken under seg.
    let y = -1;
    for (let i = -2; i <= 2; i++) for (let k = -2; k <= 2; k++) y = Math.max(y, bane.earthAt(x + i * 0.45, z + k * 0.36));
    this.at = V(x, y + 0.012, z);
    const { uDusk } = uniforms;
    const disc = new THREE.PlaneGeometry(2.6, 2.6).rotateX(-Math.PI / 2);
    const add = (material, order) => {
      const m = new THREE.Mesh(disc, material);
      m.position.copy(this.at);
      m.scale.set(SIZE[0], 1, SIZE[1]);
      m.renderOrder = order;
      m.frustumCulled = false;
      group.add(m);
      return m;
    };
    // Hullet: trekronene og himmelen slik de speiler seg, og dybden settes lengst bort så apen kan tegnes i det.
    this.hole = add(layer({ uDusk }, `if (e > 1.0) discard;
      vec3 v = normalize(vW - cameraPosition);
      vec2 s = v.xz / max(0.25, -v.y) * 0.55 + vP * 0.05;
      s += 0.012 * sin(vec2(vP.y, vP.x) * 9.0 + uTime * 1.3);
      // Stammene møtes høyt oppe, løvet henger inn fra kantene, og midt i er det himmel.
      float big = texture2D(uNoise, s * 0.21).r, leaf = 0.5 * texture2D(uNoise, s * 1.1 + 0.3).g + 0.5 * texture2D(uNoise, s * 3.7).b, r = length(s), a = atan(s.y, s.x) * 2.9, id = floor(a), luck = fract(sin(id * 12.98) * 43758.5);
      float stem = smoothstep(0.17, 0.11, abs(fract(a) - 0.5 - 0.4 * (luck - 0.5) + 0.03 * sin(r * 5.0))) * smoothstep(0.3, 0.75, r) * step(0.2, luck);
      float roof = smoothstep(0.32, 0.5, 0.5 * big + 0.55 * leaf + 0.1 * smoothstep(0.2, 1.3, r));
      vec3 sky = mix(vec3(0.16, 0.24, 0.2), vec3(0.42, 0.34, 0.13), smoothstep(-0.1, 1.2, dot(s, vec2(-0.63, -0.78))));
      vec3 c = mix(sky * (1.0 - 0.96 * uDusk), vec3(0.03, 0.06, 0.018) * (0.3 + 3.2 * leaf * leaf), roof);
      c = mix(c, vec3(0.032, 0.027, 0.017), stem);
      gl_FragColor = vec4(c * (1.0 - 0.6 * uDusk), 1.0); gl_FragDepth = 0.99999;
      #include <colorspace_fragment>`, { depthFunc: THREE.AlwaysDepth }), -3);
    this.seal = add(layer({ uDusk }, 'if (e > 1.0) discard; gl_FragColor = vec4(0.0);', { colorWrite: false, depthFunc: THREE.AlwaysDepth }), -1);
    // Vannflaten: gjørme i kanten, ringer etter smulene og et svakt skjær på skrå.
    this.rings = { value: V(0, 0, 99) };
    this.water = add(layer({ uDusk, uRing: this.rings }, `if (e > 1.28) discard;
      vec3 v = normalize(vW - cameraPosition);
      float shore = smoothstep(1.28, 1.04, e) * smoothstep(0.86, 1.0, e);
      float shallow = smoothstep(0.62, 1.0, e) * step(e, 1.0);
      float d = length((vP - uRing.xy) * vec2(${SIZE[0]}, ${SIZE[1]})), age = uRing.z;
      float ring = sin((d - age * 0.42) * 60.0) * exp(-abs(d - age * 0.42) * 24.0) * exp(-age * 1.5) * step(e, 1.0);
      float grain = texture2D(uNoise, vP * 1.9).b;
      float sheen = pow(1.0 - max(-v.y, 0.0), 3.0) * step(e, 1.0) * (1.0 - uDusk);
      vec3 mud = vec3(0.07, 0.042, 0.022) * (0.5 + grain) * (1.0 - 0.7 * uDusk);
      float cover = max(0.88 * shore, 0.75 * shallow * shallow);
      vec3 c = mix(vec3(0.5, 0.56, 0.4), mud, cover / max(cover + 0.35 * sheen + 0.24 * abs(ring), 0.001));
      c *= mix(1.0, 0.25, smoothstep(0.02, -0.15, ring));
      gl_FragColor = vec4(c, clamp(cover + 0.35 * sheen + 0.24 * abs(ring), 0.0, 1.0));
      #include <colorspace_fragment>`, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 1);
    this.water.position.y += 0.002;

    // Speilingen: alt i denne gruppen havner på den andre siden av flaten.
    this.normal = V(0, Math.cos(LEAN), Math.sin(LEAN));
    const n = this.normal;
    this.under = new THREE.Group();
    this.under.matrixAutoUpdate = false;
    this.flip = new THREE.Matrix4();
    this.face(this.at.x, this.at.z + AHEAD);
    group.add(this.under);
    // Lyset regnes ut som om apen sto rett vei, og litt lysere, så ansiktet synes i vannet.
    const mirrored = { at: (px, py, pz, nx, ny, nz) => {
      const d = 2 * (nx * n.x + ny * n.y + nz * n.z);
      return light.at(px, py, pz, nx - d * n.x, ny - d * n.y, nz - d * n.z).map((c, i) => (i < 3 ? 0.16 + 1.25 * c : c));
    } };
    loadFigure(apeFile()).then((file) => {
      if (this.gone) return;
      this.twin = new Figure(file, mirrored, { own: true });
      faceOf(this.twin, chosenApe());
      for (const m of this.twin.meshes) { m.renderOrder = -2; m.visible = !m.name.startsWith('Stubb'); }
      grow(this.twin);
      this.twin.root.visible = false;
      this.under.add(this.twin.root);
    }).catch(() => {});

    const { peel, flaps, flesh, curve } = bananaParts();
    this.curve = curve;
    this.flesh = flesh;
    const yellow = solid('#ffcf2a', { light: [0.8, 0.66, 0.4], shine: 0.6 });
    const inside = solid('#e9d9a0', { light: [0.8, 0.7, 0.48], shine: 0.2 });
    inside.side = yellow.side = THREE.DoubleSide;
    const cream = solid('#fff0c4', { light: [0.85, 0.74, 0.5], shine: 0.3 });
    this.make = (order) => {
      const g = new THREE.Group();
      const end = new THREE.Mesh(new THREE.SphereGeometry(0.0155, 10, 6).scale(1, 0.45, 1), cream);
      g.add(new THREE.Mesh(peel, yellow), new THREE.Mesh(flaps, inside), new THREE.Mesh(flesh, cream), end);
      g.end = end;
      for (const m of g.children) { m.renderOrder = order; m.frustumCulled = false; }
      return g;
    };
    this.banana = this.make(0);
    this.copy = this.make(-2);
    group.add(this.banana);
    this.under.add(this.copy);
    this.cut();
  }

  // Flaten heller alltid mot deg, uansett hvilken side av pytten du står på. Ellers ville speilbildet
  // kommet opp av bakken og svevd over deg når du gikk forbi.
  face(x, z) {
    const { normal: n, at } = this;
    const [dx, dz] = [x - at.x, z - at.z];
    const away = Math.hypot(dx, dz);
    const lean = LEAN * smooth(away, 0.05, 0.6);
    const s = away > 0.001 ? Math.sin(lean) / away : 0;
    n.set(dx * s, Math.cos(lean), dz * s);
    this.flip.set(
      1 - 2 * n.x * n.x, -2 * n.x * n.y, -2 * n.x * n.z, 0,
      -2 * n.x * n.y, 1 - 2 * n.y * n.y, -2 * n.y * n.z, 0,
      -2 * n.x * n.z, -2 * n.y * n.z, 1 - 2 * n.z * n.z, 0,
      0, 0, 0, 1,
    );
    this.flip.premultiply(grown.makeTranslation(at.x, at.y, at.z)).multiply(grown.makeTranslation(-at.x, -at.y, -at.z));
    this.under.matrix.copy(this.flip);
  }

  // Så mye som er igjen av bananen.
  cut() {
    const left = LEFT[this.bites];
    this.flesh.setDrawRange(6 * 48, (left - 6) * 48);
    for (const g of [this.banana, this.copy]) {
      g.end.visible = left > 6 && left < 14;
      g.end.position.copy(this.curve.getPoint(left / 14));
    }
  }

  // Kiki tar bananen fra deg. Fra nå er det hun som flytter den, se snatch i leder.js.
  take() {
    this.taken = true;
    this.over = 0.01;
    this.copy.visible = false;
    return this.banana;
  }

  // Og det siste av den.
  finishOff() { this.bites = BITES; this.cut(); }

  // Hvor langt det er fra hånden til munnen i stua. Armene til apen er lengre enn dine, så avstanden i spillet passer ikke.
  reach(side) {
    const { camera, held } = this.game;
    const hand = held?.[side];
    return hand ? hand.position.distanceTo(a.set(0, -0.1, -0.07).applyQuaternion(camera.quaternion).add(camera.position)) : 9;
  }

  update(delta) {
    const { game, rings } = this;
    this.time += delta;
    rings.value.z += delta;
    const { me } = game;
    if (!me) return;
    // Ser du ned i pytten, holder Mango seg nede i hjørnet, så ansiktet ditt er fritt.
    const looks = game.camera.getWorldDirection(b).y < DOWN && Math.hypot(game.head.x - this.at.x, game.head.z - this.at.z) < STAYS;
    game.wordsAside = looks ? CORNER : undefined;
    if (this.done) { this.linger(delta); return; }
    const t = this.time;
    if (!game.inVR && !this.over) this.tilt(delta, t);
    if (!this.told && t > 0.9) { this.told = 1; tell(game, 'hvem'); }
    if (this.told === 1 && t > 6 && !this.bites && !this.saved) { this.told = 2; game.say(game.inVR ? 'Eat the banana!' : 'Hold E to eat', 5); }

    const hand = this.hold(delta);
    if (hand) this.eat(delta, hand);
    this.reflect(delta);

    const far = Math.hypot(game.head.x - this.at.x, game.head.z - this.at.z);
    if (!this.over && (far > AWAY || t > PATIENCE)) this.over = 0.01;
    if (this.over) {
      this.over += delta;
      if (!game.inVR && far < AWAY) game.camera.rotation.x += (0 - game.camera.rotation.x) * Math.min(1, delta * 4);
      if (this.over > (this.bites >= BITES ? 2.2 : 0.3)) this.finish();
    }
  }

  // På skjerm ser du ned av deg selv, til du selv tar musa.
  tilt(delta, t) {
    const { camera } = this.game;
    if (this.pitch !== undefined && Math.abs(camera.rotation.x - this.pitch) > 0.002) this.taken = true;
    if (this.taken || t > 4) return;
    camera.rotation.x += (-0.86 * smooth(t, 0.9, 2.4) - camera.rotation.x) * Math.min(1, delta * 6);
    this.pitch = camera.rotation.x;
  }

  // Hånden med bananen. I brillene er det din egen. På skjerm løfter apen den når du trykker.
  hold(delta) {
    const { game } = this;
    if (game.inVR) {
      const hands = game.hands();
      const side = hands[this.side] ? this.side : hands.R ? 'R' : 'L';
      return hands[side] ? { side, ...hands[side] } : null;
    }
    const wants = game.keys.has('Space') && this.armed && this.bites < BITES;
    this.lift = Math.max(0, Math.min(1, (this.lift ?? 0) + delta * (wants ? 3.6 : -2.2)));
    const { turn } = game.me;
    const ease = smooth(this.lift, 0, 1);
    const position = V(-0.2, -0.36, 0.34).lerp(V(-0.1, -0.34, 0.21), ease).applyAxisAngle(V(0, 1, 0), turn).add(game.head);
    const direction = V(0.1, 0.55, 0.7).lerp(V(0.12, 0.95, -0.05), ease).normalize().applyAxisAngle(V(0, 1, 0), turn);
    game.me.reach('R', { position, direction }, 1);
    return { side: 'R', position, direction, up: V(0, 1, 0) };
  }

  eat(delta, { side, position, direction }) {
    const { game, banana } = this;
    const palm = game.me.figure.bones[`Hånd${side}`];
    if (!palm || this.taken) return;
    // Bananen står på tvers i neven, med toppen opp og litt mot deg.
    const inward = V(side === 'R' ? 1 : -1, 0, 0).applyAxisAngle(V(0, 1, 0), game.me.turn); // mot midten av kroppen, så bananen ikke gjemmer seg bak hånden
    const top = game.inVR ? V(0, 1, 0).applyQuaternion(palm.getWorldQuaternion(q)).lerp(V(0, 1, 0), 0.75).normalize() : V(0, 1, 0).addScaledVector(game.forward, -0.3).addScaledVector(inward, 0.35).normalize();
    banana.quaternion.setFromUnitVectors(b.set(0, 1, 0), top);
    banana.position.copy(position).addScaledVector(direction, 0.05).addScaledVector(top, 0.05).addScaledVector(inward, 0.035);
    banana.visible = !(this.over > 1.2);
    const far = game.inVR ? this.reach(side) : 0;
    const near = game.inVR ? far < NEAR : this.lift >= 1;
    this.chewing = Math.max(0, this.chewing - delta);
    if (this.armed && near && this.bites < BITES && !this.saved) {
      this.armed = false;
      this.bites++;
      this.chewing = CHEW;
      this.cut();
      game.sound.once('bit');
      game.shudder?.(0.35, 70);
      // Det faller smuler i vannet.
      this.rings.value.set((Math.random() - 0.5) * 0.7, (Math.random() - 0.3) * 0.6, 0);
      if (this.bites === BITES) {
        this.over = 0.01;
        game.noteLeft = Math.min(game.noteLeft ?? 0, 0.2);
        game.sound.once('sjimp-glad');
      }
    } else if (!this.armed && !this.chewing && (game.inVR ? far > OFF : this.lift < 0.2 && !game.keys.has('Space'))) this.armed = true;
  }

  // Tvillingen under vannet gjør nøyaktig det samme som du gjør.
  reflect(delta) {
    const { game, twin, copy, banana } = this;
    copy.visible = banana.visible && !this.taken;
    copy.position.copy(banana.position);
    copy.quaternion.copy(banana.quaternion);
    if (!twin) return;
    const mine = game.me.figure;
    const { x, y, z } = game.head;
    this.face(x, z);
    this.under.matrix.copy(this.flip).multiply(grown.makeTranslation(x, y, z)).multiply(grown.makeScale(BIGGER, BIGGER, BIGGER)).multiply(grown.makeTranslation(-x, -y, -z));
    twin.spot = game.head;
    twin.update(delta, game.head);
    twin.root.visible = true;
    twin.root.position.copy(mine.root.position);
    twin.root.quaternion.copy(mine.root.quaternion);
    for (const [name, bone] of Object.entries(twin.bones)) {
      const from = mine.bones[name];
      if (!from) continue;
      bone.position.copy(from.position);
      bone.quaternion.copy(from.quaternion);
      bone.scale.copy(from.scale);
    }
    for (const name of ['uBlink', 'uGaze', ...Object.keys(mine.uniforms).filter((k) => k.startsWith('uFace') && k in twin.uniforms)]) twin.uniforms[name].value = mine.uniforms[name].value;
    // Hodet ser dit du ser, og nikker litt når det tygger.
    const { Hode } = mine.bones;
    if (!Hode) return;
    this.straight ??= mine.root.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(Hode.getWorldQuaternion(q));
    game.camera.getWorldQuaternion(q).multiply(back).multiply(this.straight);
    Hode.parent.getWorldQuaternion(r).invert();
    twin.bones.Hode.quaternion.copy(r.multiply(q));
    twin.bones.Hode.rotateX(0.07 * Math.sin(this.time * 17) * Math.min(1, this.chewing * 3));
  }

  // Bananen er borte, men speilbildet blir så lenge du er i nærheten. Snurrer du rundt, er apen der fremdeles.
  finish() {
    this.done = true;
    if (!this.taken) this.banana.visible = false;
    this.linger(0);
  }

  linger(delta) {
    const { head } = this.game;
    this.under.visible = Math.hypot(head.x - this.at.x, head.z - this.at.z) < STAYS && head.y - this.at.y < STAYS;
    if (this.under.visible) this.reflect(delta);
  }

  dispose() {
    this.game.wordsAside = undefined;
    this.gone = true;
    this.twin?.dispose();
  }
}
