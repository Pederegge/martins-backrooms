// Kampen: evnene, sverdet, buen, blasteren, skjoldet og duellen. Tallene for duellen står i duell.js.
import * as THREE from 'three';
import { BOW_SOUNDS, BANG } from './bue.js';
import { ApeVoice } from '../verden/apelyd.js';
import { HEIGHT } from '../verden/bane.js';
import { POKE } from './skjermhender.js';
import { looseHead } from './figur.js';
import { KINDS } from './monster.js';
import { SKILLS } from './evner.js';
import { powerOf } from './monsterevner.js';
import { MOST_POWER } from './sverd.js';
import { SPIN, STORM } from './sverdkraft.js';
import { ArenaBazooka } from './rakettror.js';
import { BLAST, CARRY, passes } from './blaster.js';
import { EACH } from './ammo.js';
import { rules } from '../verden/nivaa.js';
import { GIVES, HOLDS, LOADS } from './ladninger.js';
import { FULL, HOLY, REACH } from './ridderskjold.js';
import { Fright } from './stemme.js';
import { needs } from './finesse.js';
import { HARM, holdsIn, lose, partHit, worn } from './lemmer.js';
import { Core, LATE, OPEN, WEAK, WIDE, hitsWeapon, weaponOf } from './duell.js';
import { wayOf } from './treff.js';
import { gradeOf, matterOf } from './slagkraft.js';
import { ScareGame } from './skrekkspill.js';

export const MOST = 3; // så mange monstre kan være i rommet samtidig, ellers hakker det i brillene
export const PACKED = 4; // i arenaen kan det være én til
const CROWDED = 3.5; // så nær må en fiende være for at rådet om spydet venter, i meter
const RUNNING = 1.2;  // går du fortere enn dette, tar du ikke opp spyd, i meter i sekundet
const NAGS = 12; // sekunder før den sier «No ammo!» igjen
const UNREAD = 0.8; // står rådet så lenge igjen, har du ikke fått lest det
const HINTED = 4;     // så lenge lyser knappen hver gang, i sekunder
const HUM = [0.09, 0.7]; // hvor høyt sverdet freser i ro og midt i et slag
const CLONK = 1.5; // sekunder mellom hver gang sverdet lager lyd mot en vegg
const STRIDE = 0.7; // så lenge etter at sverdhånden var i bakken, regnes den som et skritt og ikke et slag

const AIM = 0.010; // så mye ved siden av kan siktet ligge og likevel hjelpe deg, i radianer
const BOW_AIM = 0.03; // og så mye med buen, som er tyngre å sikte med
const DROPS = 0.4; // så ofte slipper en vanlig fiende plasma. De som tåler mer, slipper alltid
const RARE = 0.22; // og så ofte slipper de ild, strøm eller syre i tillegg. Bossene gjør det alltid
const ACID = 0.5; // de som spytter syre, slipper oftere, og det er alltid syre
// I arenaen kommer fiendene tett, så der er det mindre av alt, for sverdet og skjoldet skal trengs mellom skuddene. På easy er det mer.
// weak er de som tåler ett slag, firm de andre, og spear er spydet til krigeren. Bossene slipper like mye som ellers.
const SCARCE = { weak: 0.3, firm: 0.65, rare: 0.15, acid: 0.4, spear: 0.65 };
const EASED = { weak: 0.4, firm: 0.9, rare: 0.2, acid: 0.5, spear: 0.9 };
const PLENTY = { weak: DROPS, firm: 1, rare: RARE, acid: ACID, spear: 1 }; // utenfor arenaen
const ENOUGH = 14; // har du så mange skudd, slipper de ikke mer
const DRY = 4;     // og er du nede i så få, slipper den neste alltid, om ikke noe alt ligger der
const PIERCE = 6;  // så hardt treffer et spyd. Bare de aller største står etter det
const GORE = [4, 0.18]; // en boss mister minst så mye, eller så stor del av alt den tåler
const sour = (kind) => Boolean(kind.spits || kind.set?.includes('ormspytt'));
const BASHED = 1.4; // sekunder en fiende er satt ut når du slår den med skjoldet
const WAVE = 3.4; // så langt når bølgen fra et fullt skjold, i meter
const STAGGER = 1.6; // og så lenge er du det selv når skjoldet har tatt imot for mye

const smooth = THREE.MathUtils.smoothstep;
const DISSOLVE = 1.5; // så lenge er et hode som løsner, på vei bort i lys
const v = new THREE.Vector3();
const toward = new THREE.Vector3();
// Slag i løse lufta: så nær må fienden stå for at det teller, i meter, så mange på rad før du får et råd, og sekunder til det kan komme igjen.
const MISSES = { near: 5, touch: 2.1, many: 3, again: 15 }; // touch: er noen så nær, er det ikke avstanden det er noe galt med
const BRUSH = 0.35;       // går bladet nærmere enn dette, i meter, var det ikke avstanden

export class FightGame extends ScareGame {
  // --- Evnene ---

  // Spilleren fant et minnekort. Evnen virker når kortet er satt inn i armbåndet. Uten navn blir det den neste i rekka.
  gainSkill(id) {
    const got = this.skills.pick(id, this.bracelet.waiting);
    if (got) this.bracelet.give(got);
    else this.skills.refresh();
    this.flat('evne', 0.4);
    if (!got) this.say?.('Powers ready!', 4);
    else if (this.inVR) this.say?.(`${SKILLS[got].name}!\nHold it to your right arm.`, 5);
    return got;
  }

  // Evnene du hadde da du kom til banen. Kortene som ikke var satt inn, ligger i hånden igjen.
  keepSkills(owned, waiting) {
    for (const id of owned) if (!this.skills.owned.has(id)) this.skills.earn(id);
    this.skills.keep(owned);
    this.bracelet.clear();
    for (const id of waiting) this.bracelet.give(id);
  }

  loseSkills() {
    this.skills.clear();
    this.bracelet.clear();
  }

  // Armbåndet følger høyre arm, og kortet du har funnet, ligger i venstre hånd.
  wearBracelet(delta, hands) {
    const { bracelet, skills } = this;
    const visible = !this.scare && !this.trip && !this.bane.bare; // ingen armbånd i jungelen
    bracelet.loose.visible = visible;
    const id = bracelet.update(this.light ? 0 : delta, {
      arm: this.inVR && hands.R && this.me.root.visible ? this.me.forearm() : null,
      hand: this.inVR ? hands.L : null, camera: this.camera, skills, visible,
    });
    if (!id) return;
    skills.earn(id);
    this.powers?.did('kort');
    if (!SKILLS[id].passive && [...skills.owned.keys()].filter((k) => !SKILLS[k].passive).length === 2) this.powers?.pair();
    this.flat('evne', 0.9);
    const { name, about, passive } = SKILLS[id];
    this.say?.(passive ? `${name}!\n${about}` : `${name}!\nPress ${this.inVR ? 'A' : 'F'} to use it.`, 5);
  }

  pressNext() {
    if (this.quest?.chapter?.pressNext?.()) return; // når du bygger, er det noe annet du blar i
    const was = this.skills.chosen;
    this.skills.next();
    const { chosen } = this.skills;
    if (was !== chosen) this.powers?.did('bytt');
    if (this.inVR || this.light || this.scare || this.trip || this.bane.bare) return; // i brillene ser du det på armbåndet
    this.flat('klikk', 0.4, was === chosen ? 0.8 : 1.4);
    if (was === chosen) this.say?.(chosen ? 'Only one power.\nFind more cards!' : 'No powers yet.\nFind a card!', 2);
  }

  // Tastene på skjerm som bruker og bytter evner og våpen akkurat nå, til linja nederst. Se KeyBar i tastatur.js.
  get powerKeys() {
    const { quest, skills, blaster, cast, bane } = this;
    const { chapter } = quest ?? {};
    const mine = (slot = 0) => (cast?.on ? powerOf(cast.beast, slot)?.name ?? 'Power' : null);
    const second = cast?.on && bane.key !== 'duell' ? [['Z', mine(1)]] : [];
    const loads = blaster.root.visible && Object.values(blaster.extra).some((n) => n > 0) ? [['B', 'Next ammo']] : [];
    if (chapter?.box) return cast?.on ? [['F', mine()], ...second, ['B', 'Next weapon'], ['G', 'Toy box']] : [['F', 'Next weapon'], ['G', 'Toy box'], ...loads];
    if (chapter?.arms && !chapter.siege) return [['F', 'Next weapon'], ['G', 'Weapon before'], ...loads];
    if (chapter?.cards?.open) return [];
    if (chapter?.archery) return [...(chapter.keys ?? []), ['G', chapter.archery.drawn ? 'Put bow away' : 'Bow'], ...(cast?.on ? [['B', mine()]] : []), ...second];
    if (chapter?.hut && chapter.builds !== false && !chapter.busy && !chapter.tag?.near && !chapter.night?.near && !chapter.use?.near) return [['F', 'Build'], ...second];
    if (chapter?.keys) return chapter.keys;
    if (chapter?.pressUse) return [...(chapter.roared === undefined ? [] : [['F', 'Roar']]), ...second];
    const { left, rest } = skills.owned.get(skills.chosen) ?? {}; // på skjerm ser du bare den siste evnen du fant, og om den er klar. G bytter ennå
    const power = skills.chosen ? `${SKILLS[skills.chosen].name}${left > 0 ? ' is on' : rest > 0 ? ` in ${Math.ceil(rest)}` : ''}` : mine();
    return [...(power ? [['F', power]] : []), ...(skills.chosen && cast?.on && !blaster.root.visible ? [['B', mine()]] : []), ...second, ...loads];
  }

  pressUse() {
    if (this.light || this.scare || this.trip || this.quest?.fight?.headsman?.press()) return;
    if (this.quest?.chapter?.pressUse) { this.quest.chapter.pressUse(); return; }
    const id = this.skills.use();
    if (!id) { this.cast?.act(); return; }
    this.powers?.did('bruk');
    this.castPower(id);
  }

  // Det evnen gjør i det den slås på.
  castPower(id) {
    this.flat('evne', 0.5);
    this.show(id);
    const near = this.monsters.filter((m) => m.root.visible && Math.hypot(m.hunter.x - this.head.x, m.hunter.z - this.head.z) < 12);
    if (id === 'brol') {
      this.flat('hyl2', 0.8);
      for (const m of near) m.hunter.fear = 7;
      for (const eel of this.eels) if (eel.near < 14) eel.hurt();
    }
    if (id === 'frys') for (const m of near) this.sparkle(m);
    if (id === 'frys') for (const m of this.monsters) m.hunter.stun = Math.max(m.hunter.stun, SKILLS.frys.time);
    if (id === 'frys') for (const eel of this.eels) eel.stun = SKILLS.frys.time;
    if (id === 'usynlig') for (const m of this.monsters) { m.hunter.state = m.hunter.state === 'borte' ? 'borte' : 'lusker'; m.hunter.goal = null; }
  }

  // Rim som løsner fra det som fryser.
  sparkle(m) {
    this.sparks.burst(10, this.bane.groundAt?.(m.hunter.x, m.hunter.z) ?? 0, (d) => {
      d.at.copy(m.root.position).add(v.set(Math.random() - 0.5, 0.4 + 1.4 * Math.random(), Math.random() - 0.5).multiplyScalar(m.kind.size));
      d.speed.set(Math.random() - 0.5, 0.6 * Math.random(), Math.random() - 0.5);
    });
  }

  // Viser og lar deg høre at en evne virker.
  show(id) { this.effects.start(id, v.copy(this.head).setY(this.bane.groundAt?.(this.head.x, this.head.z) ?? 0), this.sound.master); }

  // Hendene i VR, til å plukke opp ting med.
  grips() { return Object.values(this.hands()); }

  // Stemmen til noen på kartet. I havet er det bare ålen som har en.
  get voice() { return (this.monsters[0] ?? this.eel)?.voice; }

  // En lyd midt i hodet, uten retning.
  flat(name, volume, pitch = 1) { const { voice } = this; voice?.once(name, volume, voice.output, pitch); }

  // Apen sier fra om hvordan den har det, når det er plass til det.
  voicing(delta) {
    this.mouth ??= new ApeVoice(this);
    this.mouth.update(delta, !this.scare && !this.trip && !this.light && !this.arena && !this.under && !this.disguised && !this.quest.opening && !this.quest.finale && !(this.sound?.shining > 0.7));
  }

  // Kjempearmene: treffer en neve et monster, flyr det bakover. På skjermen slår du det som er rett foran deg.
  punch(delta, hands) {
    const hit = (m, x, z) => {
      if (m.hunter.stun > 1) return;
      m.shove(x, z, 4);
      m.hunter.stun = 4;
      m.shaking = false;
      m.hunter.state = 'lusker';
      m.voice.once('slag', 1);
      this.shudder(1, 160);
      this.splinters.burst(24, this.bane.groundAt?.(m.hunter.x, m.hunter.z) ?? 0, (d) => {
        d.at.copy(m.root.position).setY(m.root.position.y + m.kind.size);
        d.speed.set(m.hunter.x - x, 0, m.hunter.z - z).normalize().multiplyScalar(5).add(v.set(Math.random() - 0.5, Math.random(), Math.random() - 0.5).multiplyScalar(4));
      });
    };
    for (const m of this.monsters) {
      if (!m.root.visible) continue;
      const { x, z } = m.hunter;
      const high = m.root.position.y + 2 * m.kind.size;
      if (this.inVR) {
        for (const [side, h] of Object.entries(hands)) {
          const before = this.fists[side];
          const reach = h.position.clone().addScaledVector(h.direction, 0.35);
          const speed = before ? reach.distanceTo(before) / delta : 0;
          if (speed > 2 && reach.y < high && Math.hypot(reach.x - x, reach.z - z) < 0.75 * m.kind.size) hit(m, this.head.x, this.head.z);
        }
      } else if (Math.hypot(x - this.head.x, z - this.head.z) < 1.9 && (x - this.head.x) * this.forward.x + (z - this.head.z) * this.forward.z > 0) hit(m, this.head.x, this.head.z);
    }
  }

  // --- Sverdet og bølgene ---

  get swordPower() { return this.sword.power; }

  gainSword() {
    this.sword.owned = true;
    this.sword.stone = null;
  }

  // Du har nettopp fått det.
  wonSword() {
    this.gainSword();
    this.sword.flash = 1;
    this.flat('ftrekk', 1, 0.94);
    this.flat('etenn', 0.5);
    this.show('sjokk');
    this.say?.(this.inVR ? 'Swing it hard!' : this.clickShoots ? 'Press E to swing' : 'Click to swing', 5);
  }

  // En del til sverdet. Det blir lengre, slår hardere og får ett lyn til.
  // Sverdet freser så vidt når det er i ro, og bruser opp når det svinges. Jo flere deler, jo dypere. Hvert treff har sin egen utladning.
  hum(delta, sword) {
    const { sound } = this;
    const on = Boolean(sound && sword.owned && sword.root.visible && sword.end && !sword.dead && !this.laidDown && !this.scare && !this.trip);
    if (this.fizz && (!on || this.fizz.sound !== sound)) { this.fizz.loop.stop(); this.fizz = null; }
    if (sword.struck) {
      sword.struck = false;
      if (on) this.hitVoice(sword.end)?.once('ftreff', (this.arena ? 0.45 : 0.65) * Math.min(1.3, 0.65 + 0.08 * sword.power + 0.2 * (sword.force - 1)), undefined, 1.08 - 0.05 * sword.power);
    }
    if (!on) return;
    this.fizz ??= { sound, loop: sound.hold('energi', sword.end.toArray(), { reach: 0.8 }), heat: 0 };
    const { fizz } = this;
    const heat = this.striding ? 0 : THREE.MathUtils.clamp(sword.swing > 0 ? 1 : sword.speed / 7, 0, 1);
    fizz.heat += (heat - fizz.heat) * Math.min(1, delta * (heat > fizz.heat ? 18 : 5));
    fizz.loop.set({ level: HUM[0] + (HUM[1] - HUM[0]) * fizz.heat ** 1.5, rate: (1 - 0.05 * sword.power) * (1 + 0.45 * fizz.heat), at: sword.end.toArray() });
  }

  gainSwordPart() {
    const { sword } = this;
    sword.power = Math.min(MOST_POWER, sword.power + 1);
    sword.flash = 1;
    this.flat('fkraft', 0.8, 1.12 - 0.05 * sword.power);
    this.flat('etenn', 0.5, 1 - 0.05 * sword.power);
    const { stormAt } = this;
    if (sword.power === stormAt) this.say?.(this.inVR ? 'LIGHTNING SWORD!\nHold right trigger.\nPoint it at the sky!' : 'LIGHTNING SWORD!\nHold E until gold: slash.\nHold longer: lightning.', 7);
    else if (sword.power === this.spinAt) this.say?.(this.inVR ? 'SPIN ATTACK!\nHold right trigger.\nSwing when it rings!' : 'SPIN ATTACK!\nHold E.\nLet go when it rings!', 7);
    else this.say?.(sword.power < MOST_POWER ? 'Stronger sword!' : 'The sword is complete!', 4);
  }

  // Så mange deler må til for lyn. I historien er det færre deler å finne.
  get stormAt() { return this.quest?.chapter?.storm ?? this.quest?.fight?.storm ?? STORM; }

  // Og så mange for å snurre.
  get spinAt() { return this.quest?.chapter?.whirl ?? this.quest?.fight?.whirl ?? SPIN; }

  // Holdes høyre avtrekker inne? Holder hånden seg fast i noe, teller det ikke.
  get loading() {
    if (!this.inVR) return Boolean(this.bladeDown) || this.keys.has('KeyE');
    if (this.racking || this.clinging?.R || this.arms.hands.R.hung) return false;
    for (const s of this.renderer.xr.getSession?.()?.inputSources ?? []) if (s.handedness === 'right') return Boolean(s.gamepad?.buttons[0]?.pressed);
    return false;
  }

  // Kreftene i sverdet: lading, snurreangrep, lyn og bølger.
  unleash(delta) {
    const { might, sword, head } = this;
    const strong = sword.power >= this.stormAt;
    const able = sword.owned && sword.root.visible && !this.laidDown && !this.dazed && sword.power >= this.spinAt && !this.kite.thrust;
    // Løftet er alt fra rett foran pannen og opp, også når spissen heller bakover. Er hånden lavere, må bladet peke oppover.
    const tall = able ? (sword.end.y - sword.from.y) / sword.end.distanceTo(sword.from) : 0;
    const over = able ? (sword.from.y - head.y) / Math.sqrt(this.big) : -9;
    const high = tall > 0.1 && over > -0.02 || tall > 0.6 && over > -0.16;
    const rising = able && sword.way.y > 0.55 * sword.way.length();
    const what = might.load(delta, { down: able && this.loading, sword, high, rising, storm: strong, vr: this.inVR });
    this.teachSwing(delta, able, this.loading);
    if (might.charge > 0.12) {
      sword.flash = Math.max(sword.flash, 0.4 * might.charge);
      this.thrill = (this.thrill ?? 0) - delta;
      if (this.thrill < 0) { this.thrill = 0.1; this.shudder(0.12 + 0.35 * might.charge + (might.golden ? 0.2 : 0), 50, 'R'); }
      if (!this.rising) this.riseSound();
    } else if (this.rising) { this.rising.stop?.(); this.rising = null; }
    might.show(delta, sword.root.visible ? sword.from : null, sword.end, Math.sqrt(this.big), this.inVR ? 0.85 : 0.55);
    if (what === 'ladd' || what === 'gyllent') {
      // Kling! Det er klart. Den gylne klangen er lysere, og kjennes to ganger.
      const gold = what === 'gyllent';
      this.flat('sverdkling', gold ? 0.75 : 0.6, gold ? 1.335 : 1);
      this.shudder(1, gold ? 160 : 110, 'R');
      const taught = this.taught ??= { ladd: 0, gyllent: 0 };
      if (strong && !this.thundered) this.say?.(this.inVR ? 'Point it at the sky!' : 'Keep holding!', 1.8);
      else if (taught[what]++ < 3) this.say?.(gold ? (this.inVR ? 'Big swing!' : 'Let go!') : (this.inVR ? 'Swing!' : 'Let go!'), 1.4);
    }
    else if (what === 'ring') { this.swings = (this.swings ?? 0) + 1; this.spin(); }
    else if (what === 'lyn') { this.thundered = true; this.storm(); }
    else if (what === 'bølge') {
      const way = v.copy(this.forward).setY(0).normalize().clone();
      if (this.inVR) way.lerp(this.eyeing(), 0.5).normalize(); else sword.swirl();
      might.shoot(sword.end.clone().lerp(sword.from, 0.4), way, sword.end.clone().sub(sword.from));
      this.flat('fkraft', 0.85, 1.15);
      this.flat('elyn', 0.25, 1.6);
      this.shudder(1, 180, 'R');
    }
    might.update(delta, {
      solid: (...way) => this.bane.wallsBetween?.(...way) > 0,
      touch: (wave, from) => this.cleaves(wave, from),
    });
  }

  // Lyden som stiger mens sverdet lader. Den stanser når du slipper eller slår.
  async riseSound() {
    const mine = this.rising = {};
    const sound = await this.voice?.once('sverdlad', 0.42, this.voice.output, 1);
    if (this.rising === mine) mine.stop = () => sound?.stop(); else sound?.stop();
  }

  // Dit øynene ser.
  eyeing() { return this.camera.getWorldDirection(new THREE.Vector3()); }

  // Bølgen går tvers gjennom dem den feller, og stopper i dem som tåler den.
  cleaves(wave, from) {
    if (this.huge?.shot(from, wave.at, { mine: true, kind: 'sverd', size: 0.5, heavy: 0, way: wave.way, at: wave.at }, passes)) { this.spark(wave.at, 30); return true; }
    for (const m of this.monsters) {
      if (!m.root.visible || m.sunk > 0.6 || m.away > 0 || wave.hit.has(m)) continue;
      const middle = new THREE.Vector3(m.hunter.x, THREE.MathUtils.clamp(wave.at.y, m.root.position.y + 0.1, m.root.position.y + 1.7 * m.kind.size), m.hunter.z);
      if (passes(from, wave.at, middle) > 0.4 * m.kind.size + 0.55) continue;
      wave.hit.add(m);
      this.glint(middle, 20);
      m.voice.once('sjokk', 0.5);
      if (!this.wound(m, this.sword.power, 0.8, 0.6, (p, r) => passes(from, wave.at, p) < r + 0.3)) return true;
      this.fell(m, wave.way);
    }
    return false;
  }

  // Snurreangrepet: en ring av kraft som treffer alle rundt deg.
  spin() {
    const { might, sword, head, bane } = this;
    const far = 2.3 + 0.2 * sword.power;
    const floor = bane.groundAt?.(head.x, head.z) ?? 0;
    might.spin(new THREE.Vector3(head.x, Math.max(floor + 0.35, head.y - 0.3), head.z), far, Math.atan2(this.forward.z, this.forward.x), this.inVR && sword.way.dot(v.set(this.forward.z, 0, -this.forward.x)) > 0 ? -1 : 1);
    this.flat('fkraft', 0.9);
    this.flat('espinn', 0.35);
    this.shudder(1, 520);
    this.slow(0.12, 0.35);
    this.whirled(far, floor);
    if (!this.inVR) sword.swirl();
    for (const m of [...this.monsters]) {
      if (!m.root.visible || m.sunk > 0.6 || m.away > 0) continue;
      const { x, z } = m.hunter;
      if (Math.hypot(x - head.x, z - head.z) > far + 0.3 * m.kind.size || bane.wallsBetween?.(head.x, head.z, x, z) > 0) continue;
      const at = new THREE.Vector3(x, m.root.position.y + 0.8 * m.kind.size, z);
      sword.hit(m); // bladet selv skal ikke treffe det samtidig
      this.glint(at, 24);
      m.voice.once('slag', 0.8);
      if (this.wound(m, sword.power, 1.7, 1.8, () => true)) this.fell(m, at.clone().sub(head).setY(0.2).normalize());
    }
  }

  // Gnistene kastes ut fra virvelen, hele veien rundt.
  whirled(far, floor) {
    this.motes.burst(64, floor + 0.01, (d) => {
      const w = Math.random() * 2 * Math.PI;
      d.at.set(this.head.x + 0.6 * far * Math.cos(w), Math.max(floor + 0.3, this.head.y - 0.5 + 0.3 * Math.random()), this.head.z + 0.6 * far * Math.sin(w));
      const fast = 1 + 0.9 * Math.random();
      d.speed.set((-Math.sin(w) * 3 + Math.cos(w) * 2.4) * fast, 0.8 + 2.2 * Math.random(), (Math.cos(w) * 3 + Math.sin(w) * 2.4) * fast);
    });
  }

  // Lynet slår ned i dem som er nærmest, ett etter ett.
  storm() {
    const { might, head, sword } = this;
    const near = this.monsters.filter((m) => m.root.visible && m.sunk < 0.6 && m.away <= 0 && Math.hypot(m.hunter.x - head.x, m.hunter.z - head.z) < 16)
      .sort((m, n) => Math.hypot(m.hunter.x - head.x, m.hunter.z - head.z) - Math.hypot(n.hunter.x - head.x, n.hunter.z - head.z)).slice(0, 4);
    this.flat('elyn', 1);
    this.shudder(1, 420);
    sword.flash = 1;
    const ground = (x, z) => new THREE.Vector3(x, this.bane.groundAt?.(x, z) ?? 0, z);
    might.strike(sword.end.clone(), 0, () => {}); // først ned i bladet ditt
    if (!near.length) might.strike(ground(head.x + 5 * this.forward.x, head.z + 5 * this.forward.z), 0.15, () => {});
    near.forEach((m, i) => might.strike(ground(m.hunter.x, m.hunter.z), 0.15 + 0.12 * i, () => {
      if (m.away > 0 || !m.root.visible) return;
      const at = new THREE.Vector3(m.hunter.x, m.root.position.y + 0.9 * m.kind.size, m.hunter.z);
      this.spark(at, 40);
      m.voice.once('sjokk', 0.8);
      if (this.wound(m, sword.power, 2.4, 1.4, () => true)) this.fell(m, new THREE.Vector3(m.hunter.x - head.x, 0.4, m.hunter.z - head.z).normalize());
    }));
    this.huge?.zap?.(sword.power);
  }

  loseSword() {
    this.sword.lose();
    this.bow.reset();
    this.blaster.owned = false;
    this.blaster.reset();
    this.kite.level = 0;
    this.ammo.clear();
    this.charges.clear();
  }

  // Blasteren minibossen slapp. Den sitter på venstre hånd, og man kan fortsatt gå med den.
  gainBlaster() {
    this.blaster.owned = true;
    this.blaster.refill();
    this.gunHand = this.gunSide;
    this.flat('evne', 0.8);
    this.say?.(this.inVR ? `${this.gunHand === 'R' ? 'Right' : 'Left'} trigger to shoot.\nHold to charge.` : 'Click to shoot. E to hit.\nHold to charge.', 5);
  }

  // Skjoldet lå på bakken, og nå spennes det fast på armen din. Har du det alt, blir det sterkere.
  gainShield() {
    this.kite.grow();
    this.flat('evne', 0.8);
    this.shudder(0.8, 180, 'L'); // det sitter på armen med en gang
    if (this.kite.level === HOLY) this.say?.('Holy shield!\nHits drain its light.', 5);
    else if (this.kite.level > 1) this.say?.(`Stronger shield!\nIt holds ${this.kite.holds - 1} hits.`, 4);
    else this.say?.(this.inVR ? 'Shield! Raise your\narm to block.\nPunch with it too.' : 'Hold Q to block.\nE to bash!', 5);
  }

  // Fyller blasteren, for eksempel mellom to bosser. count er hvor mange skudd du får i reserve. Uten tall blir alt fylt.
  refill(count) { if (count === undefined) this.blaster.refill(); else this.blaster.gain(count, 40); }

  // Legger plasma til blasteren på bakken. count er hvor mange patroner, og load er ild, strom eller syre når det ikke er vanlig plasma.
  // Har du ikke plass til den, blir det et annet slag, eller ingenting. Ellers ligger den der uten at du kan ta den.
  dropAmmo(at, count = 1, load = null) {
    const { blaster } = this;
    if (!blaster.owned) return;
    if (load && blaster.extra[load] >= HOLDS) load = Object.keys(LOADS).find((k) => blaster.extra[k] < HOLDS) ?? null;
    if (!load && blaster.spare >= CARRY) return;
    this.ammo.drop(at, this.bane.groundAt?.(at.x, at.z) ?? 0, count, load);
  }

  // Bytter mellom plasma, ild, strøm og syre.
  pressSwap() {
    if (this.quest?.chapter?.pressSwap?.()) return;
    if (this.light || this.scare || this.trip) return;
    if (!this.blaster.root.visible) { this.cast?.roar(); return; } // er du et monster, er evnen her når A er opptatt med et kort
    if (!this.blaster.swap()) { this.flat('klikk', 0.3, 0.8); return; }
    const { loaded } = this.blaster;
    this.say?.(loaded ? LOADS[loaded].name : 'PLASMA', 1);
  }

  // Tar opp plasmaet du går bort til.
  gather(delta, hands) {
    this.stuffed = Math.max(0, (this.stuffed ?? 0) - delta);
    this.ammo.update(delta, {
      head: this.head, hands: this.inVR ? Object.values(hands) : [], room: (load) => (load ? this.blaster.extra[load] < HOLDS : this.blaster.spare < CARRY), solid: (...way) => this.bane.wallsBetween(...way) > 0,
      full: (load) => {
        if (this.stuffed > 0) return;
        this.stuffed = NAGS;
        this.say?.(`${load ? LOADS[load].name : 'AMMO'} FULL!\nShoot some first.`, 2);
        this.flat('klikk', 0.3, 0.7);
      },
      take: (at, load, worth) => {
        if (load) {
          if (!this.blaster.take(load, GIVES)) return false;
          this.flat('evne', 0.4, 1.4);
          this.say?.(this.advised.has('bytte') ? `${LOADS[load].name} AMMO!` : `${LOADS[load].name} AMMO!\n${this.inVR ? 'Click left stick to swap.' : 'B to swap.'}`, this.advised.has('bytte') ? 1.6 : 4);
          this.advised.add('bytte');
        } else if (!this.blaster.gain(EACH * worth)) return false;
        this.hitVoice(at)?.once('klikk', 0.6, undefined, 1.6);
        this.shudder(0.4, 50, 'L');
        this.glint(at, 8);
        return true;
      },
    });
  }

  // Buen med sprengpiler. Så lenge du har den, er sverdet og blasteren borte.
  gainBow() {
    this.bow.gain();
    this.sound?.prepare?.(...BOW_SOUNDS);
    this.flat('evne', 0.8);
    this.say?.(this.inVR ? 'Grab the string: right trigger.\nPull, aim, let go!' : 'Hold click to pull.\nLet go to shoot!', 5);
  }

  // Er sverdet lagt bort fordi høyre hånd har noe annet?
  get laidDown() { return this.bow.owned || Boolean(this.launcher?.owned) || this.banner?.side === 'R' || this.spearIn('R'); }

  // Hvilken hånd pistolen hører hjemme i: den høyre når du ikke har sverd, og den venstre når høyre hånd har sverdet eller noe annet (Peder, 30.12).
  // Det du kaster i Gun Ape PvP, ligger i den hånden som er igjen, se Throws i duellvaapen.js.
  get gunSide() {
    const { chapter } = this.quest ?? {};
    const taken = this.sword.owned || this.banner?.side === 'R' || this.spearIn('R') || chapter?.throwing?.held?.R || chapter?.pipe?.owned || chapter?.handful || chapter?.arms?.fills;
    return this.blaster.owned && !taken ? 'R' : 'L';
  }

  // Bytter pistolen hånd, slipper den det den holdt på med, og avtrekkeren må trykkes på nytt.
  regrip() {
    const side = this.gunSide;
    if (side === (this.gunHand ??= 'L')) return;
    this.gunHand = side;
    const { blaster } = this;
    this.chargeSound?.stop();
    this.chargeSound = null;
    blaster.letGo();
    blaster.holding = blaster.close = this.racking = false;
    this['pressFire-left'] = this['pressFire-right'] = true;
    if (this.inVR && blaster.root.visible) this.shudder(0.5, 60, side);
  }

  // Hånden som er ledig til å lade pistolen med.
  get offHand() { return this.gunHand === 'R' ? 'L' : 'R'; }

  // Har denne hånden et spyd fra bakken? Da er det den ellers holder, borte til du har kastet.
  spearIn(side) { return Boolean(this.inVR && this.loose.held && this.loose.side === side); }

  // Og er venstre hånd opptatt, så blasteren og skjoldet er borte?
  get fullHands() { return this.twoHands || this.banner?.side === 'L'; }

  // Er begge hendene opptatt med ett våpen?
  get twoHands() { return this.bow.owned || Boolean(this.launcher?.owned) || Boolean(this.quest?.chapter?.arms?.gat?.owned); }

  // Er pistolen lagt bort fordi hånden den er i, har noe annet?
  get holstered() { return this.twoHands || this.banner?.side === this.gunHand || this.spearIn(this.gunHand); }

  // Legger en bazooka på bakken, så du kan ta den. Har du en fra før, blir den fylt.
  readyBazooka() { this.launcher ??= new ArenaBazooka(this, this.scene); }

  offerBazooka(at) {
    this.readyBazooka();
    if (this.launcher.owned) this.launcher.fill(Infinity); else this.launcher.offer(at);
  }

  loseBazooka() {
    this.launcher?.dispose();
    this.launcher = null;
  }

  // Banhammeren du tok med deg fra lobbyen.
  loseBanner() {
    this.banner?.dispose();
    this.banner = null;
  }

  // Noe tungt og hardt slår rundt seg: en bazooka som kastes, eller banhammeren. hit er de som alt har fått sitt. Svarer med den som ble truffet.
  thump(at, radius, force, hit) {
    if (this.huge && !hit.has(this.huge) && this.huge.shot(at, at, { mine: true, kind: 'spyd', size: 0.3 + radius, heavy: force, at, way: this.forward }, (a, b, p) => p.distanceTo(b))) {
      hit.add(this.huge);
      this.spark(at, 40);
      return this.huge;
    }
    for (const m of this.monsters) {
      if (hit.has(m) || !m.root.visible || m.sunk > 0.6 || m.away > 0) continue;
      const y = THREE.MathUtils.clamp(at.y, m.root.position.y, m.root.position.y + 1.7 * m.kind.size);
      if (Math.hypot(m.hunter.x - at.x, y - at.y, m.hunter.z - at.z) > radius + 0.42 * m.kind.size) continue;
      hit.add(m);
      const { x, z } = this.head;
      this.spark(at, 26);
      this.marks.mark('hardt', at, { big: 1.3 * Math.sqrt(m.kind.size) });
      m.voice.once('slag', 1, undefined, 0.8);
      const dead = this.wound(m, this.boltPower(m), force, 1.2, () => true);
      if (dead) this.fell(m, new THREE.Vector3(m.hunter.x - x, 0.5, m.hunter.z - z).normalize());
      else if (m.kind.health < 10) m.shove(x, z, 1.4);
      return m;
    }
    return null;
  }

  get pinching() { return this.pinches('R'); }

  // Klemmer denne hånden, med avtrekkeren eller sideknappen?
  pinches(side) {
    for (const s of this.renderer.xr.getSession?.()?.inputSources ?? []) if (s.handedness === (side === 'R' ? 'right' : 'left')) return Boolean(s.gamepad?.buttons[0]?.pressed || s.gamepad?.buttons[1]?.pressed);
    return false;
  }

  // Buen i hendene, og pilene i lufta.
  archery(delta, hands) {
    const { bow } = this;
    if (bow.owned || bow.tossed > 0) {
      const was = bow.gripped;
      const before = bow.draw;
      const shot = bow.carry(delta, this.inVR ? { hands, pulls: this.pinching, big: Math.sqrt(this.big), targets: this.aims() } : { camera: this.camera, targets: this.aims() });
      if (shot?.empty) this.say?.('Empty!', 2);
      else if (shot) this.shudder(1, 90);
      else if (bow.gripped) {
        if (before < 0.97 && bow.draw >= 0.97) this.shudder(0.9, 45); // helt trukket
        // Strengen knirker i hendene mens du trekker.
        this.creak = (this.creak ?? 0) + Math.abs(bow.draw - before);
        if (!was || this.creak > 0.07) { this.creak = 0; this.shudder(0.2 + 0.5 * bow.draw, 30); }
      }
    }
    bow.fly(delta, (from, to) => this.arrowHits(from, to));
  }

  arrowHits(from, to) {
    for (const { position, radius } of this.aims()) if (passes(from, to, position) < radius + 0.12) return position.clone().lerp(to, 0.4);
    const floor = this.bane.groundAt?.(to.x, to.z) ?? 0;
    if (to.y < floor + 0.05) return to.clone().setY(floor + 0.15);
    // Smale steg, så den ikke går gjennom vegger.
    if (to.y < floor + HEIGHT && this.bane.wallsBetween(from.x, from.z, to.x, to.z)) return from.clone();
    return null;
  }

  // Alle som står nær, får kjenne det. Du selv blir ikke skadet.
  explode(at, heard = false) {
    if (!heard) this.sound?.from('eksplosjon', at.toArray(), { level: 2.4, reach: 7 });
    const near = 1 - Math.min(1, at.distanceTo(this.head) / 14);
    this.shudder(0.35 + 0.65 * near, 320);
    this.spark(at, 40);
    for (const t of [...this.targets]) if (t.position.distanceTo(at) < t.radius + 1) t.hit?.(3);
    for (const eel of this.eels) if (eel.root.visible && eel.middle.distanceTo(at) < BANG + eel.kind.size) eel.hurt();
    for (const m of this.monsters) {
      if (!m.root.visible || m.sunk > 0.6 || m.away > 0) continue;
      const gap = Math.max(0, Math.hypot(m.hunter.x - at.x, m.hunter.z - at.z) - 0.4 * m.kind.size);
      if (gap > BANG) continue;
      m.voice.once('sjokk', 0.5);
      if (m.strike(at.x, at.z, this.boltPower(m), 5 * (1 - 0.6 * gap / BANG), 1.6)) this.fell(m, new THREE.Vector3(m.hunter.x - at.x, 0.4, m.hunter.z - at.z).normalize());
    }
  }

  // På skjerm: skyter venstre museknapp nå? Ellers slår den, kaster eller trykker på det du ser på.
  get clickShoots() {
    if (this.inVR || this.launcher?.owned || this.loose.held) return false;
    const { chapter } = this.quest ?? {};
    if (chapter?.building || chapter?.box?.open || (chapter?.match?.state && chapter.match.state !== 'runde')) return false;
    if (chapter?.archery?.drawn) return true; // buen av bambus
    return this.bow.owned || Boolean(chapter?.arms?.gat?.owned) || Boolean(this.blaster.owned && this.blaster.root.visible);
  }

  // Avtrekkeren på venstre hånd, eller venstre museknapp. Et trykk skyter. Holder du inne, lader den til et stort skudd.
  pressFire() {
    if (this.loose.held || this.launcher?.owned || (this.banner && this.banner.side === this.gunHand) || this.quest?.chapter?.pressFire?.()) return;
    if (this.bow.owned) { this.bow.holding = !this.inVR && !this.light && !this.scare && !this.trip; return; }
    if (this.light || this.scare || this.trip) return;
    if (this.dazed > 0) { if (this.blaster.owned) this.flat('klikk', 0.5); return; }
    if (this.blaster.owned && this.blaster.empty) {
      this.flat('klikk', 0.5);
      if (!this.blaster.reload() && !this.blaster.spare && !(this.blaster.busy > 0) && !(this.nagged > 0)) { // tom: et trykk til lader
        const sword = this.sword.owned && !this.laidDown;
        this.say?.(!sword ? 'No ammo!' : this.inVR ? 'No ammo!\nUse the sword!' : 'No ammo!\nUse the sword: Press E', 2.4);
        this.nagged = NAGS;
      }
      return;
    }
    if (!this.inVR && this.blaster.wait > 0) { this.eager = 'nede'; return; } // et litt for tidlig trykk går av når våpenet er klart
    this.fired(this.blaster.fire(this.aim));
  }

  // R på skjerm lader når du holder noe som lades, slik folk er vant til. Ellers er det et trykk som før.
  reloads() {
    const waits = this.quest?.chapter?.match?.state && this.quest.chapter.match.state !== 'runde'; // før runden begynner, skal R heller ikke skyte
    if (this.inVR || this.quest?.chapter?.building || !(this.clickShoots || waits) || this.bow.owned || !this.blaster.root.visible) return false;
    if (!this.light && !this.scare && !this.trip) this.blaster.reload();
    return true;
  }

  // Den andre evnen når du er et monster. Svarer nei når du ikke er det.
  second() {
    if (this.light || this.scare || this.trip) return false;
    return Boolean(this.quest?.chapter?.second?.() || this.cast?.second());
  }

  // Et trykk på høyre stikke lader pistolen, om du ikke er et monster.
  pressLoad() {
    if (this.second()) return;
    if (!this.light && this.blaster.root.visible && !this.scare && !this.trip) this.blaster.reload();
  }

  releaseFire() {
    if (this.bow.owned) { this.bow.holding = false; return; }
    this.chargeSound?.stop();
    this.chargeSound = null;
    if (this.eager) { this.eager = 'sluppet'; return; }
    if (this.light || this.scare || this.trip || this.dazed > 0) { this.blaster.holding = false; return; }
    this.fired(this.blaster.release(this.aim));
  }

  // På skjermen går skuddet dit du ser. Ligger siktet på en fiende, går det rett mot den.
  get aim() { return this.prey?.clone() ?? (this.inVR ? null : this.head.clone().addScaledVector(this.forward, this.reaches ?? 14)); }

  // Finner hva siktet ligger på, og flytter ringen dit.
  takeAim(delta) {
    const { blaster, bow } = this;
    // Med buen kommer siktet først når du har trukket strengen.
    const drawn = bow.owned && bow.root.visible && bow.draw > 0.25;
    const on = (drawn || blaster.root.visible) && !this.scare && !this.trip && !this.light;
    this.prey = null;
    if (!on) { blaster.sight.update(delta, { on }); return; }
    const [from, way] = [new THREE.Vector3(), new THREE.Vector3()];
    if (drawn) { bow.root.getWorldPosition(from); way.copy(bow.way); } else blaster.barrel(from, way);
    if (!this.inVR) { from.copy(this.head); way.copy(this.forward); } // på skjerm er siktet midt i bildet, også på nært hold
    // Veien fram til første vegg eller gulvet.
    let far = 0;
    const at = from.clone();
    const { steady, outlook = 26 } = this.quest?.chapter ?? {}; // på skytebanen er det lengre å se, og mer hjelp uten briller
    for (; far < outlook; far += 0.25) {
      const [x, z] = [at.x, at.z];
      at.addScaledVector(way, 0.25);
      if (at.y < (this.bane.groundAt?.(at.x, at.z) ?? 0) || (at.y < HEIGHT && this.bane.wallsBetween(x, z, at.x, at.z))) break;
    }
    this.reaches = Math.min(14, Math.max(2.5, far));
    let best = drawn ? BOW_AIM * (this.inVR ? 1 : 0.85) : AIM * (this.inVR ? 1 : steady ?? 1.8); // med styreflate og stikke er det lettere å bomme litt
    for (const { position, radius, lead } of this.aims()) {
      const to = v.copy(lead ?? position).sub(from);
      const along = to.dot(way);
      if (along < 0.3 || along > far + radius) continue;
      const off = Math.max(0, Math.sqrt(Math.max(0, to.lengthSq() - along * along)) - radius) / along;
      if (off < best) { best = off; this.prey = (lead ?? position).clone(); }
    }
    if (this.prey) {
      // Rett på kroppen treffer skuddet der du peker. Like ved siden av hjelper siktet deg det siste stykket.
      const along = v.copy(this.prey).sub(from).dot(way);
      const point = from.clone().addScaledVector(way, along);
      if (best === 0) this.prey.copy(point);
      far = from.distanceTo(this.prey);
      way.copy(this.prey).sub(from).normalize();
    }
    blaster.sight.update(delta, { on, from, way, far: Math.max(0.6, far - 0.05), locked: Boolean(this.prey), eyes: this.head, charge: drawn ? bow.draw : blaster.charge, hot: !drawn && blaster.empty, beam: this.inVR });
  }

  // Alt det går an å sikte på: fiender, ålen og ting som kan ødelegges.
  aims() {
    const list = this.targets.map(({ position, radius, lead }) => ({ position, radius, lead })); // lead er dit den er på vei, om den glir
    const held = this.inVR ? null : this.quest?.chapter?.meal?.held;
    if (held?.caught && !held.over) list.push({ position: held.hold(new THREE.Vector3()), radius: 0.3 + 0.18 * held.m.kind.size });
    for (const m of this.monsters) {
      if (!m.root.visible || m.sunk > 0.6 || m.away > 0) continue;
      const { x, z } = m.hunter;
      if (m.opened > 0) list.push({ position: m.weak.clone(), radius: 0.2 * m.kind.size });
      for (const y of [0.6, 1.2]) list.push({ position: new THREE.Vector3(x, m.root.position.y + y * m.kind.size, z), radius: 0.33 * m.kind.size });
    }
    for (const eel of this.eels) if (eel.root.visible) list.push({ position: eel.middle.clone(), radius: 0.6 * eel.kind.size });
    return list;
  }

  fired(how) {
    if (!how) return;
    this.flat(how === 'stor' ? 'plasmastor' : 'plasma', how === 'stor' ? 0.9 : 0.6, (0.95 + 0.1 * Math.random()) * (LOADS[this.blaster.fired]?.pitch ?? 1));
    this.shudder(1, how === 'stor' ? 320 : 130, this.gunHand);
  }

  // Blasteren lader opp et stort skudd, går tom, eller sluttstykket blir trukket.
  async blasterSound(what) {
    if (what === 'trekk' && !this.inVR && this.mate?.saying?.startsWith('Empty!')) this.noteLeft = Math.min(this.noteLeft, 0.2); // ladet, så beskjeden er brukt opp
    if (what !== 'lad') {
      const [name, volume, pitch, feel] = { ved: ['klikk', 0.12, 1.5, 0.35], grep: ['klikk', 0.5, 0.8, 0.6], trekk: ['klikk', 1, 0.62, 1], ladet: ['klikk', 1, 1.15, 1], tom: ['klikk', 0.5, 0.8, 0.3], tomt: ['damp', 0.45, 1.3, 0.6], bytte: ['klikk', 0.7, 1.35, 0.6] }[what];
      this.flat(name, volume, pitch);
      if (what === 'ladet') this.flat('evne', 0.18, 1.7);
      if (this.inVR) {
        if (what !== 'tomt') this.shudder(feel, what === 'ladet' ? 110 : what === 'ved' ? 25 : 60, this.offHand);
        if (what !== 'ved' && what !== 'grep') this.shudder(feel, what === 'ladet' ? 110 : 45, this.gunHand);
      }
      if (what === 'tomt') this.advise('lade', this.inVR ? 'Empty!\nSqueeze again to reload.' : this.blaster.spare ? 'Empty!\nPress R to reload.' : 'No ammo!\nUse the sword: Press E', 4);
      return;
    }
    this.chargeSound?.stop();
    const sound = await this.voice?.once('lad', 0.55, this.voice.output, 1);
    if (this.blaster.holding) this.chargeSound = sound;
    else sound?.stop();
  }

  // Kulene som er i lufta, dine og minibossens.
  shoot(delta, hands) {
    const { blaster } = this;
    this.nagged = Math.max(0, (this.nagged ?? 0) - delta);
    this.regrip();
    const { gunHand, offHand } = this;
    const hand = this.inVR && !this.holstered ? hands[gunHand] : null;
    this.archery(delta, hands);
    blaster.carry(delta, hand, this.inVR || this.holstered || this.loose.held ? null : this.camera, Math.sqrt(this.big), gunHand);
    if (this.eager && (blaster.ready || !(blaster.wait > 0))) {
      const up = this.eager === 'sluppet';
      this.eager = null;
      if (!this.light && !this.scare && !this.trip && !(this.dazed > 0)) this.fired(blaster.fire(this.aim));
      if (up) blaster.holding = false;
    }
    // Den andre hånden kan ta tak i sluttstykket. Er det den høyre, er sverdet borte så lenge.
    const free = this.inVR && blaster.root.visible && this.banner?.side !== offHand && !this.arms.hands[offHand].hung;
    this.racking = blaster.rack(free ? hands[offHand] : null, free && this.pinches(offHand), delta);
    if (this.racking) hands[offHand].hold = 1;
    this.shieldUp(delta, hands);
    this.gather(delta, hands);
    this.takeAim(delta);
    if (blaster.charge > 0.1) {
      this.tremble = (this.tremble ?? 0) - delta;
      if (this.tremble < 0) { this.tremble = 0.09; this.shudder(0.12 + 0.35 * blaster.charge, 60, gunHand); }
    }
    // Et klikk når skuddet er stort nok, og et til når det er så stort det kan bli.
    for (const [full, pitch] of [[0.56, 1.1], [1, 1.5]]) if ((this.charged ?? 0) < full && blaster.charge >= full) { this.shudder(0.9, 45, gunHand); this.flat('klikk', 0.45, pitch); }
    this.charged = blaster.charge;
    this.sparks.fly(delta);
    this.gold.fly(delta);
    this.smoulder(delta);
    this.embers.fly(delta);
    this.charges.update(delta);
    this.marks.update(delta);
    this.loose.update(delta);
    this.handleLoose(delta, hands);
    this.splinters.fly(delta);
    for (const m of this.monsters) {
      if (!m.kind.shoots || !m.root.visible || m.sunk > 0 || m.away > 0 || m.hunter.stun > 0) continue;
      const gap = Math.hypot(m.hunter.x - this.head.x, m.hunter.z - this.head.z);
      const { spits } = m.kind;
      // Spytteren venter mens en annen er i ferd med å slå, og mens du er svimmel.
      if (spits && (this.dazed > 0 || this.monsters.some((o) => o.windup > 0))) continue;
      const before = m.reload;
      m.reload -= delta;
      if (spits) {
        if (before > 0.7 && m.reload <= 0.7) m.voice.once('sug', 1, undefined, 1.5); // den trekker pusten først
        m.full = THREE.MathUtils.clamp(1 - m.reload / 0.7, 0, 1);
        if (m.full > 0) m.hunter.turn = Math.atan2(this.head.x - m.hunter.x, this.head.z - m.hunter.z);
      }
      if (m.reload > 0 || gap < 2.5 || this.bane.wallsBetween(m.hunter.x, m.hunter.z, this.head.x, this.head.z)) continue;
      // En rasende boss skyter tre på rad.
      m.salvo = m.fury && !spits ? ((m.salvo ?? 0) + 1) % 3 : 0;
      m.reload = spits ? 4.6 + Math.random() * 2 : m.salvo ? 0.55 : 3.4;
      if (spits) {
        m.full = 0;
        const mouth = (m.figure.bones.Munn ?? m.figure.bones.Hode).getWorldPosition(new THREE.Vector3());
        blaster.send(mouth, this.head.clone().sub(mouth), false, 4.2, 0.17, 0, { who: m, spit: true });
        m.voice.once('spytt', 1);
        continue;
      }
      const from = this.gunner.muzzle(m) ?? (m.figure.bones.HåndL ?? m.figure.bones.Hode).getWorldPosition(new THREE.Vector3());
      this.spark(from, 6);
      blaster.send(from, this.head.clone().sub(from), false, undefined, undefined, 0, { who: m });
      m.voice.once('plasma', 1, undefined, 0.55);
    }
    blaster.fly(delta, this.bane, (bolt, from, wall) => this.impact(bolt, from, wall));
  }

  // Ridderskjoldet er på armen din når du har funnet det.
  shieldUp(delta, hands) {
    const { kite, inVR } = this;
    // På romskipet løper du, og der er det nok med blaster og sverd (Peder, 27.12).
    kite.owned = kite.earned && !this.fullHands && !this.disguised && this.bane.key !== 'romskip' && !this.quest?.fight; // i historien er du uten, også om du har det lagret fra før
    kite.easy = rules().tough < 1;
    kite.aimed = (this.gunHand === 'L' && this.blaster.owned && this.blaster.root.visible) || Boolean(this.quest?.chapter?.throws?.held.L);
    kite.worn = inVR; // på armen, og ikke styrt med en knapp
    kite.update(delta, inVR ? hands.L : null, this.camera, this.keys.has('KeyX'), Math.sqrt(this.big), { six: this.me?.figure.uniforms.uSix.value, head: this.head, forward: this.forward, free: !this.arms.hands.L.hung && !this.clinging?.L, yaw: this.body.rotation.y });
    if (kite.clicked) { kite.clicked = false; this.hitVoice(kite.middle)?.once('dunk', 0.35, undefined, 1.7); this.shudder(0.7, 70, 'L'); } // det låste seg i vakt
    if (kite.filled) { kite.filled = false; this.hitVoice(kite.middle)?.once('evne', 0.35, undefined, 1.5); this.shudder(0.35, 90, 'L'); } // lyset er helt tilbake
    if (kite.hits) this.bash();
  }

  // Skjoldet slår. Den det treffer, mister pusten et øyeblikk. De store får bare et rykk.
  bash() {
    const { kite, head } = this;
    if (kite.power >= FULL) { this.burst(); return; }
    for (const m of this.monsters) {
      if (!m.root.visible || m.sunk > 0.6 || m.away > 0 || m.roar > 0) continue;
      const { x, z } = m.hunter;
      const [dx, dz] = [x - kite.middle.x, z - kite.middle.z];
      if (Math.hypot(dx, dz) > (REACH + 0.42 * m.kind.size) * Math.sqrt(this.big) || kite.middle.y > m.root.position.y + 1.9 * m.kind.size) continue;
      if ((x - head.x) * this.forward.x + (z - head.z) * this.forward.z < 0 || (kite.worn && kite.way.x * (x - head.x) + kite.way.z * (z - head.z) < 0)) continue;
      kite.hit();
      const at = kite.middle.clone().lerp(v.set(x, kite.middle.y, z), 0.4);
      this.spark(at, 24);
      this.marks.mark('blokkert', at, { big: 1.2 });
      this.hitVoice(at)?.once('dunk', 1, undefined, 0.75);
      m.voice.once('slag', 0.8, undefined, 0.8);
      this.shudder(1, 160, 'L');
      this.slow(0.1, 0.25);
      if (m.blocks(head.x, head.z)) { m.dent(head.x, head.z, 1); return; }
      const again = m.time - (m.bashed ?? -9) < 4; // rett etterpå er den på vakt
      m.bashed = m.time;
      m.poise -= 1;
      if (m.poise <= 0) { this.throwOff(m); return; }
      if (m.kind.health >= 10) { m.shove(head.x, head.z, 0.25); m.stall = Math.max(m.stall, 0.2); return; }
      this.crowd.stop(m);
      m.shove(head.x, head.z, 1.1 / Math.sqrt(m.kind.size));
      m.hunter.stun = Math.max(m.hunter.stun, again ? 0.45 * BASHED : BASHED);
      m.shaking = true;
      return;
    }
  }

  // Skjoldet er fullt av kraft, og alt slippes ut: en bølge som velter alle rundt deg.
  burst() {
    const { kite, head } = this;
    kite.hit();
    kite.power = 0;
    const at = kite.middle.clone();
    this.spark(at, 34);
    this.marks.mark('svakt', at, { big: 2.2 });
    this.crowd.slam({ x: head.x, z: head.z }, WAVE, 5);
    this.hitVoice(at)?.once('plasmasmell', 1, undefined, 0.8);
    this.flat('nedslag', 1);
    this.shudder(1, 320);
    this.slow(0.25, 0.25);
    this.world?.arena?.react('stor');
    for (const m of [...this.monsters]) {
      const { hunter: { x, z }, kind } = m;
      if (!m.root.visible || m.sunk > 0.6 || m.away > 0 || Math.hypot(x - head.x, z - head.z) > WAVE + 0.42 * kind.size) continue;
      if (this.wound(m, this.boltPower(m), 1, 1.2, () => false)) { this.fell(m, new THREE.Vector3(x - head.x, 0.6, z - head.z).normalize()); continue; }
      if (kind.health >= 10) { m.shove(head.x, head.z, 0.5); m.poise -= 1; if (m.poise <= 0) this.throwOff(m); continue; }
      m.shove(head.x, head.z, 2.2 / Math.sqrt(kind.size));
      this.throwOff(m);
    }
  }

  // Den som stormer eller hopper på deg, løper rett i skjoldet og blir ør. Bosser må du møte akkurat i tide.
  halt(m) {
    if (m.kind.health >= 10 && !this.kite.sharp) return false;
    const clean = this.shielded(this.kite.middle.clone(), 2);
    m.voice.once('dunk', 1, undefined, 0.7);
    m.shove(this.head.x, this.head.z, 0.8);
    this.throwOff(m, clean ? undefined : LATE);
    return true;
  }

  // Noe traff skjoldet. Svarer ja når det ble løftet akkurat i tide.
  shielded(at, much = 1) {
    this.onBlock?.();
    const { kite } = this;
    const clean = kite.sharp;
    if (!this.quest?.chapter?.arms && kite.store(clean ? 2 : 1)) { // i Gun Ape samles det ingen kraft, for der slår skjoldet på sin egen måte
      this.hitVoice(at)?.once('evne', 0.8, undefined, 1.25);
      this.shudder(0.9, 260, 'L');
      this.advise('kraft', this.inVR ? 'Shield is full!\nPunch with it!' : 'Shield is full!\nHold Q, press E!', 3);
    } else if (!clean) this.advise('itide', this.inVR ? 'Raise it just in time\nfor a perfect block!' : 'Press Q just in time\nfor a perfect block!', 3);
    if (clean) {
      kite.spare();
      this.spark(at, 22);
      this.marks.mark('parert', at, { big: 1.4 });
      this.hitVoice(at)?.once('parade', 0.8, undefined, 0.8);
      this.hitVoice(at)?.once('dunk', 1, undefined, 0.9);
      this.slow(0.28, 0.22);
      this.shudder(1, 200, 'L');
      this.world?.arena?.react('stor');
      return true;
    }
    this.spark(at, 18);
    this.marks.mark('blokkert', at);
    this.hitVoice(at)?.once('dunk', 0.95, undefined, 1.1);
    this.shudder(1, 120, 'L');
    if (!kite.spend(much)) return false;
    // For mange på rad: armen blir slått til side, og du mister balansen.
    this.dazed = STAGGER;
    this.flat('nedslag', 0.9);
    this.flat('damp', 0.4);
    this.shudder(1, 480);
    this.say?.('Off balance!', 1.6);
    return false;
  }

  // En modus kan bestemme selv hvem som blir truffet, med impact() i kapitlet sitt. Svarer den ikke, gjelder det vanlige.
  impact(bolt, from, wall) {
    const own = this.quest?.chapter?.impact?.(bolt, from, wall);
    if (own !== undefined) return own;
    const { at } = bolt;
    if (bolt.mine || bolt.back) {
      for (const t of this.targets) if (passes(from, at, t.position) < t.radius + bolt.size) { this.spark(at, 40); t.hit?.(bolt.heavy ? 3 : 1); return true; }
      // På skjerm redder et skudd i hånden også vennen din.
      const held = this.inVR ? null : this.quest?.chapter?.meal?.held;
      if (held?.caught && !held.over && passes(from, at, held.hold(new THREE.Vector3())) < 0.3 + 0.18 * held.m.kind.size + bolt.size) { this.spark(at, 30); this.marks.mark('treff', at.clone(), { big: 1.2 }); held.blows += bolt.heavy ? 2 : 1; return true; }
      for (const eel of this.eels) if (eel.root.visible && passes(from, at, eel.middle) < 0.75 * eel.kind.size + bolt.size) { this.spark(at, 30); eel.hurt(); return true; }
      if (this.huge?.shot(from, at, bolt, passes)) { this.spark(at, 30); return true; }
      for (const m of this.monsters) {
        if (!m.root.visible || m.sunk > 0.6 || m.away > 0) continue;
        const { x, z } = m.hunter;
        const middle = v.set(x, THREE.MathUtils.clamp(at.y, m.root.position.y + 0.1, m.root.position.y + 1.7 * m.kind.size), z);
        if (passes(from, at, middle) > 0.4 * m.kind.size + bolt.size) continue;
        this.spark(at, 25);
        m.voice.once('sjokk', 0.4);
        this.sizzle(m.voice, bolt);
        // En kule du har slått tilbake, gjør mye mer enn et vanlig skudd. Den store gjør mest, og tar dem som står rundt også.
        const force = bolt.back ? (bolt.weak ? 1.2 : 3) : bolt.heavy ? 2.6 * bolt.heavy : 0.8;
        if (this.wound(m, this.boltPower(m), force, bolt.back || bolt.heavy ? 1.5 : 0.35, (p, r) => passes(from, at.clone().addScaledVector(bolt.way, m.kind.size), p) < 0.6 * r + bolt.size)) this.fell(m, bolt.way);
        this.quest?.chapter?.styled?.(bolt.back ? 'return' : 'shot', bolt.back ? 2 : 0);
        if (bolt.heavy) this.blastAround(at, m);
        if (bolt.load) this.charges.hit(bolt.load, at.clone(), m, bolt.heavy);
        return true;
      }
    } else {
      if (this.sword.swinging && this.sword.distance(at) < 0.4 + bolt.size) {
        // Slått tilbake med sverdet, rett mot den som skjøt.
        this.returnBolt(bolt);
        this.flat('sjokk', 0.8);
        this.shudder(1, 120);
        this.sword.flash = 1;
        return false;
      }
      if (this.kite.stops(from, at, passes, bolt.size)) {
        // Kulen spretter tilbake dit den kom fra. Den gjør mest når blokken er perfekt.
        if (bolt.costs) { if (bolt.ghost) return true; if (!this.shielded(at.clone(), this.shooters.wears)) return true; } // de tre kulene på rad tømmer skjoldet. Bare en perfekt blokk sender dem tilbake
        else bolt.weak = !this.shielded(at.clone());
        this.returnBolt(bolt);
        return false;
      }
      if (bolt.costs && this.shooters.meets(bolt, from)) return true;
      if (passes(from, at, this.head) < 0.3) {
        if (bolt.costs) { if (bolt.ghost || this.scare || this.trip) return true; this.spark(at, 40); this.flat('sjokk', 0.9); this.shooters.strikes(bolt.who); return true; } // vakten med pistolen i arenaen, se skyttere.js
        // Du får støt. Det tar ikke liv, men sverdet og blasteren er døde et lite øyeblikk.
        this.spark(at, 40);
        this.flat(bolt.spit ? 'spytt' : 'sjokk', 0.9);
        this.shudder(1, bolt.spit ? 250 : 400);
        this.dazed = bolt.spit ? 0.9 : 1.6;
        if (bolt.who?.kind.web) this.webbed = 2.6; // spinn: du går tungt en stund
        return true;
      }
    }
    if (wall) {
      this.spark(from, bolt.heavy ? 40 : 14);
      if (bolt.mine) {
        this.sizzle(this.hitVoice(from), bolt);
        if (bolt.heavy) this.blastAround(from);
        if (bolt.load === 'syre' || (bolt.load && bolt.heavy)) this.charges.hit(bolt.load, from.clone(), null, bolt.heavy);
      }
    }
    return false;
  }

  // Kulen snur, rett mot den som skjøt.
  returnBolt(bolt) {
    const boss = bolt.who?.away <= 0 ? bolt.who : null;
    bolt.back = true;
    bolt.speed = 11;
    if (boss) bolt.way.set(boss.hunter.x, boss.root.position.y + boss.kind.size, boss.hunter.z).sub(bolt.at).normalize();
    else bolt.way.negate();
  }

  sizzle(voice, bolt) { voice?.once(bolt.heavy ? 'plasmasmell' : 'plasmatreff', bolt.heavy ? 1 : 0.8, bolt.heavy ? voice.output : undefined, 1); }

  // Lyden av et treff i en vegg kommer fra veggen. Er den langt unna, er den svakere.
  hitVoice(at) {
    const { context } = this;
    this.strikeAt ??= new PannerNode(context, { panningModel: 'HRTF', distanceModel: 'inverse', refDistance: 2.5 });
    if (this.strikeOut !== this.sound.master) { this.strikeAt.disconnect(); this.strikeAt.connect(this.sound.master); this.strikeOut = this.sound.master; }
    this.strikeAt.positionX.value = at.x; this.strikeAt.positionY.value = at.y; this.strikeAt.positionZ.value = at.z;
    const { voice } = this;
    return voice && { output: voice.output, once: (name, volume, output, pitch) => voice.once(name, volume, output ?? this.strikeAt, pitch) };
  }

  // Den store kulen sprenges, og alle som står nær, får kjenne det.
  blastAround(at, but = null) {
    this.shudder(1, 200);
    for (const m of this.monsters) {
      if (m === but || !m.root.visible || m.sunk > 0.6 || m.away > 0) continue;
      const gap = Math.hypot(m.hunter.x - at.x, m.hunter.z - at.z);
      if (gap < BLAST && m.strike(at.x, at.z, this.boltPower(m), 1.6 * (1 - 0.5 * gap / BLAST), 1)) this.fell(m, new THREE.Vector3(m.hunter.x - at.x, 0.2, m.hunter.z - at.z).normalize());
    }
  }

  // Fyllet som spruter når bamsen klemmer noe i stykker: lyse dotter som daler.
  fluff(at) {
    this.motes.burst(40, this.bane.groundAt?.(at.x, at.z) ?? 0, (d) => {
      d.at.copy(at);
      d.speed.set(Math.random() - 0.5, 0.5 * Math.random() + 0.2, Math.random() - 0.5).multiplyScalar(3.4);
    });
  }

  spark(at, count) {
    this.sparks.burst(count, this.bane.groundAt?.(at.x, at.z) ?? 0, (d) => {
      d.at.copy(at);
      d.speed.set(Math.random() - 0.5, Math.random() - 0.2, Math.random() - 0.5).multiplyScalar(5);
    });
  }

  // Monsteret er slått.
  // Panseret til hornet får et slag. Når det ryker, spruter det bein til alle kanter.
  crack(m, gone) {
    const at = m.root.position.clone().setY(m.root.position.y + 1.1 * m.kind.size);
    m.voice.once('knas', gone ? 1 : 0.5, undefined, gone ? 0.7 : 1.3);
    if (gone) m.voice.once('hyl3', 0.6, undefined, 0.6);
    this.shudder(1, gone ? 220 : 70);
    this.splinters.burst(gone ? 60 : 12, this.bane.groundAt?.(at.x, at.z) ?? 0, (d) => {
      d.at.copy(at).add(v.set(Math.random() - 0.5, Math.random() * 0.6 - 0.3, Math.random() - 0.5));
      d.speed.set(Math.random() - 0.5, 0.3 + 0.7 * Math.random(), Math.random() - 0.5).multiplyScalar(gone ? 5 : 2.5);
    });
  }

  // Skjoldet får et slag, og til slutt går det i stykker.
  clang(m, gone) {
    const { x, y, z } = m.guard.group.getWorldPosition(new THREE.Vector3());
    m.voice.once('eparade', gone ? 1 : 0.7, undefined, gone ? 0.65 : 0.85 + 0.15 * Math.random()); // strøm mot skjold, og ingen klang som henger igjen
    m.voice.once('knas', gone ? 1 : 0.35, undefined, gone ? 0.9 : 1.5);
    this.shudder(1, gone ? 200 : 60);
    if (!gone && !this.toldShield) { this.toldShield = true; this.say?.('Break the shield!', 2.5); }
    this.splinters.burst(gone ? 45 : 8, this.bane.groundAt?.(x, z) ?? 0, (d) => {
      d.at.set(x + (Math.random() - 0.5) * 0.5, y + (Math.random() - 0.5) * 0.6, z + (Math.random() - 0.5) * 0.5);
      d.speed.set(Math.random() - 0.5, 0.3 + 0.7 * Math.random(), Math.random() - 0.5).multiplyScalar(gone ? 5 : 2.5);
    });
  }

  get odds() { return !this.arena ? PLENTY : rules().tough < 1 ? EASED : SCARCE; }

  // Det ligger noe til hver av dere etter alle som faller, også de vennen tok. Derfor er det sjeldnere når dere er flere.
  get share() { return this.arena && this.mates?.company ? 1 / Math.sqrt(1 + this.mates.pals.length) : 1; }

  // Fienden slipper plasma, og noen ganger ild, strøm eller syre. Bare det du trenger, ellers blir det rot på gulvet.
  leave(m) {
    const { blaster, ammo } = this;
    if (!blaster.owned) return;
    const { lying } = ammo;
    const waits = lying.reduce((sum, o) => sum + (o.load ? 0 : EACH * o.worth), 0);
    const has = blaster.rounds + blaster.spare;
    const loads = lying.some((o) => o.load) || Object.values(blaster.extra).some((n) => n > 0);
    const { kind: { health, size }, root: { position } } = m;
    const at = v.copy(position).setY(position.y + 0.7 * size);
    const acid = sour(m.kind);
    const boss = health >= 10;
    const { odds, share } = this;
    const plain = has + waits < ENOUGH && (boss || (has <= DRY && !waits) || Math.random() < share * (health >= 2 ? odds.firm : odds.weak));
    if (plain) this.dropAmmo(at, boss ? 3 : health >= 4 ? 2 : 1);
    if (boss || (!loads && Math.random() < share * (acid ? odds.acid : odds.rare))) this.dropAmmo(at, 1, acid ? 'syre' : Object.keys(LOADS)[Math.floor(3 * Math.random())]);
  }

  // yours er om det var du, eller Max, som gjorde det. Bare da gir det poeng.
  fell(m, way = null, yours = true) {
    const { mates } = this;
    if (m.twin && !mates?.hushed) { m.twin.kill(); return; } // det er etter en venn, og faller der
    if (yours && m.away <= 0) this.onFell?.(m.kind, { x: m.root.position.x, y: m.root.position.y + 1.4 * m.kind.size, z: m.root.position.z });
    if (m.kind.shield) this.shieldAt = m.root.position.clone(); // der ligger skjoldet du kan ta, se gladiator.js
    if (m.shield > 0) { m.shield = 0; this.clang(m, true); }
    // Spydet faller ut av hånden, og nå er det ditt. Noen ganger holder han på det. Det første du møter, får du alltid.
    if (m.armed && weaponOf(m)?.mesh === 'Spyd' && !this.loose.spare && (!this.speared || Math.random() < this.share * this.odds.spear)) {
      this.loose.take(m, v.set(m.hunter.x - this.head.x, 0, m.hunter.z - this.head.z).clone(), this.bane, (at) => this.sound?.from('metall', at.toArray(), { level: 0.3, rate: 1.3, reach: 2 }));
      m.arm(false);
    }
    this.shooters.fell(m);
    this.loose.orphan(m);
    m.roar = 0;
    if (m.kind.health >= 10) this.finale(m);
    if (this.arena) this.scatter(m);
    // Den siste i bølgen faller i sakte film.
    if (this.arena && m.kind.health < 10 && !this.queue.length && !this.monsters.some((o) => o !== m && o.away <= 0 && o.root.visible)) {
      this.slow(0.6, 0.35);
      this.marks.mark('slått', v.copy(m.root.position).setY(m.root.position.y + 0.8 * m.kind.size), { big: 1.5 * Math.sqrt(m.kind.size) });
      this.hitVoice(m.root.position)?.once('nådestøt', 1, undefined, 1);
      this.ching(m.root.position, 0.9);
      this.jolt('nådestøt');
    }
    this.world?.arena?.react('felt');
    this.leave(m);
    if (way && !m.kind.kneels) this.behead(m, way);
    m.topple(way ?? v.set(m.hunter.x - this.head.x, 0, m.hunter.z - this.head.z).normalize());
    m.voice.once('hyl3', 0.5);
    m.banish(this.arena ? Infinity : 30 - 20 * m.danger);
    mates?.felled(m, way, yours);
  }

  // Kroppen treffer bakken.
  thud(m) {
    const { x, y, z } = m.root.position;
    const { size } = m.kind;
    this.sound?.from('kroppsfall', [x, y + 0.2, z], { level: 0.9 + 0.5 * size, rate: 1.15 - 0.2 * size, reach: 3 });
    const near = 1 - Math.min(1, Math.hypot(x - this.head.x, z - this.head.z) / 7);
    if (near > 0) this.shudder(0.25 + 0.5 * near, 140);
  }

  // Sverdet skraper mot en vegg. Gulvet gir ingen lyd, for det er bladet borti hele tiden når du går med armene.
  scrape(delta) {
    const { sword, bane, head } = this;
    this.scraped = (this.scraped ?? 0) - delta;
    if (this.scraped > 0 || !this.inVR || !sword.swinging || this.under || this.striding) return;
    const { from, end } = sword;
    let last = from;
    for (let i = 1; i <= 6; i++) {
      const at = from.clone().lerp(end, i / 6);
      const floor = bane.groundAt?.(at.x, at.z) ?? 0;
      const wall = at.y < floor + HEIGHT && (bane.wallsBetween(head.x, head.z, at.x, at.z) > 0 || bane.walled?.(at.x, at.z, 0.06));
      if (!wall) { last = at; if (at.y <= floor) return; continue; }
      this.scraped = CLONK;
      this.spark(last, 9);
      this.hitVoice(last)?.once('eparade', 0.3, undefined, 1.3 + 0.2 * Math.random());
      this.shudder(0.7, 45, 'R');
      return;
    }
  }

  // Tastene som bare gjelder kampen.
  press(code) {
    if ((code === 'KeyA' || code === 'Space') && !this.light && !this.trip) this.quest?.fight?.headsman?.press();
    if (code === 'KeyT') this.pressed = !this.banner?.toss() && !this.launcher?.press();
    if (code === 'KeyB') this.pressSwap();
    if (code === 'KeyZ' && !this.second() && this.blaster.root.visible) this.blaster.reload();
  }

  // På skjermen slår du med E, og med museknappen når du ikke har noe å skyte med.
  pressSwing() { if (!this.inVR && this.loose.held && !this.light && !this.trip) { this.pressed = true; return; } if (this.quest?.chapter?.pressSwing?.() || (!this.light && !this.trip && this.quest?.fight?.headsman?.press())) return; if (this.launcher?.owned) { this.launching = true; return; } if (!this.laidDown && !this.light && !this.scare && !this.trip && !this.kite.push()) { this.sword.slash(); if (!this.sword.owned && !this.poke) { this.poke = POKE; if (!this.inVR) this.prod(); } } }

  // Neven på skjermen treffer også det som bare er til å dytte på, som dokkene i garderoben.
  prod() {
    for (const t of this.targets) {
      if (!t.prods) continue;
      const [x, z] = [t.position.x - this.head.x, t.position.z - this.head.z];
      const far = Math.hypot(x, z);
      if (far > 1.9 || (x * this.forward.x + z * this.forward.z) / (far * Math.hypot(this.forward.x, this.forward.z) || 1) < 0.92) continue;
      t.hit(1);
      this.marks?.mark('treff', t.position.clone().addScaledVector(this.forward, -t.radius), { big: 0.7 });
      return;
    }
  }

  // Slipper fiender opp av bakken. kinds er slagene som er med, og de brukes etter tur. Høyst tre er oppe samtidig.
  // most er hvor mange som kan være oppe samtidig.
  wave(count, kinds = ['vanlig'], most = MOST) {
    this.most = most;
    this.bury();
    this.arena = true;
    this.queue = Array.from({ length: count }, (_, i) => kinds[i % kinds.length]);
    this.flat('hyl3', 0.4);
  }

  // Hvor mange fiender som er igjen i bølgen.
  get foes() { return this.queue.length + (this.arena ? this.monsters.filter((m) => m.away <= 0).length : 0); }

  // Og hvilke slag de er. Bossen er med til den er slått.
  get foesLeft() { return [...this.monsters.filter((m) => m.away <= 0).map((m) => m.name), ...this.queue]; }

  // På skjerm holdes øynene utenfor de store kroppene, ellers fyller de hele bildet.
  get bulky() {
    if (this.inVR || !this.arena || this.scare) return null;
    return this.monsters.filter((m) => m.root.visible && m.away <= 0 && m.sunk < 0.3 && m.kind.size > 1.3 && !m.attack?.goes).map((m) => ({ x: m.hunter.x, z: m.hunter.z, r: Math.min(1.5, 0.35 + 0.38 * m.kind.size) }));
  }

  fight(delta, hands) {
    const { sofa, arcade } = this.quest?.lobby ?? {};
    for (const one of [sofa, arcade]) one?.carry(delta, hands, !this.scare && !this.trip && this.quest.lobby.where() === 'lobby');
    if (this.seated) return;
    const { sword } = this;
    this.crowd.eased = this.inVR ? 1 : 1.2; // på skjermen ser du mindre rundt deg, så de varsler litt lenger
    const dazed = this.dazed ?? 0;
    this.dazed = Math.max(0, dazed - delta);
    sword.dead = this.dazed > 0;
    const was = this.tipWas = sword.end?.clone(); // der tuppen var i forrige bilde
    sword.onDraw ??= () => { this.flat('ftrekk', 0.9); sword.flash = 1; if (this.arena) this.advise('hogg', this.inVR ? 'Quick cut: light\nLift, then cut: heavy' : 'Click: quick cut\nHold: heavy cut', this.inVR ? 5 : 3); };
    sword.onStrike ??= () => { this.struckTwice = this.finesse.chain >= 2; };
    sword.onReady ??= () => { sword.flash = 1; this.flat('sverdkling', 0.22, 1.5); this.shudder(0.35, 35, 'R'); }; // bladet er løftet, og slaget blir tungt
    if (dazed > 0 && !this.dazed && (sword.owned || this.blaster.owned)) { sword.flash = 1; this.flat('etenn', 0.45, 1.15); this.shudder(0.4, 60); } // klar igjen
    sword.weighs = Boolean(this.arena); // i arenaen er det løftet som gjør slaget tungt, se sverd.js
    this.shoot(delta, hands);
    if (sword.pull(delta, this.inVR ? hands : null, this.head) === 'opp') this.wonSword();
    const { lobby } = this.quest ?? {};
    lobby?.hammer?.carry(delta, hands, this.camera, !this.scare && !this.trip && lobby.where() !== 'ute');
    lobby?.toys?.carry(delta, hands, this.camera, !this.scare && !this.trip && lobby.where() === 'lobby');
    this.banner?.carry(delta, hands, this.camera, !this.scare && !this.trip);
    this.launcher?.update(delta, hands, { clicked: Boolean(this.launching), grip: this.gripping.R, busy: this.dazed > 0 });
    this.launching = false;
    if (sword.stone || sword.taken) return;
    const hand = this.inVR && !this.laidDown && !this.racking ? hands.R : null;
    sword.carry(delta, hand, (this.inVR && !hand) || this.laidDown ? null : this.camera, Math.sqrt(this.big), { down: this.loading && !this.trip && !this.scare, speed: this.strolling(delta) });
    this.quest?.chapter?.armed?.(delta, hands, this.camera);
    this.hum(delta, sword);
    this.marks.trail.update(delta, sword.root.visible && (sword.swing > 0 ? sword.screen.cutting : sword.swinging) && !this.striding && !sword.dead, sword.root.visible ? sword.from : null, sword.end, sword.force);
    this.unleash(delta);
    if (!sword.owned || this.laidDown || this.dazed > 0) return;
    // Går du med armene, går sverdet fram og tilbake for hvert skritt. Det skal ikke høres som et slag.
    this.planted = this.inVR && this.arms.hands.R.touch ? STRIDE : Math.max(0, (this.planted ?? 0) - delta);
    // Står det noen rett foran deg, og hånden ikke er i bakken akkurat nå, er det likevel et slag.
    const met = this.monsters.some((m) => m.root.visible && m.away <= 0 && m.sunk < 0.6 && Math.hypot(m.hunter.x - this.head.x, m.hunter.z - this.head.z) < 1.4 + 1.2 * m.kind.size);
    this.striding = this.planted > 0 && !(met && !this.arms.hands.R.touch);
    // Jo hardere du svinger, jo mer suser det.
    if (sword.swinging && !this.whoosh && !this.striding) {
      const sings = sword.force > 1.35 && (this.sang = !this.sang); // annethvert harde sving synger
      this.hitVoice(sword.end)?.once(sings ? 'fsyng' : 'fsus', sings ? 0.9 : 0.95 + 0.45 * (sword.force - 1), undefined, 1.12 - 0.12 * (sword.force - 1) - 0.04 * sword.power + 0.1 * Math.random());
    }
    if (sword.swinging && !this.whoosh && !this.striding) this.sidestep();
    this.scrape(delta);
    this.guard.update(delta, sword, this.forward);
    this.brace(sword);
    const foe = this.inVR && this.arena && this.monsters.find((m) => m.attack && !m.attack.done && !m.prey && m.away <= 0);
    this.lesson.update(delta, { foe: foe ? foe.hunter : null, head: this.head, across: this.guard.across });
    this.whoosh = sword.swinging && (this.whoosh || !this.striding);
    this.missed(delta, sword);
    this.tapped(sword);
    this.quake(sword);
    sword.lit = this.bladeLit;
    for (const eel of this.eels) {
      if (!sword.swinging || !eel.root.visible || eel.fear || Math.min(sword.distance(eel.middle), sword.distance(eel.snout)) >= 0.7 * eel.kind.size) continue;
      eel.hurt();
      this.flat('slag', 0.9);
      this.shudder(0.9, 120, 'R');
      this.glint(sword.end, 20);
    }
    for (const m of this.monsters) {
      if (!m.root.visible || m.sunk > 0.6 || m.away > 0) continue;
      const { x, z } = m.hunter;
      const low = m.root.position.y;
      if (!sword.strikes(m, x, z, low + 0.1, low + 1.6 * m.kind.size, 0.42 * m.kind.size + (this.inVR ? 0 : 0.4 * Math.max(0, m.kind.size - 1)))) continue; // på skjermen ser du ikke avstanden til en stor kropp
      const at = sword.contact(x, z, low + 0.1, low + 1.6 * m.kind.size);
      // Er buen for kort ennå, får slaget gå videre før det avgjøres.
      if (sword.rested && !sword.clean) { sword.hits.delete(m); sword.struck = false; sword.strokes.short = [m, at]; continue; }
      sword.strokes.short = null;
      if (!sword.clean) { this.glance(m, at); continue; }
      const blocked = m.blocks(this.head.x, this.head.z);
      if (!blocked) m.voice.once('slag', this.arena ? 0.45 : 0.8);
      const neat = this.finesse.weigh(m, { way: wayOf(sword, was).clone(), camera: this.camera, click: sword.swing > 0, stab: sword.thrust, finish: sword.screen.move?.finish, strict: Boolean(this.crowd.pace.tricks) && rules().tough >= 1 && !m.attack });
      sword.lit = this.bladeLit;
      const hard = sword.force > 1.35 || neat.along || neat.finish;
      const dull = blocked || m.armour > 0 || m.roar > 0;
      const matt = dull || neat.covered;
      const { blows } = this, heavy = this.arena ? blows : {}; // i arenaen kommer tyngden fra slagkraft.js
      const blow = { grade: gradeOf(sword.force, neat.along || neat.finish, matt), matter: matterOf(m, blocked), dull: matt, force: sword.force };
      const path = this.blows.pathOf(sword, was);
      if (!matt && !heavy.sound) this.ching(at, hard ? 0.9 : 0.5);
      const seen = this.arena && blows.burst ? blows.skinOf(m, at) : at; // der det synes
      if (heavy.burst) { if (!matt) this.glint(seen, hard ? 12 : 8); } else if (matt) this.spark(at, 22);
      else this.glint(at, hard ? 26 : 14);
      if (!heavy.burst && (dull || !(m.opened > 0))) this.marks.mark(matt ? 'matt' : hard ? 'hardt' : 'treff', at, { way: sword.thrust ? undefined : wayOf(sword, was), big: Math.sqrt(m.kind.size) });
      if (this.arena) { this.heft(m, at, sword.force, hard, matt); if (hard && !heavy.sand) this.sink(m, sword.force); } else this.shudder(Math.min(1, 0.55 + 0.25 * sword.force), 90, 'R');
      // Treffer du i hodehøyde, gjør det mer vondt. Er det nok til å felle det, ryker hodet.
      const neck = m.figure.bones.Hode?.getWorldPosition(v).clone();
      const lit = m.opened > 0;
      // Armen, halsen eller hjertet? Traff du merket, er det stedet der det lyste.
      const part = dull || neat.covered ? null : neat.part ?? partHit(m, sword, this.camera, sword.swing > 0);
      const high = neck && !sword.thrust && (sword.swing > 0 ? part === 'hals' : sword.distance(neck) < 0.45 * m.kind.size);
      // Treffer du det akkurat når det skal til å slå, mister det balansen. De tunge slagene lar seg ikke alltid stoppe slik.
      const { attack } = m;
      const counter = !blocked && attack?.locked && !attack.done && !attack.spent && !(attack.how.heavy && this.crowd.pace.steady > 0);
      const loose = !blocked && hitsWeapon(m, sword);
      if (!dull) this.praise(m, seen, neat);
      m.graded = blow.grade;
      const dead = this.wound(m, sword.power, sword.force * neat.much * (lit ? 1 : neat.part ? 1 : HARM[part] ?? (high ? 1.4 : 1)), undefined, (p, r) => sword.distance(p) < r + (sword.swing > 0 ? (this.inVR ? 0.35 : 0.5) : 0));
      m.graded = null;
      if (neat.covered && !dead && !dull) {
        // Den tok av for slaget og står støtt, og nå er det dens tur.
        if (!this.inVR && !(sword.strokes.clock - this.toldLight < 4)) { this.toldLight = sword.strokes.clock; this.say?.('Blocked!\nAim at the light.', 2); }
        this.hitVoice(at)?.once('dunk', 0.7, undefined, 0.9);
        m.hunter.stun = Math.min(m.hunter.stun, 0.12);
        this.crowd.provoke(m, true);
      }
      if (this.arena) blows.land(m, at, path, blow);
      if (!dead && !dull && (hard || this.arena)) m.stall = Math.max(m.stall, hard ? 0.09 : 0.045); // et hardt slag biter seg fast et øyeblikk
      if (!neat.covered) this.quest?.chapter?.styled?.(neat.finish ? 'finish' : sword.thrust ? 'stab' : part ?? this.sweptFrom(sword, was), (counter ? 1.5 : 0) + (dead ? 1 : 0));
      if ((counter || (neat.finish && !dull && m.kind.health < 10)) && !dead) this.throwOff(m);
      if (part?.startsWith('arm') && worn(m, part.at(-1), neat.along || neat.finish || sword.force > 2)) this.sever(m, part.at(-1), sword.swing > 0 ? this.swept() : wayOf(sword, was).clone());
      if (!dead && !dull && neat.along && neat.stab && m.kind.health < 10) this.throwOff(m); // et stikk i magen tar pusten fra den
      if (loose || counter) this.disarm(m);
      if (dead) this.fell(m, high && !lit ? (sword.swing > 0 ? this.swept() : sword.way) : null);
    }
  }

  // Stålet synger når bladet treffer, høyest ved et hardt treff, en parering eller det siste hogget. Aldri på løse sving, og aldri tett etter hverandre.
  ching(at, much) {
    const now = performance.now();
    if (now - (this.chinged ?? -9999) < (much > 0.8 ? 900 : 1600)) return;
    this.chinged = now;
    this.hitVoice(at)?.once('fching', much, undefined, 1.04 - 0.03 * this.sword.power);
  }

  // Tyngden i et treff i arenaen: hammer på ambolt når det er hardt, et tørt hogg ellers, og et skjelv i skaftet etterpå.
  // Bladet synger bare av og til, ellers blir det en tone man blir lei av.
  heft(m, at, force, hard, matt) {
    const big = THREE.MathUtils.clamp((force - 1) / 1.3, 0, 1);
    const pitch = (1.05 - 0.13 * big) * (m.kind.size > 1.3 ? 0.92 : 1);
    if (this.blows.sound) return;
    const voice = this.hitVoice(at);
    if (hard) voice?.once('ambolt', matt ? 0.6 : 0.7 + 0.25 * big, undefined, matt ? 1.22 : pitch);
    else voice?.once(matt ? 'dunk' : 'hogg', 0.6 + 0.25 * big, undefined, pitch);
    if (hard && !matt) this.ring(at, 0.5);
    this.jolt(hard ? 'hammer' : 'hogg', 'R');
  }

  // Sanden gir seg under føttene når det er hardt.
  sink(m, force) {
    const big = THREE.MathUtils.clamp((force - 1) / 1.3, 0, 1);
    if (m.root.position.y < 0.3) this.world?.arena?.crater(m.root.position.x, m.root.position.z, (0.5 + 0.35 * big) * m.kind.size); // sanden spruter rundt føttene
  }

  ring(at, much) {
    const now = performance.now();
    if (now - (this.rang ?? -1e4) < 1200) return;
    this.rang = now;
    this.hitVoice(at)?.once('shing', much, undefined, 0.97 + 0.06 * Math.random());
  }

  // Hvilken vei hogget kom, sett fra deg, så publikum ser om du bytter.
  sweptFrom(sword, was) {
    if (sword.swing > 0) return sword.screen.name ?? 'cut';
    const way = wayOf(sword, was), aside = way.x * -this.forward.z + way.z * this.forward.x;
    return Math.abs(way.y) > Math.abs(aside) ? (way.y > 0 ? 'up' : 'down') : aside > 0 ? 'right' : 'left';
  }

  // Så mye bladet gløder av rene treff på rad. På skjermen er det to før det store slaget, og i brillene tre.
  get bladeLit() { return Math.min(1, this.finesse.chain / (this.inVR ? 3 : 2)); }

  // Hvor fort du går, i meter i sekundet. Bare på skjermen, der bladet gynger med skrittene.
  strolling(delta) {
    const { x, z } = this.head;
    const [px, pz] = this.trod ?? [x, z];
    this.trod = [x, z];
    const pace = delta > 0 ? Math.hypot(x - px, z - pz) / delta : 0;
    return pace < 12 ? pace : 0;
  }

  // Veien slaget på skjermen går over bildet, i verden.
  swept() {
    const { aside = 0 } = this.sword.screen.move ?? {};
    return new THREE.Vector3(-this.forward.z * aside, 0, this.forward.x * aside).addScaledVector(this.forward, 0.5).setY(0).normalize();
  }

  // Slår du bladet i bakken etter to treff på rad, mister de som står foran deg, balansen.
  quake(sword) {
    const { screen } = sword;
    if (!(sword.swing > 0) || !screen.move?.quake || screen.quaked || screen.time < screen.move.quake) return;
    screen.quaked = true;
    const { head, forward } = this;
    const at = { x: head.x + 1.1 * forward.x, z: head.z + 1.1 * forward.z };
    const [struck, floor] = [this.struckTwice, this.bane.groundAt?.(at.x, at.z) ?? 0];
    this.crowd.slam(at, struck ? 1.9 : 0.8, 5); // støv og en bølge
    if (this.arena) { this.flat('ambolt', 0.75, 0.72); this.jolt('hammer', 'R'); } else { this.flat('dunk', 0.9, 0.7); this.shudder(1, 160, 'R'); }
    this.shine(v.set(at.x, floor + 0.1, at.z).clone(), struck ? 40 : 12);
    if (!struck) return;
    for (const m of this.monsters) {
      if (!m.root.visible || m.away > 0 || m.sunk > 0.3 || m.kind.health >= 10 || m.armour > 0 || m.opened > 0) continue;
      const [dx, dz] = [m.hunter.x - head.x, m.hunter.z - head.z];
      if (Math.hypot(dx, dz) < 2.4 && dx * forward.x + dz * forward.z > 0) this.throwOff(m);
    }
  }

  // Armen faller av, spinner bort og løser seg opp i lys. quiet er når det skjedde hos en venn.
  sever(m, side, way, quiet = false) {
    if (m.lost?.[side] || !m.figure.bones[`Overarm${side}`]) return;
    if (!quiet && m.twin) m.twin.say('arm', { s: side, x: Math.round(100 * this.head.x) / 100, z: Math.round(100 * this.head.z) / 100 });
    if (holdsIn(m, side)) this.disarm(m);
    if (m.root.visible) this.loosen(m, `Overarm${side}`, way ?? this.forward, true);
    lose(m, side);
    if (quiet) return;
    m.voice.once('hyl2', 0.6, undefined, 1.2 * m.kind.pitch || 1.2);
    this.shudder(1, 140, 'R');
    this.slow(0.14, 0.3);
    if (!(m.opened > 0) && m.health > 0) this.throwOff(m);
  }

  // Et rent slag mot en som har meldt seg i finesse.offer(). Svarer med { much, along, finish }: hvor mye mer det gjør, og om det traff streken eller var det store.
  slice(cut, at) {
    const { sword } = this;
    const neat = this.finesse.weigh(cut, { way: wayOf(sword, this.tipWas).clone(), camera: this.camera, click: sword.swing > 0, stab: sword.thrust, finish: sword.screen.move?.finish });
    this.connected = true;
    this.praise(cut, at, neat);
    return neat;
  }

  // Slaget stoppet før buen var lang nok, så det var bare et dytt.
  tapped(sword) {
    const { short } = sword.strokes;
    if (!short || sword.swinging) return;
    sword.strokes.short = null;
    const [m, at] = short;
    if (m.root.visible && m.away <= 0 && !sword.hits.has(m)) { sword.hit(m); this.glance(m, at); }
  }

  // Bladet preller av: en tørr klang, et kort støt, og fienden bryr seg ikke. Fortsetter du, slår den tilbake.
  glance(m, at) {
    const { sword } = this;
    const { dull } = needs();
    this.connected = true;
    sword.struck = false;
    sword.flash = 0;
    this.spark(at, 6);
    this.marks.mark('matt', at);
    this.hitVoice(at)?.once('eparade', 0.28, undefined, 1.7 + 0.15 * Math.random());
    this.hitVoice(at)?.once('dunk', 0.3, undefined, 1.5);
    this.shudder(0.3, 30, 'R');
    const back = this.finesse.dull();
    sword.lit = 0;
    if (m.twin || m.roar > 0) return; // er det etter en venn, gjør det ingenting
    const soaked = m.blocks(this.head.x, this.head.z) || m.armour > 0;
    if (dull && !soaked) {
      m.health -= dull * (1 + 0.5 * sword.power);
      if (m.kind.health < 10 && m.health <= 0) { m.health = 0; this.fell(m, null); return; }
      m.health = Math.max(m.health, 0.1); // en boss felles aldri slik
    }
    if (!back) return;
    if (this.arena) this.crowd.provoke(m);
    if ((this.scolded = (this.scolded ?? 0) + 1) % 3 === 1 && this.scolded < 8) this.say?.(this.inVR ? 'Big swings!\nOne at a time.' : 'Too fast!\nFollow the blade.', 2.5);
  }

  // Et slag langs streken, eller det store slaget etter tre rene på rad.
  praise(m, at, { along, finish }) {
    if (finish) {
      const own = this.arena && this.blows.burst; // da har treffet sitt eget merke, og to oppå hverandre blender
      if (!own) this.marks.mark('svakt', at, { big: 1.3 * Math.sqrt(m.kind.size) });
      this.shine(at, own ? 14 : 40);
      this.slow(0.14, 0.3);
      this.hitVoice(at)?.once('lystreff', 0.9, undefined, 0.85);
      this.jolt('lystreff', 'R');
      this.world?.arena?.react('stor');
    } else if (along) {
      this.shine(at, 24);
      this.hitVoice(at)?.once('lystreff', 0.5, undefined, 1.35);
    }
    if (this.inVR ? this.finesse.full : this.finesse.chain === 2) { this.flat('etenn', 0.5, 1.3); this.shudder(0.6, 160, 'R'); }
    this.sword.lit = this.bladeLit;
  }

  // Bommet du på noe som sto like ved? Da høres et tynt sus etter slaget, og bommer du flere ganger på rad, får du et råd.
  missed(delta, sword) {
    this.toldFar = Math.max(0, (this.toldFar ?? 0) - delta);
    // Et slag som var borti noen, er aldri for langt unna, heller ikke når det ble stoppet eller buen var for kort.
    const met = sword.hits.size > 0 || Boolean(sword.strokes.short);
    if (sword.swinging) {
      this.swung ||= this.whoosh;
      this.connected ||= met || this.monsters.some((m) => m.root.visible && m.away <= 0 && this.brushes(sword, m));
      return;
    }
    if (!this.swung) return;
    const connected = this.connected || met;
    this.swung = this.connected = false;
    if (connected) { this.misses = 0; return; }
    if (!this.arena || (!this.inVR && this.monsters.some((m) => m.attack && !m.attack.done && m.away <= 0))) return; // den som er i ferd med å slå, skal du vekk fra
    const gaps = this.monsters.filter((m) => m.root.visible && m.away <= 0 && m.sunk < 0.5).map((m) => Math.hypot(m.hunter.x - this.head.x, m.hunter.z - this.head.z) - 0.8 * Math.max(0, (m.kind?.size ?? 1) - 1)); // en stor en er nærmere enn midten av den
    if (!gaps.length || Math.min(...gaps) > MISSES.near || Math.min(...gaps) < MISSES.touch) return;
    this.flat('sverdsus', 0.35, 1.5);
    this.misses = (this.misses ?? 0) + 1;
    if (this.misses < MISSES.many || this.toldFar > 0) return;
    this.misses = 0;
    this.toldFar = MISSES.again;
    if (!this.inVR && this.monsters.some((m) => {
      const [dx, dz] = [m.hunter.x - this.head.x, m.hunter.z - this.head.z];
      const far = Math.hypot(dx, dz);
      return m.root.visible && m.away <= 0 && far < 3.2 && (dx * this.forward.x + dz * this.forward.z) / (far * Math.hypot(this.forward.x, this.forward.z) || 1) < 0.75;
    })) { this.say?.('Turn to face it!', 2.2); return; }
    this.say?.('Too far!\nGet closer.', 2.5);
  }

  // Gikk bladet så tett forbi at det ikke var avstanden som manglet?
  brushes(sword, m) {
    const { x, z } = m.hunter;
    const low = m.root.position.y;
    const { size } = m.kind;
    const at = sword.contact(x, z, low + 0.1, low + 1.6 * size, v);
    return Math.hypot(at.x - x, at.y - THREE.MathUtils.clamp(at.y, low + 0.1, low + 1.6 * size), at.z - z) < 0.42 * size + BRUSH;
  }

  // --- Duellen: balanse, svake punkter og våpen. Tallene står i duell.js ---

  // Alt som treffer et monster, går hit. near sier om det traff et punkt. Svarer ja når det har fått nok.
  wound(m, power, force, dizzy, near) {
    const { x, z } = this.head;
    const soaked = m.armour > 0 || m.blocks(x, z);
    if (!this.inVR && soaked) { this.glanced?.(); this.advise('panser', m.armour > 0 ? 'Armour!\nKeep hitting it!' : 'It blocks.\nWait, then hit!', 3); }
    else if (!this.inVR && m.roar > 0) this.glanced?.();
    const weak = !soaked && m.opened > 0 && near(m.weak, WIDE * m.kind.size);
    const dead = m.strike(x, z, power, force * (weak ? WEAK : 1) * (this.cast?.body.hit ?? 1), dizzy, weak);
    if (weak) {
      m.opened = 0;
      m.shove(x, z, 1.3);
      m.stall = 0.13; // alt står stille et lite øyeblikk
      this.slow(0.16, 0.25);
      this.marks.mark('svakt', m.weak, { big: Math.sqrt(m.kind.size) });
      this.shine(m.weak, 46);
      if (!dead) this.hitVoice(m.weak)?.once('lystreff', 1, undefined, 1);
      this.jolt('lystreff', 'R');
    } else if (!m.twin) this.unbalance(m, { soaked, dead, force, dizzy }); // er det etter en venn, avgjøres det der, se verden/kampnett.js
    return dead;
  }

  // Tåler det slaget uten å miste balansen?
  unbalance(m, { soaked, dead, force, dizzy }) {
    if (dead) return;
    if (soaked) {
      if (!(m.armour > 0) && !(m.shield > 0)) this.throwOff(m); // panseret eller skjoldet røk
    } else if (!(m.opened > 0)) {
      m.brushed = force <= 2;
      m.poise -= (dizzy === undefined ? 1 : force > 2 ? 2 : 0.35) / (this.crowd.pace.firm ?? 1);
      if (m.poise <= 0) this.throwOff(m);
    }
  }

  // Vennene du slåss sammen med over nett, eller ingenting. Se verden/kampnett.js.
  get mates() { const { net } = this.quest?.chapter ?? {}; return net?.fights && net.company ? net : null; }

  // Skudd og piler følger med når sverdet blir sterkere, for da tåler fiendene mer. Bossene tåler alltid det samme.
  boltPower(m) { return m.kind.health < 10 && this.sword.owned ? 0.6 * this.sword.power : 0; }

  // Det mister balansen, og lyset i brystet kommer fram.
  throwOff(m, seconds = OPEN) {
    this.crowd.stop(m);
    m.expose((m.kind.health >= 10 ? 0.8 : 1) * seconds / Math.sqrt(this.crowd.pace.firm ?? 1));
    m.voice.once('hyl3', 0.35, undefined, 1.3 * m.kind.pitch);
    this.advise('lys', 'Hit its\nglowing chest!', 2.5);
  }

  // Slaget er framme. Tar sverdet det imot?
  parry(m) {
    const { sword, guard } = this;
    const how = guard.meets(m, sword, this.head, this.forward);
    if (how !== 'parert' && this.kite.meets(m.root.position, this.head)) {
      // Skjoldet tar det. Den som slo, spretter tilbake, så du rekker et hogg. Var det perfekt, står den åpen.
      if (this.shielded(this.kite.middle.clone(), m.attack?.how.heavy ? 2 : 1)) { m.voice.bite(); m.shove(this.head.x, this.head.z, 0.5); this.throwOff(m); return true; }
      m.voice.bite();
      if (m.attack?.goes) return true; // det hogger videre
      m.shove(this.head.x, this.head.z, 0.6);
      m.hunter.stun = Math.max(m.hunter.stun, 0.75);
      m.shaking = true;
      return true;
    }
    if (!how) return false;
    this.connected = true; // et slag som ble en parering, er ikke et bom
    const at = sword.from.clone().lerp(sword.end, 0.6);
    const clean = how === 'parert';
    this.spark(at, clean ? 34 : 16);
    this.marks.mark(clean ? 'parert' : 'blokkert', at);
    this.onBlock?.();
    this.quest?.chapter?.styled?.('block', clean ? 2 : 0);
    if (clean) this.slow(0.3, 0.22);
    m.voice.bite(); // har den motorsager, skjærer de mot sverdet
    this.hitVoice(at)?.once(clean ? 'parade' : 'dunk', 0.6, undefined, clean ? 1 : 1.25);
    this.hitVoice(at)?.once('eparade', clean ? 0.9 : 0.55, undefined, clean ? 1 : 0.8);
    if (clean && this.arena) this.ring(at, 0.8);
    if (clean) this.ching(at, 0.9);
    if (clean) this.jolt('parade', 'R');
    else this.shudder(1, 110, 'R');
    if (this.guard.across && this.lesson.learn()) this.say?.('Great block!', 2);
    sword.flash = 1;
    if (!clean && m.attack?.goes) return true; // det hogger videre, og sverdet slukner ikke av det
    m.shove(this.head.x, this.head.z, clean ? 0.5 : 0.8);
    if (!clean && m.attack?.how.flurry) this.throwOff(m, LATE); // du tok imot alle hoggene, og nå er det din tur
    else if (clean) {
      this.world?.arena?.react('stor');
      this.throwOff(m);
      this.disarm(m);
    } else {
      m.hunter.stun = Math.max(m.hunter.stun, 0.6);
      m.shaking = true;
      // Tar du imot mange på rad, slukner sverdet et øyeblikk.
      if (guard.spend()) { this.dazed = 1.2; this.flat('damp', 0.5); }
    }
    return true;
  }

  // Våpenet ryker ut av hånden på det.
  disarm(m) {
    if (!m.armed) return;
    const way = new THREE.Vector3(m.hunter.x - this.head.x, 0, m.hunter.z - this.head.z);
    const grip = m.figure.bones[weaponOf(m).bone]?.getWorldPosition(new THREE.Vector3());
    if (grip) { this.marks.mark('slått', grip); this.spark(grip, 26); }
    this.slow(0.35, 0.3);
    this.loose.take(m, way, this.bane, (at) => this.sound?.from('metall', at.toArray(), { level: 0.3, rate: 1.3, reach: 2 }));
    m.arm(false);
    if (m.attack) this.crowd.stop(m);
    this.hitVoice(grip ?? m.weak)?.once('avvæpnet', 0.9, undefined, 1);
    this.jolt('avvæpnet', 'R');
    this.advise('våpen', 'Disarmed!', 2);
  }

  // Bossen har fått nok. Lyset slår ut av den til alle kanter.
  finale(m) {
    this.slow(0.9, 0.3);
    const heart = new THREE.Vector3(m.root.position.x, m.root.position.y + 0.8 * m.kind.size, m.root.position.z);
    this.marks.mark('falt', heart);
    this.marks.mark('svakt', heart, { big: 1.6 * Math.sqrt(m.kind.size) });
    this.crowd.slam({ x: m.hunter.x, z: m.hunter.z }, 3 * m.kind.size, 6);
    for (let i = 0; i < 4; i++) this.shine(v.copy(m.root.position).setY(m.root.position.y + (0.35 + 0.4 * i) * m.kind.size).clone(), 30);
    m.voice.once('bossfall', 1.2, m.voice.output, 1);
    this.jolt('bossfall');
  }

  // Faller en av de store, mister de små motet og løper.
  scatter(fallen) {
    if (fallen.kind.health < 2) return;
    for (const m of this.monsters) {
      if (m === fallen || m.kind.health > 1 || m.away > 0 || m.sunk > 0 || m.hunter.stun > 0) continue;
      this.crowd.stop(m);
      m.hunter.fear = 2.2 + Math.random();
      m.voice.once('hyl2', 0.5, undefined, 1.5);
    }
  }

  // De små og raske hopper unna når du svinger. Ikke hver gang, og aldri midt i et angrep.
  sidestep() {
    for (const m of this.monsters) {
      if (m.kind.health > 1 || m.attack || m.away > 0 || m.sunk > 0 || m.hunter.stun > 0 || !m.root.visible) continue;
      const { hunter } = m;
      const [dx, dz] = [hunter.x - this.head.x, hunter.z - this.head.z];
      const far = Math.hypot(dx, dz) || 1;
      if (far > 2.6 || this.arena === false || m.time - (m.hopped ?? -9) < 3 || Math.random() < 0.5) continue;
      const side = Math.random() < 0.5 ? 1 : -1;
      for (const s of [side, -side]) {
        const [x, z] = [hunter.x + (-dz / far) * s * 1.1 + (dx / far) * 0.3, hunter.z + (dx / far) * s * 1.1 + (dz / far) * 0.3];
        if (!hunter.clear(x, z)) continue;
        m.slip.x += hunter.x - x;
        m.slip.z += hunter.z - z;
        Object.assign(hunter, { x, z, spotted: null });
        m.hopped = m.time;
        m.voice.once('negler', 0.6, undefined, 1.4);
        break;
      }
    }
  }

  // En boss reiser seg og brøler mot deg før den går til angrep, så du får sett hvem du har foran deg.
  greet(m) {
    m.greeted = true;
    if (m.kind.health < 10) return;
    this.crowd.stop(m);
    m.roar = 1.3;
    m.hunter.stun = Math.max(m.hunter.stun, m.roar);
    m.voice.once('uhyre', 1, undefined, 0.8 * m.kind.pitch + 0.3);
    this.jolt('brøl');
    this.crowd.slam({ x: m.hunter.x, z: m.hunter.z }, 1.8 * m.kind.size, 4); // bare støv. Den skader ikke
  }

  // En boss har halvparten igjen. Den reiser seg og brøler, og etterpå slåss den hardere og på en ny måte.
  // Har den bare en firedel igjen, brøler den en gang til, og da blir den farligst, se rasende.js.
  rage(m) {
    m.due = false;
    this.crowd.stop(m);
    m.opened = 0;
    m.roar = 1.9;
    m.hunter.stun = Math.max(m.hunter.stun, m.roar);
    m.poise = Infinity; // teller på nytt når brølet er over
    m.shaking = true;
    this.marks.mark('brøl', new THREE.Vector3(m.hunter.x, m.root.position.y + 1.1 * m.kind.size, m.hunter.z), { big: Math.sqrt(m.kind.size) });
    m.nth = (m.kind.set?.length ?? 0) + (m.wild ? Math.max(0, (m.kind.more?.length ?? 1) - 1) : 0);
    m.trick = m.kind.second ?? null; // det nye slaget kommer først, så du ser det med en gang
    m.voice.once('uhyre', m.wild ? 1.4 : 1.2, undefined, (m.wild ? 0.85 : 1.1) * m.kind.pitch + 0.3);
    m.voice.once('hyl3', m.wild ? 1 : 0.7, undefined, m.wild ? 0.65 : 0.8);
    this.jolt('brøl');
    this.world.arena?.cheer(5);
    this.crowd.slam({ x: m.hunter.x, z: m.hunter.z }, 2.2 * m.kind.size, 5); // bare støv og en bølge. Den skader ikke
    const { pace } = this.crowd;
    const again = pace.angry || m.raged; // har du mistet et liv underveis, eller er det andre brølet, kommer ikke hjelpere, skall og fart en gang til
    m.raged = true;
    if (!again) Object.assign(pace, { angry: true, pause: 0.7 * pace.pause, windup: 0.92 * pace.windup });
    const calls = again ? [] : m.kind.calls ?? [];
    const free = calls.filter((k) => m.figures[KINDS[k]?.figure ?? k]);
    if (free.length) { if (this.mates) this.mates.calling(free); else this.queue.push(...free); this.most = Math.max(this.most ?? 1, Math.min(PACKED, (this.most ?? 1) + free.length)); }
    if (m.kind.regrows && !again) m.regrow();
    // Skallet sprekker, og det er bare glød igjen.
    if (m.kind.molten) {
      for (const o of m.figure.meshes) if (o.name === 'Glød') o.material.userData.glow.setRGB(...m.kind.molten);
      for (let i = 0; i < 4; i++) this.crowd.onDust({ x: m.hunter.x + Math.sin(i * 1.57), z: m.hunter.z + Math.cos(i * 1.57) }, 1);
    }
    this.say?.(m.wild ? 'Now it is furious!\nWatch out!' : 'Now it is angry!', 2.5);
  }

  // Skytteren holder blasteren sin, og mister den når han faller. Se skytter.js.
  gunners(delta) {
    const { gunner, bane, quest } = this;
    const prize = gunner.fall && quest?.items?.find((i) => i.kind === 'blaster' && !i.taken);
    const floor = (x, z) => bane.groundAt?.(x, z) ?? 0;
    // Et sted du kan gå bort til: på tørr grunn, og uten vegg mellom ham og det.
    const clear = (x, z) => {
      const { x: hx, z: hz } = gunner.who.hunter;
      return bane.isInside(x, z) && Math.abs(floor(x, z)) < 0.2 && !bane.wallsBetween(hx, hz, x, z) && (bane.clearAt?.(x, z, 0.35) ?? true) && !bane.furniture?.touches?.(x, 0.1, z, 0.3);
    };
    const what = gunner.update(delta, this.monsters, this.head, { floor, clear, bring: prize ? ({ x, y, z }) => quest.move(prize, x, y, z) : null });
    if (what === 'mistet') this.flat('klikk', 0.8, 0.5);
  }

  // Viser hvordan man lader sverdet, til du har fått det til to ganger. Knappen lyser på hånden din mens du ikke holder den inne.
  teachSwing(delta, able, down) {
    if (!this.inVR || !this.arena || (this.swings ??= 0) >= 2) return;
    this.unswung = able ? (this.unswung ?? 0) + delta : 0;
    if (!able || this.unswung > 40) return;
    this.stoops = Math.max(0, (this.stoops ?? 0) - delta); // ligger det et spyd foran deg, er det det du skal lære nå
    if (!down) { if (this.unswung > 2 && !this.stoops) this.keyshow?.need('trigger', 'R'); return; }
    this.advise('hold', 'Keep holding\nuntil it rings!', 2);
  }

  // Sideknappen lyser på hånden som er nærmest spydet, for den griper også når hånden har sverd eller blaster.
  // Den lyser sammen med rådet og når du strekker deg etter spydet, noen sekunder hver gang, og høyst tre ganger. Har du ikke tatt det da, vil du noe annet.
  pointAtSpear(delta, spear, free) {
    const hint = this.spearHint ??= { times: 3, left: HINTED, away: 0 };
    if (hint.times <= 0 || this.speared >= 2 || !this.inVR) return;
    const sides = Object.keys(free ?? {}).filter((side) => free[side]);
    const far = (side) => this.loose.reach(spear, free[side].position);
    const side = spear && sides.sort((p, q) => far(p) - far(q))[0];
    const reaches = side && this.loose.within(spear, free[side].position, this.head);
    if (side && (reaches || hint.told > 0) && hint.left > 0) {
      hint.left -= delta;
      hint.told -= delta;
      hint.away = 0;
      this.keyshow?.need('grip', side);
      return;
    }
    if (hint.left >= HINTED || reaches) return;
    hint.away += delta;
    if (hint.away > 3) Object.assign(hint, { times: hint.times - 1, left: HINTED, away: 0, told: 0 }); // neste gang er en ny gang
  }

  // Spydet eller saga som ligger på bakken: du tar det opp med den hånden du vil, og kaster det. På skjermen trykker du T.
  handleLoose(delta, hands) {
    const { loose } = this;
    const { gripping } = this;
    // Høyre hånd er opptatt når den holder noe annet enn sverdet, og ingen av dem kan ta noe mens de klatrer.
    const loads = this.racking || this.blaster.wants;
    const busy = !this.spearIn('R') && (this.laidDown || (this.offHand === 'R' && loads));
    // Løper du på hendene forbi et spyd, griper du gulvet og ikke spydet.
    const pace = Math.hypot(this.head.x - (this.stood?.x ?? this.head.x), this.head.z - (this.stood?.z ?? this.head.z)) / Math.max(delta, 0.001);
    this.stood = { x: this.head.x, z: this.head.z, pace: THREE.MathUtils.damp(this.stood?.pace ?? 0, Math.min(pace, 6), 8, delta) };
    const free = this.inVR && this.stood.pace < RUNNING ? { L: this.clinging?.L || (this.offHand === 'L' && loads && !this.spearIn('L')) ? null : hands.L, R: busy || this.clinging?.R ? null : hands.R } : null;
    const off = (t) => Math.hypot(t.hold.position.x - this.head.x, t.hold.position.z - this.head.z);
    let spear = this.arena && !loose.held ? loose.things.filter((t) => t.long && t.down && !t.thrown && !t.used && off(t) < (this.inVR ? 1.2 : 1.8)).sort((p, q) => off(p) - off(q))[0] : null;
    // Rådet kommer når du har ro til å følge det, ikke mens noen står og slår på deg.
    if (spear && this.monsters.some((m) => m.root.visible && m.away <= 0 && m.sunk <= 0 && m.health > 0 && Math.hypot(m.hunter.x - this.head.x, m.hunter.z - this.head.z) < CROWDED)) spear = null;
    if (this.quest?.finale || this.quest?.fight?.atChain) spear = null; // og ikke mens du hogger Kiki løs
    if (spear) {
      if (!this.advised.has('spyd')) this.spearHint = { times: 3, left: HINTED, away: 0, told: HINTED };
      this.advise('spyd', this.inVR ? 'Reach down. Squeeze\nSIDE to grab the spear!' : 'T: take the spear', 4);
      this.stoops = 0.5;
    }
    this.pointAtSpear(delta, spear, free);
    loose.shine(delta, this.arena && (this.speared ?? 0) < 4 ? this.head : null);
    for (const m of this.monsters) m.fetch = !m.armed && m.away <= 0 && m.hunter.stun <= 0 ? loose.wanted(m) : null;
    if (!loose.things.length) { this.pressed = false; return; }
    const alive = this.monsters.filter((m) => m.root.visible && m.sunk < 0.5 && m.away <= 0);
    const what = loose.handle(delta, {
      hands: loose.held && this.inVR ? hands : free, grips: gripping, press: this.pressed && !this.laidDown, camera: this.camera, head: this.head, forward: this.forward,
      targets: alive.filter((m) => !this.bane.wallsBetween(this.head.x, this.head.z, m.hunter.x, m.hunter.z)).map((m) => (m.opened > 0 ? m.weak.clone() : new THREE.Vector3(m.hunter.x, m.root.position.y + 0.8 * m.kind.size, m.hunter.z))),
    });
    this.pressed = false;
    if (what === 'tatt') { this.shudder(0.7, 90, loose.side); this.flat('klikk', 0.5, 0.8); this.advise('kast', this.inVR ? 'Swing your arm\nand let go!' : 'T: throw it!', 3.5); }
    if (what === 'kastet') { this.speared = (this.speared ?? 0) + 1; this.flat('sving', 0.8, 0.8); this.shudder(0.8, 120, loose.side); }
    loose.fly(delta, (from, to, spear) => {
      if (this.huge?.shot(from, to, { mine: true, kind: 'spyd', size: 0.25, heavy: 1.2, at: to, way: v.copy(to).sub(from).normalize().clone() }, passes)) { this.spark(to, 40); this.shudder(1, 200); return true; }
      for (const m of alive) {
        const y = THREE.MathUtils.clamp(to.y, m.root.position.y + 0.1, m.root.position.y + 1.7 * m.kind.size);
        if (passes(from, to, v.set(m.hunter.x, y, m.hunter.z).clone()) > 0.45 * m.kind.size) continue;
        this.spark(to, 30);
        this.marks.mark('hardt', to, { way: v.copy(to).sub(from).normalize(), big: 1.3 * Math.sqrt(m.kind.size) });
        this.slow(spear.long ? 0.24 : 0.14, 0.2);
        m.voice.once('slag', 1);
        this.shudder(1, 200);
        const bare = !(m.armour > 0) && !(m.roar > 0) && !m.blocks(this.head.x, this.head.z);
        const way = to.clone().sub(from).normalize();
        // Står en boss åpen, gjør det litt mer, men ikke så mye mer som et slag med sverdet.
        const hard = !spear.long ? 3.4 : m.kind.health < 10 ? PIERCE : Math.max(GORE[0], GORE[1] * m.full) * (bare && m.opened > 0 ? 1.4 / WEAK : 1);
        const dead = this.wound(m, this.boltPower(m), hard, spear.long ? 2 : 1.2, () => true);
        if (spear.long && bare && loose.stick(spear, m, to, way)) this.hitVoice(to)?.once('dunk', 1, undefined, 0.8);
        if (spear.long && m.roar > 0) spear.used = false; // mens en boss brøler, biter ingenting, så det kan du ta igjen
        // Et kast slår ut av balanse det det ikke feller, også et skjold.
        this.quest?.chapter?.styled?.('spear', 1);
        if (dead) this.fell(m, null);
        else if (!(m.opened > 0) && !(m.roar > 0)) this.throwOff(m);
        return true;
      }
      return false;
    });
  }

  // Monstrene går saktere et lite øyeblikk, så du rekker å se hva du fikk til. Resten av rommet og du selv går som før.
  slow(seconds, much) { if (seconds > this.lag.left) Object.assign(this.lag, { left: seconds, much }); }

  // Bladet lyser når det er på tvers og et slag er på vei mot deg. Da vet du at det holder.
  brace(sword) {
    const due = this.guard.across && this.monsters.some((m) => m.attack && !m.attack.done && !m.prey && m.away <= 0 && Math.hypot(m.hunter.x - this.head.x, m.hunter.z - this.head.z) < 4);
    if (due) sword.flash = Math.max(sword.flash, 0.5);
    if (due && !this.braced) this.shudder(0.3, 40, 'R');
    this.braced = due;
  }

  // Gnistene som stiger av en boss som er rasende, og skinnet på våpen du kan ta opp.
  smoulder(delta) {
    this.puff = (this.puff ?? 0) - delta;
    const puff = this.puff <= 0;
    if (puff) this.puff = 0.07;
    for (const m of this.monsters) {
      if (!puff || !m.fury || m.away > 0 || m.sunk > 0 || m.tip !== null || !m.root.visible) continue;
      const { size } = m.kind;
      const floor = this.bane.groundAt?.(m.hunter.x, m.hunter.z) ?? 0;
      this.embers.burst(m.roar > 0 ? 6 : m.wild ? 4 : 2, floor, (d) => {
        const w = Math.random() * 2 * Math.PI;
        d.at.set(m.hunter.x + Math.cos(w) * 0.3 * size, floor + (0.5 + Math.random()) * size, m.hunter.z + Math.sin(w) * 0.3 * size);
        d.speed.set(Math.cos(w) * 0.6, 2.4 + 1.6 * Math.random(), Math.sin(w) * 0.6);
      });
    }
    this.pulse = ((this.pulse ?? 0) + delta) % 1.6;
    for (const t of this.loose.things) if (t.down && !t.used && t !== this.loose.held && !t.thrown) this.marks.gleam(t.hold.position, 0.5 + 0.5 * Math.sin(this.pulse / 1.6 * 2 * Math.PI));
  }

  shine(at, count) {
    this.gold.burst(count, (this.bane.groundAt?.(at.x, at.z) ?? 0) + 0.01, (d) => {
      d.at.copy(at);
      d.speed.set(Math.random() - 0.5, Math.random() - 0.1, Math.random() - 0.5).multiplyScalar(4.5);
    });
  }

  // Et råd du får bare én gang.
  advise(id, text, seconds) {
    if (this.advised.has(id)) return;
    this.advised.add(id);
    this.advice = { id, text: this.inVR ? text : null }; // på skjerm får teksten andre ord på veien, og der er knappene på bildet uansett
    this.say?.(text, seconds);
  }

  // Kom det en film før du rakk å lese rådet? Da får du det igjen neste gang det passer.
  readvise() {
    const film = Boolean(this.quest?.finale);
    const { advice, mate } = this;
    if (film && !this.filmed && advice?.text && ((mate?.saying === advice.text && this.noteLeft > UNREAD) || mate?.queue?.some((m) => m.text === advice.text))) this.advised.delete(advice.id);
    this.filmed = film;
  }

  // Lyset i brystet på dem som er åpne, når du har noe å treffe det med.
  glow(delta) {
    const armed = this.sword.owned || this.blaster.owned;
    // De som tåler mer enn ett slag, dekker seg, og viser hvor de er åpne.
    const fencing = this.sword.owned && this.sword.root.visible && !this.sword.dead && !this.scare && !this.trip;
    this.finesse.update(delta, this.monsters, this.head, (m) => fencing && ('open' in m ? m.open : m.kind.health > 1 && (m.kind.title || (!m.twin && !m.prey)) && m.root.visible && m.sunk === 0 && m.away <= 0 && m.tip === null && !(m.opened > 0) && !(m.roar > 0) && !(m.armour > 0) && !m.blocks(this.head.x, this.head.z)), !this.inVR);
    const lit = (stab) => this.finesse.shown.some(({ rift }) => rift.open && rift.much > 0.7 && Boolean(rift.stab) === stab);
    if (lit(true)) this.advise('stikk', this.inVR ? 'Stab\nthe ring!' : 'Hit the mark!', 3);
    if (lit(false)) this.advise('strek', this.inVR ? 'Cut along\nthe light!' : 'Hit the mark!', 3);
    this.monsters.forEach((m, i) => {
      if (!this.cores[i]) this.cores.push(new Core(this.scene));
      const on = armed && m.opened > 0 && m.sunk === 0 && m.away <= 0 && m.tip === null && m.root.visible;
      this.cores[i].update(delta, on ? m.opened / m.wide : 0, m.weak, m.kind.size);
    });
    for (let i = this.monsters.length; i < this.cores.length; i++) this.cores[i].mesh.visible = false;
  }

  glint(at, count, up = 1.2) {
    const floor = this.bane.groundAt?.(at.x, at.z) ?? 0;
    this.motes.burst(count, floor + 0.01, (d) => {
      d.at.copy(at);
      d.speed.set(Math.random() - 0.5, up * (0.4 + Math.random()), Math.random() - 0.5).multiplyScalar(1.6);
    });
  }

  // Hodet løsner den veien sverdet gikk, stiger og går i oppløsning i lys. Kroppen synker ned i bakken.
  behead(monster, way) {
    if (!this.loosen(monster, 'Hode', way)) return;
    monster.figure.uniforms.uCut.value = 1;
    this.fright ??= new Fright(this.context);
    this.fright.play('evne', 0.5, 0, 1.3);
  }

  // En del av kroppen blir en egen form i lufta. falls er om den faller til bakken, som en arm. Hodene stiger.
  loosen(monster, name, way, falls = false) {
    const head = looseHead(monster.figure, name);
    if (!head) return null;
    const push = way.clone().setY(0);
    if (push.lengthSq() < 0.5) push.copy(this.forward).setY(0);
    head.userData.speed = push.normalize().multiplyScalar(falls ? 2.1 : 1.3).setY(falls ? 2.2 : 1.1);
    head.userData.falls = falls;
    head.userData.turn = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
    head.userData.age = 0;
    head.userData.size = 0.14 * monster.kind.size;
    this.scene.add(head, ...head.userData.meshes);
    this.heads.push(head);
    this.glint(head.position, falls ? 34 : 70, 2.6);
    return head;
  }

  roll(delta) {
    this.motes.fly(delta);
    for (const head of [...this.heads]) {
      const { speed, turn, size, fade, falls } = head.userData;
      const age = head.userData.age += delta;
      speed.multiplyScalar(Math.exp(-delta * (falls ? 0.6 : 1.6)));
      if (falls) speed.y -= 9 * delta;
      const { x, z } = head.position;
      head.position.addScaledVector(speed, delta);
      if (this.bane.wallsBetween(x, z, head.position.x, head.position.z)) { head.position.x = x; head.position.z = z; speed.x = speed.z = 0; }
      if (falls) {
        // Den spretter så vidt og blir liggende.
        const floor = (this.bane.groundAt?.(head.position.x, head.position.z) ?? 0) + 0.09;
        if (head.position.y < floor) { head.position.y = floor; speed.set(0.4 * speed.x, speed.y < -1 ? -0.25 * speed.y : 0, 0.4 * speed.z); head.userData.spin = (head.userData.spin ?? 6) * 0.35; }
      }
      head.rotateOnWorldAxis(turn, (falls ? head.userData.spin ?? 6 : 1.6) * delta);
      fade.value = smooth(age, 0.1, DISSOLVE);
      if (Math.random() < delta * 60 * (1 - age / DISSOLVE)) this.glint(v.copy(head.position).add(toward.set(Math.random() - 0.5, Math.random() + 0.3, Math.random() - 0.5).multiplyScalar(size * 2.4)), 1, 0.8);
      if (age > DISSOLVE) this.drop(head);
    }
  }

  drop(head) {
    this.heads = this.heads.filter((h) => h !== head);
    for (const m of head.userData.meshes) { m.geometry.dispose(); m.material.dispose(); m.skeleton.dispose(); m.removeFromParent(); }
    head.removeFromParent();
  }
}
