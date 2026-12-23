// Lar deg gå rundt i en bane, både på skjermen og i VR.
import * as THREE from 'three';
import { CELL, POOL } from './bane.js';
import { buildWorld, loadMaterials } from './verden.js';
import { Soundscape } from './lyd.js';

const WALK = 2.0;             // meter i sekundet
const RUN = 3.6;
const EYES = 1.55;            // øyehøyde på skjermen
const BODY = 0.28;            // så nær en vegg man kommer
const TURN = Math.PI / 6;     // hvor mye man snur seg per dytt på høyre styrespak
const DEAD = 0.15;            // små bevegelser på styrespaken teller ikke

export class Game {
  constructor(container) {
    this.container = container;
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.xr.enabled = true;
    this.renderer.xr.setReferenceSpaceType('local-floor');
    this.renderer.xr.setFoveation(1); // litt grovere bilde ytterst i synsfeltet, så det går fortere
    container.append(this.renderer.domElement);
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0);
    this.camera = new THREE.PerspectiveCamera(72, 1, 0.05, 90);
    this.camera.rotation.order = 'YXZ';
    this.body = new THREE.Group();
    this.body.add(this.camera);
    this.scene.add(this.body);
    this.keys = new Set();
    this.head = new THREE.Vector3();
    this.forward = new THREE.Vector3();
    this.low = 0;
    this.safe = false;
    this.fps = 0;
    this.onSafe = () => {};
    this.onLock = () => {};
    this.onEnd = () => {};
    this.listen();
    loadMaterials(this.renderer).catch(() => {});
  }

  get inVR() { return this.renderer.xr.isPresenting; }

  resize = () => {
    if (this.inVR) return;
    const { clientWidth: w, clientHeight: h } = this.container;
    if (!w || !h) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  listen() {
    const canvas = this.renderer.domElement;
    new ResizeObserver(this.resize).observe(this.container);
    addEventListener('keydown', (e) => {
      if (!this.running || e.metaKey || e.ctrlKey || e.target.closest?.('input, textarea, select')) return;
      this.keys.add(e.code);
      if (e.code === 'KeyL' && !e.repeat) this.setSafe(!this.safe);
      if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
    canvas.addEventListener('click', () => {
      if (this.running && !this.inVR && document.pointerLockElement !== canvas) this.lock();
    });
    document.addEventListener('pointerlockchange', () => this.onLock(document.pointerLockElement === canvas));
    addEventListener('mousemove', (e) => {
      if (document.pointerLockElement !== canvas) return;
      // Nettlesere melder av og til et kjempehopp. Det hopper vi over.
      if (Math.abs(e.movementX) > 300 || Math.abs(e.movementY) > 300) return;
      this.camera.rotation.y -= e.movementX * 0.0022;
      this.camera.rotation.x = THREE.MathUtils.clamp(this.camera.rotation.x - e.movementY * 0.0022, -1.45, 1.45);
    });
  }

  lock() {
    try { this.renderer.domElement.requestPointerLock()?.catch?.(() => {}); } catch { /* prøv igjen ved neste klikk */ }
  }

  setSafe(on) {
    this.safe = on;
    this.world?.setSafe(on);
    this.sound?.setSafe(on);
    this.onSafe(on);
  }

  async open(bane) {
    const start = bane.start();
    if (!start) throw new Error('Rommet har ikke noe gulv ennå.');
    this.close();
    const world = await buildWorld(bane, this.renderer);
    this.bane = bane;
    this.world = world;
    world.use();
    this.scene.add(world.group);
    // Lydsystemet må startes av et klikk, og det er nettopp det som har skjedd når vi kommer hit.
    this.context ??= new AudioContext();
    this.context.resume();
    this.sound = new Soundscape(this.context, bane);
    this.lastSafe = null;
    this.low = bane.waterAt(start.x, start.y) ? -POOL : 0;
    this.place(start);
    this.setSafe(false);
    this.running = true;
    this.resize();
    this.last = performance.now();
    this.renderer.setAnimationLoop(() => this.frame());
  }

  place(start) {
    const x = (start.x + 0.5) * CELL;
    const z = (start.y + 0.5) * CELL;
    const turn = -(start.turn ?? 0) * (Math.PI / 2);
    if (this.inVR) {
      // I VR kan man stå hvor som helst på stuegulvet. Flytt verden så hodet havner på start.
      this.body.rotation.set(0, turn, 0);
      const offset = this.camera.position.clone().setY(0).applyEuler(this.body.rotation);
      this.body.position.set(x - offset.x, this.low, z - offset.z);
    } else {
      this.body.rotation.set(0, 0, 0);
      this.body.position.set(x, this.low, z);
      this.camera.position.set(0, EYES, 0);
      this.camera.rotation.set(0, turn, 0);
    }
  }

  close() {
    this.renderer.setAnimationLoop(null);
    this.running = false;
    this.keys.clear();
    this.sound?.stop();
    this.sound = null;
    if (this.world) {
      this.scene.remove(this.world.group);
      this.world.dispose();
      this.world = null;
    }
    if (document.pointerLockElement) document.exitPointerLock();
  }

  // --- VR ---

  static async canVR() {
    return Boolean(await navigator.xr?.isSessionSupported('immersive-vr').catch(() => false));
  }

  // Må kalles rett fra et knappetrykk, ellers sier nettleseren nei.
  async enterVR(bane) {
    const session = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'] });
    session.addEventListener('end', () => {
      this.close();
      this.resize();
      this.onEnd();
    });
    try {
      await this.open(bane);
    } catch (error) {
      session.end();
      throw error;
    }
    // Null betyr at brillene ikke har meldt fra hvor hodet er ennå. step() venter på det.
    this.camera.position.set(0, 0, 0);
    this.placed = false;
    await this.renderer.xr.setSession(session);
    // Quest 2 holder 72 bilder i sekundet. Da får den mest tid på hvert bilde.
    session.updateTargetFrameRate?.(72).catch(() => {});
  }

  readControllers(delta, move) {
    for (const source of this.renderer.xr.getSession().inputSources) {
      const pad = source.gamepad;
      if (!pad) continue;
      const x = pad.axes[2] ?? 0;
      const y = pad.axes[3] ?? 0;
      if (source.handedness === 'left') {
        if (Math.hypot(x, y) > DEAD) move.set(x, y);
        if (pad.buttons[3]?.pressed) this.sprint = true; // trykk inn styrespaken for å løpe
        if (Math.hypot(x, y) <= DEAD) this.sprint = false;
      } else if (source.handedness === 'right') {
        if (Math.abs(x) > 0.6 && !this.turned) {
          this.turned = true;
          this.turnBody(x > 0 ? -TURN : TURN);
        }
        if (Math.abs(x) < 0.3) this.turned = false;
      }
      // B og Y er trygg-knapper.
      const pressed = Boolean(pad.buttons[5]?.pressed);
      const key = `safe-${source.handedness}`;
      if (pressed && !this[key]) this.setSafe(!this.safe);
      this[key] = pressed;
    }
  }

  // Snur deg der hodet er, ikke rundt midten av stua.
  turnBody(angle) {
    const before = this.camera.position.clone().applyEuler(this.body.rotation);
    this.body.rotation.y += angle;
    const after = this.camera.position.clone().applyEuler(this.body.rotation);
    this.body.position.x += before.x - after.x;
    this.body.position.z += before.z - after.z;
  }

  // --- Hvert bilde ---

  frame() {
    const now = performance.now();
    const delta = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    this.count = (this.count ?? 0) + 1;
    if (now - (this.since ?? 0) > 1000) {
      this.fps = Math.round((this.count * 1000) / (now - (this.since ?? now - 1000)));
      this.count = 0;
      this.since = now;
    }
    this.step(delta);
    this.world.update(now / 1000, delta);
    this.sound?.update(delta, this.head, this.forward);
    this.renderer.render(this.scene, this.camera);
  }

  step(delta) {
    const move = new THREE.Vector2();
    let fast = false;
    if (this.inVR) {
      // Kameraet får riktig plass først når brillene har meldt fra hvor de er.
      if (!this.placed && this.camera.position.lengthSq() > 0) {
        this.placed = true;
        this.place(this.bane.start());
      }
      this.readControllers(delta, move);
      fast = this.sprint;
    } else {
      const down = (...codes) => codes.some((c) => this.keys.has(c));
      move.set(down('KeyD') - down('KeyA'), down('KeyS', 'ArrowDown') - down('KeyW', 'ArrowUp'));
      if (move.lengthSq() > 1) move.normalize();
      const turn = down('ArrowLeft', 'KeyQ') - down('ArrowRight', 'KeyE');
      this.camera.rotation.y += turn * delta * 2;
      fast = down('ShiftLeft', 'ShiftRight');
    }

    this.body.updateMatrixWorld(true);
    this.head.setFromMatrixPosition(this.camera.matrixWorld);
    this.forward.set(0, 0, -1).transformDirection(this.camera.matrixWorld);
    const heading = Math.atan2(-this.forward.x, -this.forward.z);
    const wading = this.low < -0.1;
    const speed = (fast ? RUN : WALK) * (wading ? 0.6 : 1) * delta;
    const dx = (move.x * Math.cos(heading) + move.y * Math.sin(heading)) * speed;
    const dz = (move.y * Math.cos(heading) - move.x * Math.sin(heading)) * speed;

    const fixed = this.collide(this.head.x + dx, this.head.z + dz);
    this.body.position.x += fixed.x - this.head.x;
    this.body.position.z += fixed.z - this.head.z;
    const bottom = this.bane.waterAt(Math.floor(fixed.x / CELL), Math.floor(fixed.z / CELL)) ? -POOL : 0;
    this.low += (bottom - this.low) * Math.min(1, delta * 7);
    this.body.position.y = this.low;
    this.body.updateMatrixWorld(true);
    this.head.setFromMatrixPosition(this.camera.matrixWorld);
  }

  // Dytter deg ut av vegger. Hemmelige vegger slipper deg gjennom.
  collide(x, z) {
    const cx = Math.floor(x / CELL);
    const cz = Math.floor(z / CELL);
    const push = (ax, az, bx, bz, reach) => {
      const lx = bx - ax;
      const lz = bz - az;
      const t = lx || lz ? THREE.MathUtils.clamp(((x - ax) * lx + (z - az) * lz) / (lx * lx + lz * lz), 0, 1) : 0;
      const ox = x - ax - lx * t;
      const oz = z - az - lz * t;
      const d = Math.hypot(ox, oz);
      if (d >= reach || d === 0) return;
      x += (ox / d) * (reach - d);
      z += (oz / d) * (reach - d);
    };
    for (let round = 0; round < 2; round++) {
      for (let j = cz - 1; j <= cz + 2; j++) {
        for (let i = cx - 1; i <= cx + 2; i++) {
          const v = this.bane.edge(true, i, j);
          const h = this.bane.edge(false, i, j);
          if (v === 1 || v === 3) push(i * CELL, j * CELL, i * CELL, (j + 1) * CELL, BODY + (v === 1 ? 0.1 : 0));
          if (h === 1 || h === 3) push(i * CELL, j * CELL, (i + 1) * CELL, j * CELL, BODY + (h === 1 ? 0.1 : 0));
        }
      }
      for (const t of this.bane.things) {
        if (t.type === 'ild' && Math.abs(t.x - cx) < 2 && Math.abs(t.y - cz) < 2) {
          push((t.x + 0.5) * CELL, (t.y + 0.5) * CELL, (t.x + 0.5) * CELL, (t.y + 0.5) * CELL, BODY + 0.35);
        }
      }
    }
    // Skulle man likevel havne utenfor (for eksempel ved å gå gjennom veggen i stua), flyttes man tilbake.
    if (!this.bane.floorAt(Math.floor(x / CELL), Math.floor(z / CELL))) {
      return this.lastSafe ?? { x: (this.bane.start().x + 0.5) * CELL, z: (this.bane.start().y + 0.5) * CELL };
    }
    this.lastSafe = { x, z };
    return this.lastSafe;
  }
}
