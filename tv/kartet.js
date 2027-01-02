// Kartet: banen sett skrått ovenfra, med alle på den. Får meldingen om hvordan det står (d) flere ganger i sekundet, og tegner glidende bevegelser imellom.
// Bakgrunnen er tatt i selve spillet, og P er kameraet fra det bildet, så et sted i meter havner på riktig punkt. Figurene er de ekte, tatt mens de går, i fem retninger. De tre andre er speilet.
const SHEETS = { ape: [128, .901], sagmann: [128, 1.416], ormboss: [192, 1.913], sag: [128, 1.306], mutant: [128, 1.323], vakt: [128, 1.537], skjold: [128, 1.362], kjempe: [128, 1.551], miniboss: [192, 1.306], vanlig: [128, 1.253], romboss: [192, 1.498], edderkoppboss: [192, 1.662], spytter: [128, 1.288], flaggermusboss: [192, 2.667], kjempeboss: [192, 1.551], bukkboss: [192, 1.469], hornet: [128, 1.567], stor: [128, 1.253], krabbeboss: [192, 1.767], golemboss: [192, 1.518], kryper: [128, 1.253], liten: [128, 1.253], bamseboss: [192, .735], kriger: [128, 1.733] };
// Så store er de på kartet, i forhold til vanlig. Alt er tegnet større enn i virkeligheten, ellers ser man det ikke på en mobil.
const SIZE = { ape: 1.12, liten: .78, vanlig: 1, stor: 1.3, kryper: .9, sag: 1.08, kriger: 1.12, hornet: 1.22, kjempe: 2.1, skjold: 1.15, mutant: 1.1, sagmann: 1.1, spytter: 1, vakt: 1.05, miniboss: 1.7, bamseboss: 3.4 };
const TOP = { bamseboss: 1.7 };
export const PLACES = {
  arena: { img: 'kart-arena.webp', size: [1700, 1700], P: [4.24685, 0, 0, 0, 0, 2.39506, -.84671, -.8258, 0, -3.50705, -.57824, -.56396, -140.14599, 119.23975, 111.34494, 118.47223], safe: [285, 330, 1415, 1290], ground: 0, big: 2.05, down: [0, 1] },
  build: { img: 'kart-stier.webp', size: [1900, 1800], P: [0, 3.01059, .4144, .40416, 0, 1.33026, -.93784, -.91469, 3.11816, 0, 0, 0, -336.76092, -239.16672, 102.67633, 110.01765], safe: [405, 430, 1510, 1560], ground: 1.15, big: 3.1, down: [-1, 0] },
};
export const DYE = { rask: '#3aa0ff', lyser: '#7dff3a', kjempe: '#b06af0', gull: '#ffc21c' };
// Pynten: fargen på monstrene, og drysset når de kommer.
const COAT = { is: '#8fd0ff', godteri: '#ff8fd0', lava: '#ff5a1e', gress: '#6fc04a', gresskar: '#ff9a1e' };
const ENTER = { konfetti: '#ff6ac0', bananer: '#ffd83a', sno: '#eaf6ff', gnister: '#ffa02e' };
const ALIAS = { sagboss: 'miniboss', smaastein: 'golemboss', bueskytter: 'vanlig', pistolvakt: 'vakt', rakettbamse: 'bamseboss', lavakaster: 'golemboss', ildmaker: 'vakt' }; // de som ikke har eget ark
const NEW = ['water', 'storm', 'bigbow', 'mill', 'drum', 'camp', 'forge']; // bortover i bygg.webp
const KINDS = { spikes: 0, honey: 1, wall: 2, coconuts: 3, darts: 4 };
const pictures = new Map();
export const picture = (name) => { if (!pictures.has(name)) { const i = new Image(); i.src = new URL(`./bilder/${name}`, import.meta.url).href; pictures.set(name, i); } return pictures.get(name); };
const ready = (i) => i?.complete && i.naturalWidth > 0;
// En farget kopi av arket til de muterte. Filtre på lerretet virker ikke i Safari.
const dyed = new Map();
function sheet(kind, dye) {
  const plain = picture(`g-${kind}.webp`);
  if (!dye || !ready(plain)) return plain;
  const key = kind + dye;
  if (!dyed.has(key)) { const c = Object.assign(document.createElement('canvas'), { width: plain.width, height: plain.height }), p = c.getContext('2d'); p.drawImage(plain, 0, 0); p.globalCompositeOperation = 'source-atop'; p.globalAlpha = .5; p.fillStyle = dye; p.fillRect(0, 0, c.width, c.height); dyed.set(key, c); }
  return dyed.get(key);
}
const mix = (a, b, t) => a + (b - a) * t;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

export class Field {
  // where er stedet stokken hører til (arena, boss eller build), og look er pynten på monstrene. Den gjør dem ikke sterkere.
  constructor(canvas, where, look = {}) {
    const place = where === 'build' ? 'build' : 'arena';
    Object.assign(this, { canvas, pen: canvas.getContext('2d'), place, look, ends: {}, ...PLACES[place], figures: new Map(), marks: [], bits: [], shots: [], glow: null, time: 0, crowd: 40, shake: 0, board: '' });
    this.photo = picture(this.img);
    this.fit(); this.watcher = new ResizeObserver(() => this.fit()); this.watcher.observe(canvas.parentElement);
    let last = performance.now();
    const loop = (now) => { if (this.gone || !canvas.isConnected) { this.watcher.disconnect(); return; } const delta = Math.min(.1, (now - last) / 1000); last = now; this.time += delta; this.draw(delta); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }

  fit() {
    const { clientWidth: w, clientHeight: h } = this.canvas.parentElement; if (!w || !h) return;
    const dpr = Math.min(2.5, devicePixelRatio || 1); Object.assign(this.canvas, { width: Math.round(w * dpr), height: Math.round(h * dpr) });
    // room er plassen som er fri til kartet: venstre, topp, høyre og bunn i punkter. Resten ligger under det spilleren ser og måleren.
    const [x0, y0, x1, y1] = this.room?.(w, h) ?? [0, 0, w, h], wide = x1 - x0, high = y1 - y0;
    const [l, t, r, b] = this.safe; this.k = Math.min(wide / (r - l), high / (b - t)); this.ox = (x0 + x1) / 2 - ((l + r) / 2) * this.k; this.oy = (y0 + y1) / 2 - ((t + b) / 2) * this.k;
    Object.assign(this, { w, h, dpr, unit: this.k * (this.place === 'arena' ? 84 : 48) }); this.fitted?.();
  }

  // Meter til punkter på skjermen, og tilbake til bakken.
  spot(x, z, y = this.ground) { const { P, size: [w, h] } = this; const q = P[3] * x + P[7] * y + P[11] * z + P[15]; return [((P[0] * x + P[4] * y + P[8] * z + P[12]) / q * .5 + .5) * w * this.k + this.ox, (.5 - (P[1] * x + P[5] * y + P[9] * z + P[13]) / q * .5) * h * this.k + this.oy]; }
  ground_(px, py) {
    const { P, size: [w, h], ground: y } = this; const u = ((px - this.ox) / this.k / w) * 2 - 1, v = 1 - ((py - this.oy) / this.k / h) * 2;
    const [a, b, c] = [P[0] - u * P[3], P[8] - u * P[11], u * (P[7] * y + P[15]) - P[4] * y - P[12]], [d, e, f] = [P[1] - v * P[3], P[9] - v * P[11], v * (P[7] * y + P[15]) - P[5] * y - P[13]]; const det = a * e - b * d;
    return [(c * e - b * f) / det, (a * f - c * d) / det];
  }

  // Hvordan det står nå. Figurene glir dit de skal til neste melding kommer.
  set(d) {
    this.d = d; const seen = new Set();
    const put = (id, kind, [x, z], more) => { seen.add(id); let f = this.figures.get(id); if (!f) { f = { id, kind, x, z, sx: x, sz: z, turn: 0, step: Math.random() * 6, born: this.time, hit: -9 }; this.figures.set(id, f); if (!more.ape && this.look.entrance) this.poof(x, z, ENTER[this.look.entrance] ?? '#ffd06a', 14); } if (Math.hypot(x - f.x, z - f.z) > 6) Object.assign(f, { x, z }); if (more.hp < f.hp) f.hit = this.time; Object.assign(f, { sx: x, sz: z }, more); };
    d.p.forEach(([x, z], i) => put(`ape${i}`, 'ape', [x, z], { ape: true, hp: d.h ?? 0, swing: d.p[i][3], dye: [null, '#ff5a3a', '#ffc21c', '#58c03a'][i] }));
    for (const m of d.m) put(`m${m[6]}`, ALIAS[m[4]] ?? m[4], m, { tiny: m[4] === 'smaastein', hits: m[2], hp: m[5], dye: DYE[m[3]], strain: m[3], down: m[7], loot: m[8] ?? 0, foe: m[6] });
    for (const [id, f] of this.figures) if (!seen.has(id)) { this.figures.delete(id); if (!f.ape) this.poof(f.x, f.z, f.dye ?? '#d9c3a0', 9); }
  }

  // Den som er nærmest der du trykket. Gir nummeret, eller null.
  foeAt(px, py) { let best = [46, null]; for (const f of this.figures.values()) if (!f.ape) { const [x, y] = this.spot(f.x, f.z), n = Math.hypot(px - x, py - y + 12); if (n < best[0]) best = [n, f.foe]; } return best[1]; }

  say(x, z, words, colour = '#ffd06a', big = 1) { this.marks.push({ x, z, words, colour, big, t: 0 }); }
  poof(x, z, colour, many = 8) { if (still) return; for (let i = 0; i < many; i++) { const a = Math.random() * 6.3, s = 14 + Math.random() * 40; this.bits.push({ x, z, dx: Math.cos(a) * s, dy: Math.sin(a) * s * .6 - 16, t: 0, r: 2 + Math.random() * 4, colour, long: .45 + Math.random() * .3 }); } }
  ring(x, z, colour, far = 3) { this.bits.push({ ring: far, x, z, t: 0, colour, long: .6 }); }
  shoot(from, to, kind, long) { this.shots.push({ from, to, kind, long, t: 0 }); }

  draw(delta) {
    const { pen, w, h, dpr, k } = this; if (!w) return;
    const jolt = still || this.live ? 0 : this.shake; this.shake = Math.max(0, this.shake - delta * 14);
    pen.setTransform(dpr, 0, 0, dpr, jolt * Math.sin(this.time * 70) * dpr * .5, jolt * Math.cos(this.time * 57) * dpr * .5);
    if (this.live) pen.clearRect(0, 0, w, h); else { pen.fillStyle = this.place === 'arena' ? '#0a0d16' : '#5b6218'; pen.fillRect(-9, -9, w + 18, h + 18); }
    if (!this.live && ready(this.photo)) pen.drawImage(this.photo, this.ox, this.oy, this.size[0] * k, this.size[1] * k);
    if (this.place === 'arena' && !this.live) this.stands(); this.glow?.(this);
    if (!this.live) for (const [x, z] of this.d?.j ?? []) { const [px, py] = this.spot(x, z), s = this.unit * .6; const i = picture('skall.webp'); if (ready(i)) pen.drawImage(i, px - s / 2, py - s / 2, s, s); }
    for (const s of this.d?.x?.d ?? []) this.tower(s);
    for (const [, x, z, n] of this.d?.x?.j ?? []) { const [a, b] = this.spot(x, z), up = still ? 0 : Math.abs(Math.sin(this.time * 3 + x)) * 4; this.thing([x, z, 'bananer']); this.text(`${n}`, a + 11, b - 10 - up, 14, '#ffe27a'); } // bananer apen må hente
    const all = [...this.figures.values()]; for (const f of all) this.move(f, delta);
    for (const f of all.sort((a, b) => this.spot(a.x, a.z)[1] - this.spot(b.x, b.z)[1])) this.figure(f);
    this.fly(delta); this.over?.(this);
    for (const m of this.marks) { m.t += delta; const [x, y] = this.spot(m.x, m.z); pen.globalAlpha = Math.min(1, (1.3 - m.t) * 2.5); this.text(m.words, Math.max(34, Math.min(w - 34, x)), y - 30 - m.t * 26, (15 + 4 * m.big) * Math.min(1, .5 + m.t * 6), m.colour); pen.globalAlpha = 1; }
    this.marks = this.marks.filter((m) => m.t < 1.3);
  }

  text(words, x, y, size, colour) { const { pen } = this; pen.font = `400 ${size}px Caprasimo, Georgia, serif`; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.lineJoin = 'round'; pen.lineWidth = size * .28; pen.strokeStyle = '#1b0f07'; pen.strokeText(words, x, y); pen.fillStyle = colour; pen.fillText(words, x, y); }

  // Publikum: jo mer gira, jo flere lys og konfetti på tribunen, og tavla over dem sier det samme som måleren.
  stands() {
    const { pen, k, ox, oy, crowd } = this; const at = (x, y) => [x * k + ox, y * k + oy];
    const [x, y] = at(850, 135); this.text(this.board, x, y, 46 * k, crowd > 79 ? '#ffd06a' : '#dfe9ff');
    if (still) return; const n = Math.floor(crowd * .9);
    for (let i = 0; i < n; i++) { const side = i % 2 ? 1 : -1, a = (i * .618) % 1, b = (i * .377) % 1; const [px, py] = i % 5 ? at(850 + side * (610 + b * 210), 330 + a * 720) : at(420 + b * 860, 215 + a * 90); const beat = Math.sin(this.time * (3 + b * 4) + i * 2.1); if (beat < .2) continue; pen.globalAlpha = beat * (.35 + crowd / 160); pen.fillStyle = ['#ffd06a', '#ff8d5c', '#8fe0ff', '#fff2d4'][i % 4]; pen.fillRect(px, py - beat * 7, 2.4, 3.4); }
    pen.globalAlpha = 1;
  }

  move(f, delta) {
    const [x, z] = [f.x, f.z], t = 1 - Math.exp(-delta * 7); f.x = mix(x, f.sx, t); f.z = mix(z, f.sz, t); const [dx, dz] = [f.x - x, f.z - z], s = Math.hypot(dx, dz) / Math.max(delta, .001); f.step += Math.min(13, s * 5) * delta;
    if (s > .25) { const [a, b] = this.down; const want = Math.atan2(dx * b - dz * a, dx * a + dz * b); f.turn += Math.atan2(Math.sin(want - f.turn), Math.cos(want - f.turn)) * Math.min(1, delta * 10); }
  }

  figure(f) {
    const { pen, unit } = this; const [cell, half] = SHEETS[f.kind] ?? SHEETS.vanlig; const kind = SHEETS[f.kind] ? f.kind : 'vanlig';
    const whole = !f.ape && !SHEETS[f.kind] && ['titan', 'kraken'].includes(f.kind) ? picture(`h-${f.kind}.webp`) : null; const i = sheet(kind, f.dye ?? (f.ape ? null : COAT[this.look.coat])); const [x, y] = this.spot(f.x, f.z); const s = unit * half * 2 * this.scale(kind) * (f.strain === 'kjempe' ? 1.45 : f.tiny ? .4 : 1);
    const wide = unit * .42 * this.scale(kind) * (TOP[kind] ? .5 : 1); const rise = Math.min(1, (this.time - f.born) / .5), lunge = f.hits || f.swing ? Math.sin(this.time * 16) * 3 : 0, hurt = this.time - f.hit < .22;
    if (!this.live) { pen.fillStyle = '#0007'; pen.beginPath(); pen.ellipse(x, y, wide, wide * .5, 0, 0, 7); pen.fill(); }
    if (this.live && !f.dye) { /* ringen ligger under figuren i bildet fra spillet */ } else if (f.ape && !this.live) { pen.strokeStyle = '#7fe0ec'; pen.lineWidth = 2.5; pen.beginPath(); pen.ellipse(x, y, wide * 1.5, wide * .85, 0, 0, 7); pen.stroke(); const [a, b] = [Math.sin(f.turn), Math.cos(f.turn)]; pen.fillStyle = '#7fe0ec'; pen.beginPath(); pen.moveTo(x + a * wide * 2.2, y + b * wide * 1.35); pen.lineTo(x + a * wide * 1.6 + b * 5, y + b * wide * .95 - a * 4); pen.lineTo(x + a * wide * 1.6 - b * 5, y + b * wide * .95 + a * 4); pen.fill(); }
    else if (f.dye && !f.ape) { pen.strokeStyle = f.dye; pen.lineWidth = 2; pen.globalAlpha = .6 + .3 * Math.sin(this.time * 6); pen.beginPath(); pen.ellipse(x, y, wide * 1.45, wide * .8, 0, 0, 7); pen.stroke(); pen.globalAlpha = 1; }
    if (this.live) { /* spillet tegner figuren */ } else if (whole) { if (ready(whole)) { const q = unit * 5.4 * rise, r = whole.naturalWidth / whole.naturalHeight; pen.drawImage(whole, x - (q * r) / 2, y - q * .86, q * r, q); } } else if (ready(i) || i.getContext) {
      let turn = Math.round(f.turn / (Math.PI / 4)); turn = ((turn % 8) + 8) % 8; const flip = turn > 4; const row = flip ? 8 - turn : turn, frame = Math.floor(f.step) % 6;
      pen.save(); pen.translate(x + (hurt ? Math.sin(this.time * 90) * 3 : 0), y - lunge); if (flip) pen.scale(-1, 1); const q = s * rise; pen.drawImage(i, frame * cell, row * cell, cell, cell, -q / 2, -q / 2, q, q);
      if (hurt) { pen.globalCompositeOperation = 'lighter'; pen.globalAlpha = .7; pen.drawImage(i, frame * cell, row * cell, cell, cell, -q / 2, -q / 2, q, q); } pen.restore();
    }
    const top = this.live ? y - unit * 2.1 * this.scale(kind) : y - s * .5 - 3;
    if (f.swing && !this.live) { pen.strokeStyle = '#fff6d8'; pen.lineWidth = 4; pen.lineCap = 'round'; pen.globalAlpha = .85; pen.beginPath(); const a = Math.atan2(Math.cos(f.turn), Math.sin(f.turn)); pen.arc(x, y - 6, wide * 2, a - 1, a + 1); pen.stroke(); pen.globalAlpha = 1; }
    if (!f.ape && f.hp < 100) { const l = Math.max(24, wide * 1.8); pen.fillStyle = '#1b0f07'; pen.fillRect(x - l / 2 - 1, top - 1, l + 2, 6); pen.fillStyle = f.hp > 40 ? '#ff8d5c' : '#ff4a2e'; pen.fillRect(x - l / 2, top, (l * f.hp) / 100, 4); }
    if (f.down && !f.ape) for (let n = 0; n < 3; n++) this.text('★', x + Math.cos(this.time * 4 + n * 2.1) * wide * .9, top + 4 + Math.sin(this.time * 4 + n * 2.1) * 4, 13, '#ffe27a'); else if (f.hits && !f.ape) this.text('!', x, top - 10, 20, '#ff6a4a');
    if (f.loot) { for (let n = 0; n < f.loot; n++) this.nut(x - 5 + n * 9, top - 4, 6); }
  }

  scale(kind) { return (SIZE[kind] ?? (kind.endsWith('boss') ? 1.75 : 1)) * (this.place === 'arena' ? .82 : .95); }
  nut(x, y, r) { const { pen } = this; pen.fillStyle = '#4a2405'; pen.beginPath(); pen.arc(x, y, r + 1.5, 0, 7); pen.fill(); pen.fillStyle = '#ffc01f'; pen.beginPath(); pen.arc(x, y, r, 0, 7); pen.fill(); pen.fillStyle = '#fff3c4'; pen.beginPath(); pen.arc(x - r * .3, y - r * .35, r * .3, 0, 7); pen.fill(); }

  thing([x, z, k]) {
    const { pen, unit } = this; const [px, py] = this.spot(x, z), bob = Math.sin(this.time * 4 + x) * 2;
    if (k === 'bananer') { const hex = (r) => { pen.beginPath(); for (let n = 0; n < 6; n++) pen.lineTo(r * Math.cos(n * 1.0472), r * Math.sin(n * 1.0472)); pen.closePath(); }; pen.save(); pen.translate(px, py - 6 + bob); pen.rotate(px * .3); hex(9); pen.fillStyle = '#c9d2d6'; pen.fill(); pen.lineWidth = 2.5; pen.strokeStyle = '#2a1a10'; pen.stroke(); hex(3.4); pen.fillStyle = '#2a1a10'; pen.fill(); pen.restore(); return; } // skrapjern, tegnet som en mutter
    const i = picture({ liv: 'k-liv.webp', evne: 'x-evne.webp' }[k] ?? `m-${k}.webp`), s = unit * .8;
    if (['liv', 'evne'].includes(k)) { pen.fillStyle = '#ffd06a55'; pen.beginPath(); pen.ellipse(px, py, s * .7, s * .4, 0, 0, 7); pen.fill(); if (ready(i)) pen.drawImage(i, px - s / 2, py - s * .8 + bob, s, s); return; }
    // Et monster som er satt ut, og venter på at bølgen skal begynne. Det står på en lysende plate, og kan flyttes.
    const f = picture(`h-${k}.webp`), q = unit * 2.5 * this.scale(k), beat = still ? 1 : .75 + .25 * Math.sin(this.time * 3 + x);
    pen.fillStyle = `rgba(90,240,225,${.2 * beat})`; pen.strokeStyle = '#7ff5e6'; pen.lineWidth = 2.5; pen.beginPath(); pen.ellipse(px, py, unit * .95, unit * .55, 0, 0, 7); pen.fill(); pen.stroke();
    if (ready(f)) { const r = f.naturalWidth / f.naturalHeight; pen.drawImage(f, px - (q * r) / 2, py - q * .93, q * r, q); } else if (ready(i)) pen.drawImage(i, px - s * .65, py - s * 1.05, s * 1.3, s * 1.3);
  }

  // Det som er bygd. Rekka i taarn.webp er slaget, og bortover er nivå 1, 2 og de to utgavene av nivå 3.
  tower([x, z, kind, level, hp, i]) {
    const end = this.ends[i] ?? 0;
    const { pen, unit } = this; const [px, py] = this.spot(x, z), t = picture('taarn.webp'); if (!this.live && !ready(t)) return; const path = ['spikes', 'honey', 'wall'].includes(kind), n7 = NEW.indexOf(kind), pic7 = n7 < 0 ? t : picture('bygg.webp'); const s = unit * (path ? 2.5 : 4.4), born = this.fresh?.[i] ?? -9, grown = Math.min(1, .4 + (this.time - born) * 3) + Math.max(0, .25 - Math.abs(this.time - born - .22));
    if (!this.live) { pen.save(); pen.translate(px, py - (path ? 0 : unit * .3)); if (path) pen.rotate(this.lean?.(x, z) ?? 0); if (!path) { pen.fillStyle = '#ffe9a838'; pen.beginPath(); pen.ellipse(0, unit * .2, unit * 1.25, unit * .95, 0, 0, 7); pen.fill(); pen.fillStyle = '#0006'; pen.beginPath(); pen.ellipse(0, unit * .45, unit * .7, unit * .36, 0, 0, 7); pen.fill(); } const q = s * grown; if (n7 < 0) pen.drawImage(t, Math.min(3, level - 1 + (level === 3 ? end : 0)) * 160, KINDS[kind] * 160, 160, 160, -q / 2, -q / 2, q, q); else if (ready(pic7)) pen.drawImage(pic7, n7 * 200, 0, 200, 200, -q * .6, -q * .75, q * 1.2, q * 1.2); pen.restore(); }
    for (let n = 0; n < level; n++) { pen.fillStyle = '#1b0f07'; pen.beginPath(); pen.arc(px + (n - (level - 1) / 2) * 8, py + unit * .8, 4, 0, 7); pen.fill(); pen.fillStyle = '#ffd06a'; pen.beginPath(); pen.arc(px + (n - (level - 1) / 2) * 8, py + unit * .8, 2.6, 0, 7); pen.fill(); }
    if (kind === 'wall' && hp < 100) { pen.fillStyle = '#1b0f07'; pen.fillRect(px - 15, py - unit * 1.1, 30, 6); pen.fillStyle = '#9be05a'; pen.fillRect(px - 14, py - unit * 1.1 + 1, .28 * hp, 4); }
  }

  fly(delta) {
    const { pen } = this;
    if (this.live) this.shots = []; for (const s of this.shots) { s.t += delta / s.long; const t = Math.min(1, s.t), [ax, ay] = this.spot(...s.from), [bx, by] = this.spot(...s.to), x = mix(ax, bx, t), y = mix(ay - 14, by - 6, t) - (s.kind === 'nut' ? Math.sin(t * Math.PI) * 34 : 0); if (s.kind === 'nut') { pen.fillStyle = '#2a1408'; pen.beginPath(); pen.arc(x, y, 5, 0, 7); pen.fill(); pen.fillStyle = '#9a5a30'; pen.beginPath(); pen.arc(x - 1, y - 1, 3.6, 0, 7); pen.fill(); } else { const a = Math.atan2(by - ay + 8, bx - ax); pen.strokeStyle = '#fff2c4'; pen.lineWidth = 2.5; pen.beginPath(); pen.moveTo(x, y); pen.lineTo(x - Math.cos(a) * 11, y - Math.sin(a) * 11); pen.stroke(); } if (s.t >= 1 && s.kind === 'nut') { this.poof(s.to[0], s.to[1], '#e0b070', 7); this.ring(s.to[0], s.to[1], '#ffd9a0', 1.8); } }
    this.shots = this.shots.filter((s) => s.t < 1);
    for (const b of this.bits) { b.t += delta; const t = b.t / b.long, [x, y] = this.spot(b.x, b.z); pen.globalAlpha = Math.max(0, 1 - t); if (b.ring) { pen.strokeStyle = b.colour; pen.lineWidth = 3; const r = this.unit * b.ring * (.3 + .7 * t); pen.beginPath(); pen.ellipse(x, y, r, r * .6, 0, 0, 7); pen.stroke(); } else { pen.fillStyle = b.colour; pen.beginPath(); pen.arc(x + b.dx * t, y + b.dy * t + 22 * t * t, b.r * (1 - t * .5), 0, 7); pen.fill(); } pen.globalAlpha = 1; }
    this.bits = this.bits.filter((b) => b.t < b.long);
  }
}
