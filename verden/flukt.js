// Slutten: du klatrer inn i nødpoden, starter den mens et romvesen prøver å knuse ruta, flyr ut i galaksen og setter hyperfart hjem.
import * as THREE from 'three';
import { WindowAttack } from '../monstre/vindu.js';
import { Cockpit } from './cockpit.js';
import { Film } from './film.js';
import { Space, canvasTexture, earth, planet, ringOf, shader } from './kosmos.js';

const [CLIMB, TUNNEL, GALAXY, HYPER, HOME, CREDITS] = [7.5, 7, 20, 13, 13, 46]; // sekunder i hver del av turen
const SHUT = [4.6, 5.0];  // når luka smeller igjen bak deg
const AWAY = 5.2;         // så langt fra poden du begynner
const COMES = 1.2;        // sekunder fra du sitter der til romvesenet er ved ruta
const PATIENCE = 22;      // gjør du ikke noe, tar poden det trinnet selv
const TEXT = [
  ['Chimps', 96], ['', 60],
  ['Ideas, maps and monsters', 44], ['Martin', 84], ['', 40],
  ['Made together with', 44], ['Dad', 84], ['', 40],
  ['Code, pictures and sound', 44], ['Claude', 84], ['', 40],
  // Lisensen (CC BY 4.0) krever at de som tok opp sjimpansene, er nevnt.
  ['Wild chimpanzee recordings (changed)', 34], ['Schel et al. 2013, PLoS ONE, CC BY 4.0', 34], ['', 40],
  // Lisensen krever at fiolinistene er nevnt.
  ['Violin', 44], ['John Garner', 56], ['MinJi Kim', 56], ['Ko Donghwi (Team DR)', 56], ['Bach Violin Dataset, CC BY 3.0, edited', 32], ['', 90],
  ['You made it home.', 64], ['', 30],
  ['But they know where you live.', 64],
];


const smooth = THREE.MathUtils.smoothstep;

// Hangaren du skytes ut av. uAlong er hvor langt du har kommet, uOpen hvor åpen luka er.
const hangar = () => shader({ uAlong: { value: 0 }, uOn: { value: 0.15 }, uOpen: { value: 0 } }, `uniform float uAlong, uOn;
  void main() {
    float z = vP.z - uAlong;
    float side = fract(vUv.x * 8.0);
    float rib = smoothstep(0.06, 0.02, abs(fract(z / 4.0) - 0.5));
    float groove = smoothstep(0.1, 0.05, abs(fract(z * 0.8 + sin(floor(vUv.x * 8.0)) * 3.0) - 0.5)) * 0.4;
    float strip = smoothstep(0.045, 0.02, abs(side - 0.5));
    float cell = texture2D(uNoise, vec2(vUv.x * 3.0, z * 0.07)).r;
    vec3 c = vec3(0.028, 0.045, 0.042) * (0.4 + 1.2 * cell) * (1.0 - 0.6 * groove) + vec3(0.03, 0.05, 0.045) * rib;
    float pulse = 0.55 + 0.45 * sin(z * 0.35 + uTime * 2.0);
    c += vec3(0.1, 1.0, 0.5) * strip * pulse * uOn * (1.0 - rib);
    c += vec3(0.03, 0.2, 0.11) * uOn * smoothstep(0.35, 0.0, abs(side - 0.5));
    c *= mix(1.0, 0.25, smoothstep(10.0, 90.0, -vP.z));
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }`, { side: THREE.BackSide });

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
  constructor(game) {
    super(game, 900); // galaksen er mye lenger unna enn noe annet i spillet
    this.part = 'inn';    // inn, knapper, tunnel, galakse, hyper, hjem og tekst
    this.hands = true;    // hendene dine skal synes her
    this.time = 0;        // sekunder i denne delen
    this.speed = 0;
    this.along = 0;
    this.clock = 0;
    this.power = 0.04;    // strømmen i cockpiten, opp til 1
    this.done = 0;        // så mange trinn er gjort
    this.idle = 0;
    this.space();
    this.cockpit = new Cockpit(game, this.group);
    this.window = this.cockpit.window;
    this.credits();
    for (const e of game.sound.emitters) game.sound.remove(e);
    // Nøkkelen først og den store knappen sist. Spakene og de andre knappene kommer i ny rekkefølge hver gang.
    const [key, left, right, blue, yellow, green, launch] = this.cockpit.list;
    const mixed = (list) => list.map((c) => [Math.random(), c]).sort((a, b) => a[0] - b[0]).map(([, c]) => c);
    this.steps = [key, ...mixed([left, right]), ...mixed([blue, yellow, green]), launch];
    this.launch = launch;
    this.cockpit.draw(['NO POWER'], { colour: '#ff5a3a' });
    this.cockpit.root.position.set(0, 0, -AWAY);
    game.say('Get in! They are coming!', 4);
    game.sound.once('alarm');
  }

  space() {
    this.stars = new Space(this.group);
    this.sun = new THREE.Vector3(-0.6, 0.35, 0.7);
    const ball = new THREE.SphereGeometry(1, 72, 48);
    this.giant = new THREE.Mesh(ball, planet(1));
    this.giant.rotation.z = 0.35;
    this.giant.add(ringOf());
    this.moon = new THREE.Mesh(ball, planet(2));
    this.earth = earth(this.sun);
    this.hangar = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 6.5, 130, 8, 1, true).rotateX(Math.PI / 2).translate(0, 0, -45), hangar());
    this.hatch = new THREE.Mesh(new THREE.CircleGeometry(6.6, 8), hatch());
    this.hatch.position.z = -60;
    this.group.add(this.giant, this.moon, this.earth, this.hangar, this.hatch);
    this.giant.visible = this.moon.visible = this.earth.visible = false;
    this.stars.galaxy.position.set(-150, 95, -330);
    this.stars.galaxy.rotation.set(-0.95, 0.42, 0.2);
    this.stars.sun.position.set(210, 60, -300);
    this.group.updateMatrixWorld(true);
    // Lyset i verden følger retningen du satte deg i.
    this.turned = this.sun.clone();
  }

  // Rulleteksten går innover i rommet og blir borte langt der framme.
  credits() {
    const { pen, map } = canvasTexture(1024, 2048);
    pen.textAlign = 'center';
    pen.fillStyle = '#ffd76a';
    let y = 110;
    for (const [text, size] of TEXT) {
      pen.font = `800 ${size}px system-ui, sans-serif`;
      if (text) pen.fillText(text, 512, y);
      y += size * 1.45;
    }
    map.anisotropy = 4;
    this.crawl = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 11.6), new THREE.ShaderMaterial({
      uniforms: { uMap: { value: map } }, transparent: true, depthWrite: false,
      vertexShader: 'varying vec2 vUv; varying float vD; void main() { vUv = uv; vec4 v = modelViewMatrix * vec4(position, 1.0); vD = -v.z; gl_Position = projectionMatrix * v; }',
      fragmentShader: 'uniform sampler2D uMap; varying vec2 vUv; varying float vD; void main() { vec4 t = texture2D(uMap, vUv); gl_FragColor = vec4(t.rgb, t.a * smoothstep(22.0, 13.0, vD));\n#include <colorspace_fragment>\n}',
    }));
    this.crawl.rotation.x = -0.72;
    this.crawl.visible = false;
    this.group.add(this.crawl);
    this.crawlMap = map;
  }

  // Bryteren som skal tas i nå, eller null.
  wanted() { return this.part === 'knapper' ? this.steps[this.done] ?? null : this.wait ? this.launch : null; }

  go(part) {
    this.part = part;
    this.time = this.idle = 0;
    this.wait = false;
    this.draw();
  }

  draw() {
    const c = this.wanted();
    const { cockpit } = this;
    if (this.part === 'knapper') cockpit.draw(c.words, { icon: c.kind === 'button' ? `#${c.light.uniforms.uColour.value.getHexString()}` : c.kind, done: this.done, of: this.steps.length, colour: '#ff7a5a' });
    else if (this.wait) cockpit.draw(['HYPERSPEED', 'BIG RED!'], { icon: '#ff3020' });
    else cockpit.draw({ tunnel: ['HOLD ON!'], galakse: ['COURSE:', 'EARTH'], hyper: ['HYPERSPEED'], hjem: ['EARTH'], tekst: ['HOME'] }[this.part] ?? ['']);
  }

  // Et trinn er gjort.
  next() {
    const { game } = this;
    this.idle = 0;
    game.shudder?.(0.7, 90);
    if (this.wait) {
      game.sound.once('hyper');
      this.go('hyper');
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
    this.time += delta;
    this.clock += delta;
    this.idle += delta;
    const want = this.wanted();
    const { done, touched } = cockpit.read(delta, want);
    if (touched) game.sound.once('metall');
    if (want && !done && this.idle > PATIENCE) { cockpit.finish(want); this.next(); } else if (done) this.next();
    const set = (mesh, name, value) => { mesh.material.uniforms[name].value = value; };
    const { part, time } = this; // leses etter trykket, for det kan ha startet en ny del

    // Du går inn bakfra. Poden kommer rolig mot deg, så ingen blir kvalm.
    if (part === 'inn') {
      cockpit.root.position.z = -AWAY * (1 - smooth(time, 0.6, 4.4));
      this.once('metall', SHUT[0]);
      this.once('torden', SHUT[0] + 0.1);
      this.once('summing', 5.6);
      if (time > SHUT[1] && !this.slammed) { this.slammed = true; game.shudder?.(1, 180); cockpit.hit(1); }
      if (time > CLIMB - 1.4 && !this.enemy) this.attack();
      if (time > CLIMB) this.go('knapper');
    } else cockpit.root.position.set(0, 0, 0);
    // Poden rister når den skytes ut, og aller mest i superfarten.
    const { shake } = game;
    shake.update(delta, part === 'tunnel' ? 0.6 * smooth(time, 0.6, 1.6) * (1 - 0.6 * smooth(time, TUNNEL - 1.5, TUNNEL)) : part === 'galakse' ? 0.24 * (1 - smooth(time, 0, 2)) : part === 'hyper' ? smooth(time, 0, 1.6) * (1 - smooth(time, HYPER - 0.7, HYPER)) : 0);
    if (part !== 'inn') shake.move(cockpit.root, 0.014, 0.006);
    const doors = part === 'inn' ? 1 - smooth(time, ...SHUT) : 0;
    const busy = part === 'knapper';
    const alarm = part === 'inn' ? smooth(time, 5.2, 6.5) : busy ? 1 : part === 'tunnel' ? 1 - smooth(time, 0.5, 3) : 0;
    if (busy && this.clock - (this.rang ?? -9) > 7) { this.rang = this.clock; game.sound.once('alarm'); }
    if (this.enemy) {
      this.enemy.update(delta, busy ? Math.min(1, 0.15 + this.done / this.steps.length + this.idle * 0.012) : 0.1, game.head);
      // I fart mister det taket, og det ytterste glasset blåser av.
      if (part === 'tunnel' && time > 0.9) {
        this.enemy.stop();
        this.enemy.glass.mesh.visible = false;
        this.enemy = null;
        game.sound.once('hyper');
      }
    }
    const outside = part === 'inn' || busy ? 0 : part === 'tunnel' ? smooth(time, 2, 4) : 1;
    const warp = part === 'hyper' ? smooth(time, 0.2, 2.6) * (1 - smooth(time, HYPER - 0.9, HYPER)) : 0;
    const { uOutside } = cockpit.uniforms;
    uOutside.value.set(0.05, 0.1, 0.08).lerp(warp > 0.2 ? new THREE.Vector3(0.35, 0.6, 1.1) : new THREE.Vector3(0.42, 0.38, 0.36), outside);
    cockpit.jets.uniforms.uGlow.value = busy || part === 'inn' ? 0.8 * this.power : 1.8;
    cockpit.update(delta, { power: this.power, alarm, wanted: this.wanted(), waited: this.idle, doors });
    set(this.hangar, 'uOn', 0.2 + 0.8 * this.power);
    set(this.hatch, 'uOn', 0.2 + 0.8 * this.power);

    const top = { inn: 0, knapper: 0, tunnel: 26, galakse: 7, hyper: 300, hjem: 4, tekst: 1 }[part];
    this.speed += (top - this.speed) * Math.min(1, delta * (part === 'tunnel' ? 0.6 : 1.4));
    this.along += this.speed * delta;
    set(this.hangar, 'uAlong', this.along);
    const home = part === 'hjem' || part === 'tekst';
    this.stars.update(delta, { show: outside, warp, speed: this.speed, galaxy: home ? 0 : part === 'hyper' ? 1 - smooth(time, 1, 2.5) : 1, sun: home ? 0 : 1 });

    if (part === 'tunnel') {
      set(this.hatch, 'uOpen', smooth(time, 0.2, 2.6));
      this.hangar.position.z = Math.max(0, this.along - 45);
      this.hatch.position.z = -60 + this.along * 0.9;
      if (time > TUNNEL) { this.hangar.visible = this.hatch.visible = false; this.go('galakse'); }
    }
    if (part === 'galakse') {
      const t = time;
      this.giant.visible = this.moon.visible = true;
      this.giant.scale.setScalar(44);
      this.giant.position.set(92 - t * 0.5, -26, -190 + t * 5);
      this.moon.scale.setScalar(5);
      this.moon.position.set(-30, -6, -120 + t * 5);
      this.giant.rotation.y += delta * 0.02;
      this.stars.galaxy.rotation.z += delta * 0.004;
      if (t > GALAXY && !this.wait) {
        this.wait = true;
        this.idle = 0;
        this.draw();
        game.say('Hit the big red button\nfor hyperspeed!', 5);
      }
    }
    if (part === 'hyper') {
      // Alt utenfor blir revet bakover når farten kommer.
      const rip = time * time * 90;
      this.giant.position.z += rip * delta;
      this.moon.position.z += rip * delta;
      if (time > 1.6) this.giant.visible = this.moon.visible = false;
      if (time > HYPER) this.go('hjem');
    }
    if (home || (part === 'hyper' && time > HYPER - 0.9)) this.approach(delta, part === 'hyper' ? 0 : part === 'hjem' ? time : HOME + time);
    if (part === 'hjem' && time > HOME) this.go('tekst');
    if (part === 'tekst') {
      this.crawl.visible = true;
      const s = -7.4 + time * 0.5;
      this.crawl.position.set(0, -1.5 + s * Math.cos(0.72), -5.5 - s * Math.sin(0.72));
      if (time > CREDITS - 2.5) {
        game.veil.visible = true;
        game.veil.material.opacity = Math.min(1, (time - CREDITS + 2.5) / 2);
      }
      if (time > CREDITS) game.finish();
    }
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
    this.enemy?.stop();
    this.cockpit.dispose();
    this.crawlMap.dispose();
    super.dispose();
  }
}
