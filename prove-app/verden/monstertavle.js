// Skjermen i startrommet der alle velger monster før runden. Du ser hva de andre velger mens de gjør det.
// Øverst står alle som er med, og under dem monstrene. Mellom omgangene viser den hvem som vant.
// Det du trykker på, går ut som onPress('velg', slag) eller onPress('klar'). Skjermen bestemmer ingenting selv.
import * as THREE from 'three';
import { METAL, bar, lights } from './lysramme.js';
import { met, onChange, paint } from './figurer.js';
import { ORDER, goal, unlocked } from './monsterrekke.js';
import { nameOf } from './slagene.js';
import { ICE, LEAF, PALE, RED, SOFT, SUN, backdrop, button, chip, headline, mounted, panel, write } from './tavlestil.js';

const [W, H] = [1200, 880];           // punkter
const [WIDE, HIGH] = [1.23, 0.9];      // meter
const [EDGE, TILE, GRID] = [46, 123, 328]; // kanten, en rute, og hvor rutene begynner
const [ACROSS, ROWS] = [9, 3];
const GOAL = { y: 702, h: 62 };        // stripen med det neste monsteret
const READY = { x: 340, y: 772, w: 520, h: 84 };
const [TOUCH, BACK] = [0.045, 0.1];   // så nær må fingeren være for å trykke, og så langt vekk før den kan trykke igjen
const RISES = 0.5;                    // sekunder den bruker på å komme opp og forsvinne
const EMBER = '#ff9a4a';                // fargen på lyset i tavla
const CLOCK = 104;                     // bredden på klokka i hjørnet, i punkter
export const COLOURS = ['#ffd84a', '#5fd0ff', '#ff8a5c', '#8dff7a', '#ff7fd0', '#c9a2ff'];

const canvasOf = (w, h) => {
  const canvas = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return [map, canvas.getContext('2d')];
};

export class MonsterBoard {
  constructor(game, group, { x, z }, onPress) {
    Object.assign(this, { game, onPress, fresh: null, up: 0, want: 0, ready: {}, stamp: '', at: { x, z }, time: 0 });
    const { root, map, pen } = mounted([WIDE, HIGH], [W, H], EMBER);
    root.position.z = 0.03;
    root.children[0].material.uniforms.uTint.value.multiplyScalar(0.3); // rommet er lyst, og fullt skjær ble hvitt
    this.root = new THREE.Group();
    this.root.position.set(x, 1.3, z);
    Object.assign(this, { map, pen });
    [this.clockMap, this.clockPen] = canvasOf(128, 128);
    const clock = (CLOCK / W) * WIDE;
    this.count = new THREE.Mesh(new THREE.PlaneGeometry(clock, clock), new THREE.MeshBasicMaterial({ map: this.clockMap, transparent: true }));
    this.count.position.set(WIDE / 2 - clock / 2 - 0.016, HIGH / 2 - clock / 2 + 0.008, 0.034);
    // Ringen rundt det du er i ferd med å trykke på.
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.47, 0.5, 4, 1, Math.PI / 4), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 }));
    this.ring.position.z = 0.036;
    const legs = [-1, 1].flatMap((m) => [bar(0.05, 1.5, 0.05, m * (WIDE / 2 - 0.18), -0.9, -0.03, METAL), bar(0.09, 0.03, 0.5, m * (WIDE / 2 - 0.18), -1.285, 0, METAL), bar(0.012, 0.6, 0.01, m * (WIDE / 2 - 0.18), -0.85, 0, EMBER)]);
    this.root.add(root, this.count, this.ring, lights(legs));
    this.root.visible = false;
    group.add(this.root);
    this.click = (e) => { if (e.button !== 0) return; this.clicked = true; this.from = !game.inVR && e.isTrusted && !document.pointerLockElement ? e : null; }; // er musa fri, gjelder stedet den er
    addEventListener('mousedown', this.click);
    this.off = onChange(() => { this.stamp = ''; });
  }

  // Skjermen kommer opp i høyde med øynene dine.
  show(on) {
    if (on && !this.want) { this.high = THREE.MathUtils.clamp(this.game.head.y - 0.12, 0.85, 1.5); this.stamp = ''; }
    this.want = on ? 1 : 0;
    this.clicked = false;
  }

  get open() { return this.want === 1 && this.up > 0.9; }

  // Hva som er på dette stedet på skjermen: et slag, 'klar' eller ingenting.
  spot(x, y) {
    const [px, py] = [(x / WIDE + 0.5) * W, (0.5 - y / HIGH) * H];
    if (px > READY.x - 20 && px < READY.x + READY.w + 20 && py > READY.y - 8 && py < H) return { klar: true, x: READY.x, y: READY.y, w: READY.w, h: READY.h };
    const [c, r] = [Math.floor((px - EDGE) / TILE), Math.floor((py - GRID) / TILE)];
    if (this.mode === 'slutt' || c < 0 || r < 0 || c >= ACROSS || r >= ROWS) return null;
    const kind = ORDER[r * ACROSS + c]?.[0];
    return kind ? { kind, x: EDGE + c * TILE + 4, y: GRID + r * TILE + 4, w: TILE - 8, h: TILE - 8 } : null;
  }

  // Stedet i verden der dette monsteret er på skjermen, så apene kan peke på det.
  placeOf(kind) {
    const i = Math.max(0, ORDER.findIndex(([k]) => k === kind));
    return new THREE.Vector3(((EDGE + (i % ACROSS + 0.5) * TILE) / W - 0.5) * WIDE, (0.5 - (GRID + (Math.floor(i / ACROSS) + 0.5) * TILE) / H) * HIGH, 0).applyQuaternion(this.root.quaternion).add(this.root.position);
  }

  // hunt er reglene, og me navnet ditt der.
  update(delta, hunt, me) {
    this.time += delta;
    this.up = THREE.MathUtils.clamp(this.up + (this.want ? delta : -delta) / RISES, 0, 1);
    const { root, up } = this;
    root.visible = up > 0;
    if (!root.visible) { this.clicked = false; return; }
    const k = up * up * (3 - 2 * up);
    root.position.y = this.high - 2.1 * (1 - k); // den kommer opp av gulvet
    this.turn(delta);
    this.mode = hunt.state === 'slutt' ? 'slutt' : 'velger';
    this.draw(hunt, me);
    const left = Math.max(0, Math.ceil(hunt.wait));
    if (left !== this.left) { this.left = left; this.tick(left); }
    this.point();
    this.clicked = false;
  }

  // Har du gått forbi den, snur den seg etter deg. Er du tett på, står den stille, så du kan trykke.
  turn(delta) {
    const { root, game: { head } } = this;
    const [dx, dz] = [head.x - root.position.x, head.z - root.position.z];
    if (Math.hypot(dx, dz) > 0.5) {
      const off = Math.atan2(dx, dz) - root.rotation.y;
      const turn = Math.atan2(Math.sin(off), Math.cos(off));
      if (Math.abs(turn) > 0.6) this.turning = true;
      if (Math.abs(turn) < 0.03) this.turning = false;
      if (this.turning) root.rotation.y += turn * Math.min(1, delta * 5);
    }
    root.updateMatrixWorld(true);
  }

  point() {
    const { game, ring, root } = this;
    const flat = root.quaternion.clone().invert();
    let over = null;
    let pressed = false;
    if (this.open) {
      if (game.inVR) {
        for (const [side, h] of Object.entries(game.hands())) {
          const tip = h.position.clone().addScaledVector(h.direction, 0.09).sub(root.position).applyQuaternion(flat);
          const palm = h.position.clone().sub(root.position).applyQuaternion(flat);
          const z = Math.min(tip.z, palm.z) - 0.03;
          const near = tip.z < palm.z ? tip : palm;
          if (z > BACK) this.ready[side] = true;
          const spot = z < 0.3 && z > -0.25 ? this.spot(near.x, near.y) : null;
          if (!spot) continue;
          if (!over || z < TOUCH) over = spot;
          if (z < TOUCH && this.ready[side]) { this.ready[side] = false; pressed = true; game.shudder?.(0.5, 45, side); break; }
        }
      } else {
        const eye = game.head.clone().sub(root.position).applyQuaternion(flat);
        const e = this.clicked ? this.from : null;
        const way = (e ? new THREE.Vector3((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2, 0.5).unproject(game.camera).sub(game.head).normalize() : game.forward.clone()).applyQuaternion(flat);
        const far = (0.03 - eye.z) / way.z;
        if (far > 0 && far < 4 && eye.z > 0) over = this.spot(eye.x + far * way.x, eye.y + far * way.y);
        pressed = Boolean(over && this.clicked);
      }
    }
    ring.visible = Boolean(over);
    if (!over) return;
    ring.position.x = ((over.x + over.w / 2) / W - 0.5) * WIDE;
    ring.position.y = (0.5 - (over.y + over.h / 2) / H) * HIGH;
    const s = Math.SQRT2 * (1.03 + 0.02 * Math.sin(this.time * 6));
    ring.scale.set((over.w / W) * WIDE * s, (over.h / H) * HIGH * s, 1);
    if (pressed) this.onPress(over.klar ? 'klar' : 'velg', over.kind);
  }

  tick(n) {
    const { clockPen: pen } = this;
    pen.clearRect(0, 0, 128, 128);
    pen.beginPath();
    pen.arc(64, 64, 56, 0, 7);
    Object.assign(pen, { fillStyle: 'rgba(4, 10, 16, .85)', strokeStyle: n < 5 ? RED : ICE, lineWidth: 7 });
    pen.fill();
    pen.stroke();
    write(pen, String(n), 64, 68, 66, n < 5 ? RED : PALE, { align: 'center', weight: 900 });
    this.clockMap.needsUpdate = true;
  }

  // Tegnes bare når noe er nytt.
  draw(hunt, me) {
    const all = hunt.all;
    const stamp = [this.mode, goal()?.done, hunt.round, ...all.map((p) => `${p.id}${p.kind}${p.ready}${p.monster}${this.mode === 'slutt' ? p.score : ''}`)].join('|');
    if (stamp === this.stamp) return;
    this.stamp = stamp;
    const { pen } = this;
    backdrop(pen, W, H, EMBER);
    if (this.mode === 'slutt') this.winners(hunt.table, me, all); else this.choices(hunt, me, all);
    this.map.needsUpdate = true;
  }

  choices(hunt, me, all) {
    const { pen } = this;
    const mine = hunt.get(me);
    const [who] = hunt.monsters.filter((p) => p !== mine);
    const [title, colour] = mine?.monster ? [who ? `YOU AND ${who.name.toUpperCase()} ARE MONSTERS` : 'YOU ARE THE MONSTER', EMBER] : [hunt.monsters.length > 1 ? `HIDE FROM ${hunt.monsters.map((p) => p.name.toUpperCase()).join(' AND ')}` : `HIDE FROM ${who?.name.toUpperCase()}`, LEAF];
    headline(pen, title, EDGE, 48, 58, colour, { align: 'left', room: W - 2 * EDGE - CLOCK });
    const wide = (W - 2 * EDGE) / Math.max(6, all.length);
    all.forEach((p, i) => {
      const [x, y, w, h] = [EDGE + i * wide + 5, 88, wide - 10, 232];
      const colour = COLOURS[i % COLOURS.length];
      panel(pen, x, y, w, h, { tone: p.id === me ? PALE : p.monster ? EMBER : p.ready ? colour : ICE, lit: p.id === me || p.monster || p.ready, edge: p.id === me ? 6 : p.monster || p.ready ? 4 : 2 });
      write(pen, p.name.toUpperCase(), x + w / 2, y + 24, 28, colour, { align: 'center', weight: 800, room: w - 14 });
      if (p.kind) paint(pen, p.kind, x + w / 2 - 66, y + 42, 132, { open: true });
      else write(pen, '?', x + w / 2, y + 108, 90, SOFT, { align: 'center', weight: 800 });
      chip(pen, p.monster ? 'MONSTER' : 'HIDES', x + w / 2, y + 204, 23, p.monster ? EMBER : LEAF, { room: w - 16 });
      if (p.ready) this.check(x + w - 30, y + 58, colour);
    });
    const next = goal();
    ORDER.forEach(([kind], i) => {
      const [x, y, s] = [EDGE + (i % ACROSS) * TILE + 4, GRID + Math.floor(i / ACROSS) * TILE + 4, TILE - 8];
      const who = all.filter((p) => p.kind === kind);
      const own = mine?.kind === kind;
      const wanted = next?.kind === kind || next?.as === kind; // det neste, og det du må være for å få det
      const lit = own || who.length > 0 || wanted;
      panel(pen, x, y, s, s, { tone: own ? PALE : who.length ? COLOURS[all.indexOf(who[0]) % COLOURS.length] : wanted ? SUN : ICE, lit, round: 14, edge: own ? 6 : lit ? 5 : 2 });
      paint(pen, kind, x + 5, y + 5, s - 10, { open: met(kind) });
      if (next?.kind === kind || this.fresh === kind) this.tag(this.fresh === kind ? 'NEW' : 'NEXT', x + s / 2, y + 14);
      who.forEach((p, n) => { pen.beginPath(); pen.fillStyle = COLOURS[all.indexOf(p) % COLOURS.length]; pen.arc(x + 16 + n * 24, y + s - 16, 10, 0, 7); pen.fill(); });
    });
    this.next(next);
    const { x, y, w, h } = READY;
    if (mine?.kind && !mine.ready) { button(pen, 'READY!', x, y, w, h, { mark: false }); return; }
    panel(pen, x, y, w, h, { round: h * 0.28 });
    write(pen, mine?.ready ? 'WAITING FOR THE OTHERS' : 'PICK ONE', W / 2, y + h / 2 + 2, mine?.ready ? 36 : 44, SOFT, { align: 'center', room: w - 40 });
  }

  tag(words, x, y) {
    const { pen } = this;
    pen.beginPath();
    pen.roundRect(x - 38, y - 13, 76, 26, 13);
    pen.fillStyle = SUN;
    pen.fill();
    write(pen, words, x, y + 1, 20, '#1a1406', { align: 'center', weight: 800 });
  }

  // Stripen under monstrene: hvem som er den neste, hva som skal til, og hvor langt du er kommet.
  next(goal) {
    const { pen } = this;
    const { y, h } = GOAL;
    const middle = y + h / 2 + 1;
    panel(pen, EDGE, y, W - 2 * EDGE, h, { tone: SUN, lit: true, edge: 3 });
    if (!goal) { write(pen, `ALL ${unlocked()} MONSTERS UNLOCKED!`, W / 2, middle, 34, SUN, { align: 'center', weight: 800 }); return; }
    paint(pen, goal.kind, EDGE + 8, y + 5, h - 10, { open: false });
    write(pen, goal.name, EDGE + 76, middle, 32, SUN, { weight: 800, room: 240 });
    write(pen, `${goal.words}${goal.as ? ` as ${nameOf(goal.as)}` : ''}`.toUpperCase(), EDGE + 332, middle, 28, PALE, { weight: 700, room: 610 });
    write(pen, `${goal.done}/${goal.need}`, W - EDGE - 20, middle, 40, SUN, { align: 'right', weight: 800 });
  }

  winners(table, me, all) {
    const { pen } = this;
    const [first] = table;
    headline(pen, first.id === me ? 'YOU WIN!' : `${first.name.toUpperCase()} WINS!`, EDGE, 60, 80, first.id === me ? LEAF : SUN, { align: 'left', room: W - 2 * EDGE - CLOCK });
    table.forEach((p, i) => {
      const y = 116 + i * 106;
      panel(pen, EDGE, y, W - 2 * EDGE, 96, { tone: p.id === me ? LEAF : i ? ICE : SUN, lit: p.id === me || !i, edge: i && p.id !== me ? 2 : 5 });
      write(pen, String(i + 1), EDGE + 44, y + 50, 48, i ? SOFT : SUN, { align: 'center', weight: 800 });
      if (p.kind) paint(pen, p.kind, EDGE + 86, y + 3, 90, { open: true });
      write(pen, p.name.toUpperCase(), EDGE + 200, y + 50, 44, COLOURS[all.indexOf(p) % COLOURS.length], { weight: 800, room: 360 - EDGE });
      write(pen, `${p.got} CAUGHT`, 760, y + 50, 32, SOFT, { align: 'right' });
      write(pen, String(p.score), W - EDGE - 34, y + 50, 58, PALE, { align: 'right', weight: 800 });
    });
    button(pen, 'PLAY AGAIN', READY.x, READY.y, READY.w, READY.h, { mark: false });
  }

  check(x, y, colour) {
    const { pen } = this;
    pen.beginPath();
    pen.fillStyle = colour;
    pen.arc(x, y, 20, 0, 7);
    pen.fill();
    pen.strokeStyle = '#08110d';
    pen.lineWidth = 6;
    pen.beginPath();
    pen.moveTo(x - 9, y + 1);
    pen.lineTo(x - 2, y + 9);
    pen.lineTo(x + 10, y - 8);
    pen.stroke();
  }

  dispose() {
    removeEventListener('mousedown', this.click);
    this.off();
    this.map.dispose();
    this.clockMap.dispose();
    this.root.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
    this.root.removeFromParent();
  }
}

// Bildet av monsteret en spiller har valgt, over hodet på den mens alle velger.
export class Badge {
  constructor(group) {
    [this.map, this.pen] = canvasOf(160, 160);
    this.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.map, transparent: true, depthWrite: false }));
    this.sprite.visible = false;
    this.size = 0;
    group.add(this.sprite);
  }

  set(kind, colour) {
    if (this.kind === kind && this.drawn) return;
    const { pen } = this;
    pen.clearRect(0, 0, 160, 160);
    pen.beginPath();
    pen.arc(80, 80, 74, 0, 7);
    pen.fillStyle = 'rgba(10, 14, 12, .82)';
    pen.fill();
    pen.lineWidth = 7;
    pen.strokeStyle = colour;
    pen.stroke();
    this.drawn = paint(pen, kind, 16, 16, 128, { open: true });
    this.map.needsUpdate = true;
    if (this.kind !== kind) this.size = 0; // den spretter fram når noe nytt er valgt
    this.kind = kind;
  }

  update(delta, at, on) {
    this.size += ((on && this.kind ? 1 : 0) - this.size) * Math.min(1, delta * 9);
    this.sprite.visible = this.size > 0.03;
    if (!this.sprite.visible) return;
    this.sprite.position.set(at.x, at.y, at.z);
    this.sprite.scale.setScalar(0.27 * this.size);
  }

  dispose() { this.map.dispose(); this.sprite.material.dispose(); this.sprite.removeFromParent(); }
}
