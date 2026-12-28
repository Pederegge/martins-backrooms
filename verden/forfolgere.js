// Romskipene som jager dere etter at dere er ute av tunnelen. De kommer bakfra, rett over kalesjen, legger seg foran dere og skyter.
// Et rødt lys under skipet vokser før hvert skudd, og svinger du unna, bommer det. Treffer det, smeller det i cockpiten og glasset sprekker, men det koster ikke liv.
// Du skyter dem ned med kanonene, se jagerskudd.js. Er du ikke ferdig i tide, gir de opp.
import * as THREE from 'three';
import { crackedGlass } from '../monstre/vindu.js';
import { GLOWING, shader } from './kosmos.js';
import { baked, loadBaked } from './metall.js';
import { rules } from './nivaa.js';

const WAVES = [1, 2, 2];     // så mange om gangen
const FIRST = 1.6;           // sekunder ute i rommet før den første kommer
const BREATHER = 1.4;        // og mellom rundene
const GIVES = 40;            // etter så lenge flyr de som er igjen, sin vei
const COMES = 2.3;           // så lenge bruker de på å fly forbi deg og legge seg foran
const HEALTH = 8;            // skudd de tåler
const BIG = 1.35;            // så mye større enn romskipet i åpningen er de
const SIZE = 8;              // og så stort er skipet for skuddene, i meter
const [BACK, OVER, OUT] = [55, 9, 7]; // der de kommer fra: bak deg, over deg og til siden
const FAR = [46, 60];        // så langt foran deg ligger de
const [WIDE, HIGH] = [16, 6]; // så langt fra kursen driver de, i meter
const AIMS = 0.9;            // så lenge vokser lyset før det smeller
const AGAIN = [1.5, 2.7];    // sekunder mellom skuddene
const LOCKS = 0.4;           // så lenge før skuddet har den bestemt seg for hvor det går, så du rekker å svinge unna
const FAST = 70;             // så fort kommer skuddet mot deg, i meter i sekundet
const HITS = 2.7;            // så nær deg må det være for å treffe
const BOLTS = 6;
const FLEES = 2.2;
const CRACKS = 5;            // så mange sprekker blir det i glasset

const smooth = THREE.MathUtils.smoothstep;
const mix = THREE.MathUtils.lerp;
const between = ([a, b]) => a + (b - a) * Math.random();
const [v, place, turn, size, UP] = [new THREE.Vector3(), new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3(0, 0, -1)];

// Sola lyser på skroget, og lampene i kanten er røde. uAim er det røde lyset før skuddet, og uHurt er glimtet når du treffer.
const LIGHTS = /* glsl */`
  uniform vec3 uMiddle, uSun; uniform float uAim, uHurt;
  vec3 light(vec3 at, vec3 n, vec3 v, vec3 base, vec3 f0, float rough) {
    vec3 c = base * vec3(0.3, 0.34, 0.42) * (0.75 + 0.35 * n.y);
    c += spill(uSun * 90.0, vec3(2.4, 2.1, 1.8), 0.0, n, v, base, f0, rough);
    return c + base * vec3(3.0, 0.5, 0.2) * uAim * max(-n.y, 0.0) + vec3(1.0, 0.75, 0.5) * uHurt * 0.35;
  }`;
const GLOW = /* glsl */`
  vec3 from = vP - uMiddle;
  c += data.r * vec3(1.0, 0.13, 0.05) * (1.5 + 1.2 * sin(uTime * 7.0 + atan(from.z, from.x) * 3.0) + 3.0 * uAim);`;

export const loadPursuers = (renderer) => loadBaked('ufo', renderer);

export class Pursuers {
  // onHit kalles når et skudd treffer dere, og onChange når et skip er skutt ned eller det er over. glass er { group, width, height }: ruta foran deg.
  constructor(game, flight, guns, glass, { onHit, onChange }) {
    Object.assign(this, { game, flight, guns, onHit, onChange, ships: [], bolts: [], wave: 0, wait: FIRST, time: 0, downed: 0, hits: 0 });
    this.sun = { value: new THREE.Vector3(0, 1, 0) };
    this.crack = { ...crackedGlass(glass.width, glass.height), count: 0 };
    glass.group.add(this.crack.mesh);
    this.red = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.42, 6, 3, 8).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff3a1c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }), BOLTS);
    Object.assign(this.red, { frustumCulled: false, count: 0, visible: false, renderOrder: -5 });
    flight.field.add(this.red);
    guns.foes = this.ships;
    game.sound.prepare?.('ufo', 'laser', 'sirene');
    loadPursuers(game.renderer).then(({ parts, maps }) => {
      if (this.gone) return;
      const [around, plane] = [new THREE.Matrix4(), new THREE.PlaneGeometry(1, 1)];
      this.models = [0, 1].map(() => {
        const root = new THREE.Group();
        const uniforms = { uMiddle: { value: new THREE.Vector3() }, uSun: this.sun, uAim: { value: 0 }, uHurt: { value: 0 } };
        const hull = new THREE.InstancedMesh(parts.del.geometry, baked(maps, uniforms, LIGHTS, { glow: GLOW }), 8);
        for (let i = 0; i < 8; i++) hull.setMatrixAt(i, around.makeRotationY((i * Math.PI) / 4));
        hull.frustumCulled = false;
        // Kanonen midt under skipet. Den gløder rødt og vokser før skuddet.
        const eye = new THREE.Mesh(plane, shader({ uAim: uniforms.uAim }, `uniform float uAim;
          void main() { float r = length(vUv * 2.0 - 1.0); gl_FragColor = vec4((vec3(1.0, 0.12, 0.04) * pow(max(1.0 - r, 0.0), 2.0) * 1.6 + vec3(1.0, 0.8, 0.6) * exp(-r * r * 40.0)) * uAim, 1.0);
          #include <colorspace_fragment>
          }`, GLOWING));
        eye.renderOrder = -4;
        // Et rødt skjær bak skipet, så det synes mot det svarte.
        const halo = new THREE.Mesh(eye.geometry, shader({}, `void main() { float r = length(vUv * 2.0 - 1.0); gl_FragColor = vec4(vec3(0.9, 0.12, 0.05) * pow(max(1.0 - r, 0.0), 2.0) * (0.75 + 0.2 * sin(uTime * 5.0)), 1.0);
          #include <colorspace_fragment>
          }`, GLOWING));
        halo.renderOrder = -7;
        halo.scale.set(34, 22, 1);
        root.scale.setScalar(BIG);
        root.add(hull, eye, halo);
        root.visible = false;
        flight.field.add(root);
        return { root, eye, halo, uniforms, ship: null };
      });
    }).catch(console.error);
  }

  send() {
    for (let i = 0; i < WAVES[this.wave]; i++) {
      const model = this.models.find((m) => !m.ship);
      if (!model) break;
      const side = WAVES[this.wave] > 1 ? (i ? 1 : -1) : Math.random() < 0.5 ? -1 : 1;
      const ship = { ship: true, model, side, size: SIZE, at: new THREE.Vector3(), pace: new THREE.Vector3(), health: Math.max(3, Math.round(HEALTH * rules().tough)), age: -0.55 * i, state: 'kommer', far: between(FAR), phase: Math.random() * 6.28, wait: 0.7 + 0.9 * i, aim: 0, hurt: 0, drift: [0, 0] };
      ship.hit = (at) => this.struck(ship, at);
      model.ship = ship;
      this.ships.push(ship);
      this.put(ship, 0);
    }
    this.game.sound.once(this.wave ? 'alarm' : 'sirene');
    this.game.say(this.wave ? 'More of them!' : this.game.inVR ? 'They are after us!\nTrigger: shoot!' : 'They are after us!\nSpace: shoot!', 4);
    this.wave++;
  }

  // Et sted i forhold til dere: til siden, opp og framover langs kursen.
  spot(x, y, far, out) {
    const { flight } = this;
    return out.copy(flight.heading(0, 0)).multiplyScalar(far).add(flight.at).add(v.set(x, y, 0));
  }

  put(ship, delta) {
    const { model: { root, uniforms, eye, halo }, side, age, phase } = ship;
    const before = ship.at.clone();
    const come = smooth(age, 0, COMES);
    const flee = ship.state === 'flykter' ? (ship.left / FLEES) ** 2 : 0;
    const sway = [side * (0.42 * WIDE) + 0.58 * WIDE * Math.sin(age * 0.55 + phase), HIGH * Math.sin(age * 0.8 + 2 * phase)];
    this.spot(mix(side * OUT, sway[0], smooth(come, 0.35, 1)) + 130 * side * flee, mix(OVER, sway[1], smooth(come, 0.35, 1)) + 90 * flee, mix(-BACK, ship.far, come) + 160 * flee, ship.at);
    if (delta > 0) ship.pace.subVectors(ship.at, before).divideScalar(delta);
    root.visible = age > 0;
    ship.ready = age > 0.8 * COMES && ship.state !== 'flykter'; // kan treffes
    root.position.copy(ship.at);
    // Den ligger på skrå mot dere, så dere ser undersiden, og krenger dit den driver.
    root.rotation.set(0.5 + 0.12 * Math.sin(age * 0.9 + phase), age * 0.6, -0.35 * Math.cos(age * 0.55 + phase), 'ZXY');
    this.flight.field.localToWorld(uniforms.uMiddle.value.copy(ship.at));
    uniforms.uAim.value = ship.aim;
    uniforms.uHurt.value = ship.hurt;
    eye.visible = ship.aim > 0;
    eye.position.set(0, -1.6, 0);
    eye.scale.setScalar(3 + 9 * ship.aim);
    eye.quaternion.copy(root.getWorldQuaternion(turn)).invert();
    halo.quaternion.copy(eye.quaternion);
  }

  // Et av skuddene deres traff.
  struck(ship, at) {
    const { game, guns, flight } = this;
    ship.health--;
    ship.hurt = 1;
    guns.flash(at ?? ship.at, 1.5);
    game.sound.from('metall', flight.field.localToWorld(ship.at.clone()).setLength(10).toArray(), { level: 1.4, rate: 1.1, reach: 10 });
    if (ship.health > 0) return;
    this.downed++;
    guns.blow(ship.at, 5, [0.2, 0.22, 0.26]);
    for (const [x, y] of [[4, 1], [-3, -2]]) guns.flash(v.set(x, y, 0).add(ship.at).clone(), 7);
    game.shudder?.(1, 260);
    this.remove(ship);
    this.onChange?.();
  }

  remove(ship) {
    ship.ready = ship.model.root.visible = false;
    ship.model.ship = null;
    this.ships.splice(this.ships.indexOf(ship), 1);
    if (!this.ships.length) this.wait = BREATHER;
  }

  shoot(ship) {
    const { flight, game } = this;
    const from = ship.at.clone().add(v.set(0, -1.6, 1));
    // Det går dit dere hadde vært hvis kursen var den samme som da den siktet. Holder du kursen, treffer det.
    const pace = FAST;
    const goal = ship.mark.at.clone().addScaledVector(ship.mark.way, flight.speed * (LOCKS + from.distanceTo(flight.at) / (pace + flight.speed)));
    if (this.bolts.length >= BOLTS) this.bolts.shift();
    this.bolts.push({ at: from, way: goal.sub(from).normalize(), pace, left: 2.4, near: Infinity });
    game.sound.from('laser', flight.field.localToWorld(from.clone()).setLength(9).toArray(), { level: 1.5, rate: 0.7, reach: 10 });
  }

  // Dere er truffet.
  land(at) {
    const { crack, flight, game } = this;
    this.hits++;
    crack.mesh.visible = true;
    crack.at[crack.count++ % CRACKS].set((Math.random() - 0.5) * 1.15, 0.05 + 0.26 * Math.random(), 0.16 + 0.14 * Math.random());
    game.sound.from('eksplosjon', flight.field.localToWorld(at.clone()).setLength(3).toArray(), { level: 1.3, rate: 1.25, reach: 6 });
    this.onHit();
  }

  update(delta, { sun }) {
    const { flight, crack, red } = this;
    this.sun.value.copy(sun);
    // Sprekkene blir borte når det er over, så rulleteksten kan leses.
    if (this.over && crack.mesh.visible) {
      for (const c of crack.at) c.z *= Math.exp(-1.6 * delta);
      crack.mesh.visible = crack.at.some((c) => c.z > 0.02);
    }
    if (!this.models) return;
    this.time += delta;
    if (!this.over && !this.ships.length && (this.wait -= delta) <= 0) {
      if (this.wave < WAVES.length && this.time < GIVES) this.send();
      else { this.over = true; this.onChange?.(); }
    }
    for (const ship of [...this.ships]) {
      const was = ship.age;
      ship.age += delta;
      ship.hurt = Math.max(0, ship.hurt - 6 * delta);
      if (was < 0.35 * COMES && ship.age >= 0.35 * COMES) this.passes(ship);
      if (this.time > GIVES && ship.state !== 'flykter') Object.assign(ship, { state: 'flykter', left: 0, aim: 0 });
      if (ship.state === 'flykter') { ship.left += delta; if (ship.left > FLEES) { this.remove(ship); continue; } } else if (ship.age > COMES) {
        ship.wait -= delta;
        ship.aim = smooth(-ship.wait, -AIMS, 0);
        if (ship.wait <= LOCKS) ship.mark ??= { at: flight.at.clone(), way: flight.way.clone() };
        if (ship.wait <= 0) { this.shoot(ship); ship.mark = null; ship.wait = AIMS + between(AGAIN) * rules().pause; }
      }
      this.put(ship, delta);
    }
    this.bolts = this.bolts.filter((b) => {
      b.left -= delta;
      b.at.addScaledVector(b.way, b.pace * delta);
      const far = b.at.distanceTo(flight.at);
      if (far < Math.max(HITS, b.pace * delta * 0.6 + 1)) { this.land(b.at); return false; }
      if (far < 12 && !b.heard) { b.heard = true; this.game.sound.from('kast', flight.field.localToWorld(b.at.clone()).toArray(), { level: 1.4, rate: 1.4, reach: 5 }); }
      return b.left > 0;
    });
    this.bolts.forEach((b, i) => red.setMatrixAt(i, place.compose(b.at, turn.setFromUnitVectors(UP, b.way), size.setScalar(1))));
    red.count = this.bolts.length;
    red.visible = red.count > 0;
    red.instanceMatrix.needsUpdate = true;
  }

  // Den suser rett over hodet på dere.
  passes(ship) {
    const { game } = this;
    game.sound.from('ufo', [game.head.x + 2 * ship.side, game.head.y + 2, game.head.z - 1], { level: 2.2, rate: 1.5, reach: 8 });
    game.sound.from('kast', [game.head.x + ship.side, game.head.y + 1.5, game.head.z], { level: 2.4, rate: 0.5, reach: 8 });
    game.shudder?.(0.8, 500);
  }

  dispose() {
    this.gone = true;
    for (const m of [this.red, this.crack.mesh]) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); }
    this.models?.[0].eye.geometry.dispose();
    for (const { root } of this.models ?? []) { root.removeFromParent(); for (const m of root.children) { m.material.dispose(); m.dispose?.(); } }
  }
}
