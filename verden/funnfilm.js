// Filmen når du er hjemme fra hele historien for første gang: litt av det som fortsatt er gjemt.
// Deg selv, liten i store rom. En vegg som ikke er ekte, en hvit portal, gull høyt oppe, boka som teller, og modusene.
import * as THREE from 'three';
import { FilmSound, glide } from './filmspraak.js';
import { note, noted } from './funn.js';
import { Cuts } from './klipp.js';
import { EVERY, nuggetMesh } from './nuggets.js';
import { SECRETS } from './skjult.js';

const SEEN = 'film-funn';
const [WALL, LANE] = [8, 35];          // den falske veggen: x, og midten av gangen
const GOLD = [13.6, 50, 2];            // en av nuggetene på den første banen, se skjult.js
const V = (...a) => new THREE.Vector3(...a);
const smooth = THREE.MathUtils.smoothstep;

export const hasFound = () => noted(SEEN);

// Deg selv som går fra et sted til et annet mens t går fra 0 til 1.
function walks(f, delta, t, from, to) {
  const { me } = f;
  if (!me) return;
  const k = Math.min(1, Math.max(0, t));
  Object.assign(me.chimp, { x: from[0] + (to[0] - from[0]) * k, z: from[1] + (to[1] - from[1]) * k });
  me.pose(delta, { moving: t > 0 && t < 1, mood: 'brave' });
}

const SHOTS = [
  // En vanlig gang. Du går rett gjennom veggen i enden.
  { long: 5.6, still: true, go(f) {
    f.stand(WALL + 5.6, LANE + 0.4, { x: WALL, z: LANE }, 0.02);
    f.raise(0.8);
    f.me = f.hero({ x: WALL + 2.8, z: LANE, heading: -Math.PI / 2 });
  }, play(f, t, delta) {
    f.tones = { drone: 0.35 };
    glide(f, V(-1, 0, 0), delta, 0.06);
    walks(f, delta, (t - 1.3) / 2.6, [WALL + 2.8, LANE], [WALL - 1.2, LANE]);
    if (f.at(2.6)) f.hear('loft', { x: WALL, z: LANE }, 1, 6);
    if (f.at(0.7)) f.think('The story\nis updated!', 2);
    if (f.at(2.9)) f.think('Some walls\nare not real.', 2.5);
  } },
  // Bak den: den hvite portalen.
  { long: 5, still: true, go(f) {
    const { x, y } = SECRETS.tretopp;
    f.gate = V(2 * x + 1, 1.2, 2 * y + 1);
    f.stand(f.gate.x + 5.2, f.gate.z - 0.3, f.gate, 0.02);
    f.raise(0.95);
    f.me = f.hero({ x: f.gate.x + 2.2, z: f.gate.z + 0.62, heading: -Math.PI / 2 });
  }, play(f, t, delta) {
    f.tones = { drone: 0.5 };
    glide(f, V(-1, 0, 0), delta, 0.08);
    if (f.at(0.1)) f.tone.brass(0.6);
    if (f.me) { f.me.to = f.gate; f.me.pose(delta, { high: 0.012 * Math.sin(2 * t), mood: 'brave' }); }
    if (f.at(1.1)) f.think('White portals hide\nsecret worlds.', 3);
  } },
  // Gull på toppen av muren, langt over deg.
  { long: 4.8, go(f) {
    const [x, z, y] = GOLD;
    f.stand(x - 0.5, z - 3.4, { x: x - 0.5, z }, 0.12); // denne veien er det minst å tegne
    f.raise(0.8);
    // Har du tatt den som ligger der, står det en ny i filmen.
    f.gold = nuggetMesh();
    f.gold.position.set(x, y, z);
    f.game.world.group.add(f.gold);
    f.real = f.game.quest.items.find((i) => i.kind === 'nugget' && Math.hypot(i.home.x - x, i.home.z - z) < 1);
    if (f.real) f.real.mesh.visible = false;
    f.me = f.hero({ x: x - 0.75, z: z - 1.2, heading: 0.35 });
  }, play(f, t, delta) {
    f.tones = { drone: 0.3 };
    f.gold.rotation.y += delta;
    if (f.me) {
      f.me.to = f.gold.position;
      const high = 0.3 * smooth(t, 0.6, 1.4);
      f.me.pose(delta, { hands: { L: f.me.at(0.16, 0.95 + high, 0.12), R: f.me.at(-0.2, 0.3, 0.2) }, mood: 'brave' });
    }
    if (f.at(0.8)) f.think(`${EVERY} gold nuggets\ngive an extra life.`, 3);
  }, end(f) { if (f.real) f.real.mesh.visible = !f.real.taken; f.gold?.removeFromParent(); f.gold?.geometry.dispose(); f.gold?.material.dispose(); f.gold = null; } },
  // Boka husker alt.
  { long: 4.4, still: true, go(f) {
    const at = f.game.quest.lobby.book.root.getWorldPosition(V());
    f.stand(at.x + 2.1, at.z, at, -0.2);
    f.raise(1.45);
  }, play(f, t, delta) {
    f.tones = { drone: 0.3 };
    f.game.quest.lobby.book.update(delta);
    glide(f, V(-1, 0, 0), delta, 0.05);
    if (f.at(0.8)) f.think('The book counts\nall you find.', 2.8);
  } },
  // Hele rommet, og deg midt i det. Alt er åpent når historien er fullført, se laaser.js.
  { long: 4.8, go(f) {
    f.stand(17.2, 14.6, { x: 17, z: 5 }, 0.03);
    f.raise(0.95);
    f.me = f.hero({ x: 17.1, z: 11.4, heading: Math.PI });
  }, play(f, t, delta) {
    f.tones = {};
    if (f.at(0.6)) { f.tone.brass(0.8); f.think('All games and the\njungle top are open.', 3.8); }
    if (f.me) { f.me.to = V(17 + 3 * Math.sin(t * 0.9), 1.9, 5); f.me.pose(delta, { high: 0.012 * Math.sin(2 * t), mood: 'brave' }); }
  } },
];

export class FoundFilm extends Cuts {
  constructor(game, done) {
    super(game, SHOTS, done);
    this.tone = new FilmSound(game.sound);
    game.sound.prepare?.('loft');
    note(SEEN);
  }

  get mood() { return { tension: 0, hunted: false }; }

  play(delta) { super.play(delta); this.tone.update(delta, this.tones); }

  dispose() {
    if (this.over) return;
    super.dispose();
    this.tone.dispose();
  }
}
