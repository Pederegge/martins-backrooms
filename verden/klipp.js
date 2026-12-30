// En film satt sammen av flere korte bilder. Mellom hvert bilde er det mørkt, så du flyttes aldri mens du ser.
// Bildet glir umerkelig rett fram mot det du ser på, så det lever. Med still: true står det helt, og med moves() i go glir det dit du vil, i jevn fart.
// I brillene dreies og vippes det aldri, for hodet styrer blikket. På skjerm kan det følge noe (watch) og se smalere (lens, i grader).
// Et bilde er { long, go(film), play(film, sekunder, delta), end(film) }. go bygger det i mørket, play kalles i hvert bilde etterpå, og end rydder.
// Med tape er bildet med i opptaket, og begynner ved det sekundet der. Har noen av bildene det, vises de andre levende, også midt i filmen.
import * as THREE from 'three';
import { loadApes } from './ape.js';
import { Glimpse, LOW } from './blikk.js';
import { GLIDE, glide } from './filmspraak.js';
import { Doorway, Hero } from './helt.js';
import { setting } from './innstillinger.js';
import { fetchReel, Reel } from './kino.js';
import { Director } from './regi.js';
import { EDITS } from './regifiler.js';

const [LEAST, WAITS] = [3, 1.5]; // så mange bilder holdes det mørkt i begynnelsen, og så mange sekunder ventes det på at det nye er klart til å tegnes
const CUT = 0.4; // så fort blir det mørkt og lyst igjen
const FETCHES = 1.2; // så lenge ventes det i mørket på et opptak som nesten er klart
const NEARER = 0.12; // så stor del av veien fram til det du ser på, kan bildet gli i alt
const FOLLOWS = 4;   // så fort følger bildet etter på skjerm
const UP = new THREE.Vector3(0, 1, 0);
const turned = new THREE.Quaternion();
const smooth = THREE.MathUtils.smoothstep;
const half = (lens) => Math.tan(THREE.MathUtils.degToRad(lens / 2));

export class Cuts extends Glimpse {
  // how.reel er navnet på opptaket av filmen, om det finnes, se kino.js. how.until er sekundet der resten av filmen vises levende i stedet.
  constructor(game, shots, done, how) {
    super(game, shots.reduce((sum, s) => sum + s.long, 0), done, how);
    Object.assign(this, { shots: [...shots], from: 0, cast: [], tape: how?.reel, until: how?.until ?? Infinity, fetched: 0, mixed: shots.some((s) => s.tape !== undefined) });
    if (this.tape && !fetchReel(this.tape)) this.tape = null;
    loadApes().then((file) => { this.file = file; }).catch((error) => { console.error(error); this.file = null; });
    this.start = { x: game.head.x, z: game.head.z, forward: game.forward.clone() }; // der du står når filmen begynner
    if (game.quest.panel) game.quest.panel.visible = false; // klokka skal ikke henge i bildet
    const edit = EDITS[this.constructor.name];
    if (edit && !this.tape) new Director(this, edit); // klippet av Peder, se regi.js
  }

  ready() { return this.file !== undefined; } // uten figurene er bildet tomt

  update(delta) {
    if (this.tape && !this.placed && this.time >= 0 && !this.over) {
      this.reel = Reel.of(this.game, this.tape);
      if (this.reel || (this.fetched += delta) > FETCHES) this.tape = null; else return;
    }
    super.update(delta);
    if (this.taped && !this.over && (this.time >= this.until || !this.reel.update(this.mixed ? this.shot.tape + this.time - this.from : this.time, delta))) { this.reel.dispose(); this.reel = null; this.game.veil.visible = true; }
    if (this.taped && !this.over) { this.game.veil.visible = this.leaving > 0; } // mørket er med i opptaket
  }

  // Er det opptaket du ser akkurat nå?
  get taped() { return Boolean(this.reel && !(this.mixed && this.shot?.tape === undefined)); }

  get alone() { return true; } // Mango er ikke med i bildet

  arrive() {
    if (!this.shot) this.hush();
    this.clean();
    this.level();
    [this.left, this.drift, this.watch] = [0, null, null];
    [this.shot] = this.shots;
    this.shot.go(this);
    this.zoom(this.shot.lens);
    this.follow(1);
    [this.frames, this.held, this.going] = [0, 0, false];
  }

  // Beskjeder fra spillet skal ikke bli stående over det første bildet.
  hush() { const { game } = this; game.noteLeft = 0; game.note.visible = false; }

  // Bildet glir så fort til høyre, oppover og framover, i meter i sekundet, fra det blir lyst til det blir mørkt. Kalles etter stand.
  // Den som har valgt mest komfort i brillene, får bilder som står.
  moves(right, up, ahead) {
    if (this.game.inVR && setting('comfort') > 1) { this.left = 0; return; }
    const { x, z } = this.way;
    this.drift = new THREE.Vector3(ahead * x - right * z, up, ahead * z + right * x);
  }

  // En flytur høyt over alt: framover, oppover, i en sving, og på skrå i svingen slik en fugl gjør. Kalles etter stand.
  // speed og rise er meter i sekundet, turn er grader i sekundet mot høyre, og bank er hvor skjevt det blir på det meste, i grader.
  // Farten er der alt når det blir lyst, og svingen er myk i begge ender. Mest komfort: rett fram.
  flies({ speed, rise = 0, turn = 0, bank = 0 }) {
    const calm = this.game.inVR && setting('comfort') > 1;
    this.flight = { speed, rise: calm ? 0 : rise, turn: calm ? 0 : THREE.MathUtils.degToRad(turn), bank: calm ? 0 : THREE.MathUtils.degToRad(bank), yaw: 0, from: this.game.body.quaternion.clone() };
  }

  fly(t, delta) {
    const { flight: v, way, shot: { long }, game: { body, head } } = this;
    const much = smooth(t, 0, 1.2) * (1 - smooth(t, long - 1.4, long));
    way.applyAxisAngle(UP, -v.turn * much * delta);
    v.yaw -= v.turn * much * delta;
    const eye = head.clone().addScaledVector(way, v.speed * delta);
    eye.y += v.rise * smooth(t, 0, 1) * delta;
    body.quaternion.setFromAxisAngle(way, v.bank * much * Math.sign(v.turn)).multiply(turned.setFromAxisAngle(UP, v.yaw)).multiply(v.from);
    this.settle();
    body.position.add(eye).sub(head);
    this.settle();
  }

  // Vannrett igjen.
  level() {
    const { flight, game: { body } } = this;
    this.flight = null;
    if (!flight) return;
    body.quaternion.setFromAxisAngle(UP, flight.yaw).multiply(flight.from);
    body.rotation.set(0, body.rotation.reorder('YXZ').y, 0, 'XYZ');
    this.settle();
  }

  zoom(lens) {
    const { game, game: { camera, inVR } } = this;
    if (inVR || (!lens && !this.zoomed)) return;
    this.zoomed = Boolean(lens);
    const wide = setting('view');
    camera.fov = lens ?? wide;
    if (!this.over) game.wordsAt = lens ? (LOW * half(lens)) / half(wide) : LOW; // teksten står like langt nede i bildet
    camera.updateProjectionMatrix();
  }

  // Bare på skjerm: snur bildet mot det som følges. part er hvor stor del av veien det tar nå.
  follow(part) {
    const { game: { camera, head, inVR } } = this;
    if (!this.watch || inVR) return;
    const to = this.watch(this);
    const [x, y, z] = [to.x - head.x, to.y - head.y, to.z - head.z];
    const turn = Math.atan2(-x, -z) - camera.rotation.y;
    camera.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * part;
    camera.rotation.x += (Math.atan2(y, Math.hypot(x, z)) - camera.rotation.x) * part;
    this.settle();
  }

  // Husker hvor bildet ser, så det kan gli dit.
  stand(x, z, to, tilt) {
    super.stand(x, z, to, tilt);
    this.way = new THREE.Vector3(to.x - x, 0, to.z - z);
    this.left = NEARER * this.way.length();
    this.way.normalize();
  }

  // Deg selv eller en av vennene, sett utenfra i dette bildet. Uten figur er det bare stedet du ser.
  hero(how) {
    if (!this.file) return null;
    if (this.game.me) this.game.me.root.visible = false;
    const hero = new Hero(this.game, this.file, how);
    this.cast.push(hero);
    return hero;
  }

  doorway(how) { const door = new Doorway(this.game, how); this.cast.push(door); return door; }

  // Det som bare hørte til bildet som er slutt.
  clean() { this.shot?.end?.(this); this.shot = null; for (const c of this.cast.splice(0)) c.dispose(); }

  play(delta) {
    // Nye ting tegnes ikke før skjermkortet kjenner dem, se ankomst.js. Så lenge er det mørkt, og filmen står.
    this.held += delta;
    if (!this.taped && (this.frames++ < LEAST || (this.game.arrivals?.waiting.length && this.held < WAITS && !this.going))) { this.time -= delta; this.dip = 1; return; }
    this.going = true;
    let t = this.time - this.from;
    if (t > this.shot.long && this.shots.length > 1) {
      this.from += this.shot.long;
      this.shots.shift();
      this.arrive();
      if (this.taped) { this.reel.wake(); this.reel.cut(this.mixed ? this.shot.tape : this.from); } else if (this.reel) { this.reel.rest(this.shots.find((s) => s.tape !== undefined)?.tape); this.game.veil.visible = true; }
      t = this.time - this.from;
    }
    [this.t, this.before] = [t, t - delta];
    const { long } = this.shot;
    const cut = Math.max(this.from ? 1 - smooth(t, 0, CUT) : 0, this.shots.length > 1 ? smooth(t, long - CUT, long) : 0);
    this.dip = 0;
    if (this.flight) this.fly(t, delta);
    else if (this.drift) glide(this, this.drift, delta, 1);
    else if (this.left > 0 && !this.shot.still) { this.left -= GLIDE * delta; glide(this, this.way, delta); }
    this.shot.play?.(this, t, delta);
    this.follow(1 - Math.exp(-FOLLOWS * delta));
    this.dip = Math.max(cut, this.dip);
  }

  // Sant bare i det bildet tiden går forbi when.
  at(when) { return this.before <= when && this.t > when; }

  // Setter øynene i en høyde, uten å snu dem.
  raise(high) { const { game } = this; game.body.position.y += high - game.head.y; game.low = game.body.position.y; this.settle(); }

  dispose() { this.clean(); this.level(); this.zoom(); this.reel?.dispose(); this.reel = null; super.dispose(); }

  hear(name, { x, y = 1.2, z }, level, reach) { this.game.sound.from(name, [x, y, z], { level, reach }); }
}
