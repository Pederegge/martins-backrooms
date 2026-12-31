// Et minne. Du tar opp noe en av vennene har mistet, og et øyeblikk er du tilbake i jungelen, med bein og alt.
// Det er ettermiddag og sol mellom trærne, og du ser hvem den vennen er. Det du husker, står som tekst. Hvert minne er koselig først og litt trist til slutt.
import * as THREE from 'three';
import { FRIENDS, Mate } from './apeliv.js';
import { loadApes } from './ape.js';
import { Glimpse } from './blikk.js';
import { glide } from './filmspraak.js';
import { note } from './funn.js';
import { setting } from './innstillinger.js';
import { Jungle, STUMP, jungleMap, loadJungle, restJungle, wood } from './jungel.js';
import { keepsake, lying } from './pynt.js';
import { gap } from './smaatt.js';
import { TopStage, loadTop, topMap } from './toppminne.js';
import { Ufo } from './ufo.js';
import { inBeam } from './ufojakt.js';

const YOU = { x: STUMP.x + 0.1, z: STUMP.z + 3.6 }; // der du sitter, ved foten av stubben
const PATIENCE = 8;     // så lenge ventes det på jungelen og apene
const UP = 21.5;        // så mye høyere skipet henger når dere er på toppen av trærne
const [CREEP, CLOSER] = [0.03, 0.2]; // du lener deg mot vennen: meter i sekundet, og meter i alt
const DUSK = 0.1;       // sola står lavt
const smooth = THREE.MathUtils.smoothstep;

// Hvert minne: hvem det handler om, hvor de andre sitter, og når ordene kommer. talk er [sekund, tekst, sekunder].
// gone er når de blir borte, og bare tingen ligger igjen der vennen satt.
// play er det de gjør i minnet. Den kalles i hvert bilde med minnet, sekundene og tiden siden sist, etter at apene er flyttet på.
const STORIES = {
  // Bo er stor og passer på alle. Du fryser, og han rekker deg enden av skjerfet sitt.
  scarf: {
    who: 0, long: 8.8, gone: 6.1,
    you: { x: 52.4, z: 55.4 }, top: true, night: true, // ved bålet på toppen, og det er natt
    sit: { 0: [0.3, -1.35], 2: [-1.6, -0.9], 1: [1.5, -1.5] }, // målt fra deg. Bålet er på skrå bak Bo
    talk: [[0.5, 'Bo.\nMy big friend.', 2.2], [2.9, 'I was cold.\nHe shared his scarf.', 2.7], [6.4, 'Who takes care\nof Bo now?', 2.1]],
    gives: [2.4, 5.4],      // Bo rekker deg enden av skjerfet
    play(r) {
      if (r.at(0.4)) r.owner.begin('beat', { length: 1.6 });
      if (r.at(3.6)) r.friend(2).begin('hop', { length: 1.6, low: true });
    },
  },
  // Kiki gir deg en blomst og klapper med deg. Du skal akkurat til å si noe, og så faller Pip ned fra et tre.
  flower: {
    who: 1, long: 15.6, gone: 13,
    you: { x: 31.8, z: 24.6 },   // lenger inne i skogen
    sit: { 1: [0.06, -1.3], 0: [-1.15, -1.9], 2: [0.95, -1.75] },
    talk: [[1.0, 'Kiki.\nShe gave me a flower.', 3], [8.0, 'I wanted to tell her\nsomething nice.', 2.6], [10.9, 'Then Pip fell\nout of a tree!', 2], [13.3, 'I never told her.', 2]],
    play(r, t, delta) {
      const [kiki, pip] = [r.owner, r.friend(2)];
      if (t < 10.3) { pip.up = true; pip.chimp.root.visible = false; }
      if (r.at(0.8)) { kiki.begin('offer', { length: 4.4 }); r.petal = keepsake('flower', 0.8); r.petal.scale.setScalar(0.55); r.world.add(r.petal); }
      if (r.petal) {
        // Den går fra hånda hennes og til deg.
        if (r.at(3.4) && kiki.act) kiki.act.given = true;
        const { head, forward: f } = r.game;
        if (kiki.act?.palm) r.palm = kiki.act.palm.clone();
        const mine = new THREE.Vector3(head.x + 0.42 * f.x, head.y - 0.26, head.z + 0.42 * f.z);
        if (r.palm) r.petal.position.copy(r.palm).lerp(mine, smooth(t, 3.4, 4.3));
        r.petal.visible = Boolean(r.palm) && t < 5.4;
      }
      if (r.at(4.4) || (r.at(6.6) && !r.clapped)) r.clap(1, 2);
      if (r.at(5)) r.game.say('Clap with Kiki!\nTwo times.', 2.6);
      const { claps } = r.game.quest;
      claps.update(delta);
      if (claps.twice && t > 4.4 && t < 7.8) { r.clapped = true; r.clap(1, 1); }
      if (r.at(10.3)) {
        pip.up = false;
        pip.chimp.root.visible = true;
        pip.chimp.ground += 3.4;
        pip.cry('sjimp-skrik2', 0.8);
      }
      if (r.at(10.75)) { r.noiseAt('kroppsfall', pip, 0.7); r.game.shudder?.(0.3, 90); pip.begin('knocked', { length: 2.4 }); }
      if (r.at(11.3)) for (const m of r.mates) if (m !== pip) m.begin('hop', { length: 1.9 });
    },
  },
  // Pip er liten og redd for torden. Du gjør en eikenøtt til en hjelm, og da tør han alt.
  acorn: {
    who: 2, long: 13.6, gone: 11,
    sit: { 2: [0.02, -1.3], 0: [-1.2, -1.85], 1: [1.15, -1.75] },
    talk: [[1.0, 'Pip was scared\nof thunder.', 2.9], [4.3, 'So I made him a helmet.', 2.4], [7.2, 'Then he was not\nscared of anything.', 2.8], [11.3, 'He never takes it off.\nHe is in trouble!', 2.2]],
    play(r) {
      const pip = r.owner;
      const hat = pip.chimp.worn;
      if (r.at(0.05)) { hat.visible = false; pip.begin('cower', { length: 4 }); }
      if (r.at(0.7)) { r.game.sound.once('torden'); r.game.shudder?.(0.35, 400); pip.cry('sjimp-klynk2', 0.8); }
      if (r.at(3.9)) { pip.leave(); r.cap = keepsake('acorn', 0.8); r.cap.scale.setScalar(pip.size * 0.95); r.world.add(r.cap); }
      if (r.cap && !r.capped) {
        // Den går fra hånda di og til hodet hans.
        const { head, forward: f } = r.game;
        const top = pip.chimp.figure.bones.Hode.getWorldPosition(new THREE.Vector3());
        top.y += 0.3 * pip.size;
        const t = smooth(r.time, 4.6, 5.9);
        r.cap.position.set(head.x + 0.45 * f.x, head.y - 0.3, head.z + 0.45 * f.z).lerp(top, t);
        r.cap.position.y += 0.25 * Math.sin(Math.PI * t);
        if (t === 1) {
          r.capped = true;
          r.cap.removeFromParent();
          hat.visible = true;
          r.noiseAt('knapp', pip, 0.8);
          r.game.shudder?.(0.2, 60);
        }
      }
      if (r.at(6.1)) pip.begin('hop', { length: 1.6, low: true });
      if (r.at(7.3)) r.game.sound.once('torden');
      if (r.at(7.8)) pip.begin('beat', { length: 2 });
      if (r.at(8.2)) for (const id of [0, 1]) r.friend(id).begin('hop', { length: 2 });
    },
  },
  // Pip er bestevennen din. Han får liv i den gamle radioen, og uten brillene finner han deg bare med hendene.
  glasses: {
    who: 2, long: 14.4, gone: 11.5,
    you: { x: 34.5, z: 44.5 },   // ved den veltede stokken
    sit: { 2: [-0.12, -1.3], 1: [1.1, -1.7], 0: [-1.2, -1.8] },
    radio: [0.52, -1.62],
    talk: [[1.0, 'Pip.\nMy best friend.', 2.8], [3.4, 'He can fix anything.', 2.2], [6.8, 'But he sees nothing\nwithout his glasses.', 3], [11.8, 'Hold on, Pip.\nI have them.', 2.4]],
    play(r) {
      const pip = r.owner;
      if (r.at(0.6)) pip.begin('hop', { length: 1.8, low: true });
      if (r.at(2.6)) pip.begin('unpick', { length: 2.6, at: r.radio.position.clone().add(new THREE.Vector3(-0.05, 0.2, 0)) });
      if (r.at(4.9)) {
        // Den virker, og de to andre danser.
        r.noise?.set({ level: 0 });
        r.tune.set({ level: 0.9 });
        r.tuned = true;
        for (const id of [0, 1]) r.friend(id).begin('hop', { length: 2 });
      }
      if (r.at(7.2)) r.tune.set({ level: 0.55 }); // lavere mens ordene kommer, men den spiller til minnet er over
      if (r.at(11.5)) r.tune.set({ level: 0.35 });
      if (r.at(13.7)) r.tune.set({ level: 0 });
      if (r.at(6.7)) { pip.also.visible = false; pip.begin('grope', { length: 2.6 }); }
      if (r.at(9.2)) pip.begin('seek'); // en klem
    },
  },
  // Kvelden på toppen av trærne en gang til. De løper fra strålen, forbi deg og bort over brua, slik de gjorde. Den tar dem en for en, og du rekker ikke fram.
  door: {
    long: 10.6, you: { x: 56, z: 29.9 }, faces: { x: 56, z: 42 }, top: true, night: true,
    sit: { 2: [0.35, 1.5], 1: [-0.4, 2.3], 0: [0.2, 3.2] },
    reaches: { 0: 7, 1: 5, 2: 3.4 },     // så langt fra deg er de når den tar dem. Pip er minst og kommer kortest
    lost: { 0: 2.6, 1: 4.5, 2: 6.5 },   // sekundet strålen har dem
    talk: [[0.9, 'We all ran.', 1.6], [4.7, 'I could not\nreach them.', 1.9], [8.3, 'Now I run to them.', 2.2]],
    play(r, t, delta) {
      const { game: { head, sound }, story: { lost, reaches }, mates, spotted: you } = r;
      const floor = (z) => r.game.bane.earthAt(56, z);
      r.ufo ??= new Ufo(r.world);
      // Den går fra den ene til den neste, og er framme akkurat når hver av dem har strakt ut hendene.
      const stops = [[0, 56, 50], ...[0, 1, 2].map((id) => [lost[id], r.friend(id)?.x ?? 56, you.z + reaches[id]]), [9.4, 56, you.z + reaches[2]]];
      const n = Math.max(1, stops.findIndex(([when]) => when > t));
      const [a, b] = [stops[n - 1], stops[n]];
      const part = smooth(t, Math.max(a[0] + (n > 1 ? 0.9 : 0), b[0] - 1.6), b[0]);
      r.spot ??= new THREE.Vector2();
      r.spot.set(a[1] + (b[1] - a[1]) * part, a[2] + (b[2] - a[2]) * part);
      const on = smooth(t, 0.4, 1.4) * (1 - smooth(t, 8, 8.6));
      r.ufo.update(40 + t, { spot: r.spot, ground: floor(r.spot.y), come: 1, beam: on, head, up: UP, away: 0.02 * smooth(t, 8.4, 10.6) ** 2 });
      if (r.at(0.4)) sound.from('straale', [56, floor(48) + 2, 48], { level: 0.9, reach: 9 });
      for (const m of mates) {
        const { chimp, id } = m;
        const s = t - lost[id];
        light(m, head, on * smooth(Math.hypot(m.x - r.spot.x, m.z - r.spot.y), 6, 1.5));
        if (s < 0) {
          const goal = { x: 56 + 0.32 * (id - 1), z: you.z + reaches[id] };
          m.update(delta, head, { ...goal, close: 0.25, speed: id === 2 ? 1.3 : 2.4, act: 'reach', more: { to: new THREE.Vector3(56, chimp.ground + 0.62, you.z + 14) } });
          continue;
        }
        if (r.at(lost[id])) {
          m.leave();
          inBeam(chimp);
          m.cry('sjimp-skrik', 1.8);
          sound.from('loft', [m.x, chimp.ground + 1, m.z], { level: 1.2, reach: 8 });
          r.game.shudder?.(0.4 + 0.2 * id, 220);
        }
        // Først henger den et øyeblikk med hendene mot deg. Så går det fort.
        const rise = 0.7 * smooth(s, 0, 0.9) + 0.35 * s + 5 * Math.max(0, s - 1) ** 1.8;
        chimp.ground = floor(m.z) + rise;
        chimp.root.visible = rise < 22;
        m.turn(delta, head.x, head.z, 5);
        const hold = 1 - smooth(s, 1, 1.7);
        const hand = (d) => m.at(d * 0.32, 0.36 + 0.64 * (1 - hold) + 0.08 * Math.sin(t * 9 + d + id), 0.2 + 0.4 * hold);
        chimp.update(delta, head, { look: head, mood: 'horror', roll: 0.25 * Math.sin(t * 1.7 + id * 2), hands: { L: hand(1), R: hand(-1) } });
      }
      r.steps = (r.steps ?? 0) - delta;
      if (r.steps < 0 && t < lost[2] - 0.8) { r.steps = 0.17; r.noiseAt('steg', mates.at(-1 - (Math.floor(t * 6) % 3)), 0.8); }
    },
    own: true,
  },
};

// Strålen er så lys at en venn foran den bare blir en skygge, så den får lys fra din side også.
function light({ x, z, chimp: { figure, ground } }, head, much) {
  const far = Math.hypot(head.x - x, head.z - z) || 1;
  figure.uniforms.uLamp.value.set(1.5, 1.9, 1.8).multiplyScalar(0.15 + 0.4 * much);
  figure.uniforms.uLampAt.value.set(x + (1.6 * (head.x - x)) / far, ground + 1.3, z + (1.6 * (head.z - z)) / far);
}

export const MEMORIES = Object.keys(STORIES);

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
  constructor(game, kind, done, { dark = false } = {}) {
    super(game, STORIES[kind].long, done, { clear: !dark });
    note(`minne-${kind}`); // til samleboka
    Object.assign(this, { kind, story: STORIES[kind], waited: 0, said: 0, mates: [], music: STORIES[kind].night ? 'lobby' : 'hjem' });
    game.sound.prepare('regn', 'klapp-2', 'kroppsfall', 'musikk-radio', 'skurr', 'straale', 'steg', 'loft', 'torden', 'knapp');
    Promise.all([loadApes(), this.story.top ? loadTop(game.renderer) : loadJungle(game.renderer)]).then(([file, maps]) => { Object.assign(this, { file, maps }); }).catch((error) => { console.error(error); this.waited = PATIENCE; });
  }

  get alone() { return true; } // Mango var ikke der den gangen
  get recalls() { return true; } // og ordene er dine egne
  get mood() { return this.tuned ? { only: 'stille' } : { tension: 0, hunted: false, theme: 'savn' }; } // radioen har musikken alene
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
    const before = this.before = { bane: game.bane, light: game.me?.figure.light, legs: game.me?.legs, far: game.camera.far, emitters: game.sound.emitters };
    this.hidden = game.scene.children.filter((c) => c !== game.body && c !== game.me?.root && c.visible);
    for (const c of this.hidden) c.visible = false;
    this.world = new THREE.Group();
    game.scene.add(this.world);
    const bane = game.bane = story.top ? topMap() : jungleMap();
    bane.eyes = () => 0;
    if (story.top) this.top = new TopStage(this.maps);
    else {
      this.jungle = new Jungle(bane);
      this.jungle.uniforms.uDusk.value = DUSK;
    }
    this.world.add((this.top ?? this.jungle).group);
    const light = { at: (x, y, z, nx, ny) => new Float32Array(10).map((_, i) => (i < 3 ? (story.night ? [0.14, 0.17, 0.2][i] + 0.3 * (0.5 + 0.5 * ny) : [0.2, 0.19, 0.16][i] + [0.6, 0.5, 0.34][i] * (0.5 + 0.5 * ny) + [0.2, 0.15, 0.07][i] * nx) : 0)) };
    if (game.me) { game.me.figure.samples = null; game.me.figure.light = light; game.me.legs = true; }
    const you = this.spotted = story.you ?? YOU;
    const place = wood(bane, { ...you, r: 1 });
    this.mates = Object.entries(story.sit).map(([id, [dx, dz]]) => {
      const mate = new Mate(this.file, light, this.world, place, { x: you.x + dx, z: you.z + dz, heading: Math.atan2(-dx, -dz), who: FRIENDS[id], legs: true, sound: game.sound });
      mate.call = Infinity; // ingen småprat nå
      return Object.assign(mate, { id: Number(id), spot: { x: you.x + dx, z: you.z + dz } });
    });
    this.owner = this.mates.find((m) => m.id === story.who);
    if (story.radio) {
      const [x, z] = [you.x + story.radio[0], you.z + story.radio[1]];
      this.radio = keepsake('radio', 0.5);
      this.radio.position.set(x, bane.earthAt(x, z), z);
      this.radio.rotation.y = Math.atan2(-story.radio[0], -story.radio[1]) + 0.3;
      this.world.add(this.radio);
    }
    if (story.gives) this.world.add(this.end = band(this.owner.chimp.worn.material));
    this.owner?.chimp.figure.uniforms.uAura.value.set(0, 0, 0);
    game.sound.emitters = [];
    game.sound.atmos.place = story.night ? null : before.bane.key === 'bum' ? 'ute' : 'dag';
    if (story.night) game.sound.once('torden');
    if (story.radio) this.tune = game.sound.hold('musikk-radio', this.radio.position.toArray(), { reach: 2 });
    if (story.radio) { this.noise = game.sound.hold('skurr', this.radio.position.toArray(), { reach: 2 }); this.noise.set({ level: 0.5 }); }
    game.sound.listen(this.long);
    game.camera.far = story.top ? 700 : 300;
    game.camera.updateProjectionMatrix();
    this.stand(you.x, you.z, this.owner?.spot ?? story.faces, this.owner ? -0.12 : 0.02);
    game.cold = true;
  }

  play(delta) {
    const { game, story, owner, time } = this;
    const { head } = game;
    this.before_ = time - delta;
    const next = story.talk[this.said];
    if (next && time > next[0]) {
      this.said++;
      this.think(...next.slice(1));
    }
    this.top?.update(delta, head);
    story.play(this, time, delta);
    if (story.gone) this.lose(story.gone);
    if (story.own || this.empty) return;
    if (owner && time * CREEP < CLOSER && !(game.inVR && setting('comfort') > 1)) glide(this, new THREE.Vector3(owner.spot.x - this.spotted.x, 0, owner.spot.z - this.spotted.z).normalize(), delta, CREEP);
    const [from, to] = story.gives ?? [99, 99];
    const give = smooth(time, from, from + 0.9) * (1 - smooth(time, to, to + 0.8));
    for (const m of this.mates) {
      if (m === owner && give > 0) {
        // Holder enden av skjerfet fram mot deg, og ser på deg.
        const { chimp } = m;
        m.leave();
        m.turn(delta, head.x, head.z, 5);
        const reach = m.at(0.12, 0.4, 0.2).lerp(m.at(0.3, 0.26, 0.44), give); // ut til siden, så du ser både ansiktet og skjerfet
        stretch(this.end, m.at(0.03, 0.56, 0.17), reach, give);
        chimp.update(delta, head, { look: head, mood: 'cosy', roll: 0.08 * give, hands: { L: reach, R: m.at(-0.16, 0.3, 0.22) } });
        continue;
      }
      if (m === owner && this.end) this.end.visible = false;
      if (m.up) continue;
      const sits = m.act && m.act.name !== 'sit' ? null : { ...m.spot, close: 0.3, act: 'sit' };
      if (gap(m, m.spot) > 0.5) Object.assign(m.chimp, m.spot);
      m.update(delta, head, sits);
    }
  }

  // Et kort mørke, og så er plassene deres tomme.
  lose(when) {
    this.dip = 1 - smooth(Math.abs(this.time - when), 0.12, 0.6);
    if (this.time < when || this.empty) return;
    this.empty = true;
    this.game.wordsAt = 0.16; // over tingen, så du ser den
    const { owner, game } = this;
    for (const m of this.mates) m.chimp.root.visible = false;
    if (this.end) this.end.visible = false;
    if (this.radio) this.radio.visible = false;
    const left = lying(this.kind, 1.7);
    left.position.set(owner.spot.x, game.bane.earthAt(owner.spot.x, owner.spot.z - 1), owner.spot.z - 1);
    left.rotation.y = 0.4;
    this.world.add(left);
  }

  // Sant bare i det bildet tiden går forbi when.
  at(when) { return this.before_ <= when && this.time > when; }

  friend(id) { return this.mates.find((m) => m.id === id); }

  // En av vennene klapper.
  clap(id, times, wait = 0) { this.friend(id).begin('clap', { length: 1.6 + wait, times, wait: 0.35 + wait }); }

  noiseAt(name, mate, level) { this.game.sound.from(name, [mate.x, mate.chimp.ground + 0.3, mate.z], { level, reach: 4 }); }

  dispose() {
    super.dispose();
    const { game, before } = this;
    if (!before) return;
    this.before = null;
    for (const m of [...this.mates]) m.dispose();
    this.tune?.stop();
    this.noise?.stop();
    game.bane = before.bane;
    if (game.sound) { game.sound.emitters = before.emitters; game.sound.atmos.place = undefined; }
    if (game.me) { game.me.figure.samples = null; Object.assign(game.me.figure, { light: before.light }); game.me.legs = before.legs; }
    game.camera.far = before.far;
    game.camera.updateProjectionMatrix();
    game.scene.remove(this.world);
    this.world.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
    this.top?.dispose();
    if (this.jungle) { this.jungle.uniforms.uShade.value?.dispose(); restJungle(); }
    for (const c of this.hidden) c.visible = true;
  }
}
