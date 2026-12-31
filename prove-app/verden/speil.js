// Speil som virker. Det store henger i lobbyen, og garderoben har sitt eget. De henger i hvert sitt rom, så bare ett tegnes om gangen.
import * as THREE from 'three';
import { CELL, HEIGHT } from './bane.js';
import * as look from './flater.js';
import { crest } from './hattemaal.js';
import { carried } from './ihaanden.js';
import { clamp } from './smaatt.js';

const NEAR = 9;                // så langt unna virker speilet
const STARE = 7;               // sekunder foran speilet før du ikke er alene i det
const GHOST = 2.4;             // og så lenge står det der
const WHOLE = 14;         // så langt unna ser du det, i meter. Det er hele rommet
const SHARP = 4.5;         // nærmere enn dette er bildet i det helt skarpt, i meter. Lenger unna er speilet mindre, og da holder det med færre punkter
const TIRED = 0.8;         // og så stor del av skarpheten har det når brillene ikke henger med
const TINY = 0.035;        // så liten kan en ting være i forhold til avstanden før den ikke er med i speilbildet
const HEAVY = 400;         // trekanter en ting må ha før det lønner seg å regne ut om den synes
const [CLOSE, SMOOTH, SPARE] = [2.6, 69, 15000]; // meter, bilder i sekundet og millisekunder, se reflect()

const BACK = new THREE.Quaternion().setFromAxisAngle(THREE.Object3D.DEFAULT_UP, Math.PI);
const way = new THREE.Quaternion();
const [at, corner, box, sees] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Box3(), new THREE.Matrix4()];
const size = ({ index, attributes, instanceCount = 1, isInstancedBufferGeometry: many }) => ((index ?? attributes.position).count / 3) * (many ? instanceCount : 1);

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
  // within er rommet speilet ser inn i, som [fra x, til x, fra z, til z]. Ting i rommene ved siden av er ikke med i det.
  // haunted er at du ikke er alene i det når du stirrer lenge.
  constructor(room, { wide = CELL, high = HEIGHT, low = 0, out = 0.1, whole = WHOLE, aside = 5.5, haunted = false, within = null } = {}) {
    Object.assign(this, { room, within, whole, aside, haunted, half: [wide / 2, high / 2] });
    this.centre = new THREE.Vector3(0, low + high / 2, out);
    this.target = new THREE.WebGLRenderTarget(Math.round(432 * wide), Math.round(1080 * (high / HEIGHT)), { samples: 4 });
    this.target.texture.colorSpace = THREE.SRGBColorSpace;
    this.target.texture.internalFormat = 'RGBA8';
    this.target.isXRRenderTarget = true; // samme fargeregning som ellers, så ingen programmer lages på nytt
    this.camera = new THREE.PerspectiveCamera();
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(wide, high), new THREE.ShaderMaterial({
      uniforms: { ...look.shared, uMap: { value: this.target.texture }, uPart: { value: new THREE.Vector4(1, 1, 1, 1) } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform sampler2D uMap, uNoise; uniform vec4 uPart; varying vec2 vUv;
        void main() {
          vec3 c = pow(texture2D(uMap, min(vec2(1.0 - vUv.x, vUv.y) * uPart.xy, uPart.zw)).rgb, vec3(2.2));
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
    if (this.stared > STARE) this.ghost = GHOST; // uten lyd: i lobbyen hørtes pusten bare ut som en feil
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
    if (game.tag?.on) { game.tag.show(head, camera, true, game.disguise?.on ? game.disguise.root.position.y + game.disguise.tall - head.y : game.me ? crest(game.me) : 0); back.push(() => game.tag.hide()); }
    if (game.walls?.at >= 0) { // bare det speilet ser, og ikke det du ser, se innsyn.js
      const sees = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      game.walls.lens(game).look(sees, room.localToWorld(new THREE.Vector3(eye.x, 0, centre.z + 0.3)), game, camera.position);
    }
    back.push(this.leave(game));
    this.sharpen(clamp(SHARP / away, 0.35, 1) * (game.inVR && this.spare > performance.now() ? TIRED : 1));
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

  // part er hvor stor del av bildet som brukes, fra 0 til 1.
  sharpen(part) {
    const { width, height } = this.target;
    const [w, h] = [Math.round(width * part), Math.round(height * part)];
    this.target.viewport.set(0, 0, w, h);
    this.target.scissor.set(0, 0, w, h);
    this.target.scissorTest = part < 1;
    this.mesh.material.uniforms.uPart.value.set(w / width, h / height, (w - 0.5) / width, (h - 0.5) / height);
  }

  // Speilet tegner rommet én gang til, så det som ikke synes i det, eller er for smått til å savnes, er ikke med:
  // streken rundt alle andre enn deg, småting langt unna, og det som står utenfor bildet. Du selv og det du holder, er alltid med.
  // Alt går på laget, for visible styres av andre. Svarer med det som setter det tilbake.
  leave(game) {
    const { camera } = this;
    const mine = game.me?.figure.root;
    const kept = [];
    sees.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const visit = (o) => {
      if (!o.visible || o === mine) return;
      for (const child of o.children) visit(child);
      if (!o.isMesh || !(o.layers.mask & 1) || !this.wasted(o, game.head)) return;
      kept.push(o, o.layers.mask);
      o.layers.mask = 0;
    };
    visit(game.scene);
    return () => { for (let i = 0; i < kept.length; i += 2) kept[i].layers.mask = kept[i + 1]; };
  }

  wasted(m, head) {
    if (/ strek$/.test(m.name)) return true;
    const { geometry: g } = m;
    if (!g.boundingSphere) g.computeBoundingSphere();
    const ball = (!m.userData.within && m.boundingSphere) || g.boundingSphere; // det som tegnes av sammekall.js, har en kule ingen ser
    const { radius } = ball;
    at.copy(ball.center).applyMatrix4(m.matrixWorld);
    const away = at.distanceTo(this.camera.position);
    const close = at.distanceToSquared(head) < 4;
    // Det som står i de andre rommene synes høyst som en smal stripe gjennom åpningen. Veggene og gulvet der er store, og blir med.
    if (this.within && !close && radius < 9 && at.lengthSq() > 0.01) {
      const [x0, x1, z0, z1] = this.within;
      this.room.worldToLocal(corner.copy(at));
      const elsewhere = corner.x < x0 || corner.x > x1 || corner.z < z0 || corner.z > z1;
      if (elsewhere && (m.frustumCulled || m.parent.position.lengthSq() + m.position.lengthSq() > 0)) return true;
    }
    if (!m.frustumCulled || m.isInstancedMesh || m.isSkinnedMesh) return false;
    if (!close && radius < TINY * away) return true;
    if (size(g) < HEAVY) return false;
    // Kula rundt en ting er ofte mye større enn tingen. Alle hjørnene på esken utenfor samme kant av speilet er sikkert ute.
    if (!g.boundingBox) g.computeBoundingBox();
    box.copy(g.boundingBox);
    let [left, right, over, under, far, near] = [0, 0, 0, 0, 0, 0];
    for (let i = 0; i < 8; i++) {
      corner.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).applyMatrix4(m.matrixWorld);
      const { x, y, z } = corner;
      const e = sees.elements;
      const w = e[3] * x + e[7] * y + e[11] * z + e[15];
      const [cx, cy, cz] = [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]];
      left += cx < -w; right += cx > w; over += cy > w; under += cy < -w; far += cz > w; near += cz < -w;
    }
    return [left, right, over, under, far, near].includes(8);
  }

  dispose() { this.target.dispose(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
