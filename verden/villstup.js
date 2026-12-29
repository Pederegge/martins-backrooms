// Stupet fra utkikken i kjempetreet og ned i lagunen. Det virker også fra klippene, så lenge det er høyt nok.
// Du faller som ellers. Her er det du kjenner på veien: vinden som stiger, en rolig kant i synsfeltet, og det store plasket.
// Er det land under deg, åpner det seg et stort blad over hodet ditt, og du daler rolig ned dit du ser. Slik kan man hoppe fra hvor som helst.
import * as THREE from 'three';
import { did, play } from './oppgaver.js';
import { Pile } from './ruinlys.js';
import { SURFACE } from './vann.js';

const LEAST = 4;       // lavere fall enn dette er bare et hopp, i meter
const BUBBLES = 1.1;   // sekunder med bobler etter at du traff vannet
const RISE = 1.5;      // så fort bærer vannet deg opp igjen, i meter i sekundet
const DEEP = 5.5;      // farten du har med deg ned i vannet, så du ikke slår i bunnen
const [TALL, FLOOR] = [5, 2.5]; // så langt må du ha falt før bladet åpner seg, og så langt må det være igjen, i meter
const [BRAKE, SAIL] = [26, 5.2]; // så hardt bremser det, og farten du daler med etterpå
const DRIFT = 2.8;     // og så fort bærer det deg dit du ser
const KITE = [6, 1.9]; // farten bortover og nedover når du flyr med drage
const { clamp, smoothstep } = THREE.MathUtils;

// Bladet: en lang, hvelvet skål med en lys nerve midt i.
function parasol(material) {
  const pile = new Pile();
  const [long, wide] = [10, 6];
  const at = (i, k) => {
    const [t, s] = [i / long, (k / wide) * 2 - 1];
    const half = 0.95 * Math.sin(Math.PI * Math.min(1, t * 0.93 + 0.07)) ** 0.7;
    return [s * half, 0.34 * (1 - s * s) - 0.5 * (t - 0.5) ** 2 - 0.05 * Math.abs(Math.sin(t * 18)) * Math.abs(s), (t - 0.5) * 2.5];
  };
  for (let i = 0; i < long; i++) for (let k = 0; k < wide; k++) {
    const pale = (k === 2 || k === 3 ? 1.35 : 0.95) * (i % 2 ? 1 : 0.9);
    pile.quad(at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1), [0.55 * pale, 1.5 * pale, 0.22 * pale]);
  }
  pile.rod([0, 0.36, 1.25], [0, -0.1, 0.1], 0.03, [0.9, 1.5, 0.4], 5);
  const mesh = pile.mesh(material);
  mesh.frustumCulled = mesh.visible = false;
  return mesh;
}

export class Plunge {
  constructor(chapter) {
    Object.assign(this, { chapter, game: chapter.game, top: -Infinity, off: false, beat: 0, under: 0, open: 0 });
    const { toys, mats } = chapter.bane.scenery;
    if (toys) chapter.top.both.add(this.leaf = parasol(mats.wood));
  }

  update(delta) {
    const { game } = this;
    const { head, low } = game;
    if (game.trip) { this.end(); this.sail(delta, false); return; }
    this.sunk(delta);
    const base = game.baseAt(head.x, head.z);
    const held = game.slings?.hanging || game.arms.climbing;
    const fast = Math.max(0, ((this.was ?? low) - low) / Math.max(delta, 0.001)); // farten nedover
    this.was = low;
    const kite = this.chapter.favours?.kite; // dragen bærer mye lengre enn bladet, se oppdragjungelspill2.js
    const sails = this.leaf && !this.chapter.story && !held && !game.swims && !game.homing && !game.stuck && fast > 0.05 && low - base > (this.open ? 0.3 : kite ? 1 : FLOOR) && this.top - low > (kite ? 0.9 : TALL);
    this.sail(delta, sails, fast, kite);
    if (held || game.stuck || low <= base + 0.05 || fast < 0.05) {
      const deep = game.swims && low <= base + 0.05;
      if (this.off && deep) this.hit(this.top - base);
      this.end();
      this.top = low;
      return;
    }
    this.top = Math.max(this.top, low);
    this.off ||= game.swims && this.top - base > LEAST;
    if (!this.off) return;
    // Kanten lukker seg jevnt med farten og er borte igjen i det du treffer vannet.
    const much = smoothstep(fast, 1.5, 15);
    game.dragged = Math.max(game.dragged ?? 0, 0.75 * much);
    const at = [head.x, head.y - 0.6, head.z];
    this.wind ??= game.sound?.hold('fallvind', at, { reach: 4 });
    this.wind?.set({ level: 1.3 * much, rate: 0.8 + 0.5 * much, at });
    if ((this.beat -= delta) <= 0) { this.beat = 0.09; game.shudder?.(0.05 + 0.3 * much * much, 40); }
  }

  // Bladet bremser jevnt, og bærer deg litt dit du ser. Kommer du ut over vannet, slipper det, så du stuper.
  sail(delta, on, fast = 0, kite = false) {
    const { game, leaf } = this;
    if (!leaf) return;
    if (on && !this.open) {
      game.sound?.from('blader', game.head.toArray(), { level: 1.1, rate: 0.7, reach: 3 });
      game.shudder?.(0.4, 160);
    }
    this.open = clamp(this.open + delta * (on ? 3.5 : -4), 0, 1);
    leaf.visible = this.open > 0.02 && !kite;
    if (on && kite) this.chapter.favours.active.sails = true;
    if (!(this.open > 0.02)) return;
    const { head, forward, arms } = game;
    const time = this.chapter.time;
    leaf.position.set(head.x, head.y + 0.62, head.z);
    leaf.rotation.set(0.1 * Math.sin(time * 1.7), Math.atan2(-forward.x, -forward.z), 0.13 * Math.sin(time * 2.3));
    leaf.scale.setScalar(Math.max(0.05, this.open));
    if (!on) return;
    const level = Math.hypot(forward.x, forward.z) || 1;
    const [drift, down] = kite ? KITE : [DRIFT, SAIL];
    const [x, z] = [(forward.x / level) * drift, (forward.z / level) * drift];
    const k = 1 - Math.exp(-1.6 * delta);
    if (game.inVR) {
      const { velocity } = arms;
      velocity.y = Math.max(velocity.y, Math.min(-down, velocity.y + (BRAKE * delta)));
      velocity.x += (x - velocity.x) * k;
      velocity.z += (z - velocity.z) * k;
      arms.flung = Math.max(0.01, Math.hypot(velocity.x, velocity.z));
    } else {
      game.fallSpeed = Math.min(game.fallSpeed, Math.max(down, game.fallSpeed - BRAKE * delta));
      game.gliding ??= { x: 0, z: 0 };
      game.gliding.x += (x - game.gliding.x) * k;
      game.gliding.z += (z - game.gliding.z) * k;
    }
    if (fast < down + 1) game.dragged = 0.45; // nå går det jevnt, så du kan se deg om
  }

  end() {
    this.off = false;
    this.wind?.stop();
    this.wind = null;
  }

  // Samler du deg til en ball, spruter det mest. Er armene strake over hodet, går du rett gjennom.
  pose() {
    const { game } = this;
    const { L, R } = game.inVR ? game.hands() : {};
    if (!L || !R) return null;
    const [a, b] = [L.position, R.position];
    if (a.y > game.head.y + 0.12 && b.y > game.head.y + 0.12) return 'Perfect dive!';
    return a.distanceTo(b) < 0.32 && Math.max(a.distanceTo(game.head), b.distanceTo(game.head)) < 0.55 ? 'Cannonball!' : null;
  }

  hit(fallen) {
    const { game, chapter } = this;
    const { x, z } = game.head;
    const how = this.pose();
    const big = clamp(fallen / 20, 0.3, 1) * (how === 'Perfect dive!' ? 0.6 : 1);
    const { spray } = game.water;
    const many = how === 'Cannonball!' ? 7 : 4;
    spray.burst(x, SURFACE, z, 1);
    for (let i = 0; i < many; i++) { const a = (i / many) * 6.28 + Math.random(); spray.burst(x + Math.cos(a) * 1.3 * big, SURFACE, z + Math.sin(a) * 1.3 * big, 0.55 + 0.45 * big, { x: Math.cos(a) * 2.5 * big, z: Math.sin(a) * 2.5 * big }); }
    for (let i = 0; i < 4; i++) spray.ring(x, SURFACE, z, 2 + 1.9 * i * big, { foam: i ? 0.35 : 0.9, seconds: 2.6 + 0.5 * i, late: 0.22 * i });
    game.sound?.from('plaskstor', [x, 0, z], { level: 1.2 + 1.4 * big, rate: 0.95 - 0.25 * big, reach: 8 });
    game.sound?.from('bobler', [x, -0.6, z], { level: 1, rate: 0.9, reach: 4 });
    game.shudder?.(1, 260 + 200 * big);
    chapter.tag?.life.cheer({ x, z }, 45);
    play('stup', game.head);
    did('stup');
    this.under = BUBBLES;
    if (game.arms.velocity.y < -DEEP) game.arms.velocity.y = -DEEP;
    this.note = `${how ?? 'Splash!'}\n${Math.round(fallen)} m`;
  }

  // Boblene rundt deg på vei opp, og høyden når du er oppe igjen.
  sunk(delta) {
    const { game } = this;
    if (!this.note) return;
    this.under -= delta;
    const { head, water } = game;
    if (this.under > 0 && water.under && Math.random() < delta * 26) water.spray.bubbles(head.x + 0.8 * (Math.random() - 0.5), head.y - 0.3, head.z + 0.8 * (Math.random() - 0.5), SURFACE, 3, new THREE.Vector3(0, -1.5, 0));
    if (water.under) { // vannet løfter deg rolig opp igjen
      this.up = Math.min(RISE, (this.up ?? 0) + (this.under < BUBBLES - 0.45 ? 2.4 * delta : 0));
      game.low += this.up * delta;
      return;
    }
    if (this.under > 0) return;
    this.up = 0;
    game.say(this.note, 2.5);
    this.note = null;
  }

  leave() {
    this.end();
    this.leaf?.removeFromParent();
    this.leaf?.geometry.dispose();
  }
}
