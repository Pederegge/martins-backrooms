// Når det er mange av dem: hvem som får angripe nå, hvor de andre venter, og varselet før et slag.
// Bare én angriper om gangen, og alltid fra den siden du ser. Kommer noen bakfra, knurrer de og går rundt deg først.

const WAIT = 3.6;        // så langt fra deg går de som venter, i meter
const SPIT = 6;          // og så langt unna holder den seg som spytter
const BEHIND = 3.0;      // nærmere enn dette kommer ingen bakfra
const SIGHT = 1.05;      // så langt til siden regnes som foran deg, i radianer
const WINDUP = 0.75;     // sekunder fra det løfter armene til det slår
const TURN = 7;          // så lenge kan én holde på før neste får prøve
const BREAK = 0.9;       // pusterom mellom to angripere
const MISS = 1.3;        // så lenge står det og tar seg inn etter en bom
const APART = 1.3;       // så langt holder de seg fra hverandre
const GROWL = 0.6;       // sekunder fra du hører det til det går mot deg

const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export class Crowd {
  constructor() {
    this.one = null;
    this.clock = 0;
    this.pause = 0;
  }

  release(monsters) {
    if (!this.used) return;
    this.used = false;
    this.one = null;
    for (const m of monsters) { m.hunter.ring = null; m.hunter.braced = false; m.windup = 0; }
  }

  update(delta, monsters, player, look, bane) {
    this.used = true;
    this.clock += delta;
    this.pause -= delta;
    const facing = Math.atan2(look.x, look.z);
    const up = monsters.filter((m) => m.root.visible && m.sunk === 0 && m.away <= 0);
    const ready = (m) => !m.kind.spits && m.hunter.state === 'jager' && m.hunter.stun <= 0 && !(m.rest > 0);
    const side = (m) => wrap(Math.atan2(m.hunter.x - player.x, m.hunter.z - player.z) - facing);
    const gap = (m) => Math.hypot(m.hunter.x - player.x, m.hunter.z - player.z);
    for (const m of up) m.rest = Math.max(0, (m.rest ?? 0) - delta);
    if (this.one && (!up.includes(this.one) || !ready(this.one) || (this.clock > TURN && up.length > 1 && !this.one.windup))) {
      if (this.clock > TURN) this.one.rest = 2;
      this.one = null;
      this.pause = BREAK;
    }
    if (!this.one && this.pause <= 0) {
      // Den som står foran deg og er nærmest, får prøve.
      const next = up.filter((m) => ready(m) && Math.abs(side(m)) < SIGHT).sort((a, b) => gap(a) - gap(b))[0];
      if (next) {
        this.one = next;
        this.clock = 0;
        next.voice.once('knurr', 1);
      }
    }
    up.forEach((m, i) => {
      const { hunter } = m;
      const at = side(m);
      const away = gap(m);
      const behind = Math.abs(at) > SIGHT + 0.35;
      const turn = m === this.one && this.clock > GROWL;
      if (m.kind.spits) this.keepAway(m, at, away, facing, player);
      else if (turn && !(behind && away < BEHIND + 0.6 && !m.windup)) hunter.ring = null;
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
        if (d >= room || a === this.one) continue;
        const push = Math.min(room - d, delta * 2.5);
        const [x, z] = [a.hunter.x + (dx / d) * push, a.hunter.z + (dz / d) * push];
        if (a.hunter.clear(x, z)) { a.hunter.x = x; a.hunter.z = z; }
      }
      // Den som venter, viker når du kommer mot den.
      if (a !== this.one && a.hunter.ring && !a.kind.spits) {
        const [dx, dz] = [a.hunter.x - player.x, a.hunter.z - player.z];
        const d = Math.hypot(dx, dz) || 0.01;
        if (d < 1.9) {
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

  // Svarer ja når slaget treffer. Først løfter det armene, og da kan du slå først eller komme deg unna.
  strike(delta, m, reached, player) {
    const { hunter } = m;
    if (hunter.stun > 0 || m.away > 0) { m.windup = 0; hunter.braced = false; return false; }
    if (!m.windup) {
      if (!reached || m !== this.one || m.rest > 0) return false;
      m.windup = 0.0001;
      hunter.braced = true;
      m.voice.once('sug', 1);
    }
    m.windup += delta;
    m.figure.play('Angrep', { once: true, fade: 0.15, speed: 0.55 });
    m.figure.uniforms.uAura.value.set(0.16 * Math.min(1, m.windup / WINDUP), 0, 0);
    if (m.windup < WINDUP) return false;
    m.windup = 0;
    hunter.braced = false;
    m.rest = MISS;
    this.one = null;
    this.pause = BREAK;
    return Math.hypot(hunter.x - player.x, hunter.z - player.z) < hunter.choices.reach + 0.25 && !hunter.bane.wallsBetween(hunter.x, hunter.z, player.x, player.z);
  }
}
