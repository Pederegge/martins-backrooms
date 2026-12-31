// Ting du plukker opp og kaster: steiner i byen og kokosnøtter på øya.
// I brillene griper du med håndtaket eller avtrekkeren og slipper når du kaster. På skjermen klikker du, én gang for å ta og én gang for å kaste.
import * as THREE from 'three';

const GRAB = 0.62;     // så nær hånden må tingen være, i meter
const NEAR = 2.1;      // og så nær du må være på skjermen
const FALL = 9;
const POWER = 1.25;    // kastet går litt lenger enn hånden din skulle tilsi
const [LEAST, MOST] = [2.4, 17]; // meter i sekundet
const HELP = 0.24;     // så skjevt kan du kaste og fortsatt treffe, i radianer

const v = new THREE.Vector3();

export class Throwing {
  // make() lager én ting. spots er stedene de ligger, som Vector3. De tar aldri slutt.
  constructor(game, group, { make, spots, floor, onLand = () => {}, spin = 5, sound = 'steinklakk' }) {
    Object.assign(this, { game, group, make, spots, floor, onLand, spin, sound });
    this.held = { L: null, R: null, mus: null };
    this.trail = { L: [], R: [] };
    this.flying = [];
    this.was = { L: false, R: false };
    this.clicked = false;
    this.targets = []; // { position, radius, hit(retning) }. Har målet aimed(fra), får det hjelp bare når den svarer ja, og da går det foran de andre
    this.thrown = 0;
    this.busy = null; // hånden som er opptatt med noe annet, som et jernrør
    this.click = (e) => { if (e.button === (game.clickShoots ? 2 : 0) && document.pointerLockElement) this.clicked = true; }; // skyter venstre knapp, kaster høyre
    this.key = (e) => { if ((e.code === 'KeyT' || e.code === 'KeyE') && !e.repeat && !e.metaKey && !e.ctrlKey && game.running && !game.light) this.clicked = true; };
    addEventListener('mousedown', this.click);
    addEventListener('keydown', this.key);
  }

  dispose() {
    removeEventListener('mousedown', this.click);
    removeEventListener('keydown', this.key);
    this.drop();
  }

  drop() {
    for (const m of [...Object.values(this.held), ...this.flying.map((f) => f.mesh)]) m?.removeFromParent();
    this.held = { L: null, R: null, mus: null };
    this.flying = [];
  }

  // Står du ved noe du kan ta?
  get reachable() { return this.spots.some((s) => s.distanceTo(this.game.head) < NEAR); }

  // Er hånden så nær at den får tak?
  within(palm) { return this.spots.some((s) => s.distanceTo(palm) < GRAB); }

  get holding() { return Object.values(this.held).some(Boolean); }

  pads() {
    const out = { L: false, R: false };
    for (const s of this.game.renderer.xr.getSession?.()?.inputSources ?? []) {
      const side = { left: 'L', right: 'R' }[s.handedness];
      if (side && s.gamepad) out[side] = Boolean(s.gamepad.buttons[0]?.pressed || s.gamepad.buttons[1]?.pressed);
    }
    return out;
  }

  // quiet er når du får en ny i hånden av deg selv.
  take(side, quiet = false) {
    const mesh = this.make();
    this.group.add(mesh);
    this.held[side] = mesh;
    if (!quiet) this.game.sound?.once('nottgrep');
    return mesh;
  }

  // hands er hendene i rommet, slik game.hands() gir dem.
  update(delta, hands = this.game.inVR ? this.game.hands() : {}) {
    const { game } = this;
    if (game.inVR) {
      const down = this.pads();
      for (const side of ['L', 'R']) {
        const h = hands[side];
        if (!h) continue;
        const palm = v.copy(h.position).addScaledVector(h.direction, 0.1).clone();
        const trail = this.trail[side];
        trail.push({ at: palm, left: delta });
        while (trail.length > 7) trail.shift();
        if (down[side] && !this.was[side] && !this.held[side] && this.busy !== side && this.within(palm)) this.take(side);
        const mesh = this.held[side];
        if (mesh) {
          mesh.position.copy(palm);
          if (!down[side]) {
            this.held[side] = null;
            // Farten over de siste bildene. Den raskeste delen av svingen gjelder, for man slipper ofte litt sent.
            const speed = new THREE.Vector3();
            for (let i = 2; i < trail.length; i++) {
              const t = trail[i].left + trail[i - 1].left;
              const s = trail[i].at.clone().sub(trail[i - 2].at).divideScalar(Math.max(t, 0.001));
              if (s.length() > speed.length()) speed.copy(s);
            }
            this.launch(mesh, speed.multiplyScalar(POWER));
          }
        }
        this.was[side] = down[side];
      }
    } else {
      const mesh = this.held.mus;
      if (mesh) mesh.position.set(0.32, -0.3, -0.8).applyMatrix4(game.camera.matrixWorld);
      if (mesh || game.carried === this.carried) game.carried = mesh; // så hånden synes, se skjermhender.js
      this.carried = mesh;
      if (this.clicked) {
        if (mesh) {
          this.held.mus = null;
          this.launch(mesh, game.forward.clone().multiplyScalar(14).add(v.set(0, 2.2, 0)));
        } else if (this.reachable) this.take('mus');
      }
    }
    this.clicked = false;
    this.fly(delta);
  }

  // Kaster du omtrent riktig, treffer du. Farten rettes inn mot det nærmeste målet i den retningen.
  launch(mesh, speed) {
    if (speed.length() > MOST) speed.setLength(MOST);
    if (speed.length() > LEAST) {
      this.thrown++;
      this.game.sound?.once('kast');
      const flat = new THREE.Vector2(speed.x, speed.z);
      let best = null;
      for (const t of this.targets) {
        const to = v.copy(t.position).sub(mesh.position);
        const far = Math.hypot(to.x, to.z);
        const off = Math.abs(flat.angleTo(new THREE.Vector2(to.x, to.z)));
        const wanted = t.aimed?.(mesh.position);
        if (wanted === false) continue;
        if (far < 22 && off < HELP + 0.5 / Math.max(1, far) && (!best || (wanted && !best.t.aimed) || (off < best.off && Boolean(wanted) === Boolean(best.t.aimed)))) best = { off, far, to: to.clone(), t };
      }
      if (best) {
        const quick = Math.max(9, flat.length());
        const time = Math.max(0.12, best.far / quick);
        speed.set(best.to.x / time, best.to.y / time + 0.5 * FALL * time, best.to.z / time);
      }
    }
    this.flying.push({ mesh, speed, left: 5, before: mesh.position.clone() });
  }

  // Lyden når den treffer det du siktet på.
  lands(at) { this.game.sound?.from(this.sound, at.toArray(), { level: 1.6, rate: 0.93 + 0.14 * Math.random(), reach: 5 }); }

  fly(delta) {
    for (const f of [...this.flying]) {
      f.left -= delta;
      f.before.copy(f.mesh.position);
      f.speed.y -= FALL * delta;
      f.mesh.position.addScaledVector(f.speed, delta);
      f.mesh.position.y += 0.5 * FALL * delta * delta; // så den følger samme bue uansett hvor mange bilder i sekundet det er
      f.mesh.rotation.x += this.spin * delta;
      f.mesh.rotation.z += this.spin * 0.6 * delta;
      const at = f.mesh.position;
      let done = f.left <= 0;
      const path = v.copy(at).sub(f.before);
      const long = path.length();
      for (const t of this.targets) {
        const k = long ? THREE.MathUtils.clamp(t.position.clone().sub(f.before).dot(path) / (long * long), 0, 1) : 0;
        if (done || t.position.distanceTo(f.before.clone().addScaledVector(path, k)) > t.radius) continue;
        t.hit(f.speed, f.before.clone().addScaledVector(path, k), f);
        f.hit = true;
        this.lands(at, f);
        done = true;
      }
      const low = this.floor(at.x, at.z, at.y + 0.6);
      if (!done && at.y < low + 0.06) {
        this.onLand(at);
        if (f.speed.y < -2.5) { f.speed.set(f.speed.x * 0.4, -f.speed.y * 0.3, f.speed.z * 0.4); at.y = low + 0.07; f.left = Math.min(f.left, 1.2); this.game.sound?.from(this.sound, at.toArray(), { level: 0.5, reach: 3 }); } else done = true;
      }
      if (!done) continue;
      if (!f.hit) this.missed?.(f);
      f.mesh.removeFromParent();
      this.flying.splice(this.flying.indexOf(f), 1);
    }
  }
}
