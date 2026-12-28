// Vinden på havet: regn som pisker på skrå, dråper og skum som blir revet av bølgetoppene, sprøyt over baugen, og lyden av det.
// Alt kommer i kast, så det tar tak og slipper. Båten og bølgene rører den ikke: de er dempet for magens skyld.
import * as THREE from 'three';
import { falling } from './ruinlys.js';
import { heightAt } from './sjo.js';

const smooth = THREE.MathUtils.smoothstep;
const { lerp: mix } = THREE.MathUtils;

export class Gale {
  constructor(group, sound, spray) {
    Object.assign(this, { sound, spray, time: 0, due: 2, crest: 0, gust: 0 });
    // Regnet: et jevnt lag, et tungt lag som kommer til, og dråper som flyr nesten vannrett i kastene.
    this.rain = falling(720, { speed: 12, wide: 18, size: 0.014, long: 32, tint: [0.7, 0.8, 0.86], alpha: 0.7, wind: [0.45, 0.4] });
    this.heavy = falling(900, { speed: 15, wide: 15, size: 0.021, long: 36, tint: [0.95, 1.05, 1.1], alpha: 0.75, wind: [0.72, 0.6] });
    this.flying = falling(320, { speed: 1.9, wide: 14, size: 0.013, long: 30, tint: [1.05, 1.15, 1.2], alpha: 0.7, wind: [7.5, 3.6] });
    for (const m of [this.rain, this.heavy, this.flying]) { m.material.uniforms.uMuch.value = 0; group.add(m); }
  }

  // much er hvor langt ut i uværet du er, p hvor ille det er, still når alt legger seg, og boat er båten.
  update(delta, { much, p, still, boat, out }) {
    this.time += delta;
    const t = this.time;
    // To langsomme svingninger som av og til treffer samtidig. Da kommer kastet.
    const goal = smooth(0.5 * Math.sin(t * 0.61) + 0.35 * Math.sin(t * 0.97 + 1.3) + 0.25 * Math.sin(t * 1.71 + 4), -0.35, 0.85);
    this.gust += (goal - this.gust) * Math.min(1, delta * 2.5);
    const { gust } = this;
    const calm = 1 - still;
    const hard = much * calm * mix(0.6, 1, smooth(p, 0, 0.6));
    const set = (m, v) => { m.material.uniforms.uMuch.value = v; m.visible = v > 0.01; };
    set(this.rain, much * mix(0.75, 1, p) * (1 - 0.6 * still));
    set(this.heavy, much * smooth(p, 0.02, 0.5) * mix(0.55, 1, gust) * calm);
    set(this.flying, hard * smooth(gust, 0.25, 0.9));
    this.noise(much, hard, boat);
    if (!out || !much) return;
    // Skum som rives av toppene foran båten og blåser over. Aldri så nær at det dekker synet.
    this.crest += delta * hard * mix(3, 17, gust);
    for (; this.crest > 1; this.crest--) {
      const [x, z] = [boat.x + (Math.random() - 0.62) * 46, boat.z - 14 - 30 * Math.random() ** 1.4];
      this.spray.puff(x, heightAt(x, z) + 0.5, z, 1.6 + 2.6 * Math.random(), 0.9 + 0.7 * Math.random(), 8 + 7 * gust, 1 + 1.6 * Math.random(), 3.5);
    }
    // Baugen slår i en sjø: to vifter som står opp på hver side og blåser bakover.
    this.due -= delta * mix(0.7, 1.3, hard);
    if (this.due > 0 || boat.speed < 4) return;
    this.due = 2.2 + 2.2 * Math.random();
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) this.spray.puff(boat.x + s * (1 + 0.3 * i), boat.y + 0.15, boat.z - 3 - 0.35 * i, 1 + 0.24 * i, 0.9 + 0.35 * Math.random(), s * (2.2 + 0.9 * i) + 1.5, 3.2 + 2.6 * Math.random(), -boat.speed * 0.45);
    this.sound.from('plaskstor', [boat.x, 0, boat.z - 5], { level: 0.45 + 0.5 * hard, rate: 1.15 + 0.3 * Math.random(), reach: 5 });
  }

  noise(much, hard, { x, z }) {
    if (much > 0.02 && !this.wind) { this.wind = this.sound.hold('vind', [x, 3, z - 4], { reach: 12 }); this.drum = this.sound.hold('regn', [x, 1, z - 2], { reach: 8 }); }
    this.wind?.set({ level: 1.5 * hard * mix(0.35, 1, this.gust), rate: mix(0.85, 1.2, this.gust), at: [x - 5, 4, z - 4] });
    this.drum?.set({ level: 0.75 * hard * mix(0.6, 1, this.gust), at: [x, 1, z - 2] });
  }

  dispose() { this.wind?.stop(); this.drum?.stop(); this.wind = this.drum = null; }
}
