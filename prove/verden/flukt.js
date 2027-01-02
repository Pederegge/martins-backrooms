// Slutten: du setter deg i romjageren, starter den mens et romvesen prøver å knuse ruta, styrer den selv forbi kometene, finner jorda og setter hyperfart hjem.
// Vennene dine sitter rundt deg, se mannskap.js. Hjemme venter jungelen, og rulleteksten henger i verdensrommet, så dere flyr forbi den, se rulletekst.js.
import * as THREE from 'three';
import { WindowAttack } from '../monstre/vindu.js';
import { Cockpit } from './cockpit.js';
import { Fighter } from './jager.js';
import { Flight, NOSE } from './flytur.js';
import { Guns } from './jagerskudd.js';
import { CLEAR, Pursuers, SHIELD, loadPursuers } from './forfolgere.js';
import { Missiles } from './jagermissil.js';
import { Film } from './film.js';
import { Space, earth, planet, ringOf, shader } from './kosmos.js';
import { Crew } from './mannskap.js';
import { loadJungle } from './jungel.js';
import { loadApes } from './ape.js';
import { Credits, LONG } from './rulletekst.js';
import { Figures } from './stjernetegn.js';
import { won } from './ett-liv.js';
import { madeIt } from './lagret.js';
import { FRIENDS } from './apeliv.js';
import { note } from './funn.js';
import { finished } from './laaser.js';
import { home as gotHome } from './oppgaver.js';

const ROLLS = 19;         // så lenge er det minst kamp ute i rommet, i sekunder. Når skipene er borte også, blir det tomt og stille, og navnene kommer
const THINS = 5;          // så lenge etter det siste skipet er det steiner igjen
const [CLIMB, TUNNEL, HYPER, HOME] = [7.5, 7, 9, 11]; // sekunder i hver del av turen
const RISES = [3.1, 4.7]; // når cockpiten løfter seg opp rundt deg
const SEATED = 3.5;       // så langt ut i den første delen er du når du alt sitter der
const SHUT = [4.8, 5.7];  // når kalesjen legger seg over deg
const START = [-2.4, -2.9, -10]; // der jageren er når du ser den først
const LETGO = [2.3, 4.3]; // sekunder ut i tunnelen: når romvesenet mister taket, og når vingene begynner å slå seg ut
const LATE = 24;          // finner du ikke jorda på så lenge, gjør jageren det
const PATIENCE = 22;      // gjør du ikke noe, tar jageren det trinnet selv

const smooth = THREE.MathUtils.smoothstep;

// Hangaren du skytes ut av, kledd med de samme platene som romskipet. uAlong er hvor langt du har kommet.
const plates = { value: null };
const hangar = () => {
  plates.value ??= Object.assign(new THREE.TextureLoader().load(new URL('./bilder/romskip-vegg.webp', import.meta.url).href), { colorSpace: THREE.SRGBColorSpace, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 8 });
  return shader({ uAlong: { value: 0 }, uOn: { value: 0.15 }, uPlates: plates }, `uniform float uAlong, uOn; uniform sampler2D uPlates;
  void main() {
    float z = vP.z - uAlong;
    float k = vUv.x * 8.0, side = fract(k), far = -vP.z;
    float turn = floor(k);
    vec3 c = texture2D(uPlates, vec2(z / 5.0 + turn * 0.37, side)).rgb;
    c *= c * 0.5 + 0.35;
    // Lamper i ring rundt tunnelen hver åttende meter. Mellom dem er det mørkere.
    float ring = abs(fract(z / 8.0) - 0.5) * 8.0;
    float lit = exp(-ring * 0.8);
    c *= (0.2 + 0.85 * lit) * mix(vec3(0.5, 0.8, 0.75), vec3(0.75, 1.0, 0.95), lit) * (0.45 + 0.75 * uOn);
    float rib = smoothstep(0.42, 0.36, ring);
    c = mix(c, vec3(0.03, 0.035, 0.036), rib);
    c += vec3(0.5, 0.95, 0.85) * smoothstep(0.09, 0.05, ring) * smoothstep(0.5, 0.42, abs(side - 0.5)) * uOn * 0.8;
    // Kantene mellom sidene er mørke, og gulvet har to lysende spor.
    c *= smoothstep(0.0, 0.06, min(side, 1.0 - side)) * 0.8 + 0.2;
    c = mix(c, vec3(0.012, 0.022, 0.02), smoothstep(12.0, 95.0, far));
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }`, { side: THREE.BackSide });
};

const hatch = () => shader({ uOpen: { value: 0 }, uOn: { value: 0.15 } }, `uniform float uOpen, uOn;
  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    // Seks blader som skrur seg fra hverandre.
    float a = atan(p.y, p.x) + uOpen * 1.2;
    float part = mod(a, 1.0472) - 0.5236;
    float edge = length(p) * cos(part);
    if (edge < uOpen * 0.95) discard;
    float seam = smoothstep(0.03, 0.0, abs(part) * length(p)) + smoothstep(0.035, 0.0, edge - uOpen * 0.95) * step(0.01, uOpen);
    vec3 c = vec3(0.03, 0.05, 0.046) * (0.5 + texture2D(uNoise, p * 0.7).r) + vec3(0.1, 1.0, 0.5) * seam * uOn * 0.8;
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }`);


export class Finale extends Film {
  // Vennene kommer med i samleboka når dere er hjemme.
  remember() { note(...FRIENDS.map((f) => `venn-${f.name}`), 'venn-alle'); }

  // seated er sant når du alt har sett dere løpe om bord, se tilskipet.js. Da sitter du i setet når det blir lyst.
  constructor(game, { seated = false } = {}) {
    super(game, 900); // galaksen er mye lenger unna enn noe annet i spillet
    this.part = 'inn';    // inn, knapper, tunnel, fly, sikte, hyper, hjem og jungel
    this.hands = true;    // hendene dine skal synes her
    loadJungle(game.renderer); // begge skal være klare når du lander
    loadApes().catch(() => {});
    loadPursuers(game.renderer).catch(() => {}); // skipene som kommer etter dere ute i rommet
    this.seated = seated;
    this.time = seated ? SEATED : 0; // sekunder i denne delen
    this.speed = 0;
    this.along = 0;
    this.clock = 0;
    this.power = 0.04;    // strømmen i cockpiten, opp til 1
    this.done = 0;        // så mange trinn er gjort
    this.idle = 0;
    this.space();
    this.cockpit = new Cockpit(game, this.group);
    this.locked = false;  // sant når jorda er i siktet, og bare den store knappen gjenstår
    this.fighter = new Fighter(game, this.cockpit.root);
    this.window = this.cockpit.window;
    this.crew = new Crew(game, this.cockpit.root);
    this.credits = new Credits(this.flight);
    this.figures = new Figures(this.flight);
    for (const e of game.sound.emitters) game.sound.remove(e);
    // Nøkkelen først og den store knappen sist. Spakene og de andre knappene kommer i ny rekkefølge hver gang.
    const [key, left, right, a, b, c, launch] = this.cockpit.list;
    const mixed = (list) => list.map((c) => [Math.random(), c]).sort((a, b) => a[0] - b[0]).map(([, c]) => c);
    this.steps = [key, ...mixed([left, right]), ...mixed([a, b, c]), launch];
    this.launch = launch;
    this.cockpit.draw(['NO POWER'], { colour: '#ff5a3a' });
    if (!seated) game.say('Get in!', 4);
    game.sound.once('alarm');
  }

  space() {
    this.stars = new Space(this.group);
    this.sun = new THREE.Vector3(-0.6, 0.35, 0.7);
    this.sunny = this.sun.clone(); // og lyset på de andre planetene
    const ball = new THREE.SphereGeometry(1, 72, 48);
    this.giant = new THREE.Mesh(ball, planet(1, this.sunny));
    this.giant.rotation.z = 0.35;
    this.giant.add(ringOf());
    this.moon = new THREE.Mesh(ball, planet(2, this.sunny));
    this.earth = earth(this.sun);
    this.hangar = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 6.5, 130, 8, 1, true).rotateX(Math.PI / 2).translate(0, 0, -45), hangar());
    this.hatch = new THREE.Mesh(new THREE.CircleGeometry(6.6, 8), hatch());
    this.hatch.position.z = -60;
    // Den lukkede porten bak deg, så tunnelen ikke er åpen bakover.
    this.back = new THREE.Mesh(new THREE.CircleGeometry(6.6, 8), hatch());
    this.back.position.z = 13;
    this.back.rotation.set(0, Math.PI, 0);
    this.group.add(this.hangar, this.hatch, this.back);
    // Det som er langt borte, svinger når du styrer.
    this.flight = new Flight(this.game, this.group, { onHit: (o) => this.crash(o) });
    this.guns = new Guns(this.game, this.flight);
    this.missiles = new Missiles(this.game, this.flight, this.guns);
    this.flight.onPass = (o) => this.game.sound.from('kast', this.flight.field.localToWorld(o.at.clone()), { level: 1.6, rate: o.comet ? 0.55 : 0.75, reach: 6 });
    this.flight.away.add(this.stars.sky, this.stars.galaxy, this.stars.sun, this.giant, this.moon, this.earth);
    this.giant.visible = this.moon.visible = this.earth.visible = false;
    this.stars.galaxy.position.set(-150, 95, -330);
    this.stars.galaxy.rotation.set(-0.95, 0.42, 0.2);
    this.stars.sun.position.set(210, 60, -300);
    this.group.updateMatrixWorld(true);
    // Lyset i verden følger retningen du satte deg i.
    this.turned = this.sun.clone();
  }

  // Bryteren som skal tas i nå, eller null.
  wanted() { return this.part === 'knapper' ? this.steps[this.done] ?? null : this.wait ? this.launch : null; }

  go(part) {
    this.part = part;
    this.time = this.idle = 0;
    this.wait = this.locked = false;
    this.draw();
  }

  draw() {
    const c = this.wanted();
    const { cockpit } = this;
    if (this.part === 'knapper') cockpit.draw(c.words, { icon: c.name ?? c.kind, done: this.done, of: this.steps.length, colour: '#ff7a5a' });
    else if (this.wait) cockpit.draw(['HIT', 'LAUNCH'], { icon: 'start' });
    else if (this.part === 'fly' && !this.calm && this.chasers?.sent && !this.chasers.over && !this.chasers.downed) {
      const { left, shield, dead } = this.chasers;
      cockpit.draw(dead > 0 ? ['SHIELDS', 'DOWN!'] : left ? ['CANNONS', `${left} LEFT`] : ['SHOOT', 'THE GLASS!'], { label: 'SHIELDS', done: Math.max(0, shield), of: SHIELD, colour: shield < 2 ? '#ff7a5a' : undefined });
    } else cockpit.draw({ tunnel: ['HOLD ON!'], fly: this.calm ? ['ALL CLEAR'] : this.chasers?.over || !this.chasers?.sent ? (this.flight.leaving && !this.chasers?.over ? ['ALL', 'QUIET'] : ['SHOOT', 'ROCKS']) : this.chasers.luck ? ['COMET', 'HIT IT!'] : ['DIRECT', 'HIT!'], sikte: ['FIND', 'EARTH'], hyper: ['HYPERSPEED'], hjem: ['EARTH'] }[this.part] ?? ['']);
  }

  // Et trinn er gjort.
  next() {
    const { game } = this;
    this.idle = 0;
    game.shudder?.(0.7, 90);
    if (this.wait) {
      game.sound.once('hyper');
      this.go('hyper');
      game.sound.shine('stor', HYPER);
      return;
    }
    game.sound.once('knapp');
    this.done++;
    this.power = 0.04 + 0.96 * (this.done / this.steps.length);
    if (this.done === 4) game.say('“The glass is cracking!”', 2.2);
    if (this.done < this.steps.length) { this.draw(); return; }
    game.sound.once('pod');
    this.go('tunnel');
  }

  attack() {
    this.enemy = new WindowAttack(this.window, this.game.context, {
      width: 1.6, height: 0.8,
      onHit: (hard) => {
        this.cockpit.hit(hard);
        this.game.shudder?.(hard, 130);
        if (Math.random() < 0.25) this.game.sound.once('metall');
      },
    });
  }

  once(name, when) {
    this.heard ??= new Set();
    if (this.time < when || this.heard.has(this.part + name + when)) return;
    this.heard.add(this.part + name + when);
    this.game.sound.once(name);
  }

  update(delta) {
    const { game, cockpit } = this;
    this.time += delta;
    this.clock += delta;
    this.idle += delta;
    const want = this.wanted();
    const { done, touched } = cockpit.read(delta, want);
    if (touched) game.sound.once('metall');
    if (want && !done && this.idle > PATIENCE) { cockpit.finish(want); this.next(); } else if (done) this.next();
    const set = (mesh, name, value) => { mesh.material.uniforms[name].value = value; };
    const { part, time } = this; // leses etter trykket, for det kan ha startet en ny del

    // Jageren glir inn under deg og løfter seg opp til du sitter i den. Hodet ditt og rommet står stille, så ingen blir kvalme.
    const glide = part === 'inn' ? 1 - smooth(time, 0.5, RISES[0] + 0.1) : 0;
    const sunk = part === 'inn' && !this.seated ? 1 - smooth(time, ...RISES) : 0;
    cockpit.root.position.set(START[0] * glide, START[1] * sunk, START[2] * glide);
    cockpit.root.rotation.set(0, -0.8 * glide, 0);
    if (part === 'inn') {
      if (this.seated) this.fade(1 - smooth(time, SEATED + 0.2, SEATED + 0.8));
      this.once('pod', 0.3);
      this.once('metall', SHUT[1] - 0.15);
      this.once('torden', SHUT[1] - 0.1);
      this.once('summing', 5.6);
      if (time > SHUT[1] - 0.1 && !this.slammed) { this.slammed = true; game.shudder?.(1, 180); cockpit.hit(1); }
      if (time > CLIMB - 1.4 && !this.enemy) this.attack();
      if (time > CLIMB) this.go('knapper');
    }
    // Jageren rister når den skytes ut, og aller mest i superfarten.
    const flown = part === 'fly' || part === 'sikte';
    const { shake } = game;
    shake.update(delta, part === 'tunnel' ? 0.6 * smooth(time, 0.6, 1.6) * (1 - 0.6 * smooth(time, TUNNEL - 1.5, TUNNEL)) : flown ? Math.max(0.2 * (1 - smooth(this.flight.age, 0, 2)), 0.05, this.flight.bump ** 2) : part === 'hyper' ? smooth(time, 0, 1.6) * (1 - smooth(time, HYPER - 0.7, HYPER)) : 0);
    if (part !== 'inn') shake.move(cockpit.root, 0.014, 0.006);
    this.crew.update(delta, part, Boolean(this.enemy) || this.flight.bump > 0.3 || (part === 'fly' && Boolean(this.chasers?.ships.length)), time);
    const open = part === 'inn' ? 1 - smooth(time, ...SHUT) ** 2 : 0;
    const busy = part === 'knapper';
    const alarm = part === 'inn' ? smooth(time, 5.2, 6.5) : busy ? 1 : part === 'tunnel' ? 1 - smooth(time, 0.5, 3) : flown ? smooth(this.flight.bump, 0.1, 0.5) : 0;
    if (busy && this.clock - (this.rang ?? -9) > 7) { this.rang = this.clock; game.sound.once('alarm'); }
    if (this.enemy) {
      this.enemy.update(delta, busy ? Math.min(1, 0.15 + this.done / this.steps.length + this.idle * 0.012) : part === 'tunnel' && !this.loose ? 1 : 0.1, game.head);
      // Når motorene tenner, mister det taket og blir slynget bakover, forbi kalesjen. Det ytterste glasset blåser av.
      if (part === 'tunnel' && time > 0.3 && !this.clings) { this.clings = true; game.say('It won\'t let go!', 2); }
      if (part === 'tunnel' && time > LETGO[0] && !this.loose) {
        this.loose = true;
        this.enemy.letGo();
        game.sound.once('hyper');
      }
      if (part === 'tunnel' && time > LETGO[1]) this.enemy.glass.mesh.visible = false;
      if (this.enemy.gone || (part !== 'tunnel' && this.loose)) {
        this.enemy.stop();
        this.enemy.glass.mesh.visible = false;
        this.enemy = null;
      }
    }
    const outside = part === 'inn' || busy ? 0 : part === 'tunnel' ? smooth(time, 2, 4) : 1;
    const warp = part === 'hyper' ? smooth(time, 0.2, 2.6) * (1 - smooth(time, HYPER - 0.9, HYPER)) : 0;
    const { uOutside } = cockpit.uniforms;
    uOutside.value.set(0.05, 0.1, 0.08).lerp(warp > 0.2 ? new THREE.Vector3(0.35, 0.6, 1.1) : new THREE.Vector3(0.42, 0.38, 0.36), outside);
    const flying = part !== 'inn' && !busy;
    cockpit.update(delta, { power: this.power, alarm, wanted: this.wanted(), waited: this.idle, open, sight: !flying || this.enemy || this.calm ? 0 : 1, // borte mens rulleteksten går, så den kan leses
      speed: warp + 0.1, stick: part === 'tunnel' ? Number(time > LETGO[1]) : flown ? 1 : 0 });
    // Vingene slår seg ut når romvesenet er borte, og mens du fortsatt er i tunnelen.
    if (part === 'tunnel') this.once('metall', LETGO[1] + 0.4);
    const space = outside > 0 && part !== 'tunnel' ? 1 : outside * 0.5;
    const mixed = (a, b) => a.map((v, i) => v + (b[i] - v) * space);
    const way = part === 'hjem' ? this.sun.clone().applyQuaternion(this.group.quaternion.clone().invert()) : new THREE.Vector3(0.45, 0.75, space ? -0.4 : 0.3);
    this.fighter.update(cockpit.uniforms.uCab.value, {
      wings: part === 'tunnel' ? smooth(time, LETGO[1] + 0.3, LETGO[1] + 2.2) : flying ? 1 : 0,
      thrust: part === 'inn' ? 0.35 : busy ? 0.2 + 0.3 * this.power : warp > 0.1 ? 1.6 : 1,
      air: warp > 0.2 ? [0.12, 0.2, 0.34] : mixed([0.12, 0.17, 0.155], [0.07, 0.075, 0.095]), sun: mixed([0.6, 0.72, 0.68], [1.5, 1.36, 1.15]), way,
    });
    // Stripene fra vingene er tydeligst når du svinger hardt. Skallet slår ut når hyperfarten tar av, og ligger tynt rundt deg inn mot jorda.
    const { flight, fighter } = this;
    const turning = flown ? Math.min(1, Math.hypot(flight.yaw - (this.was?.[0] ?? flight.yaw), flight.pitch - (this.was?.[1] ?? flight.pitch)) / Math.max(delta, 0.001) * 1.6) : 0;
    this.was = [flight.yaw, flight.pitch];
    const inn = part === 'hjem' ? smooth(time, HOME * 0.35, HOME * 0.8) : 0;
    fighter.trails.update(delta, { tips: fighter.tips(), much: flown ? 0.22 + 0.6 * turning : part === 'hyper' ? 0.5 + 0.5 * warp : 0.75 * inn, speed: Math.min(60, Math.max(this.speed, 8)), yaw: flight.yaw, pitch: flight.pitch });
    const burst = part === 'hyper' ? smooth(time, 0.5, 2.4) : 0;
    if (part === 'hjem') fighter.vapour.update(0.25, 0.16 * inn);
    else fighter.vapour.update(burst, burst > 0 && burst < 1 ? 0.4 * smooth(burst, 0, 0.25) * (1 - smooth(burst, 0.45, 1)) : 0);
    set(this.hangar, 'uOn', 0.2 + 0.8 * this.power);
    set(this.hatch, 'uOn', 0.2 + 0.8 * this.power);
    this.back.position.z = 13 + (part === 'tunnel' ? this.along : 0);

    const top = { inn: 0, knapper: 0, tunnel: 26, fly: 0, sikte: 0, hyper: 300, hjem: 4 }[part];
    if (flown) this.speed = this.flight.speed * 0.6;
    else this.speed += (top - this.speed) * Math.min(1, delta * (part === 'tunnel' ? 0.6 : 1.4));
    this.along += this.speed * delta;
    set(this.hangar, 'uAlong', this.along);
    const home = part === 'hjem';
    this.stars.update(delta, { show: outside, warp, speed: this.speed, galaxy: home ? 0 : flown ? 0.55 - 0.4 * smooth(this.rolled ?? 0, 0, 2.5) : part === 'hyper' ? 0.15 * (1 - smooth(time, 1, 2.5)) : 1, sun: home ? 0 : 1 });

    if (part === 'tunnel') {
      set(this.hatch, 'uOpen', smooth(time, 0.2, 2.6));
      this.hangar.position.z = Math.max(0, this.along - 45);
      this.hatch.position.z = -60 + this.along * 0.9;
      if (time > TUNNEL) { this.hangar.visible = this.hatch.visible = this.back.visible = false; this.chase(); this.go('fly'); this.flight.begin(); game.say(game.inVR ? 'Grab the stick!' : 'Steer: W A S D', 5); }
    }
    if (flown) this.steer(delta);
    else cockpit.aim(null);
    if (part === 'hyper') {
      // Alt utenfor blir revet bakover når farten kommer.
      const rip = time * time * 90;
      this.giant.position.z += rip * delta;
      this.moon.position.z += rip * delta;
      if (time > 1.6) this.giant.visible = this.moon.visible = this.earth.visible = false;
      if (this.flight.flying) this.flight.rush(delta, rip * 0.5);
      this.stars.stars.rotation.x *= Math.exp(-delta * 2.5);
      this.stars.stars.rotation.y *= Math.exp(-delta * 2.5);
      if (time > 3 && this.flight.flying) { this.flight.straight(); this.stars.stars.rotation.set(0, 0, 0); } // ingen ser himmelen nå
      if (time > HYPER) {
        const { quest } = game;
        if (quest.single) game.say(won(quest), 8);
        else { madeIt(); finished(); gotHome(); this.remember(); quest.storyDone = true; } // neste gang du er i lobbyen, begynner alt på nytt, se open() i spill.js
        this.go('hjem');
      }
    }
    if (home || (part === 'hyper' && time > HYPER - 0.9)) this.approach(delta, part === 'hyper' ? 0 : time);
    if (part === 'hjem') {
      this.fade(smooth(time, HOME - 1.4, HOME - 0.2));
      this.once('pod', HOME - 1.6);
      if (time > HOME) this.land();
    }
  }

  // Du styrer. Først forbi steiner og kometer, og så skal jorda midt i siktet.
  steer(delta) {
    const { game, cockpit, flight, part, time } = this;
    this.giant.visible = this.moon.visible = true;
    this.giant.scale.setScalar(44);
    this.giant.position.set(105 - flight.age * 0.3, -30, -210 + flight.age);
    this.moon.scale.setScalar(5);
    this.moon.position.set(-34, -4, -130 + flight.age * 0.7);
    this.giant.rotation.y += delta * 0.02;
    this.stars.galaxy.rotation.z += delta * 0.004;
    const goal = part === 'sikte' ? this.target : null;
    const { turned, climbed, locked } = flight.update(delta, cockpit.steer(delta), { goal, steady: this.locked, late: goal && time > LATE, sun: this.sunny.set(-0.6, 0.35, 0.7) });
    const armed = !this.wait && !this.calm && flight.age > 0.5 && !(this.chasers?.dead > 0);
    this.guns.update(delta, { able: armed, mouse: cockpit.mouse });
    this.missiles.update(delta, { able: armed });
    const sun = this.sunny.clone().applyQuaternion(flight.away.getWorldQuaternion(new THREE.Quaternion()));
    this.guns.sun.value.copy(sun);
    this.chasers?.update(delta, { sun });
    if (!this.told && flight.age > 5) { this.told = true; if (this.guns.shots < 3 && time < CLEAR + 2) game.say(game.inVR ? 'Right trigger: shoot!' : 'Space: shoot!', 3); }
    // Dere er ute av steinene, og det blir stille et lite øyeblikk. Så kommer det store skipet.
    if (part === 'fly' && time > CLEAR && !flight.leaving) { flight.leaving = true; this.draw(); }
    if (part === 'fly' && time > CLEAR + 2.6 && !this.lost && !this.chasers.sent) { this.lost = true; game.say('Did we lose them?', 2.4); }
    if (part === 'fly' && this.chasers.sent && !this.armed && (this.waits = (this.waits ?? 0) + delta) > 3.4) { this.armed = true; if (!this.missiles.shots) game.say(game.inVR ? 'Left trigger: missiles!' : 'E: missiles!', 4); }
    // Det nære støvet svinger litt med og retter seg inn etter jageren igjen.
    const { rotation } = this.stars.stars;
    const slack = Math.exp(-delta * 1.2);
    rotation.set(NOSE + (rotation.x - NOSE - climbed) * slack, (rotation.y - turned) * slack, 0);
    this.sunny.applyQuaternion(flight.away.getWorldQuaternion(new THREE.Quaternion()));
    this.sun.copy(this.sunny);
    if (this.rolled !== undefined) this.figures.update(delta, this.target);
    if (part === 'fly') {
      if (this.chasers.over) { flight.leaving = true; this.quiet = (this.quiet ?? 0) + delta; }
      if (time > ROLLS && this.quiet > THINS) { if (!this.calm) { this.calm = true; this.rolled = 0; this.draw(); this.glimpsed(); } this.rolled += delta; this.credits.update(delta); }
      if (this.target) this.shows(delta, 5 + 11 * smooth(this.rolled, 0, LONG)); // et lite, blått lys som vokser mens navnene går
      if (this.calm && this.rolled > LONG && !flight.threat()) this.find();
      return;
    }
    const way = flight.heading(...goal);
    this.shows(delta, 16 + 10 * smooth(time, 0, 8));
    cockpit.aim(way.clone().applyQuaternion(flight.away.quaternion), this.locked ? 1 : Math.min(0.98, flight.aimed / 1.4));
    if (!locked || this.locked) return;
    this.locked = this.wait = true;
    this.idle = 0;
    this.draw();
    game.sound.once('ping');
    game.shudder?.(0.6, 120);
    game.say('Hit LAUNCH!', 5);
  }

  // Jorda på himmelen, der dere skal. big er hvor stor den er.
  shows(delta, big) {
    this.earth.position.copy(this.flight.heading(...this.target)).multiplyScalar(420);
    this.earth.rotation.y += delta * 0.03;
    this.earth.scale.setScalar(big);
  }

  // Steinene tynnes ut, og langt borte, et stykke unna kursen din, lyser jorda. Den er der hele veien, så dere flyr mot den.
  glimpsed() {
    const { flight } = this;
    this.target = [flight.yaw > 0 ? Math.max(-0.45, flight.yaw - 0.55) : Math.min(0.45, flight.yaw + 0.55), flight.pitch > 0.12 ? flight.pitch - 0.2 : 0.2];
    this.earth.visible = true;
    this.earth.rotation.set(0.55, -1.75, 0.12);
    this.game.say('Look! Earth!\nFollow the blue light.', 4);
  }

  // Så nær at dere kan stille inn kursen.
  find() {
    this.calm = false;
    this.go('sikte');
    this.flight.leaving = true;
    this.game.sound.once('ping');
    this.game.say('Aim at EARTH!', 4);
  }

  // Romvesenene kommer etter dere i det store skipet sitt.
  chase() {
    this.chasers = new Pursuers(this.game, this.flight, this.guns, { group: this.window, width: 1.6, height: 0.8 }, {
      onHit: () => { this.flight.bump = Math.max(this.flight.bump, 0.75); this.crash(); },
      onChange: () => this.draw(),
      onWave: () => { this.flight.bump = Math.max(this.flight.bump, 0.7); this.cockpit.hit(0.8); this.game.say('YEAH!', 2.5); },
    });
  }

  // Du traff noe.
  crash() {
    this.cockpit.hit(1);
    this.game.shudder?.(1, 260);
    this.game.sound.once('metall');
    this.game.sound.once('stot');
    this.game.sound.once('alarm');
  }

  fade(dark) {
    const { veil } = this.game;
    veil.visible = dark > 0;
    veil.material.opacity = dark;
  }

  // Bildet er mørkt. Du er hjemme, på toppen av den store jungelen, der slutten spilles. Resten står i toppliv.js.
  land() { this.game.whisk({ to: 'jungel', dark: true, home: true, film: 'hjemme' }); }

  // Jorda kommer mot deg med natta først. Så går sola opp bak kanten, og du flyr inn over dagen.
  approach(delta, t) {
    const near = 1 - Math.exp(-t * 0.3);
    const rise = smooth(t, 1, HOME + 9);
    this.earth.visible = this.moon.visible = true;
    this.earth.scale.setScalar(11.7 + 72 * near + t * 0.15); // like stor som den var da dere siktet
    this.earth.position.set(4 + 26 * near, -5 - 48 * near, -190);
    // Europa ligger mot deg, og kloden snurrer sakte.
    this.earth.rotation.set(0.55, -1.75 + t * 0.012, 0.12);
    this.sun.set(-0.85 + 0.25 * rise, 0.3 + 0.35 * rise, -0.75 + 1.35 * rise).normalize().applyQuaternion(this.group.quaternion);
    this.moon.scale.setScalar(1 + 5 * near);
    this.moon.position.set(-70 * near - 6, 52 * near + 3, -210);
  }

  dispose() {
    this.crew.dispose();
    this.enemy?.stop();
    this.guns.dispose();
    this.missiles.dispose();
    this.chasers?.dispose();
    this.fighter.dispose();
    this.cockpit.dispose();
    this.credits.dispose();
    this.figures.dispose();
    super.dispose();
  }
}
