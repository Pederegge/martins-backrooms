// Det som bare finnes på skjerm, midt i bildet: prikken du sikter med, krysset når du treffer, en rød bue mot det som er i ferd med å slå deg bakfra,
// og beskjeden om å klikke når musa er fri. I brillene ser du alt dette med egne øyne.
const NEAR = 2.3;         // så nær må noe være før sverdet når fram, i meter
const WARNS = 6;          // så langt unna kan det som slår, være før det varsles
const YOURS = 1.6;        // sekunder etter at du slo eller skjøt som et treff regnes som ditt
const SHOWS = 0.22;       // så lenge krysset står
const OWN = ['duell', 'kokos']; // disse har egne sikter og egne merker

export class ScreenAim {
  constructor(game, root) {
    Object.assign(this, { game, root, health: new Map(), hit: 0, tried: -9, clock: 0 });
    root.innerHTML = '<i class="dot"></i><i class="cross"></i><i class="arc"></i><p></p>';
    [this.dot, this.cross, this.arc, this.words] = root.children;
    let last = performance.now();
    const loop = () => {
      requestAnimationFrame(loop);
      const now = performance.now();
      this.update(Math.min(0.1, (now - last) / 1000));
      last = now;
    };
    requestAnimationFrame(loop);
  }

  // Styrer du deg selv akkurat nå?
  get on() {
    const { game } = this;
    return game.running && !game.inVR && !game.light && !game.starts && !game.seated && !game.asleep && !game.scare && !(game.trip && !game.trip.free);
  }

  update(delta) {
    const { game, root } = this;
    this.clock += delta;
    const { on } = this;
    if (root.hidden === on) root.hidden = !on;
    if (!on) { this.health.clear(); return; }
    const free = document.pointerLockElement !== game.renderer.domElement;
    const words = free && !game.pad?.active ? 'Click to look around' : '';
    if (this.words.textContent !== words) this.words.textContent = words;
    const own = OWN.includes(game.bane?.key) || Boolean(game.quest?.chapter?.thing) || Boolean(game.quest?.chapter?.box?.open);
    const gun = Boolean(game.blaster?.owned && game.blaster.root.visible);
    this.dot.hidden = own || (gun && !game.bow?.owned) || Boolean(game.quest?.chapter?.bodiless);
    this.watch(own);
    this.hit = Math.max(0, this.hit - delta);
    this.cross.hidden = this.hit <= 0;
  }

  // Hvem står foran deg, hvem ble truffet, og hvem slår deg uten at du ser det?
  watch(own) {
    const { game } = this;
    const { head, forward } = game;
    if (game.sword?.swing > 0 || game.firing != null || game.keys.has('KeyE') || game.keys.has('KeyR') || game.bow?.holding) this.tried = this.clock;
    const flat = Math.atan2(forward.x, forward.z);
    let [close, behind] = [false, null];
    for (const m of game.monsters ?? []) {
      if (!m.root.visible || m.away > 0 || m.sunk > 0.6) { this.health.delete(m); continue; }
      const [x, z] = [m.hunter.x - head.x, m.hunter.z - head.z];
      const far = Math.hypot(x, z);
      const off = Math.atan2(Math.sin(Math.atan2(x, z) - flat), Math.cos(Math.atan2(x, z) - flat));
      const size = m.kind?.size ?? 1;
      if (far < NEAR * Math.max(1, size) && Math.abs(off) < 0.45) close = true;
      if (m.attack && !m.attack.done && !m.prey && far < WARNS && Math.abs(off) > 0.8 && (!behind || far < behind.far)) behind = { far, off };
      const was = this.health.get(m);
      if (was !== undefined && m.health < was - 0.01 && this.clock - this.tried < YOURS && Math.abs(off) < 0.7) {
        this.hit = SHOWS;
        this.cross.classList.toggle('kill', m.health <= 0);
      }
      this.health.set(m, m.health);
    }
    this.dot.classList.toggle('near', close && Boolean(game.sword?.owned));
    if (own) this.hit = 0;
    this.arc.hidden = own || !behind;
    if (behind) this.arc.style.transform = `rotate(${-behind.off}rad)`;
  }
}
