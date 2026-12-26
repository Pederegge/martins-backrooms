// Lobbyen den aller første gangen. Lampene er nesten av, tavlene og TV-en er mørke, og musikken er lav.
// Bare døra til historien lyser, og vennene roper der ute. Ingenting er låst: går du bort til en ting, våkner den.
// Når du er kommet til den andre banen, er dette borte for godt. Se isNew i lagret.js.
import * as THREE from 'three';
import { pool, rays, shineAround, specks } from './portaler.js';

const POWER = 0.16;          // så mye av lampene er igjen
const ASLEEP = 0.1;          // og så mye av tavlene
const [NEAR, FAR] = [0.9, 2.3]; // så nær en ting må du være for at den skal lyse helt, og så langt unna sover den
const WIDE = 2;              // det som er større enn dette, er selve rommet, og våkner ikke
const EVERY = [5, 8];        // sekunder mellom ropene
const OUT = 4.5;             // så langt utenfor døra roper de, i meter
const QUIET = 0.22;

export class Dusk {
  constructor(quest) {
    const { lobby, menu, best } = quest;
    Object.assign(this, { quest, game: quest.game, lobby, dark: 1, wait: 2.5, look: 0, seen: new Set(), items: [], roots: [lobby.group, menu?.mesh, best?.mesh].filter(Boolean) });
    this.collect();
    // Døra: et varmt skinn på gulvet og i lufta, som fra en portal.
    const at = lobby.gate.localToWorld(new THREE.Vector3(0, 1.15, 0.25));
    this.out = lobby.gate.localToWorld(new THREE.Vector3(0, 1.4, -OUT)).toArray();
    this.shine = shineAround([at.x, at.y, at.z, 0.3], 0.02, [0.85, 0.62, 0.26], { rays: rays(), pool: pool(), specks: specks() });
    quest.group.add(this.shine);
  }

  // Musikken er lav så lenge det er mørkt.
  get quiet() { return QUIET; }

  // Finner alt som lyser av seg selv, og hvor det henger. Noe kommer først når fila er lastet, så den leter flere ganger.
  collect() {
    const { lobby, seen, items } = this;
    for (const root of this.roots) {
      root.updateWorldMatrix(true, true);
      root.traverse((o) => {
        if (!o.isMesh || o === lobby.mirror.mesh) return;
        for (let p = o; p; p = p.parent) if (p === lobby.gate) return;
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
    const { game, lobby, quest } = this;
    const { head } = game;
    const inside = lobby.where() === 'lobby';
    // Ute i gangene er lyset som før.
    this.dark += ((inside ? 1 : 0) - this.dark) * Math.min(1, delta * 2.5);
    game.world.setPower?.(1 - (1 - POWER) * this.dark);
    this.look -= delta;
    if (this.look < 0) { this.look = 1; this.collect(); }
    for (const item of this.items) {
      const far = Math.max(0, Math.hypot(item.at.x - head.x, item.at.z - head.z) - item.wide * 0.6);
      const goal = item.wide > WIDE ? ASLEEP * 2 : ASLEEP + (1 - ASLEEP) * (1 - THREE.MathUtils.smoothstep(far, NEAR, FAR));
      item.level += (goal - item.level) * Math.min(1, delta * 4);
      item.light.copy(item.was).multiplyScalar(item.level);
    }
    this.wait -= delta;
    if (this.wait > 0 || !inside || game.trip) return;
    this.wait = EVERY[0] + (EVERY[1] - EVERY[0]) * Math.random();
    quest.calls?.beckon(this.out);
  }

  dispose() {
    for (const { light, was } of this.items) light.copy(was);
    this.game.world?.setPower?.(1);
    this.shine.removeFromParent();
    this.shine.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
  }
}
