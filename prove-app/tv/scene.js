// Arenaen sett forfra. Scenen får de samme meldingene som resten av siden (hvordan det står, fire ganger i sekundet), og finner selv ut hva som skjedde.
// Derfor kan den samme scenen spille av øyeblikkene etterpå.
import { I, STATS, body } from './kortet.js';
import { ENTRANCES } from '../verden/tvting.js';

const APE = [50, 7, 9]; const calm = matchMedia('(prefers-reduced-motion: reduce)');
const SPOTS = [[50, 0], [19, 1], [81, 1], [36, 2], [66, 2]]; // hvor bortover de står, og hvem som står foran
export class Scene {
  // look er pynten: { coat, entrance }.
  constructor(el, look = {}) { Object.assign(this, { el, look, m: new Map(), old: null, speed: 1, tap: null }); el.insertAdjacentHTML('afterbegin', '<div class="bakgrunn"></div>'); this.ape = this.make('ape', 'bilder/side-ape.webp', APE); }
  get unit() { return Math.min(this.el.clientHeight * .46, this.el.clientWidth * .4); }
  put(d, [x, y, z], size) { d.style.setProperty('--x', `${x}%`); d.style.setProperty('--y', `${y}%`); d.style.setProperty('--z', z); d.style.setProperty('--h', `${size}px`); }
  make(cls, src, at, extra = '') { const d = document.createElement('div'); d.className = `dyr ${cls}`; d.innerHTML = `<div><span class="skygge"></span><span class="kropp"><img class="fig" src="${src}" alt="">${extra}</span></div><span class="plate"></span>`; this.put(d, at, this.unit * .7); this.el.append(d); return d; }
  kick(d, c, ms = 460) { if (!d) return; d.classList.remove(c); void d.offsetWidth; d.classList.add(c); setTimeout(() => d.classList.remove(c), ms / this.speed); }
  say(d, text, col) { const s = document.createElement('b'); s.className = 'smell'; s.textContent = text; const up = d === this.ape ? 27 : 24; s.style.cssText = `--x:${d.style.getPropertyValue('--x')};--y:${parseFloat(d.style.getPropertyValue('--y')) + up}%;--f:${col}`; this.el.append(s); setTimeout(() => s.remove(), 950); }

  show(d) {
    const o = this.old; this.old = d; const boss = d.x.c, seen = new Set();
    for (const row of d.m.slice(0, 7)) {
      const [x, z, swing, strain, k, hp, id, down] = row; seen.add(id); const far = Math.min(...d.p.map((a) => Math.hypot(x - a[0], z - a[1]))), near = Math.max(0, Math.min(1, (13 - far) / 11)), big = k === boss;
      let e = this.m.get(id);
      if (!e) { const taken = [...this.m.values()].map((q) => q.spot), spot = big ? 0 : SPOTS.findIndex((_, i) => !taken.includes(i)); const el = this.make(`inn ${big ? 'boss' : 'enemy'}`, `bilder/h-${body(k)}.webp`, [50, 40, 1]); el.dataset.id = id; e = { el, spot: Math.max(0, spot), hp, swing: 0 }; this.m.set(id, e); if (this.look.coat && !big) el.classList.add('pels', `pels-${this.look.coat}`); setTimeout(() => el.classList.remove('inn'), 750); setTimeout(() => this.enters(el), 120); el.onclick = () => this.tap?.(id); }
      const [sx, row2] = SPOTS[e.spot], y = 47 - near * (big ? 20 : 13 + row2 * 5);
      this.put(e.el, [50 + (sx - 50) * (.45 + .55 * near), y, 3 + row2], this.unit * (big ? 1.5 : 1) * (.42 + .58 * near)); e.el.style.setProperty('--dx', `${(50 - sx) * .6}px`);
      for (const s of ['rask', 'lyser', 'kjempe', 'gull']) e.el.classList.toggle(s, strain === s); e.el.classList.toggle('svimmel', Boolean(down));
      if (hp < e.hp) { this.kick(e.el, 'au'); this.say(e.el, d.x.f?.[0] ? 'POW!' : 'HIT!', '#ffd06a'); }
      if (e.swing && !swing && o && d.h === o.h) { this.kick(e.el, 'hopp'); this.say(down ? e.el : this.ape, down ? 'SLIP!' : Math.random() < .5 ? 'BLOCK!' : 'MISSED!', '#fff2d4'); }
      e.el.classList.toggle('klar', Boolean(swing)); Object.assign(e, { hp, swing });
      const most = STATS[k]?.[1] ?? 2, left = Math.max(1, Math.round(most * hp / 100)), t = `${left}/${most}`; if (e.t !== t) { e.t = t; e.el.lastChild.innerHTML = most > 5 ? `<i class="maaler"><i style="transform:scaleX(${hp / 100})"></i></i>` : Array.from({ length: most }, (_, i) => `<span class="liv ${i < left ? '' : 'tom'}">${I.hjerte}</span>`).join(''); }
    }
    for (const [id, e] of this.m) if (!seen.has(id)) { this.m.delete(id); if (o && d.n > o.n) { this.say(e.el, 'DOWN!', '#b9e07d'); } e.el.classList.add('ut'); setTimeout(() => e.el.remove(), 620); }
    if (this.hp !== d.h) { if (o && d.h < o.h) { this.kick(this.ape, 'au'); this.say(this.ape, 'OUCH!', '#ff8a6a'); this.kick(this.el, 'rist', 400); } if (o && d.h > o.h) this.say(this.ape, '+1 life', '#b9e07d'); this.hp = d.h; this.ape.lastChild.innerHTML = Array.from({ length: Math.max(3, d.h) }, (_, i) => `<span class="liv ${i < d.h ? '' : 'tom'}">${I.hjerte}</span>`).join(''); }
    if (o && d.x.f?.[2] && !o.x.f?.[2]) this.shout('Ad break', 'Everybody waits');
    this.pack(d.p.length - 1); this.put(this.ape, APE, this.unit * .82); this.ape.classList.toggle('sterk', Boolean(d.x.f?.[0])); this.el.classList.toggle('sint', Boolean(d.x.f?.[1])); this.el.classList.toggle('reklame', Boolean(d.x.f?.[2]));
    const peel = d.j.length > 0; if (peel !== Boolean(this.peel)) { this.peel?.remove(); this.peel = null; if (peel) { this.peel = document.createElement('img'); this.peel.className = 'skall'; this.peel.src = 'bilder/skall.webp'; this.peel.alt = ''; this.el.append(this.peel); } }
  }
  // De andre apene på laget står ved siden av.
  pack(n) { this.mates ??= []; while (this.mates.length < Math.min(3, n)) this.mates.push(this.make(`venn v${this.mates.length}`, 'bilder/side-ape.webp', APE)); while (this.mates.length > Math.max(0, n)) this.mates.pop().remove(); this.mates.forEach((e, i) => this.put(e, [[22, 79, 7][i], 9, 8], this.unit * .62)); }
  shout(big, sub = '') { this.el.querySelectorAll('.rop').forEach((q) => q.remove()); const r = document.createElement('div'); r.className = 'rop'; r.append(Object.assign(document.createElement('b'), { textContent: big }), sub); this.el.append(r); setTimeout(() => r.remove(), 2400); }
  // Inngangen: det som skjer rundt monsteret når det kommer.
  enters(e) { const k = this.look.entrance, w = ENTRANCES.find((q) => q.k === k); if (!w || calm.matches) return; const col = { konfetti: ['#ff5a7a', '#ffd23f', '#4ad0ff', '#7be04a'], bananer: ['#ffd02e', '#ffe58a'], sno: ['#fff', '#dff4ff', '#b8e2ff'], gnister: ['#ffb02e', '#ff7a1c', '#fff0bd'] }[k]; for (let i = 0; i < 26; i++) { const p = document.createElement('i'), a = Math.random() * 6.3, r = 30 + Math.random() * 90; p.className = `bit ${k}`; p.style.cssText = `left:${e.style.getPropertyValue('--x')};bottom:calc(${e.style.getPropertyValue('--y')} + ${k === 'bananer' ? 150 : 50}px);--c1:${col[i % col.length]};--bx:${Math.cos(a) * r}px;--by:${k === 'bananer' ? 120 + Math.random() * 60 : Math.sin(a) * r * .8 - 40}px;animation-delay:${Math.random() * .35}s`; this.el.append(p); setTimeout(() => p.remove(), 1700); } }
  aim(on) { for (const e of this.m.values()) e.el.classList.toggle('maal', on); }
  at(x, y) { let best = null, d2 = 1e9; for (const [id, e] of this.m) { const r = e.el.firstChild.getBoundingClientRect(), d = Math.hypot(r.x + r.width / 2 - x, r.y + r.height / 2 - y); if (d < d2) [best, d2] = [id, d]; } return best; }
  clear() { for (const e of this.m.values()) e.el.remove(); this.m.clear(); this.old = null; this.hp = null; }
}
