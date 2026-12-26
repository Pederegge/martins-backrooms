// Det som skjer når du er i vannet: plask, ringer på flaten, og hvordan det ser ut og høres ut der nede.
import * as THREE from 'three';
import { CELL } from './bane.js';
import { shared } from './flater.js';

const DROPS = 420;
export const SURFACE = -0.07;   // vannflaten tegnes så langt under kanten
const SLAP = 0.7;        // så fort må hånden gå gjennom flaten før det spruter, i meter i sekundet
const SKIM = 1.3;        // og så fort langs flaten før den drar med seg en skvett
const NEAR = 0.14;       // så nær flaten er hånden når den skummer
const AGAIN = 0.07;      // sekunder mellom hver skvett fra den samme hånden
const FALL = 7;
const MURK = [0.02, 0.2, 0.24];
const THICK = 0.13;      // så tett er vannet å se gjennom

const dropShader = {
  vertexShader: /* glsl */`
    attribute float size; attribute float life; varying float vLife;
    void main() {
      vLife = life;
      vec4 at = modelViewMatrix * vec4(position, 1.0);
      gl_Position = life > 0.0 ? projectionMatrix * at : vec4(0.0, 0.0, 9.0, 1.0);
      gl_PointSize = min(60.0, size * 900.0 / max(0.2, -at.z));
    }`,
  fragmentShader: /* glsl */`
    uniform float uLit; uniform vec3 uTint; varying float vLife;
    void main() {
      float r = length(gl_PointCoord - 0.5) * 2.0;
      gl_FragColor = vec4(uTint * uLit, (1.0 - smoothstep(0.4, 1.0, r)) * min(1.0, vLife * 2.5) * 0.85);
      #include <colorspace_fragment>
    }`,
};

const ringShader = {
  vertexShader: 'varying vec2 vAt; void main() { vAt = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */`
    uniform float uLit, uAge; varying vec2 vAt;
    void main() {
      float r = length(vAt);
      float wide = 0.15 + uAge * 0.8;
      float ring = smoothstep(0.1, 0.0, abs(r - wide)) + 0.5 * smoothstep(0.08, 0.0, abs(r - wide * 0.6));
      gl_FragColor = vec4(vec3(0.6, 0.8, 0.85) * uLit, ring * max(0.0, 1.0 - uAge) * smoothstep(0.0, 0.12, uAge) * 0.6);
      #include <colorspace_fragment>
    }`,
};

// Dråper som spruter og faller: vann, lys og gnister. Alle tegnes i én omgang.
export class Drops {
  constructor(scene, count, tint, { lit = { value: 0.4 }, size = 0.016 } = {}) {
    this.drops = Array.from({ length: count }, () => ({ at: new THREE.Vector3(), speed: new THREE.Vector3(), life: 0, floor: 0 }));
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    g.setAttribute('life', new THREE.BufferAttribute(new Float32Array(count), 1));
    g.setAttribute('size', new THREE.BufferAttribute(Float32Array.from({ length: count }, (_, i) => 0.004 + size * ((i * 0.618) % 1) ** 2), 1));
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({ ...dropShader, uniforms: { uLit: lit, uTint: { value: new THREE.Vector3(...tint) } }, transparent: true, depthWrite: false }));
    this.points.frustumCulled = false;
    this.points.visible = false;
    this.points.renderOrder = 5;
    scene.add(this.points);
    this.next = 0;
  }

  // aim(d, i) setter stedet og farten til én dråpe.
  burst(count, floor, aim) {
    for (let i = 0; i < count; i++) {
      const d = this.drops[this.next++ % this.drops.length];
      aim(d, i);
      d.life = 1;
      d.floor = floor;
    }
  }

  fly(delta) {
    const { position, life } = this.points.geometry.attributes;
    let any = false;
    this.drops.forEach((d, i) => {
      if (d.life > 0) {
        d.speed.y -= FALL * delta;
        d.at.addScaledVector(d.speed, delta);
        d.life = d.at.y < d.floor ? 0 : d.life - delta * 0.8;
        any = true;
      }
      position.setXYZ(i, d.at.x, d.at.y, d.at.z);
      life.setX(i, Math.max(0, d.life));
    });
    this.points.visible = any;
    if (any) position.needsUpdate = life.needsUpdate = true;
  }

  clear() { for (const d of this.drops) d.life = 0; }
}

export class Water {
  constructor(scene) {
    this.lit = { value: 0.4 };
    this.drops = new Drops(scene, DROPS, [0.7, 0.9, 0.95], { lit: this.lit });
    const flat = new THREE.PlaneGeometry(2.4, 2.4).rotateX(-Math.PI / 2);
    this.rings = Array.from({ length: 5 }, () => {
      const uniforms = { uLit: this.lit, uAge: { value: 1 } };
      return new THREE.Mesh(flat, new THREE.ShaderMaterial({ ...ringShader, uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    });
    for (const m of this.rings) { m.frustumCulled = false; m.visible = false; m.renderOrder = 5; }
    // Alt får vannets farge, også det som ikke bryr seg om tåka.
    this.veil = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 8), new THREE.MeshBasicMaterial({ color: 0x0b4a55, transparent: true, opacity: 0.28, side: THREE.BackSide, depthTest: false, depthWrite: false }));
    this.veil.renderOrder = 900;
    this.veil.visible = false;
    scene.add(this.veil, ...this.rings);
    this.fog = new THREE.Color();
    this.reset();
  }

  reset() {
    this.under = false;
    this.time = 0;       // sekunder siden du dukket, eller kom opp
    this.wading = null;  // vannet du sto i sist
    this.quiet = 0;
    this.tinted = false;
    this.veil.visible = false;
    this.drops.clear();
  }

  // Etter at du er flyttet: er du gått i vannet, dukket eller kommet opp?
  feel(delta, game) {
    const { head, bane, arms } = game;
    this.quiet -= delta;
    this.time += delta;
    const wading = bane.waterAt(Math.floor(head.x / CELL), Math.floor(head.z / CELL));
    const surface = (bane.groundAt?.(head.x, head.z) ?? 0) + SURFACE;
    const deep = wading > 1;
    const down = game.inVR ? arms.velocity.y : ((game.low - (this.low ?? game.low)) / delta);
    this.low = game.low;
    // Du treffer vannet når kroppen når flaten, ikke når du går ut over kanten.
    const wet = deep ? game.low + game.standing < surface + 0.5 : wading > 0;
    if (this.wading === null) this.wading = wet;
    if (wet && !this.wading) {
      const hard = THREE.MathUtils.clamp(-down / 4, deep ? 0.35 : 0.12, 1);
      this.splash(game, head.x + game.forward.x * 0.45, surface, head.z + game.forward.z * 0.45, hard);
      if (game.inVR) arms.velocity.multiplyScalar(0.5); // vannet tar imot deg
    }
    this.wading = wet;
    const under = deep && head.y < surface;
    if (under !== this.under) {
      this.under = under;
      this.time = 0;
      this.splash(game, head.x + game.forward.x * 0.5, surface, head.z + game.forward.z * 0.5, 0.3);
    }
    this.paddle(delta, game);
    this.fly(delta);
  }

  // Hendene mot vannflaten, også der det er så grunt at du går. Slår du, spruter det opp, og stryker du bortover, går skvetten den veien.
  paddle(delta, game) {
    if (!game.inVR || this.under || delta <= 0) return;
    for (const [side, h] of Object.entries(game.hands())) {
      const p = h.position;
      const was = (this.palms ??= {})[side];
      const now = this.palms[side] = { at: p.clone(), wait: Math.max(0, (was?.wait ?? 0) - delta) };
      if (!was || !game.bane.waterAt(Math.floor(p.x / CELL), Math.floor(p.z / CELL))) continue;
      const surface = (game.bane.groundAt?.(p.x, p.z) ?? 0) + SURFACE;
      const speed = p.clone().sub(was.at).divideScalar(delta);
      if (speed.length() > 25 || now.wait > 0) continue;
      const [low, high] = [Math.min(p.y, was.at.y), Math.max(p.y, was.at.y)];
      const through = low < surface && high >= surface && Math.abs(speed.y) > SLAP;
      const along = Math.hypot(speed.x, speed.z);
      if (!through && !(along > SKIM && Math.abs(p.y - surface) < NEAR)) continue;
      now.wait = AGAIN;
      const force = through ? Math.max(-speed.y, 0.6 * speed.y, 0.5 * along) : 0.6 * along;
      const hard = THREE.MathUtils.clamp(force / 7, 0.06, through ? 0.8 : 0.4);
      this.splash(game, p.x, surface, p.z, hard, { x: speed.x * 0.55, z: speed.z * 0.55 });
      game.shudder?.(0.15 + 0.5 * hard, 25 + 45 * hard, side);
    }
  }

  // hard går fra 0 til 1. way er farten vannet tar med seg bortover.
  splash(game, x, y, z, hard, push = null) {
    this.drops.burst(Math.round(12 + 110 * hard), y, (d) => {
      const way = Math.random() * Math.PI * 2;
      const out = (0.3 + Math.random()) * (0.4 + hard);
      d.at.set(x + Math.cos(way) * 0.25 * hard, y, z + Math.sin(way) * 0.25 * hard);
      d.speed.set(Math.cos(way) * out, (0.8 + Math.random() * 1.6) * (0.6 + hard), Math.sin(way) * out);
      if (push) { const share = 0.5 + 0.5 * Math.random(); d.speed.x += THREE.MathUtils.clamp(push.x, -4, 4) * share; d.speed.z += THREE.MathUtils.clamp(push.z, -4, 4) * share; }
    });
    const ring = this.rings.reduce((a, b) => (a.material.uniforms.uAge.value > b.material.uniforms.uAge.value ? a : b));
    ring.position.set(x, y + 0.015, z);
    ring.material.uniforms.uAge.value = 0;
    if (this.quiet > 0) return;
    this.quiet = 0.15;
    game.flat?.('plask', 0.25 + 0.75 * hard);
  }

  fly(delta) {
    this.drops.fly(delta);
    for (const r of this.rings) {
      const { uAge } = r.material.uniforms;
      uAge.value = Math.min(1, uAge.value + delta / 1.3);
      r.visible = uAge.value < 1;
    }
  }

  // Farge, tåke og dempet lyd under vann. Kalles etter at rommet har satt sin egen tåke.
  tint(game) {
    const night = game.world.night ?? 1;
    this.lit.value = 0.9 - 0.55 * night;
    const wet = this.under && !game.light;
    this.veil.visible = this.under && !game.trip;
    this.veil.position.copy(game.head);
    this.veil.material.color.setHex(game.world.murk?.veil ?? 0x0b4a55);
    shared.uDeep.value = wet && game.world.murk ? 1 : 0;
    if (wet !== this.tinted) {
      if (wet) this.fog.copy(shared.uFogColour.value);
      else shared.uFogColour.value.copy(this.fog);
      this.tinted = wet;
    }
    if (wet) {
      const { colour = MURK, thick = THICK } = game.world.murk ?? {};
      shared.uFogColour.value.setRGB(...colour, THREE.LinearSRGBColorSpace);
      shared.uFog.value = Math.max(shared.uFog.value, thick);
    }
    this.muffle(game.sound, this.under);
  }

  muffle(sound, under) {
    if (!sound?.master) return;
    const { context } = sound;
    if (this.sound !== sound) {
      this.sound = sound;
      this.filter = new BiquadFilterNode(context, { type: 'lowpass', frequency: 20000 });
      sound.master.disconnect();
      sound.master.connect(this.filter).connect(sound.out);
      this.dull = false;
    }
    if (under === this.dull) return;
    this.dull = under;
    this.filter.frequency.setTargetAtTime(under ? 420 : 20000, context.currentTime, 0.05);
  }
}
