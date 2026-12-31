// Når det er mange av dem: hvem som får angripe nå, hvor de andre venter, og varselet før et slag.
// Bare én angriper om gangen, og alltid fra den siden du ser. Kommer noen bakfra, knurrer de og går rundt deg først.
// Hvordan de angriper, står i angrep.js.
import * as THREE from 'three';
import { ATTACKS, Attack, Shock, attackOf } from './angrep.js';
import { LATE, weaponOf } from './duell.js';
import { slower } from './lemmer.js';
import { Rocks } from './stein.js';
import { Berth } from './fri.js';
import { rules } from '../verden/nivaa.js';
import { clamp, wrap } from '../verden/smaatt.js';

const WAIT = 3.6;        // så langt fra deg går de som venter, i meter
const SPIT = 6;          // og så langt unna holder den seg som spytter
const BEHIND = 3.0;      // nærmere enn dette kommer ingen bakfra
const SIGHT = 1.05;      // så langt til siden regnes som foran deg, i radianer
const TURN = 6;          // så lenge kan én holde på før neste får prøve
const BREAK = 1.6;       // pusterom mellom to angripere
const MISS = 1.9;        // så lenge står det og tar seg inn etter en bom
const STAGGER = 0.7;     // så lenge etter den første kan neste begynne, når de er flere om det
const APART = 1.3;       // så langt holder de seg fra hverandre
const QUICK = 0.68;      // varselet i historien, der bare ett monster er etter deg, er så mye kortere
const PICKY = 4;         // så lenge venter en boss på å bruke det neste angrepet sitt før den tar et annet
const HOLD = 0.95;       // så nær går det før det slår, ganget med størrelsen. Alle slag når fram herfra
const holds = (kind) => HOLD * (typeof kind.hold === 'number' ? kind.hold : kind.size); // er hold en liste, er det noe annet: hvor hendene er når du er monsteret
const PASSING = 1.5;     // så langt fra deg holder den seg som er etter en av de andre
const SCORCH = 0.6;      // så lenge kan du stå i lava, i sekunder
const FLINCH = 0.35;     // kortere enn dette er det bare et rykk etter et slag, og det stopper ikke en boss som står støtt
const CROWDED = 1.5;     // så nær må du stå for at den skal ville ha deg vekk, ganget med størrelsen
const AGAIN = 6;         // sekunder mellom hver gang en boss dytter dere unna
const GROWL = 0.6;       // sekunder fra du hører det til det går mot deg

// Hvor hardt de presser på. together er hvor mange som kan angripe samtidig, pause og windup ganger pausene og varselet,
// tricks er hvor ofte de vanlige fiendene velger blant flere slag enn det ene de er kjent for, fra 0 til 1,
// firm er hvor mye mer som skal til før de mister balansen,
// og med steady over 0 fullfører de tunge slagene selv om du treffer dem etter at retningen er låst.
// stand er for bossene i Boss rush: så mange sekunder må det gå mellom hver gang et vanlig slag får den til å rykke til. Er det 0, stopper hvert slag den.
// heave er hvor mange slag på rad den tåler før den dytter dere unna. Er det 0, gjør den det aldri.
// miss ganger tiden de bruker på å ta seg inn etter en bom. Med wide over 0 kan også en du ikke ser, få sin tur. Den går først rundt til den er foran deg.
export const CALM = { together: 1, pause: 1, windup: 1, steady: 0, firm: 1, tricks: 0, stand: 0, heave: 0, miss: 1, wide: 0 };

// Er den lammet, eller er det bare et rykk etter et slag?
export const reels = (m) => m.hunter.stun > (m.kind.title ? FLINCH : 0) || m.opened > 0 || m.roar > 0;

// De som holder avstand, står ikke i køen for å slå.
const shy = (m) => Boolean(m.kind.spits || m.kind.throws);

export class Crowd {
  // slam(at) kalles når noen slår i bakken, så spillet kan sprute støv og riste i kontrolleren.
  // onDust(sted, størrelse) er støv uten støt, og onShoot(monster, volley) sender av gårde skudd.
  constructor(scene, slam = () => {}) {
    this.onDust = this.onShoot = this.onHeave = this.onThrow = () => {};
    this.placeOf = () => null; // hvor skytterne skal stå, se skyttere.js
    this.rocks = new Rocks(scene, (o) => { if (o.rock) slam(o, true); else if (o.burst) this.onDust(o, 0.8); });
    this.active = [];
    this.pace = { ...CALM };
    this.clock = 0;
    this.pause = 0;
    this.scene = scene;
    this.onSlam = slam;
    this.shocks = [];
  }

  // Et nytt kart.
  reset() {
    this.pace = { ...CALM };
    this.active.length = 0;
    this.pause = 0;
    // Bølgen lages før kampen, så det ikke hakker første gang noen slår i bakken.
    if (!this.shocks.length) this.shocks.push(new Shock(this.scene));
    for (const s of this.shocks) s.mesh.visible = false;
    this.rocks.clear();
  }

  // På banene i historien jager de deg hver for seg. Men de slår først, så du ser armene komme og kan rekke unna.
  alone(delta, m, reached, player, bane) {
    const { hunter } = m;
    this.bane = bane;
    m.rest = Math.max(0, (m.rest ?? 0) - delta);
    if (hunter.swimming || m.kind.shoots || m.kind.throws) { if (m.attack) this.stop(m); return reached; }
    if (hunter.stun > 0 || m.away > 0 || m.sunk > 0 || !m.root.visible) { if (m.attack) this.stop(m); return false; }
    if (!m.attack) {
      if (hunter.state !== 'jager' || hunter.notice > 0 || m.rest > 0 || player.hidden || player.sheltered) return false;
      const far = Math.hypot(hunter.x - player.x, hunter.z - player.z);
      const how = this.choose(m, far, delta);
      if (!how || (far > how.from * m.kind.size && !reached)) return false;
      if (hunter.bane.wallsBetween(hunter.x, hunter.z, player.x, player.z)) return false;
      m.attack = new Attack(m, QUICK * rules().warning * (this.eased ?? 1) * slower(m));
      this.chosen(m);
      hunter.held = true;
      m.voice.once(how.tell, 1);
    }
    m.windup = m.attack.time + 0.0001;
    const what = m.attack.update(delta, player, this);
    if (what) { this.stop(m); m.rest = what === 'treff' ? 0 : 0.8; }
    return what === 'treff';
  }

  // Ingen står oppå deg, og de som ikke er midt i et slag, går ut av veien når du rygger mot dem.
  room(delta, monsters, player, look) {
    for (const m of monsters) {
      const { hunter, kind } = m;
      if (m.twin || m.attack || !m.root.visible || m.sunk > 0 || m.away > 0 || hunter.stun > 0 || hunter.held || hunter.swimming || kind.shoots || kind.throws || m.friendly > 0) { m.berth = null; continue; }
      const behind = (hunter.x - player.x) * look.x + (hunter.z - player.z) * look.z < 0;
      m.berth ??= new Berth();
      const to = m.berth.step(delta, hunter, player, m.prey ? Math.max(PASSING, holds(kind)) : holds(kind), (x, z) => hunter.clear(x, z), behind && !player.hidden);
      if (to) { hunter.x = to.x; hunter.z = to.z; }
      if (Math.hypot(hunter.x - player.x, hunter.z - player.z) < holds(kind) + 0.05) hunter.speed = 0; // den står klar og går ikke på stedet
    }
  }

  // Bølgene i bakken, der ingen flokk styres.
  ripple(delta) { if (this.thread) this.thread.visible = false; for (const s of this.shocks) s.update(delta); this.rocks.update(delta); }

  // Et merke på bakken der noe kommer til å smelle.
  mark(x, z, wide, time, rock = false, pool = 0) {
    const one = this.rocks.mark(x, z, wide, time, this.bane.groundAt?.(x, z) ?? 0, rock, pool);
    if (one) one.burst = true;
    return one;
  }

  // Tråden edderkoppen klatrer i. Den vises så lenge noen kaller på den.
  silk({ x, z }, y) {
    if (!this.thread) {
      this.thread = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1, 5, 1, true).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: 0xb9c0c4 }));
      this.scene.add(this.thread);
    }
    this.thread.position.set(x, y + 0.6, z);
    this.thread.scale.y = 40;
    this.thread.visible = true;
  }

  volley(m, how) { this.onShoot(m, how); }

  // Alle som står rundt den, blir dyttet unna. Selve dyttet står i dytt.js.
  heave(m, reach, far) {
    const { x, z } = m.hunter;
    this.slam({ x, z }, reach, 7);
    this.onHeave({ x, z }, reach, far);
  }

  // En boss som står støtt: et vanlig slag får den til å rykke til av og til, men den blir ikke stående lammet av at dere slår i ett.
  brace(delta, m, pace, player) {
    const { hunter } = m;
    m.steel = Math.max(0, (m.steel ?? 0) - delta);
    m.heaved = Math.max(0, (m.heaved ?? 0) - delta);
    if (m.opened > 0) m.shown = true;
    else if (m.shown && !(m.roar > 0)) { m.shown = false; m.pressed = Infinity; } // den har stått åpen, og nå vil den ha plass
    if (hunter.stun > 0 && !reels(m) && !m.frozen) {
      if (m.steel > 0) {
        hunter.stun = 0;
        if (m.stands) [hunter.x, hunter.z] = m.stands;
        m.slip?.set(0, 0, 0);
      } else m.steel = pace.stand;
    }
    m.stands = [hunter.x, hunter.z];
    if (this.crowds(m, pace) && Math.hypot(player.x - hunter.x, player.z - hunter.z) < CROWDED * m.kind.size) this.provoke(m);
  }

  // Har den fått nok av dere?
  crowds(m, pace) { return pace.heave > 0 && m.pressed >= pace.heave && !(m.heaved > 0) && !m.attack && !reels(m) && !m.frozen; }

  // Hvilket angrep kommer nå? Bossene går gjennom sine etter tur, så to like aldri kommer rett etter hverandre.
  // Passer ikke det neste med hvor langt unna du er, tar den etter en stund et annet.
  choose(m, far, delta) {
    const { set, more = [], size } = m.kind;
    if (!set) return attackOf(m);
    if (this.crowds(m, { ...CALM, ...this.pace }) && far < CROWDED * size) { m.trick = 'dytt'; m.after = m.nth; return ATTACKS.dytt; }
    if (weaponOf(m) && !m.armed) { m.trick = null; return attackOf(m); }
    const all = m.fury ? [...set, ...more] : set;
    m.looked = (m.looked ?? 0) + delta;
    for (let i = 0; i < (m.looked > PICKY ? all.length : 1); i++) {
      const at = ((m.nth ?? 0) + i) % all.length;
      const how = ATTACKS[all[at]];
      if (far > how.from * size || far < (how.near ?? 0) * size) continue;
      if (how.charge && m.unseen) continue; // den stormer aldri mot deg fra et sted du ikke ser
      m.trick = all[at];
      m.after = at + 1;
      return how;
    }
    return null;
  }

  // Angrepet er i gang, så neste gang er det et annet sin tur.
  chosen(m) { if (m.trick === 'dytt') { m.pressed = 0; m.heaved = AGAIN; m.poise = Math.max(m.poise, 3); } if (!m.kind.set) return; m.nth = m.after ?? 0; m.looked = 0; }

  release(monsters) {
    if (!this.used) return;
    this.used = false;
    this.active.length = 0;
    for (const m of monsters) { m.hunter.ring = null; this.stop(m); }
  }

  // Avbryter et angrep.
  stop(m) {
    m.attack?.drop?.(); // slipper apen den holder i
    if (m.trick === 'dytt') m.trick = null;
    if (m.attack && m.fury && m.kind.second) m.trick = m.trick ? null : m.kind.second; // en rasende boss veksler mellom to slag
    if (m.attack && m.kind.moves) m.trick = Math.random() < this.pace.tricks ? m.kind.moves[Math.floor(Math.random() * m.kind.moves.length)] : null;
    if (m.attack && m.kind.tricks) m.trick = m.kind.tricks[Math.floor(Math.random() * m.kind.tricks.length)];
    m.attack = null;
    m.windup = m.tell = 0;
    m.hunter.held = false;
  }

  // Du viftet mot den, og nå er det dens tur med en gang.
  provoke(m, dazed = false) {
    if (m.attack || m.twin || shy(m) || (m.hunter.stun > 0 && !dazed)) return;
    if (!this.active.includes(m)) this.active.push(m);
    m.rest = this.pause = m.hunter.wait = 0;
    m.hunter.ring = null;
    m.clock = GROWL + 0.01;
  }

  // Tar en ut av kampen for denne gang.
  leave(m, rest) {
    this.stop(m);
    m.rest = Math.max(m.rest ?? 0, rest);
    this.active = this.active.filter((o) => o !== m);
    this.pause = Math.max(this.pause, BREAK * this.pace.pause * rules().pause);
  }

  slam(at, far, speed) {
    const { bane } = this;
    let shock = this.shocks.find((s) => !s.mesh.visible);
    if (!shock) this.shocks.push(shock = new Shock(this.scene));
    shock.start(at, bane.groundAt?.(at.x, at.z) ?? 0, far, speed);
    this.onSlam(at);
  }

  update(delta, monsters, player, look, bane) {
    this.used = true;
    this.bane = bane;
    this.pause -= delta;
    this.ripple(delta);
    const pace = { ...CALM, ...this.pace };
    const facing = Math.atan2(look.x, look.z);
    // Du rekker å hoppe ut av lavaen før den tar deg.
    this.burn = !player.lifted && this.rocks.burns(player) ? (this.burn ?? 0) + delta : 0;
    const up = monsters.filter((m) => m.root.visible && m.sunk === 0 && m.away <= 0);
    const stands = (m) => pace.stand > 0 && m.kind.title && !m.twin;
    for (const m of up) if (stands(m)) this.brace(delta, m, pace, player);
    // Et tungt slag som er på vei, lar seg ikke alltid stoppe.
    for (const m of up) {
      const { attack, hunter } = m;
      const { brushed } = m;
      m.brushed = false;
      if (!attack) continue;
      // Et vanlig treff stopper heller ikke det som tar sats. Treffer du når det lyser rødt, mister det balansen i stedet, se kampspill.js.
      const firm = attack.locked ? pace.steady > 0 && attack.how.heavy : brushed && m.kind.health > 1;
      if (firm && attack.stood && !attack.spent && !m.frozen && !(m.opened > 0) && hunter.stun > 0) {
        hunter.stun = 0;
        [hunter.x, hunter.z] = attack.stood;
        m.slip?.set(0, 0, 0);
      }
      attack.stood = [hunter.x, hunter.z];
    }
    const ready = (m) => !shy(m) && !m.fetch && m.hunter.state === 'jager' && (stands(m) ? !reels(m) : m.hunter.stun <= 0) && !(m.rest > 0);
    const side = (m) => wrap(Math.atan2(m.hunter.x - player.x, m.hunter.z - player.z) - facing);
    const gap = (m) => Math.hypot(m.hunter.x - player.x, m.hunter.z - player.z);
    for (const m of up) {
      m.rest = Math.max(0, (m.rest ?? 0) - delta);
      m.unseen = stands(m) && Math.abs(side(m)) > SIGHT;
    }
    for (const m of [...this.active]) {
      m.clock += delta;
      const late = m.clock > TURN && up.length > this.active.length && !m.attack;
      if (!up.includes(m) || !ready(m) || late) this.leave(m, late ? 2 : 0);
    }
    if (this.active.length < Math.max(1, pace.together + rules().more) && this.pause <= 0) {
      // Den som står foran deg og er nærmest, får prøve. En boss går foran hjelperne sine.
      const first = (m) => gap(m) - (m.kind.title ? 20 : 0);
      const next = up.filter((m) => ready(m) && !this.active.includes(m) && (pace.wide > 0 || Math.abs(side(m)) < SIGHT)).sort((a, b) => first(a) - first(b))[0];
      if (next) {
        this.active.push(next);
        next.clock = 0;
        this.pause = STAGGER;
        next.voice.once('knurr', 1);
      }
    }
    up.forEach((m, i) => {
      const { hunter } = m;
      const at = side(m);
      const away = gap(m);
      const behind = Math.abs(at) > SIGHT + 0.35;
      if (m.attack) { hunter.ring = null; return; }
      const turn = this.active.includes(m) && m.clock > GROWL;
      if (m.kind.throws) hunter.ring = hunter.state === 'jager' ? this.placeOf(m, player) : null;
      else if (m.kind.spits) this.keepAway(m, at, away, facing, player);
      else if (m.fetch) hunter.ring = m.fetch; // på vei til våpenet sitt
      else if (turn && !(behind && away < BEHIND + 0.6)) hunter.ring = null;
      else if (hunter.state === 'jager' && (away < WAIT + 2.5 || turn)) {
        // Et sted foran deg, litt til siden for de andre. Går dit i en bue, aldri tvers over deg.
        const place = (i - (up.length - 1) / 2) * 0.75;
        const step = clamp(wrap(place - at), -0.6, 0.6);
        const angle = facing + at + step;
        const far = WAIT * Math.max(0.9, m.kind.size * 0.85);
        hunter.ring = { x: player.x + Math.sin(angle) * far, z: player.z + Math.cos(angle) * far };
        if (behind) this.warn(delta, m, away);
      } else hunter.ring = null;
    });
    // De går ikke oppå hverandre.
    for (const a of up) {
      for (const b of up) {
        if (a === b) continue;
        const [dx, dz] = [a.hunter.x - b.hunter.x, a.hunter.z - b.hunter.z];
        const d = Math.hypot(dx, dz) || 0.01;
        const room = APART * (a.kind.size + b.kind.size) / 2;
        if (d >= room || this.active.includes(a)) continue;
        const push = Math.min(room - d, delta * 2.5);
        const [x, z] = [a.hunter.x + (dx / d) * push, a.hunter.z + (dz / d) * push];
        if (a.hunter.clear(x, z)) { a.hunter.x = x; a.hunter.z = z; }
      }
      // Den som venter, viker når du kommer mot den.
      if (!this.active.includes(a) && a.hunter.ring && !shy(a)) {
        const [dx, dz] = [a.hunter.x - player.x, a.hunter.z - player.z];
        const d = Math.hypot(dx, dz) || 0.01;
        if (d < 1.9 && !a.fetch) {
          const [x, z] = [a.hunter.x + (dx / d) * delta * 2.2, a.hunter.z + (dz / d) * delta * 2.2];
          if (a.hunter.clear(x, z)) { a.hunter.x = x; a.hunter.z = z; }
        }
      }
    }
  }

  // Den som spytter, holder seg et stykke unna, foran deg. Den er treg, så du kan ta den igjen.
  keepAway(m, at, away, facing, player) {
    if (m.hunter.state !== 'jager' || away > SPIT + 2) { m.hunter.ring = null; return; }
    const angle = facing + at + clamp(wrap(-at), -0.4, 0.4) * (Math.abs(at) > 0.7 ? 1 : 0);
    m.hunter.ring = { x: player.x + Math.sin(angle) * SPIT, z: player.z + Math.cos(angle) * SPIT };
  }

  // Noen står bak deg. Det hører du, fra riktig side.
  warn(delta, m, away) {
    m.growl = (m.growl ?? 0) - delta;
    if (m.growl > 0 || away > 6) return;
    m.growl = 2.2 + Math.random();
    m.voice.once('knurr', 1);
  }

  // Svarer ja når slaget treffer. Først varsler det, og da kan du slå først eller komme deg unna.
  strike(delta, m, reached, player) {
    const { hunter } = m;
    // Det bossen har kastet, er like farlig når den er ferdig med slaget.
    if (m.kind.title && m.away <= 0 && (this.burn > SCORCH || (!m.attack && this.rocks.hits(player)))) { this.burn = 0; this.stop(m); return true; }
    const stands = this.pace.stand > 0 && m.kind.title && !m.twin && !reels(m) && !m.frozen;
    if ((hunter.stun > 0 && !stands) || m.away > 0 || m.sunk > 0) { if (m.attack) this.leave(m, 0); return false; }
    if (!m.attack) {
      if (!this.active.includes(m) || hunter.ring || m.rest > 0 || hunter.wait > 0 || m.clock <= GROWL || player.hidden || player.sheltered) return false;
      const far = Math.hypot(hunter.x - player.x, hunter.z - player.z);
      const how = this.choose(m, far, delta);
      if (!how || far > how.from * m.kind.size || hunter.bane.wallsBetween(hunter.x, hunter.z, player.x, player.z)) return false;
      // Et kast trenger fri bane.
      if ((how.dash || how.charge) && far > 1 && !hunter.clear(hunter.x + (player.x - hunter.x) * 0.7, hunter.z + (player.z - hunter.z) * 0.7)) return false;
      m.attack = new Attack(m, (this.pace.windup ?? 1) * rules().warning * (this.eased ?? 1) * slower(m));
      this.chosen(m);
      hunter.held = true;
      m.voice.once(how.tell, 1);
    }
    m.windup = m.attack.time + 0.0001;
    const { attack } = m;
    const what = attack.update(delta, player, this);
    if (what) {
      const dizzy = hunter.stun > 0; // parert, eller rett i veggen
      this.leave(m, attack.how.heave ? 0.4 : MISS * (this.pace.miss ?? 1));
      if (what === 'ferdig' && attack.how.heavy && !attack.how.heave && !dizzy) m.expose(LATE); // det tunge slaget bommet, og nå er det din tur
    }
    return what === 'treff';
  }
}
