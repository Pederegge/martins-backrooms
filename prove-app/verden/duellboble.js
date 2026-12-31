// Boblen rundt hver ape i Gun Ape PvP. Den tåler noen treff, sprekker så alle ser og hører det, og kommer tilbake når apen har vært i fred en stund.
// Hvor mye den tåler, bestemmes i duellregler.js. Her blir den bare vist. Din egen ser du på viseren over pistolen.
import * as THREE from 'three';

const POP = 0.35;    // sekunder den bruker på å sprekke
const BEATS = 0.95;  // sekunder mellom hjerteslagene mens din er borte

const ball = new THREE.SphereGeometry(1, 28, 18);
const skin = (colour) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  uniforms: { uColour: { value: new THREE.Color(colour) }, uMuch: { value: 1 }, uHit: { value: 0 }, uPop: { value: 0 }, uTime: { value: 0 } },
  vertexShader: `varying vec3 vN, vV, vAt;
    void main() { vAt = position; vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -p.xyz; gl_Position = projectionMatrix * p; }`,
  // Kanten er tydelig, og midten er nesten borte, så du ser apen. Jo mindre den har igjen, jo flere sprekker.
  fragmentShader: `uniform vec3 uColour; uniform float uMuch, uHit, uPop, uTime; varying vec3 vN, vV, vAt;
    void main() {
      float rim = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.2);
      vec3 q = vAt * 7.0;
      float line = abs(sin(q.x + 1.7 * sin(q.y * 1.3)) * sin(q.y * 1.1 + 1.9 * sin(q.z)) + 0.35 * sin(q.z * 1.7 + q.x));
      float crack = smoothstep(0.09, 0.0, line) * smoothstep(1.0, 0.3, uMuch);
      float a = (0.95 * rim + 0.6 * crack + uHit * (0.25 + 0.6 * rim)) * (1.0 - uPop);
      gl_FragColor = vec4(mix(uColour, vec3(1.0), 0.06 + 0.55 * max(uHit, 0.5 * crack)), min(0.9, a));
      #include <colorspace_fragment>
    }`,
});

export class Bubbles {
  constructor(range) { Object.assign(this, { range, list: new Map(), was: null, beat: 0 }); }

  update(delta) {
    const { range } = this;
    const { match, fighters, law } = range;
    const { holds } = law.bubble;
    const here = new Set();
    for (const f of fighters) {
      if (f.id === 'you') continue;
      here.add(f.id);
      let b = this.list.get(f.id);
      const { tone } = f.bot ?? f.pal;
      if (b && b.tone !== tone) { this.drop(b); this.list.delete(f.id); b = null; } // den byttet lag
      if (!b) {
        const mesh = new THREE.Mesh(ball, skin(tone));
        mesh.renderOrder = 6;
        range.group.add(mesh);
        this.list.set(f.id, b = { mesh, tone, had: holds, pop: 1, hit: 0, grow: 1 });
      }
      this.show(b, f, match.get(f.id)?.bubble ?? 0, holds, delta);
    }
    for (const [id, b] of this.list) if (!here.has(id)) { this.drop(b); this.list.delete(id); }
    this.mine(delta, holds);
  }

  show(b, f, has, holds, delta) {
    const { game, match } = this.range;
    const { mesh, had } = b;
    const { uMuch, uHit, uPop } = mesh.material.uniforms;
    const at = f.chest;
    if (match.state === 'runde' && has < had) {
      b.hit = 1;
      if (has <= 0) {
        b.pop = 0;
        game.spark(at, 34);
        game.sound.from('lampeknus', at.toArray(), { level: 1.3, rate: 1.15, reach: 12 });
      } else game.sound.from('metall', at.toArray(), { level: 0.45, rate: 2, reach: 7 });
    }
    if (had <= 0 && has > 0) { b.grow = 0; if (match.state === 'runde' && !f.safe) game.sound.from('energi', at.toArray(), { level: 0.6, rate: 1.4, reach: 7 }); }
    b.had = has;
    b.hit = Math.max(0, b.hit - delta * 5);
    b.pop = Math.min(1, b.pop + delta / POP);
    b.grow = Math.min(1, b.grow + delta * 3);
    const gone = has <= 0;
    mesh.visible = !(gone && b.pop >= 1) && match.state === 'runde' && !(f.down && b.pop >= 1) && (f.bot ? f.bot.shape > 0.5 : true);
    if (!mesh.visible) return;
    // Rett etter at apen er kommet inn, er den urørlig, og da blinker boblen.
    uMuch.value = gone ? 0 : has / holds;
    uHit.value = Math.max(b.hit, f.safe ? 0.3 + 0.3 * Math.sin(performance.now() / 70) : 0);
    uPop.value = gone ? b.pop : 0;
    const big = (gone ? 1 + 0.45 * b.pop : 0.6 + 0.4 * b.grow) * (1 + 0.05 * b.hit);
    const high = (f.top - f.low) / 2;
    mesh.position.set(f.at.x, f.low + high, f.at.z);
    mesh.scale.set(high * 0.86, high * 1.16, high * 0.86).multiplyScalar(big);
  }

  // Din egen: du hører at den sprekker, hjertet slår til den er tilbake, og du hører at den kommer.
  mine(delta, holds) {
    const { game, me, playing } = this.range;
    const had = this.was;
    this.was = playing ? me.bubble : null;
    if (!playing || had === null) return;
    if (had > 0 && me.bubble <= 0) {
      game.sound.from('lampeknus', game.head.toArray(), { level: 1 });
      game.shudder(1, 260);
      this.beat = BEATS;
    }
    if (had < holds && me.bubble >= holds) game.sound.from('energi', game.head.toArray(), { level: 0.7, rate: 1.4 });
    if (me.bubble <= 0 && (this.beat -= delta) < 0) { this.beat = BEATS; game.sound.from('hjerte', game.head.toArray(), { level: 0.8 }); }
  }

  drop({ mesh }) { mesh.removeFromParent(); mesh.material.dispose(); }

  dispose() { for (const b of this.list.values()) this.drop(b); this.list.clear(); }
}
