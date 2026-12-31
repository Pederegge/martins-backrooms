// Minispillene i APEduction TV, til de rolige stundene mens den i brillene går rundt. Hvert av dem får en boks å tegne seg i, og kan settes inn hvor som helst.
// play(box, done) starter spillet og svarer med { stop() }. done({ score, pays, words }) kommer når det er slutt. pays er budsjettet det gir i sendingen, høyst 20.
// Rundene er korte, ingenting trekker for penger, og man kan gå når som helst.
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const svg = (d, more = '') => `<svg viewBox="0 0 48 48" aria-hidden="true" ${more}>${d}</svg>`;

// --- Vine swing: slipp lianen i rett øyeblikk, og grip den neste ---

const SWING = { pull: 900, long: [84, 126], wide: 1.13, top: 0.62, gap: [1.12, 1.42], grabs: 15, tall: 330 };

// Reglene for seg, uten tegning, så de kan prøves uten skjerm.
export class Swing {
  constructor(random = Math.random) {
    Object.assign(this, { random, vines: [], fruit: [], score: 0, got: 0, over: false, at: 0, time: 0 });
    let x = 0;
    for (let i = 0; i < 4; i++) x = this.grow(x);
    this.hold(0, 110, 0.9, 0);
  }

  // Neste liane. Avstanden øker litt etter hvert.
  grow(x) {
    const i = this.vines.length;
    const hard = Math.min(1, i / 28);
    const step = i ? 110 * (SWING.gap[0] + (SWING.gap[1] - SWING.gap[0]) * (0.35 * hard + 0.65 * hard * this.random()) + 0.16 * Math.min(1, i / 60)) : 0;
    this.vines.push({ x: x + step, y: 34 + (i ? 22 * this.random() * hard : 0), long: 150, sway: this.random() * 6 });
    if (i && this.random() < 0.6) this.fruit.push({ x: x + step / 2 + 12, y: 122 + 26 * this.random(), taken: false });
    return x + step;
  }

  hold(i, long, turn, spin) { Object.assign(this, { on: this.vines[i], at: i, long: Math.max(SWING.long[0], Math.min(SWING.long[1], long)), turn: -turn, spin, air: null }); this.place(); }
  place() { this.x = this.on.x + Math.sin(this.turn) * this.long; this.y = this.on.y + Math.cos(this.turn) * this.long; }

  letGo() {
    if (!this.on || this.over || this.time < 0.15) return;
    const speed = this.spin * this.long;
    this.air = { x: speed * Math.cos(this.turn), y: -speed * Math.sin(this.turn) };
    this.left = this.on;
    this.on = null;
  }

  step(delta) {
    if (this.over) return;
    this.time += delta;
    if (this.on) {
      this.spin -= (SWING.pull / this.long) * Math.sin(this.turn) * delta;
      this.turn += this.spin * delta;
      // Den henter opp farten selv, så det alltid går an å komme videre.
      const lift = 0.5 * this.spin ** 2 + (SWING.pull / this.long) * (1 - Math.cos(this.turn));
      const full = (SWING.pull / this.long) * (1 - Math.cos(SWING.wide));
      this.spin *= 1 + Math.max(-0.6, Math.min(1.6, (full / Math.max(0.2, lift) - 1))) * delta * 2.2;
      this.place();
    } else {
      this.air.y += SWING.pull * delta;
      this.x += this.air.x * delta;
      this.y += this.air.y * delta;
      const i = this.vines.findIndex((v) => v !== this.left && Math.abs(v.x - this.x) < SWING.grabs && this.y > v.y + 40 && this.y < v.y + v.long + 12);
      if (i >= 0) {
        const v = this.vines[i];
        const long = Math.hypot(this.x - v.x, this.y - v.y);
        const turn = Math.atan2(this.x - v.x, this.y - v.y);
        const spin = (this.air.x * Math.cos(turn) - this.air.y * Math.sin(turn)) / long;
        this.hold(i, long, -turn, spin);
        this.score = Math.max(this.score, i);
        while (this.vines.length < i + 5) this.grow(this.vines.at(-1).x);
      } else if (this.y > SWING.tall) this.over = true;
    }
    for (const f of this.fruit) if (!f.taken && Math.hypot(f.x - this.x, f.y - this.y) < 24) { f.taken = true; this.got++; }
  }
}

const ape = () => { const o = new Image(); o.src = new URL('../verden/bilder/side-acehode.webp', import.meta.url); return o; };

function playSwing(box, done) {
  const game = new Swing();
  const sheet = make('canvas', { className: 'sheet', tabIndex: 0 });
  sheet.setAttribute('aria-label', 'Vine swing. Tap or press space to let go of the vine');
  const count = make('b', { className: 'count', textContent: '0' });
  const how = make('p', { className: 'how', textContent: 'Tap to let go. Grab the next vine!' });
  box.replaceChildren(sheet, count, how);
  const face = ape();
  const pen = sheet.getContext('2d');
  const trunks = Array.from({ length: 9 }, (_, i) => ({ x: i * 97 + (i % 3) * 21, w: 15 + (i * 7) % 19 }));
  let [frame, last, cam, stopped, ended] = [0, 0, -60, false, 0];
  const go = (e) => { e.preventDefault(); game.letGo(); how.hidden = true; };
  const key = (e) => { if (e.code === 'Space' || e.code === 'Enter') go(e); };
  sheet.addEventListener('pointerdown', go);
  sheet.addEventListener('keydown', key);
  const draw = (now) => {
    if (stopped) return;
    frame = requestAnimationFrame(draw);
    const delta = Math.min(0.05, (now - (last || now)) / 1000);
    last = now;
    for (let i = 0; i < 4; i++) game.step(delta / 4);
    const dots = Math.min(2, devicePixelRatio || 1);
    const [w, h] = [sheet.clientWidth, sheet.clientHeight];
    if (sheet.width !== Math.round(w * dots) || sheet.height !== Math.round(h * dots)) Object.assign(sheet, { width: Math.round(w * dots), height: Math.round(h * dots) });
    const k = h / 300;
    const wide = w / k;
    cam += (game.x - wide * 0.34 - cam) * Math.min(1, delta * 4);
    pen.setTransform(dots * k, 0, 0, dots * k, 0, 0);
    const sky = pen.createLinearGradient(0, 0, 0, 300);
    sky.addColorStop(0, '#f6d58a'); sky.addColorStop(0.55, '#9dbb58'); sky.addColorStop(1, '#2f4d1d');
    pen.fillStyle = sky; pen.fillRect(0, 0, wide, 300);
    // Skogen bak, i to lag.
    for (const [deep, colour, grow] of [[0.2, '#7f9c4a88', 0.8], [0.5, '#4a6a2caa', 1.3]]) for (const t of trunks) { const span = 97 * trunks.length; const x = (((t.x - cam * deep) % span) + span) % span - 60; pen.fillStyle = colour; pen.beginPath(); pen.moveTo(x, 0); pen.quadraticCurveTo(x + 6, 150, x - 8 * grow, 300); pen.lineTo(x + (t.w + 14) * grow, 300); pen.quadraticCurveTo(x + t.w * grow, 150, x + (t.w + 5) * grow, 0); pen.fill(); }
    pen.save();
    pen.translate(-cam, 0);
    pen.lineCap = 'round';
    for (const v of game.vines) {
      if (v.x < cam - 60 || v.x > cam + wide + 60) continue;
      const mine = v === game.on;
      const sway = calm.matches ? 0 : Math.sin(now / 900 + v.sway) * 5;
      const [ex, ey] = mine ? [game.x + Math.sin(game.turn) * 34, game.y + Math.cos(game.turn) * 34] : [v.x + sway, v.y + v.long];
      for (const [colour, thick] of [['#24380f', 7], ['#7ca336', 3.6]]) { pen.strokeStyle = colour; pen.lineWidth = thick; pen.beginPath(); pen.moveTo(v.x, -10); pen.lineTo(v.x, v.y); pen.quadraticCurveTo(v.x + (ex - v.x) * 0.4, v.y + (ey - v.y) * 0.5, ex, ey); pen.stroke(); }
      pen.fillStyle = '#7ca336';
      for (let i = 1; i < 5; i++) { const [lx, ly] = [v.x + (ex - v.x) * (i / 5), v.y + (ey - v.y) * (i / 5)]; pen.beginPath(); pen.ellipse(lx + (i % 2 ? 6 : -6), ly, 7, 3.4, i % 2 ? -0.5 : 0.5, 0, 7); pen.fill(); }
    }
    for (const f of game.fruit) if (!f.taken) { pen.save(); pen.translate(f.x, f.y + (calm.matches ? 0 : 3 * Math.sin(now / 300 + f.x))); pen.rotate(-0.5); pen.lineCap = 'round'; for (const [colour, thick] of [['#5a3214', 9], ['#ffcf33', 6]]) { pen.strokeStyle = colour; pen.lineWidth = thick; pen.beginPath(); pen.arc(0, -8, 11, 0.45, 2.6); pen.stroke(); } pen.restore(); }
    // Apen, med armen opp til lianen.
    pen.save();
    pen.translate(game.x, game.y);
    pen.rotate(game.on ? -game.turn * 0.7 : Math.min(0.8, (game.air?.y ?? 0) / 500));
    Object.assign(pen, { strokeStyle: '#2a78b8', lineWidth: 8 });
    pen.beginPath(); pen.moveTo(0, 12); pen.lineTo(game.on ? 0 : 14, game.on ? -5 : -10); pen.moveTo(-3, 24); pen.quadraticCurveTo(-18, 34, -24, 22); pen.stroke();
    if (face.naturalWidth) pen.drawImage(face, -21, 2, 42, 42 * face.naturalHeight / face.naturalWidth); else { pen.fillStyle = '#4aa3e0'; pen.beginPath(); pen.arc(0, 22, 18, 0, 7); pen.fill(); }
    pen.restore();
    // Løvet øverst.
    for (let x = Math.floor(cam / 34) * 34 - 34; x < cam + wide + 40; x += 34) { pen.fillStyle = (x / 34) % 2 ? '#3d5f1f' : '#4e7628'; pen.beginPath(); pen.ellipse(x, 2, 31, 19 + 5 * Math.sin(x), 0, 0, 7); pen.fill(); }
    pen.restore();
    count.textContent = game.score;
    if (game.over && !ended) { ended = 1; end(); }
  };
  const end = () => { stop(); const { score, got } = game; done({ score, pays: Math.min(20, 2 * score + got), words: score ? `${score} ${score === 1 ? 'vine' : 'vines'} and ${got} ${got === 1 ? 'banana' : 'bananas'}` : 'Let go when you swing up on the right' }); };
  const stop = () => { stopped = true; cancelAnimationFrame(frame); };
  frame = requestAnimationFrame(draw);
  sheet.focus({ preventScroll: true });
  return { stop, game };
}

// --- Monster lab: finn oppskriften ---

const STUFF = [
  ['Slime', '#6fae2f', '<path d="M8 30c0-12 7-20 16-20s16 8 16 20c0 6-4 8-7 8-2 0-3-3-5-3s-2 4-5 4-3-4-5-4-3 3-5 3c-3 0-5-2-5-8z"/><circle cx="18" cy="24" r="2.5"/><circle cx="30" cy="21" r="3.5"/>'],
  ['Spark', '#e09a00', '<path d="M27 5L11 27h10l-3 16 19-24H26z"/>'],
  ['Fur', '#a5622a', '<path d="M7 38c3-16 6-24 9-27 1 6 2 9 4 12 0-7 2-12 5-16 1 8 3 12 5 15 1-5 3-8 5-10 2 8 5 16 6 26z"/>'],
  ['Eye', '#2a7f9e', '<path d="M4 24s8-13 20-13 20 13 20 13-8 13-20 13S4 24 4 24z"/><circle cx="24" cy="24" r="6"/>'],
  ['Tooth', '#8c5fc4', '<path d="M10 14c0-6 6-8 14-5 8-3 14-1 14 5 0 9-4 13-5 21-1 6-5 6-6 0-1-5-2-7-3-7s-2 2-3 7c-1 6-5 6-6 0-1-8-5-12-5-21z"/>'],
  ['Bone', '#c8432a', '<path d="M13 27l14-14c-2-5 3-9 7-6 3 0 5 2 5 5 3 4-1 9-6 7L19 33c2 5-3 9-7 6-3 0-5-2-5-5-3-4 1-9 6-7z"/>'],
];
export const LAB = { slots: 3, tries: 6 };
// Ett svar per plass: 2 er helt riktig, 1 er riktig ting på feil plass, 0 er ikke med.
export function judge(guess, recipe) {
  const out = guess.map((g, i) => (g === recipe[i] ? 2 : 0));
  const left = recipe.filter((_, i) => out[i] !== 2);
  guess.forEach((g, i) => { const at = left.indexOf(g); if (out[i] !== 2 && at >= 0) { out[i] = 1; left.splice(at, 1); } });
  return out;
}
const MARKS = [['no', 'Not in it', '<path d="M14 14l20 20M34 14L14 34"/>'], ['near', 'Wrong place', '<path d="M8 24h32M16 15l-9 9 9 9M32 15l9 9-9 9"/>'], ['yes', 'Right', '<path d="M10 25l9 10 19-22"/>']];

function playLab(box, done) {
  const recipe = Array.from({ length: LAB.slots }, () => Math.floor(Math.random() * STUFF.length));
  const tries = [];
  let mix = [];
  let late = 0;
  const rows = make('ol', { className: 'tries' });
  const shelf = make('div', { className: 'shelf' });
  const says = make('p', { className: 'says', textContent: 'Three things make this monster. Which ones, and in what order?' });
  says.setAttribute('role', 'status');
  const jar = (i, mark = null) => { const o = make('span', { className: 'jar' }); if (i === undefined) return o; o.style.setProperty('--tone', STUFF[i][1]); o.innerHTML = svg(STUFF[i][2]) + (mark === null ? '' : `<i class="${MARKS[mark][0]}">${svg(MARKS[mark][2])}</i>`); o.setAttribute('role', 'img'); o.setAttribute('aria-label', `${STUFF[i][0]}${mark === null ? '' : `: ${MARKS[mark][1]}`}`); return o; };
  const show = () => {
    rows.replaceChildren(...Array.from({ length: LAB.tries }, (_, r) => { const t = tries[r]; const line = make('li', { className: r === tries.length ? 'now' : '' }); for (let i = 0; i < LAB.slots; i++) line.append(t ? jar(t.mix[i], t.marks[i]) : jar(r === tries.length ? mix[i] : undefined)); return line; }));
    undo.disabled = !mix.length || late;
    for (const b of shelf.children) b.disabled = Boolean(late);
  };
  const undo = make('button', { type: 'button', className: 'quiet', textContent: 'Undo', onclick: () => { mix.pop(); show(); } });
  STUFF.forEach(([name], i) => { const b = make('button', { type: 'button', onclick: () => add(i) }, jar(i), make('span', { textContent: name })); shelf.append(b); });
  const add = (i) => {
    if (late) return;
    mix.push(i);
    if (mix.length === LAB.slots) {
      const marks = judge(mix, recipe);
      tries.push({ mix, marks });
      mix = [];
      const won = marks.every((m) => m === 2);
      if (won || tries.length === LAB.tries) {
        says.textContent = won ? 'It is alive!' : `It was ${recipe.map((r) => STUFF[r][0].toLowerCase()).join(', ')}`;
        const score = won ? LAB.tries + 1 - tries.length : 0;
        late = setTimeout(() => done({ score, pays: won ? 8 + 2 * score : 3, words: won ? `Recipe found in ${tries.length} ${tries.length === 1 ? 'try' : 'tries'}` : 'The monster fell apart. New recipe next time' }), 1900);
      } else says.textContent = marks.includes(2) || marks.includes(1) ? 'Something is right. Look at the marks' : 'None of those. That helps too';
    }
    show();
  };
  box.replaceChildren(make('div', { className: 'lab' }, says, rows, shelf, undo));
  show();
  return { stop() { clearTimeout(late); }, recipe, add };
}

// --- Cutting room: hva skal være med i kveldens beste? ---

const [CHASE, GOLD, GATE, WALL, CUP, NAP] = [
  '<path d="M12 40V21a12 12 0 0 1 24 0v19l-6-5-6 5-6-5z"/><circle cx="20" cy="22" r="1.5"/><circle cx="28" cy="22" r="1.5"/>', '<path d="M24 6l5 12 13 1-10 9 3 13-11-7-11 7 3-13-10-9 13-1z"/>', '<path d="M8 42V8h32v34M12 15h24M12 21h24M12 27h24M12 33h24"/>',
  '<path d="M6 10h36v28H6zM6 19h36M6 29h36M18 10v9M30 10v9M12 19v10M24 19v10M36 19v10M18 29v9M30 29v9"/>', '<path d="M10 16h24v14a10 10 0 0 1-10 10h-4a10 10 0 0 1-10-10zM34 20h4a4 4 0 0 1 0 10h-4M16 5v5M23 5v5"/>', '<path d="M8 34h32M12 34c0-8 5-12 12-12s12 4 12 12M28 14h8l-8 8h8M18 8h5l-5 5h5"/>',
];
export const CLIPS = [
  [1, CHASE, 'The ape turns around. It is RIGHT there'], [1, CHASE, 'Biggie squeezes through a tiny door'], [1, CHASE, 'Three monsters. One corridor'], [1, CHASE, 'The ape holds its breath behind a curtain'], [1, CHASE, 'Something taps the ape on the shoulder'], [1, CHASE, 'A monster slips on a banana'],
  [1, GOLD, 'Out of the portal with one second left'], [1, GOLD, 'The ape finds the golden coconut'], [1, GOLD, 'One life left, and the crowd stands up'], [1, GOLD, 'Two friends jump the gap together'], [1, GATE, 'The gate drops. The ape slides under'], [1, GATE, 'The lights go out. Then a growl'], [1, GATE, 'The ape swings an iron pipe'], [1, GOLD, 'The ape does a victory dance too early'],
  [0, WALL, 'A wall'], [0, WALL, 'The same wall, from the left'], [0, WALL, 'Paint drying in corridor nine'], [0, WALL, 'Four minutes of carpet'], [0, CUP, 'The cameraman finds a sandwich'], [0, CUP, 'Somebody reads the parking rules'], [0, CUP, 'A long talk about socks'], [0, CUP, 'The boss waits for the kettle'], [0, NAP, 'A monster takes a nap'], [0, NAP, 'The ape stands still and thinks'], [0, NAP, 'A door. Nobody opens it'], [0, WALL, 'A close look at the ceiling'], [0, CUP, 'Someone looks for their glasses'], [0, NAP, 'A lamp that works perfectly'],
];
const CUT = { lasts: 30, costs: 2 };

function playCut(box, done) {
  let deck = [];
  let clip = null;
  let [left, score, wrong, row, stopped, last] = [CUT.lasts, 0, 0, 0, false, performance.now()];
  const bar = make('i');
  const card = make('div', { className: 'clip' });
  const count = make('b', { className: 'count', textContent: '0' });
  const says = make('p', { className: 'says', textContent: 'Keep the exciting clips. Cut the boring ones' });
  says.setAttribute('role', 'status');
  const next = () => { if (!deck.length) deck = CLIPS.map((c) => [Math.random(), c]).sort((a, b) => a[0] - b[0]).map((c) => c[1]).filter((c) => c !== clip); clip = deck.pop(); card.innerHTML = svg(clip[1]); card.append(make('span', { textContent: clip[2] })); };
  const answer = (keep) => {
    if (stopped) return;
    const right = Boolean(clip[0]) === keep;
    if (right) { score++; row++; says.textContent = row > 2 ? `${row} in a row!` : 'Good cut'; } else { wrong++; row = 0; left -= CUT.costs; says.textContent = clip[0] ? 'That was the best part!' : 'The viewers fell asleep'; }
    says.className = `says ${right ? 'good' : 'bad'}`;
    count.textContent = score;
    next();
  };
  const keys = make('div', { className: 'both' }, make('button', { type: 'button', className: 'key cut', textContent: 'CUT', onclick: () => answer(false) }), make('button', { type: 'button', className: 'key', textContent: 'KEEP', onclick: () => answer(true) }));
  const room = make('div', { className: 'cutting', tabIndex: 0 }, make('div', { className: 'clock' }, bar), says, card, keys, count);
  room.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') answer(false); if (e.key === 'ArrowRight') answer(true); });
  box.replaceChildren(room);
  next();
  const tick = setInterval(() => {
    const now = performance.now();
    left -= Math.min(0.5, (now - last) / 1000);
    last = now;
    bar.style.transform = `scaleX(${Math.max(0, left / CUT.lasts)})`;
    if (left > 0) return;
    stop();
    done({ score, pays: Math.min(20, score), words: `${score} right, ${wrong} wrong` });
  }, 100);
  const stop = () => { stopped = true; clearInterval(tick); };
  room.focus({ preventScroll: true });
  return { stop, answer, get clip() { return clip; } };
}

export const GAMES = {
  lian: { name: 'Vine swing', about: 'One tap. Swing as far as you can', best: (n) => `${n} vines`, play: playSwing },
  lab: { name: 'Monster lab', about: 'Find the secret recipe', best: (n) => `${LAB.tries + 1 - n} tries`, play: playLab },
  klipp: { name: 'Cutting room', about: 'Keep the good clips, cut the boring ones', best: (n) => `${n} right`, play: playCut },
};
