// Kortspillet i APEduction TV: skjermene. Reglene er i kort.js, studioet i lager.js, og hva som går an i app.js. Her er bare det man ser og trykker på.
// Øverst er det spilleren ser, som en TV (se eyes i tv.js), så måleren, og under den kartet sett ovenfra (kartet.js). Nederst står de fem du har valgt. Man trykker på en av dem og så på stedet, eller drar den dit.
import { canFilm, fileOf, save, share as shares } from './filmen.js';
import { COMBOS, SENDERS, SKINS, crowdText, listOf, power, starsOf } from '../verden/tvting.js';
import { app, store } from './app.js';
import { CARDS, CREW, GATE, STAGES, card, deckOf, messageOf, placeOf, plays } from './kort.js';
import { rank, stars } from './lager.js';
import { I, body, costOf, face, kindOf, mon, nameOfCard, pic, priceToGet, saysOf, svg } from './kortet.js';
import { DYE, Field, picture } from './kartet.js';
import { album, critics, tipOf } from './avis.js';
import { GEAR, SHAPES, farOf, kindsFor, mostOf, opens, priceOf as gearPrice } from '../verden/borgliste.js';
import { play, setSounds, sounds, under as tune } from './lyd.js';
import { GAMES } from './minispill.js';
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

let chiefs = [], field = null, late = [], had = new Set(), idle = 0, d = null, held = false;
let stage = null, run = null, book = null;   // stedet kartet er bygget til, og boka den hører til
let tab = 0, chosen = null, big = 'kart', spot = null, aim = null, asked = null;   // kortet som er valgt ({ k, i }), hva som er stort, plassen man ser på, og kampen man alt har valgt nivå til
let link = { page() {}, leave() {}, plan: () => null }; // det tv.js gir oss
const clockNow = () => performance.now() / 1000;

// Det som kan bygges i Build to survive, står i ../verden/borgliste.js. Fanene er formen på plassen det kan stå på.
const KINDS3 = ['sti', 'tårn', 'leir'], SPOTS = { sti: 'a glowing square on a path', tårn: 'a glowing circle beside a path', leir: 'a glowing tent by the nest' };
const calm = (words) => words[0] + words.slice(1).toLowerCase();   // lista har navnene med store bokstaver
const shapeOf = (k) => SHAPES[GEAR[k].shape].n;
const LOOKS = ['spikes', 'honey', 'wall', 'coconuts', 'darts'], NEW = ['water', 'storm', 'bigbow', 'mill', 'drum', 'camp', 'forge']; // rekkene i taarn.webp, og bildene bortover i bygg.webp
const lookOf = (k) => (NEW.includes(k) ? `background-image: url(bilder/bygg.webp), radial-gradient(#8fae3a, #47651a); background-size: 700% 100%, auto; background-position: ${NEW.indexOf(k) * 100 / 6}% 0, 0 0` : `background-position: 0 ${LOOKS.indexOf(k) * 25}%`);
const LEVELS = [['Banana walk', 'Slow monsters. Good for a first try.', '#4f8a22'], ['Jungle night', 'The way it was made.', '#1c7f8c'], ['Wild', 'Tougher, faster, and louder.', '#b5660c'], ['Savage', 'You both have to be good.', '#c8432a'], ['Legend', 'Almost nobody gets through this.', '#7a2ea0']];
const WINS = ['The nest is safe', 'What a night!', 'WILD victory!', 'SAVAGE victory!', 'LEGENDS!'];
const MOOD = [[80, 'WILD!'], [58, 'Loud'], [36, 'Warm'], [16, 'Quiet'], [0, 'Asleep']];
const SAND = [[25.6, 20.6], [40.4, 20.6], [46.6, 27], [46.6, 38.4], [39.6, 45.6], [26.4, 45.6], [19.4, 38.4], [19.4, 27]]; // sanden i arenaen
const POOL = [[30, 28], [36, 28], [36, 30], [38, 30], [38, 36], [36, 36], [36, 38], [30, 38], [30, 36], [28, 36], [28, 30], [30, 30]]; // vannet midt i
const isGear = (k) => Object.hasOwn(GEAR, k); const priceOf = (k, high = false) => (isGear(k) ? gearPrice(k, 0, high) : app.price(k) ?? costOf(k, own()));

// --- Kampen ---

const waitOf = (k, s) => (mon(k) ? s.x.s === 'slag' && !k.startsWith('b_') ? 'en' : 'neste' : k.startsWith('m_') ? s.x.s === 'slag' ? 'mutant' : 'neste' : k);
// Hvorfor kortet ikke går nå, eller null.
function stops(k) {
  if (isGear(k)) { if (!opens(k, d.e + 1)) return `Comes in wave ${GEAR[k].from}`; if (mostOf(k) === 1 && d.x.d.some((b) => b[2] === k)) return 'You have one'; const less = priceOf(k) - d.x.g[2]; return less > 0 ? `${less} more scrap` : null; }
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
const asks = (k) => ({ plass: isGear(k) ? `Put it on ${SPOTS[GEAR[k].shape]}` : '', sti: k === 'skall' ? 'Drop it on a path' : 'Put it on the path it should come down', sand: SHOOTS[k] ? 'It shoots. Put it far from the ape' : k.startsWith('a_') ? 'Put it where it should come up' : 'Put it where it should land', monster: 'Put it on the monster to change' }[wants(k)] ?? '');
const hint = (() => { let t; return (words, bad = false, ms = 2600) => { const h = $('#sier'); if (bad && words) play('kan_ikke', .7); h.textContent = words; h.className = bad ? 'bad' : ''; clearTimeout(t); if (words && ms) t = setTimeout(() => { said = false; advise(); }, ms); said = Boolean(words); if (!words) advise(); }; })();
// Hjelpen underveis, fra hjelp.js: ett råd om gangen, og det den peker på, lyser. En beskjed om noe du nettopp gjorde, går foran.
const help = new Help(); let said = false;
const NEAR = { kort: '#rad', bytte: '#bytte', start: '#aapne, #slipp', mynter: '.pung', seere: '.se', kart: '#kart', spak: '#spak .spor' };
function advise() { const o = chosen || !stage ? null : help.hint, h = $('#sier'), at = o && $(NEAR[o.near]); for (const e of $$('.pek')) if (e !== at) e.classList.remove('pek'); at?.classList.add('pek'); if (said) return; const words = chosen ? asks(chosen.k) : o?.says ?? ''; if (h.textContent !== words) h.textContent = words; h.className = o ? 'raad' : ''; }
const NAMES = { arena: 'The Colosseum', boss: 'Boss rush', build: 'Build to survive' }; const goal = (words) => { if (words) shout(NAMES[stage], words, 6000); };
const shoutIn = (r, big1, small = '', ms = 2200) => { r.classList.toggle('lenge', ms > 3000); r.hidden = true; void r.offsetWidth; r.innerHTML = '<b></b>'; $('b', r).textContent = big1; r.append(small); r.hidden = false; clearTimeout(r.t); r.t = setTimeout(() => { r.hidden = true; }, ms); };
const shout = (big1, small, ms) => shoutIn($('#rop'), big1, small, ms);

// Skytterne holder stedet de settes på, så lenge de ser apen derfra. near og far er hvor nær og hvor langt de når, som WEAPONS i monstre/skyttere.js.
const SHOOTS = { a_bueskytter: [3, 16], a_pistolvakt: [2, 12], a_rakettbamse: [3.4, 17], a_lavakaster: [2.4, 14], a_ildmaker: [0.9, 5.6] };
const AIM = svg('<circle cx="12" cy="12" r="6"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/>');
const tile = (k, i, cls = '') => `<button type="button" class="brikk ${kindOf(k)} ${cls}" data-k="${k}" data-i="${i}" aria-label="${nameOfCard(k)}, ${costOf(k, own())} coins. ${saysOf(k)}"><img src="${pic(k)}" alt=""><b>${nameOfCard(k)}</b><em>${costOf(k, own())}</em>${SHOOTS[k] ? `<i class="sikter">${AIM}</i>` : ''}</button>`;
const aid = (k, i, name, cls = '') => `<button type="button" class="hjelp ${cls}" data-k="${k}" data-i="${i}" aria-label="${nameOfCard(k)}, ${costOf(k, own())} coins. ${saysOf(k)}"><img src="${pic(k)}" alt=""><span>${name}<small>${costOf(k, own()) || 'Free'}</small></span></button>`;
const gearTile = (k) => { const g = GEAR[k], shut = !opens(k, d.e + 1); return `<button type="button" class="brikk bygg ${g.shape === 'sti' ? 'sti' : ''}" data-k="${k}" aria-label="${calm(g.name)}, ${priceOf(k)} scrap. ${g.note}"><span class="tn" style="${lookOf(k)}"></span><b>${calm(g.name)}<small>${shut ? `Wave ${g.from}` : g.note}</small></b><em>${priceOf(k)}</em></button>`; };
const building = () => stage === 'build' && tab < 3;
const lead = () => (d?.x?.b && !d.x.y && d.x.s !== 'slag' && app.boss && typeof messageOf(app.boss, d) !== 'string' ? app.boss : null); // bossen som kan settes inn nå
const AIDS = { skall: 'Banana', liv: 'Life', nott: 'Coconut' };
// Nederst: de fem, og under dem mynter, hjelp og vrien. I Build to survive er det du kan bygge først, og de fem bak en knapp.
function row() {
  if (!stage) return; const hand = app.hand, chief = building() ? null : lead();
  $('#faner').hidden = stage !== 'build'; $('#faner').innerHTML = stage === 'build' ? ['Traps', 'Towers', 'Camp', 'Monsters'].map((n, i) => `<button type="button" data-tab="${i}" aria-pressed="${i === tab}">${n}</button>`).join('') : '';
  const list = building() ? kindsFor(KINDS3[tab]).map(gearTile) : (hand?.crew ?? []).map((k, i) => tile(k, i)); if (chief) list.unshift(tile(chief, 'boss', 'tips'));
  const first = hand?.crew.length ?? 0, aids = building() || !hand ? '' : hand.help.map((k, n) => aid(k, first + n, AIDS[k])).join('') + (hand.twist ? aid(hand.twist, first + hand.help.length, nameOfCard(hand.twist), 'vri') : '');
  $('#rad').innerHTML = `<div class="fem5" style="--n:${list.length}">${list.join('')}</div><div class="fot"><span class="pung"><i></i><b></b></span>${aids}</div>`; row.key = keyOf(); dim();
}
const keyOf = () => [stage, tab, building() ? d.e : app.hand?.cards.join(), building() ? '' : lead()].join('|');
function dim() {
  if (!d?.x || !$('.pung b')) return; const ban = building(), tip = !ban && idle > 14 ? tipCard() : -1; $('.pung i').className = ban ? 'ban' : 'mynt'; $('.pung b').textContent = ban ? d.x.g[2] : d.w;
  $$('#rad [data-k]').forEach((e) => { const { k, i } = e.dataset; e.classList.toggle('dyr2', Boolean(stops(k))); e.classList.toggle('ute', mon(k) && (d.x.v ?? []).includes(k.slice(2)) && d.x.s !== 'slag'); e.classList.toggle('valgt', chosen !== null && chosen.k === k && String(chosen.i) === String(i)); if (!ban && i !== 'boss') e.classList.toggle('tips', Number(i) === tip); });
}
// Det vi peker på når ingen har gjort noe på en stund.
function tipCard() { const able = (app.hand?.cards ?? []).map((k, i) => [k, i]).filter(([k]) => k && !stops(k)); const need = d.x.s !== 'slag' ? (d.x.v?.length ? null : (k) => mon(k)) : (d.v ?? 0) > 40 || d.h <= 1 ? (k) => card(k).helps : d.v < -40 ? (k) => mon(k) || k === 'raseri' : null; return need ? able.find(([k]) => need(k))?.[1] ?? -1 : -1; }

const drop = () => { chosen = null; if (!said || !$('#sier').className) hint(''); };
function choose(k, i) {
  idle = 0; spot = null; built();
  if (chosen?.k === k && chosen.i === i) { drop(); dim(); return; }
  const why = i === MOVES ? null : stops(k); if (why) { drop(); hint(why, true); shake(k, i); dim(); return; }
  if (!wants(k)) { chosen = null; send({ k, i }); dim(); return; }
  play('kort_trekkes', .7); chosen = { k, i }; if (big !== 'kart') swap(); hint(asks(k), false, 0); $('#pause').hidden = true; between(); $('#spill').classList.add('velger'); buzz(8); dim();
}
const cardEl = (k, i) => $(i === undefined ? `#rad [data-k="${k}"]` : `#rad [data-i="${i}"]`);
const shake = (k, i) => cardEl(k, i)?.animate?.([{ translate: '0' }, { translate: '-6px' }, { translate: '6px' }, { translate: '0' }], 220);
const MOVES = 'flytt'; // et monster som alt er satt ut, og flyttes

// Kortet blir til en melding. at er stedet, eller nummeret på monsteret. Det blir på hånden til spillet har sagt ja.
function send({ k, i }, at = {}) {
  if (!app.live || !d?.x) return false; idle = 0;
  if (isGear(k)) { app.tell({ a: 'gjor', k: 'bygg', t: k, ...at }); play('taarn_bygges'); drop(); dim(); buzz(12); return true; }
  if (i === MOVES) { app.tell({ a: 'gjor', k: 'flytt', v: [k.slice(2)], ...at }); play('kort_ut', .7); drop(); dim(); buzz(12); return true; }
  const why = stops(k); if (why) { hint(why, true); return false; }
  if (!app.play(i, at)) return false; play(mon(k) ? 'monster_ut' : 'kort_ut'); drop(); dim(); buzz(14); return true;
}
const round = (n) => Math.round(n * 100) / 100;
function put(px, py) {
  if (!d?.x || !field) return false; const slots = link.plan()?.i ?? [];
  if (!chosen) { if (stage !== 'build') { const m = waiting(px, py); if (m) choose(m, MOVES); return false; } const near = (list) => list.map(([a, b, i]) => { const [u, v] = field.spot(a, b); return [Math.hypot(u - px, v - py), i]; }).sort((a, b) => a[0] - b[0])[0]; const on = near(d.x.d.map((b) => [b[0], b[1], b[5]])); spot = on && on[0] < 34 ? on[1] : null; built(); if (spot === null && near(slots.map(([a, b], i) => [a, b, i]))?.[0] < 26) hint('Pick something to build first'); return false; }
  const t = target(px, py); if (!t.ok) { hint(t.why, true); return false; }
  return send(chosen, t.i === undefined ? { x: round(Math.max(.1, t.x)), z: round(Math.max(.1, t.z)) } : { i: t.i });
}
// Den av dem som er satt ut, som står der du trykket.
const waiting = (px, py) => { if (stage !== 'arena' || !d?.x || d.x.s === 'slag') return null; const q = (d.x.v ?? []).map((k, i) => { const at = d.x.p?.[i]; if (!at) return [999]; const [x, y] = field.spot(at[0], at[1]); return [Math.hypot(x - px, y - 16 - py), `a_${k}`]; }).sort((a, b) => a[0] - b[0])[0]; return q && q[0] < 38 ? q[1] : null; };
const nearestOn = (line, x, z, shut) => { let best = [1e9, x, z]; for (let i = shut ? 0 : 1; i < line.length; i++) { const a = line.at(i - 1), b = line[i], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))), u = a[0] + dx * t, v = a[1] + dz * t, far = Math.hypot(u - x, v - z); if (far < best[0]) best = [far, u, v]; } return best; };
const inPool = (x, z) => (x > 28 && x < 38 && z > 30 && z < 36) || (x > 30 && x < 36 && z > 28 && z < 38);
const inSand = (x, z) => SAND.every((b, i) => { const a = SAND.at(i - 1); return (b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0]) >= 0; });
// Der brikken lander om du slipper nå. Den hopper til nærmeste ledige plass, sti, sand eller monster, akkurat slik spillet selv gjør.
function target(px, py, k = chosen?.k) {
  const [x, z] = field.ground_(px, py), want = wants(k), far = 7;
  if (want === 'monster') { const i = field.foeAt(px, py), f = i === null ? null : [...field.figures.values()].find((o) => o.foe === i && !o.ape); return f ? { ok: true, i, x: f.x, z: f.z } : { ok: false, x, z, why: d.m.length ? 'Closer to a monster' : 'No monsters out there yet' }; }
  if (want === 'plass') { const q = free(link.plan()?.i ?? [], k).map(([o]) => [Math.hypot(o[0] - x, o[1] - z), o]).sort((a, b) => a[0] - b[0])[0]; return q && q[0] < far ? { ok: true, x: q[1][0], z: q[1][1], high: Boolean(q[1][3]) } : { ok: false, x, z, why: q ? `Put it on ${SPOTS[GEAR[k].shape]}` : 'Every spot is taken' }; }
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
const cutOf = () => { if (!field?.w) return null; const { ox, oy, k, w, h } = field, m = $('#midten').getBoundingClientRect(), t = $(big === 'kart' ? '#oyne' : '#kart').getBoundingClientRect(), n = (v) => Math.round(v * 100) / 100; return { stor: big, kart: [-ox / k, -oy / k, w / k, h / k].map(n), liten: $('#oyne').hidden ? null : [t.left - m.left, t.top - m.top, t.width, t.height].map(n) }; };
new ResizeObserver(() => { const p = $('#pult'); document.body.style.setProperty('--pult', `${Math.round(p.offsetTop + p.offsetHeight)}px`); field?.fit(); share(); }).observe($('#pult')); // på mobil ligger den lille skjermen og bryteren rett under måleren
function share() { const c = cutOf(), key = JSON.stringify(c); if (c && key !== share.key) { share.key = key; link.cut?.(c); } }
$('#kart').addEventListener('click', (e) => { if (performance.now() - dropped < 80) return; if (big !== 'kart') swap(); else put(...here(e) ?? [-99, -99]); });
for (const b of ['#oynetrykk', '#bytte']) $(b).addEventListener('click', () => { buzz(8); swap(); });
addEventListener('keydown', (e) => { if (stage && !$('#oyne').hidden && !$('#spill').inert && !e.repeat && (e.key === 'm' || e.key === 'M')) swap(); });
$('#faner').addEventListener('click', (e) => { const t = e.target.closest('[data-tab]'); if (t) { tab = Number(t.dataset.tab); drop(); row(); } });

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
  box.addEventListener('pointerdown', (e) => { const c = e.target.closest('[data-k]'); if (!c || !e.isPrimary || g) return; const o = of(c); g = { ...o, x: e.clientX, y: e.clientY, id: e.pointerId, moved: false }; held = false; if (!isGear(o.k)) { const mine1 = g; g.t = setTimeout(() => requestAnimationFrame(() => { mine1.t = setTimeout(() => { if (g === mine1 && !g.moved) { held = true; g = null; drop(); one(o.k, 'spill'); } }, 30); }), 430); } }); /* on a slow phone the finger may already have moved, so let that be read first */
  $('#kart').addEventListener('pointerdown', (e) => { if (big !== 'kart' || !e.isPrimary || g) return; const at = here(e), m = !chosen && at ? waiting(...at) : null; if (chosen || m) g = { ...(chosen ?? { k: m, i: MOVES }), x: e.clientX, y: e.clientY, id: e.pointerId, moved: false }; });
  addEventListener('pointermove', (e) => {
    if (!g || e.pointerId !== g.id) return;
    if (!g.moved) {
      if (Math.hypot(e.clientX - g.x, e.clientY - g.y) < 9) return; clearTimeout(g.t); const { k, i } = g, why = i === MOVES ? null : stops(k);
      if (why) { g = null; hint(why, true); shake(k, i); return; }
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
  box.addEventListener('click', (e) => { const c = e.target.closest('[data-k]'); if (!c || held || performance.now() - dropped < 80) return; const { k, i } = of(c); choose(k, i); });
  box.addEventListener('contextmenu', (e) => e.preventDefault()); $('#kart').addEventListener('contextmenu', (e) => e.preventDefault()); }

// Det som er bygd på plassen du trykket på: sterkere, eller ned igjen.
function built() {
  const box = $('#bygd'), b = spot === null ? null : d?.x?.d?.find((o) => o[5] === spot); box.hidden = !b; if (!b) { spot = null; built.key = ''; return; }
  const [x, z, kind, lvl, , i, price, gets, ends] = b, g = GEAR[kind], coins = d.x.g[2], key = [i, lvl, coins >= price].join(); if (key === built.key) return; built.key = key; const tag = (n) => `<span class="p">${n}<i class="ban"></i></span>`, no = coins < price ? 'disabled' : '';
  const top = mostOf(kind), end = (t) => g.ends?.find((o) => o.key === t);
  box.innerHTML = `<h3>${calm(g.name)}<small>${top > 1 ? `Level ${lvl} of ${top}` : g.note}</small></h3><div>${ends ? ends.map((t) => `<button type="button" data-opp="${t}" ${no}>${end(t) ? calm(end(t).name) : 'Stronger'} ${tag(price)}<small>${end(t)?.note ?? ''}</small></button>`).join('') : lvl < top ? `<button type="button" data-opp ${no}>Make it stronger ${tag(price)}<small>Level ${lvl + 1}</small></button>` : ''}<button type="button" class="ro" data-ned>Take down<small>${tag(`+${gets}`)}</small></button></div>`;
  box.onclick = (e) => { const o = e.target.closest('[data-opp]'), n = e.target.closest('[data-ned]'); if (o) { if (o.dataset.opp) field.ends[i] = g.ends.findIndex((q) => q.key === o.dataset.opp); play('oppgradering'); app.tell?.({ a: 'gjor', k: 'opp', i, ...(o.dataset.opp && { t: o.dataset.opp }) }); buzz(16); } else if (n) { play('tilbake'); app.tell?.({ a: 'gjor', k: 'selg', i }); field.poof(x, z, '#c98a56'); spot = null; built(); } };
}

// --- Det som lyser på kartet ---

const free = (slots, k) => slots.map((q, i) => [q, i]).filter(([q, i]) => q[2] === shapeOf(k) && !d.x.d.some((b) => b[5] === i));
// Plassen har formen til det som kan stå der: firkant på stien, runding for tårn, telt ved reiret. En høy plass har en stjerne: derfra rekker tårnet lenger, og det koster litt mer.
function place3(f, [x, z, shape, high], beat) {
  const { pen, unit } = f, [a, b] = f.spot(x, z), r = Math.max(9, unit * 1.15); pen.beginPath(); if (shape === 1) pen.rect(a - r, b - r * .8, 2 * r, 1.6 * r); else if (shape === 2) { pen.moveTo(a, b - r * 1.2); pen.lineTo(a + r * 1.2, b + r * .8); pen.lineTo(a - r * 1.2, b + r * .8); pen.closePath(); } else pen.ellipse(a, b, r, r * .9, 0, 0, 7);
  pen.fillStyle = `rgba(190,255,120,${.25 + .3 * beat})`; pen.fill(); pen.strokeStyle = '#f0ffd0'; pen.stroke(); if (high) f.text('★', a, b + 5, 15, '#ffd97a');
}
function under(f) {
  if (!d?.x) return; const { pen } = f, plan = link.plan(), beat = .55 + .35 * Math.sin(f.time * 5), k = chosen?.k, want = k && wants(k); const flat = f.place === 'arena' ? .68 : .9;
  const oval = (x, z, r, fill, line) => { const [a, b] = f.spot(x, z), q = r * f.unit; pen.beginPath(); pen.ellipse(a, b, q, q * flat, 0, 0, 7); if (fill) { pen.fillStyle = fill; pen.fill(); } if (line) { pen.strokeStyle = line; pen.stroke(); } };
  const at = aim?.ok ? [aim.x, aim.z] : null; pen.lineWidth = 3;
  if (f.place === 'arena') {
    if (want === 'sand') { pen.save(); pen.globalAlpha = .16 + .1 * beat; pen.fillStyle = '#9dff6a'; pen.beginPath(); for (const p of SAND) pen.lineTo(...f.spot(...p)); pen.closePath(); pen.fill(); pen.globalAlpha = .9; pen.strokeStyle = '#c9ff9a'; pen.setLineDash([9, 7]); pen.lineDashOffset = -f.time * 22; pen.stroke(); pen.restore(); if (k.startsWith('a_')) for (const me of f.figures.values()) if (me.ape) { const [a, b] = f.spot(me.x, me.z), [c] = f.spot(me.x + 5, me.z); pen.beginPath(); pen.ellipse(a, b, c - a, (c - a) * .82, 0, 0, 7); pen.fillStyle = '#ff3a1e30'; pen.fill(); pen.strokeStyle = '#ff7a5a'; pen.setLineDash([6, 6]); pen.stroke(); pen.setLineDash([]); } }
    if (SHOOTS[k] && at && f.figures.size) { const me = [...f.figures.values()].find((o) => o.ape); if (me) reach(f, k, at, me); }
    const { v, p = [] } = d.x; if (d.x.s !== 'slag') (v ?? []).forEach((q, i) => p[i] && !(chosen?.i === MOVES && k === `a_${q}` && aim) && f.thing([p[i][0], p[i][1], q]));
  } else {
    if (want === 'plass') for (const [q] of free(plan?.i ?? [], k)) place3(f, q, beat);
    if (want === 'sti') for (const [n, l] of (plan?.l ?? []).entries()) { pen.save(); pen.globalAlpha = aim?.ok ? (aim.lane === n ? .9 : .15) : .35 + .3 * beat; pen.strokeStyle = '#ffb02e'; pen.lineWidth = f.unit * .8; pen.lineCap = pen.lineJoin = 'round'; pen.beginPath(); for (const p of l) pen.lineTo(...f.spot(...p)); pen.stroke(); pen.restore(); }
    const b = spot !== null && d.x.d.find((o) => o[5] === spot); const see = b ? [b[0], b[1], farOf(b[2], Boolean(plan?.i[b[5]]?.[3]))] : at && want === 'plass' && GEAR[k].every ? [...at, farOf(k, aim.high)] : null; if (see) { const [a, c] = f.spot(see[0], see[1]), [e] = f.spot(see[0], see[1] + (see[2] || 2)); pen.beginPath(); pen.ellipse(a, c, e - a, (e - a) * .9, 0, 0, 7); pen.fillStyle = '#ffffff22'; pen.fill(); pen.lineWidth = 2; pen.strokeStyle = '#ffffffb0'; pen.stroke(); }
  }
  if (aim) { const n = isGear(k) ? 1.5 : want === 'monster' ? 1.5 : 1.1; oval(aim.x, aim.z, n, aim.ok ? '#d8ff9a66' : '#ff3a1e55', aim.ok ? '#f4ffd8' : '#ff7a5a'); oval(aim.x, aim.z, n * (.35 + .5 * ((f.time * 1.4) % 1)), null, aim.ok ? '#ffffffb0' : '#ff7a5a80'); }
  if (want === 'monster') for (const o of f.figures.values()) if (!o.ape && !o.strain) oval(o.x, o.z, 1 + .12 * beat, null, DYE[k.slice(2)]);
}
// Så langt når den, og om den når apen derfra. Kommer apen inn i den innerste ringen, må den flytte seg.
function reach(f, k, [x, z], me) {
  const { pen } = f, [near, far] = SHOOTS[k], gap = Math.hypot(me.x - x, me.z - z), ok = gap < far && gap > near; const ring = (r, fill, line) => { const [a, b] = f.spot(x, z), [c] = f.spot(x + r, z); pen.beginPath(); pen.ellipse(a, b, c - a, (c - a) * .82, 0, 0, 7); if (fill) { pen.fillStyle = fill; pen.fill(); } pen.strokeStyle = line; pen.stroke(); };
  pen.save(); pen.lineWidth = 2; ring(far, '#5af0e11c', '#7ff5e6aa'); ring(near + 1, null, '#ff9a7acc'); pen.setLineDash([8, 6]); pen.lineDashOffset = -f.time * 30; pen.lineWidth = 3; pen.strokeStyle = ok ? '#7ff5e6' : '#ff7a5a'; pen.beginPath(); pen.moveTo(...f.spot(x, z)); pen.lineTo(...f.spot(me.x, me.z)); pen.stroke(); pen.restore();
}
// Over hver hule står det hvem som kommer derfra i neste bølge.
function above(f) {
  if (stage !== 'build' || !d?.x || d.x.s === 'slag') return; const { pen } = f, tv = innerWidth < 860 && big === 'kart' && !$('#oyne').hidden, at = $('#midten').getBoundingClientRect().top, t = tv && $('#oyne').getBoundingClientRect(), floor = (left) => tv ? (left < t.right + 8 ? t.bottom + 12 : $('#bytte').getBoundingClientRect().bottom + 5) - at : 4; (link.plan()?.l ?? []).forEach((l, n) => { const list = (d.x.q ?? []).filter((q) => q[2] === n); if (!list.length) return; const [x, y] = f.spot(...l.at(-1)), w = list.length * 34 + 6, left = Math.max(4, Math.min(f.w - w - 4, x - w / 2)), top = Math.max(floor(left), y - 50); pen.fillStyle = '#1b0f07e0'; pen.beginPath(); pen.roundRect(left, top, w, 35, 9); pen.fill(); pen.strokeStyle = '#ff8d5c'; pen.lineWidth = 2; pen.stroke(); list.forEach(([k, many], i) => { const m = picture(`m-${body(k)}.webp`), a = left + 4 + i * 34; if (m.complete && m.naturalWidth) pen.drawImage(m, a, top + 2, 30, 30); f.text(`${many}`, a + 26, top + 27, 14, '#fff2d4'); }); });
}
// Fellene ligger på tvers av stien.
function lean(x, z) { let best = [1e9, 0]; for (const l of link.plan()?.l ?? []) for (let i = 1; i < l.length; i++) { const [a, b] = [l[i - 1], l[i]], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))), far = Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z); if (far < best[0]) best = [far, Math.atan2(dz, dx)]; } const a = best[1]; return best[0] > 1.5 ? 0 : a > Math.PI / 2 ? a - Math.PI : a < -Math.PI / 2 ? a + Math.PI : a; }
// Spillet sier ikke hvem tårnene skyter på. Mister noen helse nær et tårn, var det tårnet.
function volleys(was) { if (!was?.x?.d?.length) return; for (const m of d.m) { const o = was.m.find((q) => q[6] === m[6] && q[4] === m[4]); if (!o || m[5] >= o[5] || d.p.some((a) => Math.hypot(a[0] - m[0], a[1] - m[1]) < 3)) continue; const t = d.x.d.filter((b) => GEAR[b[2]].every).map((b) => [Math.hypot(b[0] - m[0], b[1] - m[1]), b]).filter(([far, b]) => far < GEAR[b[2]].far + 1).sort((a, b) => a[0] - b[0])[0]; if (t) field.shoot([t[1][0], t[1][1]], [m[0], m[1]], t[1][2] === 'coconuts' ? 'nut' : 'dart', t[1][2] === 'coconuts' ? .5 : .22); } }

// --- Hvordan det står ---

const named = (n = d.e) => (stage === 'boss' ? `Boss ${n}` : `Wave ${n}`);
function pause() {
  $('#spill').classList.toggle('velger', chosen !== null); between();
  const p = $('#pause'), { s } = d.x, calm = s !== 'slag' && !chosen && spot === null && $('#mellom').hidden; p.hidden = !calm || !$('#gjett').hidden || clockNow() - wonAt < 9; if (p.hidden) return;
  const v = d.x.v ?? [], build = stage === 'build', most = stage === 'boss' ? 2 : GATE; $('span', p).textContent = d.z ? 'Paused' : s === 'sverd' ? 'Waiting for the sword' : s === 'premie' && !build ? 'The ape picks a prize' : build ? '' : v.length ? `${v.length} of ${most} waiting` : 'Pick who comes next';
  $('#aapne').hidden = s !== 'pause'; $('#aapne').textContent = `Start ${named(d.e + 1).toLowerCase()} (${d.x.w})`; const l = $('.roligere', p); l.hidden = !(build && d.x.l?.[1]); if (!l.hidden) l.textContent = `Level ${d.x.l[0]}`;
}

// --- Mellom bølgene: en vri, og i The Colosseum hvor mye apen tåler ---

const DARES = [['Calm', 'Few monsters', '#6fd0e8'], ['Hot', 'A real fight', '#ffb02e'], ['Wild', 'Can they do it?', '#ff5a3a']];
let offered = null, cleared = '';
const left = () => (d.x.w > 90 ? '' : d.x.w); // venter den på deg, er det ingen klokke
function between() {
  const box = $('#mellom'), hand = app.hand; const calm = d?.x && d.x.s !== 'slag' && !d.z && !(d.x.l?.[1]) && !levels && clockNow() - wonAt > 9;
  if (calm && hand && d.e > 0 && offered !== d.e) { offered = d.e; hand.offer(d, own()); }
  if (!calm && hand?.offers.length) hand.offers = [];
  const twists = calm && hand?.offers.length > 1, dare = calm && !twists && !chosen && d.x.z; const show = big !== 'kart' ? '' : twists ? 'vrier' : dare ? 'sats' : ''; $('#midten').dataset.mellom = show; box.hidden = !show; const rest = d?.x?.z && d.x.s !== 'slag' ? '1' : ''; if (($('#midten').dataset.rolig ?? '') !== rest) { $('#midten').dataset.rolig = rest; field?.fit(); }
  if (!show) { between.key = ''; return; }
  const v = d.x.v ?? [], key = twists ? `v${offered}${hand.offers.map((o) => `${o.k}${price(o.k) > d.w}`)}` : `s${d.x.z[0]}${v.length}${d.x.s}${d.x.b}`; if (key === between.key) { const b = $('#slipp i', box); if (b) b.textContent = left(); return; } between.key = key;
  if (twists) { box.innerHTML = `<h2>${cleared || `${named()} is over`}</h2><p>Pick one twist for the next one.</p>${hand.offers.map(({ k, why }) => `<button type="button" class="vri3" data-vri="${k}" ${price(k) > d.w && k.startsWith('m_') ? 'disabled' : ''}><img src="${pic(k)}" alt=""><span><b>${nameOfCard(k)}</b>${saysOf(k)}<small>${why}</small></span><em>${price(k) || 'Free'}</em></button>`).join('')}<button type="button" class="hopp" data-vri="">No twist this time</button>`; return; }
  const [bet] = d.x.z; const say = d.x.b ? 'A boss is next. It locks your points' : v.length ? `${v.length} of ${GATE} are out. You can move them` : 'Drag monsters onto the sand'; if (!said && (d.x.b || d.e < 2)) hint(say, false, 6000);
  box.innerHTML = `<h3>How much can the ape handle?</h3><div class="satser">${DARES.map(([name, note, tone], i) => `<button type="button" data-sats="${i + 1}" title="${note}" aria-pressed="${i + 1 === bet}" style="--t:${tone}"><b>${name}</b><em>+${[5, 10, 20][i]}</em></button>`).join('')}</div><button type="button" class="key" id="slipp" ${d.x.s === 'pause' ? '' : 'disabled'}>${d.x.s === 'pause' ? `${named(d.e + 1)}, go! <i>${left()}</i>` : d.x.s === 'sverd' ? 'The ape is getting ready' : 'The ape picks a prize'}</button>`;
}
const price = (k) => costOf(k, own()) ?? 0;
$('#mellom').onclick = (e) => {
  const t = e.target.closest('[data-vri]'), b = e.target.closest('[data-sats]'); idle = 0;
  if (t) { if (!t.dataset.vri) app.hand.offers = []; else if (app.pick(t.dataset.vri)) buzz(16); between(); } else if (b) { app.tell?.({ a: 'gjor', k: 'sats', v: Number(b.dataset.sats) }); $$('[data-sats]').forEach((o) => o.setAttribute('aria-pressed', o === b)); buzz(10); } else if (e.target.closest('#slipp')) { app.openGate(); buzz(20); }
};

// --- Måleren: romvesenene som ser på, og hva de synes ---

const EYES = 11; // så mange øyne åpner seg når det koker
$('#gira div').innerHTML = Array.from({ length: EYES }, (_, i) => `<i style="--i:${i}"><svg viewBox="0 0 32 24"><path class="hvit" d="M2 12Q16-3 30 12 16 27 2 12Z"/><circle cx="16" cy="12" r="6"/><circle class="sort" cx="16" cy="12" r="2.8"/><path class="lokk" d="M2 12Q16-3 30 12 16 9 2 12Z"/><path class="sovn" d="M2 12Q16 19 30 12"/></svg></i>`).join('');
function numbers(was) {
  if (d.f) $('#seere').textContent = crowdText(d.f[0]); if (d.y && d.y[0] !== numbers.why && clockNow() - (numbers.at ?? -9) > 3) { numbers.why = d.y[0]; numbers.at = clockNow(); const [, words, n] = d.y, h = $('#hvorfor'); h.textContent = `${n ? (n > 0 ? '+' : '−') + crowdText(Math.abs(n)) + ' ' : ''}${words}`; h.className = n < 0 ? 'ned' : ''; }
  const a = d.x.a ?? 0, v = Math.max(-100, Math.min(100, d.v ?? 0)), g = $('#gira'); $$('i', g).forEach((e, i) => { e.className = a >= (i + .5) * 100 / EYES ? 'vaaken' : a >= (i - .6) * 100 / EYES ? 'halv' : ''; }); $('b', g).textContent = MOOD.find(([n]) => a >= n)[1]; g.classList.toggle('vill', a > 79); $('[role=meter]', g).setAttribute('aria-valuenow', a);
  $('#naal').style.transform = `rotate(${v * .78}deg)`; $('#maaler').dataset.sier = v < -45 ? 'lett' : v > 45 ? 'hardt' : 'bra'; $('#maaler').setAttribute('aria-label', v < -45 ? 'Too easy' : v > 45 ? 'Too mean' : 'Great TV');
  const n = Math.max(1, d.e), goal = d.x.u?.[2]; const hearts = d.h > 5 ? `${I.hjerte}<b>${d.h}</b>` : I.hjerte.repeat(Math.max(0, d.h)); let html = stage === 'build' ? `<span class="nuts" aria-label="${d.x.g[0]} golden coconuts"><i class="nut"></i><b>${d.x.g[0]}</b></span><span>${n > 5 ? `Wave ${n}` : `Wave ${n} of 5`}</span>` : `<span class="hj ${d.h <= 1 ? 'fare' : ''}" aria-label="${d.h} lives">${hearts}</span><span>${stage === 'boss' ? `Boss ${n}${goal ? ` of ${goal}` : ''}` : d.x.s === 'slag' ? `Wave ${n}: ${d.x.n} left` : named(d.e + 1)}</span>`;
  if (html !== numbers.html) { numbers.html = html; $('#stand').innerHTML = html; }
  const z = d.x.z, pot = $('#pott'); pot.hidden = !z; if (!z) return; const [bet, now, safe, hurt, pays] = z; html = `<b>${now}</b> ${safe ? `<span class="laast">${LOCK}${safe}</span>` : ''}<small class="${hurt && d.x.s === 'slag' ? 'ned' : ''}">${d.x.s === 'slag' ? (hurt ? 'Hurt. No points this wave' : `+${pays} if the ape is not hurt`) : now ? 'Beat a boss to lock them' : 'Points for you both'}</small>`; pot.dataset.sats = bet; if (html !== numbers.pot) { numbers.pot = html; pot.innerHTML = html; }
}
const LOCK = svg('<path d="M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3"/>');
// Alt om hvordan det står, fire ganger i sekundet.
function view(now) {
  const was = d; d = now; const at = d.x ? placeOf(d) : null;
  if (stage && at !== stage) leaves();
  if (!d.x) { if (!now.g && !ending && (!open() || (open() === 'start' && front.key !== frontKey()))) front(); naa(); return; }
  if (!stage) { setting(at); if (['start', 'leken'].includes(open())) page(null); }
  if (d.x.c && d.x.c !== chiefs.at(-1)) chiefs.push(d.x.c); idle++;
  if (was?.x?.s === 'slag' && d.x.s !== 'slag') { const z = d.x.z; cleared = !z ? '' : z[3] ? 'Ouch! No points this time' : was.x.c ? `Boss down! ${z[2]} points locked` : `Unhurt! +${z[4]} points for you both`; }
  field.set(d); field.crowd = d.x.a ?? 0; field.board = field.crowd > 79 ? 'WILD!' : named(Math.max(1, d.x.s === 'slag' ? d.e : d.e + 1)).toUpperCase(); numbers(was);
  if (chosen && (stops(chosen.k) || (!isGear(chosen.k) && chosen.i !== 'boss' && app.hand?.cards[chosen.i] !== chosen.k)) && !(chosen.i === MOVES && d.x.s !== 'slag')) { const why = stops(chosen.k); drop(); if (why) hint(why, true); }
  if (row.key !== keyOf()) row(); else dim(); if (spot !== null) built(); pause(); naa(); if (!levels && !open() && clockNow() - wonAt > 9) help.see(d, app.hand?.cards ?? []); advise();
  score(); lever.see(); if (!was?.x) return; fight(was); const lives = (o) => (stage === 'build' ? o.x.g[0] : o.h), home2 = stage === 'build' ? [61, 114] : d.p[0] ?? [33, 33], less = lives(was) - lives(d);
  if (less > 0 && less < 9) { field.say(home2[0], home2[1], stage === 'build' ? `-${less}` : '-1 life', '#ff8d7c', 1.5); field.shake = 8; play('publikum_gisper'); play('au'); buzz([40, 30, 40]); } else if (less < 0 && was.e === d.e) field.say(home2[0], home2[1], '+1', '#a8f07a', 1.5);
  if (stage === 'build') { volleys(was); const more = d.x.g[2] - was.x.g[2]; if (more > 0 && d.n > was.n) field.say(home2[0], home2[1] + 3, `+${more}`, '#ffe27a', .3); }
  if (levels && !d.x.l?.[1]) { levels(); hint(`They started already. Level ${d.x.l?.[0] ?? 2}`, false, 4000); }
  if (d.x.s === was.x.s) return; if ((d.x.s === 'slag') !== (was.x.s === 'slag')) field.fit();
  if (d.x.s === 'slag' && ['replay', 'aviser', 'slutt', 'utklipp', 'leken'].includes(open()) && !ending) { page(null); later(); }
  if (d.x.s === 'slag') { shout(d.x.c ? 'Here comes the boss!' : stage === 'build' && d.x.b ? 'The GIANT is coming!' : named(), stage === 'build' ? 'Hold the nest' : 'Send in more while they fight'); play('bolge_starter'); buzz(20); } else if (was.x.s === 'slag' && stage === 'build' && d.e === 5 && d.x.g[0] > 0) { wonAt = clockNow(); help.pause(); shout(WINS[(d.x.l?.[0] ?? 2) - 1], 'All five waves beaten. You did it!', 7000); play('seier'); $('#gjett').hidden = true; field.ring(61, 114, '#ffd06a', 6); field.poof(61, 114, '#ffd06a', 40); buzz([40, 60, 40, 60, 120]); $('#pause').hidden = true; } else if (was.x.s === 'slag') { shout(was.x.c ? 'Boss down!' : `${named()} beaten!`, stage === 'build' ? 'More scrap. Build!' : d.x.z ? (d.x.z[3] ? 'But the ape got hurt' : `+${d.x.z[4]} for you both`) : 'Pick who comes next'); if (!d.x.z?.[3]) play('publikum_jubler'); buzz(30); }
}

// Plassen kartet har: under TV-en og måleren på mobil, og til høyre for dem på en bred skjerm. Er øynene store, er det bare en liten rute.
function room(w, h) { if (big !== 'kart') return null; const p = $('#pult').getBoundingClientRect(), m = $('#midten').getBoundingClientRect(); return innerWidth >= 860 ? [p.right - m.left + 6, 0, w, h] : [0, p.bottom - m.top + (stage === 'build' && !$('#oyne').hidden ? 58 : 2), w, h - (stage === 'arena' && d?.x?.s !== 'slag' ? 108 : 0)]; }
// Kartet bygges når apen kommer inn, og hver gang det blir et annet sted.
function setting(where) {
  stage = where; at = where; endGame(); tab = where === 'build' && !d.x?.d?.length ? 1 : 0; late = []; idle = 0; numbers.html = ''; spot = null; built(); chosen = null; $('#gjett').hidden = true; $('#rop').hidden = true; offered = d.e; cleared = ''; between.key = ''; numbers.pot = ''; hint(''); if (big !== 'kart') swap();
  $('#spill').className = where; const c = document.createElement('canvas'); $('#kart canvas').replaceWith(c); field = new Field(c, where, look()); Object.assign(field, { fresh: {}, glow: under, over: above, lean, live: $('#midten').classList.contains('levende'), fitted: share, room }); field.fit(); share();
  row(); if (where === 'build' && d.x.l?.[1] && asked !== run) grades(); else goal(help.start(where));
}
// Musikken og salen følger det som skjer. Salen er høyere jo mer stemning det er.
function score() { const hot = d?.x?.s === 'slag', on = Boolean(stage) && !ending; tune(on ? { rolig: hot ? 0 : 1, kamp: hot ? 1 : 0, salen: (hot ? .35 : .15) + Math.min(100, d.x.a ?? 0) / 170 } : { rolig: .8 }); }
// Det man hører fra sanden: hvert treff, hvert monster som faller, og hvert som kommer inn.
function fight(was) {
  if (d.x.s !== 'slag') return; const far = stage === 'build' ? .4 : 1, pick = (n, k) => `${n}${1 + Math.floor(Math.random() * k)}`;
  for (const m of d.m) { const o = was.m.find((q) => q[6] === m[6] && q[4] === m[4]); if (!o) play(pick('hyl', 3), .7 * far); else if (m[5] < o[5]) play(pick('hogg', 3), .9 * far); }
  if (was.x.s === 'slag') for (const o of was.m) if (!d.m.some((m) => m[6] === o[6] && m[4] === o[4])) { play(pick('hogg', 3), far); play('fall', .8 * far, .12); if (stage === 'arena') play('publikum_jubler', .45, .2); }
}
tune({ rolig: .8 }); // på forsiden, fra det første trykket
// Mayhem-spaken: man holder den oppe med tommelen mens de slåss, og slipper for å få poengene i hus. Spillet bestemmer alt (LEVER i verden/tvarena.js), her er bare hånden.
const lever = (() => {
  const box = $('#spak'), track = $('.spor', box), said = $('output', box); let at = 0, held = null, sent = 0, words = '', shut = 0;
  const show = () => { track.style.setProperty('--at', at / 3); track.setAttribute('aria-valuenow', at); box.dataset.trinn = at; };
  const tells = () => { sent = performance.now(); app.tell?.({ a: 'gjor', k: 'spak', v: at }); };
  const to = (n) => { if (d?.x?.q?.[3] > 0) n = 0; if (n === at) return; at = n; show(); tells(); play(n ? 'oppgradering' : 'tilbake', .35 + n * .2); buzz(8 + n * 10); };
  const read = (e) => { const r = track.getBoundingClientRect(); to(Math.max(0, Math.min(3, Math.round((r.bottom - 26 - e.clientY) / (r.height - 52) * 3)))); };
  const off = () => { if (held === null) return; held = null; box.classList.remove('holdt'); to(0); };
  track.addEventListener('pointerdown', (e) => { e.preventDefault(); held = e.pointerId; track.setPointerCapture?.(held); box.classList.add('holdt'); read(e); });
  track.addEventListener('pointermove', (e) => { if (e.pointerId === held) read(e); });
  for (const what of ['pointerup', 'pointercancel', 'lostpointercapture']) track.addEventListener(what, off);
  track.addEventListener('keydown', (e) => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); held = null; to(Math.max(0, Math.min(3, at + (e.key === 'ArrowUp' ? 1 : -1)))); } });
  setInterval(() => { if (at && performance.now() - sent > 700) tells(); }, 200);
  addEventListener('blur', off);
  return {
    // Hver gang det kommer nytt om hvordan det står.
    see() {
      const q = d?.x?.q, on = Boolean(q) && stage === 'arena' && d.x.s === 'slag'; if (box.hidden === on) { box.hidden = !on; if (!on) { held = null; at = 0; show(); } } if (!on) return;
      const [, air, warm, lock, downs] = q; if (lock > 0 && at) { at = 0; held = null; box.classList.remove('holdt'); show(); }
      box.classList.toggle('stengt', lock > 0); track.style.setProperty('--varm', warm / 100);
      const now = lock > 0 ? `${lock}` : air >= 1 ? `+${Math.floor(air)}` : ''; if (now !== words) { words = now; said.textContent = now; } box.classList.toggle('lufta', !at && air >= 1 && !lock); box.dataset.felt = at > 1 ? downs : 0;
    },
  };
})();
function leaves() { tune({ rolig: .8 }); levels = null; stage = null; field = null; chosen = null; spot = null; $('#mellom').hidden = true; $('#nivaa').className = 'valg2'; $('#spill').inert = false; }
// Hvor vanskelig det skal være. Kan endres fram til den første bølgen.
function grades() {
  let level = d?.x?.l?.[0] ?? 2; const box = $('#nivaa'); box.innerHTML = `<div class="board"><h1>How hard?</h1><p>Five waves, and a giant at the end. The harder it is, the more people watch, and the bigger the win.</p><div class="grader">${LEVELS.map(([name, says, tone], i) => `<button type="button" data-l="${i + 1}" aria-pressed="${i + 1 === level}" style="--g: ${tone}"><b>${name}</b><span>${says}</span><em>If you win<span>${I.stjerne.repeat(i + 1)}</span></em></button>`).join('')}</div><button type="button" class="key">Start building</button></div>`; box.className = 'valg2 paa'; box.scrollTop = 0; $('#spill').inert = true;
  levels = () => { levels = null; asked = run; box.className = 'valg2'; $('#spill').inert = Boolean(open()); goal(help.start('build')); };
  box.onclick = (e) => { const b = e.target.closest('[data-l]'); if (b) { level = Number(b.dataset.l); $$('[data-l]', box).forEach((o) => o.setAttribute('aria-pressed', o === b)); buzz(8); } else if (e.target.closest('.key')) { app.tell?.({ a: 'gjor', k: 'niva', v: level }); levels(); } };
}

app.on('er', view); app.on('kort', () => { idle = 0; if (stage) row(); });
app.on('spilt', ({ k, ok, why }) => { if (!stage) return; if (!ok) { hint(why, true); return; } late = [...late.filter((o) => clockNow() - o.t < 20), { k, t: clockNow() }]; const says = { liv: 'The extra life is out there', evne: 'The power card is out there', skall: 'Banana peel is out', raseri: 'Now they are angry!', jubel: 'Listen to that crowd!', tips: 'Scrap on the way', nott: 'One more golden coconut' }[k]; if (says) hint(says); else if (k.startsWith('m_') && d.x.s === 'slag') hint(`${nameOfCard(k)}! Look at it now`); else if (mon(k)) hint(d.x.s === 'slag' ? `${nameOfCard(k)} is coming in` : `${nameOfCard(k)} waits for the next one`); });
app.on('kombo', ({ k, fresh }) => { had.add(k); play('publikum_jubler', .8); if (stage) shout('Combo!', `${COMBOS.find((c) => c.k === k).name}${fresh ? '. New one: +1 star' : ''}`); buzz([20, 40, 20]); });
app.on('bok', (b) => { book = b; if (b.r !== run) { if (kept) kept.films ??= link.reel().top(); link.reel().clear(); run = b.r; late = []; had = new Set(); chiefs = []; } });
app.on('slutt', (s) => { mine.shows++; keep(); if (!s.real) { setTimeout(() => link.more?.(), 1600); return; } kept = Object.assign(s, { run, where: at }); ending = true; clearTimeout(ending.t); setTimeout(() => { ending = false; if (document.body.dataset.page === 'vent') return; if (d?.x?.s === 'slag') later(); else after(s); }, leaving ? 0 : 1500); });
app.on('minne', () => { if (open() === 'start') front(); });
// Gjetningene: litt budsjett for å ha rett.
app.on('gjett', ({ what, words, answers, right }) => { const box = $('#gjett'); if (what === 'spor') { box.innerHTML = `<p>${words}</p><button type="button" data-ja>${answers[0]}</button><button type="button" data-nei>${answers[1]}</button>`; box.hidden = false; } else if (what === 'svart') { box.innerHTML = '<p>Let us see...</p>'; setTimeout(() => { box.hidden = true; }, 1500); } else { box.hidden = true; if (what === 'fasit' && stage) hint(right ? 'You guessed right! More coins' : 'Wrong guess this time'); } });
let ending = false, leaving = false, wonAt = -99, kept = null, halt = null, levels = null;   // den siste sendingen, som ligger i menyen, det som stopper reprisen, og det som lukker spørsmålet om nivå
const later = () => hint('Your stars and the paper wait in the menu', false, 5000);
const goals = (b) => `<ul class="maal">${listOf(b).map((s) => `<li class="${s.much(b) >= 1 ? 'on' : ''}">${I.stjerne}<span>${s.words}</span><b>${s.says(b)}</b></li>`).join('')}</ul>`;
const open = () => $('.ark.paa')?.id ?? null;
// Apen er i kamp mens du ser på noe annet.
const naa = () => { $('#naa').hidden = !(d?.x && (d.x.s === 'slag' || (run && run !== kept?.run)) && ['kortene', 'replay', 'aviser', 'slutt', 'filmen', 'utklipp', 'leken'].includes(open())) || ending; };
const home = () => { if (!app.live) { page(null); link.page('kode'); } else if (d?.x) page(null); else front(); };

// --- Etter sendingen: reprise, aviser og stjerner ---

function after(s) {
  link.page('spill'); const clips = s.clips.filter((c) => c.frames.some((f) => f.d.x));
  mine.tip = tipOf(s.book); keep(); if (!clips.length) { result(s); return; }
  const box = $('#replay'); box.innerHTML = `<header><h2>The best moments</h2><span class="nr"></span></header><div class="scenen"><canvas></canvas><span class="rep">Replay</span><div class="rop2" hidden></div></div><footer><p><b></b></p><button type="button" class="quiet">Skip</button></footer>`; page('replay');
  let show = null, c = 0, i = 0, stop = false; const done = () => { if (stop) return; stop = true; halt(); result(s); };
  const start = () => { if (show) show.gone = true; const q = clips[c], sheet = document.createElement('canvas'); $('.scenen canvas', box).replaceWith(sheet); show = new Field(sheet, placeOf(q.frames.find((f) => f.d.x).d), look()); show.lean = lean; $('.nr', box).textContent = `${c + 1} of ${clips.length}`; $('footer p', box).innerHTML = `<b></b><br>+${crowdText(q.gain)} viewers`; $('footer b', box).textContent = q.words; };
  let told = false; start(); const timer = setInterval(() => { const q = clips[c], now = i * .12; if (now < lasts(q)) { const f = frameAt(q, now); if (f.x) { show.set(f); show.crowd = f.x.a ?? 0; show.board = 'REPLAY'; } if (f.now && !told) { told = true; shoutIn($('.rop2', box), q.words, `+${crowdText(q.gain)}`); } i++; } else if (now > lasts(q) + 1.4) { i = 0; told = false; if (++c >= clips.length) done(); else start(); } else i++; }, 120);
  halt = () => { halt = null; stop = true; clearInterval(timer); if (show) show.gone = true; }; $('footer button', box).onclick = done;
}
const day = () => new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
function press(s) {
  const box = $('#aviser'), [p, ...more] = s.pages, b = s.book; if (!p) { result(s); return; } const row5 = (n) => `<span class="fem" aria-label="${n} of 5">${Array.from({ length: 5 }, (_, j) => svg('<path d="M12 2.500l2.900 6.100 6.600.9-4.800 4.700 1.200 6.700L12 17.700l-5.900 3.200 1.200-6.700L2.500 9.500l6.600-.9z"/>', j < n ? 'class="on"' : '')).join('')}</span>`;
  const beast = body(p.kind === 'boss' ? chiefs.at(-1) ?? p.face : p.face), end = b.w === 'arena' ? `The ape got to wave ${b.e}${b.p ? `, and ${b.p} points went to you both` : ''}.` : b.w === 'build' ? `The nest held until wave ${b.e}.` : `The ape got to boss ${b.e}.`;
  box.innerHTML = `<div class="rull"><article class="blad"><p class="ore"><span>No. ${mine.shows}</span><span>Evening edition</span><span>1 coconut</span></p><h3>${p.paper}</h3><p class="linja">${day()} &nbsp;•&nbsp; ${crowdText(b.b)} watched</p><h2>${p.head}</h2><p class="ingress">${p.sub}</p>${p.face ? `<figure><img class="bg" src="bilder/${b.w === 'build' ? 'kart-stier' : 'arena'}.webp" alt=""><img class="mo" src="bilder/h-${beast}.webp" alt=""><img class="ap" src="bilder/side-ape.webp" alt=""></figure>` : ''}
    <div class="spalter"><p>${end} The show was on air for ${Math.max(1, Math.round(b.t / 60))} ${b.t < 90 ? 'minute' : 'minutes'}.</p>${more.length ? more.map((q) => `<p><b>${q.head}${/[.!?]$/.test(q.head) ? '' : '.'}</b> ${q.sub}</p>`).join('') : `<p>${p.small.at(-1)}.</p>`}</div>
    <h4>What the critics say</h4><div class="kritikk">${critics(b).map((c) => `<div><b>${c.name}</b>${row5(c.stars)}<p>${c.says}</p></div>`).join('')}</div><p class="raadet"><b>Next time, try this</b>${mine.tip ?? tipOf(b)}</p></article></div><footer><button type="button" class="key" data-igjen>${app.live ? 'One more show' : 'Done'}</button></footer>`;
  page('aviser'); play('ny_avis'); $('footer .key', box).onclick = home;
}
function result(s) {
  const money = purse(), locked = CARDS.filter((c) => (c.places.includes(at) || (c.kind === 'bosses' && at !== 'build')) && !own()[c.k] && priceToGet(c.k)).sort((a, b) => priceToGet(a.k) - priceToGet(b.k)), next = locked.filter((c) => c.k.startsWith('a_'))[mine.shows % 2] ?? locked[0];
  const all = s.got + (s.bonus ?? 0), b = s.book, ape = link.solo?.() ?? 'The ape', cost = next ? priceToGet(next.k) : 0; const title = s.bonus && b.w === 'arena' ? `${ape} made it!` : s.bonus ? WINS[s.bonus - 1] : all ? `${all} ${all === 1 ? 'star' : 'stars'} tonight` : 'Off the air';
  const box = $('#slutt'); box.innerHTML = `<div class="rull"><div class="board"><h1>${title}</h1><div class="stj">${Array.from({ length: 5 }, (_, n) => I.stjerne.replace('<svg', `<svg class="${n < s.got ? 'on' : ''}" style="--n:${n}"`)).join('')}</div>${s.bonus ? `<p>${b.w === 'arena' ? 'All the waves are down. One extra star! The next show is harder.' : `You held the nest on <b>${LEVELS[s.bonus - 1][0]}</b>. ${s.bonus} extra ${s.bonus === 1 ? 'star' : 'stars'}!`}</p>` : link.solo?.() ? `<p>${ape} remembers what happened. Try again!</p>` : ''}${goals(b)}${s.awards.length ? `<p><b>New prize:</b> ${s.awards.map((w) => w.name).join(', ')}</p>` : ''}</div>
    ${basketOf()}${next ? `<button type="button" class="neste3" data-k="${next.k}"><img src="${pic(next.k)}" alt=""><span><small>${cost <= money ? 'You can get a new monster!' : 'Next new monster'}</small><b>${nameOfCard(next.k)}</b><i class="lages"><i style="transform:scaleX(${Math.min(1, money / cost)})"></i></i><small>${cost <= money ? `Tap to get it for ${cost} stars` : `${cost - money} more ${cost - money === 1 ? 'star' : 'stars'}`}</small></span></button>` : ''}
    <button type="button" class="key" data-igjen>${app.live ? 'One more show' : 'Done'}</button><button type="button" class="quiet" data-avis>Read the paper</button>${filmsOf(s).length ? '<button type="button" class="quiet" data-film>Make a film to share</button>' : ''}</div>`;
  page('slutt'); if (result.last !== s) { if (s.bonus) party(s.bonus); if (all) { for (let n = 0; n < s.got; n++) play('stjerne', .8, .3 + n * .28); play('seier', .8, .5 + s.got * .28); } else play('tap', .8); } result.last = s; box.onclick = (e) => { const c = e.target.closest('[data-k]'); if (c) one(c.dataset.k, 'slutt'); else if (e.target.closest('[data-igjen]')) home(); else if (e.target.closest('[data-avis]')) press(s); else if (e.target.closest('[data-film]')) films(s); };
}

// Kurven alle i rommet fyller sammen. Den på mobilen legger i sin del når den har vært med på en runde, se verden/felleskurv.js.
let shared = null;
const inBasket = ([have, full, each, done, left, gift]) => `<p><b>Your shared basket</b><span>${have} of ${full}</span></p><div class="lages"><i style="transform:scaleX(${Math.min(1, have / full)})"></i></div><small>${done ? 'You have filled all of today. More tomorrow!' : gift && left === 1 ? `Fill it together. Next up for all of you: ${gift}` : `+60 when you play together, and all the points you lock. Full means ${each} points for each of you`}</small>`;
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
const crew = (where = at) => deckOf(store.now, where);
let at = 'arena';   // stedet man ser på de fem til: kampen som går, eller den man velger selv
let slot = null;    // plassen på scenen som skal byttes
const TABS = [['start', 'Show', '<path d="M4 7h16v11H4zM8 3l4 4 4-4M8 21h8"/>'], ['kortene', 'Monsters', '<path d="M12 3c-5 0-8 3.500-8 8 0 3 1.500 4.500 3 5.500V20h10v-3.500c1.500-1 3-2.500 3-5.500 0-4.500-3-8-8-8zM9 11h.1M15 11h.1M10 20v-3M14 20v-3"/>'], ['utklipp', 'Papers', '<path d="M4 4h13v16H4zM17 8h3v12h-3M7 8h7M7 12h7M7 16h4"/>']];
const tabs = (on) => `<nav class="bunnen">${TABS.map(([k, n, i]) => `<button type="button" data-fane="${k}" ${k === on ? 'aria-current="page"' : ''}>${svg(i)}${n}</button>`).join('')}</nav>`;
$('#kortspillet').addEventListener('click', (e) => { const t = e.target.closest('[data-fane]')?.dataset.fane; if (!t) return; endGame(); buzz(8); if (t === 'start') home(); else if (t === 'kortene') castPage(); else papersPage(); });
const pickStage = () => `<div class="sted">${['arena', 'boss', 'build'].map((k) => `<button type="button" data-sted="${k}" aria-pressed="${k === at}">${k === 'arena' ? 'Colosseum' : k === 'boss' ? 'Bosses' : 'Build'}</button>`).join('')}</div>`;
const onStage = (attr = () => '', now = null) => `<div class="scene5"><div class="paerer">${'<i></i>'.repeat(13)}</div><div class="fem5" style="--n:5">${Array.from({ length: CREW }, (_, i) => { const k = crew()[i]; return k ? tile(k, i, now === i ? 'valgt' : '').replace('<button', `<button ${attr(k, i)}`) : '<span class="brikk tom">?</span>'; }).join('')}</div></div>`;

// Forsiden mens man venter på spilleren: hvem som er med, hva det står på skiltet i arenaen, og et spill å ta imens.
const frontKey = () => `${Boolean(d?.g)}`;
function front() { front.key = frontKey(); endGame();
  const box = $('#start'), r = rank(store.now); mine.who ??= 0;
  box.innerHTML = `<div class="rull"><header class="paaluft"><img src="../verden/bilder/side-logo.webp" alt="APEduction"><div><h1>You are on air</h1>${starry(purse())}<small>${r.name}</small></div></header>
    <p class="venter"><i></i><span>${d?.g ? 'They are in another game right now.' : 'Waiting for the player.'} Ask them to walk into <b>The Colosseum</b> or <b>Build to survive</b>.</span></p>
    ${mine.tip ? `<p class="tips3"><b>From the papers</b>${mine.tip}</p>` : ''}
    <h2>Your five</h2>${onStage(() => 'data-bytt')}<button type="button" class="quiet" data-bytt>Change them</button>
    <h2>Who sends the monsters?</h2><p>It says so on the sign in the arena.</p><div class="hvem">${SENDERS.map((n, i) => `<button type="button" data-hvem="${i}" aria-pressed="${i === mine.who}">${n || 'My studio'}</button>`).join('')}</div>
    <h2>Play while you wait</h2><div class="spill3">${gameTiles()}</div><button type="button" class="quiet" data-lyd>${soundWords()}</button></div>${tabs('start')}`;
  page('start');
  box.onclick = (e) => { const w = e.target.closest('[data-hvem]'), g = e.target.closest('[data-spill]'); if (w) { mine.who = Number(w.dataset.hvem); keep(); app.who = mine.who; app.equip(); $$('[data-hvem]', box).forEach((o) => o.setAttribute('aria-pressed', o === w)); buzz(8); } else if (g) game1(g.dataset.spill, front); else if (e.target.closest('[data-bytt]')) castPage(); };
}
app.who = mine.who ?? 0;

// Et minispill i ventetiden. Kommer spilleren, lukkes det av seg selv.
const gameTiles = () => Object.entries(GAMES).map(([k, g]) => `<button type="button" data-spill="${k}"><b>${g.name}</b><span>${g.about}</span>${store.now.best[k] ? `<small>Best: ${g.best(store.now.best[k])}</small>` : ''}</button>`).join('');
let playing = null;
function endGame() { playing?.stop(); playing = null; }
function game1(k, back) {
  endGame(); const box = $('#leken'), g = GAMES[k]; box.innerHTML = `<header><h2>${g.name}</h2><button type="button" class="quiet" data-ut>Back</button></header><div class="rull"><div class="game"></div><p class="svar" role="status">${g.about}</p><button type="button" class="key" data-om hidden>Play again</button></div>`; page('leken');
  const start = () => { $('[data-om]', box).hidden = true; playing = g.play($('.game', box), ({ score, pays, words }) => { const s = app.finished(k, { score, pays }); $('.svar', box).textContent = `${words}${s.best ? '. Your best yet!' : ''}${s.pays ? ` +${s.pays} coins` : ''}`; $('[data-om]', box).hidden = false; }); };
  start(); box.onclick = (e) => { if (e.target.closest('[data-ut]')) { endGame(); back(); } else if (e.target.closest('[data-om]')) { endGame(); start(); } };
}

// Monstrene: fem på scenen, og resten under. Trykk på en på scenen og så på den som skal inn.
function castPage(y = 0) {
  if (!['arena', 'boss', 'build'].includes(at)) at = 'arena'; const box = $('#kortene'), now = crew(), mineNow = own(); if (slot !== null && !now[slot]) slot = null;
  const rest = CARDS.filter((c) => c.k.startsWith('a_') && c.places.includes(at) && !now.includes(c.k)).map((c) => c.k), sort = (l) => l.sort((a, b) => Boolean(mineNow[b] ?? 1) - Boolean(mineNow[a] ?? 1) || priceToGet(a) - priceToGet(b));
  const cell = (k, on = false) => (plays(at, k, mineNow) || mineNow[k] > 0 ? tile(k, '', on ? 'valgt' : '') : `<button type="button" class="brikk laast ${kindOf(k)}" data-k="${k}" data-las aria-label="${nameOfCard(k)}, ${priceToGet(k)} stars"><img src="${pic(k)}" alt=""><b>${nameOfCard(k)}</b><span>${starry(priceToGet(k))}</span></button>`);
  const bosses = sort(CARDS.filter((c) => c.kind === 'bosses').map((c) => c.k)), twists = sort(CARDS.filter((c) => c.kind === 'mutations').map((c) => c.k));
  const skin = (l) => { const on = store.now[l.slot] === l.k, had = store.now.skins.includes(l.k); return `<button type="button" data-skin="${l.k}" aria-pressed="${on}"><span class="prove"><img src="bilder/arena.webp" class="bg" alt=""><img class="mo ${l.slot === 'coat' ? `pels-${l.k}` : ''}" src="bilder/h-${l.slot === 'coat' ? 'vanlig' : 'stor'}.webp" alt="">${l.slot === 'entrance' ? `<span class="drys ${l.k}">${'<i></i>'.repeat(14)}</span>` : ''}</span><b>${l.name}</b><em>${on ? 'On. Tap to take off' : had ? 'Put on' : starry(l.price)}</em></button>`; };
  box.innerHTML = `<header><h2>Your five</h2>${starry(purse())}</header><div class="rull">${pickStage()}${onStage((k, i) => `data-plass="${i}"`, slot)}<p class="om">${slot === null ? 'Tap one on the stage to swap it.' : `Who takes the place of ${nameOfCard(now[slot])}?`}</p><h3>${slot === null ? 'On the bench' : 'Swap in'}</h3><div class="benk">${sort(rest).map((k) => cell(k)).join('')}</div>
    ${at !== 'build' ? `<h3>Boss for every fifth wave</h3><div class="benk">${bosses.map((k) => cell(k, k === app.boss || k === store.now.boss)).join('')}</div>` : ''}<h3>Twists you can be offered</h3><div class="benk">${twists.map((k) => cell(k)).join('')}</div>
    <h3>Looks</h3><p class="om">Only for fun. They never make a monster stronger.</p><div class="skinn">${SKINS.map(skin).join('')}</div></div>${tabs('kortene')}`;
  if (!$('#kortene').classList.contains('paa')) page('kortene'); $('.rull', box).scrollTop = y;
}
$('#kortene').addEventListener('click', (e) => {
  const y = $('#kortene .rull')?.scrollTop ?? 0, q = (s) => e.target.closest(s), k = q('[data-k]')?.dataset.k;
  if (q('[data-sted]')) { at = q('[data-sted]').dataset.sted; slot = null; castPage(); } else if (q('[data-skin]')) wear(q('[data-skin]').dataset.skin, y);
  else if (q('[data-plass]')) { const n = Number(q('[data-plass]').dataset.plass); if (slot === n) one(k, 'kortene'); slot = slot === n ? null : n; if (slot !== null) { castPage(y); buzz(8); } }
  else if (!k) return; else if (q('[data-las]') || k.startsWith('m_')) one(k, 'kortene'); else if (k.startsWith('b_')) { store.lead(k); buzz(8); castPage(y); }
  else if (slot === null) one(k, 'kortene'); else { const list = [...crew()]; list[slot] = k; store.build(at, list); if (app.hand?.place === at) { app.hand.crew = crew(); if (stage) row(); } slot = null; buzz([10, 30, 10]); castPage(y); }
});
function wear(k, y) { if (store.paint(k)) { buzz(12); castPage(y); return; } const l = SKINS.find((q) => q.k === k); $(`[data-skin=${k}] em`).textContent = `${l.price - purse()} more to go`; }

// Avisene som er tatt vare på.
function papersPage() {
  const all = album(), box = $('#utklipp'); box.innerHTML = `<header><h2>The papers</h2></header><div class="rull">${mine.tip ? `<p class="tips3"><b>Tip for the next show</b>${mine.tip}</p>` : ''}${all.length ? `<ul class="utklipp">${all.map((p) => `<li><small>${p.paper}, ${p.day}</small><b>${p.head}</b><span>${p.sub}</span></li>`).join('')}</ul>` : '<p class="om">Every show ends up in the papers. They are kept here.</p>'}<p class="om">Your monsters, stars and papers are kept on this device only.</p><button type="button" class="quiet" data-slett>Delete this studio</button></div>${tabs('utklipp')}`; page('utklipp');
  box.onclick = (e) => { const b = e.target.closest('[data-slett]'); if (!b) return; if (b.dataset.slett !== 'ja') { b.dataset.slett = 'ja'; b.textContent = 'Tap again to delete everything'; return; } app.forget(); for (const k of Object.keys(mine)) delete mine[k]; mine.shows = 0; app.who = 0; try { localStorage.removeItem(KEEP); } catch { /* da var det ingenting der */ } papersPage(); };
}

// Ett kort, stort, med alt det kan.
function one(k, from) {
  if (!k) return; const has1 = (own()[k] ?? 1) > 0, p = priceToGet(k), box = $('#ett'), shoots = SHOOTS[k] ? ' It keeps the spot you give it until the ape comes close.' : '';
  box.innerHTML = `<div class="midt"><div class="stort ${kindOf(k)}"><img src="${pic(k)}" alt=""><h2>${nameOfCard(k)}</h2></div><p>${saysOf(k)}${shoots}</p><div class="kn">${has1 || from === 'spill' ? '' : p <= purse() ? `<button type="button" class="key" data-kjop>Get it for ${p} stars</button>` : `<p>${p - purse()} more ${p - purse() === 1 ? 'star' : 'stars'} to go. You get stars for good shows.</p>`}<button type="button" class="quiet" data-av>${has1 || from === 'spill' ? 'Close' : 'Not now'}</button></div></div>`;
  $$('.ark').forEach((e) => { if (e.id !== from) e.classList.remove('paa'); }); box.classList.add('paa'); $('#spill').inert = true;
  box.onclick = (e) => { if (e.target.closest('[data-kjop]')) { if (store.buy(k)) { if (k.startsWith('b_')) store.lead(k); box.classList.remove('paa'); buzz([20, 40, 20]); if (from === 'slutt') result(result.last); else castPage($('#kortene .rull')?.scrollTop ?? 0); } return; } if (e.target.closest('[data-av]') || !e.target.closest('.midt > *')) { box.classList.remove('paa'); if (from === 'spill') page(null); } };
}
function menu() {
  const box = $('#ett'), sees = mine.eyes !== false; drop(); box.innerHTML = `<div class="midt"><h2>The show goes on</h2>${book ? `<div class="board"><h2>Tonight's stars</h2>${goals(book)}</div>` : ''}${basketOf()}<div class="kn"><button type="button" class="key" data-av>Back to the fight</button><button type="button" class="quiet" data-hjelp>How to play</button><button type="button" class="quiet" data-kort>My monsters</button>${kept ? '<button type="button" class="quiet" data-forrige>Last show</button>' : ''}<button type="button" class="quiet" data-lyd>${soundWords()}</button><button type="button" class="quiet" data-ser>${sees ? 'Hide' : 'Show'} the player's eyes</button><button type="button" class="quiet" data-slutt>Leave the studio</button></div></div>`; box.classList.add('paa'); $('#spill').inert = true;
  box.onclick = (e) => { if (e.target.closest('[data-slutt]')) { box.classList.remove('paa'); page(null); link.leave(); } else if (e.target.closest('[data-kort]')) castPage(); else if (e.target.closest('[data-hjelp]')) { const words = help.again(); page(null); goal(words); } else if (e.target.closest('[data-forrige]')) after(kept); else if (e.target.closest('[data-ser]')) { mine.eyes = !sees; keep(); if (big !== 'kart') swap(); page(null); } else if (e.target.closest('[data-av]')) page(null); };
}
const soundWords = () => `Sound: ${sounds() ? 'on' : 'off'}`;
// Alle knapper sier fra med det samme de er trykket. Monstrene har sine egne lyder.
$('#kortspillet').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b?.matches('[data-lyd]')) { setSounds(!sounds()); b.textContent = soundWords(); } if (b && !b.disabled && !b.closest('#rad')) play(b.matches('[data-av], [data-ut], #naa') ? 'tilbake' : 'trykk', .6); });
$('#meny').onclick = menu; $('#aapne').onclick = () => { app.openGate(); buzz(20); }; $('#pause .roligere').onclick = grades;

// Jo vanskeligere nivå, jo større fest.
function party(much) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; $('#fest')?.remove(); const c = Object.assign(document.createElement('canvas'), { id: 'fest', width: innerWidth, height: innerHeight }); $('#kortspillet').append(c); const p = c.getContext('2d'); let all = [], t = 0, last = performance.now(), next = 0; const long = 2.5 + much * 1.6;
  const tick = (now) => { const dt = Math.min(.05, (now - last) / 1000); last = now; t += dt; next -= dt; if (next <= 0 && t < long) { next = .9 / much; const x = innerWidth * (.12 + Math.random() * .76), y = innerHeight * (.1 + Math.random() * .4), hue = ['#ffd06a', '#ff6a4a', '#7fe0ec', '#a8f07a', '#e09aff'][Math.floor(Math.random() * 5)]; for (let i = 0; i < 22 + much * 7; i++) { const a = Math.random() * 6.3, s = 60 + Math.random() * (90 + much * 26); all.push({ x, y, dx: Math.cos(a) * s, dy: Math.sin(a) * s, t: 0, hue, r: 2 + Math.random() * 3 }); } } p.clearRect(0, 0, c.width, c.height); for (const b of all) { b.t += dt; b.x += b.dx * dt; b.y += b.dy * dt; b.dy += 90 * dt; b.dx *= .985; p.globalAlpha = Math.max(0, 1 - b.t / 1.5); p.fillStyle = b.hue; p.fillRect(b.x, b.y, b.r, b.r * 1.7); } all = all.filter((b) => b.t < 1.5); if ((t < long || all.length) && c.isConnected) requestAnimationFrame(tick); else c.remove(); }; requestAnimationFrame(tick);
}

$('#naa').onclick = () => { endGame(); page(null); }; $('#gjett').onclick = (e) => { if (e.target.closest('[data-ja]')) app.calls?.answer(true); else if (e.target.closest('[data-nei]')) app.calls?.answer(false); };
// Et bilde som mangler, skal ikke stå som et tomt felt.
document.addEventListener('error', ({ target: e }) => { if (e.tagName === 'IMG' && /bilder\/[hm]-/.test(e.src) && !e.dataset.bytt) { e.dataset.bytt = 1; e.src = e.src.includes('/h-') ? 'bilder/h-stor.webp' : 'bilder/m-stor.webp'; } }, true);

// Svarene fra spillet på det som bygges, og det som skjedde på kartet.
function did(m) {
  if (m.k !== 'spak') help.did(m.k); if (!field || !d?.x) return; const { k, x, z, i } = m, there = Number.isFinite(x) && x > 0;
  if (k === 'bygg') { field.fresh[i] = field.time; delete field.ends[i]; field.poof(x, z, '#ffe2a8', 12); hint(''); }
  else if (k === 'opp') { const b = d.x.d.find((o) => o[5] === i); field.fresh[i] = field.time; const n = b ? (GEAR[b[2]].ends ?? []).findIndex((q) => q.key === m.t) : -1; if (n >= 0) field.ends[i] = n; if (b) field.ring(b[0], b[1], '#ffd06a', 3); }
  else if (k === 'pott' && m.y > 0) { help.did('trygt'); shout(`+${m.y} safe!`, 'The points are yours'); play('seier', .6); buzz(20); }
  else if (k === 'mistet') { shout(`${m.n} points gone!`, 'The ape got hit before they landed'); play('tap', .7); buzz([60, 40, 60]); }
  else if (k === 'brekk') { field.shake = 12; shout('THE LEVER BROKE!', 'Double points, and the monsters are dizzy', 3000); play('publikum_jubler'); play('oppgradering', 1, .1); buzz([40, 40, 40, 40, 120]); }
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
  begin() { play('godtatt'); d = null; leaves(); run = null; book = null; asked = null; ending = leaving = false; front(); },
  // Siden før koden: kortene kan bygges uten at noen spiller.
  cards() { d = null; castPage(); },
  get busy() { return ending || Boolean(open() && open() !== 'start'); },
  rest() { page(null, true); },
  shut() { leaving = true; leaves(); d = null; page(null); },
  // Tegner spillet kartet selv? Da skjules bakgrunnen, figurene og tårnene våre.
  live(on) { $('#midten').classList.toggle('levende', on); if (field) field.live = on; if (!on) share.key = ''; },
  get cut() { const c = cutOf(); share.key = JSON.stringify(c); return c; },
  get field() { return field; }, after, front, films,
};
