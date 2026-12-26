// Et minne. Du tar opp noe en av vennene har mistet, og et øyeblikk er du tilbake i jungelen, med bein og alt.
// Det regner, og alt er svart og hvitt bortsett fra den tingen. Stemmen er din egen, som i en gammel detektivfilm.
import * as THREE from 'three';
import { FRIENDS, Mate } from './apeliv.js';
import { loadApes } from './ape.js';
import { Glimpse } from './blikk.js';
import { note } from './funn.js';
import { wood } from './hjemkomst.js';
import { Jungle, STUMP, jungleMap, loadJungle, restJungle } from './jungel.js';
import { falling } from './ruinlys.js';
import { gap } from './smaatt.js';

const YOU = { x: STUMP.x + 0.1, z: STUMP.z + 3.6 }; // der du sitter, ved foten av stubben
const PATIENCE = 8;     // så lenge ventes det på jungelen og apene
const DUSK = 0.42;
const smooth = THREE.MathUtils.smoothstep;

// Hvert minne: hvem det handler om, hvor de andre sitter, og når ordene kommer. talk er [sekund, lyd, tekst, sekunder].
const STORIES = {
  scarf: {
    who: 0, long: 12.4,
    sit: { 0: [0.06, -1.3], 2: [-0.85, -1.6], 1: [1.0, -1.5] }, // målt fra deg
    talk: [[1.1, 'minne-skjerf1', '“It was raining.”', 1.7], [3.2, 'minne-skjerf2', '“Bo gave me half his scarf.”', 2.4], [6.1, 'minne-skjerf3', '“The bigger half.”', 1.8], [9.4, 'minne-skjerf4', '“Nobody gets left,” he said.', 2.4]],
    gives: [2.6, 5.4],      // Bo rekker deg enden av skjerfet
    claps: [7.6, 1, 0],     // Kiki klapper to ganger, og Bo svarer
  },
};

export const MEMORIES = Object.keys(STORIES);

const GREY = `float grey_ = dot(gl_FragColor.rgb, vec3(0.3, 0.56, 0.14));
  gl_FragColor.rgb = vec3(0.94, 1.0, 1.05) * smoothstep(0.0, 1.15, pow(grey_, 0.82)) * 1.05;
  #include <colorspace_fragment>`;

// Tar fargene ut av alt i group, unntatt det som står i keep.
function drain(group, keep) {
  group.traverse((o) => {
    if (!o.material || o === keep) return;
    for (const m of [o.material].flat()) {
      if (m.userData.grey) continue;
      m.userData.grey = true;
      if (m.isShaderMaterial) { m.fragmentShader = m.fragmentShader.replace('#include <colorspace_fragment>', GREY); m.needsUpdate = true; continue; }
      const [before, key] = [m.onBeforeCompile, m.customProgramCacheKey()];
      m.onBeforeCompile = (shader, renderer) => { before.call(m, shader, renderer); shader.fragmentShader = shader.fragmentShader.replace('#include <colorspace_fragment>', GREY); };
      m.customProgramCacheKey = () => `minne ${key}`;
      m.needsUpdate = true;
    }
  });
}

// Enden av skjerfet, fra halsen til hånda som rekker det fram.
const [PARTS, BROAD] = [10, 0.052];
function band(material) {
  const g = new THREE.PlaneGeometry(1, 1, 1, PARTS);
  g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => [0.392, 0.053, 0.026]).flat(), 3));
  const m = new THREE.Mesh(g, material);
  m.frustumCulled = false;
  m.visible = false;
  return m;
}

function stretch(mesh, from, to, much) {
  mesh.visible = much > 0.05;
  const at = mesh.geometry.attributes.position;
  for (let i = 0; i <= PARTS; i++) {
    const t = i / PARTS;
    const y = from.y + (to.y - from.y) * t - 0.14 * Math.sin(Math.PI * t);
    for (const s of [0, 1]) at.setXYZ(i * 2 + s, from.x + (to.x - from.x) * t + (s - 0.5) * BROAD * 2, y + (s ? 0.012 : -0.012), from.z + (to.z - from.z) * t);
  }
  // Tuppen henger ned fra hånda.
  for (const s of [0, 1]) at.setXYZ(PARTS * 2 + s, to.x + (s - 0.5) * BROAD * 2, to.y - 0.13, to.z + 0.03);
  at.needsUpdate = true;
  mesh.geometry.computeVertexNormals();
}

export class Recall extends Glimpse {
  // kind er tingen du tok opp, se pynt.js.
  constructor(game, kind, done) {
    super(game, STORIES[kind].long, done, { clear: true });
    note(`minne-${kind}`); // til samleboka
    Object.assign(this, { story: STORIES[kind], waited: 0, said: 0, mates: [], music: 'lobby' });
    game.sound.prepare('regn', 'klapp-2', ...this.story.talk.map(([, name]) => name));
    Promise.all([loadApes(), loadJungle(game.renderer)]).then(([file]) => { this.file = file; }).catch((error) => { console.error(error); this.waited = PATIENCE; });
  }

  get mood() { return { tension: 0, hunted: false }; }
  get hands() { return true; }

  ready(delta) {
    if (this.file) return true;
    this.waited += delta;
    if (this.waited > PATIENCE) this.finish();
    return false;
  }

  // Bygges i mørket.
  arrive() {
    const { game, story } = this;
    this.before = { bane: game.bane, light: game.me?.figure.light, legs: game.me?.legs, far: game.camera.far, emitters: game.sound.emitters };
    this.hidden = game.scene.children.filter((c) => c !== game.body && c !== game.me?.root && c.visible);
    for (const c of this.hidden) c.visible = false;
    this.world = new THREE.Group();
    game.scene.add(this.world);
    const bane = game.bane = jungleMap();
    bane.eyes = () => 0;
    this.jungle = new Jungle(bane);
    this.world.add(this.jungle.group);
    const u = this.jungle.uniforms;
    u.uDusk.value = DUSK;
    this.rain = falling(1100, { speed: 10, wide: 11, size: 0.012, long: 36, tint: [1.9, 1.95, 2.0], alpha: 0.7, wind: [0.16, 0.1] });
    this.world.add(this.rain);
    const light = { at: (x, y, z, nx, ny) => new Float32Array(10).map((_, i) => (i < 3 ? [0.2, 0.21, 0.22][i] + 0.42 * (0.5 + 0.5 * ny) + 0.12 * nx : 0)) };
    if (game.me) { game.me.figure.samples = null; game.me.figure.light = light; game.me.legs = true; }
    const place = wood(bane, { ...YOU, r: 1 });
    this.mates = Object.entries(story.sit).map(([id, [dx, dz]]) => {
      const mate = new Mate(this.file, light, this.world, place, { x: YOU.x + dx, z: YOU.z + dz, heading: Math.atan2(-dx, -dz), who: FRIENDS[id], legs: true, sound: game.sound });
      mate.call = Infinity; // ingen småprat nå
      return Object.assign(mate, { id: Number(id), spot: { x: YOU.x + dx, z: YOU.z + dz } });
    });
    this.owner = this.mates.find((m) => m.id === story.who);
    drain(this.world, this.owner.chimp.worn);
    this.end = band(this.owner.chimp.worn.material);
    this.world.add(this.end);
    this.owner.chimp.figure.uniforms.uAura.value.set(0, 0, 0);
    game.sound.emitters = [];
    game.sound.atmos.place = null;
    this.patter = game.sound.hold('regn', [YOU.x, 5, YOU.z], { reach: 12 });
    this.patter.set({ level: 0.9 });
    game.sound.listen(this.long);
    game.camera.far = 300;
    game.camera.updateProjectionMatrix();
    this.stand(YOU.x, YOU.z, this.owner.spot, -0.12);
    game.cold = true;
  }

  play(delta) {
    const { game, story, owner, time } = this;
    const { head } = game;
    const next = story.talk[this.said];
    if (next && time > next[0]) {
      this.said++;
      const { forward: f } = game;
      game.sound.from(next[1], [head.x + 0.3 * f.x, head.y, head.z + 0.3 * f.z], { level: 1.5, reach: 4 });
      game.say(next[2], next[3]);
    }
    const [asks, first, second] = story.claps;
    const clap = (id, times, wait = 0) => { this.mates.find((m) => m.id === id).begin('clap', { length: 1.6 + wait, times, wait: 0.35 + wait }); };
    if (time > asks && !this.clapped) { this.clapped = true; clap(first, 2); clap(second, 1, 1.0); }
    const [from, to] = story.gives;
    const give = smooth(time, from, from + 0.9) * (1 - smooth(time, to, to + 0.8));
    for (const m of this.mates) {
      if (m === owner && give > 0) {
        // Holder enden av skjerfet fram mot deg, og ser på deg.
        const { chimp } = m;
        m.leave();
        m.turn(delta, head.x, head.z, 5);
        const reach = m.at(0.1, 0.42, 0.2).lerp(new THREE.Vector3(head.x + 0.06, head.y - 0.36, head.z), 0.42 * give);
        stretch(this.end, m.at(0.03, 0.56, 0.17), reach, give);
        chimp.update(delta, head, { look: head, mood: 'cosy', roll: 0.08 * give, hands: { L: reach, R: m.at(-0.05, 0.5, 0.16) } });
        continue;
      }
      if (m === owner) this.end.visible = false;
      const sits = m.act?.name === 'clap' ? null : { ...m.spot, close: 0.3, act: 'sit' };
      if (gap(m, m.spot) > 0.5) Object.assign(m.chimp, m.spot);
      m.update(delta, head, sits);
    }
  }

  dispose() {
    super.dispose();
    const { game, before } = this;
    if (!before) return;
    this.before = null;
    for (const m of [...this.mates]) m.dispose();
    this.patter?.stop();
    game.bane = before.bane;
    if (game.sound) { game.sound.emitters = before.emitters; game.sound.atmos.place = undefined; }
    if (game.me) { game.me.figure.samples = null; Object.assign(game.me.figure, { light: before.light }); game.me.legs = before.legs; }
    game.camera.far = before.far;
    game.camera.updateProjectionMatrix();
    game.scene.remove(this.world);
    this.world.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
    this.jungle.uniforms.uShade.value?.dispose();
    restJungle();
    for (const c of this.hidden) c.visible = true;
  }
}
