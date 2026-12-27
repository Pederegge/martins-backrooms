// Starten av historien i den store jungelen. Vennene dine viser deg oasen, og så løper dere en lett vei opp gjennom trærne:
// soppen, lianen, soppen igjen og lianen som drar deg helt opp i kjempetreet. De gjør alt først, og venter på deg hvert sted.
// Du kan ikke gå feil: treffer du soppen eller lianen omtrent, kommer du fram, og sitter du fast lenge, flyttes du videre mens det er mørkt.
// Det som skjer på toppen, står i toppen.js.
import * as THREE from 'three';
import { loadApes } from './ape.js';
import { hush, tell, telling } from './fortell.js';
import { SkipHint } from './hopp.js';
import { Cuddle } from './kos.js';
import { friends } from './leder.js';
import { gap } from './smaatt.js';
import { EYES } from './spill.js';
import { Summit } from './toppen.js';
import { outside } from './vakter.js';
import { chatter, readyVoices } from './venneprat.js';
import { BESIDE, POST, Post } from './klatrestamme.js';
import { TourHelp } from './turhjelp.js';
import { ARRIVE, CAPS, NESTS, TOWER, VINES } from './villferd.js';

const [BO, KIKI, PIP] = [0, 1, 2];
const GRAVITY = 9.8;
const FROM = [[70.6, 54.6], [66.3, 54.2], [68.6, 53.9]]; // der vennene er da
const mid = (p) => ({ x: (p.x0 + p.x1) / 2, z: (p.z0 + p.z1) / 2, h: p.h0 });
const cap = (x, z) => { const [, , r, h] = CAPS.find(([a, b]) => a === x && b === z); return { x, z, r, h }; };
const [FIRST, SECOND] = [cap(77, 66.2), cap(57.6, 65.6)];  // de to soppene
const [SHORE, BANK] = [mid(NESTS.strand), mid(NESTS.bakke)]; // og redene på hver side av lianen
const LOW = { x: 57.4, z: 61.1, h: TOWER.low };
const HIGH = { x: 53, z: 61.5, h: TOWER.high }; // like ved trappa opp gjennom løvet
const SWING = VINES.find((v) => !v.rail && Math.hypot(v.x - (SHORE.x + BANK.x) / 2, v.z - (SHORE.z + BANK.z) / 2) < 2);
const LIFT = VINES.find((v) => v.lift);

// Veien, slik vennene tar den. at er stedet, how måten de kommer dit på, og stop hvilket av stedene over det er. Der venter de på deg.
const WAY = [
  { how: 'walk', at: BESIDE },
  { how: 'arc', at: POST },
  { how: 'arc', at: FIRST },
  { how: 'arc', at: SHORE, stop: 1 },
  { how: 'walk', at: { x: 68.1, z: 66.9, h: SHORE.h } },
  { how: 'arc', at: BANK, stop: 2, dips: true },
  { how: 'arc', at: SECOND },
  { how: 'arc', at: LOW, stop: 3 },
  { how: 'walk', at: { x: 58.5, z: 61.3, h: LOW.h } },
  { how: 'ride', at: { x: LIFT.x, z: LIFT.z, h: HIGH.h + 0.3 } },
  { how: 'arc', at: HIGH, stop: 4 },
];
const STOPS = [ARRIVE, SHORE, BANK, LOW, HIGH];
const SPREAD = [[0.9, 0.7], [-0.7, 0.9], [-0.8, -0.8]]; // så de ikke står oppå hverandre der de venter
const NEEDS = 3.7;            // sekunder lianen bruker opp til toppen
const [LOOKS, FOLLOW] = [13, 2.6]; // sekunder ved oasen før de løper, og så lenge du ser etter dem på skjerm
const [HELPS, STUCK] = [9, 25]; // sekunder på samme sted før du får vite hva du skal, og før du flyttes videre
const LEARNS = 100;           // så lenge får du på å lære å klatre
const SHOWN = 5;              // sekunder på et sted før Mango flyr foran
const HELLO = [0.8, 6.5];     // da kommer Pip helt bort til deg, og så går Pip tilbake til de andre
const FELL = 3;               // sekunder du kan være nede etter å ha falt fra toppen
const RUN = [3, 5.4];
const HELP = ['sopp', 'liane', 'sopp', 'heis']; // det Mango sier da, se fortell.js
const smooth = THREE.MathUtils.smoothstep;

export class Oasis {
  constructor(chapter) {
    const { game, bane, top: { both: group } } = chapter; // vennene synes både på bakken og på toppen
    Object.assign(this, { chapter, game, bane, group, mates: [], time: 0, since: 0, stop: 0, cool: 0, blinks: 0, pace: 0 });
    chapter.bounce.after = () => null;
    this.hint = new SkipHint(game, { later: 2, shown: 6 });
    game.sound?.prepare('sjimp-glad', 'sjimp-rop', 'sjimp-klynk2', 'sjimp-skrik', 'sjimp-skrik2', 'torden', 'stot');
    readyVoices(game);
    this.post = new Post(chapter); // stammen der du lærer å klatre
    this.guide = new TourHelp(chapter, LIFT, LOW.h);
    this.company();
  }

  get mood() {
    if (this.summit) return this.summit.mood;
    return { tension: this.stop ? 0.56 : 0.2, heat: this.stop ? 0.8 : 0.5, hunted: false, theme: 'jungel' };
  }

  who(id) { return this.mates.find((m) => m.id === id); }

  company() {
    const { game, group, bane } = this;
    const floor = (x, z, m) => bane.floorFor(x, z, (m?.chimp?.ground ?? 0.5) + 0.9);
    const free = (x, z, m) => {
      const h = m?.chimp?.ground ?? 0.5;
      if (Math.abs(floor(x, z, m) - h) > 0.6 || bane.earth(x, z) < -0.15 && h < 1) return false;
      return !(bane.close(x, z)?.trunks ?? []).some((t) => !t.stand && t.top > h + 0.3 && (t.low ?? -9) < h + 1 && Math.hypot(t.x - x, t.z - z) < t.r + 0.25);
    };
    this.place = { home: { x: 68.5, z: 54.6, r: 3 }, pals: [], perches: [], ground: floor, free };
    loadApes().then((file) => {
      if (this.gone) return;
      this.mates = friends(file, outside, group, this.place, game.sound, FROM);
      for (const m of this.mates) m.leg = 0;
      this.cuddle = new Cuddle(game, game.quest?.claps);
      this.cuddle.wait = Infinity;
      for (const id of [BO, KIKI, PIP]) this.cuddle.known.add(id); // du har møtt dem alt
      game.cold = true;
    }).catch((error) => console.error(error)); // da går du alene
  }

  // Så høyt du står.
  // I brillene ligger gulvet i stua lavere enn det apen står på, for spilleren er høyere enn apen. Derfor regnes det om her.
  get feet() { return this.game.low + this.taller; }
  get taller() { return (this.game.standing ?? EYES) - EYES; }

  get landed() { const { game } = this; return !game.slings?.hanging && game.low <= game.baseAt(game.head.x, game.head.z) + 0.08; }

  update(delta) {
    const { game } = this;
    this.time += delta;
    this.since += delta;
    if (this.over) return;
    if (game.me) game.me.legs = true; // beina er dine til de tar dem
    if (!game.trip) {
      const quick = this.was ? gap(game.head, this.was) / Math.max(delta, 0.001) : 0;
      this.was = { x: game.head.x, z: game.head.z };
      this.pace += (quick - this.pace) * Math.min(1, delta * 2);
      this.cool -= delta;
      if (!this.summit) this.climb(delta);
    }
    this.cuddle?.update(delta, this.mates);
    if (this.summit) this.summit.update(delta);
    else for (const m of this.mates) m.update(delta, game.head, this.lead(m));
    this.veil(delta);
  }

  // Det første stykket: fra stranda og opp i kjempetreet.
  climb(delta) {
    this.talk();
    this.post.update(delta, this.stop === 0 && this.time > LOOKS + 1.5);
    this.reach();
    this.help(delta);
    this.vines(delta);
    this.springs();
    this.guide.shine.visible = this.stop === 3 && !this.game.slings?.hanging && gap(this.game.head, LIFT) > 1.5; // tett innpå ville det blendet deg
    this.show();
    if (this.stop === STOPS.length - 1 && !this.summit) this.summit = new Summit(this.chapter, this);
  }

  // Mango forteller underveis, og vennene ler og roper.
  talk() {
    const { game, mates } = this;
    const say = (name) => { if (this.told?.has(name)) return; (this.told ??= new Set()).add(name); tell(game, name, { mates }); };
    if (this.time > 1.2 && mates.length) say('pip'); // mens Pip står rett foran deg
    if (this.told?.has('pip') && this.time > HELLO[1] && !telling(game)) say('oasen');
    if (this.time > LOOKS && !telling(game)) say(this.route ??= this.post.needed ? 'klatre' : 'loypa'); // i brillene lærer du å klatre først
  }

  // Mango flyr foran deg til det neste stedet når du ikke har kommet deg dit med en gang.
  show() {
    const { game, stop, since } = this;
    const to = [this.post.needed ? POST : FIRST, SHORE, SECOND, { ...LIFT, h: LOW.h + 0.4 }][stop];
    if (!to || since < SHOWN + (stop ? 0 : LOOKS) || game.slings?.hanging || this.moving) { game.beckon = null; return; }
    this.leads(to);
  }

  // Mango rett foran deg, på vei mot to, eller framme der hvis det er nærme.
  leads(to) {
    const { game: { head }, game } = this;
    const far = Math.max(0.1, gap(head, to));
    const k = Math.min(1, 3.2 / far);
    game.beckon = (this.lure ??= new THREE.Vector3()).set(head.x + (to.x - head.x) * k, k < 1 ? head.y + 0.05 : to.h + 0.9, head.z + (to.z - head.z) * k);
  }

  // Det blir mørkt når du flyttes, og når du hopper over.
  veil(delta) {
    const { game } = this;
    if ((!this.leaving && this.hint.update(delta)) || this.leaving) this.leaving = (this.leaving ?? 0) + delta;
    if (this.leaving > 0.6) { this.go({ bed: true }); return; }
    let dark = Math.max(this.summit?.dark ?? 0, Math.min(1, (this.leaving ?? 0) / 0.5));
    if (this.moving) {
      this.moving.time += delta;
      const { time, to } = this.moving;
      dark = Math.max(dark, smooth(time, 0, 0.35) * (1 - smooth(time, 0.6, 1)));
      if (time > 0.45 && !this.moving.done) { this.moving.done = true; this.put(to); this.count(to); this.face(this.moving.see); this.game.say('Here we are!', 2.2); }
      if (time > 1) this.moving = null;
    }
    if (dark > 0 || this.veiled) { game.veil.visible = dark > 0; game.veil.material.opacity = dark; this.veiled = dark > 0; }
  }

  // Hvilket sted du er kommet til.
  reach() {
    const { game, game: { head }, landed, feet, stop } = this;
    if (!landed) return;
    if (stop === 1 && feet < 2.6) { Object.assign(this, { stop: 2, since: 0, helped: 0 }); return; } // mistet du lianen, går du til den neste soppen
    for (let i = STOPS.length - 1; i > stop; i--) {
      const s = STOPS[i];
      if (gap(head, s) > (i > 2 ? 6 : 2.4) || Math.abs(feet - s.h) > 0.7) continue;
      if (telling(game) === HELP[stop]) hush(game); // du er forbi det Mango forklarte
      Object.assign(this, { stop: i, since: 0, helped: 0 });
      this.cheer = this.time + 1.4;
      const near = this.mates.filter((m) => gap(m, head) < 6);
      if (near.length) chatter(game, near[i % near.length], i % 2 ? 'jubel' : 'latter');
      chatter(game, 'deg', 'latter');
      return;
    }
  }

  // Står du fast, får du vite hva du skal. Varer det, blir det mørkt et øyeblikk, og så er du der.
  help(delta) {
    const { game, stop, since, feet } = this;
    if (stop >= STOPS.length - 1) return;
    if (since > HELPS * ((this.helped ?? 0) + 1) + (stop ? 0 : LOOKS) && !telling(game) && !(stop === 0 && this.post.busy)) { this.helped = (this.helped ?? 0) + 1; tell(game, HELP[stop], { mates: this.mates }); }
    this.fell = stop > 2 && feet < STOPS[stop].h - 2.5 && this.landed ? (this.fell ?? 0) + delta : 0;
    if (this.moving) return;
    const next = [FIRST, BANK, SECOND, LIFT, WAY.at(-1).at];
    if (this.fell > FELL) this.moving = { time: 0, to: STOPS[stop], see: next[stop] };
    else if (since > (stop ? STUCK : this.post.needed ? LEARNS : STUCK) + (stop ? 0 : LOOKS)) this.moving = { time: 0, to: STOPS[stop + 1], see: next[stop + 1] };
  }

  // Er du satt av på neste sted, er du kommet dit, også om du henger i noe eller går rett ut av det igjen.
  count(to) {
    const i = STOPS.indexOf(to);
    if (i > this.stop) Object.assign(this, { stop: i, helped: 0, cheer: this.time + 1.4 });
    this.since = 0;
  }

  put(to) {
    const { game } = this;
    game.slings?.drop(false);
    game.arms.letGo();
    game.low = to.h - this.taller;
    game.body.position.x += to.x - game.head.x;
    game.body.position.z += to.z - game.head.z;
    game.body.position.y = game.low;
    game.body.updateMatrixWorld(true);
    game.head.setFromMatrixPosition(game.camera.matrixWorld);
    game.fallSpeed = 0;
    game.gliding = null;
  }

  // Etterpå ser du mot det neste stedet, så du skjønner hvor du er.
  face(to) {
    const { game, game: { head, forward } } = this;
    if (!to) return;
    const off = Math.atan2(-(to.x - head.x), -(to.z - head.z)) - Math.atan2(-forward.x, -forward.z);
    game.turnBody(Math.atan2(Math.sin(off), Math.cos(off)));
  }

  // Et sprang som lander der det skal, uansett hvordan du tok sats.
  fling(to) {
    const { game } = this;
    const { head, arms } = game;
    const rise = to.h - this.feet;
    const up = Math.sqrt(2 * GRAVITY * Math.max(0.7, rise + 0.9));
    const time = (up + Math.sqrt(up * up - 2 * GRAVITY * rise)) / GRAVITY;
    const [x, z] = [(to.x - head.x) / time, (to.z - head.z) / time];
    if (game.inVR) { arms.velocity.set(x, up, z); arms.flung = Math.max(0.01, Math.hypot(x, z)); arms.propped = false; }
    else { game.fallSpeed = -up; game.gliding = { x, z }; }
    game.homing = true;
    game.low += 0.07;
    this.cool = 0.35;
    game.shudder?.(0.4, 80);
    game.sound?.from('armslag', head.toArray(), { level: 0.5, rate: 1.1, reach: 2 });
  }

  // Går du mot soppen, hopper du opp på den, og derfra til neste sted.
  springs() {
    const { game, game: { head, keys, forward }, feet, stop, landed } = this;
    if (this.cool > 0 || this.moving) return;
    const jumps = game.arms.jumps ?? 0;
    if (jumps > (this.jumps ?? jumps)) this.leapt = this.time;
    this.jumps = jumps;
    const hop = this.time - (this.leapt ?? -9) < 0.5; // du trykket nettopp på hoppeknappen
    const eager = game.inVR ? hop || (this.pace > 0.35 && !this.post.atop) : keys.has('KeyW') || keys.has('ArrowUp') || keys.has('KeyV');
    for (const [c, to, from] of [[FIRST, SHORE, null], [SECOND, LOW, BANK]]) {
      const far = gap(head, c);
      if (c === FIRST && this.post.needed) continue; // først lærer du å klatre
      if (far < c.r + 0.2 && Math.abs(feet - c.h) < 0.35) { // oppe på den
        this.fling(to);
        const { bounce } = this.chapter;
        bounce.hit(c);
        game.sound?.from('kroppsfall', [c.x, c.h, c.z], { level: 0.8, rate: 1.6, reach: 3 });
        return;
      }
      const toward = ((c.x - head.x) * forward.x + (c.z - head.z) * forward.z) / (far || 1) > 0.5;
      if (!(landed || hop) || !eager || !(toward || (hop && c === FIRST && this.post.atop)) || stop > 2) continue;
      const near = c === FIRST && this.post.atop ? far < 5 : feet < c.h ? far < c.r + 1.2 : from && gap(head, from) < 2.2 && far < 3.3;
      if (near) { this.fling(c); return; }
    }
  }

  // Lianen henger klar til deg. På skjerm tar du tak når du går mot den, og slipper der du skal av.
  vines(delta) {
    const { game, game: { head, slings, inVR, keys }, feet, stop } = this;
    if (!slings) return;
    const [swing, lift] = [SWING, LIFT].map((v) => slings.list[this.chapter.tied.indexOf(v)]);
    const { held } = slings;
    const mine = held?.sling === swing ? 'swing' : held?.sling === lift ? 'lift' : null;
    if (!mine) {
      this.hung = 0;
      if (this.grabs) { this.grabs = false; keys.delete('KeyV'); }
      const ready = stop === 1 && gap(head, SHORE) < 2.4 && Math.abs(feet - SHORE.h) < 0.4;
      if (ready) { // Kiki holder den fram
        const out = new THREE.Vector3(3.05, 0, 66.9 - swing.top.z);
        out.y = -Math.sqrt(swing.long ** 2 - out.x ** 2 - out.z ** 2);
        swing.end.lerp(out.add(swing.top), Math.min(1, delta * 5));
        swing.speed.set(0, 0, 0);
        swing.free = 0;
      }
      if (ready && inVR && !game.arms.everHeld) for (const s of ['L', 'R']) game.keyshow?.need(game.graspKey(s), s); // du kom hit uten å ha klemt på knappen
      if (inVR && stop === 3 && gap(head, lift.end) < 1.6) for (const s of ['L', 'R']) game.keyshow?.need(game.graspKey(s), s); // den siste lianen må du gripe selv
      if (inVR || !(keys.has('KeyW') || keys.has('ArrowUp') || keys.has('KeyV'))) return;
      const rope = ready && head.x < 68.6 ? swing : stop === 3 && gap(head, lift.end) < 1 && Math.abs(feet - LOW.h) < 0.5 ? lift : null;
      if (!rope || this.cool > 0) return;
      keys.add('KeyV');
      this.grabs = true;
      const hand = head.clone().add({ x: 0, y: 0.34, z: 0 });
      slings.grab('R', { sling: rope, long: Math.min(rope.long, hand.distanceTo(rope.top)) }, hand);
      return;
    }
    this.hung = (this.hung ?? 0) + delta;
    if (!inVR) { keys.add('KeyV'); this.grabs = true; }
    const there = mine === 'swing' ? head.x < 63.6 || this.hung > 5 : feet > HIGH.h + 0.15 && this.hung > 3;
    if (!there) return;
    slings.drop(false);
    if (this.grabs) { this.grabs = false; keys.delete('KeyV'); }
    this.fling(mine === 'swing' ? BANK : HIGH);
  }

  // Dit hver av dem skal nå. De holder seg ett sted foran deg. Kiki blir hos deg.
  lead(m) {
    const { game: { head }, stop } = this;
    if (['arc', 'ride', 'seek', 'tumble'].includes(m.act?.name)) return null;
    if (stop === 0 && this.time < LOOKS + m.id * 0.5) return this.shore(m);
    if (this.time - LOOKS < FOLLOW) this.see(this.who(PIP));
    const ahead = Math.min(STOPS.length - 1, stop + (m.id === KIKI && stop ? 0 : 1));
    const leg = WAY[m.leg];
    const last = WAY[m.leg - 1]?.stop ?? 0;
    if (!leg || last >= ahead) return this.waits(m, last);
    const speed = RUN[0] + (RUN[1] - RUN[0]) * smooth(this.pace, 0.4, 3);
    if (leg.how === 'walk') {
      if (gap(m, leg.at) > 1.3) return { ...leg.at, close: 0.5, speed: Math.max(speed, 3.8) };
      m.leg++;
      return { x: m.x, z: m.z };
    }
    // To kan ikke hoppe på samme sted samtidig.
    if (this.mates.some((o) => o !== m && ['arc', 'ride'].includes(o.act?.name) && o.leg === m.leg + 1 && o.act.time < 0.6)) return { x: m.x, z: m.z, act: 'hop' };
    m.leg++;
    const spread = leg.stop ? SPREAD[m.id] : [0, 0];
    m.begin(leg.how, { length: Infinity, to: { x: leg.at.x + spread[0], z: leg.at.z + spread[1], h: leg.at.h }, dips: leg.dips, need: leg.how === 'ride' ? NEEDS : undefined });
    if (leg.how !== 'ride') m.cry(leg.dips ? 'sjimp-rop' : 'sjimp-glad', 1);
    return null;
  }

  // Ved oasen: de vil at du skal se på vannet.
  shore(m) {
    if (m.id === PIP && this.time > HELLO[0] && this.time < HELLO[1]) {
      const { head, forward: f } = this.game;
      const far = Math.hypot(f.x, f.z) || 1;
      return { x: head.x + (1.7 * f.x - 0.75 * f.z) / far, z: head.z + (1.7 * f.z + 0.75 * f.x) / far, close: 0.3, // litt til siden, så teksten ikke dekker ansiktet
        speed: 4, act: 'beckon' };
    }
    const [x, z] = FROM[m.id];
    return { x, z, close: 0.5, speed: 3, act: this.time < 2.5 ? 'beckon' : m.id === BO ? 'beat' : 'hop' };
  }

  waits(m, stop) {
    const s = STOPS[stop];
    const [a, b] = SPREAD[m.id];
    if (stop === 3 && m.id === KIKI && this.stop === 3) return { x: LIFT.x + 0.75, z: LIFT.z + 0.1, close: 0.25, speed: 3, act: 'beckon' }; // rett ved lianen du skal ta
    return { x: stop ? s.x + a : m.x, z: stop ? s.z + b : m.z, close: 0.5, speed: 3, act: this.time < (this.cheer ?? 0) && gap(m, this.game.head) < 7 ? (m.id === BO ? 'beat' : 'hop') : 'beckon' };
  }

  // På skjerm snus blikket rolig mot en av dem. I brillene ser du dit du vil.
  see(m) {
    const { game, game: { head, forward, inVR, keys } } = this;
    if (!m || inVR || keys.size) return;
    const off = Math.atan2(-(m.x - head.x), -(m.z - head.z)) - Math.atan2(-forward.x, -forward.z);
    game.turnBody(Math.atan2(Math.sin(off), Math.cos(off)) * 0.04);
  }

  go(more) {
    this.over = true;
    this.game.quest.unmet = true;
    this.game.whisk({ to: 'martins-kart', dark: true, ...more });
  }

  leave() {
    this.gone = true;
    this.summit?.quiet();
    if (this.grabs) this.game.keys.delete('KeyV');
    this.hint.dispose();
    this.post.dispose();
    this.game.wordsAt = undefined;
    this.guide.dispose();
    this.game.beckon = null;
    for (const m of [...this.mates]) m.dispose();
    if (this.game.me) this.game.me.legs = false;
  }
}
