// Rombyggeren: verktøyene, innstillingene og knappene rundt kartet.
import {
  Bane, SIZE, STYLES, LAMP_COLOURS, LAMP_MODES, SOUNDS, MUSIC, FOG_COLOURS, edgeIndex, cellIndex, toCode, example, martinsKart,
} from '../verden/bane.js';
import { hear, hush } from '../verden/lyd.js';
import { Sender } from '../verden/overfor.js';
import { Kart, ICONS } from './kart.js';
import * as store from './lager.js';

const $ = (id) => document.getElementById(id);
const PLAY_PAGE = new URL('../verden/', import.meta.url).href;

function make(tag, props = {}, ...children) {
  const element = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key.startsWith('on')) element.addEventListener(key.slice(2), value);
    else if (key.startsWith('aria') || key === 'class' || key === 'for') element.setAttribute(key.replace('aria', 'aria-').toLowerCase(), value);
    else element[key] = value;
  }
  element.append(...children);
  return element;
}

let bane = store.open();
const kart = new Kart($('map'));

// --- Verktøyene ---

const NEED_FLOOR = 'Her er det ikke noe gulv. Lag gulv først.';
const TOOLS = [
  { title: 'Rom og ganger' },
  ...STYLES.map((s, i) => s && !s.special && { id: `gulv${i}`, name: s.name, swatch: s.colour, style: i, hint: 'Dra for å lage et rom. En lang, smal stripe blir en gang.' }).filter(Boolean),
  { id: 'vann', name: 'Vann', fill: 1, tint: '#3d9cc4', hint: 'Dra over gulvet for å fylle det med vann.' },
  { id: 'dypt', name: 'Dypt', fill: 2, tint: '#1c4f9c', hint: 'Dypt vann. Her må du svømme.' },
  { id: 'hull', name: 'Hull', fill: 3, tint: '#000', hint: 'Et dypt hull i gulvet. Faller du ned, dør du og begynner på start.' },
  { id: 'vegg', name: 'Vegg', wall: 1, hint: 'Dra langs strekene for å sette opp en vegg inne i rommet.' },
  { id: 'hemmelig', name: 'Hemmelig vegg', wall: 2, hint: 'Ser ut som en vanlig vegg, men du kan gå rett gjennom den.' },
  { id: 'skra', name: 'Skrått hjørne', hint: 'Klikk i et hjørne av en rute for å få en skrå vegg der. Klikk en gang til for å ta den bort.' },
  { title: 'Ting og effekter' },
  { id: 'lampe', name: 'Lampe', thing: { colour: 'varm', mode: 'lyser' }, hint: 'Klikk der lampen skal henge. Farge og flimmer velger du til høyre.' },
  { id: 'ild', name: 'Ild', thing: {}, hint: 'Klikk for å sette ut en brennende tønne. Den lyser opp rommet rundt seg.' },
  { id: 'take', name: 'Tåkesky', thing: {}, hint: 'Klikk for å legge en sky av tåke på ett sted.' },
  { id: 'lyd', name: 'Lyd', thing: { sound: 'drypp' }, hint: 'Klikk der lyden skal komme fra. Hvilken lyd det er, velger du til høyre.' },
  { id: 'musikk', name: 'Musikk', thing: { music: 'radio' }, hint: 'Klikk der musikken skal komme fra. Den blir høyere når du går nærmere.' },
  { id: 'portal', name: 'Portal', thing: { colour: 'lilla', turn: 0 }, hint: 'Sett ut to portaler med samme farge. Går du inn i den ene, kommer du ut av den andre.' },
  { id: 'monster', name: 'Monster', thing: {}, hint: 'Et sted der monsteret kan dukke opp. Sett ut flere, så vet du aldri hvor det er. Uten noen er rommet uten monster.' },
  { id: 'oyne', name: 'Øyne', thing: {}, hint: 'Enda et kjempestort romvesen som kikker ned på deg.' },
  { id: 'base', name: 'Base', thing: {}, hint: 'Den trygge basen med kraftfelt og bordet der nøkkelen settes sammen. Du trenger bare én.' },
  { id: 'bit', name: 'Nøkkelbit', thing: {}, hint: 'En bit av nøkkelen. Når alle bitene er satt sammen i basen, åpner den låste portalen seg.' },
  { id: 'evne', name: 'Evne', thing: {}, hint: 'Et minnekort med en evne. Legg det gjerne i et hemmelig rom.' },
  { id: 'liv', name: 'Liv', thing: {}, hint: 'Et ekstra liv. Du begynner med fem.' },
  { id: 'start', name: 'Start', thing: { turn: 0 }, hint: 'Klikk der spilleren skal begynne.' },
  { title: 'Endre' },
  { id: 'flytt', name: 'Flytt', hint: 'Dra en ting dit du vil ha den. Klikk på den for å endre den.' },
  { id: 'visk', name: 'Visk ut', hint: 'Klikk eller dra over det du vil ha bort.' },
];
let tool = TOOLS.find((t) => t.id === 'gulv1');
// Husker siste valg, så neste lampe blir lik den forrige.
const latest = Object.fromEntries(TOOLS.filter((t) => t.thing).map((t) => [t.id, { ...t.thing }]));

function drawTools() {
  $('tools').replaceChildren(...TOOLS.map((t) => {
    if (t.title) return make('h2', { textContent: t.title });
    const button = make('button', { class: t.name.length > 8 ? 'wide' : '', ariaPressed: String(t === tool), onclick: () => choose(t) });
    if (t.swatch) button.append(make('span', { class: 'swatch', style: `background:${t.swatch}` }));
    else button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[t.id]}"/></svg>`;
    button.append(t.name);
    return button;
  }));
}

function choose(next) {
  tool = next;
  kart.preview = null;
  drawTools();
  hint();
  redraw();
}

let hintTimer;
function hint(warning) {
  clearTimeout(hintTimer);
  $('hint').classList.toggle('warn', Boolean(warning));
  $('hint').textContent = warning ?? tool.hint;
  if (warning) hintTimer = setTimeout(hint, 4000);
}

// --- Angre og lagre ---

const past = [];
const future = [];
let before = null;

const snapshot = () => JSON.stringify(bane);
function begin() { before ??= snapshot(); }
function commit() {
  const now = snapshot();
  if (before && before !== now) {
    past.push(before);
    if (past.length > 200) past.shift();
    future.length = 0;
    if (!store.save(bane)) hint('Nettleseren får ikke lagret. Last ned rommet fra «Mine rom», så er du trygg.');
  }
  before = null;
  refresh();
}
function change(edit) {
  begin();
  edit();
  commit();
}
function travel(from, to) {
  if (!from.length || stroke) return;
  to.push(snapshot());
  bane = Bane.from(JSON.parse(from.pop()));
  kart.selected = null;
  store.save(bane);
  refresh();
}
function load(next) {
  bane = next;
  past.length = future.length = 0;
  before = null;
  kart.selected = null;
  refresh();
}

function redraw() { kart.draw(bane); }
function refresh() {
  if (document.activeElement !== $('name')) $('name').value = bane.name;
  $('undo').disabled = !past.length;
  $('redo').disabled = !future.length;
  $('enter').disabled = !bane.floor.some(Boolean);
  drawSelected();
  drawMood();
  redraw();
}

// --- Tegne på kartet ---

const inside = (p) => p.x >= 0 && p.y >= 0 && p.x < SIZE && p.y < SIZE;
const cellOf = (p) => ({ x: Math.floor(p.x), y: Math.floor(p.y) });
const clampCell = (p) => ({ x: Math.min(SIZE - 1, Math.max(0, Math.floor(p.x))), y: Math.min(SIZE - 1, Math.max(0, Math.floor(p.y))) });
const cross = (p) => ({ x: Math.min(SIZE, Math.max(0, Math.round(p.x))), y: Math.min(SIZE, Math.max(0, Math.round(p.y))) });
const thingAt = (c, type) => bane.things.findLast((t) => t.x === c.x && t.y === c.y && (!type || t.type === type));

function areaBetween(a, b) {
  return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x) + 1, h: Math.abs(a.y - b.y) + 1 };
}

function edgesBetween(a, b) {
  const across = Math.abs(b.x - a.x) >= Math.abs(b.y - a.y);
  const out = [];
  if (across) for (let x = Math.min(a.x, b.x); x < Math.max(a.x, b.x); x++) out.push({ vertical: false, x, y: a.y });
  else for (let y = Math.min(a.y, b.y); y < Math.max(a.y, b.y); y++) out.push({ vertical: true, x: a.x, y });
  return out;
}

function nearestEdge(p) {
  const c = cellOf(p);
  const [fx, fy] = [p.x - c.x, p.y - c.y];
  return [
    { d: fx, vertical: true, x: c.x, y: c.y }, { d: 1 - fx, vertical: true, x: c.x + 1, y: c.y },
    { d: fy, vertical: false, x: c.x, y: c.y }, { d: 1 - fy, vertical: false, x: c.x, y: c.y + 1 },
  ].sort((a, b) => a.d - b.d)[0];
}

// Hjørnene telles med klokka fra øverst til venstre, som i bane.js.
const nearestCorner = (p) => [[1, 4], [2, 3]][Number(p.x % 1 > 0.5)][Number(p.y % 1 > 0.5)];
const wallsOf = (e) => (e.vertical ? bane.wallV : bane.wallH);
const wallType = (e) => { const t = bane.edge(e.vertical, e.x, e.y); return t === 1 || t === 2 ? t : 0; };

// Viskelæret tar én slags ting om gangen, så man ikke visker bort gulvet når man egentlig ville ta en lampe.
function eraseKind(p) {
  if (thingAt(cellOf(p))) return 'ting';
  const e = nearestEdge(p);
  if (e.d < 0.3 && wallType(e)) return 'vegg';
  const i = cellIndex(cellOf(p).x, cellOf(p).y);
  if (bane.floor[i] && bane.water[i]) return 'vann';
  return bane.floor[i] ? 'gulv' : null;
}

function erase(p, kind) {
  const c = cellOf(p);
  if (kind === 'ting') {
    const t = thingAt(c);
    if (t) bane.things.splice(bane.things.indexOf(t), 1);
  } else if (kind === 'vegg') {
    const e = nearestEdge(p);
    if (e.d < 0.4 && wallType(e)) wallsOf(e)[edgeIndex(e.x, e.y)] = 0;
  } else if (kind === 'vann') bane.water[cellIndex(c.x, c.y)] = 0;
  else if (kind === 'gulv' && !thingAt(c)) removeFloor(c.x, c.y);
}

function removeFloor(x, y) {
  bane.floor[cellIndex(x, y)] = bane.water[cellIndex(x, y)] = bane.corner[cellIndex(x, y)] = 0;
  for (const [walls, ex, ey] of [[bane.wallV, x, y], [bane.wallV, x + 1, y], [bane.wallH, x, y], [bane.wallH, x, y + 1]]) walls[edgeIndex(ex, ey)] = 0;
}

let stroke = null;

$('map').addEventListener('pointerdown', (event) => {
  if (event.button !== 0) return;
  const p = kart.where(event);
  if (!inside(p)) return;
  document.activeElement?.blur?.();
  $('map').setPointerCapture(event.pointerId);
  begin();
  stroke = { from: p };
  const c = cellOf(p);
  if (tool.thing || tool.id === 'flytt') {
    // Klikk på noe som er der fra før, velger det i stedet for å lage et nytt.
    const old = tool.thing ? thingAt(c, tool.id) : thingAt(c);
    if (old) {
      kart.selected = stroke.moving = old;
    } else if (tool.thing) {
      if (!bane.floorAt(c.x, c.y)) { stroke = null; before = null; hint(NEED_FLOOR); return; }
      if (tool.id === 'start') bane.things = bane.things.filter((t) => t.type !== 'start');
      const t = { type: tool.id, ...c, ...latest[tool.id] };
      bane.things.push(t);
      kart.selected = stroke.moving = t;
    } else kart.selected = null;
  } else kart.selected = null;
  if (tool.id === 'visk') {
    stroke.kind = eraseKind(p);
    erase(p, stroke.kind);
  }
  if (tool.id === 'skra') {
    if (bane.floorAt(c.x, c.y)) {
      const i = cellIndex(c.x, c.y);
      const corner = nearestCorner(p);
      bane.corner[i] = bane.corner[i] === corner ? 0 : corner;
    } else hint(NEED_FLOOR);
  }
  drag(p);
});

$('map').addEventListener('pointermove', (event) => {
  const p = kart.where(event);
  if (stroke) drag(p);
  else preview(p);
});

function preview(p) {
  const c = cellOf(p);
  kart.preview = null;
  $('map').style.cursor = 'default';
  if (inside(p)) {
    if (tool.style || tool.fill) kart.preview = { kind: 'area', ...c, w: 1, h: 1, colour: tool.swatch ?? tool.tint };
    else if (tool.id === 'skra' && bane.floorAt(c.x, c.y)) kart.preview = { kind: 'corner', ...c, corner: nearestCorner(p) };
    else if (tool.wall) kart.preview = { kind: 'dot', ...cross(p) };
    else if (tool.thing && !thingAt(c, tool.id) && bane.floorAt(c.x, c.y)) kart.preview = { kind: 'icon', name: tool.id, ...c };
    else if ((tool.thing || tool.id === 'flytt') && thingAt(c, tool.thing && tool.id)) $('map').style.cursor = 'grab';
    if (tool.id === 'visk' && eraseKind(p)) $('map').style.cursor = 'pointer';
  }
  redraw();
}

function drag(p) {
  if (tool.style || tool.fill) {
    kart.preview = { kind: 'area', ...areaBetween(clampCell(stroke.from), clampCell(p)), colour: tool.swatch ?? tool.tint };
  } else if (tool.wall) {
    kart.preview = { kind: 'line', type: tool.wall, edges: edgesBetween(cross(stroke.from), cross(p)) };
  } else if (stroke.moving) {
    kart.preview = null;
    const c = clampCell(p);
    const other = thingAt(c, stroke.moving.type);
    if (bane.floorAt(c.x, c.y) && (!other || other === stroke.moving)) Object.assign(stroke.moving, c);
  } else if (tool.id === 'visk' && inside(p)) {
    erase(p, stroke.kind);
  }
  redraw();
}

$('map').addEventListener('pointerup', () => {
  if (!stroke) return;
  const p = kart.preview;
  if (p?.kind === 'area') {
    let dry = true;
    for (let y = p.y; y < p.y + p.h; y++) {
      for (let x = p.x; x < p.x + p.w; x++) {
        const i = cellIndex(x, y);
        if (tool.style) { bane.floor[i] = tool.style; bane.corner[i] = 0; }
        else if (bane.floor[i]) { bane.water[i] = tool.fill; dry = false; }
      }
    }
    if (tool.fill && dry) hint(NEED_FLOOR);
  }
  if (p?.kind === 'line') {
    let placed = 0;
    for (const e of p.edges) {
      const type = bane.edge(e.vertical, e.x, e.y);
      if (type !== 3 && bane.floorAt(e.x, e.y)) { wallsOf(e)[edgeIndex(e.x, e.y)] = tool.wall; placed++; }
    }
    if (!p.edges.length) hint('Hold inne museknappen og dra langs en strek.');
    else if (!placed) hint(tool.wall === 2 ? 'En hemmelig vegg må ha gulv på begge sider, ellers er det ingenting bak den.' : 'Ytterveggene kommer av seg selv. Dra inne i rommet.');
  }
  stroke = null;
  kart.preview = null;
  commit();
});
$('map').addEventListener('pointercancel', () => {
  if (before) bane = Bane.from(JSON.parse(before));
  stroke = before = null;
  kart.selected = kart.preview = null;
  refresh();
});
$('map').addEventListener('pointerleave', () => { if (!stroke) { kart.preview = null; redraw(); } });

// --- Valgene til høyre ---

let context;
function listen(name) {
  context ??= new AudioContext();
  hear(context, name).catch(() => hint('Fikk ikke spilt av lyden.'));
}

function choices(options, value, pick) {
  return make('div', { class: 'choices' }, ...Object.entries(options).map(([key, o]) => {
    const button = make('button', { ariaPressed: String(String(value) === key), onclick: () => pick(key) });
    if (o.css) {
      button.className = 'dot';
      button.style.background = o.css;
      button.title = o.name;
      button.setAttribute('aria-label', o.name);
    } else button.textContent = o.name ?? o;
    return button;
  }));
}
const field = (label, ...children) => make('div', { class: 'field' }, make('span', {}, label), ...children);

function drawSelected() {
  const t = kart.selected;
  const box = $('selected');
  box.hidden = !t;
  if (!t) return;
  const set = (key, value) => change(() => {
    t[key] = value;
    latest[t.type][key] = value;
  });
  const parts = [make('h2', { textContent: TOOLS.find((x) => x.id === t.type).name })];
  if (t.type === 'lampe') {
    parts.push(field('Farge', choices(LAMP_COLOURS, t.colour, (v) => set('colour', v))));
    parts.push(field('Hva gjør den?', choices(LAMP_MODES, t.mode, (v) => set('mode', v))));
  }
  if (t.type === 'portal') {
    parts.push(field('Farge', choices(LAMP_COLOURS, t.colour, (v) => set('colour', v))));
    if (t.to) parts.push(make('p', { textContent: 'Den fører til neste kart, og åpner seg når nøkkelen er satt sammen.' }));
    else if (!bane.portalFrom(t)) parts.push(make('p', { textContent: 'Den trenger en portal til med samme farge.' }));
  }
  if (t.type === 'lyd') parts.push(field('Hvilken lyd?', choices(SOUNDS, t.sound, (v) => { set('sound', v); listen(v); })));
  if (t.type === 'musikk') parts.push(field('Hvilken musikk?', choices(MUSIC, t.music, (v) => { set('music', v); listen(`musikk-${v}`); })));
  const row = make('div', { class: 'row' });
  if (t.type === 'start' || t.type === 'portal') row.append(make('button', { textContent: 'Snu', onclick: () => set('turn', (t.turn + 1) % 4) }));
  row.append(make('button', { textContent: 'Fjern', onclick: removeSelected }));
  parts.push(row);
  box.replaceChildren(...parts);
}

function removeSelected() {
  if (!kart.selected) return;
  change(() => {
    bane.things = bane.things.filter((t) => t !== kart.selected);
    kart.selected = null;
  });
}

function drawMood() {
  if ($('mood').contains(document.activeElement) && document.activeElement.type === 'range') return;
  const s = bane.settings;
  const slider = (id, label, low, high, key) => {
    const input = make('input', {
      type: 'range', id, min: 0, max: 1, step: 0.05, value: s[key],
      oninput: () => { begin(); bane.settings[key] = Number(input.value); redraw(); },
      onchange: () => { commit(); input.blur(); },
    });
    return make('div', { class: 'field' }, make('label', { for: id }, label), input, make('span', {}, make('small', { textContent: low }), make('small', { textContent: high })));
  };
  $('mood').replaceChildren(
    make('h2', { textContent: 'Stemningen' }),
    slider('dark', 'Mørke', 'Lyst', 'Nesten svart', 'darkness'),
    slider('fog', 'Tåke overalt', 'Ingen', 'Tett', 'fog'),
    field('Farge på tåken', choices(FOG_COLOURS, s.fogColour, (v) => change(() => { bane.settings.fogColour = v; }))),
    field('Musikk hele veien', choices({ '': 'Ingen', ...MUSIC }, s.music, (v) => {
      change(() => { bane.settings.music = v; });
      if (v) listen(`musikk-${v}`); else hush();
    })),
    field('Plutselige lyder rundt deg', choices(['Ingen', 'Noen', 'Mange'], s.surprises, (v) => change(() => { bane.settings.surprises = Number(v); }))),
  );
}

// --- Gå inn i rommet ---

let game;
async function enter() {
  hush();
  $('enter').disabled = true;
  $('world').hidden = false;
  $('pause').hidden = true;
  try {
    // 3D-delen lastes først når den trengs, så kartet åpner fort.
    const { HuntGame } = await import('../monstre/jaktspill.js');
    if (!game) {
      game = new HuntGame($('view'));
      game.onLock = (locked) => { $('pause').hidden = locked || !game.running; };
      game.onLight = (on) => { $('safe').hidden = !on; };
      game.onEnd = leave;
    }
    await game.open(bane);
    game.lock();
  } catch (error) {
    leave();
    hint(`Kom ikke inn i rommet: ${error.message}`);
    console.error(error);
  }
  $('enter').disabled = false;
}
function leave() {
  $('world').hidden = true;
  game?.close();
  $('pause').hidden = true;
}
$('enter').addEventListener('click', enter);
$('resume').addEventListener('click', () => { $('pause').hidden = true; game.lock(); });
$('leave').addEventListener('click', leave);

// --- Vinduene ---

function dialog(title, ...content) {
  $('dialog').replaceChildren(make('h2', { textContent: title }), ...content);
  if (!$('dialog').open) $('dialog').showModal();
}
const closeDialog = () => $('dialog').close();

function download() {
  const url = URL.createObjectURL(new Blob([JSON.stringify(bane)], { type: 'application/json' }));
  make('a', { href: url, download: `${bane.name.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'rom'}.json` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function readFile(file) {
  try {
    load(store.add(Bane.from(JSON.parse(await file.text()))));
    closeDialog();
  } catch {
    hint('Den filen er ikke et rom fra rombyggeren.');
    closeDialog();
  }
}

function showRooms(asking) {
  const file = make('input', { type: 'file', accept: '.json', hidden: true, onchange: () => file.files[0] && readFile(file.files[0]) });
  const start = (room, name) => () => { room.name = name; load(store.add(room)); closeDialog(); };
  dialog('Mine rom',
    make('ul', { class: 'list' }, ...store.list().map((r) => (r.id === asking
      ? make('li', {}, make('span', { class: 'open', textContent: `Slette «${r.name}» for alltid?` }),
        make('button', { textContent: 'Slett', onclick: () => { store.remove(r.id); if (r.current) load(store.open()); showRooms(); } }),
        make('button', { textContent: 'Behold', onclick: () => showRooms() }))
      : make('li', {}, make('button', { class: 'open', ariaCurrent: String(r.current), textContent: r.name, onclick: () => { load(store.open(r.id)); closeDialog(); } }),
        make('button', { textContent: 'Slett', onclick: () => showRooms(r.id) }))))),
    make('div', { class: 'row' },
      make('button', { class: 'main', textContent: 'Nytt rom', onclick: start(new Bane(), 'Nytt rom') }),
      make('button', { textContent: 'Lag en kopi', onclick: () => start(Bane.from(bane.toJSON()), `${bane.name} kopi`.slice(0, 40))() }),
      make('button', { textContent: 'Martins kart på nytt', onclick: () => martinsKart().then((room) => start(room, room.name)()).catch(noMap) }),
      make('button', { textContent: 'Nytt eksempel', onclick: start(example(), 'Eksempel') }),
      make('button', { textContent: 'Last ned', onclick: download }),
      make('button', { textContent: 'Åpne fil', onclick: () => file.click() }),
      make('button', { textContent: 'Lukk', onclick: closeDialog }), file));
}
$('rooms').addEventListener('click', () => showRooms());

let sender;
let sendState = 'kobler';
const SEND_TEXT = {
  kobler: 'Kobler til …',
  klar: 'Klar. La denne siden stå åpen mens du henter rommet i brillene.',
  sendt: 'Rommet er sendt til brillene!',
  feil: 'Fikk ikke koblet til. Sjekk at Macen er på nett.',
};
function showSend() {
  sender ??= new Sender(() => bane, (state) => { sendState = state; updateSend(); });
  const link = make('button', {
    textContent: 'Kopier lenke',
    onclick: async () => {
      try {
        await navigator.clipboard.writeText(`${PLAY_PAGE}#${await toCode(bane)}`);
        link.textContent = 'Kopiert';
      } catch { link.textContent = 'Fikk ikke kopiert'; }
    },
  });
  dialog('Til brillene',
    make('p', {}, 'Åpne denne adressen i nettleseren på brillene, og skriv koden:'),
    make('p', {}, make('a', { href: PLAY_PAGE, target: '_blank', textContent: PLAY_PAGE.replace(/^https?:\/\//, '') })),
    make('div', { class: 'code', id: 'sendCode' }),
    make('p', { id: 'sendState' }),
    make('p', {}, 'Koden er den samme neste gang. Har du endret rommet, trykker du bare på ↻ i brillene.'),
    make('div', { class: 'row' },
      make('button', { class: 'main', textContent: 'Ferdig', onclick: closeDialog }),
      make('button', { id: 'sendRetry', textContent: 'Prøv igjen', onclick: () => sender.retry() }), link));
  updateSend();
}
function updateSend() {
  if (!$('sendCode')) return;
  $('sendCode').textContent = sendState === 'klar' || sendState === 'sendt' ? sender.code : '····';
  $('sendState').textContent = SEND_TEXT[sendState];
  $('sendRetry').hidden = sendState !== 'feil';
}
$('send').addEventListener('click', showSend);

// --- Resten ---

$('name').addEventListener('change', () => change(() => { bane.name = $('name').value.trim() || 'Uten navn'; }));
$('name').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('name').blur(); });
$('undo').addEventListener('click', () => travel(past, future));
$('redo').addEventListener('click', () => travel(future, past));
addEventListener('keydown', (e) => {
  if (!$('world').hidden || $('dialog').open || e.target.matches('input:not([type=range])')) return;
  const command = e.metaKey || e.ctrlKey;
  if (command && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    if (e.shiftKey) travel(future, past); else travel(past, future);
  } else if (e.key === 'Backspace' || e.key === 'Delete') removeSelected();
  else if (e.key === 'Escape') { kart.selected = null; refresh(); }
});
new ResizeObserver(() => { kart.resize(); redraw(); }).observe($('board'));

const noMap = () => hint('Fikk ikke hentet Martins kart. Last siden på nytt for å prøve igjen.');

drawTools();
hint();
kart.resize();
refresh();
// Kartet fra arket legges inn blant rommene første gang. De andre rommene er fortsatt under «Mine rom».
martinsKart().then((room) => {
  room.name = 'Martins kart med nøkkelen';
  const added = store.addOnce('martins-kart-2', room);
  if (added) load(added);
}).catch(noMap);
