// Slutten: du setter deg i romjageren, starter den mens et romvesen prøver å knuse ruta, styrer den selv forbi kometene, finner jorda og setter hyperfart hjem.
// De av vennene dine som klarte seg, sitter bak deg. Hjemme venter jungelen, og rulleteksten kommer mens dere leker der.
import * as THREE from 'three';
import { WindowAttack } from '../monstre/vindu.js';
import { Cockpit } from './cockpit.js';
import { Fighter } from './jager.js';
import { Flight, NOSE } from './flytur.js';
import { Film } from './film.js';
import { Space, canvasTexture, earth, planet, ringOf, shader } from './kosmos.js';
import { Homecoming } from './hjemkomst.js';
import { Crew } from './mannskap.js';
import { loadJungle } from './jungel.js';
import { loadApes } from './ape.js';
import { LOGO, logoImage } from './logo.js';
import { won } from './ett-liv.js';
import { madeIt } from './lagret.js';
import { did } from './oppgaver.js';

const [CLIMB, TUNNEL, FLY, HYPER, HOME] = [7.5, 7, 40, 9, 11]; // sekunder i hver del av turen
const RISES = [3.1, 4.7]; // når cockpiten løfter seg opp rundt deg
const SHUT = [4.8, 5.7];  // når kalesjen legger seg over deg
const START = [-2.4, -2.9, -10]; // der jageren er når du ser den først
const LETGO = [0.5, 2.6]; // sekunder ut i tunnelen: når romvesenet mister taket, og når vingene begynner å slå seg ut
const LATE = 24;          // finner du ikke jorda på så lenge, gjør jageren det
const COMES = 1.2;        // sekunder fra du sitter der til romvesenet er ved ruta
const [ROLLS, CREDITS] = [4, 34]; // sekunder ut i verdensrommet før rulleteksten begynner, og hvor lenge den varer
const [AWAY, TALL] = [30, 60]; // hvor langt foran jageren den er, og hvor lang, i meter. Steiner som er nærmere, går foran den
const [LOW, HIGH] = [-1.5, 15]; // den kommer opp bak dashbordet, og er borte så høyt oppe
const SETTLED = 7;        // sekunder hjemme før den varme musikken kommer
const PATIENCE = 22;      // gjør du ikke noe, tar jageren det trinnet selv
const LOGO_WIDE = 860;    // logoen øverst i rulleteksten, i bildepunkter
const LOGO_HIGH = 190;    // plassen den får, regnet som en linje tekst
const TEXT = [
  ['', LOGO_HIGH],
  ['Ideas, maps and monsters', 44], ['Martin', 84], ['', 40],
  ['Made together with', 44], ['Dad', 84], ['', 40],
  ['Code, pictures and sound', 44], ['Claude', 84], ['', 40],
  // Lisensen (CC BY 4.0) krever at de som tok opp sjimpansene, er nevnt.
  ['Wild chimpanzee recordings (changed)', 34], ['Schel et al. 2013, PLoS ONE, CC BY 4.0', 34], ['', 40],
  // Lisensen krever at fiolinistene er nevnt.
  ['Violin', 44], ['John Garner', 56], ['MinJi Kim', 56], ['Ko Donghwi (Team DR)', 56], ['Bach Violin Dataset, CC BY 3.0, edited', 32],
];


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
  // friends er hvem av vennene som er med, se apeliv.js.
  constructor(game, friends = []) {
    super(game, 900); // galaksen er mye lenger unna enn noe annet i spillet
    this.part = 'inn';    // inn, knapper, tunnel, fly, sikte, hyper, hjem og jungel
    this.friends = friends;
    this.hands = true;    // hendene dine skal synes her
    loadJungle(game.renderer); // begge skal være klare når du lander
    loadApes().catch(() => {});
    this.time = 0;        // sekunder i denne delen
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
    this.crew = new Crew(game, this.cockpit.root, friends);
    this.credits();
    for (const e of game.sound.emitters) game.sound.remove(e);
    // Nøkkelen først og den store knappen sist. Spakene og de andre knappene kommer i ny rekkefølge hver gang.
    const [key, left, right, a, b, c, launch] = this.cockpit.list;
    const mixed = (list) => list.map((c) => [Math.random(), c]).sort((a, b) => a[0] - b[0]).map(([, c]) => c);
    this.steps = [key, ...mixed([left, right]), ...mixed([a, b, c]), launch];
    this.launch = launch;
    this.cockpit.draw(['NO POWER'], { colour: '#ff5a3a' });
    game.say('Get in!', 4);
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

  // Rulleteksten stiger opp mellom kometene foran jageren.
  credits() {
    const { pen, map } = canvasTexture(1024, 2048);
    pen.textAlign = 'center';
    pen.lineJoin = 'round';
    logoImage().then((logo) => { pen.drawImage(logo, 512 - LOGO_WIDE / 2, 20, LOGO_WIDE, LOGO_WIDE / LOGO); map.needsUpdate = true; }, () => {});
    let y = 20;
    for (const [text, size] of TEXT) {
      y += size * 1.15;
      pen.font = `800 ${size}px system-ui, sans-serif`;
      // En mørk kant, så den kan leses mot løvet også.
      Object.assign(pen, { fillStyle: '#ffe39a', strokeStyle: 'rgba(10, 16, 10, 0.75)', lineWidth: 6 + size * 0.1 });
      if (text) { pen.strokeText(text, 512, y); pen.fillText(text, 512, y); }
      y += size * 0.3;
    }
    this.lines = TALL * (y / 2048); // så langt ned på bildet det er tekst, i meter
    map.anisotropy = 4;
    this.crawl = new THREE.Mesh(new THREE.PlaneGeometry(TALL / 2, TALL), new THREE.ShaderMaterial({
      uniforms: { uMap: { value: map }, uFrom: { value: 0 }, uTo: { value: 1 } }, transparent: true, depthWrite: false,
      vertexShader: 'varying vec2 vUv; varying float vY; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vY = (modelMatrix[3].y + position.y); gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: 'uniform sampler2D uMap; uniform float uFrom, uTo; varying vec2 vUv; varying float vY; void main() { vec4 t = texture2D(uMap, vUv); gl_FragColor = vec4(t.rgb, t.a * smoothstep(uFrom, uFrom + 2.0, vY) * smoothstep(uTo, uTo - 4.0, vY));\n#include <colorspace_fragment>\n}',
    }));
    this.crawl.renderOrder = 5;
    this.crawl.visible = false;
    this.crawl.frustumCulled = false;
    this.group.add(this.crawl);
    this.crawlMap = map;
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
    else cockpit.draw({ tunnel: ['HOLD ON!'], fly: ['STEER', 'CLEAR'], sikte: ['FIND', 'EARTH'], hyper: ['HYPERSPEED'], hjem: ['EARTH'] }[this.part] ?? ['']);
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
    if (this.home) { this.visit(delta); return; }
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
    const sunk = part === 'inn' ? 1 - smooth(time, ...RISES) : 0;
    cockpit.root.position.set(START[0] * glide, START[1] * sunk, START[2] * glide);
    cockpit.root.rotation.set(0, -0.8 * glide, 0);
    if (part === 'inn') {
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
    this.crew.update(delta, part, Boolean(this.enemy) || this.flight.bump > 0.3);
    const open = part === 'inn' ? 1 - smooth(time, ...SHUT) ** 2 : 0;
    const busy = part === 'knapper';
    const alarm = part === 'inn' ? smooth(time, 5.2, 6.5) : busy ? 1 : part === 'tunnel' ? 1 - smooth(time, 0.5, 3) : flown ? smooth(this.flight.bump, 0.1, 0.5) : 0;
    if (busy && this.clock - (this.rang ?? -9) > 7) { this.rang = this.clock; game.sound.once('alarm'); }
    if (this.enemy) {
      this.enemy.update(delta, busy ? Math.min(1, 0.15 + this.done / this.steps.length + this.idle * 0.012) : 0.1, game.head);
      // Når motorene tenner, mister det taket og blir slynget bakover, forbi kalesjen. Det ytterste glasset blåser av.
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
    cockpit.update(delta, { power: this.power, alarm, wanted: this.wanted(), waited: this.idle, open, sight: !flying || this.enemy ? 0 : this.crawl.visible ? 0.25 : 1, // svakt mens rulleteksten går, så den kan leses
      speed: warp + 0.1, stick: part === 'tunnel' ? Number(time > LETGO[1]) : flown ? 1 : 0 });
    // Vingene slår seg ut når romvesenet er borte, og mens du fortsatt er i tunnelen.
    if (part === 'tunnel') this.once('metall', LETGO[1] + 0.4);
    const space = outside > 0 && part !== 'tunnel' ? 1 : outside * 0.5;
    const mixed = (a, b) => a.map((v, i) => v + (b[i] - v) * space);
    const way = part === 'hjem' ? this.sun.clone().applyQuaternion(this.group.quaternion.clone().invert()) : new THREE.Vector3(0.45, 0.75, space ? -0.4 : 0.3);
    this.fighter.update(cockpit.uniforms.uCab.value, {
      wings: part === 'tunnel' ? smooth(time, LETGO[1] + 0.3, LETGO[1] + 2.4) : flying ? 1 : 0,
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
    this.stars.update(delta, { show: outside, warp, speed: this.speed, galaxy: home ? 0 : flown ? 0.55 : part === 'hyper' ? 0.55 * (1 - smooth(time, 1, 2.5)) : 1, sun: home ? 0 : 1 });

    if (part === 'tunnel') {
      set(this.hatch, 'uOpen', smooth(time, 0.2, 2.6));
      this.hangar.position.z = Math.max(0, this.along - 45);
      this.hatch.position.z = -60 + this.along * 0.9;
      if (time > TUNNEL) { this.hangar.visible = this.hatch.visible = this.back.visible = false; this.go('fly'); this.flight.begin(); game.say(game.inVR ? 'Grab the stick!' : 'Steer: W A S D', 5); }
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
        else { madeIt(); did('hjem'); }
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
    // Det nære støvet svinger litt med og retter seg inn etter jageren igjen.
    const { rotation } = this.stars.stars;
    const slack = Math.exp(-delta * 1.2);
    rotation.set(NOSE + (rotation.x - NOSE - climbed) * slack, (rotation.y - turned) * slack, 0);
    this.sunny.applyQuaternion(flight.away.getWorldQuaternion(new THREE.Quaternion()));
    this.sun.copy(this.sunny);
    if (part === 'fly') {
      this.roll(time - ROLLS);
      if (time > FLY && !flight.threat()) this.find();
      return;
    }
    const way = flight.heading(...goal);
    this.earth.position.copy(way).multiplyScalar(420);
    this.earth.rotation.y += delta * 0.03;
    this.earth.scale.setScalar(22 * smooth(time, 0, 1.5) + 0.01);
    cockpit.aim(way.clone().applyQuaternion(flight.away.quaternion), this.locked ? 1 : Math.min(0.98, flight.aimed / 1.4));
    if (!locked || this.locked) return;
    this.locked = this.wait = true;
    this.idle = 0;
    this.draw();
    game.sound.once('ping');
    game.shudder?.(0.6, 120);
    game.say('Hit LAUNCH!', 5);
  }

  // Teksten følger jageren, så den kan leses mens du styrer.
  roll(t) {
    const { crawl, group } = this;
    crawl.visible = t > 0 && t < CREDITS;
    if (!crawl.visible) return;
    const span = this.lines + HIGH - LOW;
    crawl.position.set(0, LOW - TALL / 2 + (t / CREDITS) * span, -AWAY);
    crawl.material.uniforms.uFrom.value = group.position.y + LOW;
    crawl.material.uniforms.uTo.value = group.position.y + HIGH;
  }

  // Steinene tynnes ut, og jorda dukker opp et stykke unna kursen din.
  find() {
    const { flight } = this;
    this.go('sikte');
    flight.leaving = true;
    this.target = [flight.yaw > 0 ? Math.max(-0.45, flight.yaw - 0.55) : Math.min(0.45, flight.yaw + 0.55), flight.pitch > 0.12 ? flight.pitch - 0.2 : 0.2];
    this.earth.visible = true;
    this.earth.rotation.set(0.55, -1.75, 0.12);
    this.game.sound.once('ping');
    this.game.say('Find EARTH!', 4);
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

  // Bildet er mørkt. Romjageren blir borte, og du står på stien i jungelen.
  land() {
    this.go('jungel');
    this.group.visible = false;
    this.music = 'jungel';
    this.crew.dispose();
    this.home = new Homecoming(this.game, this.friends);
  }

  visit(delta) {
    const { game, home } = this;
    if (game.light) return; // lyset er pause her også
    this.time += delta;
    home.update(delta);
    this.music = home.music ?? (this.time > SETTLED ? 'hjem' : 'jungel');
    this.fade(Math.max(1 - smooth(this.time, 0.4, 2.2), home.dark));
    if (home.done) game.wakeInLobby();
  }

  // Jorda kommer mot deg med natta først. Så går sola opp bak kanten, og du flyr inn over dagen.
  approach(delta, t) {
    const near = 1 - Math.exp(-t * 0.3);
    const rise = smooth(t, 1, HOME + 9);
    this.earth.visible = this.moon.visible = true;
    this.earth.scale.setScalar(6 + 78 * near + t * 0.15);
    this.earth.position.set(4 + 26 * near, -5 - 48 * near, -190);
    // Europa ligger mot deg, og kloden snurrer sakte.
    this.earth.rotation.set(0.55, -1.75 + t * 0.012, 0.12);
    this.sun.set(-0.85 + 0.25 * rise, 0.3 + 0.35 * rise, -0.75 + 1.35 * rise).normalize().applyQuaternion(this.group.quaternion);
    this.moon.scale.setScalar(1 + 5 * near);
    this.moon.position.set(-70 * near - 6, 52 * near + 3, -210);
  }

  dispose() {
    this.home?.dispose();
    this.crew.dispose();
    this.enemy?.stop();
    this.fighter.dispose();
    this.cockpit.dispose();
    this.crawlMap?.dispose();
    super.dispose();
  }
}
