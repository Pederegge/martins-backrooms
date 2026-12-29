// En boss dytter deg unna når du har stått og slått på den lenge nok. Du glir bakover i jevn fart, og hodet ditt rører seg ikke.
// Når den gjør det, står i flokk.js. Kantene av bildet blir mørke av seg selv imens, se verden/komfort.js.
const SPEED = 4.6;  // meter i sekundet
const SOFT = 0.8;   // de siste meterne bremser det mykt

export class Heave {
  constructor(game) { Object.assign(this, { game, left: 0, x: 0, z: 0 }); }

  get on() { return this.left > 0; }

  stop() { this.left = 0; }

  // at er der bossen står, reach hvor nær du må være, og far hvor langt du blir dyttet.
  from(at, reach, far) {
    const { game } = this;
    if (game.scare || game.trip || game.light || game.stuck) return;
    const [dx, dz] = [game.head.x - at.x, game.head.z - at.z];
    const away = Math.hypot(dx, dz);
    if (away > reach) return;
    if (away < 0.05) Object.assign(this, { x: -game.forward.x, z: -game.forward.z }); else Object.assign(this, { x: dx / away, z: dz / away });
    this.left = far;
    game.arms.letGo();
    game.arms.velocity.multiplyScalar(0.2);
    game.flat('klask', 0.5, 0.7);
    game.shudder(0.9, 260);
    game.advise('dytt', 'Pushed away!\nGet back in!', 2);
  }

  update(delta) {
    if (!this.on) return;
    const { game } = this;
    if (game.scare || game.trip || game.light || game.stuck) { this.stop(); return; }
    const step = Math.min(this.left, SPEED * Math.max(0.15, Math.min(1, this.left / SOFT)) * delta);
    this.left = this.left - step < 0.02 ? 0 : this.left - step;
    const { head, body } = game;
    const to = game.glide(this.x * step, this.z * step);
    body.position.x += to.x - head.x;
    body.position.z += to.z - head.z;
    body.updateMatrixWorld(true);
    head.setFromMatrixPosition(game.camera.matrixWorld);
  }
}
