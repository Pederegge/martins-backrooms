// Apen våkner på bordet i lobbyen. Først ligger du og ser i taket, så setter du deg opp og ser deg selv i speilet,
// og så står du på gulvet og kan styre selv. Du flyttes bare mens øynene er lukket, så ingen blir svimle i brillene.
import * as THREE from 'three';
import { TOP } from './lobby.js';

// Når ting skjer, i sekunder: øynene glir opp, et tungt blunk, du setter deg opp, og du kommer deg ned på gulvet.
const [OPEN, HEAVY, SIT, DOWN] = [0.3, 1.7, 3.1, 5];
const BLINK = 0.16;    // så lenge tar det å lukke øynene
const LYING = TOP + 0.3;  // hvor høyt øynene er når du ligger
const LEAN = 1.02;     // hvor mye du ser oppover da. Litt under loddrett, så du ser rommet også

const smooth = THREE.MathUtils.smoothstep;
const aside = new THREE.Vector3(1, 0, 0);

// Øyelokkene. De måles i vinkler ut fra øynene, så de står likt for begge øynene i brillene.
const eyelids = () => {
  const lids = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { uOpen: { value: 0 }, uHaze: { value: 1 } },
    vertexShader: 'varying vec3 vWay; void main() { vWay = (inverse(projectionMatrix) * vec4(position.xy, 1.0, 1.0)).xyz; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform float uOpen, uHaze; varying vec3 vWay;
      void main() {
        vec2 p = vWay.xy / -vWay.z;
        float gap = 2.6 * uOpen * (1.0 - 0.22 * p.x * p.x);
        float shut = smoothstep(gap - 0.05 - 0.45 * uOpen, gap + 0.02, abs(p.y + 0.12 * (1.0 - uOpen)));
        if (uOpen <= 0.0) shut = 1.0;
        gl_FragColor = vec4(vec3(0.42, 0.45, 0.4) * uHaze * (1.0 - shut), max(shut, 0.4 * uHaze));
      }`,
    transparent: true, premultipliedAlpha: false, depthTest: false, depthWrite: false,
  }));
  lids.frustumCulled = false;
  lids.renderOrder = 1001;
  return lids;
};

export class Waking {
  // done kalles når du er oppe. Uten den står du på gulvet med en gang.
  constructor(game, done = () => game.up()) {
    this.game = game;
    this.awake = done;
    this.time = 0;
    this.pose = '';
    this.done = new Set();
    this.music = 'lobby';
    this.hands = true;    // armene synes i brillene
    this.mirrored = true; // speilet viser deg mens du våkner
    game.trip = { kind: 'slutt', time: 0, moved: true, speed: 0 }; // i jungelen kunne du styre selv, og det kan du ikke her
    game.arms.letGo();
    this.lids = eyelids();
    game.camera.add(this.lids);
    // Nøkkelstasjonen står der du ligger. Den kommer på plass igjen når du er på gulvet.
    this.station = game.quest.table;
    if (this.station) this.station.visible = false;
    const { group, position } = game.quest.lobby;
    this.room = group;
    this.middle = group.worldToLocal(position.clone()).z;
    this.lie();
    this.update(0);
  }

  // Flytter deg så øynene er på et sted i lobbyen og ser mot speilet. lean er hvor mye du er lent bakover.
  put(z, height, lean) {
    const { game, room } = this;
    const { body, camera, inVR } = game;
    if (!inVR) camera.rotation.set(0, 0, 0);
    camera.updateMatrix();
    const look = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    // Hodet kan være vridd i stua. Det skal ikke bety noe for hvor bordet er.
    const turned = inVR ? Math.atan2(-look.x, -look.z) : 0;
    body.quaternion.copy(room.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(aside, lean)).multiply(new THREE.Quaternion().setFromAxisAngle(THREE.Object3D.DEFAULT_UP, -turned));
    body.position.set(0, 0, 0);
    body.updateMatrixWorld(true);
    const eyes = camera.getWorldPosition(new THREE.Vector3());
    body.position.copy(room.localToWorld(new THREE.Vector3(0, height, z))).sub(eyes);
    this.settle();
  }

  settle() {
    const { game } = this;
    game.body.updateMatrixWorld(true);
    game.head.setFromMatrixPosition(game.camera.matrixWorld);
    game.forward.set(0, 0, -1).transformDirection(game.camera.matrixWorld);
  }

  lie() {
    this.pose = 'ligger';
    this.put(this.middle - 0.02, LYING, LEAN);
  }

  sit() {
    this.pose = 'sitter';
    this.put(this.middle - 0.3, TOP + (this.game.me?.height ?? 0.75), 0);
  }

  once(name, when) {
    if (this.time < when || this.done.has(name)) return;
    this.done.add(name);
    this.game.sound.once(name);
  }

  update(delta) {
    const { game, lids } = this;
    if (game.light) return; // lyset er pause her også
    this.time += delta;
    const t = this.time;
    this.once('sjimp-vaakne', 0.1);
    this.once('sjimp-klynk2', SIT + 0.5); // den ser stubbene sine
    if (t >= SIT && this.pose === 'ligger') this.sit();
    if (t >= DOWN) { this.finish(); return; }
    const shut = (at, slow = 1) => 1 - smooth(Math.abs(t - at), 0.05, BLINK * slow);
    lids.material.uniforms.uOpen.value = smooth(t, OPEN, OPEN + 0.9) * (1 - Math.max(0.85 * shut(HEAVY, 2.2), shut(SIT, 1.5), shut(DOWN)));
    lids.material.uniforms.uHaze.value = 1 - smooth(t, OPEN, HEAVY + 0.8);
    if (!game.inVR) game.camera.rotation.set(this.pose === 'ligger' ? -0.12 * smooth(t, HEAVY, SIT) : -1.05 * smooth(t, SIT + 0.1, SIT + 0.6) * (1 - smooth(t, DOWN - 0.9, DOWN - 0.4)), 0, 0);
    this.settle();
    this.rest();
  }

  // Kroppen ligger på bordet med stubbene mot speilet. Ellers står den rett opp og ned under hodet.
  rest() {
    const { game, game: { me, head, inVR }, room } = this;
    if (!me) return;
    me.root.visible = true;
    if (this.pose !== 'ligger') return;
    me.root.quaternion.copy(room.quaternion).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, Math.PI, 0, 'XYZ')));
    me.root.position.copy(head).sub(new THREE.Vector3(0, me.height + 0.08, 0.2).applyQuaternion(me.root.quaternion));
    me.root.updateWorldMatrix(true, true);
    // Hendene der de er i rommet nå. held er målt i stua, og da strakk armene seg mot et sted langt utenfor bordet.
    const hands = inVR ? game.hands() : {};
    for (const side in hands) { me.figure.bones[`Overarm${side}`]?.scale.setScalar(1); me.reach(side, hands[side], 1); }
  }

  finish() {
    if (this.over) return;
    this.over = true;
    this.awake();
  }

  dispose() {
    this.over = true;
    if (this.station) this.station.visible = true;
    this.lids.removeFromParent();
    this.lids.geometry.dispose();
    this.lids.material.dispose();
    this.game.body.rotation.set(0, 0, 0);
  }
}
