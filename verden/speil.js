// Speil som virker. Det store henger i lobbyen, og garderoben har sitt eget. De henger i hvert sitt rom, så bare ett tegnes om gangen.
import * as THREE from 'three';
import { CELL, HEIGHT } from './bane.js';
import * as look from './flater.js';
import { carried } from './ihaanden.js';

const NEAR = 9;                // så langt unna virker speilet
const STARE = 7;               // sekunder foran speilet før du ikke er alene i det
const GHOST = 2.4;             // og så lenge står det der
const WHOLE = 14;         // så langt unna ser du det, i meter. Det er hele rommet
const [CLOSE, SMOOTH, SPARE] = [2.6, 69, 15000]; // meter, bilder i sekundet og millisekunder, se reflect()

const BACK = new THREE.Quaternion().setFromAxisAngle(THREE.Object3D.DEFAULT_UP, Math.PI);
const way = new THREE.Quaternion();

// Armene er like lange som på figuren i speilet, og det du holder og armbåndet følger med hendene. Svarer med det som setter alt tilbake.
function shorten(game) {
  const { moved, back } = game.me.mirrored();
  const { bracelet, quest } = game;
  const things = [...carried(game)].map(([, model, side]) => [model, side]);
  for (const [side, toy] of Object.entries(quest.lobby?.toys?.held ?? {})) if (toy?.mesh) things.push([toy.mesh, side]);
  if (bracelet?.root) things.push([bracelet.root, bracelet.side ?? 'R']);
  const kept = [];
  for (const [o, side] of things) {
    if (!moved[side] || !o?.parent || kept.some(([other]) => other === o)) continue;
    kept.push([o, o.position.clone()]);
    const at = o.getWorldPosition(new THREE.Vector3()).add(moved[side]);
    o.position.copy(o.parent.worldToLocal(at));
    o.updateMatrixWorld(true);
  }
  return () => {
    for (const [o, at] of kept) { o.position.copy(at); o.updateMatrixWorld(true); }
    back();
  };
}

// Rommet tegnes én gang til, sett fra den andre siden, til et lite bilde.
export class Mirror {
  // room er en gruppe der speilet henger i veggen, z er ut fra den og x er bortover. Speilet i lobbyen dekker hele ruta, og uten noe annet blir alle slik.
  // wide og high er størrelsen i meter, og low er høyden på underkanten. whole er hvor langt unna du ser noe i det, og aside hvor langt til siden.
  // haunted er at du ikke er alene i det når du stirrer lenge.
  constructor(room, { wide = CELL, high = HEIGHT, low = 0, out = 0.1, whole = WHOLE, aside = 5.5, haunted = false } = {}) {
    Object.assign(this, { room, whole, aside, haunted, half: [wide / 2, high / 2] });
    this.centre = new THREE.Vector3(0, low + high / 2, out);
    this.target = new THREE.WebGLRenderTarget(Math.round(432 * wide), Math.round(1080 * (high / HEIGHT)), { samples: 4 });
    this.target.texture.colorSpace = THREE.SRGBColorSpace;
    this.target.texture.internalFormat = 'RGBA8';
    this.target.isXRRenderTarget = true; // samme fargeregning som ellers, så ingen programmer lages på nytt
    this.camera = new THREE.PerspectiveCamera();
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(wide, high), new THREE.ShaderMaterial({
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
    const gaze = game.forward.clone().applyQuaternion(room.getWorldQuaternion(way).invert());
    return { eye, gaze, away: eye.z - this.centre.z };
  }

  // Ser du mot speilet, og er du på riktig side av det?
  seen(game) {
    const { eye, gaze, away } = this.look(game);
    return away >= 0.06 && away <= this.whole && gaze.z < 0.5 && Math.abs(eye.x) < this.aside;
  }

  watch(delta, game) {
    if (!this.haunted) return;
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
    const { centre, camera, target, room, half } = this;
    const { renderer, scene, head } = game;
    const { eye } = this.look(game);
    room.localToWorld(camera.position.set(eye.x, eye.y, centre.z - away));
    room.getWorldQuaternion(camera.quaternion).multiply(BACK);
    camera.updateMatrixWorld(true);
    // Utsnittet er nøyaktig speilet, sett skrått fra der du står.
    const side = eye.x;
    const up = centre.y - eye.y;
    camera.projectionMatrix.makePerspective(side - half[0], side + half[0], up + half[1], up - half[1], away, away + this.whole + 1);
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
    game.me?.slim(false);
    back.push(() => game.me?.slim(true));
    if (game.inVR && game.me && !game.disguise?.on) back.push(shorten(game));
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

  dispose() { this.target.dispose(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
