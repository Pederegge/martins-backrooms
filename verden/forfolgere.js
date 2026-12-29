// Romskipet som jager dere etter at dere er ute av tunnelen. Det kommer bakfra, rett over kalesjen, legger seg foran dere og skyter. Det er bare ett, og det er stort.
// Et rødt lys under skipet vokser før hvert skudd, og svinger du unna, bommer det. Treffer det, smeller det i cockpiten og glasset sprekker, men det koster ikke liv.
// Du skyter det ned med kanonene, se jagerskudd.js. Da brenner det og går i lufta, se romsmell.js. Er du ikke ferdig i tide, treffer en komet det, så det smeller uansett.
import * as THREE from 'three';
import { crackedGlass } from '../monstre/vindu.js';
import { GLOWING, shader } from './kosmos.js';
import { baked, loadBaked } from './metall.js';
import { rules } from './nivaa.js';
import { Doom } from './romsmell.js';

const FIRST = 14;            // sekunder ute i rommet før det kommer. Først flyr dere ut av steinene og vekk fra skipet deres (Peder 29.12.2026)
export const CLEAR = 8;      // og så lenge er det nye steiner
const GIVES = FIRST + 34;    // etter så lenge er det slutt på det uansett
const COMES = 2.3;           // så lenge bruker de på å fly forbi deg og legge seg foran
const HEALTH = 62;           // skudd det tåler
const WORN = 0.5;            // er det mindre enn så mye igjen, brenner det her og der, og det skyter oftere
const BIG = 2.1;             // så mye større enn romskipet i åpningen er det
const SIZE = 11.5;              // og så stort er skipet for skuddene, i meter
const [BACK, OVER, OUT] = [70, 12, 8]; // der de kommer fra: bak deg, over deg og til siden
const FAR = [62, 74];        // så langt foran deg ligger de
const [WIDE, HIGH] = [16, 6]; // så langt fra kursen driver de, i meter
const AIMS = 0.9;            // så lenge vokser lyset før det smeller
const AGAIN = [1.5, 2.7];    // sekunder mellom skuddene
const LOCKS = 0.4;           // så lenge før skuddet har den bestemt seg for hvor det går, så du rekker å svinge unna
const FAST = 70;             // så fort kommer skuddet mot deg, i meter i sekundet
const HITS = 2.7;            // så nær deg må det være for å treffe
const BOLTS = 6;
const CRACKS = 5;            // så mange sprekker blir det i glasset

const smooth = THREE.MathUtils.smoothstep;
const mix = THREE.MathUtils.lerp;
const between = ([a, b]) => a + (b - a) * Math.random();
const [v, place, turn, size, UP] = [new THREE.Vector3(), new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3(0, 0, -1)];

// Sola lyser på skroget, og lampene i kanten er røde. uAim er det røde lyset før skuddet, og uHurt er glimtet når du treffer.
const LIGHTS = /* glsl */`
  uniform sampler2D uNoise;
  uniform vec3 uMiddle, uSun; uniform float uAim, uHurt, uBurn;
  vec3 light(vec3 at, vec3 n, vec3 v, vec3 base, vec3 f0, float rough) {
    vec3 c = base * vec3(0.3, 0.34, 0.42) * (0.75 + 0.35 * n.y);
    c += spill(uSun * 90.0, vec3(2.4, 2.1, 1.8), 0.0, n, v, base, f0, rough);
    return c + base * vec3(3.0, 0.5, 0.2) * uAim * max(-n.y, 0.0) + (base * 1.6 + vec3(0.05, 0.03, 0.015)) * uHurt;
  }`;
const GLOW = /* glsl */`
  vec3 from = vP - uMiddle;
  float char_ = texture2D(uNoise, vO.xz * 0.11 + vO.y * 0.2).r;
  c = mix(c, c * 0.25, uBurn) + (vec3(1.0, 0.2, 0.02) * 1.5 + vec3(0.3, 0.2, 0.04) * uBurn * sin(uTime * 9.0 + char_ * 30.0)) * smoothstep(0.7 - 0.12 * uBurn, 0.82 - 0.12 * uBurn, char_) * uBurn;
  c += (1.0 - uBurn) * data.r * vec3(1.0, 0.13, 0.05) * (1.5 + 1.2 * sin(uTime * 7.0 + atan(from.z, from.x) * 3.0) + 3.0 * uAim);`;

export const loadPursuers = (renderer) => loadBaked('ufo', renderer);

export class Pursuers {
  // onHit kalles når et skudd treffer dere, og onChange når skipet er skutt ned og når det er over. onWave er når ringen av ild når dere. glass er { group, width, height }: ruta foran deg.
  constructor(game, flight, guns, glass, { onHit, onChange, onWave }) {
    Object.assign(this, { game, flight, guns, onHit, onChange, onWave, ships: [], bolts: [], sent: false, wait: FIRST, time: 0, downed: 0, hits: 0, luck: false });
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
      this.model = (() => {
        const root = new THREE.Group();
        const uniforms = { uMiddle: { value: new THREE.Vector3() }, uSun: this.sun, uAim: { value: 0 }, uHurt: { value: 0 }, uBurn: { value: 0 } };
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
        return { root, eye, halo, hull, uniforms };
      })();
      this.blast = new Doom(game, flight, { hull: this.model.hull, scale: BIG, sun: this.sun });
      this.blast.onPop = (at, big) => guns.flash(at, big);
      game.cold = true; // alt til smellen gjøres klart nå, så det ikke hakker
    }).catch(console.error);
  }

  send() {
    const [model, side] = [this.model, Math.random() < 0.5 ? -1 : 1];
    const health = Math.max(8, Math.round(HEALTH * rules().tough));
    const ship = { ship: true, model, side, size: SIZE, at: new THREE.Vector3(), pace: new THREE.Vector3(), health, whole: health, age: 0, state: 'kommer', far: between(FAR), phase: Math.random() * 6.28, wait: 0.7, aim: 0, hurt: 0, burns: 0, smoke: 0 };
    ship.hit = (at) => this.struck(ship, at);
    this.ships.push(ship);
    this.put(ship, 0);
    this.sent = true;
    this.game.sound.once('sirene');
    this.game.say('It is after us!\nShoot it down!', 3);
    this.onChange?.();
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
    const sway = [side * (0.42 * WIDE) + 0.58 * WIDE * Math.sin(age * 0.55 + phase), HIGH * Math.sin(age * 0.8 + 2 * phase)];
    this.spot(mix(side * OUT, sway[0], smooth(come, 0.35, 1)), mix(OVER, sway[1], smooth(come, 0.35, 1)), mix(-BACK, ship.far, come), ship.at);
    if (delta > 0) ship.pace.subVectors(ship.at, before).divideScalar(delta);
    root.visible = age > 0;
    ship.ready = age > 0.8 * COMES && ship.state !== 'brenner'; // kan treffes
    root.position.copy(ship.at);
    // Den ligger på skrå mot dere, så dere ser undersiden, og krenger dit den driver.
    root.rotation.set(0.5 + 0.12 * Math.sin(age * 0.9 + phase), age * 0.6, -0.35 * Math.cos(age * 0.55 + phase) + 0.5 * ship.burns * Math.sin(age * 9), 'ZXY');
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
    guns.flash(at ?? ship.at, 2.2);
    if (at) guns.chip(at, 0.9, 3, [0.24, 0.25, 0.29]);
    game.sound.from('metall', flight.field.localToWorld(ship.at.clone()).setLength(10).toArray(), { level: 1.4, rate: 1.1, reach: 10 });
    if (ship.health <= 0) this.doom(ship);
  }

  // Nå går det. Først brenner det, og så smeller det, se romsmell.js.
  doom(ship) {
    if (ship.state === 'brenner') return;
    this.downed++;
    Object.assign(ship, { state: 'brenner', aim: 0, ready: false });
    this.blast.begin(ship);
    this.onChange?.();
  }

  // Skipet brenner eller er i stykker.
  burn(ship, delta) {
    const { model: { root, uniforms, eye, halo } } = ship;
    const what = this.blast.update(delta);
    ship.burns = Math.min(1, ship.burns + delta / 1.2);
    uniforms.uBurn.value = ship.burns;
    if (!this.blast.blown) { this.put(ship, delta); return; }
    eye.visible = halo.visible = false;
    uniforms.uHurt.value = 0;
    root.position.copy(this.blast.at);
    this.flight.field.localToWorld(uniforms.uMiddle.value.copy(root.position));
    if (what === 'ring') this.onWave?.();
    if (what === 'ferdig') { root.visible = false; this.ships.length = 0; this.over = true; this.onChange?.(); }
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
    const { flight, crack, guns, red } = this;
    this.sun.value.copy(sun);
    // Sprekkene blir borte når det er over, så rulleteksten kan leses.
    if (this.over && crack.mesh.visible) {
      for (const c of crack.at) c.z *= Math.exp(-1.6 * delta);
      crack.mesh.visible = crack.at.some((c) => c.z > 0.02);
    }
    this.time += delta;
    if (!this.model) { if (this.time > GIVES && !this.over) { this.over = true; this.onChange?.(); } return; } // skipet kom aldri fram
    if (!this.sent && (this.wait -= delta) <= 0) this.send();
    for (const ship of [...this.ships]) {
      const was = ship.age;
      ship.age += delta;
      ship.hurt = Math.max(0, ship.hurt - 6 * delta);
      if (was < 0.35 * COMES && ship.age >= 0.35 * COMES) this.passes(ship);
      if (this.time > GIVES && ship.state !== 'brenner') { this.luck = true; guns.flash(ship.at, 9); this.game.say('A comet hit it!', 2.5); this.doom(ship); }
      if (ship.state === 'brenner') { this.burn(ship, delta); continue; }
      const worn = ship.health < WORN * ship.whole;
      if (worn && (ship.smoke -= delta) < 0) {
        ship.smoke = 0.25 + 0.35 * Math.random();
        guns.flash(v.randomDirection().multiply(size.set(10, 2, 10)).add(ship.at), 2 + 2 * Math.random());
      }
      if (ship.age > COMES) {
        ship.wait -= delta;
        ship.aim = smooth(-ship.wait, -AIMS, 0);
        if (ship.wait <= LOCKS) ship.mark ??= { at: flight.at.clone(), way: flight.way.clone() };
        if (ship.wait <= 0) { this.shoot(ship); ship.mark = null; ship.wait = AIMS + between(AGAIN) * rules().pause * (worn ? 0.6 : 1); }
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
    this.blast?.dispose();
    if (!this.model) return;
    this.model.eye.geometry.dispose();
    this.model.root.removeFromParent();
    for (const m of this.model.root.children) { m.material.dispose(); m.dispose?.(); }
  }
}
