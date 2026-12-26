// Et kort blikk på noe et annet sted på banen. Du flyttes ikke mens du ser på: det er mørkt når du kommer dit, og mørkt når du drar.
import * as THREE from 'three';

const [FADE, HOLD] = [0.5, 0.4];     // overgangen til mørkt, og så lenge du må holde knappen for å hoppe over
const LOW = -0.6;                    // teksten står lavere i film, så den ikke dekker ansiktene
const smooth = THREE.MathUtils.smoothstep;

export class Glimpse {
  // done kalles når du er tilbake der du var, og det fortsatt er mørkt. clear er sant når det er lyst når det begynner.
  constructor(game, long, done, { clear = false } = {}) {
    Object.assign(this, { game, long, done, time: clear ? -FADE : 0, pressed: 0, leaving: 0, over: false, timed: false });
    this.was = { at: game.body.position.clone(), turn: game.body.rotation.y, camera: game.camera.rotation.clone(), low: game.low };
    game.wordsAt = LOW;
    game.trip = { kind: 'slutt', time: 0, moved: true, speed: 0 };
    game.veil.visible = true;
    game.veil.material.opacity = clear ? 0 : 1;
  }

  // Setter øynene dine i x, z, en ape høyt over bakken, og snur deg mot to.
  stand(x, z, to, tilt = -0.06) {
    const { body, camera, inVR, forward, bane } = this.game;
    const turn = Math.atan2(-(to.x - x), -(to.z - z));
    if (inVR) body.rotation.y += turn - Math.atan2(-forward.x, -forward.z);
    else { body.rotation.y = 0; camera.rotation.set(tilt, turn, 0); }
    const eye = camera.position.clone().applyEuler(body.rotation);
    body.position.set(x - eye.x, bane.groundAt(x, z) + 1 - eye.y, z - eye.z);
    this.game.low = body.position.y;
    this.settle();
  }

  settle() {
    const { game } = this;
    game.body.updateMatrixWorld(true);
    game.head.setFromMatrixPosition(game.camera.matrixWorld);
    game.forward.set(0, 0, -1).transformDirection(game.camera.matrixWorld);
  }

  // Det du sier til deg selv.
  think(name, text, seconds) {
    const { game } = this;
    const { head, forward: f } = game;
    game.sound.from(`husk-${name}`, [head.x + 0.3 * f.x, head.y, head.z + 0.3 * f.z], { level: 1.5, reach: 4 });
    game.say(text, seconds);
  }

  // Når alt er klart. Den svarer usant så lenge det må være mørkt.
  ready() { return true; }

  update(delta) {
    const { game } = this;
    if (game.light || this.over) return;
    const { veil } = game;
    if (this.time < 0) {
      this.time = Math.min(0, this.time + delta);
      veil.material.opacity = 1 + this.time / FADE;
      return;
    }
    if (!this.ready(delta) || this.over) return;
    if (!this.placed) { this.placed = true; this.arrive(); }
    this.time += delta;
    this.play(delta);
    if (this.over) return;
    if (this.wantsOut(delta)) this.leaving += delta;
    const dark = Math.max(1 - smooth(this.time, 0, FADE), smooth(this.time, this.long - FADE, this.long), Math.min(1, this.leaving / FADE), this.dip ?? 0);
    veil.visible = dark > 0;
    veil.material.opacity = dark;
    if (this.leaving > FADE || this.time >= this.long) this.finish();
  }

  // A eller X i brillene, Enter på skjermen.
  wantsOut(delta) {
    const { game } = this;
    const pads = game.inVR ? [...(game.renderer.xr.getSession()?.inputSources ?? [])].map((s) => s.gamepad).filter(Boolean) : [];
    if (this.pressed < HOLD) this.pressed = pads.some((p) => p.buttons[4]?.pressed) || game.keys.has('Enter') ? this.pressed + delta : 0;
    return this.pressed >= HOLD;
  }

  // Du går ut av spillet midt i filmen.
  dispose() { this.over = true; this.game.wordsAt = undefined; }

  // Tilbake dit du var.
  finish() {
    if (this.over) return;
    this.dispose();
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
