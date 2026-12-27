// De tre prosjektørene som holder arenaen oppe. De henger usynlige i lufta til noen har hacket terminalen, se terminal.js.
// Den ene lager himmelen, den andre murene, og den tredje sanden. Du skyter dem ned i den rekkefølgen du vil.
import * as THREE from 'three';
import * as look from './flater.js';
import { GROUND, SKY, WALLS } from './illusjon.js';
import { Backdrops } from './kulisser.js';

const HITS = 2;       // så mange treff tåler hver av dem. Et stort skudd teller som tre
const SHOWS = 1.1;    // sekunder fra de er usynlige til de er helt der
const FALLS = 9.8;
const LIES = 6;       // så lenge ligger den i sanden før den er borte
// Hva den lager, hvor den henger, og hvor lyset fra den går.
const SPOTS = [
  { part: SKY, at: [25.5, 8.2, 27], to: [23, 21, 21], wide: 5 },
  { part: WALLS, at: [40.5, 8.2, 27], to: [54, 6.5, 24], wide: 4 },
  { part: GROUND, at: [33, 9.6, 23.5], to: [33, 0, 27], wide: 4.5 },
];
const V = (...a) => new THREE.Vector3(...a);
const smooth = THREE.MathUtils.smoothstep;

// Et ringformet stativ med tre armer rundt kula, og en linse i bunnen.
function frame() {
  const parts = [
    new THREE.TorusGeometry(0.86, 0.075, 10, 40).rotateX(Math.PI / 2),
    new THREE.CylinderGeometry(0.5, 0.34, 0.3, 24).translate(0, 0.78, 0),
    new THREE.CylinderGeometry(0.24, 0.42, 0.26, 24).translate(0, -0.72, 0),
  ];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * 2 * Math.PI;
    parts.push(new THREE.BoxGeometry(0.11, 1.5, 0.16).translate(0, 0, 0.72).rotateY(a), new THREE.BoxGeometry(0.34, 0.09, 0.5).translate(0, 0.08, 1.12).rotateY(a), new THREE.CylinderGeometry(0.14, 0.11, 0.3, 14).translate(0, 0.02, 1.36).rotateY(a));
  }
  return look.join(parts);
}

// Kula av strøm i midten. Den blir rød når den er skadet.
function orb() {
  return new THREE.ShaderMaterial({
    uniforms: { ...look.shared, uHurt: { value: 0 }, uFlash: { value: 0 } },
    vertexShader: 'varying vec3 vP, vN, vV; void main() { vP = position; vec4 v = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-v.xyz); gl_Position = projectionMatrix * v; }',
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform float uTime, uHurt, uFlash; varying vec3 vP, vN, vV;
      void main() {
        vec2 uvN = vec2(atan(vP.z, vP.x) * 0.32, vP.y * 0.8);
        float a = texture2D(uNoise, uvN + vec2(uTime * 0.09, 0.0)).r - texture2D(uNoise, uvN * 1.7 - vec2(0.0, uTime * 0.13)).g;
        float bolt = smoothstep(0.05, 0.0, abs(a));
        vec3 base = mix(vec3(0.16, 1.0, 0.68), vec3(1.0, 0.2, 0.06), uHurt);
        float face = max(dot(normalize(vN), normalize(vV)), 0.0);
        vec3 c = base * (0.12 + 0.6 * pow(1.0 - face, 3.0) + 1.3 * bolt) + mix(base, vec3(1.0), 0.35) * pow(face, 7.0) * 1.7 + mix(base, vec3(0.7), 0.4) * bolt * face + uFlash * vec3(0.7);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

// Lyset fra linsen. Det er tettest ved prosjektøren og flimrer litt, som i en kino.
function ray() {
  return new THREE.ShaderMaterial({
    uniforms: { ...look.shared, uOn: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vUv; varying vec3 vN, vV; void main() { vUv = uv; vec4 v = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -v.xyz; gl_Position = projectionMatrix * v; }',
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform float uTime, uOn; varying vec2 vUv; varying vec3 vN, vV;
      void main() {
        float thin = abs(dot(normalize(vN), normalize(vV)));
        float streak = 0.55 + 0.9 * texture2D(uNoise, vec2(vUv.x * 5.0, uTime * 0.05)).r;
        gl_FragColor = vec4(vec3(0.25, 1.0, 0.75) * thin * thin * streak * (0.3 * vUv.y * vUv.y + 0.03) * uOn * smoothstep(0.6, 3.0, length(vV)), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

class Projector {
  constructor(parent, metal, { part, at, to, wide }, i) {
    Object.assign(this, { part, home: V(...at), hits: 0, state: 'skjult', time: 0, speed: 0, seed: i * 2.1, spin: V(0.9 - 0.6 * i, 0.3, 0.7 * (i - 1) || 0.4) });
    this.root = new THREE.Group();
    this.root.position.copy(this.home);
    this.root.visible = false;
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(0.56, 32, 20), orb());
    this.root.add(new THREE.Mesh(frame(), metal), this.ball);
    const way = V(...to).sub(this.home);
    this.light = new THREE.Mesh(new THREE.CylinderGeometry(0.3, wide, way.length(), 28, 1, true).translate(0, -way.length() / 2, 0), ray());
    this.light.quaternion.setFromUnitVectors(V(0, -1, 0), way.normalize());
    this.light.visible = false;
    this.light.position.copy(this.home);
    this.light.renderOrder = 4;
    this.halo = look.billboards([{ place: [0, 0, 0, 0], size: [6, 6], tint: [0.25, 2.6, 1.2, 0] }], look.halo());
    // Skinn blir vanligvis borte på 24 meter. Dette må synes fra hele arenaen.
    this.halo.material.vertexShader = this.halo.material.vertexShader.replace('vDist < 24.0', 'vDist < 70.0');
    this.halo.position.copy(this.home);
    this.halo.visible = false;
    parent.add(this.root, this.light, this.halo);
    this.target = { position: this.root.position, radius: 1.05 };
  }

  show() { Object.assign(this, { state: 'henger', time: 0 }); }

  update(delta, game) {
    if (this.state === 'skjult' || this.state === 'borte') return;
    this.time += delta;
    const { root, light, halo, ball: { material: { uniforms: { uHurt, uFlash } } } } = this;
    uFlash.value = Math.max(0, uFlash.value - delta * 2.5);
    if (this.state === 'henger') {
      const t = look.shared.uTime.value;
      // De blinker noen ganger før de står stille.
      const on = Math.min(1, this.time / SHOWS) * (this.time < SHOWS && Math.sin(this.time * 41 + this.seed) > 0.3 ? 0.35 : 1);
      root.visible = light.visible = halo.visible = on > 0.05;
      root.scale.setScalar(Math.max(0.01, smooth(on, 0, 0.8)));
      root.position.y = this.home.y + 0.22 * Math.sin(t * 0.9 + this.seed);
      halo.position.copy(root.position);
      light.position.copy(root.position);
      root.rotation.set(0.05 * Math.sin(t * 0.7 + this.seed), t * 0.35 + this.seed, 0.05 * Math.cos(t * 0.6));
      light.material.uniforms.uOn.value = on * (this.hits ? 0.5 + 0.5 * Math.abs(Math.sin(t * 23)) : 1);
      return;
    }
    // Skutt ned: den slukner, tipper rundt og slår i bakken.
    uHurt.value = 1;
    light.visible = halo.visible = false;
    if (root.position.y > 0.5) {
      this.speed += FALLS * delta;
      root.position.y = Math.max(0.5, root.position.y - this.speed * delta);
      root.rotation.x += this.spin.x * delta * 2;
      root.rotation.z += this.spin.z * delta * 2;
      this.smoke = (this.smoke ?? 0) - delta;
      if (this.smoke < 0) { this.smoke = 0.08; game.spark?.(root.position.clone(), 8); }
      if (root.position.y > 0.5) return;
      const { x, y, z } = root.position;
      game.sound.from('ras', [x, y, z], { level: 1.8, reach: 12 });
      game.sound.from('metall', [x, y, z], { level: 2, rate: 0.7, reach: 12 });
      game.shudder?.(0.8, 500);
      game.spark?.(V(x, 0.6, z), 60);
      game.world.arena?.crater(x, z, 1.4);
      this.time = 0;
      this.ball.visible = false;
    } else if (this.time > LIES) { root.visible = false; this.state = 'borte'; }
  }
}

export class Projectors {
  // struck(igjen) kalles når en av dem er skutt ned.
  constructor(game, group, illusion, struck) {
    Object.assign(this, { game, illusion, struck });
    this.group = new THREE.Group();
    group.add(this.group);
    const metal = look.prop('#5a6265', { light: [0.5, 0.62, 0.6], shine: 0.9 });
    this.all = SPOTS.map((spot, i) => new Projector(this.group, metal, spot, i));
    this.sets = new Backdrops(this.group);
    game.sound.prepare?.('holo', 'metall', 'ras', 'feltav');
  }

  // De som fortsatt henger der oppe.
  get left() { return this.all.filter((p) => p.state === 'henger'); }

  // Den som henger nærmest deg.
  nearest(head) { return this.left.map((p) => p.root.position).sort((a, b) => a.distanceTo(head) - b.distanceTo(head))[0] ?? null; }

  show() {
    const { game } = this;
    for (const p of this.all) {
      p.show();
      p.target.hit = (force = 1) => this.hit(p, force);
      game.targets.push(p.target);
      game.sound.from('holo', p.home.toArray(), { level: 1.6, reach: 14 });
    }
  }

  hit(p, force) {
    const { game } = this;
    if (p.state !== 'henger') return;
    p.hits += force;
    const { uHurt, uFlash } = p.ball.material.uniforms;
    uFlash.value = 0.9;
    uHurt.value = Math.min(1, p.hits / HITS);
    game.sound.from('metall', p.root.position.toArray(), { level: 1.8, reach: 14 });
    if (p.hits < HITS) return;
    Object.assign(p, { state: 'faller', time: 0 });
    game.targets.splice(game.targets.indexOf(p.target), 1);
    game.spark?.(p.root.position.clone(), 90);
    game.sound.once('feltav');
    this.illusion.drop(p.part);
    if (p.part === WALLS) this.sets.show();
    this.struck(this.left.length);
  }

  update(delta) {
    for (const p of this.all) p.update(delta, this.game);
    this.sets.update(delta, this.game);
  }

  dispose() {
    const { targets } = this.game;
    for (const p of this.all) if (targets?.includes(p.target)) targets.splice(targets.indexOf(p.target), 1);
    this.sets.dispose();
    this.group.removeFromParent();
    this.group.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
  }
}
