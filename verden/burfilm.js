// Et kort blikk på vennen din i buret, før du begynner på øya. Da vet du hvem du er her for, og kjenner igjen lyset over buret.
// Du flyttes ikke mens du ser på: det er mørkt når du kommer dit, og mørkt når du drar.
import * as THREE from 'three';

const LONG = 5.2;                    // sekunder
const [FADE, HOLD] = [0.5, 0.4];     // overgangen til mørkt, og så lenge du må holde knappen for å hoppe over
const PATIENCE = 6;                  // så lenge ventes det på at apen er hentet
const CRIES = [[0.7, 'sjimp-rop'], [2.9, 'sjimp-klynk2']];
const smooth = THREE.MathUtils.smoothstep;

export class CageFilm {
  // done kalles når du er tilbake der du var, og det fortsatt er mørkt.
  constructor(game, island, done) {
    Object.assign(this, { game, island, done, time: 0, waited: 0, cried: 0, pressed: 0, leaving: 0, over: false, timed: false });
    this.was = { at: game.body.position.clone(), turn: game.body.rotation.y, camera: game.camera.rotation.clone(), low: game.low };
    island.sheathe();
    game.trip = { kind: 'slutt', time: 0, moved: true, speed: 0 };
    game.veil.visible = true;
    game.veil.material.opacity = 1;
  }

  get mood() { return { tension: 0.3, hunted: false }; }

  // Setter øynene dine litt på skrå foran buret, med lyset over det i bildet.
  stand() {
    const { game: { body, camera }, game, island: { cage, bane } } = this;
    const [x, z] = [cage.x + Math.sin(cage.heading) * 2.7, cage.z - 0.4];
    const turn = Math.atan2(-(cage.x - x), -(cage.z - z));
    if (game.inVR) body.rotation.y += turn - Math.atan2(-game.forward.x, -game.forward.z);
    else { body.rotation.y = 0; camera.rotation.set(-0.06, turn, 0); }
    const eye = camera.position.clone().applyEuler(body.rotation);
    body.position.set(x - eye.x, bane.groundAt(x, z) + 1 - eye.y, z - eye.z);
    game.low = body.position.y;
    this.settle();
  }

  settle() {
    const { game } = this;
    game.body.updateMatrixWorld(true);
    game.head.setFromMatrixPosition(game.camera.matrixWorld);
  }

  update(delta) {
    const { game, island } = this;
    if (game.light || this.over) return;
    const [mate] = island.friends?.mates ?? [];
    if (!mate) { // mørkt til den er der
      this.waited += delta;
      if (this.waited > PATIENCE) this.finish();
      return;
    }
    if (!this.placed) { this.placed = true; this.stand(); }
    this.time += delta;
    island.friends.update(delta);
    if (CRIES[this.cried]?.[0] < this.time) { mate.cry(CRIES[this.cried++][1], 1.6); mate.begin('hop'); }
    if (this.time > 0.9 && !this.said) { this.said = true; game.say('Help me!', 3); }
    if (this.wantsOut(delta)) this.leaving += delta;
    const dark = Math.max(1 - smooth(this.time, 0, FADE), smooth(this.time, LONG - FADE, LONG), Math.min(1, this.leaving / FADE));
    game.veil.visible = dark > 0;
    game.veil.material.opacity = dark;
    if (this.leaving > FADE || this.time >= LONG) this.finish();
  }

  // A eller X i brillene, Enter på skjermen.
  wantsOut(delta) {
    const { game } = this;
    const pads = game.inVR ? [...(game.renderer.xr.getSession()?.inputSources ?? [])].map((s) => s.gamepad).filter(Boolean) : [];
    if (this.pressed < HOLD) this.pressed = pads.some((p) => p.buttons[4]?.pressed) || game.keys.has('Enter') ? this.pressed + delta : 0;
    return this.pressed >= HOLD;
  }

  // Du går ut av spillet midt i filmen.
  dispose() { this.over = true; }

  // Tilbake dit du var.
  finish() {
    if (this.over) return;
    this.over = true;
    const { game, was } = this;
    game.body.position.copy(was.at);
    game.body.rotation.y = was.turn;
    if (!game.inVR) game.camera.rotation.copy(was.camera);
    game.low = was.low;
    this.settle();
    game.quest.finale = null;
    game.veil.visible = true;
    game.veil.material.opacity = 1;
    this.done();
  }
}
