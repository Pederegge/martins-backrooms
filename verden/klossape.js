// Den store klossapen med bananen, og de små klossdyrene som hopper rundt i klosseverdenen.
import * as THREE from 'three';
import { Pile, grit } from './ruinlys.js';
import { blocky } from './dagslys.js';
import { rounded } from './treklosser.js';

const { clamp, smoothstep } = THREE.MathUtils;

// Delene av apen, i klosser. Den ser mot sør (z oppover). Det som står først, vinner når to ting er på samme sted.
const BODY = [
  [-3, 3, 2, 9, 2, 3, 'hud'], [-2, 2, 9, 10, 2, 3, 'hud'],
  [-6, 6, 0, 4, -4, 3, 'pels'], [-5, 5, 4, 9, -4, 3, 'pels'], [-6, 6, 9, 12, -4, 2, 'pels'],
  [-7, -3, 0, 3, 3, 8, 'pels'], [3, 7, 0, 3, 3, 8, 'pels'], [-7, -3, 0, 4, 8, 9, 'hud'], [3, 7, 0, 4, 8, 9, 'hud'], [-4, -3, 4, 5, 8, 9, 'hud'], [3, 4, 4, 5, 8, 9, 'hud'],
];
const HEAD = [
  [-3, -1, 4, 6, 3, 4, 'oye'], [1, 3, 4, 6, 3, 4, 'oye'], [-1, 1, 4, 6, 3, 4, 'hud'], [-4, -3, 3, 6, 3, 4, 'hud'], [3, 4, 3, 6, 3, 4, 'hud'],
  [-2, -1, 3, 4, 5, 6, 'mork'], [1, 2, 3, 4, 5, 6, 'mork'], [-2, 2, 1, 2, 5, 6, 'oye'], [-2, 2, 0, 1, 5, 6, 'mork'],
  [-3, 3, -1, 4, 3, 6, 'hud'], [-4, 4, 6, 7, 3, 5, 'pels'], [-4, 4, 0, 9, -4, 3, 'pels'],
  [-6, -4, 3, 6, -1, 1, 'hud'], [4, 6, 3, 6, -1, 1, 'hud'],
  [-3, 3, 9, 10, -3, 2, 'gull'], ...[-3, -1, 0, 2].flatMap((x) => [[x, x + 1, 10, 11, 1, 2, 'gull'], [x, x + 1, 10, 11, -3, -2, 'gull']]), [-3, -2, 11, 12, 1, 2, 'gull'], [2, 3, 11, 12, 1, 2, 'gull'],
];
const ARM = [[-1, 3, -7, 2, -2, 2, 'pels'], [-1, 3, -8, -5, 2, 6, 'pels'], [-1, 3, -8, -5, 6, 8, 'hud']];
const BANANA = [[-1, 1, -9, -7, 8, 10, 'banan'], [0, 2, -8, -5, 8, 10, 'banan'], [1, 3, -6, 0, 8, 10, 'banan'], [0, 2, -1, 2, 8, 10, 'banan'], [-1, 1, 1, 3, 8, 10, 'banan'], [-2, -1, 2, 4, 8, 9, 'stokk'], [-2, -1, -9, -8, 8, 10, 'mork']];

export class BlockKing {
  constructor({ at, size }, material, Blocks) {
    this.at = at;
    this.group = new THREE.Group();
    this.group.position.set(...at);
    this.group.scale.setScalar(size);
    const part = (list, [x, y, z], flip = false) => {
      const blocks = new Blocks();
      for (const [x0, x1, ...rest] of list) blocks.fill(flip ? [-x1, -x0, ...rest] : [x0, x1, ...rest]);
      const mesh = blocks.into(new Pile()).mesh(material);
      mesh.position.set(x, y, z);
      this.group.add(mesh);
      return mesh;
    };
    this.body = part(BODY, [0, 0, 0]);
    this.head = part(HEAD, [0, 12, 0]);
    this.arms = [part([...BANANA, ...ARM], [-7.05, 10.5, -1], true), part(ARM, [7.05, 10.5, -1])];
    // Pupillene og øyelokkene henger på hodet.
    this.eyes = part([[-1, 0, 0, 1, 0, 1, 'mork'], [3, 4, 0, 1, 0, 1, 'mork']], [0, 0, 0]);
    this.lids = part([[-3, -1, -2, 0, 0, 1, 'pels'], [1, 3, -2, 0, 0, 1, 'pels']], [0, 0, 0]);
    this.head.add(this.eyes, this.lids);
    this.eyes.scale.z = this.lids.scale.z = 0.2;
    this.group.updateMatrixWorld(true);
    this.still = [this.body, this.head].map((m) => ({ geometry: m.geometry.clone().applyMatrix4(m.matrixWorld) }));
    this.turn = this.nod = this.cheer = this.wave = this.munch = 0;
  }

  update(delta, time, bane) {
    const { game } = bane;
    const { head } = game;
    const [x, y, z] = [head.x - this.at[0], head.y - this.at[1] - 9, head.z - this.at[2]];
    const far = Math.hypot(x, y, z);
    const ease = (now, goal, speed) => now + (goal - now) * Math.min(1, delta * speed);
    // Står du oppå hodet, holder den det stille.
    const above = y > 3.4 && Math.hypot(x, z) < 3.5;
    const want = above ? 0 : clamp(Math.atan2(x, z), -1.15, 1.15);
    this.turn = ease(this.turn, want, 1.6);
    this.nod = ease(this.nod, above ? 0 : clamp(-Math.atan2(y, Math.hypot(x, z)), -0.35, 0.5), 1.6);
    // Den jubler når du finner noe, og vinker når du kommer nær.
    if (bane.wake > 0) {
      if (!this.happy) { game.sound?.from('sjimp-glad', [this.at[0], this.at[1] + 9, this.at[2] + 3], { level: 1.3, rate: 0.55, reach: 22 }); this.happy = true; }
      bane.wake -= delta;
    } else this.happy = false;
    this.cheer = ease(this.cheer, bane.wake > 0 ? 1 : 0, 5);
    // Er du helt inntil, holder den armene i ro, så du kan klatre på dem.
    const near = Math.hypot(x, z) < 7;
    this.wave = ease(this.wave, !near && far < 22 && time % 9 < 3.2 ? 1 : 0, 3);
    this.munch = ease(this.munch, !near && time % 17 > 13.5 ? 1 : 0, 2);
    bane.kingArms?.forEach((arm, n) => arm.forEach((p) => { p.gone = Math.max(this.cheer, n ? this.wave : this.munch) > 0.12; }));
    const breath = Math.sin(time * 1.5);
    const hop = Math.abs(Math.sin(time * 7)) * this.cheer;
    this.group.position.y = this.at[1] + hop * 0.55;
    this.body.scale.set(1 + 0.008 * breath, 1 + 0.014 * breath, 1 + 0.02 * breath);
    this.head.position.y = 12 + 0.17 * breath;
    this.head.rotation.set(this.nod - 0.18 * this.cheer + 0.05 * Math.sin(time * 9) * this.munch, this.turn, 0.06 * Math.sin(time * 0.6) + 0.12 * Math.sin(time * 7) * this.cheer, 'YXZ');
    // Pupillene er et stykke foran hodet i å finne deg.
    const ahead = clamp((want - this.turn) * 2.5, -0.5, 0.5);
    this.eyes.position.set(-1.5 + 0.5 * ahead + 0.35 * clamp(want, -0.6, 0.6), 4.5 - 0.6 * this.nod, 4);
    const shut = Math.max(0, 1 - Math.abs((time + 0.7 * Math.sin(time * 0.31)) % 4.3 - 0.15) / 0.13);
    this.lids.position.set(0, 6, 4.05);
    this.lids.scale.y = 0.18 + 0.82 * Math.max(shut, 0.45 * this.cheer);
    const [left, right] = this.arms;
    left.rotation.set(-0.1 - 2.2 * this.cheer - 0.62 * this.munch * (1 - this.cheer) + 0.02 * breath, 0, -0.08 * this.cheer);
    left.rotation.y = 0.55 * this.munch * (1 - this.cheer);
    right.rotation.set(-0.1 - 2.3 * Math.max(this.cheer, this.wave) + 0.02 * breath, 0, 0.12 + 0.3 * Math.sin(time * 6) * Math.max(this.wave, this.cheer));
  }
}

// Et lite klossdyr av malt tre: en rund liten kropp med store øyne, blader til ører og korte bein.
function shape([u, v]) {
  const pile = new Pile();
  const own = [];
  // Det minste er vanlige bokser, for det er mange dyr.
  const box = (at, size, tint, mine = 0, soft = mine) => { const from = pile.position.length; pile.add(soft ? rounded(...size, { round: mine ? 0.13 : 0.04, steps: mine ? 2 : 1 }) : new THREE.BoxGeometry(...size), new THREE.Matrix4().makeTranslation(...at), tint); for (let i = from; i < pile.position.length; i += 3) own.push(mine); };
  box([0, 0.3, 0], [0.44, 0.46, 0.38], [1, 1, 1], 1);
  box([0, 0.2, 0.2], [0.26, 0.17, 0.03], [1, 0.93, 0.8]);
  for (const s of [-1, 1]) {
    box([s * 0.11, 0.35, 0.205], [0.13, 0.15, 0.03], [1.1, 1.1, 1.05]);
    box([s * 0.095, 0.34, 0.222], [0.065, 0.085, 0.02], [0.03, 0.03, 0.04]);
    box([s * 0.08, 0.365, 0.234], [0.022, 0.022, 0.01], [1.2, 1.2, 1.2]);
    box([s * 0.12, 0.6, -0.02], [0.06, 0.16, 0.06], [0.3, 0.6, 0.2]);
    box([s * 0.16, 0.7, -0.02], [0.13, 0.07, 0.1], [0.42, 0.78, 0.26], 0, true);
    box([s * 0.12, 0.05, 0.05], [0.12, 0.1, 0.2], [0.95, 0.62, 0.2], 0, true);
  }
  box([0, 0.27, 0.225], [0.07, 0.05, 0.05], [1, 0.62, 0.18]);
  for (let i = 0; i < pile.uv.length; i += 2) { pile.uv[i] = u; pile.uv[i + 1] = v; }
  const g = pile.geometry();
  g.setAttribute('own', new THREE.Float32BufferAttribute(own, 1));
  return g;
}

export class Hoppers {
  constructor(meadows, dot, map, each = 2) {
    const form = shape(dot);
    const g = new THREE.InstancedBufferGeometry();
    g.index = form.index;
    for (const [name, a] of Object.entries(form.attributes)) g.setAttribute(name, a);
    this.list = meadows.flatMap(([x0, x1, y, z0, z1], n) => Array.from({ length: each }, (_, k) => {
      const seed = ((n * each + k) * 0.618 + 0.13) % 1;
      return { room: [x0, x1, z0, z1], y, x: x0 + (x1 - x0) * seed, z: z0 + (z1 - z0) * ((seed * 7.3) % 1), turn: seed * 6, seed, wait: 1 + 3 * seed, hop: 1, size: 0.9 + 0.5 * ((seed * 3.7) % 1) };
    }));
    for (const name of ['place', 'pose']) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(this.list.length * 4), 4).setUsage(THREE.DynamicDrawUsage));
    g.instanceCount = this.list.length;
    const material = blocky(grit(map, { pale: 0, bright: 1.05, side: THREE.FrontSide }), [4, 4], { smooth: true });
    material.vertexShader = /* glsl */`
      attribute vec3 tint; attribute float own; attribute vec4 place, pose; uniform float uTime; varying vec3 vN, vP, vTint; varying vec2 vUv;
      void main() {
        float s = sin(pose.x), c = cos(pose.x), seed = pose.z;
        vec3 p = position, n = normal;
        if (p.z > 0.19 && p.y > 0.25 && p.y < 0.45) p.y = mix(0.35, p.y, step(0.045, fract(uTime * (0.2 + 0.1 * seed) + seed * 7.0)));
        p.y *= pose.y; p.xz *= inversesqrt(pose.y);
        if (p.y > 0.5) p.x += 0.02 * sin(uTime * 3.0 + seed * 20.0);
        p.xz = mat2(c, -s, s, c) * p.xz; n.xz = mat2(c, -s, s, c) * n.xz;
        vP = p * place.w + place.xyz; vN = n; vUv = uv;
        vec3 fur = seed < 0.34 ? vec3(0.85, 0.2, 0.3) : seed < 0.67 ? vec3(0.2, 0.42, 0.95) : vec3(0.95, 0.6, 0.12);
        vTint = tint * mix(vec3(1.0), fur, own);
        gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
      }`;
    this.mesh = new THREE.Mesh(g, material);
    this.mesh.frustumCulled = false;
  }

  update(delta, game) {
    const { head } = game;
    const { place, pose } = this.mesh.geometry.attributes;
    this.list.forEach((a, i) => {
      const [dx, dz] = [head.x - a.x, head.z - a.z];
      const far = Math.hypot(dx, dz, head.y - a.y - 0.4);
      a.wait -= delta;
      let up = 0;
      let squash = 1 + 0.03 * Math.sin(performance.now() / 400 + a.seed * 30);
      if (a.hop < 1) {
        a.hop = Math.min(1, a.hop + delta / 0.36);
        a.x = a.from[0] + (a.to[0] - a.from[0]) * a.hop;
        a.z = a.from[1] + (a.to[1] - a.from[1]) * a.hop;
        up = Math.sin(a.hop * Math.PI) * 0.42;
        squash = 1 + 0.2 * Math.sin(a.hop * Math.PI);
        a.landed = 0;
      } else {
        a.landed = (a.landed ?? 1) + delta;
        squash *= 1 - 0.26 * Math.exp(-a.landed * 12) * Math.cos(a.landed * 26);
        const scared = far < 1.7;
        // Den snur seg mot deg når du er i nærheten.
        if (far < 7 && !scared) { const want = Math.atan2(dx, dz); a.turn += Math.atan2(Math.sin(want - a.turn), Math.cos(want - a.turn)) * smoothstep(delta * 6, 0, 1.4); }
        if (scared && !a.scared) { game.sound?.from('klossdyr', [a.x, a.y + 0.4, a.z], { level: 0.5, rate: 0.9 + 0.3 * a.seed, reach: 3 }); if (far < 1.1) game.shudder?.(0.2, 40); }
        a.scared = scared;
        if (scared ? a.landed > 0.04 : a.wait < 0) {
          let turn = scared ? Math.atan2(-dx, -dz) + (Math.random() - 0.5) : Math.random() * 6.28;
          const step = scared ? 0.95 : 0.45 + 0.4 * Math.random();
          for (let k = 0; k < 8; k++) {
            const to = [a.x + Math.sin(turn) * step, a.z + Math.cos(turn) * step];
            if (to[0] > a.room[0] && to[0] < a.room[1] && to[1] > a.room[2] && to[1] < a.room[3]) { a.from = [a.x, a.z]; a.to = to; a.turn = turn; a.hop = 0; break; }
            turn += 0.8;
          }
          a.wait = Math.random() < 0.55 ? 0.1 : 1.5 + 4 * Math.random();
        }
      }
      place.setXYZW(i, a.x, a.y + up, a.z, a.size);
      pose.setXYZW(i, a.turn, squash, a.seed, 0);
    });
    place.needsUpdate = pose.needsUpdate = true;
  }
}
