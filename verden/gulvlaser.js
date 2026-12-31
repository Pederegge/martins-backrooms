// Laserstråler tett over gulvet på romskipet og hos kopiene. Du kommer ikke forbi dem på beina, så du må ta tak i kjettingen og slenge deg over (Peder 29.12.2026).
// Kjettingene henger i CHAINS i skjult.js, og hvordan de virker, står i slenge.js. Går du på strålene, får du støt og blir stående foran dem.
// Får du det ikke til etter noen forsøk, slår Pip dem av. Ingen blir sittende fast.
import * as THREE from 'three';
import * as look from './flater.js';
import { laserDeath } from './laserdod.js';
import { rules } from './nivaa.js';
import { talk } from './venneprat.js';

// x og z er midten i meter, way er veien gangen går, long er hvor langt feltet er langs den, og wide er hvor bred gangen er.
export const LASERS = {
  kopiene: [{ x: 52, z: 31, way: 'z', wide: 4 }, { x: 33, z: 31, way: 'z', wide: 2 }],
  romskip: [{ x: 53, z: 8, way: 'x', wide: 4 }, { x: 47, z: 8, way: 'x', wide: 4 }, { x: 34, z: 46, way: 'z', wide: 4 }],
};
const LONG = 3;               // så langt er feltet, i meter
const LINES = 9;              // stråler på tvers i hvert felt
const HEIGHTS = [0.14, 0.34]; // annenhver stråle er lav og høy, i meter
const ROOM = 0.28;            // så nær strålene kommer du før det svir, i meter
const AIR = 0.45;             // sekunder etter at du slapp kjettingen som du fortsatt er trygg
const TELLS = 6;              // så nær må du være før du får vite hva du skal gjøre
const [PAUSE, FAR] = [1.6, 26]; // sekunder mellom støtene, og så langt unna tegnes de
const FALLS = 0.7;            // sekunder strålene bruker på å slukne
const PIP = 2;                // nummeret hans i FRIENDS
const smooth = THREE.MathUtils.smoothstep;

export class FloorLasers {
  constructor(quest, list) {
    Object.assign(this, { quest, game: quest.game, time: 0, wait: 0, since: 9, told: false });
    this.group = new THREE.Group();
    this.fields = list.map((f) => {
      const along = f.way === 'z';
      const place = (g, a, h, side) => (along ? g.translate(side, h, a) : g.rotateY(Math.PI / 2).translate(a, h, side));
      const step = LONG / (LINES - 1);
      const beams = [], posts = [];
      for (let i = 0; i < LINES; i++) {
        const [a, h] = [(i - (LINES - 1) / 2) * step, HEIGHTS[i % 2]];
        for (const turn of [0, Math.PI / 2]) beams.push(place(new THREE.PlaneGeometry(f.wide, 0.07).rotateX(turn), a, h, 0));
        for (const s of [-1, 1]) posts.push(place(new THREE.BoxGeometry(0.09, 0.09, 0.1), a, h, s * (f.wide / 2 - 0.05)));
      }
      const glow = place(new THREE.PlaneGeometry(f.wide, LONG + 0.5).rotateX(-Math.PI / 2), 0, 0.02, 0);
      const material = new THREE.ShaderMaterial({
        uniforms: { uOn: { value: 1 }, uHit: { value: 0 }, uTime: look.shared.uTime }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        vertexShader: 'varying vec2 vUv; varying vec3 vP; void main() { vUv = uv; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        // Strålene har en hvit kjerne. Lyset på gulvet ligger under dem og er kjennelig svakere.
        fragmentShader: /* glsl */`
          uniform float uOn, uHit, uTime; varying vec2 vUv; varying vec3 vP;
          void main() {
            float beat = 0.85 + 0.15 * sin(uTime * 7.0 + vP.x * 3.0 + vP.z * 5.0);
            float d = abs(vUv.y - 0.5) * 2.0;
            vec3 c;
            if (vP.y < 0.05) { vec2 e = smoothstep(vec2(0.0), vec2(0.12), min(vUv, 1.0 - vUv)); c = vec3(0.24, 0.01, 0.014) * e.x * e.y; }
            else c = vec3(1.0, 0.06, 0.05) * (0.5 * exp(-d * d * 7.0)) + vec3(1.0, 0.6, 0.5) * exp(-d * d * 90.0);
            gl_FragColor = vec4(c * beat * uOn * (1.0 + 1.6 * uHit), 1.0);
            #include <colorspace_fragment>
          }`,
      });
      const mesh = new THREE.Mesh(look.join([...beams, glow]), material);
      mesh.renderOrder = 3;
      this.steel ??= look.prop('#4d5558', { light: [0.55, 0.5, 0.5], shine: 0.9 });
      const frame = new THREE.Mesh(look.join(posts), this.steel);
      for (const m of [mesh, frame]) { m.position.set(f.x, 0, f.z); this.group.add(m); }
      return { ...f, along, mesh, frame, on: true, off: 0, hits: 0, side: 0, hit: 0 };
    });
    this.group.visible = false; // filmene bruker de samme gangene, så de vises først når du spiller
    quest.group.add(this.group);
    this.game.sound?.prepare?.('feltav', 'stot');
  }

  // Hvor langt fra midten av feltet du er, langs gangen og på tvers.
  at(f, p) { return f.along ? [p.z - f.z, p.x - f.x] : [p.x - f.x, p.z - f.z]; }

  // Er det et felt som lyser her? Brukes av testrobotene.
  block(p) { return this.fields.find((f) => { const [a, s] = this.at(f, p); return f.on && Math.abs(a) < LONG / 2 + ROOM + 0.3 && Math.abs(s) < f.wide / 2; }); }

  update(delta) {
    const { game } = this;
    this.group.visible = !this.quest.finale;
    this.time += delta;
    this.wait -= delta;
    this.since = game.slings?.hanging ? 0 : this.since + delta;
    for (const f of this.fields) {
      const [a, s] = this.at(f, game.head);
      const far = Math.abs(a);
      f.mesh.visible = (f.on || f.off < FALLS) && Math.hypot(a, s) < FAR;
      f.frame.visible = Math.hypot(a, s) < FAR;
      f.hit = Math.max(0, f.hit - 3 * delta);
      if (!f.on) f.off += delta;
      f.mesh.material.uniforms.uOn.value = f.on ? 1 : (1 - smooth(f.off, 0, FALLS)) * (0.4 + 0.6 * Math.round(Math.abs(Math.sin(f.off * 40))));
      f.mesh.material.uniforms.uHit.value = f.hit;
      this.over(f);
      if (!f.on || game.trip || this.quest.finale) continue;
      const edge = LONG / 2 + ROOM;
      if (far > edge) f.side = Math.sign(a);
      if (Math.abs(s) > f.wide / 2 + 0.2) continue;
      if (far < edge + TELLS && !this.told && (!game.note.visible || far < edge + 1.5) && !game.bane.wallsBetween(game.head.x, game.head.z, f.x, f.z)) { this.told = true; game.say(game.inVR ? 'Lasers!\nGrab the chain and swing.' : 'Lasers!\nHold V by the chain to swing.', 4); }
      if (far >= edge) continue;
      if (this.since < AIR) { f.side = Math.sign(a) || f.side; continue; } // du henger i kjettingen, eller har nettopp sluppet
      this.stop(f, a);
    }
  }

  // Du blir stående foran strålene. Havner du midt i dem, er det siden du er nærmest som gjelder.
  stop(f, a) {
    const { game } = this;
    const { body, head } = game;
    const by = (f.side || Math.sign(a) || 1) * (LONG / 2 + ROOM) - a;
    if (f.along) body.position.z += by; else body.position.x += by;
    body.updateMatrixWorld(true);
    head.setFromMatrixPosition(game.camera.matrixWorld);
    if (this.wait > 0) return;
    this.wait = PAUSE;
    f.hit = 1;
    f.hits++;
    const at = [head.x, 0.3, head.z];
    game.sound.from('stot', at, { level: 1.1, rate: 1.5, reach: 5 });
    game.shudder?.(0.6, 120);
    game.spark?.(new THREE.Vector3(f.along ? head.x : f.x + f.side * LONG / 2, 0.3, f.along ? f.z + f.side * LONG / 2 : head.z), 10);
    // På romskipet er det første støtet en advarsel. Går du på igjen, tar laseren deg.
    if (f.hits < (rules().tough < 1 ? 3 : 6)) { if (this.quest.flight && f.hits % 2 === 0) laserDeath(game, new THREE.Vector3(...at)); return; }
    f.on = false;
    game.sound.from('feltav', [f.x, 0.3, f.z], { level: 1.2, reach: 6 });
    const pip = this.mates.find((m) => (m.who?.id ?? m.id) === PIP && m.chimp.root.visible);
    if (pip) talk(game, pip, 'I turned it off!', 'jubel'); else game.say('Lasers off!\nGo!', 2.5);
  }

  get mates() { return (this.quest.chapter?.friends ?? this.quest.friends)?.mates ?? []; }

  // Vennene hopper over når de kommer.
  over(f) {
    if (!f.on) return;
    for (const m of this.mates) {
      const [a, s] = this.at(f, m);
      const k = Math.abs(s) < f.wide / 2 ? 1 - Math.abs(a) / (LONG / 2 + 0.5) : 0;
      if (k > 0) { m.chimp.ground = 0.95 * Math.sin((Math.PI / 2) * Math.min(1, k * 1.6)); m.leaps = this; } else if (m.leaps === this && Math.abs(a) < LONG) { m.chimp.ground = 0; m.leaps = null; }
    }
  }

  dispose() {
    this.group.traverse((m) => m.geometry?.dispose());
    for (const { mesh } of this.fields) mesh.material.dispose();
    this.steel?.dispose();
    this.group.removeFromParent();
  }
}
