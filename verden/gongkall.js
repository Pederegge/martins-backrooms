// Det som skjer når noen slår på den store gongen på toppen: slaget ruller ut over skogen som en ring av lys, så blir alt helt stille (i historien er det bare musikken til UFO-en igjen),
// og så svarer noe langt borte bak fjellet med den samme tonen. Etterpå er det bare å la UFO-en komme.
import * as THREE from 'three';
import { FilmSound } from './filmspraak.js';
import { GLOWING } from './kosmos.js';
import { streaks } from './striper.js';

const HUSHED = 3.4;                       // sekunder etter slaget: gongen stopper brått, og vinden, fuglene og musikken er borte
const REPLY = 5.6;                        // da kommer svaret
export const ANSWERED = 9;                // og da kan den som svarte, komme
const [ROLLS, REACH] = [3.2, 190];        // ringen: sekunder og meter
const THERE = new THREE.Vector3(-70, 62, -620); // der svaret kommer fra, sett fra gongen. UFO-en kommer den samme veien
const smooth = THREE.MathUtils.smoothstep;

export class GongCall {
  // at er midten av gongen, i verden. canopy er høyden på løvet, der ringen ruller ut.
  constructor(game, group, at, canopy = at.y - 2.5) {
    Object.assign(this, { game, time: null, canopy, spot: new THREE.Vector3().copy(at) });
    this.group = new THREE.Group();
    group.add(this.group);
    this.audio = new FilmSound(game.sound);
    this.uniforms = { uMuch: { value: 0 } };
    // Ringen er en lav vegg av lys, så den synes også når du ser bortover løvet.
    this.ring = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 96, 1, true).translate(0, 0.5, 0), new THREE.ShaderMaterial({
      uniforms: this.uniforms, ...GLOWING, side: THREE.DoubleSide,
      vertexShader: 'varying float vUp, vFar; void main() { vUp = uv.y; vec4 p = modelViewMatrix * vec4(position, 1.0); vFar = length(p.xyz); gl_Position = projectionMatrix * p; }',
      fragmentShader: `uniform float uMuch; varying float vUp, vFar; void main() {
        float line = exp(-vUp * 11.0) + 0.3 * (1.0 - vUp) * (1.0 - vUp);
        gl_FragColor = vec4(vec3(1.0, 0.62, 0.24) * line * uMuch * smoothstep(0.4, 3.0, vFar), 1.0);
        #include <colorspace_fragment>
      }`,
    }));
    this.answer = { value: 0 };
    this.light = streaks([{ at: [0, 0, 0], size: [0.55, 0.02], tint: [0.2, 0.9, 0.62], pull: 420 }, { at: [0, 0, 0], size: [120, 120], tint: [0.05, 0.3, 0.19], pull: 420, round: true }], { uniforms: { uAnswer: this.answer }, level: 'uniform float uAnswer; float level(vec3 at, float kind) { return uAnswer; }' });
    this.group.add(this.ring, this.light);
    for (const [i, m] of this.group.children.entries()) { m.frustumCulled = false; m.renderOrder = 7 + i; m.visible = false; }
    this.group.position.copy(this.spot);
  }

  get on() { return this.time !== null; }

  // Sant når svaret har klunget ut.
  get answered() { return this.time !== null && this.time >= ANSWERED; }

  // Slaget. much går fra 0 til 1. Er scored sann, har scenen sin egen musikk hele veien, og da er det bare skogen som blir stille.
  strike(much = 1, scored = false) {
    const { game, audio } = this;
    this.ringing?.stop();
    this.time = 0;
    this.scored = scored;
    this.ringing = audio.gong(0.7 + 0.3 * much);
    if (!scored) audio.mute('music', 0.05);
    for (const side of ['L', 'R']) game.shudder?.(1, 420, side);
  }

  // Kalles i hvert bilde til UFO-en er på vei.
  update(delta) {
    if (this.time === null) return;
    const { game, audio, uniforms, ring, light, spot } = this;
    const before = this.time;
    const t = this.time += delta;
    const now = (when) => before <= when && t > when;
    const far = Math.min(1, t / ROLLS);
    ring.visible = far < 1;
    const wide = 1.2 + REACH * far ** 1.25;
    ring.scale.set(wide, 0.8 + 7 * far, wide);
    ring.position.y = (this.canopy - spot.y) * smooth(far, 0, 0.08);
    uniforms.uMuch.value = 0.9 * (1 - far) ** 0.9;
    if (now(HUSHED)) { this.ringing.stop(); audio.mute(this.scored ? 'room' : true, 0.03); }
    if (now(REPLY)) { audio.gong(0.8, { far: true }); game.shudder?.(0.25, 900); }
    if (now(ANSWERED)) audio.mute(false);
    const s = t - REPLY;
    this.answer.value = s > 0 ? smooth(s, 0, 0.9) * (1 - smooth(s, 1.8, 3.4)) : 0;
    light.visible = this.answer.value > 0;
    light.position.copy(THERE);
    audio.update(delta, { rise: t < ANSWERED ? 0.35 * smooth(t, REPLY + 1.2, ANSWERED) : 0 });
  }

  dispose() {
    this.audio.dispose();
    this.group.removeFromParent();
    this.group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
  }
}
