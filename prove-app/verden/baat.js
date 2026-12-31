// Den gamle motorbåten: skroget, dashbordet og alt du må ta i for å starte den. Baugen peker mot nord (minus z).
import * as THREE from 'three';
import * as look from './flater.js';
import { Pile } from './ruinlys.js';
import { FOAM } from './bolger.js';
import { heightAt, hull as hullAt } from './sjo.js';
import { HULL } from './lett.js';
import { LAMP, WARN } from './ruinlys.js';
import { bunch } from './uteting.js';

export const SEAT = { x: 0, y: 1.3, z: 0.62 }; // der øynene dine er i båten
const smooth = THREE.MathUtils.smoothstep;

const RUST = [0.78, 0.46, 0.32];
const IRON = [0.62, 0.55, 0.5];
const PAINT = [0.44, 0.6, 0.62];

export function hull(pile) {
  const n = 24;
  // t går fra akterspeilet til baugen.
  const rib = (t) => {
    const wide = 1.04 * Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.42) / 0.58) ** 2.4)) + 0.015;
    const z = 2.35 - 5.3 * t;
    const rise = smooth(t, 0.45, 1);
    return { z, wide, top: 0.52 + 0.14 * rise, keel: -0.42 + 0.6 * rise ** 1.8, chine: 0.02 + 0.24 * rise };
  };
  for (let i = 0; i < n; i++) {
    const [a, b] = [rib(i / n), rib((i + 1) / n)];
    for (const s of [-1, 1]) {
      const tone = (c, k) => c.map((v) => v * (0.8 + 0.35 * (((i >> 1) * 7 + k * 3 + (s > 0 ? 2 : 0)) % 5) / 5));
      const side = (x) => s * x;
      // Utsiden: en malt stripe øverst, og rust under.
      const quads = [
        [[side(a.wide), a.top, a.z], [side(b.wide), b.top, b.z], [side(b.wide * 0.94), (b.chine + b.top) / 2, b.z], [side(a.wide * 0.94), (a.chine + a.top) / 2, a.z], tone(PAINT, 1)],
        [[side(a.wide * 0.94), (a.chine + a.top) / 2, a.z], [side(b.wide * 0.94), (b.chine + b.top) / 2, b.z], [side(b.wide * 0.8), b.chine, b.z], [side(a.wide * 0.8), a.chine, a.z], tone(RUST, 2)],
        [[side(a.wide * 0.8), a.chine, a.z], [side(b.wide * 0.8), b.chine, b.z], [0, b.keel, b.z], [0, a.keel, a.z], tone(RUST, 3)],
      ];
      for (const [p, q, r, o, c] of quads) (s < 0 ? pile.quad(p, q, r, o, c, null, 0.7) : pile.quad(q, p, o, r, c, null, 0.7));
      // Ripa.
      pile.rod([side(a.wide), a.top + 0.02, a.z], [side(b.wide), b.top + 0.02, b.z], 0.045, [0.72, 0.62, 0.5], 5);
    }
    // Dørken, og dekket framme.
    const w = [a, b].map((r) => r.wide * 0.84);
    if (i < 16) pile.quad([-w[0], 0.12, a.z], [w[0], 0.12, a.z], [w[1], 0.12, b.z], [-w[1], 0.12, b.z], [0.5, 0.42, 0.34].map((c) => c * (0.8 + 0.4 * ((i >> 1) % 2))), null, 0.7);
    else pile.quad([-a.wide, a.top, a.z], [a.wide, a.top, a.z], [b.wide, b.top, b.z], [-b.wide, b.top, b.z], PAINT.map((c) => c * 0.85), null, 0.7);
  }
  const back = rib(0);
  pile.box([0, 0.2, back.z], [back.wide * 2, 0.86, 0.09], { tint: RUST });
  pile.box([0, 0.36, 1.25], [1.8, 0.06, 0.34], { tint: [0.66, 0.5, 0.36] });
  // Påhengsmotoren bakpå.
  pile.box([0, 0.86, 2.6], [0.46, 0.5, 0.42], { tint: [0.3, 0.29, 0.28], skew: 0.05 });
  pile.box([0, 0.2, 2.62], [0.16, 1.1, 0.2], { tint: IRON });
}

// Jerrykannen. Den er av bulkete, olivengrønt stål.
export function canModel() {
  const g = new THREE.Group();
  const red = look.prop('#4c4a3a', { light: [0.75, 0.68, 0.58], shine: 0.5, glow: 0.04 });
  const dark = look.prop('#2b2422', { light: [0.6, 0.5, 0.45] });
  const add = (geometry, m, x, y, z, turn = 0) => { const mesh = new THREE.Mesh(geometry, m); mesh.position.set(x, y, z); mesh.rotation.z = turn; g.add(mesh); };
  add(new THREE.BoxGeometry(0.34, 0.4, 0.15), red, 0, 0.2, 0);
  for (const s of [-1, 1]) { add(new THREE.BoxGeometry(0.38, 0.035, 0.03), red, 0, 0.2, s * 0.078, 0.82); add(new THREE.BoxGeometry(0.38, 0.035, 0.03), red, 0, 0.2, s * 0.078, -0.82); }
  add(new THREE.TorusGeometry(0.075, 0.018, 6, 12, Math.PI), dark, 0.02, 0.4, 0);
  add(new THREE.CylinderGeometry(0.03, 0.035, 0.13, 8), dark, -0.14, 0.44, 0, 0.6);
  return g;
}

export const LANTERN = [-0.56, 0.66, -1.3]; // lykta på dekket framme

// Sjøen som slår over baugen og renner av dekket igjen. x er hvor langt den har rent, fra 0 til 1, og y er hvor mye vann det er.
export const wash = { value: new THREE.Vector2(1, 0) };
function washed(iron) {
  const m = iron.clone();
  m.uniforms = { ...iron.uniforms, ...FOAM, uWash: wash, uHull: hullAt };
  m.fragmentShader = iron.fragmentShader
    .replace('void main() {', 'uniform sampler2D uFoam; uniform vec2 uWash; uniform float uRainy; uniform mat4 uHull;\nvoid main() {')
    .replace(/gl_FragColor = vec4\(tone\(throughAir\(c, vP\)\), 1\.0\);/, `
      c += uSunny * uRainy * (0.5 * pow(max(dot(reflect(-uWay, normalize(vN)), normalize(cameraPosition - vP)), 0.0), 22.0) + 0.03) * smoothstep(0.6, 0.95, normalize(vN).y); // vått jern som blinker mot lyset
      if (uWash.y > 0.0 && normalize(vN).y > 0.2) {
        vec3 l = (uHull * vec4(vP, 1.0)).xyz;
        // Vannet kommer fra baugen (z er -3), siger bakover og ut mot sidene, og stopper ved dashbordet.
        float run = l.z + 3.1 - uWash.x * 4.2, tail = smoothstep(-2.6, 0.1, run) * smoothstep(0.35, -0.1, run);
        float net = texture2D(uFoam, vec2(l.x * 0.42, l.z * 0.2 - uWash.x * 0.9)).r * 0.6 + texture2D(uFoam, vec2(l.x * 1.1, l.z * 0.45 - uWash.x * 1.9)).r * 0.5;
        float much = uWash.y * tail * smoothstep(-0.2, -0.6, l.z);
        vec3 lit = uSoft * 1.1 + uSunny * 0.45 + uBolt * 0.4;
        c = mix(c * (1.0 - 0.35 * uWash.y), lit * vec3(0.30, 0.42, 0.42), much * 0.35);
        c = mix(c, lit, 0.8 * much * smoothstep(0.66 - 0.2 * much, 0.92 - 0.12 * much, net));
      }
      gl_FragColor = vec4(tone(throughAir(c, vP)), 1.0);`);
  return m;
}

export function boatModel(mats, props = null) {
  const root = new THREE.Group();
  const body = new THREE.Group(); // det som vugger
  root.add(body);
  const pile = new Pile();
  hull(pile);
  // Dashbordet.
  pile.box([0, 0.46, -0.34], [1.72, 0.7, 0.34], { tint: [0.52, 0.55, 0.53], scale: 0.9, turn: new THREE.Matrix4().makeRotationX(0.22) });
  pile.box([-0.6, 0.42, 0.02], [0.44, 0.44, 0.44], { tint: [0.46, 0.45, 0.42], skew: 0.04, scale: 0.9 });
  pile.box([0.6, 0.4, 0.02], [0.3, 0.42, 0.42], { tint: IRON, skew: 0.04, scale: 0.9 });
  pile.tube([0, 0.62, -0.2], [0, 0.72, -0.02], 0.03, IRON, 14);
  // Kanten på dashbordet, håndtaket du kan holde i, skruene og husene til de to målerne.
  pile.tube([-0.86, 0.768, -0.1], [0.86, 0.768, -0.1], 0.018, [0.3, 0.29, 0.28], 12);
  for (const s of [-1, 1]) {
    pile.tube([s * 0.78, 0.86, -0.3], [s * 0.78, 0.95, -0.3], 0.012, IRON, 10);
    pile.tube([s * 0.46, 0.86, -0.42], [s * 0.46, 0.95, -0.42], 0.012, IRON, 10);
    pile.tube([s * 0.78, 0.95, -0.3], [s * 0.46, 0.95, -0.42], 0.014, IRON, 12);
    const at = (k) => [s * 0.4, 0.85 + 0.55 * k, -0.24 + 0.83 * k];
    pile.tube(at(-0.05), at(0.05), 0.07, [0.2, 0.2, 0.2], 26, 0.078);
    pile.tube(at(0.045), at(0.06), 0.083, [1.1, 0.95, 0.75], 26);
  }
  for (let i = 0; i < 9; i++) pile.tube([-0.8 + i * 0.2, 0.62, -0.135], [-0.8 + i * 0.2, 0.624, -0.12], 0.011, [0.9, 0.82, 0.74], 8);
  // Taukveilen, fortøyningspullerten og rekka langs dekket framme.
  for (let i = 0; i < 9; i++) pile.add(new THREE.TorusGeometry(0.15 - 0.012 * (i % 3) + 0.004 * Math.sin(i * 5), 0.014, 7, 26).rotateX(Math.PI / 2), new THREE.Matrix4().makeTranslation(0.42 + 0.008 * Math.sin(i * 3), 0.66 + 0.011 * i, -1.42), [1.25, 1.02, 0.7]);
  pile.tube([0, 0.63, -2.3], [0, 0.8, -2.3], 0.035, IRON, 14);
  pile.tube([-0.1, 0.76, -2.3], [0.1, 0.76, -2.3], 0.018, IRON, 10);
  for (const s of [-1, 1]) {
    const line = [[0.98, 0.56, -0.7], [0.93, 0.74, -1.2], [0.72, 0.8, -1.8], [0.42, 0.82, -2.3], [0.06, 0.84, -2.72]].map(([x, y, z]) => [x * s, y, z]);
    for (let i = 1; i < line.length; i++) pile.tube(line[i - 1], line[i], 0.014, [0.95, 0.88, 0.8], 10);
    for (const [x, y, z] of line.slice(1)) pile.tube([x, 0.6, z], [x, y, z], 0.011, [0.95, 0.88, 0.8], 8);
  }
  body.add(pile.mesh(washed(mats.iron)));
  if (props) {
    const kit = bunch(props, mats.things, [['lykt', LANTERN, { turn: 0.4, size: 0.75, tint: 1.3 }], ['ammo', [0.72, 0.15, 0.62], { turn: 0.1, size: 1.4 }], ['livboye', [0.0, 0.62, 2.28], { size: 0.62, tint: 0.8 }]], 9);
    body.add(kit);
    const glass = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 10).scale(1, 1.35, 1), look.prop(LAMP, { glow: 1.1 }));
    glass.position.set(LANTERN[0], LANTERN[1] + 0.17, LANTERN[2]);
    body.add(glass);
  }

  const metal = look.prop('#8b8178', { light: [0.6, 0.52, 0.48], shine: 0.9 });
  const make = (geometry, material, parent = body) => { const m = new THREE.Mesh(geometry, material); parent.add(m); return m; };
  const lit = () => look.prop('#3a352e', { light: [0.6, 0.55, 0.5], glow: 0.05, shine: 0.5 });
  const parts = {};
  const part = (name, at) => { const g = new THREE.Group(); g.position.set(...at); body.add(g); parts[name] = { root: g, home: g.position.clone(), light: lit() }; return g; };
  // Lokket på tanken.
  let g = part('tank', [-0.6, 0.67, 0.02]);
  make(new THREE.CylinderGeometry(0.075, 0.085, 0.06, 14), parts.tank.light, g);
  // Choken: en knott du drar ut.
  g = part('choke', [-0.26, 0.72, -0.16]);
  make(new THREE.SphereGeometry(0.05, 14, 10), parts.choke.light, g);
  make(new THREE.CylinderGeometry(0.014, 0.014, 0.16, 8).rotateX(Math.PI / 2 - 0.25).translate(0, 0, -0.08), metal, g);
  // Startsnora.
  // Håndtaket er det eneste røde i båten, og stort nok til at du ser det med en gang.
  g = part('cord', [0.27, 0.73, 0.08]);
  parts.cord.light = look.prop('#8c2814', { light: [0.75, 0.62, 0.55], glow: 0.2, shine: 0.25 });
  make(look.join([new THREE.CapsuleGeometry(0.036, 0.16, 6, 14).rotateZ(Math.PI / 2), new THREE.CylinderGeometry(0.03, 0.04, 0.07, 12).rotateX(Math.PI / 2).translate(0, 0, -0.05)]), parts.cord.light, g);
  const line = make(new THREE.CylinderGeometry(0.013, 0.013, 1, 8).translate(0, 0.5, 0), look.prop('#c9b892', { light: [0.8, 0.72, 0.64], glow: 0.2 }));
  // Gassen: en spak du skyver fram.
  g = part('gas', [0.6, 0.6, 0.06]);
  make(new THREE.CylinderGeometry(0.016, 0.02, 0.26, 8).translate(0, 0.13, 0), metal, g);
  make(new THREE.SphereGeometry(0.052, 14, 10).translate(0, 0.28, 0), parts.gas.light, g);
  g.rotation.x = 0.5;
  // Rattet.
  const tilt = new THREE.Group();
  tilt.position.set(0, 0.74, 0.0);
  tilt.rotation.x = -0.6;
  body.add(tilt);
  const wheel = new THREE.Group();
  tilt.add(wheel);
  make(new THREE.TorusGeometry(0.2, 0.02, 8, 28), parts.wheel = look.prop('#5a4a3e', { light: [0.7, 0.6, 0.52], shine: 0.7 }), wheel);
  make(look.join([0, 1, 2].map((i) => new THREE.CylinderGeometry(0.011, 0.011, 0.2, 10).translate(0, 0.1, 0).rotateZ((i / 3) * Math.PI * 2))), metal, wheel);
  // Målerne: farten til venstre og drivstoffet til høyre. Skivene lyser svakt.
  const [ink, dial] = [[], []];
  for (const s of [-1, 1]) {
    const put = (g) => g.rotateX(-0.585).translate(s * 0.4, 0.85 + 0.55 * 0.061, -0.24 + 0.83 * 0.061);
    dial.push(put(new THREE.CircleGeometry(0.072, 28)));
    for (let i = 0; i <= 10; i++) { const long = i % 5 ? 0.009 : 0.018; ink.push(put(new THREE.PlaneGeometry(0.0035, long).translate(0, 0.063 - long / 2, 0.001).rotateZ(2.2 - 0.44 * i))); }
  }
  make(look.join(dial), look.prop('#101416', { light: [0.5, 0.5, 0.5], glow: 0.1, shine: 0.6 }));
  make(look.join(ink), look.prop('#d8cfae', { glow: 0.55 }));
  const needles = [-1, 1].map((s) => {
    const m = make(new THREE.PlaneGeometry(0.005, 0.06).translate(0, 0.022, 0.003), look.prop(WARN, { glow: 0.7 }));
    m.position.set(s * 0.4, 0.85 + 0.55 * 0.062, -0.24 + 0.83 * 0.062);
    m.rotation.set(-0.585, 0, 2.2);
    return m;
  });
  // Lampene som viser hvor mye skroget tåler.
  // Alle er ett stykke, tegnet i to omganger: de som lyser, og de som er sluknet.
  const row = () => look.join(Array.from({ length: HULL }, (_, i) => new THREE.SphereGeometry(0.015, 10, 8).translate((i - (HULL - 1) / 2) * 0.09, 0.86, -0.37)));
  const [alight, out] = [make(row(), look.prop(LAMP, { glow: 0.8 })), make(row(), look.prop('#1a1512'))];
  const each = alight.geometry.index.count / HULL;
  const from = new THREE.Vector3(0.27, 0.84, -0.2);
  return {
    root, body, parts, wheel, tilt,
    flutter(much) { alight.material.uniforms.uGlow.value = 0.8 * much; },
    // Viserne går fra 0 til 1.
    gauge(speed, fuel) { needles.forEach((m, i) => { m.rotation.z = 2.2 - 4.4 * Math.min(1, Math.max(0, i ? fuel : speed)); }); },
    show(left) {
      alight.geometry.setDrawRange(0, left * each);
      out.geometry.setDrawRange(left * each, Infinity);
      alight.visible = left > 0;
      out.visible = left < HULL;
      alight.material.uniforms.uColour.value.set(left < 3 ? WARN : LAMP);
    },
    cord() { const to = parts.cord.root.position; line.position.copy(from); line.scale.y = Math.max(0.01, from.distanceTo(to)); line.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize()); },
    // Ligger og vugger ved brygga.
    idle() {
      const { x, z } = root.position;
      root.position.y = heightAt(x, z);
      body.rotation.set((heightAt(x, z - 1.5) - heightAt(x, z + 1.5)) * 0.25, 0, (heightAt(x + 0.8, z) - heightAt(x - 0.8, z)) * 0.4);
      this.cord();
      root.updateMatrixWorld(true);
      hullAt.value.copy(body.matrixWorld).invert(); // så det ikke står vann inne i den
    },
  };
}
