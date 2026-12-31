// Blomsten til Kiki. Hun rekker deg den når armbåndet er av, og du setter den bak øret hennes. Du begynner på det du skulle si den gangen,
// men så faller Pip ned fra et tre igjen, akkurat som i minnet, se minne.js. Hun ler, tar hånda di og klapper én gang. Det er svaret hennes.
import * as THREE from 'three';
import { answer } from './klapp.js';
import { gap } from './smaatt.js';

const WAITS = 3;                      // sekunder etter at armbåndet falt
const CLOSE = 1.4;                    // så nær deg stiller hun seg, i meter
const [TAKE, SET] = [0.24, 0.32];     // så nær må hånda di være for å ta den, og så nær øret for å sette den på plass
const [HANDS, LIFTS] = [1.3, 1.5];    // på skjermen går det av seg selv: sekunder før du har den, og før den er bak øret
const [SHY, SLOW] = [26, 10];         // tar du den ikke, setter hun den på selv, og har du den lenge nok, lener hun seg inn i den
const [NAME, WORDS, FALLS, LANDS, LAUGHS, HOLDS, CLAPS, ENDS] = [0.8, 2.9, 4.6, 5.05, 5.9, 8.2, 11.4, 13]; // etter at den sitter
const V = (...a) => new THREE.Vector3(...a);

export class Blossom {
  constructor(game, place) {
    Object.assign(this, { game, place, state: 'venter', time: 0 });
    game.sound.prepare('kroppsfall', 'sjimp-glad', 'sjimp-skrik2', 'blader', 'sjimp-klynk2');
  }

  get busy() { return !['venter', 'ferdig'].includes(this.state); }

  next(state) { Object.assign(this, { state, time: 0 }); }

  // Hvor øret er nå.
  ear() { return this.bone.localToWorld(this.kept.position.clone()); }

  // Fester blomsten på henne igjen, slik den satt.
  back() {
    if (!this.bone || this.flower.parent === this.bone) return;
    this.flower.position.copy(this.kept.position);
    this.flower.quaternion.copy(this.kept.quaternion);
    this.flower.scale.copy(this.kept.scale);
    this.bone.add(this.flower);
  }

  // ready er sant når armbåndet er av.
  update(delta, mates, ready) {
    const { state, game } = this;
    const { head } = game;
    if (state === 'ferdig' || !ready) return;
    this.kiki ??= mates.find((m) => m.who.id === 1);
    const { kiki } = this;
    if (!kiki) return;
    const before = this.time;
    this.time += delta;
    const at = (when) => before < when && this.time >= when;
    if (state === 'venter') {
      if (this.time < WAITS || kiki.aloft || kiki.busy || !kiki.chimp.worn) return;
      this.flower = kiki.chimp.worn;
      this.bone = this.flower.parent;
      this.kept = { position: this.flower.position.clone(), quaternion: this.flower.quaternion.clone(), scale: this.flower.scale.clone() };
      this.next('kommer');
      return;
    }
    const act = kiki.act?.name === 'offer' ? kiki.act : null;
    if (state === 'kommer') {
      if (this.time > SHY) { this.finish(); return; }
      if (!act?.palm || act.time < 0.5) return;
      if (this.flower.parent === this.bone) { game.scene.attach(this.flower); kiki.cry('sjimp-klynk2', 0.7); this.next('kommer'); game.say(game.inVR ? 'Take the flower.' : 'For you.', 3); }
      this.carry(delta, act.palm.clone().add(V(0, 0.07, 0)));
      const side = game.inVR ? Object.entries(game.hands()).find(([, h]) => h?.position.distanceTo(this.flower.position) < TAKE)?.[0] : this.time > HANDS && 'R';
      if (!side) return;
      this.side = side;
      act.given = true;
      game.shudder?.(0.4, 90, side);
      if (game.inVR) game.say('Put it\nbehind her ear.', 3.5);
      this.next('din');
      return;
    }
    if (state === 'din') {
      if (act) act.given = true;
      const ear = this.ear();
      if (game.inVR) {
        const hand = game.hands()[this.side]?.position;
        if (hand && this.time < SLOW) this.carry(delta, hand.clone().add(V(0, 0.05, 0)), 30); else this.carry(delta, ear);
        if (this.time < 0.6 || this.flower.position.distanceTo(ear) > SET) return;
      } else {
        const mine = V(0.2, -0.16, -0.6).applyMatrix4(game.camera.matrixWorld);
        this.carry(delta, this.time < LIFTS ? mine : ear, 5);
        if (this.time < LIFTS || this.flower.position.distanceTo(ear) > 0.05) return;
      }
      this.back();
      game.shudder?.(0.5, 160, this.side);
      kiki.cry('sjimp-klynk2', 0.8);
      this.next('sier');
      return;
    }
    // Du er på vei til å si det.
    if (at(NAME)) game.say('“Kiki...”', 1.8);
    if (at(WORDS)) game.say('“I wanted to say...”', 1.6);
    this.faller ??= mates.find((m) => m.who.id === 2) ?? mates.find((m) => m.who.id === 0);
    const { faller } = this;
    if (at(FALLS)) {
      if (faller) this.drop(faller);
      kiki.begin('sit', { length: 1.4 });
    }
    if (at(LANDS) && faller) {
      game.sound.from('kroppsfall', [faller.x, faller.chimp.ground, faller.z], { level: 1.1, reach: 5 });
      game.shudder?.(0.4, 120);
      faller.begin('knocked', { length: 2.8 });
    }
    if (at(LAUGHS)) { kiki.begin('hop', { length: 2.1 }); for (const m of mates) if (m !== kiki && m !== faller) m.begin('hop', { length: 2.4 }); }
    if (at(CLAPS)) { kiki.leave(); answer(kiki, { times: 1, wait: 0.4 }); }
    if (this.time > ENDS) this.finish();
  }

  // Blomsten følger mykt etter det som holder den, og vender mot deg.
  carry(delta, to, quick = 12) {
    const { flower, game } = this;
    flower.position.lerp(to, Math.min(1, delta * quick));
    flower.lookAt(game.head);
  }

  // Ned fra et tre ved siden av dere, der du ser det.
  drop(mate) {
    const { game, place } = this;
    const spots = (mate.who.id === 2 ? [1, -1] : [-1, 1]).flatMap((s) => [1.15, 0.9, 1.5].map((w) => this.beside(s * w)));
    const spot = spots.find((p) => place.free(p.x, p.z, mate)) ?? spots[0];
    mate.leave();
    Object.assign(mate.chimp, spot);
    mate.chimp.ground = place.ground(spot.x, spot.z) + 3.4;
    mate.begin('knocked', { length: 9 });
    mate.cry('sjimp-skrik2', 1.2);
    game.sound.from('blader', [spot.x, mate.chimp.ground, spot.z], { level: 1.2, reach: 5 });
  }

  // Et sted litt bak Kiki, så langt til siden for henne sett fra deg.
  beside(wide) {
    const { kiki, game: { head } } = this;
    const far = gap(kiki, head) || 1;
    const [dx, dz] = [(kiki.x - head.x) / far, (kiki.z - head.z) / far];
    return { x: kiki.x + dx * 0.6 + dz * wide, z: kiki.z + dz * 0.6 - dx * wide };
  }

  // Det en venn skal gjøre nå, eller null. De andre holder seg på hver sin side, så ingen står foran henne.
  wish(mate) {
    if (!this.busy) return null;
    if (mate !== this.kiki) return { ...this.beside(mate.who.id === 2 ? 1.25 : -1.5), close: 0.3, speed: 1.6 };
    const { head } = this.game;
    const by = { x: head.x, z: head.z, close: CLOSE, speed: 2 };
    if (this.state !== 'sier' || this.time < FALLS) return { ...by, act: 'offer', more: { given: this.state !== 'kommer' } };
    if (this.time > HOLDS && this.time < CLAPS) return { ...by, act: 'hold', more: { mood: 'cosy', hand: () => this.palm() } };
    return null;
  }

  // Hånda di. På skjermen er den nede foran deg.
  palm() {
    const { game } = this;
    if (game.inVR) {
      const hands = Object.values(game.hands()).map((h) => h?.position).filter(Boolean);
      const chest = this.kiki.at(0, 0.5, 0.2);
      if (hands.length) return hands.sort((a, b) => a.distanceTo(chest) - b.distanceTo(chest))[0];
    }
    return V(0.16, -0.3, -0.62).applyMatrix4(game.camera.matrixWorld);
  }

  finish() {
    this.back();
    if (['offer', 'hold'].includes(this.kiki?.act?.name)) this.kiki.leave();
    this.next('ferdig');
  }

  dispose() { this.back(); }
}
