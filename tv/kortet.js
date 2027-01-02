import { card } from './kort.js';
import { THINGS } from '../verden/tvting.js';

// Hvordan et kort ser ut. Rammen har egen form for hver type, så man ser forskjell også uten farger.
export const svg = (d, more = '') => `<svg viewBox="0 0 24 24" aria-hidden="true" ${more}>${d}</svg>`;
export const I = { klo: svg('<path d="M6 4c0 7-1 11-3 16M13 3c0 8-1 12-3 18M20 4c0 7-1 11-3 16"/>'), hjerte: svg('<path d="M12 20S3 14.500 3 8.500C3 5.500 5.300 4 7.500 4 9.500 4 11 5 12 6.800 13 5 14.500 4 16.500 4 18.700 4 21 5.500 21 8.500 21 14.500 12 20 12 20z"/>'), stjerne: svg('<path d="M12 2.500l2.900 6.100 6.600.9-4.800 4.700 1.200 6.700L12 17.700l-5.900 3.200 1.200-6.700L2.500 9.500l6.600-.9z"/>'), bytt: svg('<path d="M4 9h14l-4-4M20 15H6l4 4"/>'), par: svg('<path d="M9.500 14.500l5-5M8 11l-2.500 2.500a3.500 3.500 0 005 5L13 16M16 13l2.500-2.500a3.500 3.500 0 00-5-5L11 8"/>'), kort: svg('<rect x="3" y="6" width="11" height="15" rx="2"/><path d="M8 3h11a2 2 0 012 2v12"/>') };
const wood = (d) => `<path d="${d}" fill="var(--c2)"/>`;
const TOP = {
  enemy: wood('M10 9 C4 -2 2 -8 5 -14 C10 -8 17 -3 24 1 L76 1 C83 -3 90 -8 95 -14 C98 -8 96 -2 90 9 Z'),
  boss: wood('M12 6 L16 -11 L33 0 L50 -15 L67 0 L84 -11 L88 6 Z') + '<g fill="#ffd06a"><circle cx="16" cy="-10" r="3.600"/><circle cx="50" cy="-14" r="4.200"/><circle cx="84" cy="-10" r="3.600"/></g>',
  mut: '<path d="M0 26 C-5 8 8 -4 24 -2 C30 -13 45 -11 50 -4 C58 -14 74 -10 78 -1 C93 -3 105 10 100 27 Z" fill="var(--c2)"/>',
  help: '<g fill="var(--c2)"><path d="M50 4 C38 2 26 -4 24 -14 C38 -15 48 -8 50 4z"/><path d="M50 4 C62 2 74 -4 76 -14 C62 -15 52 -8 50 4z"/></g>',
  show: '',
};
const EXTRA = {
  mut: '<g fill="var(--c)"><path d="M6 18 C1 9 11 1 25 4 C32 -7 44 -5 50 2 C58 -8 71 -5 76 4 C90 2 99 10 94 20 L94 36 C94 43 87 43 87 36 L87 24 C80 13 20 13 14 24 L14 46 C14 53 6 53 6 46 Z"/></g><circle cx="78" cy="9" r="3" fill="#fff6"/><circle cx="25" cy="9" r="2.400" fill="#fff6"/>',
  show: (() => { let s = ''; const at = [...Array(8)].map((_, i) => [8 + i * 12, 3.5]).concat([...Array(7)].flatMap((_, i) => [[3.6, 16 + i * 12.4], [96.4, 16 + i * 12.4]])); for (const [x, y] of at) s += `<circle cx="${x}" cy="${y}" r="2.500" fill="#fff0bd"/>`; return s; })(),
  help: '<g fill="var(--c)"><path d="M48 3 C39 0 31 -4 28 -11 C38 -11 46 -6 48 3z"/><path d="M52 3 C61 0 69 -4 72 -11 C62 -11 54 -6 52 3z"/></g>',
};
// Rammen: tre med farge, åpent vindu til bildet, et pergament til navnet og et felt nederst.
const frame = (t) => `<svg class="ramme" viewBox="0 0 100 146" aria-hidden="true">${TOP[t]}<path fill-rule="evenodd" fill="var(--c2)" d="M11 0H89A11 11 0 01100 11V135A11 11 0 0189 146H11A11 11 0 010 135V11A11 11 0 0111 0Z M8 34 V86 A4 4 0 0012 90 H88 A4 4 0 0092 86 V34 C92 18 76 9 50 9 C24 9 8 18 8 34Z"/><path fill-rule="evenodd" fill="var(--c)" d="M12 3H88A9 9 0 0197 12V134A9 9 0 0188 143H12A9 9 0 013 134V12A9 9 0 0112 3Z M8 34 V86 A4 4 0 0012 90 H88 A4 4 0 0092 86 V34 C92 18 76 9 50 9 C24 9 8 18 8 34Z"/><path d="M8 34 V86 A4 4 0 0012 90 H88 A4 4 0 0092 86 V34 C92 18 76 9 50 9 C24 9 8 18 8 34Z" fill="none" stroke="#ffd06a" stroke-width="1.800"/>${EXTRA[t] ?? ''}<path d="M2 91 Q50 86 98 91 L98 117 Q50 113 2 117Z" fill="#fbe6bb" stroke="#4a2405" stroke-width="1.600"/><rect x="6" y="119" width="88" height="22" rx="7" fill="#0005"/></svg>`;
export const FRAME = Object.fromEntries(['enemy', 'boss', 'mut', 'help', 'show'].map((t) => [t, frame(t)]));

// Klør og hjerter på monstrene. Hjertene er slagene de tåler i arenaen, og klørne følger hvor tunge de er (FOES i verden/gladiator.js).
export const STATS = { vanlig: [1, 2], liten: [1, 1], kryper: [1, 1], stor: [2, 2], sag: [2, 2], spytter: [2, 2], kriger: [2, 2], vakt: [2, 2], bueskytter: [3, 1], pistolvakt: [2, 2], rakettbamse: [4, 3], lavakaster: [3, 3], ildmaker: [4, 3], hornet: [3, 3], mutant: [2, 2], sagmann: [2, 2], skjold: [3, 5], kjempe: [4, 4], miniboss: [5, 12], golemboss: [5, 16], krabbeboss: [5, 17], edderkoppboss: [5, 18], bukkboss: [6, 21], bamseboss: [6, 22], ormboss: [6, 26], flaggermusboss: [7, 27], romboss: [7, 29], kjempeboss: [8, 36], kraken: [9, 36], titan: [10, 46] };
const PRICE = { a_vanlig: 10, a_liten: 10, a_kryper: 10, a_stor: 15, a_sag: 20, a_spytter: 15, a_kriger: 20, a_vakt: 20, a_bueskytter: 20, a_pistolvakt: 20, a_rakettbamse: 30, a_lavakaster: 25, a_ildmaker: 30, a_hornet: 25, a_mutant: 20, a_sagmann: 20, a_skjold: 25, a_kjempe: 35, m_rask: 15, m_lyser: 20, m_kjempe: 25, m_gull: 30, b_golemboss: 25, b_krabbeboss: 30, b_edderkoppboss: 30, b_bukkboss: 35, b_bamseboss: 35, b_ormboss: 40, b_flaggermusboss: 45, b_romboss: 50, b_kjempeboss: 55, b_kraken: 70, b_titan: 80, raseri: 30, evne: 40, liv: 55, skall: 25, reklame: 0, jubel: 0, tips: 30, nott: 45 };
export const costOf = (k, own) => (k === 'liv' && own?.liv > 1 ? 45 : k === 'evne' && own?.evne > 1 ? own.evne > 2 ? 26 : 33 : PRICE[k]);
const WORDS = { m_rask: 'Fast', m_lyser: 'Glows', m_kjempe: 'Grows', m_gull: 'Gold', raseri: 'All angry', evne: 'Hits x2', liv: '+1 life', skall: 'Trips one', reklame: '+25 coins', jubel: 'Crowd!', tips: '+20', nott: '+1' };
const ART = { raseri: 'x-raseri', evne: 'x-evne', liv: 'k-liv', skall: 'k-banan', reklame: 'k-reklame', jubel: 'k-jubel', tips: 'k-banan', nott: 'k-nott' };
export const kindOf = (k) => (k.startsWith('a_') ? 'enemy' : k.startsWith('b_') ? 'boss' : k.startsWith('m_') ? 'mut' : card(k).helps && k !== 'reklame' ? 'help' : 'show');
const SHORT = { skall: 'Banana', a_bueskytter: 'Archer', a_pistolvakt: 'Gun guard', a_lavakaster: 'Lava rock', a_ildmaker: 'Fire Maker', a_rakettbamse: 'Rocket ted' };
export const mon = (k) => /^[ab]_/.test(k);
export const nameOfCard = (k) => { const n = card(k).name.replace(/^The /, ''); return n[0].toUpperCase() + n.slice(1); };
// miniboss i spillet er kroppen til den med saga.
export const body = (k) => ({ miniboss: 'sag', sagboss: 'sagmann', smaastein: 'golemboss' }[k] ?? k);
export const pic = (k) => `bilder/${mon(k) ? `m-${k.slice(2)}` : k.startsWith('m_') ? `x-${k.slice(2)}` : ART[k]}.webp`;
export const priceToGet = (k) => THINGS.find((t) => t.k === k)?.price[0] ?? 0;
const plain = (k) => ({ evne: 'The ape picks it up and gets a super power for a while.', liv: 'The ape gets one more life.', skall: 'A monster that walks over it slips and falls.' }[k] ?? card(k).says);
export const saysOf = (k) => ({ enemy: `${plain(k)}. ${STATS[k.slice(2)]?.[1]} ${STATS[k.slice(2)]?.[1] === 1 ? 'hit' : 'hits'} to beat.`, boss: `${plain(k)}. Can come every fifth wave.`, mut: `${plain(k)}. Lay it on a monster.` }[kindOf(k)] ?? plain(k)).replace(/\.\. /, '. ').replace(/([^.!])$/, '$1.');
export const face = (k, { more = '', cls = '', tag = 'button', attr = '', get = false, own = null } = {}) => {
  const t = kindOf(k), [a, h] = STATS[k.slice(2)] ?? [];
  return `<${tag} ${tag === 'button' ? 'type="button"' : 'aria-hidden="true"'} class="c ${t} ${cls}" data-k="${k}" ${attr}><span class="art"><img ${mon(k) ? 'class="fig"' : ''} src="${pic(k)}" alt=""></span>${FRAME[t]}<b class="navn ${SHORT[k] || nameOfCard(k).length < 10 ? '' : 'lang'}"><span>${SHORT[k] ?? nameOfCard(k)}</span></b><span class="pris"><b>${costOf(k, own)}</b></span><span class="par">${I.par}</span>${get ? `<span class="koster">${priceToGet(k)}${I.stjerne}</span>` : `<span class="bunn">${mon(k) ? `<span class="klo">${I.klo}<b>${a}</b></span><span class="liv"><b>${h}</b>${I.hjerte}</span>` : `<span class="ord">${WORDS[k] ?? ''}</span>`}</span>`}${more}</${tag}>`;
};
export const back = (style = '') => `<span class="c bak" ${style}><span class="rygg"></span><img src="../verden/bilder/side-acehode.webp" alt=""></span>`;
