// Kartet i Build to survive: jungelen sett rett ovenfra, med alle plassene du kan bygge på. Du åpner det selv med A, eller F på skjerm, så ingenting spretter opp mens du går.
// Du velger en plass, så et kort, og starter bølgen med den store knappen. Det du har bygd, står på kartet som små figurer.
// Bildet er tatt av banen selv, uten trekronene. Banen er i borg.js, det man bygger i forsvar.js og stilen i tavlestil.js.
import * as THREE from 'three';
import { CORE, FIRST_SLOT, LANES } from './borg.js';
import { FACES } from './borgskilt.js';
import { DRAW, banana, emblem } from './kort.js';
import { ICE, LEAF, PALE, RED, SOFT, SUN, backdrop, button, chip, headline, mounted, panel, write } from './tavlestil.js';

const [WIDE, HIGH, LAND] = [1024, 928, 670]; // punkter: hele tavla, og høyden på kartet øverst
const [WEST, NORTH, DOT] = [106, 62, 1024 / 84]; // hjørnet av kartet i meter, og punkter per meter
const SIZE = [1, HIGH / WIDE];
const FRAME = 3.2;                    // rammen er laget for tavler på en vegg, så den lages så mye større og krympes
const [IN_VR, CLOSE, MINI] = [0.84, 0.36, 1.55]; // bredden i meter i brillene og på skjerm, der det er foran hendene, og så mye større enn på bildet figurene er
const [CARD, TOP] = [[232, 214], 694];
const RIM = [764, 244];               // knappen og bananene til høyre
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
    Object.assign(this, { chapter, game, defence, open: false, spot: null, sure: false, eyed: null, age: 0, wait: 0, ready: {}, targets: [] });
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
    Object.assign(this, { open: true, spot: null, sure: false, age: 0, wait: 0, ready: {}, told: '' });
    this.place();
    if (game.note.visible) game.noteLeft = Math.min(game.noteLeft, 0.25); // teksten skal ikke dekke kartet
    game.sound?.once('knapp');
  }

  hide() { this.open = this.root.visible = false; this.spot = this.eyed = null; }

  // weapons: du står ved arbeidsbenken, så våpnene ligger framme med en gang.
  toggle(weapons = false) { if (this.open) this.hide(); else { this.show(); if (weapons) this.spot = this.defence.slots.find((s) => s.bench); } }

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
    const { chapter, defence, spot } = this;
    const list = [];
    if (spot) defence.cards(spot).forEach((card, i) => list.push({ card, i, x: 16 + i * (CARD[0] + 10), y: TOP, w: CARD[0], h: CARD[1] }));
    if (chapter.state === 'pause') list.push({ start: true, x: RIM[0], y: TOP + 112, w: RIM[1], h: 94 });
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
    if (t.slot) { this.spot = t.slot === spot ? null : t.slot; game.sound?.once('knapp'); return; }
    // Å ta noe ned krever to trykk.
    if (t.card.key === 'ned' && !was) { this.sure = true; game.sound?.once('knapp'); return; }
    if (!t.card.can) { this.told = t.card.price ? 'You need more bananas!' : ''; game.sound?.once('knapp'); return; }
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
    const t = this.eyed ?? (this.spot ? this.targets.find((o) => o.slot === this.spot) : null);
    this.ring.visible = Boolean(t);
    if (!t) return;
    this.local(t.x + t.w / 2, t.y + t.h / 2, this.ring.position);
    this.ring.scale.set(t.w / WIDE + 0.024, t.h / WIDE + 0.024, 1);
    this.ring.material.uniforms.uHalf.value.set(this.ring.scale.x / 2, this.ring.scale.y / 2);
    this.ring.material.uniforms.uRound.value = t.slot ? this.ring.scale.x / 2 : 0.03;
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
    for (let i = 0; i < 3; i++) { const held = game.keys.has(`Digit${i + 1}`); if (held && this.ready[i]) this.press(this.targets.find((t) => t.i === i)); this.ready[i] = !held; }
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

  // De små figurene, tegnet av forsvar.js sammen med dem i jungelen. put er som der.
  minis(put) {
    if (!this.root.visible) return;
    const { root, defence, chapter, game } = this;
    const size = (DOT / WIDE) * root.scale.x * MINI;
    const stand = (kind, x, z, turn, big = 1, tone = 2, up = 0) => {
      const [a, b] = spotAt(x, z);
      if (a < 8 || a > WIDE - 8 || b < 8 || b > LAND - 8) return;
      this.local(a, b, v).z += up;
      root.localToWorld(v);
      put(kind, v.x, v.y, v.z, q.copy(root.quaternion).multiply(FLAT).multiply(r.setFromAxisAngle(UP, turn)), size * big, tone);
    };
    for (const s of defence.slots) if (s.kind && !(s.kind === 'wall' && s.health <= 0)) stand(s.kind, s.x, s.z, s.aim || s.turn, (s.kind === 'honey' ? 0.6 : 0.85) + 0.12 * s.level, 1.5 + 0.2 * s.level);
    for (const f of chapter.horde.foes) if (f.there) stand('knob', f.x, f.z, 0, 5, 2.4, 0.012);
    for (const { player: p } of chapter.net.pals) if (!p.away) stand('mark', p.x, p.z, chapter.time * 1.5, 1.3, 0.8, 0.012);
    stand('mark', game.head.x, game.head.z, chapter.time * 1.5, 1.7, 1.3, 0.012);
  }

  // --- Bildet ---

  write() {
    const { chapter, defence, spot, pen } = this;
    const { counts } = chapter.warnings;
    const pause = chapter.state === 'pause';
    const now = [photo.complete, chapter.bananas, chapter.waves, chapter.state, chapter.lesson, chapter.health, spot && defence.slots.indexOf(spot), this.sure, this.told, ...defence.slots.map((s) => `${s.kind}${s.level}${s.end}`), JSON.stringify(counts), chapter.rich, JSON.stringify(spot?.bench ? defence.cards(spot) : 0)].join();
    if (now === this.drawn) return;
    this.drawn = now;
    backdrop(pen, WIDE, HIGH, SUN);
    if (photo.complete && photo.naturalWidth) pen.drawImage(photo, 0, 0, WIDE, LAND);
    const dusk = pen.createRadialGradient(WIDE / 2, LAND * 0.62, 220, WIDE / 2, LAND * 0.6, 660);
    dusk.addColorStop(0, 'rgba(4, 12, 20, 0)');
    dusk.addColorStop(1, 'rgba(4, 12, 20, .42)');
    pen.fillStyle = dusk;
    pen.fillRect(0, 0, WIDE, LAND);
    LANES.forEach((lane, n) => this.path(lane, Boolean(pause ? counts?.[n] : chapter.horde.lanes.includes(n))));
    this.nest();
    for (const s of defence.slots) this.plate(s);
    if (counts && pause) LANES.forEach((lane, n) => { if (counts[n]) this.threat(lane, counts[n]); });
    pen.fillStyle = SUN;
    pen.globalAlpha = 0.6;
    pen.fillRect(0, LAND, WIDE, 3);
    pen.globalAlpha = 1;
    if (spot) defence.cards(spot).forEach((c, i) => this.card(c, 16 + i * (CARD[0] + 10), TOP));
    else {
      headline(pen, chapter.showing ? `${chapter.game.inVR ? 'TOUCH' : 'CLICK'} THE GLOWING PLACE` : 'PICK A PLACE TO BUILD', 376, TOP + 78, 50, SUN, { room: 700 });
      write(pen, chapter.showing ? 'The coconut thieves walk past it' : 'Towers shoot. Traps and walls stop them.', 376, TOP + 138, 30, SOFT, { align: 'center', room: 690 });
    }
    // Til høyre: pungen og knappen som starter bølgen.
    const [x, wide] = RIM;
    panel(pen, x, TOP, wide, 66);
    banana(pen, x + 52, TOP + 26, 24);
    write(pen, String(chapter.bananas), x + 100, TOP + 35, 48, PALE, { weight: 900, room: wide - 115 });
    if (this.told) chip(pen, this.told, 512, LAND - 34, 32, RED);
    if (pause) { write(pen, `WAVE ${chapter.waves + 1}${chapter.limit ? ` OF ${chapter.limit}` : ''}`, x + wide / 2, TOP + 90, 32, PALE, { align: 'center', weight: 900, room: wide }); button(pen, 'START', x, TOP + 112, wide, 94, { mark: false }); }
    else { headline(pen, `WAVE ${chapter.waves + 1}`, x + wide / 2, TOP + 134, 46, RED, { room: wide }); write(pen, 'They are coming!', x + wide / 2, TOP + 178, 26, SOFT, { align: 'center', room: wide }); }
    this.map.needsUpdate = true;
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
    chip(pen, `${chapter.nuts} left`, x, y + 48, 24, PALE);
  }

  // En plass: rund for tårn og med hjørner for det som står på stien. Et pluss betyr at den er tom.
  plate(s) {
    const { pen, chapter, spot } = this;
    const [x, y] = spotAt(s.x, s.z);
    const first = chapter.showing && s === this.defence.slots[FIRST_SLOT];
    const tone = s === spot ? PALE : first ? LEAF : s.bench ? ICE : SUN;
    pen.save();
    pen.globalAlpha = chapter.showing && !first ? 0.35 : 1;
    pen.translate(x, y);
    pen.beginPath();
    if (s.path) pen.roundRect(-25, -25, 50, 50, 12); else pen.arc(0, 0, 27, 0, 6.3);
    Object.assign(pen, { fillStyle: s.kind ? 'rgba(6, 18, 27, .5)' : 'rgba(6, 18, 27, .82)', strokeStyle: tone, lineWidth: first || s === spot ? 7 : 4, shadowColor: tone, shadowBlur: first || s === spot ? 34 : 12 });
    pen.fill();
    pen.stroke();
    pen.shadowBlur = 0;
    pen.fillStyle = pen.strokeStyle = tone;
    if (s.bench) { pen.scale(0.34, 0.34); pen.lineCap = 'round'; DRAW.sword(pen); }
    else if (!s.kind) { pen.fillRect(-11, -3, 22, 6); pen.fillRect(-3, -11, 6, 22); }
    else for (let i = 0; i < s.level; i++) { pen.beginPath(); pen.arc((i - (s.level - 1) / 2) * 13, 37, 5, 0, 6.3); pen.fill(); } // en prikk for hvert nivå
    pen.restore();
    if (s.bench) chip(pen, 'WEAPONS', x + 98, y + 6, 24, chapter.rich ? LEAF : ICE);
  }

  // Hvem som kommer, ved hula de kommer fra.
  threat(lane, list) {
    const { pen } = this;
    const kinds = Object.keys(FACES).filter((k) => list[k]);
    const wide = kinds.length * 66 + 16;
    const [a, b] = spotAt(...lane.points.at(-1));
    const x = Math.min(WIDE - wide - 12, Math.max(12, a - wide / 2 + (b < 90 ? wide / 2 + 60 : 0)));
    const y = b < 90 ? 14 : b - 178;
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

  card(c, x, y) {
    const { pen, chapter } = this;
    const step = c.level !== undefined; // et våpen viser hvor langt du er kommet
    const down = c.key === 'ned';
    const tone = !c.can ? SOFT : down ? RED : SUN;
    panel(pen, x, y, ...CARD, { tone, lit: c.can, edge: 3 });
    write(pen, down && this.sure ? 'SURE?' : c.name, x + CARD[0] / 2, y + 30, 32, c.can ? PALE : SOFT, { align: 'center', weight: 900, room: CARD[0] - 24 });
    emblem(pen, c.art, x + CARD[0] / 2, y + 92, 0.72, tone);
    write(pen, down && this.sure ? chapter.game.inVR ? 'Touch again' : 'Click again' : c.note, x + CARD[0] / 2, y + 151, 24, c.can ? PALE : SOFT, { align: 'center', room: CARD[0] - 24 });
    if (step) for (let i = 0; i < (c.key === 'fire' ? 2 : 3); i++) { pen.beginPath(); pen.arc(x + 24, y + 66 + i * 24, 7, 0, 6.3); pen.fillStyle = pen.strokeStyle = i < c.level ? LEAF : SOFT; pen.lineWidth = 3; if (i < c.level) pen.fill(); else pen.stroke(); }
    if (!c.price) return;
    banana(pen, x + CARD[0] / 2 - 30, y + 180, 17);
    write(pen, String(c.price), x + CARD[0] / 2 + 2, y + 187, 36, c.can ? SUN : RED, { weight: 900 });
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
