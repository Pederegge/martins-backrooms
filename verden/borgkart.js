// Kartet i Build to survive: jungelen sett rett ovenfra, med alle plassene du kan bygge på. Du åpner det selv med A, eller F på skjerm, så ingenting spretter opp mens du går.
// Fanene er de tre slagene plasser: firkant på stien, runding for tårn og telt for bygninger. Du tar et kort og så en plass som lyser, eller omvendt.
// Bølgen starter med den store knappen. Det du har bygd, står på kartet som små figurer.
// Bildet er tatt av banen selv, uten trekronene. Banen er i borg.js, det man bygger i forsvar.js og stilen i tavlestil.js.
import * as THREE from 'three';
import { CORE, FIRST_SLOT, LANES } from './borg.js';
import { GEAR } from './borgliste.js';
import { FACES } from './borgskilt.js';
import { DRAW, emblem, scrap, star } from './kort.js';
import { ICE, LEAF, PALE, RED, SOFT, SUN, backdrop, button, chip, headline, mounted, panel, write } from './tavlestil.js';

const [WIDE, HIGH, LAND] = [1024, 976, 670]; // punkter: hele tavla, og høyden på kartet øverst
const [WEST, NORTH, DOT] = [106, 62, 1024 / 84]; // hjørnet av kartet i meter, og punkter per meter
const SIZE = [1, HIGH / WIDE];
const FRAME = 3.2;                    // rammen er laget for tavler på en vegg, så den lages så mye større og krympes
const [IN_VR, CLOSE, MINI] = [0.84, 0.36, 1.55]; // bredden i meter i brillene og på skjerm, der det er foran hendene, og så mye større enn på bildet figurene er
const TOP = 686;
const [TAB, DECK] = [50, { x: 16, y: TOP + 58, w: 736, h: 216, gap: 8, most: 236 }]; // høyden på fanene, og plassen til kortene under dem
const RIM = [768, 240];               // knappen og skrapjernet til høyre
const TABS = [['sti', 'TRAPS'], ['tårn', 'TOWERS'], ['leir', 'CAMP'], ['våpen', 'WEAPONS']];
const CALLED = { sti: 'square', tårn: 'circle', leir: 'tent' };
const GOALS = ['No coconut lost', 'Nobody knocked out', 'Use a combo'];
const [NEAR, OUT] = [0.035, 0.07];    // så nær må fingeren være, og så langt ut igjen før neste trykk
const SETTLE = 0.3;                   // sekunder før noe kan velges
const AWAY = 1.1;                     // går du så langt fra det, lukkes det
const spotAt = (x, z) => [(z - NORTH) * DOT, (WEST - x) * DOT];
const FLAT = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0)));
const UP = new THREE.Vector3(0, 1, 0);
const [v, w, q, r] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Quaternion(), new THREE.Quaternion()];
const ray = new THREE.Raycaster();
const level = new THREE.Plane();

const photo = new Image();

export class WarMap {
  constructor(chapter) {
    const { game, group, defence } = chapter;
    Object.assign(this, { chapter, game, defence, open: false, tab: 'tårn', pick: null, spot: null, sure: false, eyed: null, age: 0, wait: 0, ready: {}, targets: [] });
    if (!photo.src) photo.src = new URL('./bilder/borgkart-3.webp', import.meta.url).href;
    const { root: board, map, pen } = mounted(SIZE.map((n) => n * FRAME), [WIDE, HIGH], SUN);
    board.scale.setScalar(1 / FRAME);
    Object.assign(this, { root: new THREE.Group().add(board), map, pen });
    this.root.visible = false;
    this.ring = ring();
    this.dot = new THREE.Mesh(new THREE.CircleGeometry(0.007, 16), new THREE.MeshBasicMaterial({ color: '#ffffff', depthTest: false, transparent: true })); // der du sikter på skjermen
    this.dot.visible = false;
    this.dot.renderOrder = 5;
    this.root.add(this.ring, this.dot);
    group.add(this.root);
    // Er musa ikke låst til bildet, peker du med den.
    addEventListener('mousemove', this.moved = (e) => { this.at = { x: e.clientX, y: e.clientY }; });
    addEventListener('mousedown', this.hit = (e) => { if (this.open && e.button === 0 && !document.pointerLockElement) { this.moved(e); this.pressed = true; } });
  }

  show() {
    const { game } = this;
    Object.assign(this, { open: true, tab: this.chapter.showing ? 'sti' : this.tab === 'våpen' ? 'tårn' : this.tab, pick: null, spot: null, sure: false, age: 0, wait: 0, ready: {}, told: '' });
    this.place();
    if (game.note.visible) game.noteLeft = Math.min(game.noteLeft, 0.25); // teksten skal ikke dekke kartet
    game.sound?.once('knapp');
  }

  hide() { this.open = this.root.visible = false; this.spot = this.eyed = null; }

  // weapons: du står ved arbeidsbenken, så våpnene ligger framme med en gang.
  toggle(weapons = false) { if (this.open) this.hide(); else { this.show(); if (weapons) this.turnTo('våpen'); } }

  // En annen fane. Våpnene hører til benken.
  turnTo(tab) { Object.assign(this, { tab, pick: null, spot: tab === 'våpen' ? this.defence.slots.find((s) => s.bench) : null, wait: 0 }); }

  // Kortene som ligger framme: dem for plassen du har valgt, eller alle i fanen.
  get hand() { return this.defence.cards(this.spot ?? { shape: this.tab, kind: null }); }

  // I brillene ligger det skrått foran deg, i høyde med albuene. På skjermen fyller det bildet.
  place() {
    const { root, game: { head, forward, inVR, camera } } = this;
    this.from = head.clone();
    if (inVR) {
      v.set(forward.x, 0, forward.z).normalize();
      root.position.copy(head).addScaledVector(v, 0.52).y -= 0.36;
      root.scale.setScalar(IN_VR);
    } else {
      const tall = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const far = (0.57 * CLOSE * Math.max(SIZE[1], SIZE[0] / camera.aspect)) / tall;
      root.position.copy(head).addScaledVector(forward, far);
      root.scale.setScalar(CLOSE);
    }
    root.lookAt(head);
    root.updateMatrixWorld(true);
  }

  // Stedet på tavla i meter, fra punktene på bildet.
  local(x, y, out) { return out.set(x / WIDE - 0.5, SIZE[1] / 2 - y / WIDE, 0.004); }

  // --- Det du kan trykke på ---

  lay() {
    const { chapter, defence, hand } = this;
    const list = [];
    TABS.forEach(([tab], i) => { const w = (DECK.w - 24) / 4; list.push({ tab, x: DECK.x + i * (w + 8), y: TOP, w, h: TAB }); });
    const w = Math.min(DECK.most, (DECK.w - DECK.gap * (hand.length - 1)) / hand.length);
    hand.forEach((card, i) => list.push({ card, i, x: DECK.x + i * (w + DECK.gap), y: DECK.y, w, h: DECK.h }));
    if (chapter.state === 'pause') list.push({ start: true, x: RIM[0], y: TOP + 172, w: RIM[1], h: 102 });
    for (const s of defence.slots) { const [x, y] = spotAt(s.x, s.z); list.push({ slot: s, x: x - 40, y: y - 40, w: 80, h: 80 }); }
    this.targets = list;
  }

  // Det som er under et punkt på tavla. Plassene er runde, og den nærmeste vinner.
  under(x, y) {
    let best = null;
    for (const t of this.targets) {
      if (!t.slot) { if (x > t.x && x < t.x + t.w && y > t.y && y < t.y + t.h) return t; continue; }
      const off = Math.hypot(x - t.x - 40, y - t.y - 40);
      if (off < 46 && (!best || off < best.off)) best = { t, off };
    }
    return best?.t ?? null;
  }

  press(t) {
    const { chapter, defence, game, spot } = this;
    if (!t || this.age < SETTLE) return;
    this.told = '';
    this.wait = 0;
    const was = this.sure;
    this.sure = false;
    if (t.start) { chapter.start(); return; }
    if (t.tab) { this.turnTo(t.tab); game.sound?.once('knapp'); return; }
    if (t.slot) {
      const s = t.slot;
      if (this.pick && s.shape === this.tab && !s.kind) {
        const card = defence.cards(s).find((c) => c.key === this.pick);
        if (!card.can) this.told = card.price ? 'You need more scrap!' : card.note;
        else if (defence.buy(s, card)) this.pick = null;
        this.age = 0;
        return;
      }
      if (this.pick && !s.kind && !s.bench) { this.told = `That one goes on a ${CALLED[GEAR[this.pick].shape]}`; game.sound?.once('knapp'); return; }
      Object.assign(this, { spot: s === spot && !s.bench ? null : s, tab: s.bench ? 'våpen' : s.shape, pick: null });
      game.sound?.once('knapp');
      return;
    }
    // Å ta noe ned krever to trykk.
    if (t.card.key === 'ned' && !was) { this.sure = true; game.sound?.once('knapp'); return; }
    if (!t.card.can) { this.told = t.card.price ? 'You need more scrap!' : t.card.note; game.sound?.once('knapp'); return; }
    if (!spot) { this.pick = this.pick === t.card.key ? null : t.card.key; game.sound?.once('knapp'); return; }
    if (defence.buy(spot, t.card) && !spot.bench) this.spot = null;
    this.age = 0; // et raskt trykk til skal ikke treffe det som kommer etterpå
  }

  // Klikk på skjermen. Svarer ja når kartet tok det.
  click() { if (!this.open) return false; if (document.pointerLockElement) this.press(this.eyed); return true; }

  // --- Hvert bilde ---

  update(delta, hands) {
    if (!this.open) return;
    const { game, root } = this;
    this.age += delta;
    if (game.trip || this.chapter.over || Math.hypot(game.head.x - this.from.x, game.head.z - this.from.z) > AWAY || Math.abs(game.head.y - this.from.y) > 0.8) { this.hide(); return; }
    root.visible = true;
    if ((this.wait -= delta) <= 0) { this.wait = 0.2; this.lay(); this.write(); }
    this.eyed = null;
    if (game.inVR) this.touch(hands); else this.aim();
    if (!this.open) return;
    const t = this.eyed ?? (this.pick ? this.targets.find((o) => o.card?.key === this.pick) : this.spot && !this.spot.bench ? this.targets.find((o) => o.slot === this.spot) : null);
    this.ring.visible = Boolean(t);
    if (!t) return;
    this.local(t.x + t.w / 2, t.y + t.h / 2, this.ring.position);
    this.ring.scale.set(t.w / WIDE + 0.024, t.h / WIDE + 0.024, 1);
    this.ring.material.uniforms.uHalf.value.set(this.ring.scale.x / 2, this.ring.scale.y / 2);
    this.ring.material.uniforms.uRound.value = t.slot && !t.slot.path ? this.ring.scale.x / 2 : 0.03;
  }

  aim() {
    const { game, root, at } = this;
    const free = !document.pointerLockElement && at;
    const box = free ? game.renderer.domElement.getBoundingClientRect() : null;
    ray.setFromCamera(free ? { x: (2 * (at.x - box.left)) / box.width - 1, y: 1 - (2 * (at.y - box.top)) / box.height } : { x: 0, y: 0 }, game.camera);
    level.setFromNormalAndCoplanarPoint(w.set(0, 0, 1).applyQuaternion(root.quaternion), root.position);
    this.dot.visible = !free && Boolean(ray.ray.intersectPlane(level, v));
    if (free ? ray.ray.intersectPlane(level, v) : this.dot.visible) { root.worldToLocal(v); this.dot.position.set(v.x, v.y, 0.05); this.eyed = this.under((v.x + 0.5) * WIDE, (SIZE[1] / 2 - v.y) * WIDE); }
    if (this.pressed) this.press(this.eyed);
    this.pressed = false;
    game.digitsAt = performance.now();
    for (let i = 0; i < 5; i++) { const held = game.keys.has(`Digit${i + 1}`); if (held && this.ready[i]) this.press(this.targets.find((t) => t.i === i)); this.ready[i] = !held; }
  }

  touch(hands) {
    const { game, root } = this;
    let close = 0.22 / IN_VR;
    for (const [side, h] of Object.entries(hands)) {
      if (!h) continue;
      v.copy(h.position).addScaledVector(h.direction, 0.09);
      root.worldToLocal(v);
      const t = this.under((v.x + 0.5) * WIDE, (SIZE[1] / 2 - v.y) * WIDE);
      if (v.z > OUT) this.ready[side] = true;
      if (!t || v.z < -0.12) continue;
      if (v.z < close) { close = v.z; this.eyed = t; }
      if (v.z < NEAR && this.ready[side]) { this.ready[side] = false; game.shudder?.(0.8, 70, side); this.press(t); if (!this.open) return; }
    }
  }

  // Fiendene og apene, tegnet av forsvar.js sammen med det i jungelen. put er som der.
  minis(put) {
    if (!this.root.visible) return;
    const { root, chapter, game } = this;
    const size = (DOT / WIDE) * root.scale.x * MINI;
    const stand = (kind, x, z, turn, big = 1, tone = 2, up = 0) => {
      const [a, b] = spotAt(x, z);
      if (a < 8 || a > WIDE - 8 || b < 8 || b > LAND - 8) return;
      this.local(a, b, v).z += up;
      root.localToWorld(v);
      put(kind, v.x, v.y, v.z, q.copy(root.quaternion).multiply(FLAT).multiply(r.setFromAxisAngle(UP, turn)), size * big, tone);
    };
    for (const f of chapter.horde.foes) if (f.there) stand('knob', f.x, f.z, 0, 5, 2.4, 0.012);
    for (const { player: p } of chapter.net.pals) if (!p.away) stand('mark', p.x, p.z, chapter.time * 1.5, 1.3, 0.8, 0.012);
    stand('mark', game.head.x, game.head.z, chapter.time * 1.5, 1.7, 1.3, 0.012);
  }

  // --- Bildet ---

  write() {
    const { chapter, defence, spot, pen, hand, tab, pick } = this;
    const { counts } = chapter.warnings;
    const pause = chapter.state === 'pause';
    const seen = this.eyed?.card?.key ?? this.eyed?.slot?.seat ?? '';
    const now = [photo.complete, chapter.bananas, chapter.waves, chapter.state, chapter.lesson, chapter.health, spot && defence.slots.indexOf(spot), tab, pick, seen, this.sure, this.told, ...defence.slots.map((s) => `${s.kind}${s.level}${s.end}`), JSON.stringify(counts), chapter.rich, chapter.stars, chapter.goals.join(), JSON.stringify(spot?.bench ? hand : 0)].join();
    if (now === this.drawn) return;
    this.drawn = now;
    backdrop(pen, WIDE, HIGH, SUN);
    if (photo.complete && photo.naturalWidth) pen.drawImage(photo, 0, 0, WIDE, LAND);
    const dusk = pen.createRadialGradient(WIDE / 2, LAND * 0.62, 220, WIDE / 2, LAND * 0.6, 660);
    dusk.addColorStop(0, 'rgba(4, 12, 20, .1)');
    dusk.addColorStop(1, 'rgba(4, 12, 20, .5)');
    pen.fillStyle = dusk;
    pen.fillRect(0, 0, WIDE, LAND);
    LANES.forEach((lane, n) => this.path(lane, Boolean(pause ? counts?.[n] : chapter.horde.lanes.includes(n))));
    this.reach();
    this.nest();
    for (const s of defence.slots) this.plate(s);
    if (counts && pause) LANES.forEach((lane, n) => { if (counts[n]) this.threat(lane, counts[n]); });
    this.goals();
    pen.fillStyle = SUN;
    pen.globalAlpha = 0.6;
    pen.fillRect(0, LAND, WIDE, 3);
    pen.globalAlpha = 1;
    for (const t of this.targets) { if (t.tab) this.flap(t); else if (t.card) this.card(t.card, t); }
    // Til høyre: pungen og knappen som starter bølgen.
    const [x, wide] = RIM;
    panel(pen, x, TOP, wide, 92);
    scrap(pen, x + 48, TOP + 46, 28);
    write(pen, String(chapter.bananas), x + 92, TOP + 38, 46, PALE, { weight: 900, room: wide - 105 });
    write(pen, 'SCRAP', x + 93, TOP + 72, 22, SOFT, { weight: 800 });
    const touch = chapter.game.inVR ? 'Touch' : 'Click';
    const words = this.told || (pick ? `${touch} a glowing ${CALLED[tab]}` : chapter.showing && !spot ? `${touch} the glowing square` : spot?.bench ? '' : spot ? spot.kind ? '' : `Pick a card for this ${CALLED[spot.shape]}` : `${touch} a card, then a ${CALLED[tab]}`);
    if (words) chip(pen, words, 200, LAND - 184, 27, this.told ? RED : pick || chapter.showing ? LEAF : SUN);
    const many = `WAVE ${chapter.waves + 1}${chapter.limit ? ` OF ${chapter.limit}` : ''}`;
    if (pause) { write(pen, many, x + wide / 2, TOP + 134, 34, PALE, { align: 'center', weight: 900, room: wide }); button(pen, 'START', x, TOP + 172, wide, 102, { mark: false }); }
    else { headline(pen, many, x + wide / 2, TOP + 180, 44, RED, { room: wide }); write(pen, 'They are coming!', x + wide / 2, TOP + 228, 26, SOFT, { align: 'center', room: wide }); }
    this.map.needsUpdate = true;
  }

  // Det du kan få tre stjerner for i bølgen, og alle du har.
  goals() {
    const { pen, chapter } = this;
    const [x, y] = [14, LAND - 158];
    pen.fillStyle = 'rgba(6, 14, 22, .82)';
    pen.beginPath(); pen.roundRect(x, y, 268, 144, 16); pen.fill();
    panel(pen, x, y, 268, 144, { edge: 2 });
    const done = chapter.state === 'pause' ? chapter.graded : chapter.goals;
    star(pen, x + 30, y + 26, 14, true);
    write(pen, `${chapter.stars}`, x + 54, y + 28, 30, PALE, { weight: 900 });
    write(pen, done && chapter.state === 'pause' ? 'last wave' : 'every wave', x + 252, y + 28, 20, SOFT, { align: 'right' });
    GOALS.forEach((words, i) => { const got = Boolean(done?.[i]); star(pen, x + 30, y + 60 + i * 30, 9.5, got, got ? SUN : SOFT); write(pen, words, x + 54, y + 61 + i * 30, 22, got ? PALE : SOFT, { room: 205 }); });
  }

  // Ringen som viser hvor langt et tårn rekker: det som står der, eller det kortet du ser på.
  reach() {
    const { pen, defence, spot, eyed, pick, tab } = this;
    const s = [eyed?.slot, spot].find((o) => o && !o.bench && o.shape === 'tårn');
    if (!s) return;
    const kind = s.kind ?? (eyed?.card && GEAR[eyed.card.key] ? eyed.card.key : tab === 'tårn' ? pick : null);
    const far = kind ? defence.far(s, kind) : 0;
    if (!far) return;
    const [x, y] = spotAt(s.x, s.z);
    pen.save();
    pen.beginPath(); pen.rect(0, 0, WIDE, LAND); pen.clip();
    pen.beginPath(); pen.arc(x, y, far * DOT, 0, 6.3);
    Object.assign(pen, { fillStyle: 'rgba(125, 255, 184, .13)', strokeStyle: LEAF, lineWidth: 4 });
    pen.setLineDash([16, 11]);
    pen.fill(); pen.stroke();
    pen.restore();
  }

  // Omrisset som sier hva som kan stå der: firkant, runding eller telt.
  outline(shape, x, y, r) {
    const { pen } = this;
    pen.beginPath();
    if (shape === 'sti') pen.roundRect(x - r * 0.92, y - r * 0.92, r * 1.84, r * 1.84, r * 0.34);
    else if (shape === 'leir') { pen.moveTo(x, y - r * 1.12); pen.lineTo(x + r * 1.16, y + r * 0.86); pen.lineTo(x - r * 1.16, y + r * 0.86); pen.closePath(); }
    else pen.arc(x, y, r, 0, 6.3);
  }

  // En fane, med formen på plassene den gjelder.
  flap({ tab, x, y, w, h }) {
    const { pen } = this;
    const on = tab === this.tab;
    const tone = on ? SUN : tab === 'våpen' && this.chapter.rich ? LEAF : SOFT;
    panel(pen, x, y, w, h, { tone, lit: on, edge: on ? 4 : 2 });
    Object.assign(pen, { strokeStyle: tone, fillStyle: tone, lineWidth: 4, lineJoin: 'round' });
    if (tab === 'våpen') { pen.save(); pen.translate(x + 24, y + h / 2); pen.scale(0.24, 0.24); pen.lineCap = 'round'; DRAW.sword(pen); pen.restore(); }
    else { this.outline(tab, x + 26, y + h / 2, 11); pen.stroke(); }
    write(pen, TABS.find(([k]) => k === tab)[1], x + 48, y + h / 2 + 2, 24, on ? PALE : tone, { weight: 900, room: w - 56 });
  }

  // Stien, og piler inn mot nøttene når det kommer noen på den.
  path(lane, on) {
    const { pen } = this;
    pen.save();
    Object.assign(pen, { lineCap: 'round', lineJoin: 'round', lineWidth: 24, strokeStyle: on ? 'rgba(255, 90, 40, .34)' : 'rgba(4, 12, 20, .3)' });
    pen.beginPath();
    for (const p of lane.points) pen.lineTo(...spotAt(...p));
    pen.stroke();
    if (on) for (let s = 3; s < lane.long - 1; s += 2.2) {
      const { x, z, dx, dz } = lane.at(s);
      const [a, b] = spotAt(x, z);
      pen.save();
      pen.translate(a, b);
      pen.rotate(Math.atan2(dx, -dz)); // innover langs stien
      Object.assign(pen, { strokeStyle: '#ffb08a', lineWidth: 5 });
      pen.beginPath(); pen.moveTo(-6, -8); pen.lineTo(4, 0); pen.lineTo(-6, 8); pen.stroke();
      pen.restore();
    }
    pen.restore();
  }

  nest() {
    const { pen, chapter } = this;
    const [x, y] = spotAt(CORE.x, CORE.z);
    const glow = pen.createRadialGradient(x, y, 4, x, y, 60);
    glow.addColorStop(0, 'rgba(255, 214, 90, .95)');
    glow.addColorStop(1, 'rgba(255, 190, 60, 0)');
    pen.fillStyle = glow;
    pen.fillRect(x - 60, y - 60, 120, 120);
    pen.fillStyle = '#6b3f1f';
    pen.beginPath(); pen.arc(x, y, 24, 0, 6.3); pen.fill();
    for (let i = 0; i < 5; i++) { const a = i * 1.257; pen.fillStyle = '#ffd04a'; pen.beginPath(); pen.arc(x + 11 * Math.cos(a), y + 11 * Math.sin(a), 8.5, 0, 6.3); pen.fill(); }
    chip(pen, `${chapter.nuts}`, x, y + 44, 24, PALE);
  }

  // En plass. Formen sier hva som passer der, et pluss betyr at den er tom, og bare de du kan bruke nå, lyser.
  plate(s) {
    const { pen, chapter, spot, tab, pick } = this;
    const [x, y] = spotAt(s.x, s.z);
    const first = chapter.showing && s === this.defence.slots[FIRST_SLOT];
    const fits = s.bench ? tab === 'våpen' : s.shape === tab && !(pick && s.kind);
    const glows = first || s === spot || (fits && Boolean(pick));
    const tone = s === spot ? PALE : first || (fits && pick) ? LEAF : s.bench ? ICE : fits ? SUN : SOFT;
    pen.save();
    pen.globalAlpha = chapter.showing && !first ? 0.35 : fits || s === spot || s.kind || s.bench ? 1 : pick ? 0.28 : 0.6;
    // En høyde har en ekstra ring.
    if (s.high) { pen.beginPath(); pen.arc(x, y, 36, 0, 6.3); Object.assign(pen, { strokeStyle: tone, lineWidth: 3 }); pen.setLineDash([9, 6]); pen.stroke(); pen.setLineDash([]); }
    this.outline(s.bench ? 'tårn' : s.shape, x, y, 27);
    Object.assign(pen, { lineJoin: 'round', fillStyle: s.kind ? '#0b2433' : 'rgba(6, 18, 27, .84)', strokeStyle: tone, lineWidth: glows ? 7 : fits ? 5 : 3, shadowColor: tone, shadowBlur: glows ? 34 : fits ? 14 : 0 });
    pen.fill();
    pen.stroke();
    pen.shadowBlur = 0;
    pen.translate(x, y + (s.yard ? 5 : 0));
    pen.fillStyle = pen.strokeStyle = tone;
    if (s.bench) { pen.scale(0.34, 0.34); pen.lineCap = 'round'; DRAW.sword(pen); }
    else if (!s.kind) { pen.fillRect(-10, -3, 20, 6); pen.fillRect(-3, -10, 6, 20); }
    else { pen.save(); pen.globalAlpha = 1; if (s.kind === 'wall' && s.health <= 0) pen.globalAlpha = 0.35; pen.translate(0, s.yard ? 1 : 0); pen.scale(s.yard ? 0.25 : 0.33, s.yard ? 0.25 : 0.33); Object.assign(pen, { fillStyle: PALE, strokeStyle: PALE, lineCap: 'round' }); DRAW[s.kind](pen); pen.restore(); } // det som står der, som på kortet
    if (s.kind && !s.yard) for (let i = 0; i < s.level; i++) { pen.beginPath(); pen.arc((i - (s.level - 1) / 2) * 13, 37, 5, 0, 6.3); pen.fill(); } // en prikk for hvert nivå
    pen.restore();
    if (s.high && fits && !s.kind) chip(pen, 'HIGH: 2 paths', x, y - 54, 20, tone);
  }

  // Hvem som kommer, ved hula de kommer fra.
  threat(lane, list) {
    const { pen } = this;
    const kinds = Object.keys(FACES).filter((k) => list[k]);
    const wide = kinds.length * 66 + 16;
    const [a, b] = spotAt(...lane.points.at(-1));
    const x = Math.min(WIDE - wide - 12, Math.max(12, a - wide / 2 + (b < 90 ? wide / 2 + 60 : 0)));
    const y = b < 90 ? 14 : Math.max(14, b - 178);
    pen.fillStyle = 'rgba(6, 14, 22, .82)';
    pen.beginPath(); pen.roundRect(x, y, wide, 90, 16); pen.fill();
    panel(pen, x, y, wide, 90, { tone: RED, edge: 3 });
    kinds.forEach((k, i) => {
      const c = x + 8 + 66 * (i + 0.5);
      pen.save();
      pen.translate(c, y + 36);
      pen.scale(0.56, 0.56);
      FACES[k](pen);
      pen.restore();
      write(pen, `x${list[k]}`, c, y + 73, 26, PALE, { align: 'center', weight: 900 });
    });
  }

  card(c, { x, y, w, h }) {
    const { pen, chapter } = this;
    const step = c.level !== undefined; // et våpen viser hvor langt du er kommet
    const down = c.key === 'ned';
    const mine = this.pick === c.key;
    const tone = mine ? LEAF : !c.can ? SOFT : down ? RED : SUN;
    const wide = w > 180;
    const [mid, room] = [x + w / 2, w - 16];
    panel(pen, x, y, w, h, { tone, lit: c.can, edge: mine ? 6 : 3 });
    write(pen, down && this.sure ? 'SURE?' : c.name, mid, y + 28, wide ? 31 : 25, c.can ? PALE : SOFT, { align: 'center', weight: 900, room });
    emblem(pen, c.art, mid, y + 82, wide ? 0.66 : 0.58, tone);
    write(pen, down && this.sure ? chapter.game.inVR ? 'Touch again' : 'Click again' : c.note, mid, y + 137, wide ? 24 : 21, c.can ? PALE : SOFT, { align: 'center', room });
    if (c.good && !c.shut) write(pen, c.good, mid, y + 161, wide ? 20 : 18, LEAF, { align: 'center', room });
    if (step) for (let i = 0; i < c.most; i++) { pen.beginPath(); pen.arc(x + 24, y + 54 + i * 18, 6, 0, 6.3); pen.fillStyle = pen.strokeStyle = i < c.level ? LEAF : SOFT; pen.lineWidth = 3; if (i < c.level) pen.fill(); else pen.stroke(); }
    if (!c.price) return;
    scrap(pen, mid - 26, y + 190, 15);
    write(pen, String(c.price), mid + 2, y + 192, 32, c.can ? SUN : RED, { weight: 900 });
  }

  dispose() {
    removeEventListener('mousemove', this.moved);
    removeEventListener('mousedown', this.hit);
    this.root.removeFromParent();
    this.root.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
    this.map.dispose();
  }
}

// Lyset rundt det du peker på.
function ring() {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    uniforms: { uHalf: { value: new THREE.Vector2(1, 1) }, uRound: { value: 0.03 } }, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec2 uHalf; uniform float uRound; varying vec2 vUv; void main() {
      vec2 p = abs(vUv - 0.5) * 2.0 * uHalf - uHalf + uRound;
      float d = length(max(p, 0.0)) + min(max(p.x, p.y), 0.0) - uRound;
      float line = smoothstep(-0.009, -0.007, d) * smoothstep(0.0, -0.002, d);
      gl_FragColor = vec4(1.0, 1.0, 0.92, max(line, step(d, 0.0) * 0.14)); }`,
  }));
  mesh.visible = false;
  return mesh;
}
