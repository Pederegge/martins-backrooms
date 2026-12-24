// Slutten: du sitter i nødpoden, romskipet blir borte bak deg, og jorden kommer nærmere.
import * as THREE from 'three';
import * as look from './flater.js';

const FLIGHT = 30;      // sekunder til teksten kommer
const END = 41;         // og til det blir mørkt og menyen er tilbake

const roll = (n) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };
const smooth = THREE.MathUtils.smoothstep;

const planet = () => new THREE.ShaderMaterial({
  uniforms: look.shared,
  vertexShader: `varying vec3 vN, vP, vV;
    void main() { vN = normalize(mat3(modelMatrix) * normal); vP = position; vec4 w = modelMatrix * vec4(position, 1.0); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `uniform sampler2D uNoise; uniform float uTime; varying vec3 vN, vP, vV;
    float n3(vec3 p, float s) { vec3 a = abs(normalize(p)); a /= a.x + a.y + a.z; return texture2D(uNoise, p.xy * s).r * a.z + texture2D(uNoise, p.yz * s + 0.3).r * a.x + texture2D(uNoise, p.zx * s + 0.6).r * a.y; }
    void main() {
      vec3 p = normalize(vP);
      float land = n3(p, 0.32) * 0.75 + n3(p, 1.1) * 0.3;
      vec3 c = mix(vec3(0.01, 0.06, 0.2), vec3(0.03, 0.2, 0.36), smoothstep(0.42, 0.56, land));
      c = mix(c, mix(vec3(0.07, 0.2, 0.05), vec3(0.32, 0.26, 0.13), smoothstep(0.6, 0.72, land)), smoothstep(0.555, 0.575, land));
      c = mix(c, vec3(0.85), smoothstep(0.8, 0.9, abs(p.y) + 0.12 * land));
      c = mix(c, vec3(0.95), 0.8 * smoothstep(0.52, 0.68, n3(p + vec3(uTime * 0.002, 0.0, 0.0), 0.62)));
      float day = smoothstep(-0.15, 0.5, dot(vN, normalize(vec3(-0.6, 0.35, 0.7))));
      float rim = pow(1.0 - max(dot(vN, vV), 0.0), 2.5);
      c = c * (0.03 + 1.1 * day) + vec3(0.2, 0.5, 1.0) * rim * (0.1 + 0.9 * day);
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }`,
});

export class Finale {
  constructor(game) {
    this.game = game;
    this.time = 0;
    // Poden bygges rundt hodet ditt der du er, så ingen flyttes. Resten av verden skjules.
    this.hidden = game.scene.children.filter((c) => c !== game.body && c.visible);
    for (const c of this.hidden) c.visible = false;
    this.group = new THREE.Group();
    this.group.position.copy(game.head);
    this.group.rotation.y = Math.atan2(-game.forward.x, -game.forward.z);
    game.scene.add(this.group);
    this.space();
    this.cabin();
    game.sound.once('pod');
    for (const e of game.sound.emitters) game.sound.remove(e);
    game.say('Kjernen virker. Hold deg fast!', 4);
  }

  space() {
    const points = [];
    for (let i = 0; i < 900; i++) {
      const y = roll(i) * 2 - 1;
      const a = roll(i + 0.5) * Math.PI * 2;
      const r = Math.sqrt(1 - y * y);
      points.push(Math.cos(a) * r * 80, y * 80, Math.sin(a) * r * 80);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    this.stars = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xdfe9ff, size: 2.2, sizeAttenuation: false }));
    this.earth = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), planet());
    this.ship = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 16), look.prop('#4c5b58', { light: [0.5, 0.65, 0.6], shine: 1 }));
    hull.scale.set(1, 0.2, 1);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.4, 24, 12), look.prop('#1f4a35', { glow: 0.35, light: [0.5, 0.7, 0.6], shine: 1 }));
    dome.position.y = 0.14;
    this.ship.add(hull, dome);
    const lamp = look.prop('#46ff8c', { glow: 1.6 });
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), lamp);
      m.position.set(Math.cos(a) * 0.93, -0.07, Math.sin(a) * 0.93);
      this.ship.add(m);
    }
    this.group.add(this.stars, this.earth, this.ship);
  }

  cabin() {
    const light = [0.3, 0.42, 0.38];
    const metal = look.prop('#87948f', { light, shine: 1 });
    const dark = look.prop('#28302e', { light });
    const add = (geometry, material, place, turn = [0, 0, 0]) => {
      const m = new THREE.Mesh(geometry, material);
      m.position.set(...place);
      m.rotation.set(...turn);
      this.cab.add(m);
      return m;
    };
    this.cab = new THREE.Group();
    this.group.add(this.cab);
    for (const a of [0, Math.PI / 4, Math.PI / 2, -Math.PI / 4]) add(new THREE.TorusGeometry(1.35, 0.03, 6, 40), metal, [0, 0, 0], [0, a + Math.PI / 8, 0]);
    add(new THREE.TorusGeometry(1.35, 0.04, 6, 40), metal, [0, -0.15, 0], [Math.PI / 2, 0, 0]);
    add(new THREE.CylinderGeometry(1.15, 0.9, 0.12, 24), dark, [0, -0.85, 0]);
    add(new THREE.BoxGeometry(1.1, 0.06, 0.34), metal, [0, -0.46, -0.72], [0.5, 0, 0]);
    add(new THREE.BoxGeometry(0.1, 0.4, 0.1), dark, [0, -0.66, -0.76]);
    for (let i = 0; i < 9; i++) add(new THREE.SphereGeometry(0.018, 8, 6), look.prop(['#46ff8c', '#ffb13a', '#58b8ff'][i % 3], { glow: 1.5 }), [-0.44 + i * 0.11, -0.41 - (i % 2) * 0.03, -0.72 + (i % 2) * 0.07]);
  }

  update(delta) {
    const { game } = this;
    this.time += delta;
    const t = this.time;
    // Skipet ligger bak deg og krymper. Jorden vokser foran deg. Selve poden står stille, så ingen blir kvalme.
    const away = 4 + 1.3 * Math.max(0, t - 2) ** 1.6;
    const size = 24 * (9 / (9 + away));
    this.ship.scale.setScalar(Math.max(0.05, size));
    this.ship.position.set(3, -1 - size * 0.16, Math.min(74, 26 + away * 0.8));
    this.ship.rotation.y += delta * 0.05;
    const near = smooth(t, 6, FLIGHT + 6);
    this.earth.scale.setScalar(0.5 + 24 * near * near);
    this.earth.position.set(0, -2 - 5 * near, -60);
    this.earth.rotation.y += delta * 0.02;
    if (t > FLIGHT && !this.told) {
      this.told = true;
      game.say('Du kom deg hjem til jorden.\nMartins Backrooms', END - FLIGHT);
    }
    if (t > END - 2) {
      game.veil.visible = true;
      game.veil.material.opacity = Math.min(1, (t - END + 2) / 1.6);
    }
    if (t > END) game.finish();
  }

  dispose() {
    this.group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
    this.game.scene.remove(this.group);
    for (const c of this.hidden) c.visible = true;
  }
}
