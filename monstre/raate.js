// Bamsen har to utgaver i samme fil: den snille, og den samme når den har råtnet.
// Råten kryper oppover fra føttene i ujevne flekker. Det den har nådd, bytter utgave.
import * as THREE from 'three';

const [FRESH, ROTTEN] = [new Set(['Kropp', 'Øyne']), new Set(['Råtten', 'RåttenØyne'])];
const TURNS = 2.2; // radianer i sekundet nøkkelen på ryggen går rundt

const HEAD = '#include <common>\nuniform float uRot;\n';
const FRONT = `#include <alphatest_fragment>
        float patchy = 0.6 * texture2D(uNoise, vSpot.xy * 1.7 + vSpot.z * vec2(1.1, 0.8)).r + 0.4 * texture2D(uNoise, vSpot.zy * 4.6 - vSpot.x * vec2(2.7, 3.1)).g;
        float gone = uRot * 1.5 - 0.1 - (0.75 * vSpot.y + 0.6 * patchy);`;

function fresh(shader) {
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', HEAD)
    // Rett foran råten blir pelsen brun og våt.
    .replace('#include <alphatest_fragment>', `${FRONT}\nif (gone > 0.0) discard;\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.035, 0.02), smoothstep(-0.16, -0.01, gone));`);
}
function rotten(shader) {
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', HEAD).replace('#include <alphatest_fragment>', `${FRONT}\nif (gone <= 0.0) discard;`)
    // Bare det helt hvite lyser: øynene langt inne.
    .replace('+ sheen + uGlow', `+ sheen
        #ifdef USE_COLOR
          + uGlow * step(0.97, min(vColor.r, min(vColor.g, vColor.b)))
        #endif
        `);
}

// Hva materialet til en del trenger, eller null hvis delen ikke kan råtne.
export const rotOf = (name) => (ROTTEN.has(name) ? rotten : FRESH.has(name) ? fresh : null);

export class Rot {
  // Svarer null for figurer som bare har én utgave.
  static of(figure) { return figure.meshes.some((m) => m.name === 'Råtten') ? new Rot(figure) : null; }

  constructor(figure) {
    this.figure = figure;
    this.fresh = figure.meshes.filter((m) => FRESH.has(m.name));
    this.gone = figure.meshes.filter((m) => ROTTEN.has(m.name));
    this.key = figure.bones.Nøkkel;
    this.wound = 0;
    this.set(0);
  }

  // Hvor råtten den er, fra 0 til 1.
  set(value) {
    this.value = this.goal = value;
    this.wait = 0;
    this.show();
  }

  // Den begynner etter en stund, og bruker så lang tid på det.
  turn({ goal = 1, wait = 0, long = 3 } = {}) { Object.assign(this, { goal, wait, pace: 1 / long }); }

  update(delta) {
    this.wait -= delta;
    if (this.value !== this.goal && this.wait <= 0) {
      const step = this.pace * delta;
      this.value += THREE.MathUtils.clamp(this.goal - this.value, -step, step);
      this.show();
    }
    if (!this.key) return;
    // Nøkkelen går rundt så lenge den er snill, og stopper når den råtner.
    this.wound += delta * TURNS * Math.max(0, 1 - this.value * 1.4);
    this.key.rotateY(this.wound);
  }

  show() {
    this.figure.uniforms.uRot.value = this.value;
    for (const m of this.fresh) m.visible = this.value < 1;
    for (const m of this.gone) m.visible = this.value > 0;
  }
}
