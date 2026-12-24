// Lobbyen der du våkner: et bord med nøkkelen og økser, et speil, og et hemmelig kontrollrom bak speilet.
import * as THREE from 'three';
import { CELL, HEIGHT, SIZE } from './bane.js';
import { Buttons } from './knapper.js';
import * as look from './flater.js';

export const TOP = 0.46;       // høyden på bordet. Øynene er 75 cm over gulvet
const HALF = [CELL / 2, HEIGHT / 2]; // speilet dekker hele ruta
const NEAR = 9;                // så langt unna virker speilet
const FAR = 22;                // lenger unna er det alltid vegger imellom
const STARE = 7;               // sekunder foran speilet før du ikke er alene i det
const GHOST = 2.4;             // og så lenge står det der
const LIGHT = [0.42, 0.44, 0.42];
const RED = [0.3, 0.09, 0.08];
const BUTTONS = [['#46ff8c', 'KART'], ['#ffc23a', 'DE'], ['#3aa0ff', 'DU'], ['#ff2a1c', 'IKKE TRYKK']];

const roll = (n) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); };

// Samler former etter farge, så hver farge tegnes i én omgang.
class Kit {
  constructor() {
    this.lists = new Map();
    this.spot = new THREE.Object3D();
  }

  add(material, geometry, place, turn = [0, 0, 0]) {
    this.spot.position.set(...place);
    this.spot.rotation.set(...turn);
    this.spot.updateMatrix();
    if (!this.lists.has(material)) this.lists.set(material, []);
    this.lists.get(material).push(geometry.applyMatrix4(this.spot.matrix));
  }

  box(material, size, place, turn) { this.add(material, new THREE.BoxGeometry(...size), place, turn); }

  meshes() { return [...this.lists].map(([material, list]) => new THREE.Mesh(look.join(list), material)); }
}

function drawing(w, h) {
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return { pen: canvas.getContext('2d'), map };
}

// En øks som ligger langs y-aksen, med hodet øverst.
export function axeMesh() {
  const kit = new Kit();
  const wood = look.prop('#8a5a32', { light: LIGHT, shine: 0.2 });
  const steel = look.prop('#aab4b8', { light: LIGHT, shine: 1.4 });
  const red = look.prop('#a02a1e', { light: LIGHT, shine: 0.6 });
  kit.add(wood, new THREE.CylinderGeometry(0.014, 0.018, 0.56, 8), [0, 0, 0]);
  kit.box(red, [0.075, 0.08, 0.036], [0.01, 0.24, 0]);
  // Bladet er bredt ytterst og smalt inne ved skaftet.
  const blade = new THREE.Shape([[0, -0.036], [0.1, -0.085], [0.118, 0], [0.1, 0.075], [0, 0.036]].map((p) => new THREE.Vector2(...p)));
  const g = new THREE.ExtrudeGeometry(blade, { depth: 0.012, bevelEnabled: false });
  g.setIndex([...Array(g.attributes.position.count).keys()]);
  kit.add(steel, g, [0.045, 0.24, -0.006]);
  const axe = new THREE.Group();
  axe.add(...kit.meshes());
  return axe;
}

// Et speil som virker. Rommet tegnes én gang til, sett fra den andre siden, til et lite bilde.
class Mirror {
  constructor(centre) {
    this.centre = centre;
    this.target = new THREE.WebGLRenderTarget(512, 640, { samples: 4 });
    this.target.texture.colorSpace = THREE.SRGBColorSpace;
    this.target.texture.internalFormat = 'RGBA8';
    this.target.isXRRenderTarget = true; // samme fargeregning som ellers, så ingen programmer lages på nytt
    this.camera = new THREE.PerspectiveCamera();
    this.camera.matrixAutoUpdate = true;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(HALF[0] * 2, HALF[1] * 2), new THREE.ShaderMaterial({
      uniforms: { ...look.shared, uMap: { value: this.target.texture } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform sampler2D uMap, uNoise; varying vec2 vUv;
        void main() {
          vec3 c = pow(texture2D(uMap, vec2(1.0 - vUv.x, vUv.y)).rgb, vec3(2.2));
          float old = smoothstep(0.5, 0.8, texture2D(uNoise, vUv * vec2(0.7, 0.9)).r + 0.35 * smoothstep(0.32, 0.5, max(abs(vUv.x - 0.5), abs(vUv.y - 0.5))));
          c = c * vec3(1.1, 1.2, 1.17) * (1.0 - 0.7 * old) + vec3(0.004, 0.006, 0.006);
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.position.copy(centre);
    this.turn = 0;
    this.stared = 0;
    this.ghost = 0;
  }

  // Ser du mot speilet, og er du på riktig side av det?
  seen(game) {
    const away = game.head.z - this.centre.z;
    if (away < 0.06 || away > NEAR) return false;
    return game.forward.z < 0.5 && Math.abs(game.head.x - this.centre.x) < 5.2;
  }

  watch(delta, game) {
    if (this.ghost > 0) this.ghost -= delta;
    const straight = this.seen(game) && game.forward.z < -0.75 && game.head.z - this.centre.z < 5;
    if (!straight || this.stared > STARE) return;
    this.stared += delta;
    if (this.stared > STARE) {
      this.ghost = GHOST;
      game.sound.once('pust');
    }
  }

  reflect(game) {
    this.turn++;
    if (!this.seen(game) || (game.inVR && this.turn % 2)) return; // annethvert bilde holder i brillene
    const { centre, camera, target } = this;
    const { renderer, scene, head } = game;
    const away = head.z - centre.z;
    camera.position.set(head.x, head.y, centre.z - away);
    camera.rotation.set(0, Math.PI, 0);
    camera.updateMatrixWorld(true);
    // Utsnittet er nøyaktig speilet, sett skrått fra der du står.
    const side = head.x - centre.x;
    const up = centre.y - head.y;
    camera.projectionMatrix.makePerspective(side - HALF[0], side + HALF[0], up + HALF[1], up - HALF[1], away, away + 14);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    // Speilet viser hodet ditt, men ikke tekst og slør foran øynene.
    const faces = (game.me?.figure.meshes ?? []).filter((m) => m.name.startsWith('Hodet'));
    const off = [game.veil, game.words, game.note, game.curtain, game.text, game.quest.panel, game.skills?.panel, this.mesh].filter((o) => o?.visible);
    for (const o of off) o.visible = false;
    for (const m of faces) m.visible = true;
    const visitor = this.ghost > 0 ? game.monsters?.[0] : null;
    const back = visitor && this.stand(visitor, head);
    const { enabled } = renderer.xr;
    const before = renderer.getRenderTarget();
    renderer.xr.enabled = false;
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(before);
    renderer.xr.enabled = enabled;
    for (const o of off) o.visible = true;
    for (const m of faces) m.visible = false;
    back?.();
  }

  // Stiller monsteret rett bak deg, men bare i speilbildet. Svarer med det som setter det tilbake.
  stand({ root, figure }, head) {
    const { uHazeMix, uTorch } = figure.uniforms;
    const kept = [root.visible, root.position.clone(), root.rotation.clone(), uHazeMix.value, uTorch.value, figure.meshes.map((m) => m.visible)];
    root.visible = true;
    root.position.set(head.x + 0.65, 0, head.z + 1);
    root.rotation.set(0, Math.PI - 0.3, 0);
    uHazeMix.value = 0;
    uTorch.value = 0.9;
    for (const m of figure.meshes) m.visible = true;
    return () => {
      root.visible = kept[0];
      root.position.copy(kept[1]);
      root.rotation.copy(kept[2]);
      uHazeMix.value = kept[3];
      uTorch.value = kept[4];
      figure.meshes.forEach((m, k) => { m.visible = kept[5][k]; });
    };
  }

  dispose() { this.target.dispose(); }
}

// De små skjermene. Heltallet i uv.x sier hva de viser: 0 støy, 1 et øye, 2 en gang der noe kommer, 3 en puls, 4 lamper på et skap.
const monitors = () => new THREE.ShaderMaterial({
  uniforms: { ...look.shared, uPanic: { value: 0 } },
  vertexShader: 'varying vec2 vUv; varying float vKind, vSeed; void main() { vKind = floor(uv.x / 2.0); vUv = vec2(uv.x - vKind * 2.0, uv.y); vSeed = position.x * 0.37 + position.y + position.z; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D uNoise; uniform float uTime, uPanic; varying vec2 vUv; varying float vKind, vSeed;
    float eye(vec2 p, float t) {
      p.x -= 0.22 * sin(t * 0.7) * sin(t * 0.31);
      return smoothstep(0.75, 0.6, length(p)) * smoothstep(0.02, 0.07, abs(p.x) + 0.12 * step(0.42, abs(p.y))) * (0.45 + 0.55 * smoothstep(0.1, 0.6, length(p)));
    }
    void main() {
      vec2 p = vUv * 2.0 - 1.0;
      float t = uTime + vSeed * 7.0;
      vec3 c;
      if (vKind > 3.5) {
        vec2 g = vec2(vUv.x * 7.0, vUv.y * 16.0);
        vec2 id = floor(g);
        float r = fract(sin(dot(id, vec2(12.9, 78.2)) + vSeed) * 437.5);
        float on = step(0.45, r) * (0.35 + 0.65 * smoothstep(0.2, 0.5, texture2D(uNoise, vec2(r, t * 0.06 + r)).r));
        float dot_ = smoothstep(0.32, 0.2, length(fract(g) - 0.5));
        c = mix(vec3(0.03, 0.03, 0.034), (r > 0.86 ? vec3(1.0, 0.12, 0.06) : r > 0.7 ? vec3(1.0, 0.6, 0.1) : vec3(0.1, 0.9, 0.4)) * on, dot_);
      } else {
        float n = texture2D(uNoise, vec2(vUv.x * 3.0, vUv.y * 2.0 + floor(t * 8.0) * 0.37)).r;
        float v = 0.0;
        if (vKind < 0.5) v = 0.12 + 0.5 * smoothstep(0.4, 0.7, n);
        else if (vKind < 1.5) v = eye(vec2(p.x, p.y * 0.8 / (0.08 + 0.92 * smoothstep(0.0, 0.05, abs(fract(t * 0.13) - 0.5)))), t);
        else if (vKind < 2.5) {                    // en gang sett ovenfra, og noe som går mot kameraet
          float far = max(abs(p.x), abs(p.y * 1.1));
          v = 0.35 * far + 0.18 * smoothstep(0.06, 0.0, abs(fract(0.6 / max(far, 0.05)) - 0.5) * far);
          float near = fract(t * 0.045);
          float s = 0.06 + 0.9 * near * near * near;
          vec2 q = (p - vec2(0.12 * sin(t * 1.3) * s, -0.25 * s)) / s;
          float body = min(min(length((q - vec2(0.0, 0.62)) / vec2(0.2, 0.26)), length(q / vec2(0.3, 0.55))), min(length((q - vec2(0.36, -0.1)) / vec2(0.09, 0.65)), length((q + vec2(0.36, 0.1)) / vec2(0.09, 0.65))));
          v *= smoothstep(0.85, 1.05, body);
          v += smoothstep(0.05, 0.02, length(vec2(abs(q.x) - 0.08, q.y - 0.66)) ) * step(0.12, s);
        } else {
          float beat = fract(vUv.x * 2.0 - t * 0.35);
          float w = 0.55 * exp(-pow((beat - 0.3) * 22.0, 2.0)) - 0.3 * exp(-pow((beat - 0.38) * 24.0, 2.0));
          v = smoothstep(0.06, 0.0, abs(p.y - w)) + 0.1 * step(0.94, fract(vUv.x * 10.0)) + 0.1 * step(0.94, fract(vUv.y * 6.0));
        }
        v = mix(v, eye(p * vec2(1.0, 0.8), t), uPanic);
        v *= 0.75 + 0.25 * step(0.4, fract(vUv.y * 45.0)) + 0.15 * (n - 0.5);
        c = mix(vKind > 0.5 && vKind < 1.5 ? vec3(1.0, 0.4, 0.12) : vec3(0.35, 1.0, 0.65), vec3(1.0, 0.1, 0.05), uPanic) * v * 0.9;
        c *= smoothstep(1.02, 0.9, max(abs(p.x), abs(p.y)));
      }
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }`,
});

function monitor(w, h, kind) {
  const g = new THREE.PlaneGeometry(w, h);
  const { uv } = g.attributes;
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) + kind * 2);
  return g;
}

export class Lobby {
  // position er midten av bordet på gulvet.
  constructor(quest, position, bane) {
    this.quest = quest;
    this.game = quest.game;
    this.bane = bane;
    this.group = new THREE.Group();
    this.position = position;
    this.time = 0;
    this.panic = 0;
    const metal = look.prop('#6f7a7d', { light: LIGHT, shine: 0.7 });
    const dark = look.prop('#2b3134', { light: LIGHT, shine: 0.5 });
    const kit = new Kit();
    this.furnish(kit, metal, dark);
    const mirror = bane.things.find((t) => t.type === 'speil');
    if (mirror) {
      const centre = new THREE.Vector3((mirror.x + 0.5) * CELL, HALF[1], mirror.y * CELL + 0.1);
      this.mirror = new Mirror(centre);
      this.group.add(this.mirror.mesh);
      this.frame(kit, metal, centre);
      this.control(centre);
    }
    this.group.add(...kit.meshes());
    this.makeClock();
  }

  // Bordet, øksene i boksen, skapene og døra.
  furnish(kit, metal, dark) {
    const { x, z } = this.position;
    kit.box(metal, [2, 0.05, 1], [x, TOP - 0.025, z]);
    kit.box(dark, [1.9, 0.08, 0.9], [x, TOP - 0.09, z]);
    for (const a of [-0.88, 0.88]) for (const b of [-0.4, 0.4]) kit.box(dark, [0.07, TOP - 0.1, 0.07], [x + a, (TOP - 0.1) / 2, z + b]);
    // Boksen er åpen, og øksene stikker opp av den.
    const wood = look.prop('#7a5230', { light: LIGHT, shine: 0.15 });
    const [bx, bz] = [x + 0.52, z];
    kit.box(wood, [0.62, 0.02, 0.42], [bx, TOP + 0.01, bz]);
    for (const s of [-1, 1]) for (const h of [0.055, 0.145]) {
      kit.box(wood, [0.62, 0.075, 0.02], [bx, TOP + h, bz + s * 0.2]);
      kit.box(wood, [0.02, 0.075, 0.38], [bx + s * 0.3, TOP + h, bz]);
    }
    for (const a of [-1, 1]) for (const b of [-1, 1]) kit.box(metal, [0.05, 0.2, 0.05], [bx + a * 0.29, TOP + 0.1, bz + b * 0.19]);
    this.axes = [[-0.17, 0.05, 0.3, 0.2], [0.02, -0.06, -0.12, -0.25], [0.18, 0.06, -0.36, 0.15]].map(([ax, az, lean, tip], i) => {
      const axe = axeMesh();
      axe.position.set(bx + ax, TOP + 0.27, bz + az);
      axe.rotation.set(tip, i * 2.1, lean);
      this.group.add(axe);
      return axe;
    });
    // Skapene langs vestveggen, der andre har hatt tingene sine. Ett av dem står på gløtt.
    const west = (this.edge('west') ?? 0) + 0.02;
    const locker = look.prop('#4d6a66', { light: LIGHT, shine: 0.5 });
    for (let i = 0; i < 5; i++) {
      const lz = z - 1.7 + i * 0.62;
      kit.box(dark, [0.5, 2, 0.58], [west + 0.25, 1, lz]);
      const open = i === 3 ? 0.5 : 0;
      kit.box(locker, [0.03, 1.9, 0.54], [west + 0.52 + Math.sin(open) * 0.27, 1, lz - 0.27 * (1 - Math.cos(open))], [0, open, 0]);
      for (const h of [1.6, 1.66, 1.72]) kit.box(dark, [0.012, 0.018, 0.26], [west + 0.54 + Math.sin(open) * 0.27, h, lz], [0, open, 0]);
    }
    // En benk langs østveggen, og rør under taket.
    const east = this.edge('east') ?? 0;
    kit.box(metal, [0.45, 0.05, 2.6], [east - 0.3, 0.36, z + 0.4]);
    for (const s of [-1, 1]) kit.box(dark, [0.35, 0.34, 0.06], [east - 0.3, 0.17, z + 0.4 + s * 1.1]);
    for (const [px, r] of [[east - 0.18, 0.09], [east - 0.4, 0.05], [west + 0.14, 0.07]]) kit.add(metal, new THREE.CylinderGeometry(r, r, 9.7, 10), [px, HEIGHT - 0.16, z], [Math.PI / 2, 0, 0]);
    this.box = new THREE.Vector3(bx, TOP + 0.35, bz);
    // Døra ut. Kraftfeltet står i åpningen.
    const south = this.edge('south');
    for (const s of [-1, 1]) kit.box(dark, [0.14, HEIGHT, 0.34], [x + s * 0.95, HEIGHT / 2, south]);
    kit.box(dark, [2, 0.62, 0.3], [x, HEIGHT - 0.31, south]);
    this.door = new THREE.Vector3(x, HEIGHT - 0.32, south - 0.156);
  }

  // Hvor veggen er, sett fra bordet.
  edge(side) {
    const [dx, dy] = { west: [-1, 0], east: [1, 0], south: [0, 1] }[side];
    let [x, y] = [Math.floor(this.position.x / CELL), Math.floor(this.position.z / CELL)];
    const style = this.bane.floorAt(x, y);
    while (this.bane.floorAt(x + dx, y + dy) === style) { x += dx; y += dy; }
    return dy ? (y + 1) * CELL : (x + (dx > 0 ? 1 : 0)) * CELL;
  }

  frame(kit, metal, { x, z }) {
    for (const s of [-1, 1]) kit.box(metal, [0.16, HEIGHT, 0.27], [x + s, HEIGHT / 2, z - 0.1]);
    for (const h of [0.05, HEIGHT - 0.08]) kit.box(metal, [2, h < 1 ? 0.1 : 0.16, 0.27], [x, h, z - 0.1]);
    // Fra baksiden er speilet et vindu inn til lobbyen.
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(2, HEIGHT), new THREE.MeshBasicMaterial({ color: '#0c2a26', transparent: true, opacity: 0.45, depthWrite: false }));
    glass.rotation.y = Math.PI;
    glass.position.set(x, HEIGHT / 2, z - 0.05);
    this.group.add(glass);
  }

  // --- Kontrollrommet ---

  // Det tegnes bare når du er der, for fra lobbyen er speilet tett.
  control({ x, z }) {
    this.hidden = new THREE.Group();
    this.group.add(this.hidden);
    const kit = new Kit();
    const back = z - 0.1 - 3 * CELL + 0.02; // rommet er tre ruter dypt
    const metal = look.prop('#5a5f62', { light: RED, shine: 0.7 });
    const dark = look.prop('#23272a', { light: RED, shine: 0.6 });
    const lamps = ['#ff3a24', '#ffb02e', '#35e07a', '#3a9cff'].map((c) => look.prop(c, { glow: 0.7, light: RED }));
    this.screens = monitors();
    // Skjermveggen.
    kit.box(dark, [2.9, 1.6, 0.12], [x, 1.62, back + 0.06]);
    for (const [i, [sx, sy]] of [[-2.05, 1.98], [-2.05, 1.26], [-3.2, 1.98], [-3.2, 1.26], [2.05, 1.98], [2.05, 1.26], [3.2, 1.98], [3.2, 1.26]].entries()) {
      kit.box(dark, [1.08, 0.68, 0.1], [x + sx, sy, back + 0.05], [0, -Math.sign(sx) * 0.06, 0]);
      kit.add(this.screens, monitor(0.98, 0.58, [2, 0, 1, 3, 0, 2, 3, 1][i]), [x + sx, sy, back + 0.14], [0, -Math.sign(sx) * 0.06, 0]);
    }
    this.main = drawing(1024, 512);
    const main = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 1.35), new THREE.MeshBasicMaterial({ map: this.main.map }));
    main.position.set(x, 1.62, back + 0.13);
    this.hidden.add(main);
    // Pulten, med skrå plate full av brytere.
    const lean = 0.35;
    kit.box(metal, [6.4, 0.42, 0.5], [x, 0.21, back + 0.42]);
    kit.box(dark, [6.5, 0.05, 0.75], [x, 0.52, back + 0.52], [lean, 0, 0]);
    const onDesk = (dx, along, up = 0.03) => [x + dx, 0.52 - Math.sin(lean) * along + Math.cos(lean) * up, back + 0.52 + Math.cos(lean) * along + Math.sin(lean) * up];
    for (let i = 0; i < 190; i++) {
      const dx = -3.1 + 6.2 * roll(i + 0.2);
      const along = -0.3 + 0.055 * Math.floor(11 * roll(i + 0.7));
      if (Math.abs(dx) < 0.95 && along > -0.12) continue; // her er de store knappene
      const [w, h] = roll(i + 0.4) < 0.3 ? [0.02, 0.07] : [0.032, 0.02];
      kit.box(roll(i + 0.9) < 0.45 ? metal : lamps[Math.floor(4 * roll(i))], [w, h, 0.03], onDesk(dx, along, 0.025 + h / 2), [lean, 0, 0]);
    }
    // Skapene med lamper langs sidene.
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
      const at = [x + s * 4.7, 1.1, back + 1.35 + i * 1.02];
      kit.box(dark, [0.5, 2.2, 0.96], at);
      kit.add(this.screens, monitor(0.8, 1.9, 4), [at[0] - s * 0.256, at[1], at[2]], [0, -s * Math.PI / 2, 0]);
    }
    this.hidden.add(...kit.meshes());
    // Stolen er tom. Den snur seg etter deg.
    const seat = new Kit();
    seat.box(dark, [0.5, 0.08, 0.5], [0, 0.42, 0]);
    seat.box(dark, [0.5, 0.75, 0.08], [0, 0.85, -0.24], [-0.1, 0, 0]);
    seat.add(metal, new THREE.CylinderGeometry(0.035, 0.035, 0.36, 8), [0, 0.2, 0]);
    seat.add(metal, new THREE.CylinderGeometry(0.26, 0.3, 0.05, 10), [0, 0.03, 0]);
    this.chair = new THREE.Group();
    this.chair.add(...seat.meshes());
    this.chair.position.set(x + 1.7, 0, back + 1.75);
    this.hidden.add(this.chair);
    // De fire store knappene.
    const label = drawing(1024, 96);
    label.pen.font = '700 34px system-ui, sans-serif';
    label.pen.textAlign = 'center';
    label.pen.fillStyle = '#e8e2c8';
    this.buttons = new Buttons(this.game, BUTTONS.map(([colour, text], i) => {
      const place = new THREE.Vector3(...onDesk((i - 1.5) * 0.4, 0.02, 0.04));
      const material = look.prop(colour, { glow: 0.5, light: RED, shine: 1 });
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.066, 0.05, 24), material);
      mesh.position.copy(place);
      mesh.rotation.x = lean;
      this.hidden.add(mesh);
      label.pen.fillText(text, 128 + i * 256, 60);
      return { mesh, material, place, down: 0 };
    }));
    label.map.needsUpdate = true;
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.15), new THREE.MeshBasicMaterial({ map: label.map, transparent: true }));
    strip.position.set(...onDesk(0, 0.2, 0.03));
    strip.rotation.x = lean - Math.PI / 2;
    this.hidden.add(strip);
    this.back = back;
    this.show = 'KART';
    this.wait = 0;
    this.labels = label.map;
    this.drawMain();
  }

  press(i) {
    const { game } = this;
    this.buttons.list[i].down = 1;
    game.sound.once('knapp');
    this.show = BUTTONS[i][1];
    this.wait = 0;
    if (i === 3) { // du ble advart
      this.panic = 5;
      game.sound.once('alarm');
      game.sound.once('hvisking');
      game.say('De vet hvor du er.', 4);
    }
  }

  // Den store skjermen.
  drawMain() {
    const { pen, map } = this.main;
    const { game, bane } = this;
    const text = (words, x, y, size = 34, align = 'left') => { pen.font = `700 ${size}px ui-monospace, monospace`; pen.textAlign = align; pen.fillText(words, x, y); };
    pen.fillStyle = '#03100b';
    pen.fillRect(0, 0, 1024, 512);
    pen.strokeStyle = 'rgba(80, 255, 160, .08)';
    for (let i = 0; i < 1024; i += 32) { pen.beginPath(); pen.moveTo(i, 0); pen.lineTo(i, 512); pen.moveTo(0, i); pen.lineTo(1024, i); pen.stroke(); }
    pen.fillStyle = '#6dffb0';
    const beasts = (game.hunters ?? []).map((m) => ({ x: m.x, z: m.z, far: Math.hypot(m.x - game.head.x, m.z - game.head.z), state: m.state })).sort((a, b) => a.far - b.far);
    if (this.show === 'KART') {
      const s = 15;
      const [ox, oy] = [16, 16];
      const mark = (px, pz, r, colour) => { pen.fillStyle = colour; pen.beginPath(); pen.arc(ox + (px / CELL) * s, oy + (pz / CELL) * s, r, 0, 7); pen.fill(); };
      for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (bane.floorAt(x, y)) {
        pen.fillStyle = bane.waterAt(x, y) ? '#0c4a5c' : bane.holeAt(x, y) ? '#000' : '#12543a';
        pen.fillRect(ox + x * s, oy + y * s, s, s);
      }
      pen.strokeStyle = '#4fd894';
      pen.lineWidth = 2;
      pen.beginPath();
      for (let y = 0; y <= SIZE; y++) for (let x = 0; x <= SIZE; x++) for (const v of [true, false]) if (bane.edge(v, x, y) % 2) {
        pen.moveTo(ox + x * s, oy + y * s);
        pen.lineTo(ox + (x + !v) * s, oy + (y + v) * s);
      }
      pen.stroke();
      pen.lineWidth = 1;
      for (const i of this.quest.items) if (i.kind === 'bit' && !i.taken) mark(i.home.x, i.home.z, 7, '#c8ff4a');
      for (const m of beasts) mark(m.x, m.z, 9, '#ff3b28');
      mark(game.head.x, game.head.z, 6, '#fff');
      pen.fillStyle = '#6dffb0';
      text('OVERVÅKING', 540, 62, 40);
      for (const [i, [colour, words]] of [['#fff', 'DU'], ['#c8ff4a', 'BITER AV NØKKELEN'], ['#ff3b28', 'DE SOM JAKTER']].entries()) {
        pen.fillStyle = colour;
        pen.beginPath();
        pen.arc(556, 148 + i * 60, 10, 0, 7);
        pen.fill();
        pen.fillStyle = '#6dffb0';
        text(words, 584, 159 + i * 60, 30);
      }
    } else if (this.show === 'DE') {
      text('DE SOM JAKTER', 60, 80, 46);
      beasts.forEach((m, i) => {
        pen.fillStyle = m.state === 'jager' ? '#ff5a3c' : '#6dffb0';
        text(`NR. ${i + 1}`, 60, 180 + i * 80, 44);
        text(`${Math.round(m.far)} METER`, 300, 180 + i * 80, 44);
        text(m.state === 'jager' ? 'HAR SETT DEG' : 'LETER', 620, 180 + i * 80, 44);
      });
      if (!beasts.length) text('INGEN ER VÅKNE', 60, 180, 44);
    } else if (this.show === 'DU') {
      text('FORSØK NR. 4 771', 60, 80, 46);
      ['ART: MENNESKE', 'HENTET: SKOGEN', `LIV IGJEN: ${this.quest.lives}`, 'STATUS: VÅKEN', 'DE ANDRE 4 770: BORTE'].forEach((l, i) => text(l, 60, 170 + i * 66, 40));
    } else {
      pen.fillStyle = '#ff3b28';
      text('VI SER DEG', 512, 290, 120, 'center');
    }
    map.needsUpdate = true;
  }

  // Klokka over døra viser hvor lenge kraftfeltet holder.
  makeClock() {
    this.clock = drawing(512, 128);
    this.sign = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.4), new THREE.MeshBasicMaterial({ map: this.clock.map }));
    this.sign.position.copy(this.door);
    this.sign.rotation.y = Math.PI;
    this.group.add(this.sign);
    this.tick();
  }

  tick() {
    const { left } = this.quest;
    const s = Math.ceil(left);
    if (s === this.shown) return;
    this.shown = s;
    const { pen, map } = this.clock;
    pen.fillStyle = '#080d0b';
    pen.fillRect(0, 0, 512, 128);
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.fillStyle = s > 60 ? '#5dffa0' : '#ff4a34';
    pen.font = '700 30px ui-monospace, monospace';
    pen.fillText(s ? 'KRAFTFELT' : 'KRAFTFELTET ER', 256, 28);
    pen.font = '700 76px ui-monospace, monospace';
    pen.fillText(s ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : 'BORTE', 256, 84);
    map.needsUpdate = true;
  }

  update(delta) {
    const { game } = this;
    this.time += delta;
    this.tick();
    this.group.visible = game.head.distanceTo(this.position) < FAR;
    if (!this.mirror) return;
    this.mirror.watch(delta, game);
    const { head } = game;
    this.hidden.visible = head.z < this.mirror.centre.z + 0.1;
    const inside = head.z < this.mirror.centre.z && head.z > this.back - 0.1 && Math.abs(head.x - this.mirror.centre.x) < 5;
    const i = inside ? this.buttons.read() : -1;
    if (i >= 0) this.press(i);
    this.buttons.spring(delta);
    for (const b of this.buttons.list) b.material.uniforms.uGlow.value = 0.5 + b.down;
    this.panic = Math.max(0, this.panic - delta);
    this.screens.uniforms.uPanic.value = Math.min(1, this.panic, (5 - this.panic) * 2);
    if (!inside) return;
    const want = Math.atan2(head.x - this.chair.position.x, head.z - this.chair.position.z);
    const off = Math.atan2(Math.sin(want - this.chair.rotation.y), Math.cos(want - this.chair.rotation.y));
    this.chair.rotation.y += off * Math.min(1, delta * 0.6);
    this.wait -= delta;
    if (this.wait > 0) return;
    this.wait = 0.5;
    this.drawMain();
  }

  dispose() {
    this.mirror?.dispose();
    this.buttons?.dispose();
    for (const d of [this.main?.map, this.clock.map, this.labels]) d?.dispose();
  }
}
