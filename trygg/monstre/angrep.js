// Hvordan hvert slag angriper. Bevegelsene ligger i figurer/angrep.glb og angrep-sag.glb, laget i verktoy/lag_angrep.py.
// Alle varsler først. Så låser de retningen, og da kan du komme deg unna før slaget treffer.
import * as THREE from 'three';
import * as look from '../verden/flater.js';

const FPS = 24;
export const LOCK = 0.5; // sekunder fra retningen er låst til slaget treffer

// hits er bildene i bevegelsen der slaget treffer, og wind er sekundene fram til det første av dem.
// from er hvor nær det må være for å begynne, og reach hvor langt slaget når, i meter for en figur i vanlig størrelse.
// Treffer enten i en vifte (arc, radianer til hver side) eller i en rett stripe (wide, meter til hver side).
// dash er et kast framover, der hele kroppen treffer. ring er en bølge langs bakken.
// heavy er de tunge slagene, som kan gjøres ustoppelige med pace.steady.
export const ATTACKS = {
  vanlig: { clip: 'Grip', hits: [28], end: 48, wind: 1.25, from: 1.1, reach: 1.3, arc: 0.7, tell: 'sug' },
  liten: { clip: 'Sprang', hits: [26], end: 54, wind: 1.2, from: 2.6, dash: { far: 2.7, time: 0.28 }, wide: 0.5, tell: 'knurr' },
  kryper: { clip: 'Pil', hits: [28], end: 50, wind: 1.35, from: 2.7, dash: { far: 2.9, time: 0.26 }, wide: 0.5, weave: 0.45, tell: 'knurr' },
  stor: { clip: 'Klor', hits: [31, 43], end: 64, wind: 1.35, from: 1.3, reach: 1.45, arc: 0.85, step: 0.35, heavy: true, tell: 'sug' },
  sag: { clip: 'Sveip', hits: [36], end: 64, wind: 1.45, from: 1.45, reach: 1.7, arc: 1.3, heavy: true, tell: 'sag' },
  kriger: { clip: 'Stikk', hits: [30], end: 56, wind: 1.3, from: 1.4, reach: 2.0, wide: 0.38, heavy: true, tell: 'sug' },
  hornet: { clip: 'Stang', hits: [36], end: 40, wind: 1.6, from: 3.6, charge: { far: 5.5, speed: 5 }, wide: 0.55, heavy: true, tell: 'negler' },
  kjempe: { clip: 'Smell', hits: [40], end: 72, wind: 1.75, from: 1.0, ring: { ahead: 0.92, far: 1.2, speed: 4.2 }, heavy: true, tell: 'uhyre' },
};
export const attackOf = (m) => ATTACKS[m.kind.figure ?? m.name] ?? ATTACKS.vanlig;

const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));

// Ett angrep, fra varselet til det har hentet seg inn.
export class Attack {
  constructor(m, windup = 1) {
    this.m = m;
    this.how = attackOf(m);
    this.size = m.kind.size;
    this.time = 0;
    this.wind = this.how.wind * windup;
    this.done = 0;      // hvor mange av slagene som er slått
    this.locked = false;
    this.gone = 0;      // hvor langt det har kastet seg
    const { clip, hits } = this.how;
    this.clip = m.figure.actions[clip] ? clip : 'Angrep';
    this.pace = this.clip === clip ? hits[0] / FPS / this.wind : 0.39;
  }

  // Svarer med 'treff' når det har tatt deg, 'ferdig' når det er over, og ellers ingenting.
  update(delta, player, crowd) {
    const { m, how, size } = this;
    const { hunter } = m;
    this.time += delta;
    const left = this.wind - this.time;
    if (!this.locked) {
      // Følger etter deg med blikket, men ikke fortere enn at du rekker å løpe rundt det.
      const turn = wrap(Math.atan2(player.x - hunter.x, player.z - hunter.z) - hunter.turn);
      hunter.turn += Math.max(-3 * delta, Math.min(3 * delta, turn));
      if (how.weave) this.slide(Math.cos(hunter.turn) * how.weave * Math.cos(this.time * 9) * delta * 4, -Math.sin(hunter.turn) * how.weave * Math.cos(this.time * 9) * delta * 4);
      if (left <= LOCK) { this.locked = true; this.lockedAt = { x: hunter.x, z: hunter.z }; }
    }
    m.tell = this.done ? 0 : this.locked ? 1 : 0.35 * this.time / this.wind;
    if (this.spent) return this.time > this.over ? 'ferdig' : null;
    if (how.dash && this.done === 0 && left <= how.dash.time) return this.lunge((how.dash.far * size / how.dash.time) * delta, how.dash.far * size, player, left <= 0);
    if (how.charge && left <= 0) return this.lunge(how.charge.speed * delta, how.charge.far, player, this.gone >= how.charge.far);
    if (how.ring && this.wave !== undefined) {
      this.wave = Math.min(how.ring.far * size, this.wave + how.ring.speed * size * delta);
      const away = Math.hypot(player.x - this.at.x, player.z - this.at.z);
      if (!player.lifted && away < this.wave && away > this.wave - 0.9 && this.wave < how.ring.far * size && !this.shielded(player)) return 'treff';
    }
    const next = how.hits[this.done];
    if (next !== undefined && this.time >= this.wind + ((next - how.hits[0]) / FPS)) {
      this.done++;
      m.voice.once(how.ring ? 'nedslag' : 'sving', how.ring ? 1 : 0.8, undefined, how.ring ? 0.7 : 0.8);
      if (how.ring) {
        this.at = this.ahead(how.ring.ahead * size);
        this.wave = 0;
        crowd.slam(this.at, how.ring.far * size, how.ring.speed * size);
      } else if (this.covers(player)) return 'treff';
      // Før neste klo snur det seg litt etter deg og tar et skritt.
      if (how.hits[this.done]) {
        const turn = wrap(Math.atan2(player.x - hunter.x, player.z - hunter.z) - hunter.turn);
        hunter.turn += Math.max(-0.5, Math.min(0.5, turn));
        this.slide(Math.sin(hunter.turn) * how.step, Math.cos(hunter.turn) * how.step);
      }
    }
    return this.time > this.wind + (how.end - how.hits[0]) / FPS ? 'ferdig' : null;
  }

  // Hvor langt fram og til siden for det du er.
  seen(player) {
    const { x, z, turn } = this.m.hunter;
    const [dx, dz] = [player.x - x, player.z - z];
    return { ahead: dx * Math.sin(turn) + dz * Math.cos(turn), side: dx * Math.cos(turn) - dz * Math.sin(turn), away: Math.hypot(dx, dz) };
  }

  shielded(player) { return player.sheltered || this.m.hunter.bane.wallsBetween(this.m.hunter.x, this.m.hunter.z, player.x, player.z) > 0; }

  covers(player) {
    const { how, size } = this;
    const { ahead, side, away } = this.seen(player);
    if (this.shielded(player)) return false;
    if (how.arc) return away < how.reach * size && (away < 0.35 || Math.abs(Math.atan2(side, ahead)) < how.arc);
    return ahead > -0.2 && ahead < how.reach * size && Math.abs(side) < how.wide * size;
  }

  ahead(far) {
    const { x, z, turn } = this.m.hunter;
    return { x: x + Math.sin(turn) * far, z: z + Math.cos(turn) * far };
  }

  // Flytter seg dit hvis det er plass. Svarer nei når det står en vegg der.
  slide(dx, dz) {
    const { hunter } = this.m;
    if (!hunter.clear(hunter.x + dx, hunter.z + dz)) return false;
    hunter.x += dx;
    hunter.z += dz;
    return true;
  }

  // Etter å ha løpt blir det stående og ta seg inn igjen, og da får du tid til å slå.
  breathe(seconds) {
    this.spent = true;
    this.done = 1;
    this.clip = 'Stå';
    this.pace = 0.4;
    this.over = this.time + seconds;
  }

  // Kaster seg rett fram. Hele kroppen treffer, til det er framme.
  lunge(step, far, player, last) {
    const { m, how, size } = this;
    const { hunter } = m;
    if (!this.gone) m.voice.once(how.charge ? 'hyl2' : 'sving', 0.8);
    const go = Math.min(step, Math.max(0, far - this.gone));
    this.gone += step;
    if (how.charge) { this.clip = 'Løp'; this.pace = 1.7; }
    const free = go <= 0 || this.slide(Math.sin(hunter.turn) * go, Math.cos(hunter.turn) * go);
    const { ahead, side } = this.seen(player);
    if (ahead > -0.3 && ahead < 0.55 * size && Math.abs(side) < how.wide * size && !this.shielded(player)) return 'treff';
    if (!free && how.charge) {
      m.voice.once('dunk', 1, undefined, 0.7);
      this.breathe(1.5); // rett i veggen
    } else if (last && how.charge) this.breathe(1.2);
    else if (last || !free) this.done = 1;
    return null;
  }
}

// Bølgen som går langs bakken når den største slår nevene ned.
export class Shock {
  constructor(scene) {
    this.scene = scene;
    this.mesh = new THREE.Mesh(new THREE.RingGeometry(0.02, 1, 48, 6).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      uniforms: { ...look.shared, uFar: { value: 0 }, uFade: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: /* glsl */`
        varying vec3 vWorld; varying vec2 vAt; uniform float uFar;
        void main() {
          vAt = position.xz;
          float r = length(vAt);
          vec3 p = position + vec3(0.0, (0.03 + 0.22 * smoothstep(0.7, 0.93, r) * smoothstep(1.0, 0.95, r)) / max(uFar, 0.05), 0.0);
          vWorld = (modelMatrix * vec4(p, 1.0)).xyz;
          gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
        }`,
      fragmentShader: /* glsl */`
        uniform sampler2D uNoise; uniform float uFade, uFar; varying vec3 vWorld; varying vec2 vAt;
        ${look.FINISH}
        void main() {
          float r = length(vAt);
          float rough = texture2D(uNoise, vWorld.xz * 0.55).r * 0.7 + texture2D(uNoise, vWorld.xz * 1.9).g * 0.5;
          float crest = smoothstep(0.62, 0.94, r) * smoothstep(1.0, 0.96, r);
          float crack = smoothstep(0.05, 0.0, abs(sin(atan(vAt.y, vAt.x) * 5.5 + rough * 4.0)) * 0.35) * smoothstep(1.0, 0.7, r) * 0.6;
          vec3 c = mix(vec3(0.34, 0.28, 0.2), vec3(0.9, 0.5, 0.2), crest * rough);
          gl_FragColor = vec4(finish(c), (crest * (0.45 + rough) + crack) * uFade);
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  start(at, floor, far, speed) {
    Object.assign(this, { far, speed, now: 0.05 });
    this.mesh.position.set(at.x, floor, at.z);
    this.mesh.visible = true;
  }

  update(delta) {
    if (!this.mesh.visible) return;
    this.now += delta * this.speed;
    const { uFar, uFade } = this.mesh.material.uniforms;
    const wide = Math.min(this.far, this.now);
    uFar.value = wide;
    uFade.value = 1 - Math.max(0, (this.now - this.far) / (this.speed * 0.35));
    this.mesh.scale.setScalar(wide);
    if (uFade.value <= 0) this.mesh.visible = false;
  }

  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
