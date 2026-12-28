// Lobbyen den aller første gangen. Lampene er nesten av, tavlene og TV-en er mørke, og musikken er lav.
// Bare veien ut til historien lyser, se startvei.js. Ingenting er låst: går du bort til en ting, våkner den.
// Når du er kommet til den andre banen, er dette borte for godt. Se isNew i lagret.js.
import * as THREE from 'three';

const POWER = 0.16;          // så mye av lampene er igjen
const ASLEEP = 0.1;          // og så mye av tavlene
const [NEAR, FAR] = [0.9, 2.3]; // så nær en ting må du være for at den skal lyse helt, og så langt unna sover den
const WIDE = 2;              // det som er større enn dette, er selve rommet, og våkner ikke
const QUIET = 0.22;
const SCREEN = { power: 0.42, asleep: 0.4 }; // en skjerm er mindre og mørkere enn brillene, så der må det være lysere

export class Dusk {
  constructor(quest) {
    const { lobby } = quest;
    Object.assign(this, { quest, game: quest.game, lobby, dark: 1, look: 0, shows: null, seen: new Set(), items: [], roots: [lobby.group] });
    this.collect();
  }

  // Musikken er lav så lenge det er mørkt.
  get quiet() { return QUIET; }

  // Finner alt som lyser av seg selv, og hvor det henger. Noe kommer først når fila er lastet, så den leter flere ganger.
  collect() {
    const { lobby, quest, seen, items } = this;
    for (const root of this.roots) {
      root.updateWorldMatrix(true, true);
      root.traverse((o) => {
        if (!o.isMesh || o === lobby.mirror.mesh || o === lobby.signs?.mesh) return;
        for (let p = o; p; p = p.parent) if (p === lobby.gate || p === quest.gates?.group) return; // portalene demper seg selv
        for (const m of [o.material].flat()) {
          if (seen.has(m)) continue;
          seen.add(m);
          const light = m.uniforms?.uLight?.value ?? m.color;
          if (!light) continue;
          if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
          const ball = o.geometry.boundingSphere.clone().applyMatrix4(o.matrixWorld);
          items.push({ light, was: light.clone(), at: ball.center, wide: ball.radius, level: 1 });
        }
      });
    }
  }

  update(delta) {
    const { game, lobby } = this;
    const { head } = game;
    const inside = lobby.where() === 'lobby';
    const { power, asleep } = game.inVR ? { power: POWER, asleep: ASLEEP } : SCREEN;
    this.dark += ((inside ? 1 : 0) - this.dark) * Math.min(1, delta * 2.5);
    if (inside) game.world.setPower?.(1 - (1 - power) * this.dark); // ute i gangene styrer uhygge.js lyset
    this.look -= delta;
    if (this.look < 0) { this.look = 1; this.collect(); }
    for (const item of this.items) {
      const near = ({ x, z }) => Math.max(0, Math.hypot(item.at.x - x, item.at.z - z) - item.wide * 0.6);
      const far = Math.min(near(head), this.shows ? near(this.shows) : Infinity); // det Mango viser deg, våkner også
      const goal = item.wide > WIDE ? asleep * 2 : asleep + (1 - asleep) * (1 - THREE.MathUtils.smoothstep(far, NEAR, FAR));
      item.level += (goal - item.level) * Math.min(1, delta * 4);
      item.light.copy(item.was).multiplyScalar(item.level);
    }
  }

  dispose() {
    for (const { light, was } of this.items) light.copy(was);
    this.game.world?.setPower?.(1);
  }
}
