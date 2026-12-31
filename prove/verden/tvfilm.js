// Reprisen som film: det beste øyeblikket tegnes på nytt med et eget kamera, og nettleseren lager en stående film av det. Ingenting sendes noe sted.
// Den bygger på meldingene siden allerede har fått, så tale, navn og romkode kan aldri være med. Først ser vi hva apen gjør, så går det sakte når det skjer, og så er det tid til å le.
import * as THREE from 'three';

export const [WIDE, HIGH] = [720, 1280];
const [BEFORE, AFTER] = [2.8, 4.4];   // sekunder av kampen før og etter at det skjer
const LAUGH = 1.7;                    // så lenge etter går kameraet rundt og ser på apen
const LOGO = 2.4;                     // sekunder med logoen til slutt
const RATE = 30;                      // bilder i sekundet
const HUGE = 7e6;                     // bit i sekundet
const KINDS = ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'];
const here = (path) => new URL(path, import.meta.url).href;
const wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
const turned = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// Når det skjedde: ordene kommer litt etter, så vi leter bakover etter monsteret som falt.
export function hitOf(syns, at) {
  let hit = null;
  for (let i = 1; i < syns.length; i++) {
    const [a, b] = [syns[i - 1], syns[i]].map(([, d]) => d.e?.find(([k]) => k === 'f')?.[1]?.l ?? []);
    if (syns[i][0] <= at && syns[i][0] > at - 2.5 && b.some((row, n) => row[2] === 0 && row[8] < 0 && typeof a[n]?.[2] === 'string')) hit = syns[i][0];
  }
  return hit ?? at - 0.8;
}

const pictures = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

export class Film {
  constructor({ game, draw, host, sees, says }) { Object.assign(this, { game, draw, host, sees, says, clock: 0, spent: 0, on: false, camera: new THREE.PerspectiveCamera(58, WIDE / HIGH, 0.1, 300) }); this.camera.layers.enableAll(); }

  // Hvor fort kampen går nå.
  get pace() { const d = Math.abs(this.clock - this.hit); return d < 0.45 ? 0.3 : d < 0.8 ? 0.6 : 1; }

  async make({ syns, at, words, gain }) {
    if (this.on || typeof MediaRecorder === 'undefined' || !(syns?.length > 10)) throw new Error('ingen film');
    const { renderer } = this.game;
    this.hit = hitOf(syns, at);
    Object.assign(this, { words, gain, syns: syns.filter(([t]) => t < this.hit + AFTER), next: 0, spent: 0, clock: Math.max(syns[0][0], this.hit - BEFORE), arm: null });
    this.end = Math.min(this.hit + AFTER, this.syns.at(-1)[0]);
    this.sheet ??= Object.assign(document.createElement('canvas'), { width: WIDE, height: HIGH });
    this.pen = this.sheet.getContext('2d');
    const [logo] = await Promise.all([pictures(here('./bilder/logo-2.webp')), document.fonts.load('80px Caprasimo').catch(() => {}), this.sounds()]);
    const [size, ratio] = [renderer.getSize(new THREE.Vector2()), renderer.getPixelRatio()];
    renderer.setPixelRatio(1);
    renderer.setSize(WIDE, HIGH, false);
    const type = KINDS.find((k) => MediaRecorder.isTypeSupported(k));
    const stream = this.sheet.captureStream(RATE);
    for (const track of this.ear?.stream.getAudioTracks() ?? []) stream.addTrack(track);
    const recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: HUGE });
    const parts = [];
    recorder.ondataavailable = ({ data }) => { if (data.size) parts.push(data); };
    const whole = new Promise((r) => { recorder.onstop = r; });
    try {
      // Et øyeblikk først, så alle står der de skal før opptaket.
      for (const [t, d] of this.syns) { if (t > this.clock) break; this.sees(d); this.next++; }
      this.on = true;
      this.still = 0.5;
      while (this.still > 0) await wait(50);
      recorder.start(500);
      this.play('musikk-arena', 0.35, 0);
      while (this.clock < this.end) { await wait(100); this.says({ p: Math.min(0.85, (this.clock - this.hit + BEFORE) / (BEFORE + AFTER) * 0.85) }); }
      this.on = false;
      const from = performance.now();
      for (let s = 0; s < LOGO; s = (performance.now() - from) / 1000) { this.sign(logo, s); this.says({ p: 0.85 + 0.15 * s / LOGO }); await wait(1000 / RATE); }
      recorder.stop();
      await whole;
    } finally {
      this.on = false;
      for (const s of this.playing ?? []) { try { s.stop(); } catch { /* den er ferdig */ } }
      if (recorder.state !== 'inactive') recorder.stop();
      renderer.setPixelRatio(ratio);
      renderer.setSize(size.x, size.y);
    }
    return new Blob(parts, { type: recorder.mimeType.split(';')[0] });
  }

  // Kalles for hvert bilde, og svarer med hvor mye tid som skal gå i kampen.
  step(delta) {
    if (!this.on) return delta;
    if (this.still > 0) { this.still -= delta; this.settling = true; return Math.min(delta, 0.05); }
    this.settling = false;
    const was = this.clock;
    const gone = Math.min(delta, 0.1) * this.pace;
    this.clock += gone;
    this.dt = Math.min(delta, 0.1);
    while (this.next < this.syns.length && this.syns[this.next][0] <= this.clock) this.sees(this.syns[this.next++][1]);
    const passes = (t) => was < t && this.clock >= t;
    if (passes(this.hit)) { this.play('stalslag', 0.8); this.play('jubel', 0.6, 0.35); }
    if (passes(this.hit + LAUGH + 0.4)) this.play('venn-deg-latter2', 1.1);
    if (passes(this.hit + LAUGH + 1.4)) this.play('venn-mango-latter1', 1.2);
    if (passes(this.hit + LAUGH + 2.2)) this.play('venn-deg-latter1', 1);
    return gone;
  }

  // Bildet: bak skulderen til apen mens den slåss, og så rundt til ansiktet.
  render() {
    const { game, camera } = this;
    const { head, forward } = game;
    const laughs = this.clock > this.hit + LAUGH;
    const k = this.settling || !this.arm ? 1 : 1 - Math.exp(-this.dt * (laughs ? 2.2 : 3));
    const want = Math.atan2(forward.x, forward.z) + (laughs ? 0.35 : Math.PI - 0.75);
    const arm = this.arm ??= { a: want, r: 3.6, at: head.clone() };
    arm.a += turned(want - arm.a) * k;
    arm.r += ((laughs ? 2.6 : Math.abs(this.clock - this.hit) < 0.8 ? 2.8 : 3.5) - arm.r) * k;
    const mid = new THREE.Vector3(head.x, head.y - 0.35, head.z);
    if (!laughs) {
      const [near] = game.monsters.filter((m) => m.away <= 0).map(({ hunter: h }) => ({ h, d: Math.hypot(h.x - head.x, h.z - head.z) })).sort((a, b) => a.d - b.d);
      if (near && near.d < 9) mid.lerp(new THREE.Vector3(near.h.x, 1.2, near.h.z), Math.min(0.42, 0.75 / Math.max(0.1, near.d)));
    }
    arm.at.lerp(mid, Math.min(1, k * 1.6));
    camera.position.set(arm.at.x + Math.sin(arm.a) * arm.r, laughs ? 1.25 : 1.45, arm.at.z + Math.cos(arm.a) * arm.r);
    camera.lookAt(arm.at);
    camera.updateMatrixWorld(true);
    const ape = game.together.guests.get(this.host)?.body?.root;
    const clock = game.scene.getObjectByName('klokke')?.parent?.parent;
    const hidden = [game.me?.root, game.bracelet?.root, game.bracelet?.loose, clock, ...game.camera.children];
    game.scene.traverse((o) => { if (o.isSprite) hidden.push(o); });
    const gone = hidden.filter((o) => o?.visible);
    for (const o of gone) o.visible = false;
    const seen = ape?.visible;
    if (ape) ape.visible = true;
    game.screening?.showBehind(true);
    try { this.draw(game.scene, camera); } finally {
      game.screening?.showBehind(false);
      if (ape) ape.visible = seen;
      for (const o of gone) o.visible = true;
    }
    this.pen.drawImage(game.renderer.domElement, 0, 0, WIDE, HIGH);
    this.write('APEduction TV', 36, 84, 34, '#ffffff', 'left');
    const since = this.clock - this.hit;
    if (since > 0.12 && since < LAUGH) { this.shout(this.words, 210); if (this.gain > 0) this.write(`+${Math.round(this.gain / 1000)}K watching`, WIDE / 2, 440, 46, '#8ff0c8'); }
  }

  write(words, x, y, size, color, align = 'center') {
    const { pen } = this;
    Object.assign(pen, { font: `${size}px Caprasimo, serif`, textAlign: align, lineJoin: 'round', lineWidth: size * 0.22, strokeStyle: '#2a1408', fillStyle: color });
    pen.strokeText(words, x, y);
    pen.fillText(words, x, y);
  }

  shout(words, top) {
    const lines = [''];
    for (const w of String(words).toUpperCase().split(' ')) if (`${lines.at(-1)} ${w}`.trim().length > 11 && lines.at(-1)) lines.push(w); else lines[lines.length - 1] = `${lines.at(-1)} ${w}`.trim();
    lines.slice(0, 3).forEach((l, i) => this.write(l, WIDE / 2, top + 70 + i * 86, 84, '#ffe9b0'));
  }

  sign(logo, s) {
    const { pen } = this;
    const glow = pen.createRadialGradient(WIDE / 2, HIGH * 0.42, 0, WIDE / 2, HIGH * 0.42, 900);
    glow.addColorStop(0, '#1d6a52');
    glow.addColorStop(0.75, '#07211c');
    pen.fillStyle = glow;
    pen.fillRect(0, 0, WIDE, HIGH);
    const size = 540 * Math.min(1, 0.86 + s * 0.5);
    pen.drawImage(logo, (WIDE - size) / 2, 560 - size * 0.56, size, size * logo.height / logo.width);
    this.write('Made on APEduction TV', WIDE / 2, 985, 44, '#ffe9b0');
  }

  async sounds() {
    try {
      this.audio ??= new AudioContext();
      await Promise.race([this.audio.resume(), wait(400)]);
      this.ear ??= this.audio.createMediaStreamDestination();
      this.made ??= Object.fromEntries(await Promise.all(['musikk-arena', 'stalslag', 'jubel', 'venn-deg-latter1', 'venn-deg-latter2', 'venn-mango-latter1'].map(async (n) => [n, await this.audio.decodeAudioData(await (await fetch(here(`./lyd/${n}.mp3`))).arrayBuffer())])));
    } catch { /* uten lyd er bedre enn ingen film */ }
    this.playing = [];
  }

  play(name, level, later = 0) {
    if (!this.made?.[name]) return;
    const s = this.audio.createBufferSource();
    const g = this.audio.createGain();
    s.buffer = this.made[name];
    g.gain.value = level;
    s.connect(g).connect(this.ear);
    s.start(this.audio.currentTime + later);
    this.playing.push(s);
  }
}
