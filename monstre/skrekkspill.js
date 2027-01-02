// Skremmene: monsteret som tar deg, glimtene i mørket, teppet som går for, og risting i hendene.
import * as THREE from 'three';
import { CELL } from '../verden/bane.js';
import { nameFor } from '../verden/fiendenavn.js';
import { setting } from '../verden/innstillinger.js';
import { EYES, Game } from '../verden/spill.js';
import { BITES, SCARES, pick } from './skremsel.js';
import { clutch, meet, seize } from './tak.js';
import { Fright } from './stemme.js';

// Etter at det har bitt, i sekunder. Bildet blir mørkt og lyst igjen én gang.
export const DARKEN = 1.30;    // det begynner å bli mørkt
const DARK = 1.55;      // helt svart
const BACK = 3.4;       // du våkner i basen
const LIT = 4.3;        // lyset er tilbake
export const GLIMPSE = [55, 130]; // sekunder mellom glimtene

const smooth = THREE.MathUtils.smoothstep;
const v = new THREE.Vector3();
const mouth = new THREE.Vector3();

// Hvert høydepunkt i kampen har sin egen vibrasjon: [styrke, millisekunder, pause etterpå].
const JOLTS = {
  parade: [[1, 40, 25], [1, 70]],
  hammer: [[1, 60, 14], [0.6, 45, 18], [0.35, 45, 24], [0.2, 60]], // et tungt slag: smellet, og så dirrer det i skaftet
  hogg: [[0.85, 45, 12], [0.35, 55]],
  lett: [[0.6, 32]],
  tungt: [[1, 80, 30], [0.5, 50, 20], [0.22, 60]],
  perfekt: [[1, 70, 80], [1, 70, 20], [0.45, 60, 20], [0.2, 70]], // smellet, stillheten mens monsteret står fast, og så slipper det
  lystreff: [[1, 130, 20], [0.35, 70, 20], [0.35, 70]],
  avvæpnet: [[1, 90, 60], [0.6, 60, 70], [0.35, 40]],
  nådestøt: [[0.35, 140], [1, 320]],
  bossfall: [[1, 260, 60], [0.8, 220, 50], [0.5, 200]],
  brøl: [[0.35, 160], [0.6, 260], [0.35, 240]],
};

export class ScareGame extends Game {
  // --- Jumpscarene ---

  // Prank-huset: noe er der inne, og du blir spist. Om dagen er det bare snille ting, så da skjer det ingenting.
  ambush(x = this.head.x, z = this.head.z) {
    if (this.night < 0.5) return false;
    const m = this.monsters.find((o) => o.root.visible && !o.sunk) ?? this.monsters[0];
    if (!m || this.scare) return false;
    // Støtet redder deg her også. Den der inne skvetter unna, og huset er tomt etterpå.
    if (this.skills.use('sjokk')) {
      this.flat('sjokk', 1);
      this.show?.('sjokk');
      this.shudder(1, 300);
      this.say?.('Shock! Get away!', 2.5);
      return true;
    }
    m.hunter.x = x;
    m.hunter.z = z;
    m.away = 0;
    m.sunk = 0;
    m.show();
    this.startScare(m, Math.random() < 0.7 ? 'slukt' : pick(this.lastScare));
    return true;
  }

  endScare() {
    this.world?.setDim(0);
    this.curtain.visible = this.text.visible = false;
    if (!this.scare) return;
    const { monster } = this.scare;
    if (this.visitor) this.visitor.group.visible = false;
    this.scare = null;
    this.stuck = false;
    this.fright.hush();
    this.blackness.visible = false;
    this.curtain.material.uniforms.uInk.value = 0;
    if (monster !== this.visitor) this.inFront(monster, 0);
    monster.figure.uniforms.uUnder.value = 0;
    this.silence(false);
    monster.shape();
    monster.root.rotation.set(0, 0, 0);
    monster.figure.uniforms.uFront.value = 0;
    this.giants?.reset();
    if (monster === this.eel) monster.reset(this.head);
  }

  // Et glimt av et ansikt når du minst venter det. Ikke mens noe jager deg, for da er du alt på vakt.
  glimpse(delta) {
    const { monsters, night, forward } = this;
    const [x, z] = [Math.floor(this.head.x / CELL), Math.floor(this.head.z / CELL)];
    const before = this.looked ?? forward.clone();
    const turned = before.angleTo(forward) / Math.max(delta, 0.001);
    this.looked = before.copy(forward);
    if (this.arena || this.giants || this.disguised || this.quest?.finale || !monsters.length || night < 0.7 || this.bane.sheltered?.(x, z)) return;
    if (monsters.some((m) => m.hunter.state === 'jager' && m.sunk === 0)) { this.glimt = Math.max(this.glimt, 12); return; }
    this.glimt -= delta;
    // Helst akkurat idet du snur deg for å se etter noe.
    if (this.glimt > 0 || (turned < 1.6 && this.glimt > -25)) return;
    this.glimt = GLIMPSE[0] + Math.random() * (GLIMPSE[1] - GLIMPSE[0]);
    const m = monsters.filter((o) => !o.teddy).reduce((a, b) => (Math.hypot(b.hunter.x - this.head.x, b.hunter.z - this.head.z) > Math.hypot(a.hunter.x - this.head.x, a.hunter.z - this.head.z) ? b : a));
    this.startScare(m, 'glimt');
  }

  endGlimpse() {
    const { by, kept } = this.scare;
    this.endScare();
    by.sunk = kept;
    by.show();
    for (const m of this.monsters) m.root.visible = true;
  }

  // Alt annet enn jumpscaren blir stille.
  silence(on) {
    if (!this.sound) return;
    const { currentTime } = this.context;
    for (const { gain } of [this.sound.master, this.sound.music]) {
      gain.cancelScheduledValues(currentTime);
      gain.setTargetAtTime(on ? 0 : 0.9, currentTime, on ? 0.015 : 0.5);
    }
  }

  inFront(monster, order) { monster.root.traverse((o) => { o.renderOrder = order; }); }

  // Et dunk i kontrollerne. strong går fra 0 til 1, og side er 'L' eller 'R' når det bare er den ene.
  // Et høydepunkt i kampen, i hendene. name står i JOLTS.
  jolt(name, side = null) {
    let after = 0;
    for (const [strong, milliseconds, pause = 0] of JOLTS[name]) {
      if (after) setTimeout(() => this.shudder(strong, milliseconds, side), after);
      else this.shudder(strong, milliseconds, side);
      after += milliseconds + pause;
    }
  }

  // Et slag kjennes som et slag når det begynner hardt og dør ut, så de lange deles i tre. De svake er jevne.
  shudder(strong, milliseconds, side = null) {
    const now = performance.now();
    // Musikken gir plass til et hardt slag, men ikke når det rister hele tiden.
    if (strong >= 0.75 && now - (this.shook ?? -1e3) > 300) this.sound?.punch?.(strong);
    this.shook = now;
    strong *= setting('rumble');
    if (!strong) return;
    if (!this.inVR) { this.pad?.shake(Math.min(1, strong), milliseconds); return; }
    this.felt ??= {};
    for (const { gamepad, handedness } of this.renderer.xr.getSession?.()?.inputSources ?? []) {
      const hand = handedness === 'left' ? 'L' : 'R';
      const motor = gamepad?.hapticActuators?.[0];
      if ((side && side !== hand) || !motor?.pulse) continue;
      const felt = this.felt[hand];
      if (felt && felt.until > now && felt.strong > strong) continue; // et svakt støt avbryter aldri et hardt
      for (const timer of felt?.timers ?? []) clearTimeout(timer);
      const mine = this.felt[hand] = { strong, until: now + Math.min(milliseconds, 60), timers: [] };
      if (strong < 0.4 || milliseconds < 85) { motor.pulse(strong, milliseconds); continue; }
      const first = Math.min(55, milliseconds * 0.45);
      const rest = milliseconds * 1.15 - first;
      motor.pulse(Math.min(1, strong * 1.15), first);
      mine.timers.push(setTimeout(() => motor.pulse(strong * 0.6, rest * 0.45), first), setTimeout(() => motor.pulse(strong * 0.3, rest * 0.55), first + rest * 0.45));
    }
  }

  // Hvor mange meter er det til nærmeste vegg den veien? Høyst seks.
  roomAhead(dir) {
    for (let d = 0.5; d < 6; d += 0.25) {
      const [x, z] = [this.head.x + dir.x * d, this.head.z + dir.z * d];
      if (this.bane.wallsBetween(this.head.x, this.head.z, x, z) || !this.bane.isInside(x, z)) return d - 0.25;
    }
    return 6;
  }

  // I historien er det alltid et romvesen du ser når noe tar deg. De som har sin egen måte å ta deg på, viser seg selv: bossene, ålen, sagmannen og den muterte apen.
  faceOf(monster, name) {
    const own = monster.kind?.title || monster === this.giants || this.eels.includes(monster) || SCARES[name]?.own;
    return own || !this.visitor ? monster : this.visitor;
  }

  startScare(by = this.monsters[0], name = pick(this.lastScare, this.visitor ? null : by?.name)) {
    if (this.scare || this.trip || this.light || !by || (this.bane.friendly && !(this.quest?.chapter?.deadly && name !== 'glimt'))) return; // på en vennlig bane er det ingen monstre, bare dem du har bedt om i Sandbox
    const monster = this.faceOf(by, name);
    if (monster === this.visitor) monster.group.visible = true;
    this.lastScare = name;
    for (const c of this.cores) c.mesh.visible = false;
    this.finesse?.reset();
    this.marks.clear(); // ellers blir merket fra et slag hengende foran ansiktet
    if (this.loose.held) this.loose.drop(this.loose.held);
    const from = (by.snout ?? by.root.position).clone();
    const flat = v.copy(this.forward).setY(0);
    // På skjermen snus blikket mot monsteret. I VR snur vi aldri hodet for deg. Da kommer monsteret dit du ser.
    if (!this.inVR || flat.lengthSq() < 0.05) flat.set(from.x - this.head.x, 0, from.z - this.head.z);
    if (flat.lengthSq() < 0.001) flat.set(0, 0, 1);
    flat.normalize();
    this.scare = { ...SCARES[name], name, monster, by, time: 0, from, dir: flat.clone(), kept: by.sunk, yaw: this.camera.rotation.y, pitch: this.camera.rotation.x, moved: false, cue: 0, bites: 0, wait: Math.random() * (SCARES[name].hold ?? 0), room: this.roomAhead(flat) };
    this.fright ??= new Fright(this.context);
    this.silence(true);
    this.inFront(monster, 901);
    const lives = this.quest?.chapter?.endless ? undefined : this.quest?.lives; // i Sandbox har du så mange du vil
    this.write(lives === undefined ? '' : lives > 1 ? `${lives - 1} ${lives > 2 ? 'lives' : 'life'} left` : 'No lives left', `${nameFor(monster)} got you`);
    this.stuck = true;
    this.arms.letGo();
    monster.settle?.();
    if (monster.shadow) monster.shadow.mesh.visible = false;
    for (const m of monster.figure.meshes) m.visible = true;
    // Under angrepet tegnes monsteret foran veggene, så det aldri forsvinner inn i en vegg du står inntil.
    monster.sunk = 0;
    monster.figure.uniforms.uFront.value = 1;
    monster.figure.uniforms.uAura.value.set(0, 0, 0);
    // De andre blir borte så lenge.
    for (const m of this.monsters) if (m !== monster) m.root.visible = false;
    if (this.giants) for (const o of this.giants.group.children) o.visible = o === monster.root;
    for (const eel of this.eels) if (eel !== monster) eel.root.visible = false;
    this.noteLeft = 0; // beskjeden skal ikke stå foran ansiktet dets
    this.onState('jumpscare');
  }

  playScare(delta) {
    const s = this.scare;
    const { monster } = s;
    const { root, figure } = monster;
    // Like før det smeller, står alt stille litt. Hvor lenge er ulikt fra gang til gang.
    if (s.wait > 0 && s.time > s.strike - 0.12) s.wait -= delta;
    else s.time += delta;
    const t = s.time;
    const u = t - s.strike; // tiden siden det grep tak
    while (s.before?.[s.cue] && t >= s.before[s.cue][0]) {
      const [, name, ...how] = s.before[s.cue++];
      if (name) this.fright.play(name, ...how);
      else this.fright.hush();
    }
    if (u >= 0 && !s.struck) {
      s.struck = true;
      figure.play(s.clip ?? 'Angrep', { once: true, fade: s.clip ? 0.12 : 0.03 });
      this.fright.play('smell', 1);
      this.fright.play(s.scream, 1, 0, (monster.kind.pitch ?? 1) ** 0.4);
      this.shudder(1, 600);
    }
    if (u >= BITES[s.bites] && !s.calm) {
      if (s.bites > 0) { this.fright.play('knas', 1); this.shudder(1, 160); }
      s.bites++;
    }
    this.curtain.material.uniforms.uInk.value = s.calm ? 0 : 0.5 * smooth(u, 0.60, 0.68) + 0.5 * smooth(u, 1.1, 1.3);
    if (s.harmless && u > s.harmless) { this.endGlimpse(); return; }
    if (u < BACK) {
      const p = s.path(t, u, s.room);
      const { gap: near, up = 0, around = 0, roll = 0, size = 1, rush = 1, dim = 0, floor = null, lift = 0, move = 'Stå', speed = 1, lit = 1 } = p;
      figure.uniforms.uTorch.value = u < 0 ? lit * 1.2 : lit * 3.2;
      figure.uniforms.uUnder.value = 1;
      this.blackness.visible = u >= 0 || Boolean(p.black);
      if (u < 0) figure.play(move, { speed, fade: 0.1 });
      // Så lenge det står på gulvet, kan gulvet og veggene skjule det.
      figure.uniforms.uFront.value = u >= 0 || ((floor === null || lift > 0.5) && p.front !== false) ? 1 : 0;
      this.world.setDim(dim);
      root.visible = !p.hidden;
      const big = (monster.kind.loom ?? monster.kind.size) * size;
      root.scale.setScalar(big);
      const gap = near + (this.inVR || s.black ? 0 : 0.45 * Math.max(0, big - 1.6)); // på skjerm holdes de største litt unna, så du ser hvem som tar deg
      const angle = Math.atan2(s.dir.x, s.dir.z) + around * Math.PI;
      const [dx, dz] = [Math.sin(angle), Math.cos(angle)];
      root.rotation.set(0, angle + Math.PI, roll * Math.PI);
      monster.time += delta;
      monster.figure.update(delta, this.head);
      monster.features?.();
      monster.saw?.(delta, true);
      monster.bite?.(t, u);
      // Uansett hvor høyt du er, kommer munnen rett mot øynene dine.
      root.updateWorldMatrix(true, true);
      (figure.bones.Munn ?? figure.bones.Hode).getWorldPosition(v);
      const back = meet(figure, v, mouth.set(dx, 0, dz), u); // først ser det deg inn i øynene
      v.sub(root.position);
      const x = this.head.x + dx * (gap + back) - v.x;
      const face = this.head.y + up - v.y;
      const y = floor === null ? face : THREE.MathUtils.lerp(this.low + this.standing - EYES + floor, face, lift);
      const z = this.head.z + dz * (gap + back) - v.z;
      root.position.set(THREE.MathUtils.lerp(s.from.x, x, rush), THREE.MathUtils.lerp(s.from.y, y, rush), THREE.MathUtils.lerp(s.from.z, z, rush));
      // Det rykker og rister mens det har tak i deg. Du selv står stille, ellers blir man kvalm i brillene.
      if (u > 0) {
        const wild = s.calm ? 0.3 : 1 - 0.6 * smooth(u, 0.2, 0.5) + 0.9 * smooth(u, 0.55, 0.62) - 0.7 * smooth(u, 0.7, 0.95) + 0.8 * smooth(u, 1.03, 1.12);
        root.position.x += 0.022 * wild * Math.sin(t * 61) * Math.sin(t * 17);
        root.position.y += 0.026 * wild * Math.sin(t * 73);
        root.rotation.z += 0.022 * wild * Math.sin(t * 47);
      }
      if (s.held && u > 0.7 && !s.eaten) { s.eaten = true; this.shudder(1, 260); } // gapet lukker seg rundt deg
      if (monster === this.visitor) monster.hold(this.head, mouth.set(dx, 0, dz), u, figure.uniforms.uFront.value);
      else if (s.held) clutch(monster, this.head, mouth.set(dx, 0, dz), t);
      else if (u > 0) seize(monster, this.head, mouth.set(dx, 0, dz), u);
      if (!this.inVR) {
        const want = Math.atan2(-s.dir.x, -s.dir.z);
        const off = Math.atan2(Math.sin(want - s.yaw), Math.cos(want - s.yaw));
        const near = smooth(t, 0, 0.25);
        this.camera.rotation.y = s.yaw + off * near;
        this.camera.rotation.x = s.pitch * (1 - near);
      }
    } else if (!s.moved) {
      s.moved = true;
      root.visible = this.blackness.visible = false;
      this.curtain.material.uniforms.uInk.value = 0;
      this.world.setDim(0);
      // Du mister nøkkelbitene og evnene.
      if (this.quest) this.quest.lose(true);
      else this.loseSkills();
      this.onDeath();
      this.world.arena?.react(this.quest?.chapter?.styled && this.quest.lives > 0 ? 'falt' : 'tapt');
      this.place(this.quest?.chapter?.revives?.() ?? this.bane.start());
      this.body.position.y = this.low;
      this.body.updateMatrixWorld(true);
      this.head.setFromMatrixPosition(this.camera.matrixWorld);
    }
    const shut = u < BACK ? smooth(u, DARKEN, DARK) : 1 - smooth(u, BACK, LIT);
    this.curtain.visible = shut > 0 || this.curtain.material.uniforms.uInk.value > 0;
    this.curtain.material.uniforms.uShut.value = shut;
    this.text.visible = u > DARK && u < BACK;
    this.text.material.opacity = smooth(u, DARK, DARK + 0.4) * (1 - smooth(u, BACK - 0.3, BACK));
    if (u >= LIT) {
      this.endScare();
      this.restart(this.head.x, this.head.z);
    }
  }
}
