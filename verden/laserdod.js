// En laser tar deg. Støtet slår gjennom kroppen, og så brenner bildet opp nedenfra med glødende kant til alt er svart. Ingen monster, for det er laseren som tok deg (Peder 31.12.2026).
// Hodet ditt flyttes aldri, og ingenting blinker. Kall laserDeath(game, from) der from er stedet strålen traff. Alle laserne kan bruke den, også de som beveger seg.
import * as THREE from 'three';

const [HOLDS, BURNS, OVER] = [0.4, 1.9, 2.05]; // sekunder støtet varer før det tar fyr, når alt er brent, og når du faller ut i mørket

export function laserDeath(game, from, why = 'The laser got you!') {
  if (game.zap || game.trip || game.scare || game.light || game.quest?.finale) return false;
  game.zap = new LaserDeath(game, from, why);
  return true;
}

export class LaserDeath {
  constructor(game, from, why) {
    Object.assign(this, { game, why, time: 0, beats: 0 });
    this.skin = new THREE.ShaderMaterial({
      uniforms: { uZap: { value: 0 }, uBurn: { value: 0 }, uTime: { value: 0 } },
      vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */`
        uniform float uZap, uBurn, uTime; varying vec3 vDir;
        float rand(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); }
        float cloud(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(rand(i), rand(i + vec2(1, 0)), f.x), mix(rand(i + vec2(0, 1)), rand(i + 1.0), f.x), f.y); }
        void main() {
          vec3 d = normalize(vDir);
          vec2 at = vec2(atan(d.x, -d.z), d.y);
          float grain = cloud(at * 4.0) * 0.55 + cloud(at * 11.0 + 7.0) * 0.3 + cloud(at * 31.0) * 0.15;
          // Papir som brenner: det svarte kryper oppover, med en smal, hvit kant og rød glød foran.
          float edge = (d.y * 0.5 + 0.5) * 0.75 + grain * 0.5 - uBurn * 1.5 + 0.12;
          float gone = 1.0 - smoothstep(-0.012, 0.0, edge);
          float ember = exp(-max(edge, 0.0) * 42.0), heat = exp(-max(edge, 0.0) * 9.0);
          // Elektrisitet som kryper inn fra kantene av synsfeltet.
          float side = 1.0 - max(-d.z, 0.0);
          float path = abs(cloud(at * vec2(5.0, 5.0) + vec2(uTime * 1.6, -uTime)) - 0.5) + 0.35 * abs(cloud(at * 17.0 - uTime * 2.0) - 0.5);
          float arc = exp(-path * 38.0) * smoothstep(0.05, 0.42, side) * uZap;
          float red = uZap * (0.10 + 0.55 * smoothstep(0.08, 0.6, side));
          float lit = step(0.001, uBurn);
          vec3 glow = vec3(1.0, 0.10, 0.07) * red + vec3(1.0, 0.62, 0.55) * arc + lit * (vec3(1.0, 0.22, 0.03) * heat * 0.75 + vec3(1.0, 0.8, 0.45) * ember);
          float cover = clamp(red + arc + lit * (heat * 0.65 + ember), 0.0, 1.0);
          gl_FragColor = vec4(mix(glow / max(cover, 0.001), vec3(0.0), gone * lit), max(cover, gone * lit));
        }`,
      side: THREE.BackSide, transparent: true, depthTest: false, depthWrite: false,
    });
    this.veil = new THREE.Mesh(new THREE.SphereGeometry(0.4, 32, 20), this.skin);
    this.veil.renderOrder = 999;
    this.veil.frustumCulled = false;
    game.camera.add(this.veil);
    game.stuck = true;
    game.arms?.letGo?.();
    game.noteLeft = 0;
    const at = from?.toArray ? from.toArray() : [from?.x ?? game.head.x, from?.y ?? 0.6, from?.z ?? game.head.z];
    game.sound.from('stot', at, { level: 1.8, rate: 0.9, reach: 9 });
    game.sound.once('sjimp-skrik');
    game.shudder?.(1, 420);
    game.spark?.(new THREE.Vector3(...at), 40);
  }

  // Kalles hvert bilde fra oppdraget. Svarer sant når den er ferdig.
  update(delta) {
    const { game, skin: { uniforms: u } } = this;
    const t = this.time += delta;
    const { smoothstep: smooth } = THREE.MathUtils;
    u.uTime.value = t;
    u.uZap.value = smooth(t, 0, 0.08) * (1 - 0.85 * smooth(t, HOLDS, BURNS));
    u.uBurn.value = THREE.MathUtils.clamp((t - HOLDS) / (BURNS - HOLDS), 0, 1);
    if (!this.left) {
      game.stuck = true;
      if (t > HOLDS + this.beats * 0.22 && this.beats < 4) { game.shudder?.(0.7 - 0.14 * this.beats, 90); this.beats++; }
      if (t > HOLDS && !this.fried) { this.fried = true; game.sound.once('feltav'); }
      if (t < OVER) return false;
      this.left = true;
      game.stuck = false;
      game.startTrip('hull', game.bane.start(), this.why);
      return false;
    }
    if (game.trip && !game.trip.moved) return false;
    this.dispose();
    return true;
  }

  dispose() {
    if (!this.left) this.game.stuck = false;
    this.veil.removeFromParent();
    this.veil.geometry.dispose();
    this.skin.dispose();
    if (this.game.zap === this) this.game.zap = null;
  }
}
