// Lobbyen der du våkner, etter tegningen til Martin. Bak speilet er det en hemmelig gang med fire fløyer.
//
// Alt måles fra speilet: x er mot høyre når du ser i det, z er utover i lobbyen, og bak speilet er z under null.
import * as THREE from 'three';
import { CELL, HEIGHT, LOBBY, SIZE } from './bane.js';
import { OwnerComputer } from './eier.js';
import { ApeWall } from './figurrom.js';
import { BanHammer } from './hammer.js';
import { Shop } from './butikk.js';
import { RankBoard } from './rangtavle.js';
import { roomsOpen } from './rom.js';
import { RoomBoard } from './romtavle.js';
import { HatWall, letDown, wearHat } from './hatter.js';
import { Buttons } from './knapper.js';
import { firstVisit, hintOf, isOpen } from './laaser.js';
import { CD, CRATE, CW, FLOOR, Toys } from './leker.js';
import * as look from './flater.js';
import { fan, fit, loadFittings } from './ombord.js';
import { Pals } from './lobbyaper.js';
import { Portrait } from './bildet.js';
import { gang, isNew, wasHome } from './lagret.js';
import { MaxCorner } from './makskrok.js';
import { Book } from './samlebok.js';
import { crown } from './samling.js';
import { BLOCKS, SofaCorner } from './sofakrok.js';
import { MONSTERS, nameOf } from './slagene.js';
import { leads } from './toppliste.js';
import * as worn from './slitt.js';
import { BAD, DIM, LAMP, ON, WARN, blank, piece, write } from './teknikk.js';
import { roll } from './smaatt.js';
import { Shutters } from './stengt.js';


export const TOP = 0.46;       // høyden på bordet. Øynene er 75 cm over gulvet
const HALF = [CELL / 2, HEIGHT / 2]; // speilet dekker hele ruta
const NEAR = 9;                // så langt unna virker speilet
const FAR = 22;                // lenger unna er det alltid vegger imellom
const STARE = 7;               // sekunder foran speilet før du ikke er alene i det
const GHOST = 2.4;             // og så lenge står det der
const WIDE = [-3, 5];           // lobbyens to langvegger
const START = { x: -1.25, y: 2.35, turn: -Math.PI / 2 }; // skiltet ved døra til historien
const DEEP = 12;               // og veggen i den andre enden
const HALLWAY = -10;           // så langt går gangen bak speilet
const WING = 5;                // og så langt ut går fløyene
const LIGHT = [0.42, 0.44, 0.42];
const ROOM = [0.4, 0.42, 0.4];
const RED = [0.3, 0.09, 0.08];
const DECK = [0.5, 0.31, 0.28]; // rødt lys på maskinene bak speilet, litt lysere så man ser hva de er
const BLUE = [0.36, 0.42, 0.52];
const GREEN = [0.38, 0.46, 0.38];

const ROW = 0.24;              // meter mellom linjene på monstertavla
const DOTS = 683;              // og punkter per meter på den
const [ROWS, COLUMNS] = [5, 2]; // så mange monstre står det på hver side av tavla
const BUTTONS = [[LAMP, 'MAP'], [LAMP, 'THEM'], [LAMP, 'YOU'], [WARN, 'DO NOT PRESS']];

const UNITS = [0.16, 0.1, 0.23, 0.1, 0.16, 0.3]; // høyden på skuffene i skapene, de samme som i verktoy/teknikk.py

// Det som er satt inn langs veggene: navn, x, z, retning og størrelsen på gulvet.
const FITTINGS = [
  ['kasser', WIDE[1] - 0.02, 9.9, -Math.PI / 2, 1.3, 0.7], ['skap', WIDE[1] - 0.02, 11.1, -Math.PI / 2, 0.75, 0.55],
];
const HUNG = 2.27;              // så høyt henger bjelkene under taket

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
  const wood = worn.wood('#ffffff', LIGHT, { board: 0.3, low: -0.15, upright: true });
  const steel = worn.metal('#b4bcbe', LIGHT, { rust: 0.45, size: 0.5 });
  const red = worn.metal('#7c2a20', LIGHT, { rust: 0.6, size: 0.4 });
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

const WHOLE = 14;         // så langt unna ser du det, i meter. Det er hele rommet
const [CLOSE, SMOOTH, SPARE] = [2.6, 69, 15000]; // meter, bilder i sekundet og millisekunder, se reflect()

// Et speil som virker. Rommet tegnes én gang til, sett fra den andre siden, til et lite bilde.
class Mirror {
  // room er gruppen alt i lobbyen ligger i. Speilet henger i veggen der z er null.
  constructor(room) {
    this.room = room;
    this.centre = new THREE.Vector3(0, HALF[1], 0.1);
    this.mask = null;     // slaget du er, hvis du har valgt et monster på tavla
    this.target = new THREE.WebGLRenderTarget(864, 1080, { samples: 4 });
    this.target.texture.colorSpace = THREE.SRGBColorSpace;
    this.target.texture.internalFormat = 'RGBA8';
    this.target.isXRRenderTarget = true; // samme fargeregning som ellers, så ingen programmer lages på nytt
    this.camera = new THREE.PerspectiveCamera();
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(HALF[0] * 2, HALF[1] * 2), new THREE.ShaderMaterial({
      uniforms: { ...look.shared, uMap: { value: this.target.texture } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform sampler2D uMap, uNoise; varying vec2 vUv;
        void main() {
          vec3 c = pow(texture2D(uMap, vec2(1.0 - vUv.x, vUv.y)).rgb, vec3(2.2));
          float old = smoothstep(0.5, 0.8, texture2D(uNoise, vUv * vec2(0.7, 0.9)).r + 0.35 * smoothstep(0.32, 0.5, max(abs(vUv.x - 0.5), abs(vUv.y - 0.5))));
          c = c * vec3(1.16, 1.2, 1.18) * (1.0 - 0.45 * old) + vec3(0.004, 0.006, 0.006);
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.position.copy(this.centre);
    this.turn = 0;
    this.stared = 0;
    this.ghost = 0;
  }

  // Hodet og blikket, målt fra speilet.
  look(game) {
    const { room } = this;
    const eye = room.worldToLocal(game.head.clone());
    const gaze = game.forward.clone().applyQuaternion(room.quaternion.clone().invert());
    return { eye, gaze, away: eye.z - this.centre.z };
  }

  // Ser du mot speilet, og er du på riktig side av det?
  seen(game) {
    const { eye, gaze, away } = this.look(game);
    return away >= 0.06 && away <= WHOLE && gaze.z < 0.5 && Math.abs(eye.x) < 5.5;
  }

  watch(delta, game) {
    if (this.ghost > 0) this.ghost -= delta;
    const { gaze, away } = this.look(game);
    const straight = this.seen(game) && gaze.z < -0.75 && away < 5;
    if (!straight || this.stared > STARE) return;
    this.stared += delta;
    if (this.stared > STARE) {
      this.ghost = GHOST;
      game.sound.once('pust');
    }
  }

  reflect(game) {
    this.turn++;
    if (!this.seen(game)) return;
    // Langt unna er noen få bilder i sekundet nok, men det skal aldri stå stille med et gammelt bilde.
    const { away } = this.look(game);
    if (away > NEAR && this.turn % 6) return;
    // Står du foran det, tegnes det i hvert bilde, så du følger med uten å hakke. Klarer ikke brillene det, blir det annethvert en stund.
    if (game.inVR) {
      const now = performance.now();
      if (game.fps && game.fps < SMOOTH) this.spare = now + SPARE;
      if (this.turn % 2 && (this.spare > now || away > CLOSE)) return;
    }
    const { centre, camera, target, room } = this;
    const { renderer, scene, head } = game;
    const { eye } = this.look(game);
    room.localToWorld(camera.position.set(eye.x, eye.y, centre.z - away));
    camera.quaternion.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, Math.PI + room.rotation.y);
    camera.updateMatrixWorld(true);
    // Utsnittet er nøyaktig speilet, sett skrått fra der du står.
    const side = eye.x;
    const up = centre.y - eye.y;
    camera.projectionMatrix.makePerspective(side - HALF[0], side + HALF[0], up + HALF[1], up - HALF[1], away, away + 15);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    // Speilet viser hodet ditt, men ikke tekst og slør foran øynene.
    const faces = (game.me?.figure.meshes ?? []).filter((m) => m.name.startsWith('Hodet'));
    const off = [game.veil, game.words, game.note, game.curtain, game.text, game.quest.panel, game.skills?.panel, game.quest.finale?.lids, game.meter?.board, game.mate?.front, this.mesh].filter((o) => o?.visible);
    for (const o of off) o.visible = false;
    for (const m of faces) m.visible = true;
    const back = [];
    if (game.disguise?.on) {
      game.disguise.show();
      back.push(() => game.disguise.back());
    }
    const visitor = this.ghost > 0 && game.monsters?.[0];
    if (visitor) back.push(this.stand(visitor, room.localToWorld(new THREE.Vector3(eye.x + 0.65, 0, eye.z + 1)), room.rotation.y + Math.PI - 0.3));
    if (game.tag?.on) { game.tag.show(head, camera, true); back.push(() => game.tag.hide()); }
    const { enabled } = renderer.xr;
    const before = renderer.getRenderTarget();
    renderer.xr.enabled = false;
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(before);
    renderer.xr.enabled = enabled;
    for (const o of off) o.visible = true;
    for (const m of faces) m.visible = false;
    for (const restore of back) restore();
  }

  // Stiller et monster et sted i speilbildet, og bare der. Svarer med det som setter det tilbake.
  stand({ root, figure }, { x, z }, turn) {
    const { uHazeMix, uTorch } = figure.uniforms;
    const kept = [root.visible, root.position.clone(), root.rotation.clone(), uHazeMix.value, uTorch.value, figure.meshes.map((m) => m.visible)];
    root.visible = true;
    root.position.set(x, 0, z);
    root.rotation.set(0, turn, 0);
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
        vec2 g = vec2(vUv.x * 7.0, vUv.y * 72.0);   // små dioder på rad
        vec2 id = floor(g);
        float r = fract(sin(dot(id, vec2(12.9, 78.2)) + vSeed) * 437.5);
        float on = step(0.4, r) * (0.25 + 0.75 * smoothstep(0.2, 0.5, texture2D(uNoise, vec2(r, t * 0.06 + r)).r));
        vec2 q = abs(fract(g) - 0.5);
        float led = smoothstep(0.34, 0.26, q.x) * smoothstep(0.22, 0.14, q.y);
        c = mix(vec3(0.006), (r > 0.93 ? vec3(1.0, 0.28, 0.16) : r > 0.8 ? vec3(1.0, 0.62, 0.22) : vec3(0.3, 0.95, 0.6)) * on, led);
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
        c = mix(vKind > 0.5 && vKind < 1.5 ? vec3(1.0, 0.4, 0.12) : vec3(0.26, 1.0, 0.6), vec3(1.0, 0.1, 0.05), uPanic) * v * 0.5;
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
    this.told = {};
    this.boards = [];
    const { x, y, turn = 0 } = bane.things.find((t) => t.type === 'speil');
    this.group.rotation.y = -turn * (Math.PI / 2);
    this.group.position.set((x + 0.5) * CELL, 0, (y + 0.5) * CELL);
    this.group.translateZ(-CELL / 2);
    this.group.updateMatrixWorld(true);
    this.metal = look.prop('#6f7a7d', { light: LIGHT, shine: 0.7 });
    this.dark = look.prop('#2b3134', { light: LIGHT, shine: 0.5 });
    this.redMetal = look.prop('#5a5f62', { light: RED, shine: 0.7 });
    this.redDark = look.prop('#23272a', { light: RED, shine: 0.6 });
    this.screens = monitors();
    this.mirror = new Mirror(this.group);
    this.group.add(this.mirror.mesh);
    const kit = new Kit();
    this.frame();
    this.makeTable(kit);
    this.makePipes(kit);
    this.group.add(...kit.meshes());
    this.makeDoor();
    this.makeFarWall();
    this.makeWalls();
    const closed = firstVisit();
    if (!closed) this.makeApeWall();
    this.hats = closed ? null : new HatWall(this.game, this.wall(this.group, 2.85, 0, 0));
    this.toys = new Toys(this, this.group.worldToLocal(this.position.clone()).z);
    this.pals = new Pals(this);
    this.sofa = new SofaCorner(this);
    if (!closed) this.shop = new Shop(this.game, this.wall(this.group, WIDE[0], 5.35, Math.PI / 2));
    this.rank = new RankBoard(this.game, this.wall(this.group, WIDE[0], 7.8, Math.PI / 2));
    if (closed) {
      const shut = new Shutters(this);
      shut.add(this.wall(this.group, WIDE[0], 5.35, Math.PI / 2), 'SHOP', { x: -0.22, wide: 2.3 });
      shut.add(this.wall(this.group, 0, 0, 0), 'APES AND HATS', { x: 2.41, wide: 2.5 });
      shut.add(this.wall(this.group, -2, 0, 0), 'MY BOOK', { wide: 1.5 });
      this.toys.close();
      shut.lid(this.group);
    } else {
      if (roomsOpen()) this.rooms = new RoomBoard(this.game, this.wall(this.group, WIDE[1], 1.05, -Math.PI / 2));
      this.book = new Book(this.game, this.wall(this.group, -2, 0, 0));
      this.max = new MaxCorner(this, this.wall(this.group, WIDE[0], 3, Math.PI / 2));
    }
    if (wasHome()) {
      const spot = this.wall(this.group, WIDE[0], 3, Math.PI / 2);
      spot.position.y = 1.72;
      spot.translateZ(0.14);
      this.portrait = new Portrait(this.game, spot, gang());
    }
    // Det bak speilet tegnes bare når du er der, for fra lobbyen er speilet tett.
    this.hidden = new THREE.Group();
    this.group.add(this.hidden);
    this.makeDesk();
    this.makeWatch();
    this.makeHammer();
    this.makePlayers();
    this.makeComputer();
    this.fittings().catch((error) => { console.error(error); });
  }

  // Rørene i taket, skapene, konsollen og vifta. De kommer på plass når fila er lastet.
  async fittings() {
    const { bane, game, group } = this;
    const parts = await loadFittings(game.renderer);
    if (this.gone) return;
    const { light } = game.world;
    const turned = group.rotation.y;
    const at = (x, z) => { const p = group.localToWorld(new THREE.Vector3(x, 0, z)); return { x: p.x, z: p.z }; };
    const places = FITTINGS.map(([name, x, z, turn]) => ({ name, ...at(x, z), turn: turn + turned }));
    // Taket: kanalen går på langs av rommet, men ikke der lampene er.
    for (let x = WIDE[0] + 1; x < WIDE[1]; x += 2) for (let z = 4; z < DEEP; z += 2) {
      const p = at(x, z);
      const lit = bane.things.some((t) => t.type === 'lampe' && [-0.9, 0.9].some((d) => { const q = at(x, z + d); return t.x === Math.floor(q.x / CELL) && t.y === Math.floor(q.z / CELL); }));
      if (!lit) places.push({ name: x > 0 && x < 2 ? 'tak-a' : 'tak-b', ...p, y: HUNG, turn: turned, out: 0 });
    }
    places.push({ name: 'vifte', ...at(-0.7, DEEP - 0.1), turn: Math.PI + turned });
    this.fan = fan(parts, light, { ...at(-0.7, DEEP - 0.1), turn: Math.PI + turned });
    this.loose = new THREE.Group();
    this.loose.add(...fit(parts, light, places), this.fan);
    const side = (turn) => Math.abs(Math.sin(turn + turned)) > 0.5;
    this.loose.add(look.contacts(FITTINGS.map(([, x, z, turn, wide, deep]) => { const p = at(x + Math.sin(turn) * deep / 2, z); return { at: [p.x, 0.012, p.z], wide: side(turn) ? [deep * 0.8, wide * 0.65] : [wide * 0.65, deep * 0.8] }; })));
    game.world.group.add(this.loose);
    const { furniture } = bane;
    if (furniture && !furniture.lobby) {
      furniture.lobby = true;
      furniture.add(FITTINGS.map(([, x, z, turn, wide, deep]) => ({ ...at(x + Math.sin(turn) * deep / 2, z), turn: turn + turned, wide, deep, high: 1.4 })));
      furniture.add([{ ...at(CRATE.x, CRATE.z), turn: turned, wide: CW * 2, deep: CD * 2, high: FLOOR }, ...BLOCKS.map((b) => ({ ...b, ...at(b.x, b.z), turn: turned }))]);
    }
    game.cold = true;
  }

  // Et sted ved en vegg. Der er x bortover veggen og z ut fra den.
  wall(parent, x, z, turn) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = turn;
    parent.add(g);
    return g;
  }

  // En tegning som henger et sted. draw får pennen.
  board(parent, [w, h], [px, py], place, draw) {
    const d = drawing(px, py);
    draw(d.pen, px, py);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: d.map, transparent: true }));
    mesh.position.set(...place);
    parent.add(mesh);
    this.boards.push(d.map);
    return { ...d, mesh };
  }

  // --- Lobbyen ---

  frame() {
    this.group.add(piece('lobby', 'speil', { light: ROOM }));
    // Fra baksiden er speilet et vindu inn til lobbyen.
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(2, HEIGHT), new THREE.MeshBasicMaterial({ color: '#0c2a26', transparent: true, opacity: 0.45, depthWrite: false }));
    glass.rotation.y = Math.PI;
    glass.position.set(0, HEIGHT / 2, 0.05);
    this.group.add(glass);
  }

  // Bordet står på langs, med en krakk på hver side. Boksen med øksene er i enden mot deg når du våkner.
  makeTable(kit) {
    const { metal } = this;
    const { z } = this.group.worldToLocal(this.position.clone());
    this.group.add(piece('lobby', 'bord', { light: ROOM }).translateZ(z));
    const turned = Math.abs(Math.sin(this.group.rotation.y)) > 0.5;
    this.group.add(look.contacts([[0, z, 0.75, 1.5], [-0.78, z, 0.32, 1.1], [0.78, z, 0.32, 1.1], [2, DEEP - 0.3, 1.1, 0.45]].map(([x, along, a, b]) => ({ at: this.group.localToWorld(new THREE.Vector3(x, 0.012, along)).toArray(), wide: turned ? [b, a] : [a, b] }))));
    for (const s of [-1, 1]) {
      const stool = piece('lobby', 'krakk', { light: ROOM });
      stool.position.set(s * 0.78, 0, z);
      this.group.add(stool);
    }
    const wood = worn.wood('#d8c8b0', LIGHT, { low: TOP + 0.01 });
    const bz = z + 0.52;
    kit.box(wood, [0.42, 0.02, 0.62], [0, TOP + 0.01, bz]);
    for (const s of [-1, 1]) for (const h of [0.055, 0.145]) {
      kit.box(wood, [0.02, 0.075, 0.62], [s * 0.2, TOP + h, bz]);
      kit.box(wood, [0.38, 0.075, 0.02], [0, TOP + h, bz + s * 0.3]);
    }
    for (const a of [-1, 1]) for (const b of [-1, 1]) kit.box(metal, [0.05, 0.2, 0.05], [a * 0.19, TOP + 0.1, bz + b * 0.29]);
    this.axes = [[0.05, -0.17, 0.2, 0.3], [-0.06, 0.02, -0.25, -0.12], [0.06, 0.18, 0.15, -0.36]].map(([ax, az, tip, lean], i) => {
      const axe = axeMesh();
      axe.position.set(ax, TOP + 0.27, bz + az);
      axe.rotation.set(tip, i * 2.1, lean);
      this.group.add(axe);
      return axe;
    });
    this.box = this.group.localToWorld(new THREE.Vector3(0, TOP + 0.35, bz)); // midten av boksen i verden
  }

  makePipes(kit) {
    const from = 2.2; // forbi døra
    for (const [x, r, start] of [[WIDE[1] - 0.18, 0.09, 0], [WIDE[1] - 0.4, 0.05, 0], [WIDE[0] + 0.14, 0.07, from]]) kit.add(this.metal, new THREE.CylinderGeometry(r, r, DEEP - start, 10), [x, HEIGHT - 0.16, (DEEP + start) / 2], [Math.PI / 2, 0, 0]);
  }

  // Døra til usafe sone er rett til venstre for speilet. Kraftfeltet står i åpningen, og klokka over viser hvor lenge det holder.
  makeDoor() {
    const g = this.gate = this.wall(this.group, WIDE[0], 1, Math.PI / 2);
    g.add(piece('lobby', 'port', { light: ROOM, colour: '#7dffb8', glow: 1, lit: 0 }));
    this.clock = this.board(g, [1.6, 0.4], [512, 128], [0, HEIGHT - 0.25, 0.156], () => {});
    this.board(g, [2.1, 0.36], [768, 128], [0, HEIGHT - 0.68, 0.165], (pen, w, h) => {
      pen.fillStyle = '#d8a516';
      pen.fillRect(0, 0, w, h);
      pen.fillStyle = '#17150f';
      for (let x = -h; x < w; x += 56) for (const y of [0, h - 20]) {
        pen.beginPath();
        pen.moveTo(x, y + 20); pen.lineTo(x + 20, y); pen.lineTo(x + 48, y); pen.lineTo(x + 28, y + 20);
        pen.fill();
      }
      pen.font = '900 70px system-ui, sans-serif';
      pen.textAlign = 'center';
      pen.textBaseline = 'middle';
      pen.fillText('START HERE', w / 2, h / 2 + 3);
    });
    // Døra er på langveggen, så du ser den fra siden når du kommer. Derfor stikker det et skilt ut fra veggen også.
    const flag = new THREE.Group();
    flag.position.set(START.x, START.y, 0.78);
    flag.rotation.y = START.turn;
    g.add(flag);
    this.board(flag, [1.15, 0.62], [512, 276], [0, 0, 0], (pen, w, h) => {
      pen.fillStyle = '#f2b51e';
      pen.fillRect(0, 0, w, h);
      pen.strokeStyle = pen.fillStyle = '#17150f';
      pen.lineWidth = 12;
      pen.strokeRect(14, 14, w - 28, h - 28);
      pen.font = '900 104px ui-rounded, system-ui, sans-serif';
      pen.textAlign = 'center';
      pen.textBaseline = 'middle';
      pen.fillText('START', w / 2, 92);
      pen.fillText('HERE', w / 2, 192);
    });
    this.tick();
  }

  // Benken og skapet står i den andre enden. Skapet står åpent, og inni er veien til den store jungelen, se skjult.js.
  makeFarWall() {
    const { dark } = this;
    const g = this.wall(this.group, 0, DEEP, Math.PI); // her er x motsatt vei
    const cabinet = new THREE.Group();
    cabinet.position.set(-2, 0, 0);
    g.add(cabinet);
    const frame = worn.metal('#3c4444', LIGHT, { rust: 0.6 });
    const steel = worn.metal('#5f685e', LIGHT, { rust: 0.6, size: 1.7, shift: [0.55, 0.42] });
    const vine = look.prop('#3f7a2c', { light: [0.5, 0.75, 0.4], glow: 0.05 });
    const parts = new Kit();
    parts.box(frame, [1.9, 2.15, 0.05], [0, 1.075, 0.05]);
    for (const s of [-1, 1]) parts.box(frame, [0.06, 2.15, 0.6], [s * 0.95, 1.075, 0.32]);
    for (const h of [0.03, 2.13]) parts.box(frame, [1.9, 0.06, 0.6], [0, h, 0.32]);
    // Dørene er slått helt opp, så det er god plass inn.
    for (const s of [-1, 1]) {
      const door = new Kit();
      door.box(steel, [0.9, 2.02, 0.04], [-s * 0.45, 1.08, 0]);
      for (const h of [0.1, 2.06]) door.box(steel, [0.9, 0.05, 0.06], [-s * 0.45, h, 0]);
      for (const x of [0.03, 0.87]) door.box(steel, [0.05, 1.92, 0.06], [-s * x, 1.08, 0]);
      for (const h of [0.35, 1.8]) door.box(frame, [0.05, 0.16, 0.08], [0, h, 0]);
      for (let i = 0; i < 4; i++) door.box(dark, [0.34, 0.018, 0.05], [-s * 0.45, 1.72 + i * 0.06, 0]);
      for (const [material, list] of door.lists) for (const part of list) parts.add(material, part, [s * 0.97, 0, 0.62], [0, s * 1.9, 0]);
    }
    // Lianer har vokst ut av skapet.
    for (let i = 0; i < 9; i++) {
      const x = -0.86 + i * 0.215;
      const long = 0.25 + 0.5 * roll(i + 3) + (i % 8 ? 0 : 0.9);
      parts.add(vine, new THREE.CylinderGeometry(0.012, 0.008, long, 6), [x, 2.1 - long / 2, 0.64 + 0.03 * roll(i)]);
      for (let k = 0; k < long * 9; k++) parts.add(vine, new THREE.SphereGeometry(0.05, 8, 5).scale(0.62, 1.25, 0.2), [x + 0.04 * (k % 2 ? 1 : -1), 2.05 - k * 0.11, 0.66 + 0.02 * roll(k + i)], [0.4, roll(k * 3 + i) * 2, k % 2 ? 0.8 : -0.8]);
    }
    // Skiltet henger ned fra taket, foran lyset.
    for (const s of [-1, 1]) parts.box(frame, [0.012, 0.6, 0.012], [s * 0.55, 2.8, 1.19]);
    parts.box(frame, [1.36, 0.32, 0.02], [0, 2.42, 1.185]);
    cabinet.add(...parts.meshes());
    this.jungle = this.board(cabinet, [1.3, 0.26], [640, 128], [0, 2.42, 1.2], () => {});
    this.jungleSign();
  }

  // Skiltet over skapet. Er jungelen stengt, står det hva som skal til.
  jungleSign() {
    const { pen, map } = this.jungle;
    pen.fillStyle = '#233018';
    pen.fillRect(0, 0, 640, 128);
    pen.fillStyle = '#c9f08a';
    pen.font = '900 92px ui-rounded, system-ui, sans-serif';
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    if (isOpen('jungel')) { pen.fillText('THE JUNGLE', 320, 68, 600); map.needsUpdate = true; return; }
    pen.font = '900 70px ui-rounded, system-ui, sans-serif';
    pen.fillText('THE JUNGLE', 320, 46, 600);
    pen.fillStyle = '#ffd257';
    pen.font = '800 38px ui-rounded, system-ui, sans-serif';
    pen.fillText(hintOf('jungel').toUpperCase(), 320, 100, 600);
    map.needsUpdate = true;
  }

  // Noen har telt forsøkene på den ene veggen, og ripet inn en advarsel på den andre.
  makeWalls() {
    this.board(this.wall(this.group, WIDE[0], 5.2, Math.PI / 2), [2.7, 0.874], [1024, 332], [0, 2.1, 0.12], (pen) => {
      pen.lineCap = 'round';
      pen.lineJoin = 'round';
      pen.font = '900 128px "Marker Felt", "Comic Sans MS", system-ui, sans-serif';
      pen.textAlign = 'center';
      pen.fillStyle = 'rgba(70, 6, 4, .9)';
      ['DO NOT TURN', 'AROUND'].forEach((line, row) => [...line].forEach((c, i) => {
        const n = row * 20 + i;
        const x = 512 + (i - (line.length - 1) / 2) * 80;
        const y = 126 + row * 140 + 14 * roll(n);
        pen.save();
        pen.translate(x, y);
        pen.rotate(0.24 * (roll(n + 0.4) - 0.5));
        pen.fillText(c, 0, 0);
        pen.restore();
        if (c !== ' ' && roll(n + 0.7) > 0.5) pen.fillRect(x - 20 + 40 * roll(n + 0.2), y - 20, 5, 30 + 60 * roll(n + 0.9)); // det har rent
      }));
    });
    const g = this.wall(this.group, WIDE[1], 7.2, -Math.PI / 2);
    this.board(g, [4.6, 1.5], [1536, 512], [0, 1.2, 0.03], (pen) => {
      pen.lineCap = 'round';
      for (let row = 0; row < 7; row++) for (let i = 0; i < 26; i++) {
        const n = row * 26 + i;
        if (row === 6 && i > 15) break;
        const [x, y] = [30 + i * 57 + 8 * roll(n), 24 + row * 68 + 8 * roll(n + 0.5)];
        pen.strokeStyle = `rgba(20, 16, 12, ${0.45 + 0.4 * roll(n + 0.3)})`;
        pen.lineWidth = 3 + 2 * roll(n + 0.8);
        pen.beginPath();
        for (let k = 0; k < 4; k++) { pen.moveTo(x + k * 10 + 3 * roll(n + k), y); pen.lineTo(x + k * 10 + 4 * roll(n * 3 + k), y + 40); }
        if (row < 6 || i < 15) { pen.moveTo(x - 6, y + 32); pen.lineTo(x + 38, y + 8); }
        pen.stroke();
      }
    });
  }

  // Rett til høyre for speilet velger du hvilken ape du er. Da er du ikke et monster lenger.
  makeApeWall() {
    this.apes = new ApeWall(this.game, this.wall(this.group, 1.5, 0, 0));
    this.apes.onChoose = () => {
      if (!this.mirror.mask) return;
      this.mirror.mask = this.game.wish = null;
      this.game.dress(null);
      this.drawMonsters();
    };
  }

  // --- Bak speilet ---

  // Den nærmeste fløyen til høyre: pulten med de fire knappene og den store skjermen.
  makeDesk() {
    const g = this.wall(this.hidden, WING, -3, -Math.PI / 2);
    g.add(piece('kontroll', 'pult', { light: DECK }));
    this.main = this.board(g, [1.86, 0.93], [1024, 512], [0, 1.55, 0.105], () => {});
    const kit = new Kit();
    for (const s of [-1, 1]) for (const [i, z] of [1.5, 2.75].entries()) for (const y of [0.95, 1.65]) {
      kit.add(this.screens, monitor(0.98, 0.58, [2, 0, 1, 3, 0, 1, 3, 2][(s > 0) * 4 + i * 2 + (y > 1)]), [s * 0.912, y, z], [0, -s * Math.PI / 2, 0]);
    }
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) kit.box(this.redDark, [0.04, 0.08, 0.05], [s * 0.96, 0.61, 1.5 + i * 0.4]); // pluggene til kablene
    g.add(...kit.meshes());
    const lean = 0.35;
    const onDesk = (x, along, up) => [x, 0.52 - Math.sin(lean) * along + Math.cos(lean) * up, 0.52 + Math.cos(lean) * along + Math.sin(lean) * up];
    this.buttons = new Buttons(this.game, BUTTONS.map(([colour], i) => {
      const button = this.button(g, colour, new THREE.Vector3(...onDesk((i - 1.5) * 0.4, 0.02, i === 3 ? 0.044 : 0.054)), i === 3 ? 'sopp' : 'knapp');
      button.mesh.rotation.x = lean;
      return button;
    }));
    this.show = 'MAP';
    this.wait = 0;
    this.drawMain();
  }

  button(parent, colour, place, shape = 'knapp') {
    const mesh = piece('kontroll', shape, { colour, glow: 0.5, lit: 0, light: DECK });
    const { material } = mesh;
    mesh.position.copy(place);
    parent.add(mesh);
    return { mesh, material, place, down: 0 };
  }

  // Den nærmeste fløyen til venstre: skap fulle av lamper, øyne på skjermene, og en stol som er tom. Den snur seg etter deg.
  makeWatch() {
    const g = this.wall(this.hidden, -WING, -3, Math.PI / 2);
    const dark = this.redDark;
    const kit = new Kit();
    for (const s of [-1, 1]) {
      const rack = piece('kontroll', 'skap', { light: DECK });
      rack.position.x = s * 0.48;
      g.add(rack);
      // Diodene sitter i en glipe til høyre på hver skuff.
      let y = 0.1;
      for (let i = 0; y < 2.05; i++) {
        const tall = UNITS[i % UNITS.length];
        const lamps = monitor(0.166, tall * 0.6, 4);
        for (let k = 0; k < 4; k++) lamps.attributes.uv.setY(k, (y + tall * (0.2 + 0.6 * lamps.attributes.uv.getY(k))) / 2.2);
        kit.add(this.screens, lamps, [s * 0.48 + 0.23, y + tall / 2, 0.4935]);
        y += tall;
      }
      kit.box(dark, [0.05, 0.66, 1.06], [s * 0.97, 1.4, 2]);
      kit.add(this.screens, monitor(0.98, 0.58, 1), [s * 0.94, 1.4, 2], [0, -s * Math.PI / 2, 0]);
    }
    g.add(...kit.meshes());
    this.chair = new THREE.Group();
    this.chair.add(piece('kontroll', 'stol', { light: DECK }));
    this.chair.position.set(0, 0, 1.4);
    this.chair.rotation.y = Math.PI;
    this.chairTurn = this.group.rotation.y + g.rotation.y;
    g.add(this.chair);
  }

  // Innerst i gangen henger bann-hammeren, med en lapp i en snor. Den kan tas med (hammer.js).
  makeHammer() {
    const g = this.wall(this.hidden, 0, HALLWAY, 0);
    const kit = new Kit();
    const steel = worn.metal('#a8b0b4', [0.6, 0.3, 0.27], { rust: 0.5, size: 0.9 });
    const red = worn.metal('#7c2a20', [0.7, 0.4, 0.36], { rust: 0.5, size: 0.7 });
    const wood = worn.wood('#d8b89a', [0.6, 0.4, 0.34], { board: 0.3, low: -0.15, upright: true });
    kit.box(worn.metal('#1f2224', [0.6, 0.3, 0.27], { rust: 0.3 }), [1.3, 1.75, 0.06], [0, 1.2, 0.03]);
    for (const s of [-1, 1]) kit.box(this.redMetal, [0.05, 0.05, 0.3], [s * 0.1, 1.47, 0.18]);
    g.add(...kit.meshes());
    // Selve hammeren er for seg, med neven i origo, så den kan tas ned.
    const home = new THREE.Group();
    home.position.set(0, 0.86, 0.24);
    g.add(home);
    const model = new THREE.Group();
    const loose = new Kit();
    loose.box(steel, [0.62, 0.28, 0.28], [0, 0.79, 0]);
    for (const s of [-1, 1]) loose.box(red, [0.09, 0.32, 0.32], [s * 0.3, 0.79, 0]);
    loose.add(wood, new THREE.CylinderGeometry(0.036, 0.044, 0.8, 10), [0, 0.27, 0]);
    loose.add(red, new THREE.CylinderGeometry(0.052, 0.052, 0.26, 10), [0, 0, 0]);
    const cord = new THREE.CatmullRomCurve3([[0, -0.12, 0], [0.07, -0.18, 0.01], [-0.03, -0.26, 0.01], [0.08, -0.34, 0.01]].map((p) => new THREE.Vector3(...p)));
    loose.add(wood, new THREE.TubeGeometry(cord, 16, 0.007, 5), [0, 0, 0]);
    model.add(...loose.meshes());
    this.board(model, [0.36, 0.18], [256, 128], [0.08, -0.42, 0.02], (pen) => {
      pen.fillStyle = '#d9cfae';
      pen.beginPath();
      pen.roundRect(2, 2, 252, 124, 22);
      pen.fill();
      pen.fillStyle = '#a3140a';
      pen.font = '900 84px system-ui, sans-serif';
      pen.textAlign = 'center';
      pen.textBaseline = 'middle';
      pen.fillText('BAN', 128, 68);
    });
    this.hammer = new BanHammer(this.game, this.bane, model, home);
    // Kom du tilbake med den, er det den samme som henger her, og du har den fortsatt.
    const { banner } = this.game;
    this.game.loseBanner?.();
    if (banner?.side) this.hammer.take(banner.side);
  }

  // Den innerste fløyen til høyre: lista over spillerne. Er du i et rom med venner, står de her også.
  makePlayers() {
    const g = this.wall(this.hidden, WING, -7, -Math.PI / 2);
    g.add(piece('kontroll', 'ramme', { light: BLUE }).translateY(1.2));
    this.players = this.board(g, [1.5, 1.9], [768, 973], [0, 1.2, 0.04], () => {});
    this.drawPlayers();
  }

  drawPlayers() {
    const { pen, map } = this.players;
    const { width: w, height: h } = map.image;
    const { room } = this.game.together;
    this.counted = room.stamp;
    const seats = room.inside ? [room.seat, ...room.people.keys()] : [null];
    blank(pen, w, h);
    write(pen, 'PLAYERS', 50, 84, 60, ON, { weight: 700 });
    write(pen, `${seats.length}/4`, w - 50, 84, 60, DIM, { align: 'right' });
    pen.fillStyle = DIM;
    pen.fillRect(50, 140, w - 100, 3);
    for (let i = 0; i < 4; i++) {
      const here = i < seats.length;
      const y = 236 + i * 158;
      pen.strokeStyle = here ? ON : '#1d3f2e';
      pen.lineWidth = 3;
      pen.strokeRect(50, y - 58, w - 100, 116);
      write(pen, `0${i + 1}`, 80, y + 3, 40, DIM);
      write(pen, !here ? 'EMPTY' : i ? room.nameOf(seats[i]).toUpperCase() : 'YOU', 170, y + 3, 56, here ? ON : DIM, { weight: 700 });
      if (here) write(pen, 'ALIVE', w - 80, y + 3, 34, ON, { align: 'right' });
    }
    if (seats.length < 4) write(pen, 'WAITING FOR OTHERS', 50, 890, 34, DIM);
    map.needsUpdate = true;
  }

  // Datamaskinen står ved siden av lista, langs veggen i samme fløy.
  makeComputer() {
    const g = this.wall(this.hidden, 2.7, -7.94, 0);
    this.computer = new OwnerComputer(this.game, g);
    this.computerAt = new THREE.Vector2(2.7, -7.3);
  }

  // Den innerste fløyen til venstre: tavla med alle monstrene, noen på hver side. Velg ett, og se deg i speilet.
  makeMonsterBoard() {
    const g = this.wall(this.hidden, -WING, -7, Math.PI / 2);
    const top = 0.45 + (ROWS + 1) * ROW;
    const frame = piece('kontroll', 'ramme', { light: GREEN });
    frame.position.y = (top - 0.1) / 2 + 0.3;
    frame.scale.y = (top - 0.1) / 1.9;
    g.add(frame);
    this.monsterBoard = this.board(g, [1.5, top - 0.1], [1024, Math.round(DOTS * (top - 0.1))], [0, (top - 0.1) / 2 + 0.3, 0.04], () => {});
    // Knappene er de samme på alle sidene. De to nederste er deg selv og neste side.
    const spots = Array.from({ length: ROWS * COLUMNS }, (_, i) => [WARN, Math.floor(i / ROWS), i % ROWS]);
    this.masks = new Buttons(this.game, [...spots, [LAMP, 0, ROWS], [LAMP, 1, ROWS]].map(([colour, column, row]) => {
      const button = this.button(g, colour, new THREE.Vector3(column ? 0.65 : -0.09, this.rowHeight(row), 0.062));
      button.mesh.rotation.x = Math.PI / 2;
      button.wall = true;
      return button;
    }));
    this.leaf = 0;
    this.drawMonsters();
  }

  rowHeight(row) { return 0.48 + (ROWS - row) * ROW; }

  get leaves() { return Math.ceil(MONSTERS.length / (ROWS * COLUMNS)); }

  // Monsteret på plass nummer i på siden som er framme.
  specimen(i) { return MONSTERS[this.leaf * ROWS * COLUMNS + i]?.[0] ?? null; }

  drawMonsters() {
    const { pen, map } = this.monsterBoard;
    const { width: w, height: h } = map.image;
    blank(pen, w, h, '255, 122, 90');
    write(pen, 'SPECIMENS', 40, 62, 56, BAD, { weight: 700 });
    write(pen, `${this.leaf + 1}/${this.leaves}`, w - 40, 62, 44, '#9a4a38', { weight: 700, align: 'right' });
    pen.fillStyle = '#6d3428';
    pen.fillRect(40, 104, w - 80, 3);
    const line = (column, row, text, small, on, lit = BAD) => {
      const [x, y] = [column ? 530 : 24, h - (this.rowHeight(row) - 0.3) * DOTS];
      pen.fillStyle = on ? BAD : '#1a0a07';
      pen.fillRect(x, y - 62, 385, 124);
      write(pen, small, x + 16, y - 30, 24, on ? '#1a0a07' : '#9a4a38');
      write(pen, text, x + 16, y + 18, 42, on ? '#120403' : lit, { weight: 700 });
    };
    for (let i = 0; i < ROWS * COLUMNS; i++) {
      const kind = this.specimen(i);
      this.masks.list[i].mesh.visible = Boolean(kind);
      if (kind) line(Math.floor(i / ROWS), i % ROWS, nameOf(kind), `S-${String(this.leaf * ROWS * COLUMNS + i + 1).padStart(2, '0')}`, this.mirror.mask === kind);
    }
    line(0, ROWS, 'YOURSELF', 'YOU', !this.mirror.mask, ON);
    line(1, ROWS, 'MORE', 'NEXT', false, ON);
    map.needsUpdate = true;
  }

  choose(i) {
    const { game } = this;
    const all = ROWS * COLUMNS;
    if (i < all && !this.specimen(i)) return; // tom plass
    this.masks.list[i].down = 1;
    game.sound.once('knapp');
    if (i > all) {
      this.leaf = (this.leaf + 1) % this.leaves;
      this.drawMonsters();
      return;
    }
    const m = i < all ? this.specimen(i) : null;
    this.mirror.mask = game.wish = m; // «Be the monster» begynner med det du valgte
    game.dress(m).catch((error) => console.warn(error));
    if (m) game.sound.once('hvisking');
    game.say(m ? 'Look in the mirror.' : '', 4);
    this.drawMonsters();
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
      game.say('They know where you are.', 4);
    }
  }

  // Den store skjermen.
  drawMain() {
    const { pen, map } = this.main;
    const { game, bane } = this;
    const text = (words, x, y, size = 34, colour = ON, align = 'left') => write(pen, words, x, y, size, colour, { align, weight: 700 });
    blank(pen, 1024, 512);
    const beasts = (game.hunters ?? []).map((m) => ({ x: m.x, z: m.z, far: Math.hypot(m.x - game.head.x, m.z - game.head.z), state: m.state })).sort((a, b) => a.far - b.far);
    if (this.show === 'MAP') {
      const s = 15;
      const [ox, oy] = [16, 16];
      const mark = (px, pz, r, colour) => { pen.fillStyle = colour; pen.beginPath(); pen.arc(ox + (px / CELL) * s, oy + (pz / CELL) * s, r, 0, 7); pen.fill(); };
      for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (bane.floorAt(x, y)) {
        pen.fillStyle = bane.waterAt(x, y) ? '#0b2c36' : bane.holeAt(x, y) ? '#000' : '#0c2419';
        pen.fillRect(ox + x * s, oy + y * s, s, s);
      }
      pen.strokeStyle = '#58b486';
      pen.lineWidth = 2;
      pen.beginPath();
      for (let y = 0; y <= SIZE; y++) for (let x = 0; x <= SIZE; x++) for (const v of [true, false]) if (bane.edge(v, x, y) % 2) {
        pen.moveTo(ox + x * s, oy + y * s);
        pen.lineTo(ox + (x + !v) * s, oy + (y + v) * s);
      }
      pen.stroke();
      pen.lineWidth = 1;
      for (const i of this.quest.items) if (i.kind === 'bit' && !i.taken) mark(i.home.x, i.home.z, 7, '#ffc46a');
      for (const m of beasts) mark(m.x, m.z, 9, BAD);
      mark(game.head.x, game.head.z, 6, '#fff');
      text('SURVEILLANCE', 540, 54, 40);
      text('SECTOR 03 / LIVE', 540, 96, 24, DIM);
      for (const [i, [colour, words]] of [['#fff', 'YOU'], ['#ffc46a', 'KEY PIECES'], [BAD, 'THE HUNTERS']].entries()) {
        pen.fillStyle = colour;
        pen.beginPath();
        pen.arc(556, 148 + i * 60, 10, 0, 7);
        pen.fill();
        text(words, 584, 150 + i * 60, 30);
      }
    } else if (this.show === 'THEM') {
      text('THE HUNTERS', 60, 66, 46);
      beasts.forEach((m, i) => {
        const colour = m.state === 'jager' ? BAD : ON;
        text(`NO. ${i + 1}`, 60, 166 + i * 80, 40, colour);
        text(`${Math.round(m.far)} METRES`, 280, 166 + i * 80, 40, colour);
        text(m.state === 'jager' ? 'HAS SEEN YOU' : 'SEARCHING', 620, 166 + i * 80, 40, colour);
      });
      if (!beasts.length) text('NONE ARE AWAKE', 60, 180, 44);
    } else if (this.show === 'YOU') {
      text('SUBJECT NO. 4,771', 60, 66, 46);
      ['SPECIES: APE', 'TAKEN FROM: THE JUNGLE', `LIVES LEFT: ${this.quest.lives}`, 'STATUS: AWAKE', 'THE OTHER 4,770: GONE'].forEach((l, i) => text(l, 60, 156 + i * 66, 38));
    } else {
      text('WE SEE YOU', 512, 256, 120, BAD, 'center');
    }
    map.needsUpdate = true;
  }

  // Klokka over døra viser hvor lenge kraftfeltet holder.
  tick() {
    const { left } = this.quest;
    const s = Math.ceil(left);
    if (s === this.shown) return;
    this.shown = s;
    const { pen, map } = this.clock;
    const colour = s > 60 ? ON : BAD;
    blank(pen, 512, 128);
    write(pen, 'FORCE', 22, 44, 34, colour, { weight: 700 });
    write(pen, 'FIELD', 22, 86, 34, colour, { weight: 700 });
    write(pen, s ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : 'GONE', 494, 68, 100, colour, { align: 'right', weight: 700 });
    map.needsUpdate = true;
  }

  // Sier noe når du er nær en ting, men ikke om og om igjen.
  tell(name, near, words, sound) {
    if (!near || this.time < (this.told[name] ?? 0)) return;
    this.told[name] = this.time + 45;
    this.game.say(words, 4);
    if (sound) this.game.sound.once(sound);
  }

  // Er spilleren i lobbyen, bak speilet eller ute? Brukes av musikken.
  where() {
    const { head } = this.game;
    if (this.bane.floorAt(Math.floor(head.x / CELL), Math.floor(head.z / CELL)) !== LOBBY) return 'ute';
    return this.group.worldToLocal(head.clone()).z < 0 ? 'bak' : 'lobby';
  }

  update(delta) {
    const { game } = this;
    this.time += delta;
    this.tick();
    this.group.visible = game.head.distanceTo(this.position) < FAR;
    this.pals.update(delta);
    if (!this.group.visible) return;
    if (!this.masks && game.dress) this.makeMonsterBoard();
    this.sofa.update(delta);
    this.shop?.update(delta);
    this.max?.update(delta);
    this.portrait?.update(delta);
    this.rank.update(delta);
    this.rooms?.update(delta);
    this.fan?.userData.spin(delta);
    wearHat(game.me, delta);
    crown(game.me, leads());
    this.mirror.watch(delta, game);
    const { x, z } = this.group.worldToLocal(game.head.clone());
    this.hidden.visible = z < 0.1;
    this.panic = Math.max(0, this.panic - delta);
    this.screens.uniforms.uPanic.value = Math.min(1, this.panic, (5 - this.panic) * 2);
    if (z > 0) { this.apes?.update(delta); this.hats?.update(delta); this.book?.update(delta); }
    if (z > 0 || this.where() !== 'bak') return;
    const wing = Math.abs(x) < 0.7 ? '' : `${z > -5 ? 'nær' : 'langt'} ${x > 0 ? 'høyre' : 'venstre'}`;
    for (const [buttons, place, act] of [[this.buttons, 'nær høyre', this.press], [this.masks, 'langt venstre', this.choose]]) {
      if (!buttons) continue;
      const i = wing === place ? buttons.read() : -1;
      if (wing !== place) buttons.clicked = false;
      if (i >= 0) act.call(this, i);
      buttons.spring(delta);
      for (const b of buttons.list) b.material.uniforms.uGlow.value = 0.5 + b.down;
    }
    this.computer.update(delta, Math.hypot(x - this.computerAt.x, z - this.computerAt.y) < 1.1);
    this.tell('hammer', !this.hammer.side && z < HALLWAY + 1.9 && Math.abs(x) < 1, 'The ban hammer.\nTake it.');
    this.tell('players', wing === 'langt høyre' && x > 3.6 && game.together.room.alone, 'Nobody is here.\nYou think.');
    const seat = this.chair.getWorldPosition(new THREE.Vector3());
    const want = Math.atan2(game.head.x - seat.x, game.head.z - seat.z) - this.chairTurn;
    const off = Math.atan2(Math.sin(want - this.chair.rotation.y), Math.cos(want - this.chair.rotation.y));
    this.chair.rotation.y += off * Math.min(1, delta * 0.6);
    this.wait -= delta;
    if (this.wait > 0) return;
    this.wait = 0.5;
    if (this.counted !== game.together.room.stamp) this.drawPlayers();
    this.drawMain();
  }

  dispose() {
    this.gone = true;
    this.loose?.removeFromParent();
    this.loose?.traverse((o) => o.geometry?.dispose());
    this.mirror.dispose();
    this.rooms?.dispose();
    // Har du banhammeren i hånden når du går gjennom en portal, blir den med.
    if (this.hammer.side && this.game.travelling && this.game.thump) {
      this.game.loseBanner();
      this.game.banner = this.hammer;
      this.hammer.travel();
    } else this.hammer.dispose();
    this.buttons.dispose();
    this.apes?.dispose();
    this.hats?.dispose();
    letDown();
    this.sofa.dispose();
    this.shop?.dispose();
    this.max?.dispose();
    this.portrait?.dispose();
    this.rank.dispose();
    this.pals.dispose();
    this.toys.dispose();
    this.book?.dispose();
    this.computer.dispose();
    this.masks?.dispose();
    for (const map of this.boards) map.dispose();
  }
}
