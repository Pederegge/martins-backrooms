// Et stort, bredt lerret i mørket. Filmene du ser utenfra, er tatt opp på forhånd med ekte dybdeskarphet og i stereo, se sperre/opptak/.
// Selve filmen spilles usynlig ved siden av, så lyden, teksten, klippene og det å hoppe over er som ellers. Er opptaket ikke klart, ser du den levende filmen i stedet.
import * as THREE from 'three';

const ON = true;                         // false slår av alle opptakene, og da vises de levende filmene
const DARK = 5;                          // det eneste laget du ser mens lerretet er oppe
const [AWAY, WIDE, SHAPE] = [5, 1.6, 1920 / 804]; // meter til lerretet, hvor stor vinkel det dekker, og formatet
const DOWN = -0.12;                      // midten henger litt lavere enn øynene
const [LAGS, LOST] = [0.06, 0.6];        // sekunder: så mye kan bildet være etter før det tar igjen, og når det hopper
const STUCK = 1.2;                       // henger det etter så mange sekunder i strekk, vises den levende filmen
const WORDS = [-0.9, -0.6];              // teksten står nederst på lerretet, i brillene og på skjerm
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
function sheet(eye) {
  const g = new THREE.CylinderGeometry(AWAY, AWAY, (AWAY * WIDE) / SHAPE, 40, 1, true, Math.PI - WIDE / 2, WIDE);
  const { uv } = g.attributes;
  for (let i = 0; i < uv.count; i++) uv.setX(i, 0.5 * (1 - uv.getX(i)) + 0.5 * eye);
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
    this.material = new THREE.MeshBasicMaterial({ map: this.map, side: THREE.BackSide, fog: false, toneMapped: false });
    this.root = new THREE.Group();
    for (const eye of inVR ? [0, 1] : [0]) {
      const mesh = new THREE.Mesh(sheet(eye), this.material);
      mesh.layers.set(inVR ? eye + 1 : DARK);
      mesh.frustumCulled = false;
      this.root.add(mesh);
    }
    // I brillene står det fast i rommet, rett foran der du ser. På skjerm fyller det bildet.
    if (inVR) {
      const way = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
      this.root.position.copy(camera.position).add(new THREE.Vector3(0, DOWN * AWAY, 0));
      this.root.rotation.y = Math.atan2(-way.x, -way.z);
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
    game.wordsAt = WORDS[inVR ? 0 : 1];
    this.seen = performance.now();
    this.watch = setInterval(() => { if (performance.now() - this.seen > PAUSED) video.pause(); }, PAUSED);
    video.currentTime = 0;
  }

  // Bildet følger klokka til filmen. Svarer false når opptaket har stoppet opp.
  update(time, delta) {
    const { video } = this;
    this.seen = performance.now();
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
