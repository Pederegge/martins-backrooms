// Kortspillet i APEduction TV: skjermene. Reglene er i kort.js, studioet i lager.js, og hva som går an i app.js. Her er bare det man ser og trykker på.
// Kampen er et kart sett ovenfra (kartet.js). Man trykker på et kort nederst og så på stedet, eller drar kortet dit. Det spilleren ser, ligger i hjørnet, se eyes i tv.js.
import { canFilm, fileOf, save, share as shares } from './filmen.js';
import { COMBOS, SKINS, crowdText, listOf, power, starsOf } from '../verden/tvting.js';
import { app, store } from './app.js';
import { CARDS, READY, RULES, STAGES, autoDeck, card, deckOf, has, messageOf, placeOf, wrong } from './kort.js';
import { rank, stars } from './lager.js';
import { FRAME, I, back, body, costOf, face, kindOf, mon, nameOfCard, pic, priceToGet, saysOf } from './kortet.js';
import { DYE, Field, picture } from './kartet.js';
import { album } from './avis.js';
import { Help } from './hjelp.js';
import { at as frameAt, lasts } from './reprise.js';
import { themeOf } from '../verden/klestema.js';

const $ = (q, e = document) => e.querySelector(q); const $$ = (q, e = document) => [...e.querySelectorAll(q)];
const KEEP = 'apeduction.tv.kortspill'; const mine = (() => { try { return JSON.parse(localStorage.getItem(KEEP)) ?? {}; } catch { return {}; } })();
mine.shows ??= 0;
const keep = () => { try { localStorage.setItem(KEEP, JSON.stringify(mine)); } catch { /* da huskes det ikke */ } };
const own = () => store.now.own; const purse = () => stars(store.now); const look = () => ({ coat: store.now.coat, entrance: store.now.entrance });
const buzz = (n) => { try { navigator.vibrate?.(n); } catch { /* ingen vibrasjon */ } };
const starry = (n) => `<span class="stjerner">${n}${I.stjerne}</span>`;

let chiefs = [], field = null, late = [], had = new Set(), swapping = false, idle = 0, d = null, held = false;
let stage = null, run = null, redeal = false, book = null;   // stedet kartet er bygget til, boka den hører til, og om en ny stokk skal deles ut
let tab = 0, chosen = null, big = 'kart', spot = null, aim = null, asked = null;   // kortet som er valgt ({ k, i }), hva som er stort, plassen man ser på, og kampen man alt har valgt nivå til
let link = { page() {}, leave() {}, plan: () => null }; // det tv.js gir oss
const clockNow = () => performance.now() / 1000;

// Det som kan bygges i Build to survive, som GEAR i verden/forsvar.js. Prisene kommer fra spillet.
const GEAR = {
  darts: { name: 'Darts', note: 'Fast shots', price: 30, far: 11, ends: { tre: ['Triple darts', 'Three at once'], sov: ['Sleepy darts', 'Slows them'] } },
  coconuts: { name: 'Coconuts', note: 'Hits many', price: 35, far: 12, ends: { ild: ['Fire nuts', 'Burns them'], mer: ['Big boom', 'Hits even more'] } },
  spikes: { name: 'Spikes', note: 'Hurts feet', price: 20, path: true, far: 1.35, ends: { ild: ['Fire pit', 'Sets them on fire'], mer: ['Big spikes', 'Hurts double'] } },
  honey: { name: 'Honey', note: 'Slows them', price: 15, path: true, far: 1.9, ends: { bier: ['Honey bees', 'They sting!'], mer: ['Super sticky', 'Almost stuck'] } },
  wall: { name: 'Wall', note: 'Stops them', price: 25, path: true, far: 0, ends: { torn: ['Thorn wall', 'Hits back'], mer: ['Giant wall', 'Twice as strong'] } },
};
const LOOKS = ['spikes', 'honey', 'wall', 'coconuts', 'darts']; // rekkene i taarn.webp
const LEVELS = [['Banana walk', 'Slow monsters. Good for a first try.', '#4f8a22'], ['Jungle night', 'The way it was made.', '#1c7f8c'], ['Wild', 'Tougher, faster, and louder.', '#b5660c'], ['Savage', 'You both have to be good.', '#c8432a'], ['Legend', 'Almost nobody gets through this.', '#7a2ea0']];
const WINS = ['The nest is safe', 'What a night!', 'WILD victory!', 'SAVAGE victory!', 'LEGENDS!'];
const MOOD = [[80, 'WILD!'], [58, 'Loud'], [36, 'Warm'], [16, 'Quiet'], [0, 'Asleep']];
const SAND = [[25.6, 20.6], [40.4, 20.6], [46.6, 27], [46.6, 38.4], [39.6, 45.6], [26.4, 45.6], [19.4, 38.4], [19.4, 27]]; // sanden i arenaen
const POOL = [[30, 28], [36, 28], [36, 30], [38, 30], [38, 36], [36, 36], [36, 38], [30, 38], [30, 36], [28, 36], [28, 30], [30, 30]]; // vannet midt i
const isGear = (k) => Object.hasOwn(GEAR, k); const priceOf = (k) => (isGear(k) ? d?.x?.o?.[k] ?? GEAR[k].price : app.price(k) ?? costOf(k, own()));

// --- Kampen ---

const waitOf = (k, s) => (mon(k) ? s.x.s === 'slag' && !k.startsWith('b_') ? 'en' : 'neste' : k.startsWith('m_') ? s.x.s === 'slag' ? 'mutant' : 'neste' : k);
// Hvorfor kortet ikke går nå, eller null.
function stops(k) {
  if (isGear(k)) { const less = priceOf(k) - d.x.g[2]; return less > 0 ? `${less} more bananas` : null; }
  const m = messageOf(k, d); if (typeof m === 'string') return m;
  if (['skall', 'raseri', 'reklame'].includes(k) && d.x.s !== 'slag') return 'Save it for the fight'; if (k.startsWith('m_') && d.x.s === 'slag' && !d.m.length) return 'Nobody to change yet';
  if (k === 'liv' && d.h >= 5) return 'The ape has enough lives'; if (k === 'skall' && d.j.length >= power(own(), 'skall', 'most')) return 'One peel at a time'; if (!d.l && !mon(k) && !k.startsWith('m_')) return 'Not right now';
  const w = d.c[waitOf(k, d)]; if (w > .3) return `Ready in ${Math.ceil(w)}`;
  const p = app.price(k); return p > d.w ? `${p - d.w} more coins` : null;
}
const suits = (want, k) => (want === 'm_' ? k.startsWith('m_') : want === k);
const pairs = (k) => COMBOS.some((c) => !had.has(c.k) && late.some((o) => (suits(c.cards[0], o.k) && suits(c.cards[1], k)) || (suits(c.cards[1], o.k) && suits(c.cards[0], k))));

// Hva kortet må legges på: en plass, en av stiene, sanden, et monster eller ingenting.
const wants = (k) => (isGear(k) ? 'plass' : k.startsWith('a_') ? (stage === 'build' ? 'sti' : 'sand') : k.startsWith('m_') ? (d?.x?.s === 'slag' ? 'monster' : null) : k === 'skall' ? (stage === 'build' ? 'sti' : 'sand') : ['liv', 'evne'].includes(k) ? 'sand' : null);
const asks = (k) => ({ plass: GEAR[k]?.path ? 'Put it on a glowing spot on a path' : 'Put it on a glowing spot beside a path', sti: k === 'skall' ? 'Drop it on a path' : 'Put it on the path it should come down', sand: k.startsWith('a_') ? 'Put it where it should dig itself up' : 'Put it where it should land', monster: 'Put it on the monster to change' }[wants(k)] ?? '');
const hint = (() => { let t; return (words, bad = false, ms = 2600) => { const h = $('#sier'); h.textContent = words; h.className = bad ? 'bad' : ''; clearTimeout(t); if (words && ms) t = setTimeout(() => { said = false; advise(); }, ms); said = Boolean(words); if (!words) advise(); }; })();
// Hjelpen underveis, fra hjelp.js: ett råd om gangen, og det den peker på, lyser. En beskjed om noe du nettopp gjorde, går foran.
const help = new Help(); let said = false;
const NEAR = { kort: '#rad', bytte: '#bytte', start: '#aapne', mynter: '.pung', seere: '.se', kart: '#kart' };
function advise() { const o = chosen || !stage ? null : help.hint, h = $('#sier'), at = o && $(NEAR[o.near]); for (const e of $$('.pek')) if (e !== at) e.classList.remove('pek'); at?.classList.add('pek'); if (said) return; const words = chosen ? asks(chosen.k) : o?.says ?? ''; if (h.textContent !== words) h.textContent = words; h.className = o ? 'raad' : ''; }
const NAMES = { arena: 'Gladiator', boss: 'Boss rush', build: 'Build to survive' }; const goal = (words) => { if (words) shout(NAMES[stage], words, 6000); };
const shoutIn = (r, big1, small = '', ms = 2200) => { r.classList.toggle('lenge', ms > 3000); r.hidden = true; void r.offsetWidth; r.innerHTML = '<b></b>'; $('b', r).textContent = big1; r.append(small); r.hidden = false; clearTimeout(r.t); r.t = setTimeout(() => { r.hidden = true; }, ms); };
const shout = (big1, small, ms) => shoutIn($('#rop'), big1, small, ms);

const gearCard = (k) => { const g = GEAR[k]; return `<button type="button" class="c help bygg ${g.path ? 'sti' : ''}" data-k="${k}" aria-label="${g.name}, ${priceOf(k)} bananas. ${g.note}"><span class="art"><span class="tn" style="background-position: 0 ${LOOKS.indexOf(k) * 25}%"></span></span>${FRAME.show}<b class="navn"><span>${g.name}</span></b><span class="pris"><b>${priceOf(k)}</b></span><span class="bunn"><span class="ord">${g.note}</span></span></button>`; };
const building = () => stage === 'build' && tab === 0;
const lead = () => (d?.x?.b && !d.x.y && d.x.s !== 'slag' && app.boss && typeof messageOf(app.boss, d) !== 'string' ? app.boss : null); // bossen som kan settes inn nå
// Raden nederst: i Build to survive er byggekortene først, og resten bak en knapp. Ellers er det hånden.
function row() {
  if (!stage) return; const cards = building() ? null : app.hand?.cards ?? []; const chief = building() ? null : lead();
  $('#faner').innerHTML = (stage === 'build' ? ['Build', 'Cards'].map((n, i) => `<button type="button" data-tab="${i}" aria-pressed="${i === tab}">${n}</button>`).join('') : `<button type="button" data-kort>My cards</button>`) + (cards ? `<button type="button" class="smal" id="bytt" aria-pressed="${swapping}" aria-label="Swap a card">${I.bytt}<i></i></button>` : '') + '<span class="pung"><i></i><b></b></span>';
  const list = cards ? cards.map((k, i) => (k ? face(k, { own: own(), attr: `data-i="${i}" aria-label="${nameOfCard(k)}, ${costOf(k, own())} coins. ${saysOf(k)}"` }) : back())) : Object.keys(GEAR).map(gearCard); if (chief) list.unshift(face(chief, { attr: 'data-i="boss"', cls: 'tips' }));
  $('#rad').className = `rad ${list.length > 5 ? 'mange' : ''}`; $('#rad').innerHTML = list.join(''); row.key = keyOf(); dim();
}
const keyOf = () => [stage, tab, building() ? '' : app.hand?.cards.join(), building() ? '' : lead()].join('|');
function dim() {
  if (!d?.x || !$('.pung b')) return; const ban = building(), tip = !ban && idle > 14 ? tipCard() : -1; $('.pung i').className = ban ? 'ban' : 'mynt'; $('.pung b').textContent = ban ? d.x.g[2] : d.w;
  $$('#rad .c[data-k]').forEach((e) => { const { k, i } = e.dataset; e.classList.toggle('dyr2', !swapping && Boolean(stops(k))); e.classList.toggle('valgt', chosen !== null && chosen.k === k && String(chosen.i) === String(i)); if (!ban) { e.classList.toggle('kombo', pairs(k)); if (i !== 'boss') e.classList.toggle('tips', Number(i) === tip && !swapping); } });
  const b = $('#bytt i'); if (b) b.style.transform = `scaleX(${1 - (app.hand?.rest ?? 0) / RULES.swaps})`;
}
// Det kortet vi peker på når ingen har gjort noe på en stund.
function tipCard() { const able = (app.hand?.cards ?? []).map((k, i) => [k, i]).filter(([k]) => k && !stops(k)); const need = d.x.s !== 'slag' ? (d.x.v?.length ? null : (k) => mon(k)) : (d.v ?? 0) > 40 || d.h <= 1 ? (k) => card(k).helps : d.v < -40 ? (k) => mon(k) || k.startsWith('m_') || k === 'raseri' : null; return need ? able.find(([k]) => need(k))?.[1] ?? -1 : -1; }

const drop = () => { chosen = null; if (!said || !$('#sier').className) hint(''); };
function choose(k, i) {
  idle = 0; spot = null; built();
  if (swapping) { swapMode(false); if (i === 'boss' || isGear(k)) return; if (app.swap(i)) buzz(10); else hint('You can swap again in a moment', true); return; }
  if (chosen?.k === k && chosen.i === i) { drop(); dim(); return; }
  const why = stops(k); if (why) { drop(); hint(why, true); shake(k, i); dim(); return; }
  if (!wants(k)) { chosen = null; send({ k, i }); dim(); return; }
  chosen = { k, i }; if (big !== 'kart') swap(); hint(asks(k), false, 0); $('#pause').hidden = true; $('#spill').classList.add('velger'); buzz(8); dim();
}
const cardEl = (k, i) => $(i === undefined ? `#rad [data-k="${k}"]` : `#rad [data-i="${i}"]`);
const shake = (k, i) => cardEl(k, i)?.animate?.([{ translate: '0' }, { translate: '-6px' }, { translate: '6px' }, { translate: '0' }], 220);
const swapMode = (on) => { swapping = on; document.body.classList.toggle('bytter', on); $('#bytt')?.setAttribute('aria-pressed', on); if (on) { chosen = null; hint('Tap the card you want to swap', false, 6000); } else if ($('#sier').textContent.startsWith('Tap the card you')) hint(''); dim(); };

// Kortet blir til en melding. at er stedet, eller nummeret på monsteret. Det blir på hånden til spillet har sagt ja.
function send({ k, i }, at = {}) {
  if (!app.live || !d?.x) return false; idle = 0;
  if (isGear(k)) { app.tell({ a: 'gjor', k: 'bygg', t: k, ...at }); drop(); dim(); buzz(12); return true; }
  const why = stops(k); if (why) { hint(why, true); return false; }
  if (!app.play(i, at)) return false; drop(); dim(); buzz(14); return true;
}
const round = (n) => Math.round(n * 100) / 100;
function put(px, py) {
  if (!d?.x || !field) return false; const slots = link.plan()?.i ?? [];
  if (!chosen) { if (stage !== 'build') return false; const near = (list) => list.map(([a, b, i]) => { const [u, v] = field.spot(a, b); return [Math.hypot(u - px, v - py), i]; }).sort((a, b) => a[0] - b[0])[0]; const on = near(d.x.d.map((b) => [b[0], b[1], b[5]])); spot = on && on[0] < 34 ? on[1] : null; built(); if (spot === null && near(slots.map(([a, b], i) => [a, b, i]))?.[0] < 26) hint('Pick something to build first'); return false; }
  const t = target(px, py); if (!t.ok) { hint(t.why, true); return false; }
  return send(chosen, t.i === undefined ? { x: round(Math.max(.1, t.x)), z: round(Math.max(.1, t.z)) } : { i: t.i });
}
const nearestOn = (line, x, z, shut) => { let best = [1e9, x, z]; for (let i = shut ? 0 : 1; i < line.length; i++) { const a = line.at(i - 1), b = line[i], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))), u = a[0] + dx * t, v = a[1] + dz * t, far = Math.hypot(u - x, v - z); if (far < best[0]) best = [far, u, v]; } return best; };
const inPool = (x, z) => (x > 28 && x < 38 && z > 30 && z < 36) || (x > 30 && x < 36 && z > 28 && z < 38);
const inSand = (x, z) => SAND.every((b, i) => { const a = SAND.at(i - 1); return (b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0]) >= 0; });
// Der brikken lander om du slipper nå. Den hopper til nærmeste ledige plass, sti, sand eller monster, akkurat slik spillet selv gjør.
function target(px, py, k = chosen?.k) {
  const [x, z] = field.ground_(px, py), want = wants(k), far = 7;
  if (want === 'monster') { const i = field.foeAt(px, py), f = i === null ? null : [...field.figures.values()].find((o) => o.foe === i && !o.ape); return f ? { ok: true, i, x: f.x, z: f.z } : { ok: false, x, z, why: d.m.length ? 'Closer to a monster' : 'No monsters out there yet' }; }
  if (want === 'plass') { const q = free(link.plan()?.i ?? [], k).map(([o]) => [Math.hypot(o[0] - x, o[1] - z), o]).sort((a, b) => a[0] - b[0])[0]; return q && q[0] < far ? { ok: true, x: q[1][0], z: q[1][1] } : { ok: false, x, z, why: q ? `${GEAR[k].name} go on a glowing spot` : 'Every spot is taken' }; }
  if (want === 'sti') { const q = (link.plan()?.l ?? []).map((l, n) => [...nearestOn(l, x, z), n]).sort((a, b) => a[0] - b[0])[0]; return q && q[0] < far + 2 ? { ok: true, x: q[1], z: q[2], lane: q[3] } : { ok: false, x, z, why: 'Drop it on a path' }; }
  if (want === 'sand') {
    let [u, v] = [x, z]; if (!inSand(u, v)) { const q = nearestOn(SAND, u, v, true); if (q[0] > 5) return { ok: false, x, z, why: 'Drop it on the sand' }; [, u, v] = q; }
    if (inPool(u, v)) { const q = nearestOn(POOL, u, v, true), n = q[0] || 1; [u, v] = [q[1] + ((q[1] - u) / n) * .8, q[2] + ((q[2] - v) / n) * .8]; } // ikke i vannet
    if (k.startsWith('a_')) for (const [a, b] of d.p) { const n = Math.hypot(u - a, v - b); if (n < 5) { [u, v] = [a + (u - a) / (n || 1) * 5.1, b + (v - b) / (n || 1) * 5.1]; if (!inSand(u, v)) return { ok: false, x, z, why: 'Too close to the ape' }; } }
    return { ok: true, x: u, z: v };
  }
  return { ok: true, x, z };
}
const here = (e) => { const r = $('#kart').getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; return x > 0 && y > 0 && x < r.width && y < r.height ? [x, y] : null; };
// Kartet og det spilleren ser, bytter plass. Rammen er den samme, så bildet slipper å bygges på nytt.
function swap() { big = big === 'kart' ? 'oyne' : 'kart'; for (const k of ['kart', 'oyne']) { $(`#${k}`).classList.toggle('stor', big === k); $(`#${k}`).classList.toggle('liten', big !== k); } $('#bytte').setAttribute('aria-label', big === 'kart' ? "Make the player's view big" : 'Make the map big'); field?.fit(); if (big !== 'kart') { help.did('oyne'); drop(); spot = null; built(); dim(); } share(); }
// Når spillet selv tegner kartet, ligger rammen bak alt, og får vite hvilket bilde som er stort, hvilket utsnitt av kartet som vises, og hvor det lille bildet er. Lerretet over har bare merkene.
const cutOf = () => { if (!field?.w) return null; const { ox, oy, k, w, h } = field, m = $('#midten').getBoundingClientRect(), t = $(big === 'kart' ? '#oyne' : '#kart').getBoundingClientRect(), n = (v) => Math.round(v * 100) / 100; return { stor: big, kart: [-ox / k, -oy / k, w / k, h / k].map(n), liten: $('#oyne').hidden || $('#spill').classList.contains('drar') ? null : [t.left - m.left, t.top - m.top, t.width, t.height].map(n) }; };
function share() { const c = cutOf(), key = JSON.stringify(c); if (c && key !== share.key) { share.key = key; link.cut?.(c); } }
$('#kart').addEventListener('click', (e) => { if (performance.now() - dropped < 80) return; if (big !== 'kart') swap(); else put(...here(e) ?? [-99, -99]); });
for (const b of ['#oynetrykk', '#bytte']) $(b).addEventListener('click', () => { buzz(8); swap(); });
addEventListener('keydown', (e) => { if (stage && !$('#oyne').hidden && !$('#spill').inert && !e.repeat && (e.key === 'm' || e.key === 'M')) swap(); });
$('#faner').addEventListener('click', (e) => { const t = e.target.closest('[data-tab]'); if (t) { tab = Number(t.dataset.tab); drop(); if (swapping) swapMode(false); row(); } else if (e.target.closest('#bytt')) { idle = 0; if (!swapping && app.hand?.rest > 0) { hint(`Ready in ${Math.ceil(app.hand.rest)}`, true); return; } swapMode(!swapping); } else if (e.target.closest('[data-kort]')) deckPage('stokk'); });

// Dra ut som i nettsjakk: brikken løftes fra kortet og følger fingeren, litt over den, så du ser hvor den lander. Slipp, så står den der.
// Et trykk velger kortet i stedet, og da kan du trykke på stedet, eller dra på kartet til den står riktig. Hold viser kortet stort.
const piece = $('#brikke'); let dropped = -999;
const figureOf = (k) => (isGear(k) ? `<i class="tn" style="background-position: 0 ${LOOKS.indexOf(k) * 25}%"></i>` : mon(k) ? `<img src="bilder/h-${body(k.slice(2))}.webp" alt="">` : `<img class="rund" src="${pic(k)}" alt="">`);
function lift(k) { const boss = k.startsWith('b_'); piece.innerHTML = figureOf(k); piece.className = `brikke ${mon(k) ? 'dyr' : isGear(k) ? 'bygg' : ''} ${boss ? 'sjef' : ''}`; piece.hidden = false; piece.getAnimations().forEach((a) => a.cancel()); $('#spill').classList.add('drar'); share(); }
const place = (x, y) => { piece.x = x; piece.y = y; piece.style.transform = `translate(${x}px, ${y}px)`; };
function carry(e, k) {
  const r = $('#kart').getBoundingClientRect(), raise = e.pointerType === 'mouse' ? 0 : 46, px = e.clientX - r.left, py = e.clientY - r.top - raise;
  const on = big === 'kart' && field && px > 0 && px < r.width && py > 0 && e.clientY < r.bottom; aim = on && d?.x ? { ...target(px, py, k), k } : null; piece.classList.toggle('feil', aim?.ok === false); piece.classList.toggle('ute', !aim);
  if (!aim?.ok || !wants(k)) { place(e.clientX, e.clientY - raise); piece.fast = ''; return; }
  const [x, y] = field.spot(aim.x, aim.z), key = isGear(k) || aim.i !== undefined ? `${aim.x},${aim.z}` : ''; if (key && key !== piece.fast) buzz(6); piece.fast = key;
  place(r.left + x + (key ? 0 : (px - x) * .25), r.top + y - 8 + (key ? 0 : (py - y) * .25));
}
// Slipp: brikken settes ned og blir stående til spillet har svart, eller den går tilbake til kortet.
function lay(k, i, ok) {
  const [x, y] = [piece.x, piece.y], was = `translate(${x}px, ${y}px)`; $('#spill').classList.remove('drar'); share(); cardEl(k, i)?.classList.remove('loftet'); const gone = (a) => a.finished.then(() => { piece.hidden = true; }, () => {});
  if (ok) { if (field && aim) field.ring(aim.x, aim.z, '#fff2c4', 1.3); gone(piece.animate([{ transform: `${was} scale(1.12)` }, { transform: `translate(${x}px, ${y + 8}px) scale(.96)`, offset: .2 }, { transform: `translate(${x}px, ${y + 8}px)`, offset: .3, opacity: 1 }, { transform: `translate(${x}px, ${y + 8}px)`, opacity: 0 }], 700)); } else { const c = cardEl(k, i)?.getBoundingClientRect(); gone(piece.animate([{ transform: was }, { transform: c ? `translate(${c.left + c.width / 2}px, ${c.top + c.height * .6}px) scale(.6)` : was, opacity: .3 }], { duration: 190, easing: 'ease-in' })); }
  aim = null;
}
{ let g = null; const box = $('#rad');
  const of = (c) => ({ k: c.dataset.k, i: c.dataset.i === undefined ? undefined : c.dataset.i === 'boss' ? 'boss' : Number(c.dataset.i) });
  box.addEventListener('pointerdown', (e) => { const c = e.target.closest('.c[data-k]'); if (!c || !e.isPrimary || g) return; const o = of(c); g = { ...o, x: e.clientX, y: e.clientY, id: e.pointerId, moved: false }; held = false; if (!isGear(o.k)) g.t = setTimeout(() => { if (g && !g.moved) { held = true; g = null; drop(); one(o.k, 'spill'); } }, 480); });
  $('#kart').addEventListener('pointerdown', (e) => { if (chosen && big === 'kart' && e.isPrimary && !g) g = { ...chosen, x: e.clientX, y: e.clientY, id: e.pointerId, moved: false }; });
  addEventListener('pointermove', (e) => {
    if (!g || e.pointerId !== g.id) return;
    if (!g.moved) {
      if (Math.hypot(e.clientX - g.x, e.clientY - g.y) < 9) return; clearTimeout(g.t); const { k, i } = g, why = swapping ? '' : stops(k);
      if (swapping || why) { g = null; if (why) { hint(why, true); shake(k, i); } return; }
      g.moved = true; g.back = big !== 'kart'; if (!wants(k)) { drop(); if (g.back) swap(); hint('Let go to play it', false, 0); } else if (!(chosen?.k === k && chosen.i === i)) choose(k, i); lift(k);
    }
    cardEl(g.k, g.i)?.classList.add('loftet'); carry(e, g.k);
  });
  const up = (e) => {
    if (!g || e.pointerId !== g.id) return; clearTimeout(g.t); const { moved, k, i, back: eyes } = g; g = null; if (!moved) return; dropped = performance.now();
    let ok = false; const me = wants(k) ? chosen : { k, i }; if (e.type === 'pointerup' && aim && me) { if (aim.ok) ok = send(me, !wants(k) ? {} : aim.i === undefined ? { x: round(Math.max(.1, aim.x)), z: round(Math.max(.1, aim.z)) } : { i: aim.i }); else hint(aim.why, true); }
    if (!ok) { drop(); dim(); } lay(k, i, ok); if (eyes) setTimeout(() => { if (stage && big === 'kart' && !chosen && !g) swap(); }, ok ? 1100 : 300);
  };
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
  box.addEventListener('click', (e) => { const c = e.target.closest('.c[data-k]'); if (!c || held || performance.now() - dropped < 80) return; const { k, i } = of(c); choose(k, i); });
  box.addEventListener('contextmenu', (e) => e.preventDefault()); $('#kart').addEventListener('contextmenu', (e) => e.preventDefault()); }

// Det som er bygd på plassen du trykket på: sterkere, eller ned igjen.
function built() {
  const box = $('#bygd'), b = spot === null ? null : d?.x?.d?.find((o) => o[5] === spot); box.hidden = !b; if (!b) { spot = null; built.key = ''; return; }
  const [x, z, kind, lvl, , i, price, gets, ends] = b, g = GEAR[kind], coins = d.x.g[2], key = [i, lvl, coins >= price].join(); if (key === built.key) return; built.key = key; const tag = (n) => `<span class="p">${n}<i class="ban"></i></span>`, no = coins < price ? 'disabled' : '';
  box.innerHTML = `<h3>${g.name}<small>Level ${lvl} of 3</small></h3><div>${ends ? ends.map((t) => `<button type="button" data-opp="${t}" ${no}>${g.ends[t]?.[0] ?? 'Stronger'} ${tag(price)}<small>${g.ends[t]?.[1] ?? ''}</small></button>`).join('') : lvl < 3 ? `<button type="button" data-opp ${no}>Make it stronger ${tag(price)}<small>Level ${lvl + 1}</small></button>` : ''}<button type="button" class="ro" data-ned>Take down<small>${tag(`+${gets}`)}</small></button></div>`;
  box.onclick = (e) => { const o = e.target.closest('[data-opp]'), n = e.target.closest('[data-ned]'); if (o) { if (o.dataset.opp) field.ends[i] = Object.keys(g.ends).indexOf(o.dataset.opp); app.tell?.({ a: 'gjor', k: 'opp', i, ...(o.dataset.opp && { t: o.dataset.opp }) }); buzz(16); } else if (n) { app.tell?.({ a: 'gjor', k: 'selg', i }); field.poof(x, z, '#c98a56'); spot = null; built(); } };
}

// --- Det som lyser på kartet ---

const free = (slots, k) => slots.map((q, i) => [q, i]).filter(([q, i]) => Boolean(q[2]) === Boolean(GEAR[k].path) && !d.x.d.some((b) => b[5] === i));
function under(f) {
  if (!d?.x) return; const { pen } = f, plan = link.plan(), beat = .55 + .35 * Math.sin(f.time * 5), k = chosen?.k, want = k && wants(k); const flat = f.place === 'arena' ? .68 : .9;
  const oval = (x, z, r, fill, line) => { const [a, b] = f.spot(x, z), q = r * f.unit; pen.beginPath(); pen.ellipse(a, b, q, q * flat, 0, 0, 7); if (fill) { pen.fillStyle = fill; pen.fill(); } if (line) { pen.strokeStyle = line; pen.stroke(); } };
  const at = aim?.ok ? [aim.x, aim.z] : null; pen.lineWidth = 3;
  if (f.place === 'arena') {
    if (want === 'sand') { pen.save(); pen.globalAlpha = .16 + .1 * beat; pen.fillStyle = '#9dff6a'; pen.beginPath(); for (const p of SAND) pen.lineTo(...f.spot(...p)); pen.closePath(); pen.fill(); pen.globalAlpha = .9; pen.strokeStyle = '#c9ff9a'; pen.setLineDash([9, 7]); pen.lineDashOffset = -f.time * 22; pen.stroke(); pen.restore(); if (k.startsWith('a_')) for (const me of f.figures.values()) if (me.ape) { const [a, b] = f.spot(me.x, me.z), [c] = f.spot(me.x + 5, me.z); pen.beginPath(); pen.ellipse(a, b, c - a, (c - a) * .82, 0, 0, 7); pen.fillStyle = '#ff3a1e30'; pen.fill(); pen.strokeStyle = '#ff7a5a'; pen.setLineDash([6, 6]); pen.stroke(); pen.setLineDash([]); } }
    const { v, p = [] } = d.x; (v ?? []).forEach((q, i) => p[i] && f.thing([p[i][0], p[i][1], q]));
  } else {
    if (want === 'plass') for (const [q] of free(plan?.i ?? [], k)) oval(q[0], q[1], 1.2, `rgba(190,255,120,${.25 + .3 * beat})`, '#f0ffd0');
    if (want === 'sti') for (const [n, l] of (plan?.l ?? []).entries()) { pen.save(); pen.globalAlpha = aim?.ok ? (aim.lane === n ? .9 : .15) : .35 + .3 * beat; pen.strokeStyle = '#ffb02e'; pen.lineWidth = f.unit * .8; pen.lineCap = pen.lineJoin = 'round'; pen.beginPath(); for (const p of l) pen.lineTo(...f.spot(...p)); pen.stroke(); pen.restore(); }
    const b = spot !== null && d.x.d.find((o) => o[5] === spot); const see = b ? [b[0], b[1], GEAR[b[2]].far] : at && want === 'plass' && !GEAR[k].path ? [...at, GEAR[k].far] : null; if (see) { const [a, c] = f.spot(see[0], see[1]), [e] = f.spot(see[0], see[1] + (see[2] || 2)); pen.beginPath(); pen.ellipse(a, c, e - a, (e - a) * .9, 0, 0, 7); pen.fillStyle = '#ffffff22'; pen.fill(); pen.lineWidth = 2; pen.strokeStyle = '#ffffffb0'; pen.stroke(); }
  }
  if (aim) { const n = isGear(k) ? 1.5 : want === 'monster' ? 1.5 : 1.1; oval(aim.x, aim.z, n, aim.ok ? '#d8ff9a66' : '#ff3a1e55', aim.ok ? '#f4ffd8' : '#ff7a5a'); oval(aim.x, aim.z, n * (.35 + .5 * ((f.time * 1.4) % 1)), null, aim.ok ? '#ffffffb0' : '#ff7a5a80'); }
  if (want === 'monster') for (const o of f.figures.values()) if (!o.ape && !o.strain) oval(o.x, o.z, 1 + .12 * beat, null, DYE[k.slice(2)]);
}
// Over hver hule står det hvem som kommer derfra i neste bølge.
function above(f) {
  if (stage !== 'build' || !d?.x || d.x.s === 'slag') return; const { pen } = f; (link.plan()?.l ?? []).forEach((l, n) => { const list = (d.x.q ?? []).filter((q) => q[2] === n); if (!list.length) return; const [x, y] = f.spot(...l.at(-1)), w = list.length * 34 + 6, left = Math.max(4, Math.min(f.w - w - 4, x - w / 2)), top = Math.max(4, y - 50); pen.fillStyle = '#1b0f07e0'; pen.beginPath(); pen.roundRect(left, top, w, 35, 9); pen.fill(); pen.strokeStyle = '#ff8d5c'; pen.lineWidth = 2; pen.stroke(); list.forEach(([k, many], i) => { const m = picture(`m-${body(k)}.webp`), a = left + 4 + i * 34; if (m.complete && m.naturalWidth) pen.drawImage(m, a, top + 2, 30, 30); f.text(`${many}`, a + 26, top + 27, 14, '#fff2d4'); }); });
}
// Fellene ligger på tvers av stien.
function lean(x, z) { let best = [1e9, 0]; for (const l of link.plan()?.l ?? []) for (let i = 1; i < l.length; i++) { const [a, b] = [l[i - 1], l[i]], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))), far = Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z); if (far < best[0]) best = [far, Math.atan2(dz, dx)]; } const a = best[1]; return best[0] > 1.5 ? 0 : a > Math.PI / 2 ? a - Math.PI : a < -Math.PI / 2 ? a + Math.PI : a; }
// Spillet sier ikke hvem tårnene skyter på. Mister noen helse nær et tårn, var det tårnet.
function volleys(was) { if (!was?.x?.d?.length) return; for (const m of d.m) { const o = was.m.find((q) => q[6] === m[6] && q[4] === m[4]); if (!o || m[5] >= o[5] || d.p.some((a) => Math.hypot(a[0] - m[0], a[1] - m[1]) < 3)) continue; const t = d.x.d.filter((b) => ['darts', 'coconuts'].includes(b[2])).map((b) => [Math.hypot(b[0] - m[0], b[1] - m[1]), b]).filter(([far, b]) => far < GEAR[b[2]].far + 1).sort((a, b) => a[0] - b[0])[0]; if (t) field.shoot([t[1][0], t[1][1]], [m[0], m[1]], t[1][2] === 'coconuts' ? 'nut' : 'dart', t[1][2] === 'coconuts' ? .5 : .22); } }

// --- Hvordan det står ---

const named = (n = d.e) => (stage === 'boss' ? `Boss ${n}` : `Wave ${n}`);
function pause() {
  $('#spill').classList.toggle('velger', chosen !== null);
  const p = $('#pause'), { s } = d.x, calm = s !== 'slag' && !chosen && spot === null; p.hidden = !calm || !$('#gjett').hidden || clockNow() - wonAt < 9; if (p.hidden) return;
  const v = d.x.v ?? [], build = stage === 'build', most = stage === 'boss' ? 2 : 3; $('span', p).textContent = d.z ? 'Paused' : s === 'sverd' ? 'Waiting for the sword' : s === 'premie' && !build ? 'The ape picks a prize' : build ? '' : v.length ? `${v.length} of ${most} waiting` : d.x.b && stage === 'arena' ? 'Boss wave next' : 'Pick who comes next';
  $('#aapne').hidden = s !== 'pause'; $('#aapne').textContent = `Start ${named(d.e + 1).toLowerCase()} (${d.x.w})`; const l = $('.roligere', p); l.hidden = !(build && d.x.l?.[1]); if (!l.hidden) l.textContent = `Level ${d.x.l[0]}`;
}
function numbers(was) {
  if (d.f) $('#seere').textContent = crowdText(d.f[0]); if (d.y && d.y[0] !== numbers.why && clockNow() - (numbers.at ?? -9) > 3) { numbers.why = d.y[0]; numbers.at = clockNow(); const [, words, n] = d.y, h = $('#hvorfor'); h.textContent = `${n ? (n > 0 ? '+' : '−') + crowdText(Math.abs(n)) + ' ' : ''}${words}`; h.className = n < 0 ? 'ned' : ''; }
  const a = d.x.a ?? 0, g = $('#gira'); $('i', g).style.transform = `scaleX(${a / 100})`; $('b', g).textContent = MOOD.find(([n]) => a >= n)[1]; g.classList.toggle('vill', a > 79); $('[role=meter]', g).setAttribute('aria-valuenow', a);
  const n = Math.max(1, d.e), goal = d.x.u?.[2]; const html = stage === 'build' ? `<span aria-label="${d.x.g[0]} golden coconuts"><i class="nut"></i>${d.x.g[0]}</span><span aria-label="${d.x.g[2]} bananas"><i class="ban"></i>${d.x.g[2]}</span><span aria-label="Wave ${n}">${n > 5 ? n : `${n}/5`}</span>` : `<span class="hj" aria-label="${d.h} lives">${I.hjerte}${d.h}</span><span aria-label="${named(n)}">${stage === 'boss' ? `${n}${goal ? `/${goal}` : ''}` : `W${n}`}</span>`; if (html !== numbers.html) { numbers.html = html; $('#stand').innerHTML = html; }
}
// Alt om hvordan det står, fire ganger i sekundet.
function view(now) {
  const was = d; d = now; const at = d.x ? placeOf(d) : null;
  if (stage && at !== stage) leaves();
  if (!d.x) { if (!now.g && !ending && (!open() || (open() === 'start' && front.key !== frontKey()))) front(); naa(); return; }
  if (!stage) { setting(at); if (open() === 'start') page(null); }
  if (redeal && d.x.s !== 'slag') { redeal = false; app.hand = null; }
  if (d.x.c && d.x.c !== chiefs.at(-1)) chiefs.push(d.x.c); idle++;
  field.set(d); field.crowd = d.x.a ?? 0; field.board = field.crowd > 79 ? 'WILD!' : named(Math.max(1, d.x.s === 'slag' ? d.e : d.e + 1)).toUpperCase(); numbers(was);
  if (chosen && (stops(chosen.k) || (!isGear(chosen.k) && chosen.i !== 'boss' && app.hand?.cards[chosen.i] !== chosen.k))) { const why = stops(chosen.k); drop(); if (why) hint(why, true); }
  if (row.key !== keyOf()) row(); else dim(); if (spot !== null) built(); pause(); naa(); if (!levels && !open() && clockNow() - wonAt > 9) help.see(d, app.hand?.cards ?? []); advise();
  if (!was?.x) return; const lives = (o) => (stage === 'build' ? o.x.g[0] : o.h), home2 = stage === 'build' ? [61, 114] : d.p[0] ?? [33, 33], less = lives(was) - lives(d);
  if (less > 0 && less < 9) { field.say(home2[0], home2[1], stage === 'build' ? `-${less}` : '-1 life', '#ff8d7c', 1.5); field.shake = 8; buzz([40, 30, 40]); } else if (less < 0 && was.e === d.e) field.say(home2[0], home2[1], '+1', '#a8f07a', 1.5);
  if (stage === 'build') { volleys(was); const more = d.x.g[2] - was.x.g[2]; if (more > 0 && d.n > was.n) field.say(home2[0], home2[1] + 3, `+${more}`, '#ffe27a', .3); }
  if (levels && !d.x.l?.[1]) { levels(); hint(`They started already. Level ${d.x.l?.[0] ?? 2}`, false, 4000); }
  if (d.x.s === was.x.s) return;
  if (d.x.s === 'slag' && ['replay', 'aviser', 'slutt'].includes(open()) && !ending) { page(null); later(); }
  if (d.x.s === 'slag') { shout(d.x.c ? 'Here comes the boss!' : stage === 'build' && d.x.b ? 'The GIANT is coming!' : named(), stage === 'build' ? 'Hold the nest' : 'Lay cards while they fight'); buzz(20); } else if (was.x.s === 'slag' && stage === 'build' && d.e === 5 && d.x.g[0] > 0) { wonAt = clockNow(); help.pause(); shout(WINS[(d.x.l?.[0] ?? 2) - 1], 'All five waves beaten. You did it!', 7000); $('#gjett').hidden = true; field.ring(61, 114, '#ffd06a', 6); field.poof(61, 114, '#ffd06a', 40); buzz([40, 60, 40, 60, 120]); $('#pause').hidden = true; } else if (was.x.s === 'slag') { shout(was.x.c ? 'Boss down!' : `${named()} beaten!`, stage === 'build' ? 'More bananas. Build!' : 'Pick who comes next'); buzz(30); }
}

// Kartet bygges når apen kommer inn, og hver gang det blir et annet sted.
function setting(where) {
  stage = where; at = where; stand.deck = null; tab = 0; late = []; idle = 0; numbers.html = ''; spot = null; built(); chosen = null; $('#gjett').hidden = true; $('#rop').hidden = true; if (swapping) swapMode(false); hint(''); if (big !== 'kart') swap();
  $('#spill').className = where; const c = document.createElement('canvas'); $('#kart canvas').replaceWith(c); field = new Field(c, where, look()); Object.assign(field, { fresh: {}, glow: under, over: above, lean, live: $('#midten').classList.contains('levende'), fitted: share }); share();
  row(); if (where === 'build' && d.x.l?.[1] && asked !== run) grades(); else goal(help.start(where));
}
function leaves() { levels = null; stage = null; field = null; chosen = null; spot = null; if (swapping) swapMode(false); $('#nivaa').className = 'valg2'; $('#spill').inert = false; }
// Hvor vanskelig det skal være. Kan endres fram til den første bølgen.
function grades() {
  let level = d?.x?.l?.[0] ?? 2; const box = $('#nivaa'); box.innerHTML = `<div class="board"><h1>How hard?</h1><p>Five waves, and a giant at the end. The harder it is, the more people watch, and the bigger the win.</p><div class="grader">${LEVELS.map(([name, says, tone], i) => `<button type="button" data-l="${i + 1}" aria-pressed="${i + 1 === level}" style="--g: ${tone}"><b>${name}</b><span>${says}</span><em>If you win<span>${I.stjerne.repeat(i + 1)}</span></em></button>`).join('')}</div><button type="button" class="key">Start building</button></div>`; box.className = 'valg2 paa'; box.scrollTop = 0; $('#spill').inert = true;
  levels = () => { levels = null; asked = run; box.className = 'valg2'; $('#spill').inert = Boolean(open()); goal(help.start('build')); };
  box.onclick = (e) => { const b = e.target.closest('[data-l]'); if (b) { level = Number(b.dataset.l); $$('[data-l]', box).forEach((o) => o.setAttribute('aria-pressed', o === b)); buzz(8); } else if (e.target.closest('.key')) { app.tell?.({ a: 'gjor', k: 'niva', v: level }); levels(); } };
}

app.on('er', view); app.on('kort', () => { idle = 0; if (stage) row(); });
app.on('spilt', ({ k, ok, why }) => { if (!stage) return; if (!ok) { hint(why, true); return; } late = [...late.filter((o) => clockNow() - o.t < 20), { k, t: clockNow() }]; const says = { liv: 'The extra life is out there', evne: 'The power card is out there', skall: 'Banana peel is out', raseri: 'Now they are angry!', jubel: 'Listen to that crowd!', tips: 'Bananas on the way', nott: 'One more golden coconut' }[k]; if (says) hint(says); else if (k.startsWith('m_') && d.x.s === 'slag') hint(`${nameOfCard(k)}! Look at it now`); else if (mon(k)) hint(d.x.s === 'slag' ? `${nameOfCard(k)} is coming in` : `${nameOfCard(k)} waits for the next one`); });
app.on('kombo', ({ k, fresh }) => { had.add(k); if (stage) shout('Combo!', `${COMBOS.find((c) => c.k === k).name}${fresh ? '. New one: +1 star' : ''}`); buzz([20, 40, 20]); });
app.on('bok', (b) => { book = b; if (b.r !== run) { if (kept) kept.films ??= link.reel().top(); link.reel().clear(); run = b.r; late = []; had = new Set(); chiefs = []; } });
app.on('slutt', (s) => { mine.shows++; keep(); if (!s.real) { setTimeout(() => link.more?.(), 1600); return; } kept = Object.assign(s, { run, where: at }); ending = true; clearTimeout(ending.t); setTimeout(() => { ending = false; if (document.body.dataset.page === 'vent') return; if (d?.x?.s === 'slag') later(); else after(s); }, leaving ? 0 : 1500); });
app.on('minne', () => { if (open() === 'start') front(); });
// Gjetningene: litt budsjett for å ha rett.
app.on('gjett', ({ what, words, answers, right }) => { const box = $('#gjett'); if (what === 'spor') { box.innerHTML = `<p>${words}</p><button type="button" data-ja>${answers[0]}</button><button type="button" data-nei>${answers[1]}</button>`; box.hidden = false; } else if (what === 'svart') { box.innerHTML = '<p>Let us see...</p>'; setTimeout(() => { box.hidden = true; }, 1500); } else { box.hidden = true; if (what === 'fasit' && stage) hint(right ? 'You guessed right! More coins' : 'Wrong guess this time'); } });
let ending = false, leaving = false, wonAt = -99, kept = null, halt = null, levels = null;   // den siste sendingen, som ligger i menyen, det som stopper reprisen, og det som lukker spørsmålet om nivå
const later = () => hint('The replay and papers wait in the menu', false, 5000);
const goals = (b) => `<ul class="maal">${listOf(b).map((s) => `<li class="${s.much(b) >= 1 ? 'on' : ''}">${I.stjerne}<span>${s.words}</span><b>${s.says(b)}</b></li>`).join('')}</ul>`;
const open = () => $('.ark.paa')?.id ?? null;
// Apen er i kamp mens du ser på noe annet.
const naa = () => { $('#naa').hidden = !(d?.x && (d.x.s === 'slag' || (run && run !== kept?.run)) && ['kortene', 'replay', 'aviser', 'slutt', 'filmen'].includes(open())) || ending; };
const home = () => { if (!app.live) { page(null); link.page('kode'); } else if (d?.x) page(null); else front(); };

// --- Etter sendingen: reprise, aviser og stjerner ---

function after(s) {
  link.page('spill'); const clips = s.clips.filter((c) => c.frames.some((f) => f.d.x));
  if (!clips.length) { press(s); return; }
  const box = $('#replay'); box.innerHTML = `<header><h2>The best moments</h2><span class="nr"></span></header><div class="scenen"><canvas></canvas><span class="rep">Replay</span><div class="rop2" hidden></div></div><footer><p><b></b></p><button type="button" class="quiet">Skip</button></footer>`; page('replay');
  let show = null, c = 0, i = 0, stop = false; const done = () => { if (stop) return; stop = true; halt(); press(s); };
  const start = () => { if (show) show.gone = true; const q = clips[c], sheet = document.createElement('canvas'); $('.scenen canvas', box).replaceWith(sheet); show = new Field(sheet, placeOf(q.frames.find((f) => f.d.x).d), look()); show.lean = lean; $('.nr', box).textContent = `${c + 1} of ${clips.length}`; $('footer p', box).innerHTML = `<b></b><br>+${crowdText(q.gain)} viewers`; $('footer b', box).textContent = q.words; };
  let told = false; start(); const timer = setInterval(() => { const q = clips[c], now = i * .12; if (now < lasts(q)) { const f = frameAt(q, now); if (f.x) { show.set(f); show.crowd = f.x.a ?? 0; show.board = 'REPLAY'; } if (f.now && !told) { told = true; shoutIn($('.rop2', box), q.words, `+${crowdText(q.gain)}`); } i++; } else if (now > lasts(q) + 1.4) { i = 0; told = false; if (++c >= clips.length) done(); else start(); } else i++; }, 120);
  halt = () => { halt = null; stop = true; clearInterval(timer); if (show) show.gone = true; }; $('footer button', box).onclick = done;
}
function press(s) {
  const box = $('#aviser'); const n = starsOf(s.book);
  box.innerHTML = `<header><h2>Tomorrow's papers</h2></header><div class="rull bunke">${s.pages.map((p, i) => `<article class="avis a${i}"><h3>${p.paper}</h3><p class="under"><span>${['All the news that peels', 'Printed on real leaves', 'Hard on the outside'][i % 3]}</span><span>1 coconut</span></p><h4>${p.head}</h4>${p.face ? `<figure><img class="bg" src="bilder/${s.book.w === 'build' ? 'kart-stier' : 'arena'}.webp" alt=""><img class="mo" src="bilder/h-${body(p.kind === 'boss' ? chiefs.at(-1) ?? p.face : p.face)}.webp" alt=""><img class="ap" src="bilder/side-ape.webp" alt=""></figure>` : ''}<p class="tekst">${p.sub}</p><p class="dom" aria-label="${n} of 5 bananas">${Array.from({ length: 5 }, (_, j) => `<i class="${j < n ? 'on' : ''}"></i>`).join('')}</p><ul>${p.small.slice(1).map((q) => `<li>${q}</li>`).join('')}</ul></article>`).join('')}</div><footer><button type="button" class="key">Next</button></footer>`;
  page('aviser'); $('footer .key', box).onclick = () => result(s);
}
function result(s) {
  const money = purse(); const locked = CARDS.filter((c) => (c.places.includes(at) || (c.kind === 'bosses' && at !== 'build')) && !own()[c.k] && priceToGet(c.k)).sort((a, b) => priceToGet(a.k) - priceToGet(b.k)); const can = locked.filter((c) => priceToGet(c.k) <= money); const from = can.length >= 3 ? can : locked; const turn = (l, n) => l[(mine.shows + n) % Math.max(1, l.length)]; const three = [...new Set([turn(from.filter((c) => c.k.startsWith('a_')), 0), turn(from.filter((c) => !mon(c.k)), 0), turn(from.filter((c) => c.kind === 'bosses' && priceToGet(c.k) < 12), 0), ...from].filter(Boolean).map((c) => c.k))].slice(0, 3);
  const all = s.got + (s.bonus ?? 0), box = $('#slutt'); box.innerHTML = `<div class="rull"><div class="board ${s.bonus ? 'seier' : ''}">${s.bonus && s.book.w === 'arena' ? `<h1>${link.solo?.() ?? 'The ape'} made it!</h1><p>All the waves are down. One extra star! The next show is harder.</p>` : s.bonus ? `<h1>${WINS[s.bonus - 1]}</h1><div class="stj">${Array.from({ length: s.bonus }, (_, n) => I.stjerne.replace('<svg', `<svg style="--n:${n}"`)).join('')}</div><p>You held the nest on <b>${LEVELS[s.bonus - 1][0]}</b>. ${s.bonus} extra ${s.bonus === 1 ? 'star' : 'stars'}!</p>` : `<h1>${all ? `${all} ${all === 1 ? 'star' : 'stars'} tonight` : 'Off the air'}</h1>${link.solo?.() ? `<p>${link.solo()} remembers what happened. Try again!</p>` : ''}`}${goals(s.book)}${basketOf()}${s.awards.length ? `<p><b>New prize:</b> ${s.awards.map((w) => w.name).join(', ')}</p>` : ''}<p class="kasselinje">You have ${starry(money)}</p>${three.length ? `<h2>${can.length ? 'Pick a new card' : 'Coming up'}</h2><div class="tre">${three.map((k) => face(k, { get: true, cls: priceToGet(k) > money ? 'vent' : '' })).join('')}</div>` : ''}<button type="button" class="key" data-igjen>${app.live ? 'One more show' : 'Done'}</button>${filmsOf(s).length ? '<button type="button" class="quiet" data-film>Make a film to share</button>' : ''}<button type="button" class="quiet" data-hjem>My cards</button></div></div>`;
  page('slutt'); if (s.bonus && result.last !== s) party(s.bonus); result.last = s; box.onclick = (e) => { const c = e.target.closest('.c'); if (c) one(c.dataset.k, 'slutt'); else if (e.target.closest('[data-igjen]')) home(); else if (e.target.closest('[data-film]')) films(s); else if (e.target.closest('[data-hjem]')) deckPage('stokk'); };
}

// Kurven alle i rommet fyller sammen. Den på mobilen legger i sin del når den har vært med på en runde, se verden/felleskurv.js.
let shared = null;
const inBasket = ([have, full, each, done, left, gift]) => `<p><b>Your basket</b><span>${have} of ${full}</span></p><div class="lages"><i style="transform:scaleX(${Math.min(1, have / full)})"></i></div><small>${done ? 'You have filled all of today. More tomorrow!' : gift && left === 1 ? `Fill it together. Next up for all of you: ${gift}` : `You all fill it, you too. Full means ${each} points each`}</small>`;
const basketOf = () => (shared ? `<div class="kurv">${inBasket(shared)}</div>` : '');
app.on('er', ({ kurv }) => {
  const was = shared; shared = Array.isArray(kurv) && kurv.length === 6 && kurv.slice(0, 5).every(Number.isFinite) && kurv[1] > 0 ? [...kurv.slice(0, 5), String(kurv[5]).replace(/[^\w' -]/g, '').slice(0, 40)] : null;
  if (!shared || String(was) === String(shared)) return;
  if (was && shared[0] < was[0] - was[1] / 4 && was[0] > was[1] / 3) { shout('Basket full!', `${shared[2]} points for each of you`); buzz([20, 40, 20, 40, 60]); }
  for (const box of $$('.kurv')) box.innerHTML = inBasket(shared);
});

// Filmen å dele: velg et øyeblikk, vent mens den lages, og se den før du deler den. Den lages på mobilen, se filmen.js.
const filmsOf = (s) => (canFilm() ? s.films ?? link.reel().top() : []);
function films(s) {
  const clips = filmsOf(s), box = $('#filmen'); let file = null, url = null, busy = false;
  const board = (words) => { box.innerHTML = `<div class="rull"><div class="board">${words}</div></div>`; };
  const pick = () => { busy = false; board(`<h1>Make a film</h1><p>The game films it again with a new camera. No names, voices or codes.</p><div class="velg">${clips.map((c, i) => `<button type="button" class="${i ? 'quiet' : 'key'}" data-klipp="${i}">${c.words}<small>+${crowdText(c.gain)} viewers</small></button>`).join('')}</div><button type="button" class="quiet" data-ut>Back</button>`); };
  const make = async (clip) => {
    busy = true; board('<h1>Filming</h1><p>Keep this page open. It takes about 20 seconds.</p><div class="lages"><i></i></div>');
    try {
      const blob = await link.film(clip, (p) => { const bar = $('.lages i', box); if (bar) bar.style.transform = `scaleX(${p})`; });
      busy = false; file = fileOf(blob); if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(blob);
      board(`<video src="${url}" playsinline autoplay loop controls></video><button type="button" class="key" data-del>Share</button><button type="button" class="quiet" data-lagre>Save to this device</button>${clips.length > 1 ? '<button type="button" class="quiet" data-annen>Pick another moment</button>' : ''}<button type="button" class="quiet" data-ut>Back</button>`);
    } catch { busy = false; board('<h1>No film this time</h1><p>This phone or computer could not make it.</p><button type="button" class="quiet" data-ut>Back</button>'); }
  };
  box.onclick = (e) => {
    const c = e.target.closest('[data-klipp]'), on = (k) => e.target.closest(`[data-${k}]`);
    if (busy) return;
    if (c) make(clips[c.dataset.klipp]); else if (on('del')) shares(file); else if (on('lagre')) save(file); else if (on('annen')) pick(); else if (on('ut')) result(s);
  };
  pick(); page('filmen');
}

// --- Forsiden og kortene mine ---

const page = (id) => { if (!id) link.more?.(); if (id !== 'replay') halt?.(); if (id) link.page('spill'); $('#naa').textContent = d?.x?.s === 'slag' ? 'They are fighting! Watch' : 'They are back! Watch'; $$('.ark').forEach((e) => e.classList.toggle('paa', e.id === id)); if (id) $(`#${id} .rull`)?.scrollTo(0, 0); $('#spill').inert = Boolean(id); naa(); };
const same = (a, b) => [...a].sort().join() === [...b].sort().join();
const readyDeck = (r) => autoDeck(at, own(), r.mix); const deck = () => deckOf(store.now, at);
const SAYS = { jevn: 'Monsters and help in balance. Start here.', fest: 'As many monsters as we could fit.', snill: 'Plenty of help for the ape.' };
let at = 'arena';   // stokken man ser på: den til kampen som går, eller den man velger på forsiden
const stand = { deck: null, tab: 'stokk', kind: 'all' };
const looks = (list, k) => { const u = [...new Set(list)], m = u.filter(mon), h = u.filter((q) => card(q).helps), x = u.filter((q) => q.startsWith('m_')); return (k === 'fest' ? [m[0], m[1], m[2]] : k === 'snill' ? [h[0], h[1], m[0]] : [m[0], x[0], h[0]]).filter(Boolean); };
const fan = (list, q) => `<span class="vifte">${looks(list, q).map((k, i) => face(k, { tag: 'span', attr: `style="--n:${i}"` })).join('')}</span>`;
const frontKey = () => `${Boolean(d?.g)}`;
function front() { front.key = frontKey();
  const now = deck(), r = rank(store.now); const list = READY[at].map((q) => ({ ...q, deck: readyDeck(q) })); const own2 = store.now.decks[at] && !list.some((q) => same(q.deck, now)) ? [{ k: 'egen', name: 'My own deck', deck: now }] : []; const on = [...own2, ...list].find((q) => same(q.deck, now))?.k ?? 'jevn';
  const box = $('#start'); box.innerHTML = `<div class="rull"><div class="scene"><img class="logo" src="../verden/bilder/side-logo.webp" alt="APEduction"><div class="cast"><img src="../verden/bilder/side-ace.webp" alt=""><img src="../verden/bilder/side-kiki.webp" alt=""><img src="../verden/bilder/side-pip.webp" alt=""></div></div><div class="board"><h1>You are on air</h1><p class="venter"><i></i><span>${d?.g ? 'They are in another game right now.' : 'Waiting for the player.'} Ask them to walk into <b>The Colosseum</b> or <b>Build to survive</b>.</span></p><p>Pick your cards while you wait. Tonight's theme: <b>${themeOf().name}</b></p><div class="sted">${['arena', 'boss', 'build'].map((k) => `<button type="button" data-sted="${k}" aria-pressed="${k === at}">${STAGES[k]}</button>`).join('')}</div><div class="stokker">${[...own2, ...list].map((q) => `<button type="button" data-stokk="${q.k}" aria-pressed="${q.k === on}">${fan(q.deck, q.k)}<span><b>${q.name}</b><small>${SAYS[q.k] ?? 'The one you built.'}</small></span></button>`).join('')}</div><div class="to"><button type="button" class="quiet" data-kort>My cards</button><button type="button" class="quiet" data-skinn>Looks</button></div><button type="button" class="quiet av" data-gaa>Leave the studio</button><p class="rang">${r.name}. You have ${starry(purse())}</p></div></div>`;
  page('start'); box.onclick = (e) => { const s = e.target.closest('[data-stokk]'), p = e.target.closest('[data-sted]'); if (p) { at = p.dataset.sted; stand.deck = null; const y = $('.rull', box).scrollTop; front(); $('.rull', box).scrollTop = y; } else if (s) { const q = [...own2, ...list].find((o) => o.k === s.dataset.stokk); store.build(at, q.deck); const y = $('.rull', box).scrollTop; if (q.k !== 'egen' && own2.length) mine.saved = own2[0].deck; front(); $('.rull', box).scrollTop = y; } else if (e.target.closest('[data-gaa]')) link.leave(); else if (e.target.closest('[data-kort]')) deckPage('stokk'); else if (e.target.closest('[data-skinn]')) deckPage('skinn'); };
}
const TABS = [['stokk', 'My deck'], ['kombo', 'Combos'], ['skinn', 'Looks'], ['avis', 'Papers']]; const KINDS = [['all', 'All'], ['enemy', 'Enemies'], ['mut', 'Mutations'], ['help', 'Help'], ['show', 'Show'], ['boss', 'Bosses']];
const comboRows = (few) => { const list = COMBOS.filter((c) => c.cards.every((k) => k === 'm_' || card(k)?.places.includes(at))); const known = (c) => store.now.combos.includes(c.k); return [...list].sort((a, b) => known(b) - known(a)).slice(0, few ? 5 : 99).map((c) => { const [a, b] = c.cards.map((k) => (k === 'm_' ? 'm_rask' : k)), k = known(c); return `<li class="${k ? '' : 'ukjent'}"><img src="${pic(a)}" alt="">${k ? `<img src="${pic(b)}" alt="">` : '<i class="bakside"></i>'}<span><b>${k ? c.name : '? ? ?'}</b>${c.cards.map((q, i) => (i && !k ? 'a secret card' : q === 'm_' ? 'any mutation' : nameOfCard(q))).join(' + ')}</span>${k ? '' : starry('+1 ')}</li>`; }).join(''); };
function deckPage(tab = stand.tab, y = 0) {
  if (!stand.deck) stand.deck = [...deck()]; stand.tab = tab; const list = stand.deck, bad = wrong(at, list, own()), box = $('#kortene'); let body = '';
  if (tab === 'stokk') {
    const helps = list.filter((k) => card(k).helps).length, foes = list.filter((k) => k.startsWith('a_')).length; const many = (k) => list.filter((q) => q === k).length; const all = CARDS.filter((c) => (c.places.includes(at) || (c.kind === 'bosses' && at !== 'build')) && (stand.kind === 'all' || kindOf(c.k) === stand.kind || (stand.kind === 'help' && c.helps))); const has1 = (k) => (k.startsWith('b_') ? own()[k] > 0 : has(at, k, own())); all.sort((a, b) => has1(b.k) - has1(a.k));
    body = `<div class="stokk">${[...list].sort((a, b) => CARDS.findIndex((c) => c.k === b) - CARDS.findIndex((c) => c.k === a)).map((k) => face(k, { attr: 'data-ut' })).join('')}${'<span class="hull">+</span>'.repeat(Math.max(0, RULES.deck - list.length))}<div class="krav"><span class="${list.length === RULES.deck ? 'ja' : 'nei'}">${list.length} of ${RULES.deck}</span><span class="${foes >= RULES.trouble ? 'ja' : 'nei'}">${foes} enemies</span><span class="${helps >= RULES.helps ? 'ja' : 'nei'}">${helps} that help</span></div></div>
      <div class="faner">${KINDS.map(([k, n]) => `<button type="button" data-kind="${k}" aria-pressed="${k === stand.kind}">${n}</button>`).join('')}</div><div class="samling">${all.map(({ k }) => (has1(k) ? face(k, { cls: many(k) >= RULES.copies || (k.startsWith('b_') && app.boss === k) ? 'full' : '', attr: 'data-inn', more: many(k) ? `<span class="ant">${many(k)} in</span>` : k === store.now.boss ? '<span class="ant">Next boss</span>' : '' }) : face(k, { get: true, attr: 'data-se' }))).join('')}</div>`;
  } else if (tab === 'kombo') body = `<p class="om">Play two cards that belong together within 20 seconds. The viewers love it, and the first time you find one you get a star. In the hand, a link shows you a card that fits.</p><ul class="komboer">${comboRows(false)}</ul>`;
  else if (tab === 'avis') { const all = album(); body = all.length ? `<ul class="utklipp">${all.map((p) => `<li><small>${p.paper}, ${p.day}</small><b>${p.head}</b><span>${p.sub}</span></li>`).join('')}</ul>` : '<p class="om">Every show ends up in the papers. The front pages are kept here.</p>'; body += '<p class="om">Your cards, stars and papers are kept on this phone only.</p><button type="button" class="quiet" data-slett>Delete this studio</button>'; }
  else { const row = (l) => { const on = store.now[l.slot] === l.k, had = store.now.skins.includes(l.k); return `<button type="button" data-skin="${l.k}" aria-pressed="${on}"><span class="prove"><img src="bilder/arena.webp" class="bg" alt=""><img class="mo ${l.slot === 'coat' ? `pels-${l.k}` : ''}" src="bilder/h-${l.slot === 'coat' ? 'vanlig' : 'stor'}.webp" alt="">${l.slot === 'entrance' ? `<span class="drys ${l.k}">${'<i></i>'.repeat(14)}</span>` : ''}</span><b>${l.name}</b><em>${on ? 'On. Tap to take off' : had ? 'Put on' : starry(l.price)}</em></button>`; };
    body = `<p class="om">Dress up the monsters. It is only for fun and never makes them stronger.</p><h2>Colours</h2><div class="skinn">${SKINS.filter((l) => l.slot === 'coat').map(row).join('')}</div><h2>Entrances</h2><div class="skinn">${SKINS.filter((l) => l.slot === 'entrance').map(row).join('')}</div>`; }
  box.innerHTML = `<header><h2>My cards</h2>${starry(purse())}<button type="button" class="quiet" data-lukk>Close</button></header><div class="rull"><div class="faner smaa">${TABS.map(([k, n]) => `<button type="button" data-tab="${k}" aria-pressed="${k === tab}">${n}</button>`).join('')}</div>${body}</div>${tab === 'stokk' ? `<footer><p>${bad ?? 'Your deck is ready. Tap a card to take it out or put it in, hold to read it.'}</p>${bad ? '<button type="button" class="key" data-fyll>Fill it for me</button>' : '<button type="button" class="key" data-start>Use this deck</button>'}</footer>` : ''}`;
  if (!$('#kortene').classList.contains('paa')) page('kortene'); $('.rull', box).scrollTop = y;
}
{ const box = $('#kortene'); let t = null, long = false; box.addEventListener('pointerdown', (e) => { const c = e.target.closest('.c[data-k]'); long = false; clearTimeout(t); if (c) t = setTimeout(() => { long = true; one(c.dataset.k, 'kortene'); }, 480); }); for (const n of ['pointerup', 'pointercancel', 'pointermove']) box.addEventListener(n, (e) => { if (n !== 'pointermove' || Math.abs(e.movementY) > 3) clearTimeout(t); }); box.addEventListener('contextmenu', (e) => e.preventDefault());
  box.addEventListener('click', (e) => {
    if (long) { long = false; return; } const y = $('.rull', box).scrollTop, q = (s) => e.target.closest(s); const c = q('.c[data-k]'); const save = () => { if (!wrong(at, stand.deck, own())) store.build(at, stand.deck); deckPage('stokk', y); };
    if (q('[data-slett]')) { const b2 = q('[data-slett]'); if (b2.dataset.slett !== 'ja') { b2.dataset.slett = 'ja'; b2.textContent = 'Tap again to delete everything'; } else { app.forget(); mine.shows = 0; try { localStorage.removeItem(KEEP); } catch { /* da var det ingenting der */ } stand.deck = null; deckPage('avis'); } return; }
    if (q('[data-tab]')) deckPage(q('[data-tab]').dataset.tab); else if (q('[data-kind]')) { stand.kind = q('[data-kind]').dataset.kind; deckPage('stokk', y); } else if (q('[data-lukk]')) { stand.deck = null; home(); }
    else if (q('[data-start]')) { store.build(at, stand.deck); stand.deck = null; redeal = true; const s = d?.x?.s; home(); if (s === 'slag') hint('Your new deck is ready after this wave', false, 4000); } else if (q('[data-fyll]')) { fill(); save(); }
    else if (q('[data-skin]')) wear(q('[data-skin]').dataset.skin, y);
    else if (c?.hasAttribute('data-ut')) { stand.deck.splice(stand.deck.indexOf(c.dataset.k), 1); save(); }
    else if (c?.hasAttribute('data-inn')) { const k = c.dataset.k; if (k.startsWith('b_')) { store.lead(k); deckPage('stokk', y); } else if (stand.deck.length >= RULES.deck) say('Take a card out first'); else if (stand.deck.filter((o) => o === k).length >= RULES.copies) say(`Only ${RULES.copies} of the same card`); else { stand.deck.push(k); save(); } }
    else if (c?.hasAttribute('data-se')) one(c.dataset.k, 'kortene');
  }); }
const say = (words) => { const p = $('#kortene footer p'); if (p) { p.textContent = words; p.animate?.([{ color: '#ffd06a' }, { color: '#fff2d4' }], 900); } };
// Fyller opp med det som mangler, og lar det du har valgt, ligge.
function fill() { const l = stand.deck; while (l.length > RULES.deck) l.pop(); const add = (f) => { for (let n = 1; n <= RULES.copies; n++) for (const k of autoDeck(at, own())) if (f(k) && l.length < RULES.deck && l.filter((o) => o === k).length < n) { l.push(k); return true; } return false; }; const helps = (k) => card(k).helps, foe = (k) => k.startsWith('a_'); const short = (f, n) => n - l.filter(f).length; while (RULES.deck - l.length < Math.max(0, short(helps, 3)) + Math.max(0, short(foe, 3))) l.splice(l.findIndex((k) => !helps(k) && !foe(k)) >= 0 ? l.findIndex((k) => !helps(k) && !foe(k)) : l.findIndex((k) => (short(helps, 3) > 0 ? foe(k) : helps(k))), 1); while (short(helps, 3) > 0 && add(helps)); while (short(foe, 3) > 0 && add(foe)); while (l.length < RULES.deck && add(() => true)); }
function wear(k, y) { if (store.paint(k)) { buzz(12); deckPage('skinn', y); return; } const l = SKINS.find((q) => q.k === k); $(`[data-skin=${k}] em`).textContent = `${l.price - purse()} more to go`; }

// Ett kort, stort, med alt det kan.
function one(k, from) {
  if (!k) return; const has1 = k.startsWith('b_') ? own()[k] > 0 : has(at, k, own()), p = priceToGet(k), box = $('#ett'); const fits = COMBOS.filter((c) => store.now.combos.includes(c.k) && c.cards.some((q) => suits(q, k))).map((c) => c.name);
  box.innerHTML = `<div class="midt">${face(k, { tag: 'span', own: own() })}<p>${saysOf(k)}${fits.length ? ` Combo: ${fits.join(', ')}.` : ''}</p><div class="kn">${has1 || from === 'spill' ? '' : p <= purse() ? `<button type="button" class="key" data-kjop>Get it for ${p} stars</button>` : `<p>${p - purse()} more ${p - purse() === 1 ? 'star' : 'stars'} to go. You get stars for good shows.</p>`}<button type="button" class="quiet" data-av>${has1 || from === 'spill' ? 'Close' : 'Not now'}</button></div></div>`;
  $$('.ark').forEach((e) => { if (e.id !== from) e.classList.remove('paa'); }); box.classList.add('paa'); $('#spill').inert = true;
  box.onclick = (e) => { if (e.target.closest('[data-kjop]')) { if (store.buy(k)) { if (k.startsWith('b_')) store.lead(k); if (stand.deck === null) stand.deck = [...deck()]; box.classList.remove('paa'); buzz([20, 40, 20]); if (from === 'slutt') { result(result.last); } else deckPage('stokk', $('#kortene .rull')?.scrollTop ?? 0); } return; } if (e.target.closest('[data-av]') || !e.target.closest('.midt > *')) { box.classList.remove('paa'); if (from === 'spill') { page(null); } } };
}
function menu() {
  const box = $('#ett'), sees = mine.eyes !== false; drop(); box.innerHTML = `<div class="midt"><h2>The show goes on</h2>${book ? `<div class="board"><h2>Tonight's stars</h2>${goals(book)}</div>` : ''}${basketOf()}<div class="kn"><button type="button" class="key" data-av>Back to the fight</button><button type="button" class="quiet" data-hjelp>How to play</button><button type="button" class="quiet" data-kort>My cards</button>${kept ? '<button type="button" class="quiet" data-forrige>Last show</button>' : ''}<button type="button" class="quiet" data-ser>${sees ? 'Hide' : 'Show'} the player's eyes</button><button type="button" class="quiet" data-slutt>Leave the studio</button></div></div>`; box.classList.add('paa'); $('#spill').inert = true;
  box.onclick = (e) => { if (e.target.closest('[data-slutt]')) { box.classList.remove('paa'); page(null); link.leave(); } else if (e.target.closest('[data-kort]')) deckPage('stokk'); else if (e.target.closest('[data-hjelp]')) { const words = help.again(); page(null); goal(words); } else if (e.target.closest('[data-forrige]')) after(kept); else if (e.target.closest('[data-ser]')) { mine.eyes = !sees; keep(); if (big !== 'kart') swap(); page(null); } else if (e.target.closest('[data-av]')) page(null); };
}
$('#meny').onclick = menu; $('#aapne').onclick = () => { app.openGate(); buzz(20); }; $('#pause .roligere').onclick = grades;

// Jo vanskeligere nivå, jo større fest.
function party(much) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; $('#fest')?.remove(); const c = Object.assign(document.createElement('canvas'), { id: 'fest', width: innerWidth, height: innerHeight }); $('#kortspillet').append(c); const p = c.getContext('2d'); let all = [], t = 0, last = performance.now(), next = 0; const long = 2.5 + much * 1.6;
  const tick = (now) => { const dt = Math.min(.05, (now - last) / 1000); last = now; t += dt; next -= dt; if (next <= 0 && t < long) { next = .9 / much; const x = innerWidth * (.12 + Math.random() * .76), y = innerHeight * (.1 + Math.random() * .4), hue = ['#ffd06a', '#ff6a4a', '#7fe0ec', '#a8f07a', '#e09aff'][Math.floor(Math.random() * 5)]; for (let i = 0; i < 22 + much * 7; i++) { const a = Math.random() * 6.3, s = 60 + Math.random() * (90 + much * 26); all.push({ x, y, dx: Math.cos(a) * s, dy: Math.sin(a) * s, t: 0, hue, r: 2 + Math.random() * 3 }); } } p.clearRect(0, 0, c.width, c.height); for (const b of all) { b.t += dt; b.x += b.dx * dt; b.y += b.dy * dt; b.dy += 90 * dt; b.dx *= .985; p.globalAlpha = Math.max(0, 1 - b.t / 1.5); p.fillStyle = b.hue; p.fillRect(b.x, b.y, b.r, b.r * 1.7); } all = all.filter((b) => b.t < 1.5); if ((t < long || all.length) && c.isConnected) requestAnimationFrame(tick); else c.remove(); }; requestAnimationFrame(tick);
}

$('#naa').onclick = () => { stand.deck = null; page(null); }; $('#gjett').onclick = (e) => { if (e.target.closest('[data-ja]')) app.calls?.answer(true); else if (e.target.closest('[data-nei]')) app.calls?.answer(false); };
// Et bilde som mangler, skal ikke stå som et tomt felt.
document.addEventListener('error', ({ target: e }) => { if (e.tagName === 'IMG' && /bilder\/[hm]-/.test(e.src) && !e.dataset.bytt) { e.dataset.bytt = 1; e.src = e.src.includes('/h-') ? 'bilder/h-stor.webp' : 'bilder/m-stor.webp'; } }, true);

// Svarene fra spillet på det som bygges, og det som skjedde på kartet.
function did(m) {
  help.did(m.k); if (!field || !d?.x) return; const { k, x, z, i } = m, there = Number.isFinite(x) && x > 0;
  if (k === 'bygg') { field.fresh[i] = field.time; delete field.ends[i]; field.poof(x, z, '#ffe2a8', 12); hint(''); }
  else if (k === 'opp') { const b = d.x.d.find((o) => o[5] === i); field.fresh[i] = field.time; const n = b ? Object.keys(GEAR[b[2]].ends).indexOf(m.t) : -1; if (n >= 0) field.ends[i] = n; if (b) field.ring(b[0], b[1], '#ffd06a', 3); }
  else if (k === 'niva') hint(`${LEVELS[m.v - 1]?.[0] ?? 'Level'} it is`); else if (k === 'raseri') { field.shake = 8; shout('They are ANGRY!'); } else if (k === 'jubel') shout('Listen to that crowd!');
  else if (k === 'utlost' && there) field.say(x, z, 'Slip!', '#ffe27a', 1.5);
  else if (['en', 'liv', 'evne', 'skall'].includes(k) && there) { field.poof(x, z, '#c9a070', 14); field.ring(x, z, '#ffd9a0', 1.6); }
}

export const spill = {
  link(what) { link = what; },
  did, no(k, why) { if (['bygg', 'opp', 'selg', 'niva', 'klar'].includes(k)) hint(why, true); },
  // Skal bildet fra øynene til spilleren stå på? Det kan slås av i menyen.
  get wantsEyes() { return mine.eyes !== false; },
  // Sluppet inn, og ingen bane ennå.
  begin() { d = null; leaves(); run = null; book = null; asked = null; ending = leaving = false; front(); },
  // Siden før koden: kortene kan bygges uten at noen spiller.
  cards() { d = null; deckPage('stokk'); },
  get busy() { return ending || Boolean(open() && open() !== 'start'); },
  rest() { page(null, true); },
  shut() { leaving = true; leaves(); d = null; page(null); },
  // Tegner spillet kartet selv? Da skjules bakgrunnen, figurene og tårnene våre.
  live(on) { $('#midten').classList.toggle('levende', on); if (field) field.live = on; if (!on) share.key = ''; },
  get cut() { const c = cutOf(); share.key = JSON.stringify(c); return c; },
  get field() { return field; }, after, front, films,
};
