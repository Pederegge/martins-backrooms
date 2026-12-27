// Det første du ser når du våkner i lobbyen: en vakt bærer Kiki ut døra ved speilet. Hun rekker etter deg og får tak i karmen, men mister taket.
// Du løper etter, men ute i gangen er de borte, og du står i labyrinten. Den samme vakten har henne ved porten senere, se bortfort.js.
import * as THREE from 'three';
import { Taken } from './bortfort.js';
import { CELL } from './bane.js';

const [WAITS, LOOKS] = [0.8, 5]; // sekunder før det begynner når du ser mot døra, og før det begynner uansett
const FROM = 4.2;            // meter inne i lobbyen vakten er da
const WALKS = 1.35;
const DRAGS = 3.4;           // så fort går det når hun har mistet taket
const GONE = 7;              // så langt ute i gangen blir de borte i mørket
const HOLDS = 1.3;
const STANDS = [0.7, 3.5];   // der du står da, målt fra speilet: like ved, så hun bæres rett forbi deg
const FACES = [-1.2, 1];      // og dit du ser: mellom der hun bæres forbi og døra

export class DraggedOut extends Taken {
  constructor(quest) {
    const { gate } = quest.lobby;
    const at = gate.localToWorld(new THREE.Vector3(0, 0, 0));
    const out = gate.localToWorld(new THREE.Vector3(0, 0, 1)).sub(at).normalize();
    super(quest, null, { at: at.setY(quest.bane.groundAt(at.x + out.x, at.z + out.z)), out: { x: out.x, z: out.z } });
    this.far = FROM;
    const [stand, look] = [STANDS, FACES].map(([x, z]) => quest.lobby.group.localToWorld(new THREE.Vector3(x, 0, z)));
    this.stands = { x: stand.x / CELL - 0.5, y: stand.z / CELL - 0.5, turn: Math.atan2(look.x - stand.x, stand.z - look.z) / (Math.PI / 2) };
  }

  get over() { return this.state === 'borte'; }

  update(delta) {
    const { game, kiki, state } = this;
    if (!kiki || this.over) return;
    const { head, forward: f } = game;
    this.time += delta;
    if (state === 'venter') {
      const [dx, dz] = [this.at(FROM).x - head.x, this.at(FROM).z - head.z];
      const seen = (dx * f.x + dz * f.z) / (Math.hypot(dx, dz) * (Math.hypot(f.x, f.z) || 1)) > 0.6;
      if (game.trip || this.time < (seen ? WAITS : LOOKS)) return;
      this.group.visible = true;
      this.next('bæres');
      this.noise('sjimp-skrik', { ...this.at(this.far), y: 1.4 }, { level: 2.4, rate: 1.12, reach: 14 });
      game.sound.listen?.(3);
      game.say('Kiki!', 2.5);
    } else if (state === 'bæres') {
      this.far -= WALKS * delta;
      this.stamp(delta, 0.5);
      if (this.far <= 0.05) {
        this.next('holder');
        this.noise('metall', { ...this.at(0), y: 1.4 }, { level: 1, rate: 1.4, reach: 7 });
        this.noise('apeop-kiki', { ...this.at(0.4), y: 1.4 }, { level: 2, reach: 12 });
      }
    } else if (state === 'holder' && this.time > HOLDS) {
      this.next('dras');
      this.noise('sjimp-skrik', { ...this.at(-1), y: 1.4 }, { level: 2.4, rate: 1.2, reach: 14 });
      game.shudder?.(0.5, 200);
    } else if (state === 'dras') {
      this.far -= DRAGS * delta;
      this.stamp(delta, 0.3);
      if (this.far < -GONE) {
        this.next('borte');
        this.group.visible = false;
        return;
      }
    }
    this.pose(delta, head);
  }

  stamp(delta, every) {
    this.step = (this.step ?? 0) - delta;
    if (this.step > 0) return;
    this.step = every;
    this.noise('steg', this.at(this.far), { level: 1.2, rate: 0.7, reach: 8 });
  }

  // Her er det ingen portal å bli dratt inn i, så vakten går bare videre med henne.
  get walking() { return this.state !== 'holder'; }

  get pull() { return 0; }

  // Du ser hvem som holder henne, også når hun klamrer seg til karmen.
  pose(delta, head) {
    super.pose(delta, head);
    this.guard.root.visible = true;
  }
}
