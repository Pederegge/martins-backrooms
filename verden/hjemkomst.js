// Hjemme igjen: jungelen fra starten, i sola, med dem du fikk med deg. De løper rundt, klatrer og leker, og kommer bort til deg innimellom.
// Dette er en del av slutten, og styres av flukt.js. Her kan du være så lenge du vil. Klatrer du opp på stubben, kommer det en ny UFO.
import * as THREE from 'three';
import { PipRadio } from './pipradio.js';
import { Ufo } from './ufo.js';
import { FRIENDS, Mate } from './apeliv.js';
import { loadApes } from './ape.js';
import { Cuddle } from './kos.js';
import { Claps } from './klapp.js';
import { Stone } from './steinen.js';
import { Unlock } from './laas.js';
import { Blossom } from './blomsten.js';
import * as look from './flater.js';
import { Jungle, LOG, START, STUMP, jungleMap, restJungle, roarAt } from './jungel.js';

const SIT = [[29.6, 46.4], [32.6, 46], [31.2, 44.6], [33.6, 44.2]]; // der de er når du får se dem
const [EVENING, SINKS] = [0.42, [12, 80]]; // hvor mørkt det blir, der 1 er natt, og sekundene sola bruker på det
const REST = { x: 31.5, z: 45.6 }; // steinen der det som er igjen etter de andre, ligger
const MOURN = 11;          // så lenge sitter de der når dere kommer hjem
const LURES = 40;          // sekunder hjemme før du får vite hva du kan gjøre, hvis du ikke har klatret ennå
const [COMES, OVER, BEAM, TAKES, GONE] = [1.2, 5.5, 5.5, 7, 11]; // sekunder etter at du kom opp på stubben: når UFO-en kommer, er over deg, slår på strålen, løfter deg, og er borte med deg
const RISEN = 7;           // hvor høyt du løftes, i meter

// Stedet slik apene i apeliv.js ser det. Brukes i introen også.
export function wood(bane, home) {
  const trees = bane.trunks.filter((t) => t.tree);
  return {
    home, pals: [], perches: trees,
    ground: (x, z) => bane.earthAt(x, z) + (bane.trunks.some((t) => t.log && Math.hypot(x - t.x, z - t.z) < 0.5) ? 0.42 : 0),
    free: (x, z) => bane.isInside(x, z) && !bane.trunks.some((t) => !t.log && Math.hypot(x - t.x, z - t.z) < t.r + 0.2),
  };
}

const smooth = THREE.MathUtils.smoothstep;

export class Homecoming {
  // rescue er sant når du kan hente dem som mangler, se steinen.js.
  constructor(game, ids, rescue = true) {
    this.game = game;
    this.time = 0;
    this.ids = ids;
    this.rescue = rescue;
    this.claps = new Claps(game);
    this.mates = [];
    this.before = { bane: game.bane, emitters: game.sound.emitters, light: game.me?.figure.light };
    game.sound.emitters = [];
    game.sound.atmos.place = 'dag';
    game.sound.ground = 'gress';
    game.sound.underlag.ready(['gress', 'tre']);
    this.falls = game.sound.hold('foss', roarAt, { reach: 7 });
    this.falls.set({ level: 1.2 });
    game.sound.prepare('sjimp-glad', 'sjimp-klynk2', 'sjimp-rop', 'steg');
    const bane = jungleMap();
    game.bane = this.bane = bane;
    bane.eyes = () => game.head.y;
    game.slings?.drop(false); // kjettingene på romskipet henger ikke her
    game.slings = null;
    game.trip.free = true;
    game.place(START);
    game.body.updateMatrixWorld(true);
    game.head.setFromMatrixPosition(game.camera.matrixWorld);
    this.group = new THREE.Group();
    game.scene.add(this.group);
    this.jungle = new Jungle(bane);
    this.group.add(this.jungle.group);
    this.ufo = new Ufo(this.group);
    this.dark = 0;
    for (const name of ['ufo', 'straale', 'loft', 'torden', 'sjimp-skrik2']) game.sound.prepare(name);
    // Armene dine og vennene får lyset fra jungelen.
    const day = () => 1 - this.jungle.uniforms.uDusk.value;
    const light = { at: (x, y, z, nx, ny) => new Float32Array(10).map((_, i) => (i < 3 ? [0.05, 0.08, 0.1][i] + day() * [0.5, 0.42, 0.26][i] * (0.55 + 0.45 * ny) : 0)) };
    if (game.me) { game.me.figure.samples = null; game.me.figure.light = light; }
    this.place = wood(bane, { x: 31, z: 45, r: 4 });
    this.lost = FRIENDS.filter((f) => !ids.includes(f.id));
    this.cuddle = new Cuddle(game, this.claps);
    this.unlock = new Unlock(game, (x, z) => bane.earthAt(x, z));
    this.blossom = new Blossom(game, this.place);
    this.radio = new PipRadio(game, this.group, this.place, this.lost);
    if (this.lost.length) this.memory();
    if (ids.length) loadApes().then((file) => {
      if (this.over) return;
      this.mates = ids.map((id) => new Mate(file, light, this.group, this.place, { x: SIT[id][0], z: SIT[id][1], heading: Math.PI, who: FRIENDS[id], sound: game.sound }));
      if (!this.lost.length) this.mates.forEach((m, i) => m.begin(i ? 'beat' : 'hop', { length: 4 + i }));
      game.cold = true;
    }).catch((error) => console.error(error)); // da er du alene i jungelen, men kommer deg hjem likevel
  }

  update(delta) {
    const { game, bane, place, ids } = this;
    const { head } = game;
    this.time += delta;
    bane.on = bane.trunks.find((t) => !t.tree && Math.hypot(head.x - t.x, head.z - t.z) < t.r + 0.1 && bane.above(t));
    if (this.last && !game.inVR && !game.arms.climbing) {
      this.walked = (this.walked ?? 0) + Math.min(0.4, Math.hypot(head.x - this.last.x, head.z - this.last.z));
      if (this.walked > 1.1) { this.walked = 0; game.sound.once('steg'); }
    }
    this.last = head.clone();
    this.step();
    this.beckon();
    if (this.time > 1.4 && !this.said) { this.said = true; game.say(!this.lost.length ? 'Home!\nAll of us.' : ids.length ? 'Home.' : 'Home. Alone.', 4); }
    if (this.time > 6.5 && this.lost.length && !this.missed) { this.missed = true; game.say(`We miss ${this.lost.map((f) => f.name).join(', ').replace(/, ([^,]*)$/, ' and $1')}.`.replace(/^We/, ids.length ? 'We' : 'You'), 5); }
    if (this.time > LURES && !this.lured && !this.blossom.busy && this.taken === undefined && (this.unlock.off || this.unlock.still) && this.radio.update(delta, this.mates)) { this.lured = true; game.say('Climb the stump!', 4); }
    this.jungle.uniforms.uDusk.value = Math.max(EVENING * smooth(this.time, ...SINKS), this.taken === undefined ? 0 : smooth(this.taken, 0, COMES + 2));
    if (this.taken === undefined && head.y > STUMP.top + 0.6 && Math.hypot(head.x - STUMP.x, head.z - STUMP.z) < STUMP.r + 0.75) { this.taken = 0; this.radio.stop(); } // i brillene holder det å henge over kanten
    if (this.taken !== undefined) { this.unlock.update(delta, null); if (this.blossom.busy) this.blossom.finish(); this.take(delta); return; }
    this.claps.update(delta);
    if (this.stone && this.rescue && this.time > MOURN) this.fetch ??= this.stone.update(delta);
    // De holder seg der du er, men gjør som de vil.
    this.way ??= new THREE.Vector2(game.forward.x, game.forward.z).normalize();
    Object.assign(place.home, { x: head.x + 2.6 * this.way.x, z: head.z + 2.6 * this.way.y });
    const sad = this.lost.length && this.time < MOURN;
    if (!sad) {
      this.unlock.update(delta, this.mates);
      this.blossom.update(delta, this.mates, this.unlock.off);
      if (this.unlock.off && !this.blossom.busy) this.cuddle.update(delta, this.mates);
    }
    const helper = sad ? null : this.unlock.helper(this.mates);
    for (const [i, m] of this.mates.entries()) {
      if (sad) {
        const a = Math.PI + 1.15 * (i - (this.mates.length - 1) / 2); // på andre siden, så du ser hva som ligger der
        m.update(delta, head, { x: REST.x + 0.75 * Math.sin(a), z: REST.z + 0.75 * Math.cos(a), close: 0.15, speed: 2, act: 'mourn', more: { at: this.rest } });
        continue;
      }
      if (m === helper) { m.update(delta, head, this.unlock.wish(m)); continue; }
      if (m.act?.name === 'mourn' || (m.act?.name === 'unpick' && !this.radio.wish(m))) { const freed = m.act.name === 'unpick'; m.leave(); if (freed) m.begin('hop'); }
      const wish = this.blossom.wish(m) ?? this.radio.wish(m);
      if (wish) { m.update(delta, head, wish); continue; }
      const far = Math.hypot(place.home.x - m.x, place.home.z - m.z);
      m.update(delta, head, far > 7.5 || (m.coming && far > 3) ? { ...place.home, close: 3 } : null);
    }
  }

  // På skjerm klatrer du når du går rett på stokken eller stubben, eller trykker mellomrom.
  step() {
    const { game: { keys, head, inVR } } = this;
    if (inVR) return;
    const at = Math.abs(head.z - LOG) < 1 || Math.hypot(head.x - STUMP.x, head.z - STUMP.z) < STUMP.r + 0.9;
    const up = this.taken === undefined && (keys.has('Space') || (at && keys.has('KeyW')));
    if (up) { keys.add('KeyV'); this.raised = true; } else if (this.raised) { keys.delete('KeyV'); this.raised = false; }
  }

  // Mango flyr foran deg til stubben når du har hatt tid til å være hjemme litt.
  beckon() {
    const { game } = this;
    const { head } = game;
    if (!this.lured || this.taken !== undefined) { game.beckon = null; return; }
    const far = Math.hypot(STUMP.x - head.x, STUMP.z - head.z);
    const k = Math.min(1, 4.2 / far);
    game.beckon = (this.guide ??= new THREE.Vector3()).set(head.x + (STUMP.x - head.x) * k, k < 1 ? head.y + 0.1 : STUMP.top + 0.7, head.z + (STUMP.z - head.z) * k);
  }

  // En flat stein ved stien, med det de andre hadde på seg.
  memory() {
    this.stone = new Stone(this.game, this.group, { ...REST, y: this.bane.earthAt(REST.x, REST.z) }, this.lost, this.claps);
    this.rest = this.stone.top;
  }

  // En ny UFO. Den vil bare ha deg, og vennene dine løper og gjemmer seg.
  take(delta) {
    const { game, place, jungle: { uniforms: u } } = this;
    const { head, sound } = game;
    const before = this.taken;
    const t = this.taken += delta;
    const at = (when) => before <= when && t > when;
    this.music = 'skog';
    sound.atmos.place = 'natt';
    if (before === 0) { sound.once('torden'); game.say('Not again!', 3); }
    if (at(0.3)) sound.once('ufo');
    if (at(BEAM)) { sound.once('straale'); game.shudder?.(0.6, 200); }
    if (at(TAKES)) {
      sound.once('loft');
      game.shudder?.(1, 400);
      game.trip.free = false;
      game.arms.letGo();
      this.from = game.body.position.y;
    }
    this.spot ??= new THREE.Vector2();
    this.spot.set(head.x, head.z);
    if (this.from !== undefined) game.body.position.y = this.from + RISEN * Math.min(1, (t - TAKES) / (GONE - TAKES)) ** 1.7;
    u.uGlow.value = smooth(t, COMES, OVER);
    u.uStorm.value = 0.85 * smooth(t, COMES, OVER);
    u.uBeam.value = smooth(t, BEAM, BEAM + 0.8);
    u.uSpot.value.copy(this.spot);
    this.ufo.update(t, { spot: this.spot, ground: this.bane.earthAt(head.x, head.z), come: smooth(t, COMES, OVER), beam: u.uBeam.value, head });
    for (const m of this.mates) {
      if (!m.scared) {
        m.scared = true;
        const [dx, dz] = [m.x - STUMP.x, m.z - STUMP.z];
        const far = Math.hypot(dx, dz) || 1;
        m.hide = { x: STUMP.x + (dx / far) * 7, z: STUMP.z + (dz / far) * 7 };
        for (let i = 0; i < 8 && !place.free(m.hide.x, m.hide.z); i++) m.hide = { x: STUMP.x + 7 * Math.sin(i), z: STUMP.z + 7 * Math.cos(i) };
        m.cry('sjimp-skrik2', 1.4);
      }
      m.update(delta, head, { ...m.hide, close: 0.6, speed: 3, act: 'cower' });
    }
    this.dark = smooth(t, GONE - 0.5, GONE - 0.1);
    this.done = t > GONE;
  }

  dispose() {
    const { game, before } = this;
    this.over = true;
    game.beckon = null;
    if (this.raised) game.keys.delete('KeyV');
    this.stone?.dispose();
    this.unlock.dispose();
    this.blossom.dispose();
    this.radio.stop();
    for (const m of [...this.mates]) m.dispose();
    game.bane = before.bane;
    this.falls.stop();
    if (game.sound) { game.sound.emitters = before.emitters; game.sound.atmos.place = undefined; game.sound.ground = null; }
    if (game.me && before.light) { game.me.figure.light = before.light; game.me.figure.samples = null; }
    if (game.trip) game.trip.free = false;
    game.scene.remove(this.group);
    this.group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
    this.jungle.uniforms.uShade.value?.dispose();
    restJungle();
  }
}
