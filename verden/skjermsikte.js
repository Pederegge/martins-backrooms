// Det som bare finnes på skjerm, midt i bildet: prikken du sikter med, krysset når du treffer, en rød bue mot det som er i ferd med å slå deg bakfra,
// og beskjeden om å klikke når musa er fri. I brillene ser du alt dette med egne øyne.
import { named } from './handkontroll.js';

const NEAR = 2.3;         // så nær må noe være før sverdet når fram, i meter
const WARNS = 6;          // så langt unna kan det som slår, være før det varsles
const SEEKS = 30;         // i kamp vises veien til den nærmeste fienden når ingen er i bildet
const YOURS = 0.9;        // sekunder etter at du slo eller skjøt som et treff regnes som ditt
const LASTS = 0.9;         // og så lenge står det hvor mye den du traff, tåler ennå
const SHOWS = 0.22;       // så lenge krysset står
const OWN = ['duell', 'kokos']; // disse har egne sikter og egne merker

// Romskipet du sitter i akkurat nå, når det er noe å trykke på eller styre der.
export function cockpitOf(game) {
  const flight = game.quest?.finale ?? game.quest?.chapter;
  return flight?.cockpit && (flight.wanted?.() || ['fly', 'sikte'].includes(flight.part)) ? flight : null;
}

export class ScreenAim {
  constructor(game, root) {
    Object.assign(this, { game, root, health: new Map(), hit: 0, tried: -9, clock: 0, life: 0 });
    game.struck = (life, full) => this.struck(life, full); // for det som ikke er blant monstrene, som bølgene i Build to survive
    game.glanced = () => this.glanced();
    root.innerHTML = '<i class="dot"></i><i class="cross"></i><i class="arc"></i><i class="life"><b></b></i><em></em><p></p><i class="hold"></i><u><b></b><span></span></u>';
    [this.dot, this.cross, this.arc, this.bar, this.mark, this.words, this.ring, this.tip] = root.children;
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
    return game.running && !game.inVR && !game.light && !game.starts && !game.seated && !game.asleep && !game.scare && !(game.trip && !game.trip.free && !cockpitOf(game));
  }

  // Du traff noe: krysset, og hvor mye det tåler ennå.
  struck(life, full) {
    this.hit = SHOWS;
    this.cross.classList.remove('dull');
    this.cross.classList.toggle('kill', life <= 0);
    this.life = life > 0 ? LASTS : 0;
    this.bar.firstChild.style.width = `${100 * Math.min(1, Math.max(0, life / full))}%`;
  }

  // Det traff, men panseret eller skjoldet tok det.
  glanced() {
    this.hit = SHOWS;
    this.cross.classList.remove('kill');
    this.cross.classList.add('dull');
  }

  update(delta) {
    const { game, root } = this;
    this.clock += delta;
    const { on } = this;
    if (root.hidden === on) root.hidden = !on;
    if (!on) { this.health.clear(); return; }
    const free = document.pointerLockElement !== game.renderer.domElement;
    this.point();
    const hold = game.holdable?.until > performance.now() ? game.holdable : null;
    this.ring.hidden = !hold?.near;
    if (hold) this.ring.style.setProperty('--much', `${360 * hold.much}deg`);
    const words = hold ? (hold.near ? `Hold ${named('E')}` : 'Come closer') : free && !game.pad?.active && !game.quest?.chapter?.board?.open ? 'Click to look around' : '';
    if (this.words.textContent !== words) this.words.textContent = words;
    const advice = game.slings?.advice ?? ''; // lianen du når, eller henger i
    if (this.advised !== advice) {
      this.advised = advice;
      this.tip.hidden = !advice;
      if (advice) { this.tip.firstChild.textContent = named('SPACE'); this.tip.lastChild.textContent = advice; }
    }
    const own = OWN.includes(game.bane?.key) || Boolean(game.quest?.chapter?.thing) || Boolean(game.quest?.chapter?.box?.open);
    const gun = Boolean(game.blaster?.owned && game.blaster.root.visible);
    const cockpit = cockpitOf(game)?.cockpit;
    this.dot.hidden = own || Boolean(cockpit && !cockpitOf(game).wanted?.()) || (gun && !game.bow?.owned) || Boolean(game.quest?.chapter?.bodiless);
    if (cockpit) this.dot.classList.toggle('near', Boolean(cockpit.over && cockpit.over === cockpitOf(game).wanted?.())); else this.watch(own);
    if (cockpit) this.arc.hidden = true;
    if (game.scare || game.quest?.chapter?.cards?.open) this.life = 0;
    this.life = Math.max(0, this.life - delta);
    this.bar.hidden = this.life <= 0;
    this.hit = Math.max(0, this.hit - delta);
    this.cross.hidden = this.hit <= 0;
  }

  // Merket som viser veien til noe viktig på banen, som bazookaen: { x, y, z, name }. Er det utenfor bildet, står det i kanten.
  point() {
    const { game, mark } = this;
    const goal = game.quest?.chapter?.beacon ?? game.quest?.lobby?.beacon;
    if (mark.hidden === Boolean(goal)) mark.hidden = !goal;
    if (!goal) return;
    const p = game.head.clone().set(goal.x, goal.y, goal.z);
    const far = Math.round(p.distanceTo(game.head));
    const behind = p.clone().sub(game.head).dot(game.forward) < 0;
    p.project(game.camera);
    let [x, y] = behind ? [-p.x, -p.y] : [p.x, p.y];
    if (behind || Math.abs(x) > 0.86) x = 0.86 * Math.sign(x || 1);
    mark.style.left = `${50 + 50 * x}%`;
    mark.style.top = `${50 - 50 * Math.min(0.6, Math.max(0.16, y))}%`;
    const off = behind || Math.abs(x) >= 0.86 ? Math.sign(x || 1) : 0; // utenfor bildet: pilen viser hvilken vei du skal snu deg
    const words = `${off < 0 ? '◀ ' : ''}${goal.name} ${far} m${off > 0 ? ' ▶' : ''}`;
    if (mark.textContent !== words) mark.textContent = words;
  }

  // Hvem står foran deg, hvem ble truffet, og hvem slår deg uten at du ser det?
  watch(own) {
    const { game } = this;
    const { head, forward } = game;
    if (game.sword?.swing > 0 || game.firing != null || game.keys.has('KeyE') || game.keys.has('KeyR') || game.bow?.holding) this.tried = this.clock;
    const flat = Math.atan2(forward.x, forward.z);
    let [close, behind, seen, next] = [false, null, false, null]; // seen: en fiende er i bildet. next: den nærmeste som ikke er det
    const look = (far, off) => { if (Math.abs(off) < 0.75) seen ||= far < SEEKS; else if (far < SEEKS && (!next || far < next.far)) next = { far, off }; };
    const fights = Boolean(game.arena);
    for (const m of game.monsters ?? []) {
      if (!m.root.visible || m.away > 0 || m.sunk > 0.6) { this.health.delete(m); continue; }
      const [x, z] = [m.hunter.x - head.x, m.hunter.z - head.z];
      const far = Math.hypot(x, z);
      const off = Math.atan2(Math.sin(Math.atan2(x, z) - flat), Math.cos(Math.atan2(x, z) - flat));
      const size = m.kind?.size ?? 1;
      if (far < NEAR * Math.max(1, size) && Math.abs(off) < 0.45) close = true;
      if (m.attack && !m.attack.done && !m.prey && far < WARNS && Math.abs(off) > 0.8 && (!behind || far < behind.far)) behind = { far, off };
      if (fights && !m.prey && m.health > 0) look(far, off);
      const was = this.health.get(m);
      if (was !== undefined && m.health < was - 0.01 && !own && this.clock - this.tried < YOURS && Math.abs(off) < 0.7) {
        this.struck(m.health, m.full ?? m.kind?.health ?? 1);
      }
      this.health.set(m, m.health);
    }
    for (const f of game.quest?.chapter?.horde?.foes ?? []) { // bølgene i Build to survive
      if (!f.there) continue;
      const [x, z] = [f.x - head.x, f.z - head.z];
      const off = Math.atan2(Math.sin(Math.atan2(x, z) - flat), Math.cos(Math.atan2(x, z) - flat));
      look(Math.hypot(x, z), off);
      if (Math.abs(off) > 0.8 && f.act?.player && !f.act.done) behind = { far: Math.hypot(x, z), off };
    }
    this.dot.classList.toggle('near', (close && Boolean(game.sword?.owned)) || Boolean(game.quest?.dive?.within) || performance.now() - (game.overButton ?? -1e9) < 150); // gult betyr at du når det
    if (!behind && !seen && next) behind = { ...next, calm: true }; // bare når ingen er i bildet, og aldri der du skal skremmes
    this.arc.hidden = own || !behind;
    this.arc.classList.toggle('calm', Boolean(behind?.calm));
    if (behind) this.arc.style.transform = `rotate(${-behind.off}rad)`;
  }
}
