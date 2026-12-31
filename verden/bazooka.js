// Bazookaen du finner blant vrakene i stormen. Den ligger på skulderen og sikter dit høyre hånd peker. Rakettene søker litt mot målet.
// Etter hvert skudd er røret tomt. Da lyser en rakett foran på siden, og et skinn av den glir bakover til luken og viser hva du skal gjøre.
// Venstre hånd bort til den, og dra den helt bak til luken. Så glir den inn i røret, og luken smeller igjen. Ingen knapp må holdes. Gjør du ingenting, går den inn av seg selv etter en stund.
import * as THREE from 'three';
import { shared } from './flater.js';
import { BRIGHT, Craft, PAINT, STEEL, block, paint } from '../monstre/smie.js';
import { crafted, launcherCraft, rocketCraft } from '../monstre/vaapenformer.js';
import { Booms } from './brak.js';
import { Blasts } from './smell.js';

const FAST = 34;       // meter i sekundet
const AGAIN = 0.9;     // sekunder før den kan skyte igjen, om den er ladd
const RACK = new THREE.Vector3(-0.145, 0.17, -0.31); // der rakettene sitter, sett fra høyre hånd
const HATCH = new THREE.Vector3(-0.1, 0.13, -0.02); // og luken de skal inn i
const REACH = { take: 0.2, along: 0.12, pull: 0.24, least: 0.16, load: 0.14, lose: 0.9 }; // så nær raketten må venstre hånd være, så langt fram og bak langs løpet det gjelder, så langt du må dra, så nær luken den går inn uansett, og så langt unna du mister den
const SLIDE = 0.55;    // sekunder raketten bruker inn i røret når den er i luken
const SELF = 4.5;       // sekunder før den går inn av seg selv i brillene, når du ikke har gjort det
const BIG = 0.8;       // størrelsen på rakettene i stativet
const SHOW = 1.3;      // sekunder mellom hver gang den viser hvordan
const ALONE = 2.2;     // sekunder det tar når det går av seg selv: på skjerm, eller når venstre hånd ikke er å se
export const HELP = 0.12; // så skjevt kan du sikte og fortsatt treffe, i radianer

// Hullet i siden av røret når det er tomt. Det følger det runde røret, og du ser inn på den blanke innsiden med riller, så det aldri er en svart flate.
function breech() {
  const [long, high, r] = [0.24, 0.1, 0.0674];
  const g = new THREE.PlaneGeometry(long, high, 1, 10);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const [z, a] = [p.getX(i), p.getY(i) / r]; p.setXYZ(i, -r * Math.cos(a), r * Math.sin(a), z); }
  g.computeBoundingSphere();
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    vertexShader: 'varying vec3 vAt, vEye; varying vec2 vUv; void main() { vAt = position; vUv = uv; vEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 vAt, vEye; varying vec2 vUv;
    void main() {
      vec2 edge = (0.5 - abs(vUv - 0.5)) * vec2(${long}, ${high});                   // meter inn fra kanten
      vec2 corner = max(vec2(0.018) - edge, 0.0);
      float rim = 0.018 - length(corner);                                             // runde hjørner
      if (min(rim, min(edge.x, edge.y)) < 0.0) discard;
      rim = min(rim, min(edge.x, edge.y));
      vec3 way = normalize(vAt - vEye), from = vAt;
      const float R = 0.058;                                                          // innsiden av røret
      float a = max(dot(way.xy, way.xy), 1e-4), b = dot(from.xy, way.xy), c = dot(from.xy, from.xy) - R * R;
      float t = (-b + sqrt(max(b * b - a * c, 0.0))) / a;
      vec3 hit = from + way * t;
      vec2 n = -hit.xy / R;
      float mouth = exp(-pow(max(abs(hit.z) - 0.10, 0.0) / 0.07, 1.0));                // lyset kommer inn gjennom luken
      float groove = 0.75 + 0.25 * smoothstep(0.25, 0.5, abs(fract(hit.z * 34.0 + atan(hit.y, hit.x) * 0.8) - 0.5));
      float sheen = pow(max(0.0, n.y * 0.55 + 0.45), 1.5) + 0.8 * pow(max(0.0, 1.0 - abs(n.y - 0.25) * 2.2), 3.0);
      vec3 inside = mix(vec3(0.018, 0.022, 0.026), vec3(0.17, 0.19, 0.205), sheen) * groove * (0.18 + 0.82 * mouth);
      vec3 cut = mix(vec3(0.30, 0.25, 0.14), vec3(0.62, 0.52, 0.30), smoothstep(0.0, 0.004, rim)); // messingkanten rundt
      gl_FragColor = vec4(mix(cut, inside, smoothstep(0.0055, 0.0075, rim)), 1.0);
      #include <colorspace_fragment>
    }`,
  }));
  mesh.position.set(0, 0.13, -0.02);
  return mesh;
}

function model(skin) {
  const root = new THREE.Group();
  root.add(crafted(launcherCraft).mesh(skin));
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.08, 24).rotateY(Math.PI).translate(0, 0.13, -0.683), new THREE.MeshBasicMaterial({ color: 0x050505, side: THREE.DoubleSide }));
  root.add(hole);
  // Luken på venstre side av røret: et hull du ser inn i, og et lokk som henger ned når røret er tomt.
  const gap = breech();
  const lid = new Craft();
  lid.put(PAINT, block(0.01, 0.1, 0.25, 0.003), [0.24, 0.28, 0.13], { at: [-0.005, 0.05, 0] });
  lid.put(BRIGHT, block(0.026, 0.012, 0.07, 0.003), STEEL, { at: [-0.018, 0.085, 0] });
  const hatch = lid.mesh(skin);
  hatch.position.set(-0.07, 0.08, -0.02);
  root.add(gap, hatch);
  root.userData = { gap, hatch };
  return root;
}

// Skinnet av raketten som viser vei, og pilene som løper fra stativet til luken.
function guide(rocket) {
  const shine = (geometry, vertex, fragment) => {
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uOn: { value: 0 } }, vertexShader: vertex, fragmentShader: `uniform float uTime, uOn; varying vec2 vAt; varying vec3 vN, vV; ${fragment}`,
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
    }));
    mesh.visible = false;
    mesh.renderOrder = 7;
    return mesh;
  };
  const body = 'varying vec2 vAt; varying vec3 vN, vV; void main() { vAt = uv; vec4 w = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -w.xyz; gl_Position = projectionMatrix * w; }';
  const lure = shine(rocket, body, `void main() {
    float rim = 1.0 - abs(dot(normalize(vN), normalize(vV)));
    gl_FragColor = vec4(mix(vec3(1.0, 0.38, 0.02), vec3(1.0, 0.85, 0.35), rim) * (0.85 + 0.15 * sin(uTime * 9.0)), 0.9 * uOn);
    #include <colorspace_fragment>
  }`);
  const long = HATCH.z - RACK.z + 0.2;
  const arrows = shine(new THREE.PlaneGeometry(long, 0.12).rotateX(-Math.PI / 2).rotateY(-Math.PI / 2).rotateZ(0.7).translate(-0.2, 0.2, (HATCH.z + RACK.z) / 2), body, `void main() {
    float k = fract(vAt.x * 3.0 + abs(vAt.y - 0.5) * 1.1 - uTime * 1.6);
    float arrow = smoothstep(0.30, 0.40, k) * smoothstep(0.85, 0.75, k) * smoothstep(0.5, 0.42, abs(vAt.y - 0.5));
    gl_FragColor = vec4(1.0, 0.55, 0.06, arrow * smoothstep(0.0, 0.15, vAt.x) * smoothstep(1.0, 0.85, vAt.x) * min(1.0, uOn));
    #include <colorspace_fragment>
  }`);
  return { lure, arrows };
}

export class Bazooka {
  // targets() er en liste med { position, radius, hit(sted) }. load er rakettene du begynner med, og most er så mange du kan bære.
  // self er hvor mange sekunder den venter før den lader seg selv i brillene.
  // onEmpty() kalles når du skyter uten å ha noen igjen, og onMiss() når raketten bommer.
  // land er sant der det er gulv og ikke vann under det som smeller.
  constructor(game, group, { targets, puffs, ground, load = 6, most = load, self = SELF, land = false, onEmpty = () => {}, onMiss = () => {} }) {
    Object.assign(this, { game, group, targets, puffs, ground, most, self, onEmpty, onMiss, owned: false, wait: 0, flying: [], down: false, ready: true, empty: 0, opened: 0 });
    this.skin = paint();
    this.root = model(this.skin);
    group.add(this.root);
    this.rocket = crafted(rocketCraft).geometry();
    // Siktet: en ring der raketten treffer. Den blir rød når den har målet.
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.78, 28), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthTest: false, side: THREE.DoubleSide }));
    this.ring.renderOrder = 8;
    this.ring.visible = false;
    group.add(this.ring);
    // Rakettene du har igjen, som prikker rundt siktet og i holderen på siden av løpet.
    this.dots = Array.from({ length: most }, (_, i) => {
      const dot = new THREE.Mesh(new THREE.CircleGeometry(0.075, 10), this.ring.material);
      const a = Math.PI * (0.5 + 0.13 * ((most - 1) / 2 - i)) + Math.PI;
      dot.position.set(Math.cos(a) * 0.98, Math.sin(a) * 0.98, 0);
      dot.renderOrder = 8;
      this.ring.add(dot);
      return dot;
    });
    this.spare = Array.from({ length: most }, (_, i) => {
      const m = new THREE.Mesh(this.rocket, this.skin);
      m.scale.setScalar(BIG);
      m.position.set(i < 3 ? RACK.x : -RACK.x, RACK.y - 0.09 * (i % 3), RACK.z); // de tre første der du ser dem
      this.root.add(m);
      return m;
    });
    // Raketten du holder i venstre hånd mens du lader.
    this.shell = new THREE.Mesh(this.rocket, this.skin);
    this.shell.scale.setScalar(BIG);
    this.shell.visible = false;
    group.add(this.shell);
    Object.assign(this, guide(this.rocket));
    this.root.add(this.lure, this.arrows);
    this.land = land;
    this.blasts = new (land ? Booms : Blasts)(group, shared.uNoise);
    this.after = []; // småsmellene som følger etter et treff
    game.sound?.prepare?.('rakettskudd', 'rakettsmell', 'rakettsmell-2', 'rakettsmell-3');
    this.fill(load);
  }

  // Så mange raketter har du. Svarer med hvor mange det ble plass til.
  fill(n) {
    const was = this.load ?? 0;
    this.load = Math.min(this.most, Math.max(0, n));
    this.rack();
    this.dots.forEach((m, i) => { m.visible = i < this.load; });
    return this.load - was;
  }

  // Den som ligger i røret eller i hånden din, sitter ikke i stativet.
  rack() {
    const left = this.load - (this.ready && this.owned ? 1 : 0) - (this.holding ? 1 : 0);
    this.spare.forEach((m, i) => { m.visible = i < left; });
  }

  // Legger den et sted, så noen kan finne den.
  lie(at, turn) {
    this.root.visible = true;
    this.root.position.copy(at);
    this.root.rotation.set(0.35, turn, 0.3);
  }

  take() {
    this.owned = true;
    this.wait = 0.6;
    this.fresh = 2.4; // rakettene lyser litt, så du ser hvor de sitter
    this.ready = this.load > 0;
    this.rack();
  }

  // Du har den ikke lenger. Modellen blir der den er, så den kan kastes.
  drop() {
    this.owned = this.ring.visible = this.lure.visible = this.arrows.visible = false;
    this.let();
  }

  let() { this.holding = this.shell.visible = false; this.rack(); }

  // Røret er tomt: venstre hånd tar en rakett og drar den inn i luken.
  reload(delta, hand) {
    const { game, root, shell } = this;
    const { gap, hatch } = root.userData;
    const open = this.ready || !this.owned ? 0 : 1;
    this.opened += (open - this.opened) * (1 - Math.exp(-delta * 14));
    hatch.rotation.z = 2.3 * this.opened;
    gap.visible = this.opened > 0.05;
    this.point(delta);
    if (this.ready || !this.load) { this.empty = this.sliding = 0; if (this.holding) this.let(); return; }
    this.empty += delta;
    if (this.sliding > 0) { this.slides(delta); return; }
    if (!game.inVR || !hand) {
      // Går av seg selv: raketten glir bakover fra stativet.
      this.holding = true;
      const t = Math.min(1, Math.max(0, this.empty - 0.35) / (ALONE - SLIDE - 0.35));
      this.show(root.localToWorld(shell.position.lerpVectors(RACK, HATCH, t * t * (3 - 2 * t))));
      if (this.empty > ALONE - SLIDE) this.enters(true);
      return;
    }
    if (!this.knows && this.empty > 0.5 && (this.asked = (this.asked ?? 0) - delta) < 0) { this.asked = 6; game.say('Pull a rocket back!', 3); }
    if (this.empty > this.self - SLIDE) { this.enters(false); return; }
    const palm = hand.position.clone().addScaledVector(hand.direction, 0.06);
    const at = root.worldToLocal(palm.clone());
    if (!this.holding) {
      const near = RACK.clone().setZ(THREE.MathUtils.clamp(at.z, RACK.z - REACH.along, RACK.z + REACH.along));
      if (this.empty < 0.2 || at.distanceTo(near) > REACH.take) return;
      this.holding = true;
      this.from = at.z;
      this.rack();
      game.sound?.from('metall', palm.toArray(), { level: 0.6, rate: 1.7, reach: 2 });
      game.shudder(0.4, 50);
    }
    hand.hold = 1;
    this.show(palm.clone().addScaledVector(shell.position.set(0, 0, -1).applyQuaternion(root.quaternion), 0.09)); // den stikker fram foran hånden
    this.from = Math.min(this.from, at.z); // først fram og så bak er også greit
    const pulled = at.z - this.from;
    if (pulled > REACH.pull || (pulled > REACH.least && at.distanceTo(HATCH) < REACH.load)) this.enters(true); // en hånd som alt er ved luken, må fram og hente først
    else if (at.distanceTo(RACK) > REACH.lose) this.let();
  }

  // Raketten er i luken. yours er om du gjorde det selv.
  enters(yours) {
    const { game, root } = this;
    Object.assign(this, { sliding: SLIDE, holding: true, yours });
    this.lure.visible = this.arrows.visible = false;
    game.sound?.from('metall', root.localToWorld(HATCH.clone()).toArray(), { level: 0.8, rate: 1.25, reach: 2 });
    game.shudder(0.5, 60, 'L');
  }

  // Den glir inn i røret, og så går luken igjen.
  slides(delta) {
    this.sliding -= delta;
    const t = 1 - Math.max(0, this.sliding) / SLIDE;
    this.show(this.root.localToWorld(this.shell.position.set(THREE.MathUtils.lerp(HATCH.x, 0, Math.min(1, t * 2.2)), HATCH.y, HATCH.z - 0.24 * THREE.MathUtils.smoothstep(t, 0.4, 1))));
    if (this.sliding <= 0) { this.sliding = 0; this.shut(this.yours); }
  }

  // Viser hvor rakettene sitter, og hvilken vei de skal.
  point(delta) {
    const { lure, arrows, game } = this;
    this.fresh = Math.max(0, (this.fresh ?? 0) - delta);
    const load = !this.ready && this.load > 0 && game.inVR && !(this.sliding > 0);
    lure.visible = (load && !this.holding) || (this.fresh > 0 && this.load > 0);
    arrows.visible = load;
    const { uTime, uOn } = lure.material.uniforms;
    uTime.value += delta;
    arrows.material.uniforms.uTime.value = uTime.value;
    arrows.material.uniforms.uOn.value = this.holding ? 1 : 0.75;
    const at = load ? (this.empty % SHOW) / SHOW : 0;
    const t = THREE.MathUtils.smoothstep(at, 0.35, 0.85);
    lure.position.lerpVectors(RACK, HATCH, t);
    lure.position.x -= 0.05 * Math.sin(Math.PI * t) + 0.004;
    lure.scale.setScalar(BIG * 1.06 + (at < 0.35 ? 0.1 * Math.sin((Math.PI * at) / 0.35) : 0));
    uOn.value = load ? 1 - THREE.MathUtils.smoothstep(at, 0.85, 1) : Math.min(1, this.fresh * 2) * (0.5 + 0.5 * Math.sin(this.fresh * 8));
    if (load && !this.holding && at < (this.was ?? 1)) game.sound?.from('metall', this.root.localToWorld(RACK.clone()).toArray(), { level: 0.45, rate: 2.1, reach: 2 });
    this.was = load ? at : 1;
  }

  show(at) {
    const { shell, root } = this;
    shell.visible = true;
    shell.position.copy(at);
    shell.quaternion.copy(root.quaternion);
    this.rack();
  }

  // Luken smeller igjen, og den er klar.
  // yours er om du gjorde det selv.
  shut(yours = true) {
    const { game } = this;
    this.ready = true;
    if (yours) this.knows = true;
    this.wait = 0.15;
    this.let();
    game.sound?.from('metall', this.root.localToWorld(HATCH.clone()).toArray(), { level: 1.1, rate: 0.8, reach: 2 });
    game.sound?.once('knapp');
    game.shudder(0.7, 90);
  }

  sheathe() { this.ring.visible = this.shell.visible = false; if (this.owned) this.root.visible = false; }

  trigger(side) {
    for (const s of this.game.renderer.xr.getSession?.()?.inputSources ?? []) if ({ left: 'L', right: 'R' }[s.handedness] === side) return Boolean(s.gamepad?.buttons[0]?.pressed);
    return false;
  }

  // Svarer sant når du skyter.
  carry(delta, hands, camera, clicked) {
    const { game, root } = this;
    if (!this.owned) return false;
    const hand = hands.R;
    root.visible = !game.inVR || Boolean(hand);
    this.wait = Math.max(0, this.wait - delta);
    if (root.visible) this.shell.visible = this.holding ?? false;
    this.kick = Math.max(0, (this.kick ?? 0) - delta * 4);
    if (game.inVR && !hand) { this.ring.visible = this.shell.visible = false; return false; } // hånden er ute av syne et øyeblikk
    const way = new THREE.Vector3();
    if (hand) {
      way.copy(hand.direction);
      hand.hold = 1;
      root.position.copy(hand.position);
    } else {
      camera.getWorldDirection(way);
      root.position.set(0.2, -0.27, -0.2).applyMatrix4(camera.matrixWorld);
    }
    // Båten kaster på seg, og løpet er tungt å holde i ro.
    if (this.sway) way.addScaledVector(new THREE.Vector3(-way.z, 0, way.x).normalize(), this.sway.x).add(new THREE.Vector3(0, this.sway.y, 0)).normalize();
    root.up.set(0, 1, 0);
    root.lookAt(root.position.clone().sub(way)); // munningen er mot minus z
    root.position.addScaledVector(way, -0.09 * this.kick);
    root.updateMatrixWorld(true);
    this.ring.visible = root.visible;
    if (!root.visible) return false;
    this.reload(delta, hands.L);
    const muzzle = root.localToWorld(new THREE.Vector3(0, 0.13, -0.75));
    let goal = null;
    const eye = game.inVR ? muzzle : game.head; // på skjerm sikter du midt i bildet
    let best = this.help ?? HELP;
    for (const t of this.targets()) {
      if (t.closed) continue; // den holder armene foran
      const to = t.position.clone().sub(eye);
      const off = Math.max(0, to.angleTo(way) - Math.atan(t.radius / to.length()));
      if (off < best) { best = off; goal = t; }
    }
    const spot = goal ? goal.position.clone() : eye.clone().addScaledVector(way, 30);
    this.ring.position.lerp(spot, Math.min(1, delta * 16));
    this.ring.lookAt(game.head);
    this.ring.scale.setScalar(this.ring.position.distanceTo(game.head) * 0.055 * (1 + 0.8 * (this.wait / AGAIN)));
    this.ring.material.color.set(!this.load || !this.ready ? 0x8a8a84 : goal ? 0xff3a20 : 0xffffff);
    this.ring.material.opacity = this.wait || !this.ready ? 0.3 : 0.85;
    const pressed = game.inVR ? this.trigger('R') : clicked;
    const fire = pressed && !this.down && !this.wait;
    this.down = game.inVR && pressed;
    if (!fire) return false;
    if (!this.load) {
      this.wait = 0.4;
      game.sound.once('knapp');
      this.onEmpty();
      return false;
    }
    if (!this.ready) { this.wait = 0.3; if (game.inVR) game.sound.once('knapp'); return false; }
    this.ready = false;
    this.fill(this.load - 1);
    this.wait = AGAIN;
    this.kick = 1;
    const mesh = new THREE.Mesh(this.rocket, this.skin);
    mesh.position.copy(muzzle);
    this.group.add(mesh);
    this.flying.push({ mesh, way: way.clone(), goal, left: 3 });
    game.sound.once('rakettskudd');
    game.sound.once('bazooka'); // suset etter smellet
    game.shudder(1, 260);
    const back = root.localToWorld(new THREE.Vector3(0, 0.13, 0.9));
    for (let i = 0; i < 4; i++) this.puffs.puff(back.x, back.y, back.z, 0.9, 1, -way.x * (3 + 2 * i), 0.4, -way.z * (3 + 2 * i));
    return true;
  }

  fly(delta) {
    for (const f of [...this.flying]) {
      const { position } = f.mesh;
      f.left -= delta;
      if (f.goal) f.way.lerp(f.goal.position.clone().sub(position).normalize(), Math.min(1, delta * 3 * (f.fast ?? FAST) / FAST)).normalize();
      const before = position.clone();
      position.addScaledVector(f.way, (f.fast ?? FAST) * delta);
      f.mesh.lookAt(position.clone().sub(f.way));
      f.smoke = (f.smoke ?? 0) - delta;
      if (f.smoke < 0) { f.smoke = 0.035; this.puffs.puff(before.x, before.y, before.z, 0.7, 1.1, 0, 0.3, 0); }
      const hit = this.targets().find((t) => {
        const line = new THREE.Line3(before, position);
        return line.closestPointToPoint(t.position, true, new THREE.Vector3()).distanceTo(t.position) < t.radius;
      });
      if (!hit && f.left > 0 && position.y > Math.max(-0.3, this.ground(position.x, position.z))) continue;
      this.burst(position, hit ? (this.land ? 5.2 : 6.2) : 3.2, Boolean(hit));
      if (hit) hit.hit(position.clone()); else this.onMiss();
      f.mesh.removeFromParent();
      this.flying.splice(this.flying.indexOf(f), 1);
    }
    for (const a of [...this.after]) if ((a.wait -= delta) < 0) { this.after.splice(this.after.indexOf(a), 1); this.blasts.burst(a.at, a.size, true); }
    this.blasts.update(this.game.head);
  }

  // hit er sant når raketten traff blekkspruten.
  burst(at, size, hit) {
    const wet = this.sea !== false && !hit && at.y < 3; // i arenaen er det sand og ikke vann
    this.blasts.burst(at, size, hit, this.land ? this.ground(at.x, at.z) : undefined);
    const { puffs } = this;
    // Treffer den monsteret i sjøen, går det to smell til inn i kroppen like etter.
    if (hit && !this.land) for (const [wait, big] of [[0.13, 0.62], [0.3, 0.8]]) this.after.push({ wait, size: size * big, at: at.clone().add(new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.9 - 0.1, Math.random() - 0.5).multiplyScalar(size * 0.9)) });
    for (let i = 0; i < 9; i++) { const a = i * 0.7; puffs.puff(at.x, at.y, at.z, size * 0.8, 2, Math.cos(a) * size * 1.2, 1 + 2 * Math.random(), Math.sin(a) * size * 1.2); }
    // I vannet slår den opp en søyle som faller ned igjen.
    if (wet) for (let i = 0; i < 9; i++) puffs.puff(at.x + (Math.random() - 0.5) * 1.6, 0.6 + i * 0.5, at.z + (Math.random() - 0.5) * 1.6, 2.4 + 0.2 * i, 1.5 + 0.08 * i, (Math.random() - 0.5) * 2, 9 + 1.3 * i, (Math.random() - 0.5) * 2);
    const { sound } = this.game;
    const spot = at.toArray();
    sound.from('rakettsmell', spot, { level: hit ? 3.6 : 2.6, rate: hit ? 0.9 : 1.05, reach: 18 });
    if (hit) sound.from('titantramp', spot, { level: 2, rate: 0.7, reach: 16 }); // dypet i smellet
    if (wet) sound.from('plaskstor', spot, { level: 1.6, rate: 0.8, reach: 10 });
    this.game.shudder(hit ? 1 : 0.6, hit ? 480 : 300);
  }

  clear() { for (const f of this.flying) f.mesh.removeFromParent(); this.flying = []; this.after = []; this.blasts.clear(); }
}
