// Et minne. Du tar opp noe en av vennene har mistet, og et øyeblikk er du tilbake i jungelen, med bein og alt.
// Det er ettermiddag og sol mellom trærne, og du ser hvem den vennen er. Stemmen er din egen. Hvert minne er koselig først og litt trist til slutt.
import * as THREE from 'three';
import { FRIENDS, Mate } from './apeliv.js';
import { loadApes } from './ape.js';
import { Glimpse } from './blikk.js';
import { note } from './funn.js';
import { wood } from './hjemkomst.js';
import { Jungle, STUMP, jungleMap, loadJungle, restJungle } from './jungel.js';
import { keepsake, lying } from './pynt.js';
import { gap } from './smaatt.js';
import { Shout } from './rop.js';
import { Ufo } from './ufo.js';

const YOU = { x: STUMP.x + 0.1, z: STUMP.z + 3.6 }; // der du sitter, ved foten av stubben
const PATIENCE = 8;     // så lenge ventes det på jungelen og apene
const DUSK = 0.1;       // sola står lavt
const NIGHT = 0.8;
const smooth = THREE.MathUtils.smoothstep;

// Hvert minne: hvem det handler om, hvor de andre sitter, og når ordene kommer. talk er [sekund, lyd, tekst, sekunder].
// gone er når de blir borte, og bare tingen ligger igjen der vennen satt.
// play er det de gjør i minnet. Den kalles i hvert bilde med minnet, sekundene og tiden siden sist, etter at apene er flyttet på.
const STORIES = {
  // Bo er stor og passer på alle. Du fryser, og han rekker deg enden av skjerfet sitt.
  scarf: {
    who: 0, long: 16.4, gone: 13.2,
    sit: { 0: [0.06, -1.3], 2: [-1.0, -1.7], 1: [1.25, -1.75] }, // målt fra deg
    talk: [[1.0, 'skjerf1', '“That’s Bo.\nMy big friend.”', 2.6], [4.4, 'skjerf2', '“I was cold.\nHe shared his scarf.”', 3], [8.6, 'skjerf3', '“Bo takes care\nof everyone.”', 2.6], [13.6, 'skjerf4', '“Who takes care\nof Bo now?”', 2.8]],
    gives: [4.6, 7.8],      // Bo rekker deg enden av skjerfet
    play(r) {
      if (r.at(0.7)) r.owner.begin('beat', { length: 2 });
      if (r.at(8.6)) r.friend(2).begin('hop', { length: 1.6, low: true });
      if (r.at(10.0)) r.friend(1).begin('tumble', { length: 1 });
    },
  },
  // Kiki gir deg en blomst og klapper med deg. Du skal akkurat til å si noe, og så faller Pip ned fra et tre.
  flower: {
    who: 1, long: 19.8, gone: 16.4,
    sit: { 1: [0.06, -1.3], 0: [-1.15, -1.9], 2: [0.95, -1.75] },
    talk: [[1.0, 'blomst1', '“That’s Kiki.\nShe gave me a flower.”', 3], [10.0, 'blomst2', '“I wanted to tell her\nsomething nice.”', 2.8], [13.4, 'blomst3', '“Then Pip fell\nout of a tree!”', 2.4], [16.9, 'blomst4', '“I never told her.”', 2.4]],
    play(r, t, delta) {
      const [kiki, pip] = [r.owner, r.friend(2)];
      if (t < 12.7) { pip.up = true; pip.chimp.root.visible = false; }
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
      if (r.at(5.5) || (r.at(8.0) && !r.clapped)) r.clap(1, 2);
      if (r.at(6.3)) r.game.say('Clap with Kiki!\nTwo times.', 2.6);
      const { claps } = r.game.quest;
      claps.update(delta);
      if (claps.twice && t > 5.5 && t < 9.6) { r.clapped = true; r.clap(1, 1); }
      if (r.at(12.7)) {
        pip.up = false;
        pip.chimp.root.visible = true;
        pip.chimp.ground += 3.4;
        pip.cry('sjimp-skrik2', 0.8);
      }
      if (r.at(13.15)) { r.noiseAt('kroppsfall', pip, 0.7); r.game.shudder?.(0.3, 90); pip.begin('knocked', { length: 2.4 }); }
      if (r.at(14.0)) for (const m of r.mates) if (m !== pip) m.begin('hop', { length: 1.9 });
    },
  },
  // Pip er bestevennen din. Han får liv i den gamle radioen, og uten brillene finner han deg bare med hendene.
  glasses: {
    who: 2, long: 20.4, gone: 16.8,
    sit: { 2: [-0.12, -1.3], 1: [1.1, -1.7], 0: [-1.2, -1.8] },
    radio: [0.52, -1.62],
    talk: [[1.0, 'briller1', '“That’s Pip.\nMy best friend.”', 2.8], [4.4, 'briller2', '“He can fix anything.”', 2.4], [8.6, 'briller3', '“But he sees nothing\nwithout his glasses.”', 3], [17.2, 'briller4', '“Hold on, Pip.\nI have them.”', 3]],
    play(r) {
      const pip = r.owner;
      if (r.at(0.6)) pip.begin('hop', { length: 1.8, low: true });
      if (r.at(3.6)) pip.begin('unpick', { length: 3.6, at: r.radio.position.clone().add(new THREE.Vector3(-0.05, 0.2, 0)) });
      if (r.at(6.9)) {
        // Den virker, og de to andre danser.
        r.noise?.set({ level: 0 });
        r.tune.set({ level: 0.9 });
        for (const id of [0, 1]) r.friend(id).begin('hop', { length: 2.6 });
      }
      if (r.at(9.6)) r.tune.set({ level: 0 });
      if (r.at(8.4)) { pip.also.visible = false; pip.begin('grope', { length: 3.4 }); }
      if (r.at(11.6)) pip.begin('seek'); // en klem
    },
  },
  // Det du har prøvd å ikke tenke på. Du ser deg selv løpe.
  radio: {
    long: 9.2, you: { x: 31.9, z: 46.4 }, beam: { x: 30.2, z: 39.6 },
    sit: { 1: [-1.7, -6.8], 0: [-1.7, -6.8], 2: [-1.7, -6.8] },
    radio: [-0.6, -1.75],
    talk: [[1.5, 'radio1', '“They went up.”', 1.6], [4.0, 'radio2', '“I ran the other way.”', 2.2], [7.0, 'radio3', '“I’m done running.”', 2]],
    play(r, t, delta) {
      const { game: { head, sound }, jungle: { uniforms: u }, story: { beam } } = r;
      r.ufo ??= new Ufo(r.world);
      if (r.at(0.05)) { sound.from('straale', [beam.x, 3, beam.z], { level: 0.9, reach: 9 }); r.you.begin('cower', { length: 9 }); }
      const out = 1 - smooth(t, 6.4, 7);
      r.spot ??= new THREE.Vector2(beam.x, beam.z);
      u.uSpot.value.copy(r.spot);
      u.uGlow.value = out;
      u.uBeam.value = out;
      u.uStorm.value = 0.7;
      u.uDusk.value = 0.8;
      r.ufo.update(40 + t, { spot: r.spot, ground: r.game.bane.earthAt(beam.x, beam.z), come: 1, beam: out, head, away: 0.02 * smooth(t, 6.6, 9.2) ** 2 });
      // De henger i lyset og strekker seg etter deg, og blir borte én etter én.
      for (const [i, m] of r.mates.filter((n) => n !== r.you).entries()) {
        const { chimp } = m;
        const rise = 0.5 + 0.95 * i + 0.75 * Math.min(t, 3 + i) + 3.4 * Math.max(0, t - 3 - i) ** 1.6;
        chimp.x = beam.x + 0.65 * Math.sin(i * 2.1 + t * 0.3);
        chimp.z = beam.z + 0.65 * Math.cos(i * 2.1 + t * 0.3);
        chimp.ground = rise;
        chimp.root.visible = rise < 9.5;
        m.turn(delta, r.you.x, r.you.z, 4);
        const hand = (s) => m.at(s * 0.2, 0.75 + 0.08 * Math.sin(t * 6 + s + i), 0.42);
        chimp.update(delta, head, { look: new THREE.Vector3(r.you.x, 0.6, r.you.z), mood: 'horror', roll: 0.25 * Math.sin(t * 1.3 + i * 2), hands: { L: hand(1), R: hand(-1) } });
      }
      // Du ser opp på dem. Så snur du og løper, rett forbi der du står nå.
      const { you } = r;
      if (t > 2.1) {
        if (r.at(2.15)) you.leave();
        if (r.flee.length > 1 && gap(you, r.flee[0]) < 0.7) r.flee.shift();
        if (gap(you, r.flee[0]) > 0.6) you.update(delta, head, { ...r.flee[0], close: 0.4, speed: 4.4 }); else you.chimp.root.visible = false;
        r.steps = (r.steps ?? 0) - delta;
        if (r.steps < 0 && t < 5.5) { r.steps = 0.19; r.noiseAt('steg', you, 0.9); }
      } else you.update(delta, new THREE.Vector3(beam.x, 2.5, beam.z), { x: you.x, z: you.z, close: 1, act: 'cower' });
    },
    own: true,
  },
  // Det samme en gang til, og nå ser du alt. Strålen var på vei mot deg, og tre par hender dyttet deg ut av den.
  door: {
    long: 10.2, you: { x: 31.9, z: 44.6 }, beam: { x: 30.2, z: 39.6 }, night: true,
    sit: { 1: [-4.6, -4.2], 0: [-4.2, -7.8], 2: [-1.0, -8.6] },
    talk: [[0.9, 'dor1', '“She told me to run.”', 2], [5.4, 'dor2', '“So I ran.”', 1.8], [8.1, 'dor3', '“Not this time.”', 2]],
    play(r, t, delta) {
      const { game: { head, sound }, jungle: { uniforms: u }, story: { beam }, you } = r;
      r.ufo ??= new Ufo(r.world);
      const on = smooth(t, 0.5, 1.7) * (1 - smooth(t, 7.4, 8));
      r.spot ??= new THREE.Vector2(beam.x, beam.z);
      u.uSpot.value.copy(r.spot);
      u.uGlow.value = u.uBeam.value = on;
      u.uStorm.value = 0.7;
      u.uDusk.value = 0.8;
      r.ufo.update(40 + t, { spot: r.spot, ground: r.game.bane.earthAt(beam.x, beam.z), come: 1, beam: on, head, away: 0.02 * smooth(t, 7.8, 10.2) ** 2 });
      const friends = r.mates.filter((n) => n !== you);
      if (r.at(0.5)) sound.from('straale', [beam.x, 3, beam.z], { level: 0.9, reach: 9 });
      if (t < 2.75) {
        // Du står midt i lyset og ser opp, og merker ingenting.
        Object.assign(you.chimp, { x: beam.x, z: beam.z });
        you.update(delta, new THREE.Vector3(beam.x, 6, beam.z + 1), { x: beam.x, z: beam.z, close: 1, act: 'cower' });
        for (const m of friends) {
          const [dx, dz] = [m.spot.x - beam.x, m.spot.z - beam.z];
          const far = Math.hypot(dx, dz);
          if (t > 1.3) m.update(delta, head, { x: beam.x + (0.5 * dx) / far, z: beam.z + (0.5 * dz) / far, close: 0.12, speed: 5.2 });
          else m.update(delta, new THREE.Vector3(beam.x, 1.2, beam.z), { ...m.spot, close: 1, act: 'reach', more: { to: new THREE.Vector3(beam.x, 0.9, beam.z) } });
        }
        return;
      }
      if (r.at(2.75)) {
        sound.from('stot', [beam.x, 0.8, beam.z], { level: 1.6, reach: 6 });
        r.game.shudder?.(0.7, 220);
        you.begin('tumble');
        you.cry('sjimp-skrik2', 1.2);
      }
      if (r.at(3.7)) {
        const kiki = friends.find((m) => m.id === 1);
        r.shout = new Shout(kiki.chimp.root, 1.3, 1.5);
        kiki.cry('sjimp-skrik', 2);
      }
      if (r.at(6.2)) { r.shout?.dispose(); r.shout = null; }
      // De blir stående der du sto, og lyset tar dem i stedet.
      for (const [i, m] of friends.entries()) {
        const { chimp } = m;
        const s = Math.max(0, t - 3 - 0.35 * i);
        const rise = 0.55 * smooth(s, 0, 1.2) + 0.55 * Math.min(3, Math.max(0, s - 0.6)) * 0.5 + 3 * Math.max(0, s - 3.2) ** 1.6;
        chimp.ground = r.game.bane.earthAt(chimp.x, chimp.z) + rise;
        chimp.root.visible = rise < 9.5;
        m.turn(delta, you.x, you.z, 5);
        const push = 1 - smooth(t, 3.1, 3.8);
        const hand = (d) => m.at(d * 0.2, 0.75 + 0.08 * Math.sin(t * 6 + d + i) * (1 - push), 0.42 + 0.2 * push);
        chimp.update(delta, head, { look: new THREE.Vector3(you.x, 0.6, you.z), mood: 'horror', roll: 0.2 * (1 - push) * Math.sin(t * 1.3 + i * 2), hands: { L: hand(1), R: hand(-1) } });
      }
      if (t < 4.7) {
        // Du ruller ut av lyset og havner i gjørma.
        const s = smooth(t, 2.75, 3.4);
        Object.assign(you.chimp, { x: beam.x + 0.7 * s, z: beam.z + 2.5 * s });
        if (r.at(3.7)) you.begin('knocked', { length: 1 });
        if (t < 3.7) you.update(delta, head); else you.update(delta, head, { x: you.x, z: you.z, close: 1, act: 'knocked' });
        return;
      }
      if (r.at(4.75)) you.leave();
      if (r.flee.length > 1 && gap(you, r.flee[0]) < 0.7) r.flee.shift();
      if (gap(you, r.flee[0]) > 0.6) you.update(delta, head, { ...r.flee[0], close: 0.4, speed: 4.4 }); else you.chimp.root.visible = false;
      r.steps = (r.steps ?? 0) - delta;
      if (r.steps < 0 && t < 7.8) { r.steps = 0.19; r.noiseAt('steg', you, 0.9); }
    },
    own: true,
  },
};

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
  constructor(game, kind, done) {
    super(game, STORIES[kind].long, done, { clear: true });
    note(`minne-${kind}`); // til samleboka
    Object.assign(this, { kind, story: STORIES[kind], waited: 0, said: 0, mates: [], music: STORIES[kind].night ? 'lobby' : 'hjem' });
    game.sound.prepare('regn', 'klapp-2', 'kroppsfall', 'musikk-radio', 'skurr', 'straale', 'steg', 'stot', ...this.story.talk.map(([, name]) => `husk-${name}`));
    Promise.all([loadApes(), loadJungle(game.renderer)]).then(([file]) => { this.file = file; }).catch((error) => { console.error(error); this.waited = PATIENCE; });
  }

  get alone() { return true; } // Mango var ikke der den gangen
  get mood() { return { tension: 0, hunted: false, theme: 'savn' }; }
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
    const bane = game.bane = jungleMap();
    bane.eyes = () => 0;
    this.jungle = new Jungle(bane);
    this.world.add(this.jungle.group);
    const u = this.jungle.uniforms;
    u.uDusk.value = story.night ? NIGHT : DUSK;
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
    if (story.beam) {
      // Du, slik du var den gangen.
      this.you = new Mate(this.file, light, this.world, place, { x: story.beam.x + 0.5, z: story.beam.z + 2.6, heading: Math.PI, legs: true, sound: game.sound });
      this.you.call = Infinity;
      this.mates.push(this.you);
      this.flee = [{ x: you.x + 1.7, z: you.z - 1.6 }, { x: you.x + 1.9, z: you.z + 5 }]; // utenom deg, og bort
      place.threat = () => 1;
    }
    if (story.gives) this.world.add(this.end = band(this.owner.chimp.worn.material));
    this.owner?.chimp.figure.uniforms.uAura.value.set(0, 0, 0);
    game.sound.emitters = [];
    game.sound.atmos.place = story.night ? null : before.bane.key === 'bum' ? 'ute' : 'dag';
    if (story.night) { this.patter = game.sound.hold('regn', [you.x, 5, you.z], { reach: 12 }); this.patter.set({ level: 0.5 }); }
    if (this.owner?.id === 2) this.tune = game.sound.hold('musikk-radio', this.radio.position.toArray(), { reach: 2 });
    if (story.radio) { this.noise = game.sound.hold('skurr', this.radio.position.toArray(), { reach: 2 }); this.noise.set({ level: 0.5 }); }
    game.sound.listen(this.long);
    game.camera.far = 300;
    game.camera.updateProjectionMatrix();
    this.stand(you.x, you.z, this.owner?.spot ?? story.beam, this.owner ? -0.12 : 0.02);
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
    story.play(this, time, delta);
    if (story.gone) this.lose(story.gone);
    if (story.own || this.empty) return;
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
    this.shout?.dispose();
    for (const m of [...this.mates]) m.dispose();
    this.patter?.stop();
    this.tune?.stop();
    this.noise?.stop();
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
