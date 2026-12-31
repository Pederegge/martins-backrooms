// Et stort, bredt lerret i mørket. Filmene du ser utenfra, er tatt opp på forhånd med ekte dybdeskarphet og i stereo, se sperre/opptak/.
// Selve filmen spilles usynlig ved siden av, så lyden, teksten, klippene og det å hoppe over er som ellers. Er opptaket ikke klart, ser du den levende filmen i stedet.
import * as THREE from 'three';

const ON = true;                         // false slår av alle opptakene, og da vises de levende filmene
const DARK = 5;                          // det eneste laget du ser mens lerretet er oppe
const [AWAY, WIDE, SHAPE] = [5, 2.2, 1920 / 804]; // meter til lerretet, hvor stor vinkel det dekker, og formatet
const EDGE = [0.07, 0.09];               // kanten går over i mørket, så stor del av bredden og høyden
// I brillene står lerretet stille i rommet, så hodet styrer blikket som ellers. Det følger aldri etter mens du ser på, for det gir kvalme.
// Ser du et annet sted når det klippes, henges det opp på nytt der du ser, mens det er helt svart.
const FREE = [0.3, 0.2];                 // så langt til siden og opp eller ned må du se før det flyttes i klippet, i radianer
const LIGHTS = 0.15;                     // sekunder bildet bruker på å komme etter at det er flyttet
const STEEP = 0.7;                       // så langt opp eller ned det kan henge
const LINE = [-0.31, 0.9];               // teksten: så langt nede på lerretet, i høyder, og litt nærmere deg enn bildet
const [LAGS, LOST] = [0.06, 0.6];        // sekunder: så mye kan bildet være etter før det tar igjen, og når det hopper
const STUCK = 1.2;                       // henger det etter så mange sekunder i strekk, vises den levende filmen
const WORDS = -0.6;                      // på skjerm står teksten nederst i bildet
const PAUSED = 300;                      // står spillet stille så mange millisekunder, gjør opptaket det også
const ready = new Map();

const play = (name) => {
  const video = document.createElement('video');
  Object.assign(video, { muted: true, playsInline: true, preload: 'auto' });
  // Hele filen hentes først, så bildet aldri venter på nettet midt i filmen.
  fetch(new URL(`./opptak/${name}.webm`, import.meta.url)).then((r) => (r.ok ? r.blob() : Promise.reject(r.status)))
    .then((file) => { video.src = URL.createObjectURL(file); video.load(); }, () => { video.failed = true; });
  return video;
};

// Henter opptaket, så det er klart når filmen begynner. Kan kalles så ofte du vil. Svarer false når opptak ikke skal vises.
export function fetchReel(name) {
  if (!ON || globalThis.OPPTAK) return false; // når det tas opp, skal det levende vises
  if (!ready.has(name)) ready.set(name, play(name));
  return true;
}

// Halve bildet er til venstre øye og halve til høyre. eye er 0 eller 1.
function sheet(eye, vr) {
  const g = new THREE.CylinderGeometry(AWAY, AWAY, (AWAY * WIDE) / SHAPE, 64, 24, true, Math.PI - WIDE / 2, WIDE);
  const { uv } = g.attributes;
  const lit = new Float32Array(uv.count * 3);
  for (let i = 0; i < uv.count; i++) {
    const [x, y] = [uv.getX(i), uv.getY(i)];
    const soft = THREE.MathUtils.smoothstep(Math.min(x, 1 - x), 0, EDGE[0]) * THREE.MathUtils.smoothstep(Math.min(y, 1 - y), 0, EDGE[1]);
    lit.fill(soft, i * 3, i * 3 + 3);
    uv.setX(i, 0.5 * (1 - x) + 0.5 * eye);
  }
  if (vr) g.setAttribute('color', new THREE.BufferAttribute(lit, 3));
  return g;
}

export class Reel {
  // Svarer null når opptaket ikke er klart.
  static of(game, name) {
    const video = ready.get(name);
    return video?.src && !video.error && video.readyState >= 3 ? new Reel(game, name, video) : null;
  }

  constructor(game, name, video) {
    Object.assign(this, { game, name, video });
    const { camera, body, inVR } = game;
    this.map = Object.assign(new THREE.VideoTexture(video), { colorSpace: THREE.SRGBColorSpace, generateMipmaps: false });
    this.material = new THREE.MeshBasicMaterial({ map: this.map, side: THREE.BackSide, fog: false, toneMapped: false, vertexColors: inVR });
    this.root = new THREE.Group();
    for (const eye of inVR ? [0, 1] : [0]) {
      const mesh = new THREE.Mesh(sheet(eye, inVR), this.material);
      mesh.layers.set(inVR ? eye + 1 : DARK);
      mesh.frustumCulled = false;
      this.root.add(mesh);
    }
    if (inVR) {
      this.root.rotation.order = 'YXZ';
      this.hang();
      body.add(this.root);
    } else {
      const tall = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect);
      this.root.position.z = AWAY - (AWAY * Math.sin(WIDE / 2)) / Math.tan(Math.min(tall, 2) / 2);
      camera.add(this.root);
    }
    this.lit = [game.veil, game.words, game.note].filter(Boolean);
    for (const o of this.lit) o.traverse((c) => c.layers.enable(DARK));
    this.saw = camera.layers.mask;
    camera.layers.set(DARK);
    this.said = game.wordsAt;
    if (inVR) game.wordsOn = this.line = new THREE.Object3D(); else game.wordsAt = WORDS;
    if (this.line) { this.line.position.set(0, (LINE[0] * AWAY * WIDE) / SHAPE, -AWAY * LINE[1]); this.root.add(this.line); }
    this.seen = performance.now();
    this.watch = setInterval(() => { if (performance.now() - this.seen > PAUSED) video.pause(); }, PAUSED);
    video.currentTime = 0;
  }

  // Dit du ser, til siden og opp eller ned.
  gaze() {
    const way = new THREE.Vector3(0, 0, -1).applyQuaternion(this.game.camera.quaternion);
    return [Math.atan2(-way.x, -way.z), THREE.MathUtils.clamp(Math.asin(way.y), -STEEP, STEEP)];
  }

  // Henger lerretet rett foran deg, der du ser akkurat nå.
  hang() {
    this.root.position.copy(this.game.camera.position);
    [this.root.rotation.y, this.root.rotation.x] = this.gaze();
  }

  // Kalles når det klippes. Bildet holdes mørkt til opptaket også er forbi klippet.
  cut(time) {
    if (!this.line) return;
    const { rotation } = this.root;
    const [turn, tilt] = this.gaze();
    const side = Math.atan2(Math.sin(turn - rotation.y), Math.cos(turn - rotation.y));
    if (Math.abs(side) < FREE[0] && Math.abs(tilt - rotation.x) < FREE[1]) return;
    this.hang();
    this.moved = time;
  }

  // Mellom to stykker av opptaket vises levende bilder. Da er lerretet borte, og opptaket venter der det neste stykket begynner.
  rest(next) {
    if (this.resting) return;
    this.resting = true;
    this.root.visible = false;
    this.game.camera.layers.mask = this.saw;
    this.game.wordsAt = this.said;
    if (this.line) this.game.wordsOn = null;
    this.video.pause();
    if (next !== undefined) this.video.currentTime = next;
  }

  wake() {
    if (!this.resting) return;
    this.resting = false;
    this.root.visible = true;
    this.game.camera.layers.set(DARK);
    if (this.line) { this.game.wordsOn = this.line; this.hang(); } else this.game.wordsAt = WORDS;
  }

  // Bildet følger klokka til filmen. Svarer false når opptaket har stoppet opp.
  update(time, delta) {
    const { video } = this;
    this.seen = performance.now();
    if (this.moved !== undefined) this.material.color.setScalar(THREE.MathUtils.clamp((video.currentTime - this.moved) / LIGHTS, 0, 1));
    if (video.paused && !video.ended) video.play().catch(() => {});
    const late = time - video.currentTime;
    if (Math.abs(late) > LOST && !video.seeking && time < video.duration) video.currentTime = time;
    video.playbackRate = Math.abs(late) > LAGS ? 1 + THREE.MathUtils.clamp(late, -0.25, 0.25) : 1;
    this.stuck = Math.abs(late) > LOST && !video.ended ? (this.stuck ?? 0) + delta : 0;
    return this.stuck < STUCK;
  }

  dispose() {
    clearInterval(this.watch);
    this.video.pause();
    this.game.camera.layers.mask = this.saw;
    this.game.wordsAt = this.said;
    this.game.wordsOn = null;
    this.line?.removeFromParent();
    for (const o of this.lit) o.traverse((c) => c.layers.disable(DARK));
    this.root.removeFromParent();
    for (const m of this.root.children) m.geometry.dispose();
    this.material.dispose();
    this.map.dispose();
    const { src } = this.video;
    this.video.removeAttribute('src');   // slipp filen først, ellers leter nettleseren etter en adresse som er borte
    this.video.load();
    URL.revokeObjectURL(src);
    ready.delete(this.name); // spilles den igjen, hentes den på nytt fra nettleserens lager
  }
}
