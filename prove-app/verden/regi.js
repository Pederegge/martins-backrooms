// Filmene slik Peder har klippet dem i klippebordet, se ../regi/. Handlingen i hvert bilde er den samme. Kameraet, linsa, lengden og klippene er byttet.
// En film er { v: 1, clips }, og et klipp er { take, in, out, join, cam }.
//   take er nummeret på bildet i filmen. in og out er sekunder i det bildet, så handlingen kan begynne midt i og klippes fra flere kanter.
//   join er hvordan man kommer inn i klippet: 'cut' er rett over, 'dark' er gjennom svart. I brillene er det alltid svart.
//   cam er kameraet, eller null for det filmen har fra før: { keys, follow, soft, vr }.
//     keys er punkter { t, x, y, z, yaw, pitch, roll, fov } med tid i bildet. follow er navnet på apen det følger, og da er yaw og pitch hvor langt utenfor midten den står.
//     vr er det brillene gjør: 'still' står, 'glide' glir sakte rett fram, og 'fly' følger veien høyt over alt.
import * as THREE from 'three';
import { setting } from './innstillinger.js';

const STEP = 1 / 30;          // så lange skritt spoles det med
const [DIP, BLINK] = [0.4, 0.22]; // sekunder ned i svart, mellom bilder og mellom to kameraer i brillene
const FACE = 0.7;             // midten av ansiktet på en ape, i meter
const [LENS, NEAR, CLOSER] = [46, 0.72, 0.8]; // et nærbilde i brillene: linsa det svarer til, det nærmeste man kan være, og hvor mye nærmere enn på skjerm
export const LIMITS = { glide: 0.3, fly: 6, turn: THREE.MathUtils.degToRad(10) }; // det brillene tåler: meter i sekundet nær noe og høyt over alt, og sving i sekundet
const PARTS = ['x', 'y', 'z', 'yaw', 'pitch', 'roll', 'fov'];
const UP = new THREE.Vector3(0, 1, 0);
const spin = new THREE.Quaternion();
const smooth = THREE.MathUtils.smoothstep;
const { clamp, degToRad: rad } = THREE.MathUtils;
const half = (fov) => Math.tan(rad(fov / 2));
export const near = (a) => Math.atan2(Math.sin(a), Math.cos(a)); // den korteste veien rundt

// Der kameraet er ved sekundet t. Gjennom punktene i en myk bue, uten rykk i farten.
export function along(keys, t, soft = false) {
  const last = keys.length - 1;
  const [from, to] = [keys[0].t, keys[last].t];
  if (soft && to > from) t = from + (to - from) * smooth(t, from, to);
  if (t <= from || !last) return { ...keys[0] };
  if (t >= to) return { ...keys[last] };
  let i = 0;
  while (keys[i + 1].t <= t) i++;
  const [a, b, before, after] = [keys[i], keys[i + 1], keys[i - 1], keys[i + 2]];
  const long = b.t - a.t;
  const k = (t - a.t) / long;
  const [k2, k3] = [k * k, k * k * k];
  const out = { t };
  for (const p of PARTS) {
    const straight = (b[p] - a[p]) / long;
    const m = before ? (b[p] - before[p]) / (b.t - before.t) : straight;
    const n = after ? (after[p] - a[p]) / (after.t - a.t) : straight;
    out[p] = (2 * k3 - 3 * k2 + 1) * a[p] + (k3 - 2 * k2 + k) * long * m + (3 * k2 - 2 * k3) * b[p] + (k3 - k2) * long * n;
  }
  return out;
}

// Det skjermen viser. target er stedet som følges, om det er noe.
export function seen(cam, t, target = null) {
  const p = along(cam.keys, t, cam.soft);
  if (!target) return p;
  const [x, y, z] = [target.x - p.x, target.y - p.y, target.z - p.z];
  return { ...p, yaw: Math.atan2(-x, -z) + p.yaw, pitch: Math.atan2(y, Math.hypot(x, z)) + p.pitch };
}

// Det brillene viser: aldri vipping, zoom eller skjevt bilde, og ikke mer fart og sving enn man tåler. target er der den som følges, er når klippet begynner.
export function worn(clip, t, target = null) {
  const { cam } = clip;
  const first = seen(cam, clip.in, target);
  if (target) { // en lang linse blir et kamera som står nærmere
    const far = Math.hypot(target.x - first.x, target.y - first.y, target.z - first.z);
    const want = clamp((CLOSER * far * half(first.fov)) / half(LENS), Math.min(NEAR, far), far);
    for (const p of ['x', 'y', 'z']) first[p] = target[p] + ((first[p] - target[p]) * want) / far;
    first.yaw = Math.atan2(first.x - target.x, first.z - target.z);
  }
  const pose = { ...first, pitch: 0, roll: 0, fov: 0 };
  const gone = t - clip.in;
  if (cam.vr === 'glide') {
    const [a, b] = [along(cam.keys, clip.in), along(cam.keys, clip.out)];
    const way = new THREE.Vector3(b.x - a.x, b.y - a.y, b.z - a.z).divideScalar(Math.max(0.1, clip.out - clip.in)).clampLength(0, LIMITS.glide);
    pose.x += way.x * gone; pose.y += way.y * gone; pose.z += way.z * gone;
  }
  if (cam.vr === 'fly') {
    // Veien er den samme. Er den for fort, går det saktere, og svingen stopper på det man tåler.
    const start = along(cam.keys, clip.in);
    const slow = Math.min(1, LIMITS.fly / fastest(clip).move);
    const now = along(cam.keys, clip.in + gone * slow);
    for (const p of ['x', 'y', 'z']) pose[p] = start[p] + now[p] - start[p];
    if (!target) pose.yaw = start.yaw + clamp(now.yaw - start.yaw, -LIMITS.turn * gone, LIMITS.turn * gone);
  }
  return pose;
}

// Det meste kameraet gjør i klippet, i meter, radianer og grader linse i sekundet.
export function fastest(clip) {
  const most = { move: 0, turn: 0, tilt: 0, roll: 0, zoom: 0 };
  const { keys, soft } = clip.cam;
  if (keys.length < 2) return most;
  const s = 0.1;
  for (let t = clip.in; t < clip.out - s; t += s) {
    const [a, b] = [along(keys, t, soft), along(keys, t + s, soft)];
    const put = (name, much) => { most[name] = Math.max(most[name], much / s); };
    put('move', Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z));
    put('turn', Math.abs(b.yaw - a.yaw));
    put('tilt', Math.abs(b.pitch - a.pitch));
    put('roll', Math.abs(b.roll - a.roll));
    put('zoom', Math.abs(b.fov - a.fov));
  }
  return most;
}

// Klipp som følger hverandre i det samme bildet, spilles i ett strekk med flere kameraer.
const flows = (a, b) => b.join === 'cut' && a.take === b.take && Math.abs(a.out - b.in) < 0.02;
export function grouped(clips) {
  const all = [];
  for (const [i, clip] of clips.entries()) if (i && flows(clips[i - 1], clip)) all.at(-1).push(clip); else all.push([clip]);
  return all;
}

// Tar over en film som nettopp er laget, før den har begynt. Med wears vises det brillene ser, også på skjerm.
export class Director {
  constructor(film, edit, { wears = () => film.game.inVR } = {}) {
    Object.assign(this, { film, wears, takes: [...film.shots], held: false, named: {} });
    const above = Object.getPrototypeOf(film);
    film.play = (delta) => this.play(delta, (d) => above.play.call(film, d));
    film.hero = (how) => {
      const hero = above.hero.call(film, how);
      if (hero) this.named[how.who?.name ?? 'Ace'] = hero;
      return hero;
    };
    film.dispose = () => { this.thaw(); above.dispose.call(film); };
    this.load(edit);
  }

  load(edit) {
    const { film } = this;
    this.groups = grouped(edit.clips.filter((c) => this.takes[c.take] && c.out > c.in));
    this.shots = this.groups.map((clips) => this.shot(clips));
    this.starts = [];
    film.long = this.shots.reduce((sum, s) => { this.starts.push(sum); return sum + s.long; }, 0);
    film.shots = [...this.shots];
  }

  target(clip) { return clip.cam?.follow ? this.named[clip.cam.follow]?.at(0, FACE, 0.05) ?? null : null; }

  // En gruppe klipp blir ett bilde i filmen.
  shot(clips) {
    const { film } = this;
    const take = this.takes[clips[0].take];
    const [from, to] = [clips[0].in, clips.at(-1).out];
    const own = {}; // kameraet bildet hadde fra før
    let now = null;
    const act = (t, delta) => {
      [film.t, film.before] = [t, t - delta];
      const me = film.shot;
      Object.assign(film, { shot: take, flight: own.flight, drift: null, watch: null });
      if (own.flight) film.fly(t, delta);
      else if (own.drift) { film.game.body.position.addScaledVector(own.drift, delta); film.settle(); } else if (own.left > 0 && !take.still) { own.left -= 0.05 * delta; film.game.body.position.addScaledVector(film.way, 0.05 * delta); film.settle(); }
      const { cam } = clips.find((c) => t < c.out) ?? clips.at(-1);
      if (cam) film.game.head.copy(this.eye ?? along(cam.keys, t, cam.soft)); // den som ser på deg, ser i kameraet ditt
      take.play?.(film, t, delta);
      film.settle();
      Object.assign(film, { shot: me, flight: null });
    };
    const look = (t, delta) => {
      const clip = clips.find((c) => t < c.out) ?? clips.at(-1);
      const fresh = clip !== now;
      now = clip;
      this.clip = clip;
      if (clip.cam) { this.aim(clip, t, fresh); return; }
      if (fresh) this.untouched(own);
      film.zoom(take.lens);
      film.watch = own.watch;
      film.follow(fresh ? 1 : 1 - Math.exp(-4 * delta));
      film.watch = null;
      this.keep(own);
    };
    return { long: to - from, still: true, clips, go: () => {
      now = null;
      Object.assign(this, { named: {}, met: null, eye: null });
      take.go(film);
      Object.assign(own, { flight: film.flight, drift: film.drift, watch: film.watch, left: film.left });
      this.keep(own);
      Object.assign(film, { flight: null, drift: null, watch: null });
      this.quietly(() => { for (let t = STEP; t <= from; t += STEP) { this.untouched(own); act(t, STEP); this.keep(own); } });
      look(from, 0);
    }, play: (f, t, delta) => {
      // Kameraet filmen hadde, går videre under, så man kan klippe tilbake til det.
      this.untouched(own);
      act(from + t, delta);
      this.keep(own);
      look(from + t, delta);
    }, spool: (t) => {
      this.quietly(() => { for (let at = from + (this.local ?? 0) + STEP; at <= from + t; at += STEP) { this.untouched(own); act(at, STEP); this.keep(own); } });
      this.local = t;
      look(from + t, 1);
    }, end: () => { this.untouched(own); take.end?.(film); film.flight = own.flight; } };
  }

  // Husker og setter tilbake der filmens eget kamera er.
  keep(own) { const { game: { body, camera, low } } = this.film; own.at = { at: body.position.clone(), turn: body.quaternion.clone(), eye: camera.rotation.clone(), low }; }

  untouched(own) {
    const { film, film: { game } } = this;
    if (!own.at) return;
    game.body.position.copy(own.at.at);
    game.body.quaternion.copy(own.at.turn);
    if (!game.inVR) game.camera.rotation.copy(own.at.eye);
    game.low = own.at.low;
    film.settle();
  }

  // Setter kameraet der det skal være i klippet.
  aim(clip, t, fresh) {
    const { film, film: { game: { body, camera, head, forward, inVR } } } = this;
    const target = this.target(clip);
    if (this.met !== clip) Object.assign(this, { met: clip, first: target });
    if (inVR) {
      const pose = worn(setting('comfort') > 1 ? { ...clip, cam: { ...clip.cam, vr: 'still' } } : clip, t, this.first);
      if (!fresh) { body.position.copy(this.mine.at); body.quaternion.copy(this.mine.turn); film.settle(); }
      if (fresh) {
        const level = new THREE.Euler().setFromQuaternion(body.quaternion, 'YXZ').y;
        body.quaternion.setFromAxisAngle(UP, level);
        film.settle();
        body.quaternion.setFromAxisAngle(UP, level + near(pose.yaw - Math.atan2(-forward.x, -forward.z)));
        film.settle();
        this.last = { ...pose, x: head.x, y: head.y, z: head.z };
      }
      // Hodet er fritt. Bare det kameraet selv flytter seg, legges til.
      const turn = pose.yaw - this.last.yaw;
      if (turn) { const at = head.clone(); body.quaternion.premultiply(spin.setFromAxisAngle(UP, turn)); film.settle(); body.position.add(at).sub(head); }
      body.position.add(new THREE.Vector3(pose.x - this.last.x, pose.y - this.last.y, pose.z - this.last.z));
      this.last = pose;
      this.mine = { at: body.position.clone(), turn: body.quaternion.clone() };
    } else {
      const pose = this.wears() ? worn(clip, t, this.first) : seen(clip.cam, t, target);
      body.rotation.set(0, 0, 0);
      camera.rotation.set(pose.pitch, pose.yaw, pose.roll);
      film.settle();
      body.position.add(new THREE.Vector3(pose.x, pose.y, pose.z)).sub(head);
      if (pose.fov) film.zoom(pose.fov); else film.zoom();
    }
    film.game.low = body.position.y;
    film.settle();
    this.eye = head.clone();
  }

  // Spoler uten lyd og uten tekst.
  quietly(what) {
    const { film, film: { game } } = this;
    const [hear, think, spark, shudder] = [film.hear, film.think, game.spark, game.shudder];
    const none = () => {};
    Object.assign(film, { hear: none, think: none });
    Object.assign(game, { spark: none, shudder: none });
    try { what(); } finally { delete film.hear; delete film.think; if (film.hear !== hear) film.hear = hear; if (film.think !== think) film.think = think; Object.assign(game, { spark, shudder }); }
  }

  get at() { return this.shots.length - this.film.shots.length; } // hvilket av bildene som er framme

  play(delta, plain) {
    const { film, shots } = this;
    if (this.held) { film.time -= delta; film.dip = 0; if (film.shot) this.redraw(); return; }
    if (this.frozen && film.going) this.thaw(); // det nye bildet er tegnet én gang
    const next = shots[this.at + 1];
    const hard = (s) => s?.clips[0].join === 'cut' && !this.wears();
    if (next && film.time - film.from > film.shot.long && hard(next)) this.freeze();
    plain(delta);
    if (film.over) return;
    const [i, t, wears] = [this.at, film.time - film.from, this.wears()];
    const { long, clips } = shots[i];
    if (!film.going) { film.dip = this.frozen ? 0 : 1; return; }
    let dark = 0;
    if (i && !hard(shots[i])) dark = 1 - smooth(t, 0, DIP);
    if (shots[i + 1] && !hard(shots[i + 1])) dark = Math.max(dark, smooth(t, long - DIP, long));
    if (wears) for (const c of clips.slice(1)) dark = Math.max(dark, 1 - smooth(Math.abs(c.in - clips[0].in - t), 0, BLINK));
    film.dip = dark;
  }

  // Tegner kameraet på nytt mens tiden står, etter at noe er endret.
  redraw() {
    const { film, clip } = this;
    if (clip?.cam) this.aim(clip, film.shot.clips[0].in + film.time - film.from, true);
  }

  // Rett klipp på skjerm: det siste bildet står til det neste er klart, i stedet for et svart glimt.
  freeze() {
    const { renderer, scene, camera } = this.film.game;
    const from = renderer.domElement;
    this.still ??= Object.assign(document.createElement('canvas'), { className: 'still' });
    const { still } = this;
    [still.width, still.height] = [from.width, from.height];
    renderer.render(scene, camera);
    still.getContext('2d').drawImage(from, 0, 0);
    still.style.cssText = `position:absolute;pointer-events:none;left:${from.offsetLeft}px;top:${from.offsetTop}px;width:${from.offsetWidth}px;height:${from.offsetHeight}px`;
    from.after(still);
    this.frozen = true;
  }

  thaw() { this.still?.remove(); this.frozen = false; }

  // Går til et sekund i filmen. Handlingen kan bare gå framover, så bakover begynner bildet på nytt og spoles fram.
  seek(time) {
    const { film, shots, starts } = this;
    time = clamp(time, 0, film.long - 0.001);
    let i = starts.length - 1;
    while (starts[i] > time) i--;
    const t = time - starts[i];
    this.thaw();
    if (film.shot !== shots[i] || t < (film.time - film.from) - 1e-6) {
      film.shots = shots.slice(i);
      film.from = starts[i];
      film.time = time;
      film.arrive();
      this.local = 0;
    } else this.local = film.time - film.from;
    film.shot.spool(t);
    film.time = time;
    Object.assign(film, { frames: 99, going: true, dip: 0 });
  }
}
