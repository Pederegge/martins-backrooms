// Slik får du sverdet i historien. Bøddelen skal begynne med Pip. Idet han løfter sverdet, river Bo seg løs fra kjettingene, hopper på ryggen hans og prøver å holde ham.
// Bo klarer det ikke alene. De to vakler innover i arenaen, og du løper bort og hjelper til. Når du er framme, tvinger Bo sverdarmen mot deg, og hvert trykk på A rykker det lenger ut av hånda hans. Det kan ikke mislykkes: løper du ikke, vakler han til deg, og trykker du ikke, løsner det sakte av seg selv.
// Når du har det, blir han den første du slåss mot, se kamp.js. I Gladiator står sverdet i steinen som før.
import { formOf } from '../monstre/livsform.js';
import * as THREE from 'three';
import * as look from './flater.js';
import { Figure } from '../monstre/figur.js';
import { bendArm } from '../monstre/kropp.js';
import { canvasTexture } from './kosmos.js';
import { BLOCK, dressHeadsman, loadHeadsman, shaft } from './mellomfilm.js';
import { loadGuards } from './vakter.js';
import { Voice } from '../monstre/stemme.js';
import { smooth, wrap } from './smaatt.js';

// Når ting skjer, i sekunder.
const T = { walks: 0.7, there: 2.6, lifts: 2.7, high: 4.7, breaks: 6.4, lands: 7.3, turns: 7.6, held: 9.4 };
const DRAGS = { x: 4.6, z: -0.5, steps: 4, each: 0.45 }; // så langt bortover sanden vakler de, langs vannet, på så mange tunge skritt
const DRY = 6.6;                               // så langt fra midten av vannet blir han stående når han har mistet sverdet
const HELPS = 3;                               // så nær må du komme for å hjelpe til, i meter
const CALLS = 4.5;                             // sekunder mellom hver gang Bo roper på deg
const ALONE = 15;                              // kommer du ikke, vakler han til deg etter så lenge
const TILTS = 1.35;                            // så nær Pip stiller han seg, i meter
const PULLS = 14;                              // så mange trykk skal til
const ITSELF = 0.028;                          // så stor del løsner av seg selv hvert sekund
const TUG = 0.1;                               // i brillene teller det også å ta tak og dra hånda så langt mot deg, i meter
const GRABS = 0.5;                             // så nær skaftet må hånda være da
const HINTS = 4;                               // sekunder uten et trykk før du får beskjeden en gang til
const STILL = 0.55;                            // helt stille før det løsner
const NEAR = 0.88;                             // så langt foran deg er skaftet
const [LOW, HIGH, UNDER] = [0.85, 1.15, 0.52]; // høyden over sanden, og hvor langt under øynene
const GIVES = 0.16;                            // så langt kommer det mot deg før det løsner
const STAGGERS = [2.6, 0.9];                   // så langt vakler han bakover når han mister det, og hvor lenge
const LOST = 14;                               // kommer ikke figuren, får du sverdet likevel
const LIMBS = { bo: 1.22, pip: 0.7 };
const SINKS = 1.6;

const V = (...a) => new THREE.Vector3(...a);
const up = V(0, 1, 0);
const mix = THREE.MathUtils.lerp;
const turnTo = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);

// En kjetting på en meter, langs y.
function chain(long) {
  const size = 0.042;
  const step = size * 2.5;
  const parts = [];
  for (let i = 0, y = size; y < long; i++, y += step) {
    const g = new THREE.TorusGeometry(size, size * 0.3, 5, 8).scale(0.72, 1.35, 1);
    parts.push((i % 2 ? g.rotateY(Math.PI / 2) : g).translate(0, y, 0));
  }
  return look.join(parts);
}

// Knappen du skal trykke på, med en ring rundt som fylles.
function meter() {
  const { pen, map } = canvasTexture(256, 256);
  pen.clearRect(0, 0, 256, 256);
  pen.beginPath();
  pen.arc(128, 128, 84, 0, 2 * Math.PI);
  pen.fillStyle = '#ffb01f';
  pen.fill();
  pen.lineWidth = 9;
  pen.strokeStyle = '#2a1800';
  pen.stroke();
  pen.fillStyle = '#2a1800';
  pen.font = '900 122px ui-rounded, system-ui, sans-serif';
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.fillText('A', 128, 136);
  map.needsUpdate = true;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    uniforms: { uMap: { value: map }, uFull: { value: 0 }, uShow: { value: 0 }, uKick: { value: 0 } }, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D uMap; uniform float uFull, uShow, uKick; varying vec2 vUv;
      void main() {
        vec2 p = vUv * 2.0 - 1.0; float r = length(p), soft = fwidth(r);
        vec4 key = texture2D(uMap, (p / (0.86 - 0.1 * uKick)) * 0.5 + 0.5); // den trykkes ned
        if (r > 0.72) key.a = 0.0;
        float ring = smoothstep(0.74, 0.74 + soft, r) * smoothstep(0.97, 0.97 - soft, r);
        float round = fract(atan(p.x, p.y) / 6.2831853 + 1.0);
        float full = smoothstep(uFull + 0.004, uFull - 0.004, round) * step(0.001, uFull);
        vec3 bar = mix(vec3(0.02, 0.03, 0.04), mix(vec3(0.2, 0.75, 1.0), vec3(0.75, 1.0, 1.0), uFull), full);
        gl_FragColor = vec4(mix(bar, key.rgb, key.a), max(key.a, ring * mix(0.7, 1.0, full)) * uShow);
        #include <colorspace_fragment>
      }`,
  }));
  m.renderOrder = 984;
  m.visible = false;
  return m;
}

export class Headsman {
  constructor(fight) {
    const { quest } = fight;
    const { game } = quest;
    Object.assign(this, { fight, quest, game, time: 0, clock: 0, ran: 0, waited: 0, part: 'venter', much: 0, pressed: 0, jerk: 0, idle: 0, hung: 0, gone: false });
    this.group = new THREE.Group();
    this.group.visible = false;                 // i filmen står det en annen her
    quest.group.add(this.group);
    this.floor = game.bane.groundAt(BLOCK.headsman.x, BLOCK.headsman.z);
    this.at = { ...BLOCK.headsman, turn: 0 };
    this.voice = new Voice(game.context, quest.bane, game.sound.master, 0.6);
    this.meter = meter();
    this.shaft = shaft();
    this.shaft.visible = false;
    this.group.add(this.shaft);
    this.group.add(this.meter);
    game.sound.prepare?.('kjetting', 'metall', 'knirk', 'armslag', 'pesing', 'kast', 'tungeskritt', 'sjimp-klynk', 'sjimp-skrik', 'sjimp-skrik2', 'kroppsfall-2');
    loadHeadsman().then(({ file, size }) => { if (!this.gone) this.enter(file, size); }).catch((error) => { console.error(error); this.waited = LOST; });
    loadGuards().then(({ f }) => { if (!this.gone) this.watch(f); }).catch((error) => { console.error(error); });
    game.recruit?.('boddel').then((learn) => { this.learn = learn; }).catch((error) => { console.error(error); });
  }

  // Fra du kommer inn til kampen begynner. Da venter alle andre råd og beskjeder, se jaktspill.js og oppgaver.js.
  get staged() { return this.part !== 'over'; }

  get playing() { return !['venter', 'over'].includes(this.part); }

  // Musikken blir borte når sverdet løftes, og kommer igjen når Bo er løs.
  get mood() {
    if (this.part === 'over' || this.part === 'venter') return null;
    if (this.time > T.lifts && this.time < T.breaks) return { only: 'stille' };
    return this.time < T.breaks ? { tension: 0.3, hunted: false } : { tension: 0.6, hunted: this.part !== 'mister', heat: 0.8 };
  }

  enter(file, size) {
    const f = this.figure = dressHeadsman(file, this.game.figureLight);
    f.root.scale.setScalar(size);
    // Der hånda med sverdet er når han holdes fast, målt fra føttene hans.
    this.real = Boolean(f.actions.Holdt && f.bones.Grep);
    this.reach = V(0, 1.1, 1.3);
    if (this.real) {
      f.play('Holdt', { fade: 0 });
      f.move(0.01);
      f.root.updateWorldMatrix(true, true);
      f.bones.Grep.getWorldPosition(this.reach);
    }
    f.play('Stå', { fade: 0 });
    this.group.add(f.root);
    this.stand(0);
  }

  // To vakter holder Bo, i hver sin kjetting.
  watch(file) {
    const { bo } = BLOCK;
    const way = turnTo(bo, BLOCK.headsman);
    const iron = look.prop('#3c3f44', { shine: 0.7 });
    this.irons = [iron];
    this.guards = [1, -1].map((side) => {
      const figure = new Figure(file, this.game.figureLight, { own: true, form: formOf('vakt') });
      figure.uniforms.uSkin.value = 0.6;
      const [x, z] = side > 0 ? [bo.x - 0.75, bo.z + 1.3] : [bo.x - 1.25, bo.z - 0.55]; // bak ham, så du ser Bo
      figure.root.position.set(x, this.game.bane.groundAt(x, z), z);
      figure.root.rotation.y = turnTo({ x, z }, bo);
      figure.play('Stå', { fade: 0 });
      for (const m of figure.meshes) if (side < 0 && m.name === 'Glød') m.visible = false; // står ytterst, så øynene synes ikke
      const link = new THREE.Mesh(chain(1), iron);
      const stub = new THREE.Mesh(chain(0.42), iron);
      link.frustumCulled = stub.frustumCulled = stub.visible = false;
      this.group.add(figure.root, link, stub);
      return { figure, link, stub, side, x, z, sway: 0 };
    });
  }

  mate(id) { return this.fight.friends.mates.find((m) => m.id === id); }

  // Det er mørkt, eller det blir akkurat lyst. Alle står klare.
  wait() {
    if (this.part === 'over' || this.game.sword.owned) return;
    this.group.visible = true;
    this.hold();
    this.stand(0);
  }

  // Du kan se deg rundt, men bare gå når du skal hjelpe Bo, og sverdet er hos bøddelen.
  hold() {
    const { game } = this;
    game.stuck = this.part !== 'løper';
    game.sword.stone = null;
    if (this.learn) { this.learn(); this.learn = null; }
    for (const [id, name] of [[0, 'bo'], [2, 'pip']]) {
      const mate = this.mate(id);
      if (!mate || mate.led) continue;
      mate.leave();
      mate.drop = null;
      Object.assign(mate.chimp, { x: BLOCK[name].x, z: BLOCK[name].z, heading: turnTo(BLOCK[name], BLOCK.headsman), ground: game.bane.groundAt(BLOCK[name].x, BLOCK[name].z) });
      mate.led = (delta) => { mate.time += delta; mate.chimp.root.visible = true; this[name](delta, mate); };
      mate.led(0);
    }
  }

  // Skjer dette i dette bildet?
  now(when) { return this.time >= when && this.before < when; }

  // Brølene hans og slagene lages i spillet, resten er lydfiler.
  noise(name, { x, z }, y, more) {
    if (name === 'uhyre' || name === 'slag') { this.voice.once(name, more.level, undefined, more.rate); return; }
    this.game.sound.from(name, [x, this.floor + y, z], more);
  }

  update(delta) {
    const { game } = this;
    if (this.part === 'over') { this.leave(delta); return; }
    if (this.part === 'venter') {
      if (game.sword.owned) { this.finish(); return; } // du hadde det med deg
      this.wait();
      this.waited += delta;
      const ready = this.figure && this.guards && this.mate(0) && this.mate(2);
      if (this.waited > LOST) { this.finish(); game.wonSword(); return; }
      if (!ready) return;
      this.part = 'ser';
    }
    this.before = this.time;
    this.clock += delta;
    if (this.part === 'løper') this.rush(delta);
    else this.time += delta * (this.alone && this.time < T.held ? 0.5 : 1);
    if (this.part !== 'mister') this.hold();
    this.act(delta);
    this.voice.update(V(this.at.x, this.floor + 2.4, this.at.z), game.head, { present: false, chasing: false });
    this.stand(delta);
    this.tether(delta);
    if (this.part === 'drar' || this.part === 'stille') this.pull(delta);
    if (this.part === 'mister' && (this.lost += delta) > STAGGERS[1] + 0.8) this.free();
    this.show(delta);
  }

  // Det som skjer, i rekkefølge.
  act() {
    const { game, at } = this;
    const { pip, bo } = BLOCK;
    const arena = game.world.arena;
    if (this.now(0.2)) this.noise('sjimp-klynk', pip, 0.4, { level: 1.1, reach: 6 });
    for (const step of [1.2, 1.9, 2.6]) if (this.now(step)) { this.noise('tungeskritt', at, 0.2, { level: 1.3, reach: 9 }); game.shudder?.(0.35, 160); arena?.crater(at.x, at.z + 0.2, 0.7); }
    if (this.now(T.lifts)) { this.noise('metall', at, 2.4, { level: 0.8, rate: 0.6, reach: 9 }); this.noise('kast', at, 2.4, { level: 1, rate: 0.5, reach: 8 }); }
    if (this.now(T.lifts + 0.5)) { game.sayPlain('Pip! No!', 1.9); arena?.react('stor'); }
    if (this.now(T.lifts + 0.9)) this.noise('sjimp-skrik', pip, 0.5, { level: 1.5, rate: 1.25, reach: 8 });
    // Bare kjettingene høres. Bo rykker i dem, hardere for hver gang.
    for (const [i, when] of [3.4, 4.3, 5.1, 5.75].entries()) if (this.now(when)) { this.strain = 1; this.noise('kjetting', bo, 0.7, { level: 0.9 + 0.35 * i, rate: 0.9 + 0.07 * i, reach: 8 }); this.noise('pesing', bo, 0.8, { level: 0.9, rate: 0.8, reach: 6 }); game.shudder?.(0.15 + 0.1 * i, 90); }
    if (this.now(T.breaks)) this.snap();
    if (this.now(T.lands)) {
      this.noise('slag', at, 2, { level: 1.8, rate: 0.7, reach: 10 });
      this.noise('uhyre', at, 2.4, { level: 1.2, rate: 1.15, reach: 10 });
      game.shudder?.(0.8, 250);
      arena?.react('stor');
    }
    if (this.now(T.turns)) this.call();
    for (const step of [8.0, 8.6, 9.2]) if (this.now(step)) { this.noise('tungeskritt', at, 0.2, { level: 1.4, reach: 9 }); game.shudder?.(0.4, 140); arena?.crater(at.x, at.z, 0.7); }
    if (this.now(T.held)) { this.part = 'drar'; game.say('“Take his sword!\nPress A fast!”', 3.2, 'bo'); }
  }

  // Bo har ham, men trenger hjelp. Tida i scenen står stille til du er framme.
  call() {
    const { game } = this;
    this.part = 'løper';
    this.time = T.turns;
    this.base = { ...this.at };
    this.called = 0;
    game.say('“I got him!\nHelp me!”', 3, 'bo');
  }

  rush(delta) {
    const { game, at } = this;
    const was = this.ran;
    this.ran += delta;
    // Tunge skritt bakover, og så stamper han på stedet.
    if (Math.floor(this.ran / DRAGS.each) !== Math.floor(was / DRAGS.each)) {
      this.noise('tungeskritt', at, 0.2, { level: 1.3, reach: 11 });
      game.world.arena?.crater(at.x, at.z, 0.7);
      if (Math.floor(this.ran / DRAGS.each) % 4 === 2) this.noise('uhyre', at, 2.3, { level: 0.8, rate: 1.2, reach: 11 });
    }
    const far = Math.hypot(game.head.x - at.x, game.head.z - at.z);
    if ((this.called += delta) > CALLS) { this.called = 0; this.mate(0)?.cry('sjimp-rop', 1.6); game.sayPlain('Run to Bo!', 2); }
    this.alone = far > HELPS && this.ran > ALONE;
    if (this.ran < 0.9 || (far > HELPS && !this.alone)) return;
    // Framme. Nå er det dere to mot ham.
    this.part = 'tar';
    this.helped = true;
    this.time = T.turns + 0.001;
    this.from = this.aim = null;
    this.jerk = 1;
    this.noise('uhyre', at, 2.3, { level: 1.1, rate: 1.1, reach: 10 });
    game.shudder?.(0.6, 200);
  }

  // Kjettingene ryker, og vaktene går over ende.
  snap() {
    const { game } = this;
    const { bo } = BLOCK;
    this.loose = true;
    this.noise('kjetting', bo, 0.8, { level: 2.4, reach: 12 });
    this.noise('metall', bo, 0.8, { level: 1.6, rate: 0.8, reach: 12 });
    this.mate(0)?.cry('sjimp-skrik2', 1.8);
    game.shudder?.(1, 350);
    game.sound.shine('jakt', 26);
    for (const g of this.guards) {
      game.spark?.(V((g.x + bo.x) / 2, this.floor + 0.9, (g.z + bo.z) / 2), 40);
      g.figure.play('Fall', { once: true, fade: 0.15 });
      g.fell = 0;
    }
    this.noise('kroppsfall-2', this.guards[0], 0.3, { level: 1.3, reach: 8 });
  }

  // Der han skal stå for at skaftet skal være rett foran deg.
  spot() {
    const { head } = this.game;
    const way = turnTo(head, this.from ??= { ...this.at });
    this.aim ??= { x: head.x, z: head.z, way, y: THREE.MathUtils.clamp(head.y - UNDER - this.floor, LOW, HIGH) };
    const { x, z } = this.aim;
    const far = NEAR + this.reach.z;
    const [s, c] = [Math.sin(way), Math.cos(way)];
    return { x: x + s * far + c * this.reach.x, z: z + c * far - s * this.reach.x, turn: way + Math.PI };
  }

  // Bøddelen: hvor han er, hva han gjør, og hånda med sverdet.
  stand(delta) {
    const { figure, at, time, clock, game } = this;
    if (!figure) return;
    const { pip } = BLOCK;
    if (time < T.turns) {
      const go = smooth(T.walks, T.there, time);
      const way = turnTo(BLOCK.headsman, pip);
      const far = Math.hypot(pip.x - BLOCK.headsman.x, pip.z - BLOCK.headsman.z) - TILTS;
      Object.assign(at, { x: BLOCK.headsman.x + Math.sin(way) * far * go, z: BLOCK.headsman.z + Math.cos(way) * far * go, turn: way * smooth(T.walks - 0.4, T.there, time) });
    } else if (this.part === 'løper') {
      // Bakover, ett skritt om gangen, mens han prøver å riste av seg Bo.
      const step = Math.min(DRAGS.steps, this.ran / DRAGS.each);
      const go = (Math.floor(step) + smooth(0.15, 0.85, step % 1)) / DRAGS.steps;
      const { base, ran } = this;
      const back = Math.atan2(-DRAGS.x, -DRAGS.z);
      Object.assign(at, { x: base.x + DRAGS.x * go, z: base.z + DRAGS.z * go + 0.3 * go * Math.sin(ran * 1.4), turn: base.turn + wrap(back - base.turn) * 0.7 * go + 0.42 * Math.sin(ran * 2.1) });
    } else if (this.part !== 'mister') {
      // Han vakler med Bo på ryggen, og sverdarmen ender hos deg.
      const goal = this.spot();
      const t = smooth(T.turns, T.held, time);
      const reel = Math.sin(Math.PI * t);
      const struggle = this.part === 'drar' ? 0.05 * Math.sin(clock * 5.3) + 0.03 * Math.sin(clock * 8.7) : 0;
      Object.assign(at, { x: mix(this.from.x, goal.x, t) - 0.5 * reel, z: mix(this.from.z, goal.z, t), turn: this.from.turn + wrap(goal.turn - this.from.turn) * t + 0.5 * reel * Math.sin(time * 4) + (this.real ? 0 : struggle) });
    } else {
      const t = 1 - (1 - Math.min(1, this.lost / STAGGERS[1])) ** 2;
      const to = this.fallen ??= this.ashore({ x: this.from.x + Math.sin(this.aim.way) * STAGGERS[0], z: this.from.z + Math.cos(this.aim.way) * STAGGERS[0] });
      Object.assign(at, { x: mix(this.from.x, to.x, t), z: mix(this.from.z, to.z, t) });
    }
    this.pose();
    figure.root.position.set(at.x, game.bane.groundAt(at.x, at.z), at.z);
    figure.root.rotation.set(this.real || time < T.lands ? 0 : 0.1 * Math.sin(clock * 6) * (this.part === 'mister' ? 0 : 1), at.turn, 0, 'YXZ');
    figure.bones.OverarmR?.scale.setScalar(1);
    figure.update(delta, game.head);
    this.grip(delta);
  }

  // Han skal ikke ende i vannet.
  ashore({ x, z }) {
    const { rock } = this.game.world.arena ?? {};
    if (!rock) return { x, z };
    const { x: mx, z: mz } = rock.position;
    const far = Math.hypot(x - mx, z - mz) || 1;
    const k = Math.max(1, DRY / far);
    return { x: mx + (x - mx) * k, z: mz + (z - mz) * k };
  }

  // Bevegelsen han er i. Har figuren den ikke, tar den noe som ligner, og armen bøyes for hånd.
  pose() {
    const { figure, time, part, real } = this;
    const play = (name, instead, more) => figure.play(figure.actions[name] ? name : instead, more);
    if (this.ready) play('Vent', 'Stå');
    else if (part === 'mister') play('Mist', 'Truffet', { once: true, fade: 0.12 });
    else if (time < T.walks || (time > T.there && time < T.lifts)) figure.play('Stå');
    else if (time < T.there) figure.play('Gå', { speed: 0.6 });
    else if (time < T.lands) play('Løft', 'Stå', { once: true });
    else if (part === 'løper' && real) figure.play(this.ran % 2.4 < 1.2 ? 'Holdt' : 'Strev', { fade: 0.25, speed: 0.9 });
    else if (time < T.held || !real) play('Holdt', 'Truffet', { fade: 0.2, speed: 0.6 });
    else if (this.jerk > 0.25) figure.play('Strev', { fade: 0.15, speed: 1.2 });
    else if (this.idle > 0.5) figure.play('Holdt', { fade: 0.3 });
  }

  // Hånda hans og sverdet. Hvert trykk rykker det mot deg, og så drar han det nesten tilbake.
  grip(delta) {
    const { figure, at, time, game, real } = this;
    const { bones, root } = figure;
    root.updateWorldMatrix(true, true);
    const palm = bones.HåndR;
    if (!palm || this.part === 'mister') return;
    this.jerk *= Math.exp(-8 * delta);
    const held = smooth(T.lands, T.held, time);
    const [s, c] = [Math.sin(at.turn), Math.cos(at.turn)];
    const spot = (right, y, ahead) => V(at.x + right * c + ahead * s, this.floor + y, at.z - right * s + ahead * c);
    const pulled = this.aim ? V(-Math.sin(this.aim.way), 0.15, -Math.cos(this.aim.way)).multiplyScalar(GIVES * this.much + 0.075 * this.jerk) : null;
    const shake = this.part === 'drar' ? 0.006 : 0;
    let blade = null;
    const hand = { position: palm.getWorldPosition(V()), direction: V(0, 1, 0).applyQuaternion(palm.getWorldQuaternion(new THREE.Quaternion())) };
    if (!real) {
      const high = smooth(T.lifts, T.high, time) * (1 - smooth(T.lands, T.turns + 0.3, time));
      const drop = 0.5 * smooth(T.lands - 0.25, T.lands, time) * high;
      hand.position = spot(-0.55, 1.15, 0.45).lerp(spot(-0.35, 3.05 - drop, 0.25 + 0.4 * drop), high).lerp(spot(this.reach.x, this.aim?.y ?? this.reach.y, this.reach.z), held);
      hand.direction = spot(0, 0.3, 0.6).sub(spot(0, 0, 0)).normalize();
      blade = spot(0.1, 0.75, 0.55).lerp(spot(0.1, 0.8, -0.6 + 1.2 * drop), high).lerp(spot(-0.16, 1, 0.12), held).sub(spot(0, 0, 0)).normalize();
      if (held && this.jerk) blade.applyAxisAngle(V(c, 0, -s), 0.3 * this.jerk);
    }
    if (pulled) hand.position.add(pulled);
    if (shake) hand.position.x += shake * Math.sin(time * 31);
    if (held) hand.elbow = V(-c, -0.9, s); // albuen ut og ned, så armen ikke skjuler bladet
    if (!real || pulled) bendArm(bones, 'R', hand, at.turn);
    this.hilt ??= { position: V(), quaternion: new THREE.Quaternion() };
    const { hilt } = this;
    if (bones.Grep) { bones.Grep.getWorldPosition(hilt.position); bones.Grep.getWorldQuaternion(hilt.quaternion); }
    else { palm.getWorldPosition(hilt.position).addScaledVector(hand.direction, 0.08); hilt.quaternion.setFromUnitVectors(up, blade); }
    game.sword.taken = { ...hilt, size: mix(1.7, 1.15, held), glow: this.part === 'stille' ? 1 : 0.25 + 0.5 * this.much + 0.4 * this.jerk };
  }

  // --- Vennene ---

  // Bo rykker i kjettingene, river seg løs, løper rundt og hopper opp på ryggen hans.
  bo(delta, { chimp }) {
    const { at, time, clock, figure, game } = this;
    const { bo } = BLOCK;
    this.strain = Math.max(0, (this.strain ?? 0) - delta * 1.8);
    const ground = (x, z) => game.bane.groundAt(x, z);
    const to = V(at.x, this.floor + 2, at.z);
    if (time < T.breaks) {
      const tug = Math.sin(Math.PI * Math.min(1, this.strain));
      const way = turnTo(bo, BLOCK.headsman);
      Object.assign(chimp, { x: bo.x + 0.22 * tug * Math.sin(way), z: bo.z + 0.22 * tug * Math.cos(way), heading: way, ground: ground(bo.x, bo.z) + 0.03 * tug });
      const hand = (side) => chimp.spot(side * (0.62 + 0.06 * tug), 0.62 + 0.1 * tug, -0.12 - 0.12 * tug);
      chimp.update(delta, game.head, { look: to, hands: { L: hand(1), R: hand(-1) }, mood: 'brave' });
      return;
    }
    const [s, c] = [Math.sin(at.turn), Math.cos(at.turn)];
    if (this.part === 'mister') {
      // Slipper taket og lander ved siden av deg, klar til kamp.
      const t = smooth(0, 0.7, this.lost);
      const way = this.aim.way;
      this.hop ??= { x: chimp.x, z: chimp.z, y: chimp.ground };
      const down = { x: this.aim.x + 1.5 * Math.sin(way + 0.9), z: this.aim.z + 1.5 * Math.cos(way + 0.9) };
      Object.assign(chimp, { x: mix(this.hop.x, down.x, t), z: mix(this.hop.z, down.z, t), heading: turnTo(down, at) });
      chimp.ground = mix(this.hop.y, ground(chimp.x, chimp.z), t) + 0.5 * Math.sin(Math.PI * t);
      chimp.update(delta, game.head, { look: to, mood: 'brave', hands: t < 1 ? { L: chimp.spot(0.5, 1, 0.1), R: chimp.spot(-0.5, 1, 0.1) } : null });
      return;
    }
    // Hodet hans titter fram over skulderen.
    const shoulder = figure.bones.OverarmL?.getWorldPosition(V()) ?? V(at.x, this.floor + 2.2, at.z);
    const chest = (figure.bones.Bryst ?? figure.bones.Hode)?.getWorldPosition(V()) ?? shoulder.clone();
    const back = { x: chest.x + 0.56 * c - 0.4 * s, z: chest.z - 0.56 * s - 0.4 * c, y: shoulder.y + 0.2 };
    const t = Math.min(1, (time - T.breaks) / (T.lands - T.breaks));
    if (t < 1) {
      const side = { x: at.x - 1.9, z: at.z + 0.2 };
      const curve = (a, b, d) => (1 - t) ** 2 * a + 2 * t * (1 - t) * b + t * t * d;
      Object.assign(chimp, { x: curve(bo.x, side.x, back.x), z: curve(bo.z, side.z, back.z), heading: turnTo(chimp, at) });
      const leap = smooth(0.45, 1, t);
      chimp.ground = mix(ground(chimp.x, chimp.z), back.y, leap) + 0.55 * Math.sin(Math.PI * leap);
      chimp.update(delta, game.head, { look: to, moving: leap <= 0, mood: 'brave', hands: leap > 0 ? { L: chimp.spot(0.3, 1.2, 0.45), R: chimp.spot(-0.3, 1.2, 0.45) } : null });
      return;
    }
    const rock = 0.05 * Math.sin(clock * 7) + 0.05 * this.jerk;
    Object.assign(chimp, { x: back.x, z: back.z, ground: back.y + rock, heading: at.turn + 0.12 * Math.sin(clock * 5) });
    // Den ene armen ligger rundt halsen hans, og den andre holder armen som er fri.
    const spot = (right, high, ahead) => V(chest.x + right * c + ahead * s, chest.y + high, chest.z - right * s + ahead * c);
    const arm = { R: spot(-0.12, 0.2, 0.5), L: shoulder.clone().add(V(0.2 * c + 0.2 * s, -0.1, -0.2 * s + 0.2 * c)) };
    arm.R.way = V(-c, -0.25, s).normalize();
    arm.L.way = V(-0.5 * c + 0.3 * s, -0.8, 0.5 * s + 0.3 * c).normalize();
    chimp.update(delta, game.head, { look: V(game.head.x, game.head.y, game.head.z), hands: arm, roll: 0.12 * Math.sin(clock * 7), mood: 'brave' });
  }

  // Pip gjemmer hodet i armene, og piler vekk så snart Bo har ham.
  pip(delta, { chimp }) {
    const { time, game, at } = this;
    const { pip } = BLOCK;
    const safe = { x: pip.x - 1.6, z: pip.z + 1.2 }; // til den andre siden enn den veien de vakler, så du kan løpe rett bort
    const t = smooth(T.turns - 0.1, T.turns + 1.3, time + this.ran);
    const moving = t > 0 && t < 1;
    const { crown } = chimp.build;
    const cower = smooth(T.there, T.high, time) * (1 - smooth(T.turns - 0.4, T.turns, time));
    Object.assign(chimp, { x: mix(pip.x, safe.x, t), z: mix(pip.z, safe.z, t) });
    chimp.heading += wrap((moving ? turnTo(pip, safe) : turnTo(chimp, at)) - chimp.heading) * Math.min(1, delta * 8);
    chimp.ground = game.bane.groundAt(chimp.x, chimp.z) - 0.05 * cower;
    const shake = 0.012 * Math.sin(time * 37);
    const size = LIMBS.pip;
    const hand = (side) => chimp.spot(side * 0.16 * size, 0.42 * size, 0.24 * size).lerp(chimp.spot(side * 0.09 * size, (crown + shake) * size, 0.12 * size), cower);
    const cheer = t === 1 && ['løper', 'tar', 'drar'].includes(this.part);
    if (cheer) chimp.ground += 0.1 * Math.abs(Math.sin(this.clock * 6));
    chimp.update(delta, game.head, { look: cower > 0.5 ? chimp.spot(0, 0.05, 0.5) : V(at.x, this.floor + 2.4, at.z), moving, mood: t === 1 ? 'brave' : 'horror', roll: shake * 3 * cower, hands: moving ? null : { L: hand(1), R: hand(-1) } });
  }

  // Kjettingene fra vaktene til håndleddene til Bo, og stumpene som henger igjen etterpå.
  tether(delta) {
    const wrists = this.mate(0)?.chimp.figure.bones;
    for (const g of this.guards ?? []) {
      const { figure, link, stub, side } = g;
      if (g.fell !== undefined) g.fell += delta;
      else figure.play('Stå');
      figure.update(delta, this.game.head);
      figure.root.updateWorldMatrix(true, true);
      const wrist = wrists?.[side > 0 ? 'HåndL' : 'HåndR']?.getWorldPosition(V());
      link.visible = Boolean(wrist) && !this.loose;
      stub.visible = Boolean(wrist) && Boolean(this.loose);
      if (!wrist) continue;
      if (this.loose) {
        stub.position.copy(wrist);
        g.sway += (Math.sin(this.time * 5 + side) * 0.5 - g.sway) * Math.min(1, delta * 6);
        stub.rotation.set(Math.PI + g.sway, 0, 0.4 * g.sway);
        continue;
      }
      const from = V(g.x, this.floor + 1.05, g.z).lerp(wrist, 0.22); // vakten holder den foran seg
      if (!this.real) bendArm(figure.bones, side > 0 ? 'R' : 'L', { position: from, direction: wrist.clone().sub(from).normalize() }, figure.root.rotation.y);
      const way = wrist.sub(from);
      link.position.copy(from);
      link.scale.set(1, way.length(), 1);
      link.quaternion.setFromUnitVectors(up, way.normalize());
    }
  }

  // --- Du drar ---

  // Et trykk. Svarer sant så lenge scenen varer, så knappen ikke gjør noe annet imens.
  press() {
    if (!this.playing || this.part === 'mister') return false;
    if (this.part === 'drar') this.heave();
    return true;
  }

  heave() {
    const { game, hilt } = this;
    this.pressed++;
    this.idle = 0;
    this.much = Math.min(1, this.much + 1 / PULLS);
    this.jerk = 1;
    const rate = 0.85 + 0.75 * this.much;
    this.noise('knirk', hilt.position, 1.1, { level: 1.3, rate: rate * 1.2, reach: 6 });
    this.noise('armslag', hilt.position, 1.1, { level: 0.8, rate, reach: 5 });
    if (this.pressed % 4 === 2) this.noise('uhyre', this.at, 2.3, { level: 0.6, rate: 1.3, reach: 8 });
    game.spark?.(hilt.position.clone(), 6 + Math.round(10 * this.much));
    game.shudder?.(0.45 + 0.5 * this.much, 110);
  }

  pull(delta) {
    const { game } = this;
    if (this.part === 'stille') {
      if ((this.quiet += delta) > STILL) this.win();
      return;
    }
    this.idle += delta;
    this.much = Math.min(1, this.much + ITSELF * delta);
    this.tug();
    if (this.idle > HINTS * (this.asked ??= 1)) { this.idle = 0; this.asked++; game.sayPlain('Press A fast!', 2); }
    if (this.much >= 1) { this.part = 'stille'; this.quiet = 0; game.note.visible = false; game.sword.taken.glow = 1; }
  }

  // I brillene kan du også ta tak i skaftet og rykke.
  tug() {
    const { game, aim, hilt } = this;
    if (!game.inVR) return;
    this.hands ??= {};
    for (const [side, h] of Object.entries(game.hands())) {
      const far = -(h.position.x - aim.x) * Math.sin(aim.way) - (h.position.z - aim.z) * Math.cos(aim.way);
      if (!game.holding(side) || (this.hands[side] === undefined && h.position.distanceTo(hilt.position) > GRABS)) { delete this.hands[side]; continue; }
      this.hands[side] = Math.min(this.hands[side] ?? far, far);
      if (far - this.hands[side] > TUG) { this.hands[side] = far; this.heave(); }
    }
  }

  // Hendene dine holder rundt skaftet mens du drar. Uten dem i nærheten er de der de er.
  paws(hands) {
    const { game, hilt, part } = this;
    if (!['drar', 'stille'].includes(part) || !this.pressed) return null;
    if (!game.inVR) return null; // på skjerm dekker armen det du skal se
    const { way } = this.aim;
    const thumb = up.clone().applyQuaternion(hilt.quaternion);
    const out = { ...hands };
    for (const [side, along, off] of [['R', -0.1, -0.05], ['L', 0.1, 0.05]]) {
      // På skjerm holder bare den ene, ellers fyller armene hele bildet.
      if (game.inVR ? !(hands[side]?.position.distanceTo(hilt.position) < 0.8) : side === 'L') continue;
      const fingers = V(Math.sin(way) + (side === 'R' ? 0.5 : -0.5) * Math.cos(way), 0, Math.cos(way) - (side === 'R' ? 0.5 : -0.5) * Math.sin(way));
      fingers.addScaledVector(thumb, -fingers.dot(thumb)).normalize();
      const position = hilt.position.clone().addScaledVector(thumb, along).addScaledVector(fingers, -0.09).add(V(off * -Math.cos(way), 0, off * Math.sin(way)));
      out[side] = { position, direction: fingers, fingers, thumb: thumb.clone(), up: thumb.clone(), hold: 1, elbow: V(Math.cos(way) * (side === 'R' ? -1 : 1), -1.4, Math.sin(way) * (side === 'R' ? 1 : -1)) };
    }
    return out;
  }

  // Det løsner.
  win() {
    const { game } = this;
    this.part = 'mister';
    this.lost = 0;
    this.from = { ...this.at };
    game.sword.taken = null;
    game.stuck = false;
    this.noise('uhyre', this.at, 2.4, { level: 1.6, rate: 0.95, reach: 12 });
    game.shudder?.(1, 420);
    game.spark?.(this.hilt.position.clone(), 90);
    game.world.arena?.react('stor');
    game.wonSword();
  }

  // Vennene gjør som de vil igjen, og bølgen kan begynne.
  free() {
    for (const id of [0, 2]) { const mate = this.mate(id); if (mate) mate.led = null; }
    this.ready = Boolean(this.figure);
  }

  // Er han klar til å bli den første fienden? Da står monsteret akkurat der han sto.
  become(monster) {
    const { at } = this;
    monster.rise('boddel', { x: at.x, z: at.z }, true);
    monster.sunk = 0;
    monster.hunter.turn = at.turn;
    monster.show();
    this.wakes = true;
    this.finish();
  }

  finish() {
    this.part = 'over';
    this.left = 0;
    const { game } = this;
    game.stuck = false;
    game.sword.taken = null;
    this.meter.visible = this.shaft.visible = false;
    if (this.figure) this.figure.root.visible = false;
    for (const id of [0, 2]) { const mate = this.mate(id); if (mate) mate.led = null; }
  }

  // Vaktene som holdt Bo, kommer seg på beina igjen. take(vakt) gir monsteret som skal ta over for den, eller ingenting når det ikke er noe ledig.
  // Svarer nei når de ikke ligger der.
  wake(take) {
    if (!this.guards || this.part !== 'over' || !this.group.visible || this.guards.some((g) => g.fell === undefined)) return false;
    this.take = take;
    this.rising = 0;
    for (const { figure } of this.guards) Object.assign(figure.actions.Fall, { paused: false, timeScale: -1 }); // fallet baklengs
    return true;
  }

  // Oppe igjen. Fra nå av er de fiender som alle andre.
  stood() {
    for (const { figure, x, z } of this.guards) {
      const m = this.take({ x, z });
      if (!m) continue;
      m.rise('vakt', { x, z }, true);
      m.sunk = 0;
      m.hunter.turn = figure.root.rotation.y;
      m.show();
    }
    for (const g of this.guards) g.figure.root.visible = false;
    this.take = null;
    this.left = 0;
  }

  // Kjettingene synker ned i sanden når vaktene har reist seg, og vaktene også hvis de blir liggende.
  leave(delta) {
    if (!this.group.visible) return;
    if (this.wakes) {
      this.tether(delta);
      if (this.take && (this.rising += delta) > this.guards[0].figure.actions.Fall.getClip().duration) { this.stood(); this.wakes = false; }
      return;
    }
    this.left += delta;
    this.group.position.y = -1.2 * smooth(1, 1 + SINKS, this.left);
    this.tether(delta);
    if (this.left > 1 + SINKS) this.group.visible = false;
  }

  show(delta) {
    const { at, shaft: ray } = this;
    const lit = ray.material.uniforms.uShow;
    lit.value = THREE.MathUtils.clamp(lit.value + (this.ready ? -0.8 : 1.2) * delta, 0, 1);
    const away = turnTo(this.game.head, at);
    ray.position.set(at.x + 1.3 * Math.sin(away), this.floor - 0.1, at.z + 1.3 * Math.cos(away));
    ray.rotation.y = away + Math.PI;
    ray.visible = lit.value > 0;
    const { meter: m, game, hilt } = this;
    const { uniforms: u } = m.material;
    const on = this.part === 'drar' && !game.light;
    u.uShow.value = THREE.MathUtils.clamp(u.uShow.value + (on ? 5 : -6) * delta, 0, 1);
    m.visible = u.uShow.value > 0;
    if (!m.visible) return;
    u.uFull.value += (this.much - u.uFull.value) * Math.min(1, delta * 14);
    u.uKick.value = this.jerk;
    // Til siden for sverdet, så det ikke skjuler det du drar i.
    const { way } = this.aim;
    m.position.copy(hilt.position).add(V(-0.3 * -Math.cos(way), 0.02, -0.3 * Math.sin(way)));
    m.scale.setScalar(0.24 * (1 + 0.05 * Math.sin(this.time * 6)));
    m.lookAt(game.head);
    if (on) game.keyshow?.need('a', 'R');
  }

  dispose() {
    this.gone = true;
    if (this.playing) this.finish();
    this.figure?.dispose();
    for (const g of this.guards ?? []) { g.figure.dispose(); g.link.geometry.dispose(); g.stub.geometry.dispose(); }
    for (const m of this.irons ?? []) m.dispose();
    this.meter.geometry.dispose();
    this.shaft.geometry.dispose();
    this.shaft.material.dispose();
    this.meter.material.uniforms.uMap.value.dispose();
    this.meter.material.dispose();
    this.voice.stop?.();
    this.group.removeFromParent();
  }
}
