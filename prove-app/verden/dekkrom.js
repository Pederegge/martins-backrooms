// Verdensrommet utenfor soldekket. Det er det samme som på flukten hjem, se kosmos.js, men her er det tre steder å reise til.
// Alt er tegnet i en tredel av målene fra filmen, så det får plass innenfor det kameraet ser. Baugen peker mot x, og glasset er mot minus z.
import * as THREE from 'three';
import { GLOWING, Space, earth, loadSpace, planet, restSpace, ringOf, shader } from './kosmos.js';

const SCALE = 0.3;
const FOLLOW = 0.92;             // så mye av bevegelsen din himmelen følger. Resten gjør at planetene flytter seg litt når du går
const MID = new THREE.Vector3(37, 0.9, 3);
const UP = new THREE.Vector3(0, 1, 0);
const LIGHT = new THREE.Vector3(-0.5, 0.42, 0.75).normalize(); // lyset på planetene kommer bakfra, så du ser den lyse siden
const COMET = [9, 20];           // sekunder mellom stjerneskuddene
const { smoothstep } = THREE.MathUtils;

// Stedene. sun er veien til sola, og see er det kikkerten finner der: navnet, tingen og hvor smalt den ser, i grader.
export const PLACES = [
  { name: 'BANANA RINGS', sun: [0.3, 0.5, -0.82], has: { giant: [[250, 6, -190], 74], moon: [[70, 62, -300], 15], gold: [[330, 84, 20], 9] }, galaxy: [[-190, 120, -300], 0.75], see: [['BANANA RINGS', 'giant', 40], ['COCO MOON', 'moon', 9], ['GOLD MOON', 'gold', 5], ['APE GALAXY', 'galaxy', 34]] },
  { name: 'HOME', sun: [0.72, 0.3, -0.62], has: { earth: [[60, -150, -230], 172], moon: [[300, 74, -120], 14] }, galaxy: [[-230, 170, -230], 0.5], see: [['HOME', 'earth', 24], ['THE MOON', 'moon', 9], ['APE GALAXY', 'galaxy', 24]] },
  { name: 'APE GALAXY', sun: [-0.42, 0.55, -0.72], has: { gold: [[215, -46, -240], 42], moon: [[330, 40, -40], 12] }, galaxy: [[150, 104, -290], 1.35], see: [['APE GALAXY', 'galaxy', 60], ['GOLD MOON', 'gold', 24], ['COCO MOON', 'moon', 9]] },
];

export class Outside {
  static async make(renderer) { await loadSpace(renderer); return new Outside(); }

  constructor() {
    this.root = new THREE.Group();
    this.root.scale.setScalar(SCALE);
    const ship = new THREE.Group();
    ship.rotation.y = -Math.PI / 2; // stjernene og hyperfarten kommer mot baugen
    this.root.add(ship);
    const space = this.space = new Space(ship);
    // Det som er langt borte, dreier når dere svinger. Stjernestrekene følger skipet.
    const sky = this.sky = new THREE.Group();
    this.root.add(sky);
    sky.add(space.sky, space.galaxy, space.sun);
    this.light = LIGHT.clone();
    this.sun = new THREE.Vector3(...PLACES[0].sun).normalize();
    const ball = (kind, w = 64, h = 40) => new THREE.Mesh(new THREE.SphereGeometry(1, w, h), planet(kind, this.light));
    const giant = ball(1, 80, 52);
    const ring = ringOf();
    ring.renderOrder = -10;
    giant.add(ring);
    giant.rotation.set(0.32, 0, 0.36);
    this.has = { giant, moon: ball(2), gold: ball(2), earth: earth(this.light) };
    this.has.gold.material.fragmentShader = this.has.gold.material.fragmentShader.replace('float day =', 'c *= vec3(1.75, 1.12, 0.52); float day =');
    this.has.earth.rotation.set(0.5, 2.2, 0.2);
    for (const o of Object.values(this.has)) { o.traverse((m) => { m.frustumCulled = true; }); sky.add(o); }
    space.galaxy.rotation.set(-0.95, 0.42, 0.2);
    this.comet = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), shader({ uAt: { value: 0 } }, `uniform float uAt;
      void main() {
        float head = vUv.x, tail = pow(head, 3.0) * exp(-pow((vUv.y - 0.5) * mix(26.0, 9.0, head), 2.0));
        float core = exp(-dot((vUv - vec2(0.965, 0.5)) * vec2(60.0, 9.0), (vUv - vec2(0.965, 0.5)) * vec2(60.0, 9.0)));
        gl_FragColor = vec4((vec3(0.45, 0.7, 1.0) * tail + vec3(1.0, 0.95, 0.85) * core) * uAt, 1.0);
        #include <colorspace_fragment>
      }`, { ...GLOWING, side: THREE.DoubleSide }));
    this.comet.visible = false;
    this.comet.renderOrder = -9;
    sky.add(this.comet);
    this.wait = 6;
    this.go(0);
  }

  // Setter planetene slik de er på et sted.
  go(n) {
    this.at = n;
    const { has, galaxy, sun } = PLACES[n];
    this.homes = {};
    for (const [name, o] of Object.entries(this.has)) {
      o.visible = Boolean(has[name]);
      if (!has[name]) continue;
      this.homes[name] = new THREE.Vector3(...has[name][0]);
      o.scale.setScalar(has[name][1]);
    }
    this.space.galaxy.position.set(...galaxy[0]);
    this.space.galaxy.scale.setScalar(galaxy[1]);
    this.way = new THREE.Vector3(...sun).normalize();
  }

  // Tingen kikkerten ser på nå, i verden.
  spot(name, out) { return (name === 'galaxy' ? this.space.galaxy : this.has[name]).getWorldPosition(out); }

  update(delta, head, heading, warp) {
    const { root, sky, space, comet } = this;
    root.position.copy(MID).lerp(head, FOLLOW);
    sky.rotation.y = heading;
    this.light.copy(LIGHT).applyAxisAngle(UP, heading);
    this.sun.copy(this.way).applyAxisAngle(UP, heading);
    space.sun.position.copy(this.way).multiplyScalar(370);
    // Planetene blir borte bakover når dere drar, og kommer forfra når dere er framme.
    const gone = smoothstep(warp, 0.02, 0.4);
    for (const [name, home] of Object.entries(this.homes)) {
      const o = this.has[name];
      o.visible = gone < 1;
      o.position.copy(home);
      if (gone) { o.position.applyAxisAngle(UP, heading).add(UP.clone().set((this.leaving ? -1 : 1) * 420 * gone * gone, 0, 0)).applyAxisAngle(UP, -heading); o.scale.setScalar(PLACES[this.at].has[name][1] * (1 - gone)); }
    }
    this.has.giant.rotation.y += delta * 0.006;
    this.has.earth.rotation.y += delta * 0.004;
    space.update(delta, { show: 1, warp, speed: 5 + 420 * warp * warp });
    root.updateMatrixWorld(true);
    space.sun.lookAt(head);
    if (warp > 0) comet.visible = false;
    if (comet.visible) {
      this.flown += delta / 1.7;
      comet.position.copy(this.from).addScaledVector(this.along, this.flown * 190);
      comet.material.uniforms.uAt.value = Math.sin(Math.PI * Math.min(1, this.flown)) * 1.3;
      if (this.flown >= 1) comet.visible = false;
    } else if ((this.wait -= delta) < 0 && !warp) {
      this.wait = THREE.MathUtils.randFloat(...COMET);
      const a = THREE.MathUtils.randFloat(-0.5, 1.5) - heading;
      this.from = new THREE.Vector3(Math.sin(a) * 300, THREE.MathUtils.randFloat(90, 190), -Math.cos(a) * 300);
      const side = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)).multiplyScalar(Math.random() < 0.5 ? -1 : 1);
      this.along = side.addScaledVector(UP, -0.45).normalize();
      const facing = this.from.clone().negate().normalize();
      const up = facing.clone().cross(this.along).normalize();
      comet.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(this.along, up, this.along.clone().cross(up)));
      comet.scale.set(95, 7, 1);
      this.flown = 0;
      comet.visible = true;
    }
  }

  dispose() {
    this.root.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
    this.root.removeFromParent();
    restSpace();
  }
}
