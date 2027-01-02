// Dagens aviser: tre forsider etter sendingen, skrevet av det som skjedde. Setningene er ferdige, og ingen skriver noe selv.
// papers(boka, mer) gir { paper, head, sub, small, kind, face, theme, viewers, studio }. face er monsteret på bildet, og kind sier hva slags sak det er. Forsidene ligger i albumet på mobilen.
import { crowdText, starsOf } from '../verden/tvting.js';
import { fits } from '../verden/klestema.js';

const PAPERS = ['The Banana Times', 'Jungle Post', 'The Daily Ape', 'Treetop News', 'Coconut Weekly', 'The Morning Vine'];
const ALBUM = 'apeduction.tv.album';
const KEEPS = 30;
const FACES = { vanlig: 'Thin one', liten: 'Creep', kryper: 'Crawler', stor: 'Big one', sag: 'Saw', spytter: 'Spitter', kriger: 'Warrior', hornet: 'Horned one', mutant: 'Mutant', sagmann: 'Sword-Saw', skjold: 'Shield', kjempe: 'Giant', vakt: 'Guard', bueskytter: 'Bone archer', pistolvakt: 'Plasma guard', rakettbamse: 'Rocket teddy', lavakaster: 'Lava thrower', ildmaker: 'Fire Maker' };
const plain = (k) => FACES[k] ?? 'A big one';

// Sakene, de viktigste først. when sier om det skjedde, og l er linjene i boka over sendingen.
const STORIES = [
  { kind: 'boss', when: (l) => l.boss || l.crowned, say: ['THE BOSS IS DOWN!', 'Goliath had a bad day', 'Big, scary and beaten'], sub: (b) => (b.w === 'boss' ? 'The arena shook. Then it was very quiet.' : `The arena shook in wave ${b.e}. Then it was very quiet.`) },
  { kind: 'nott', when: (l) => l.lastnut, say: ['THE LAST COCONUT IS SAFE', 'Two nuts and a miracle'], sub: () => 'The nest was almost empty. The ape was not finished.' },
  { kind: 'tyv', when: (l) => (l.rescued?.[0] ?? 0) >= 2, say: ['THIEF CAUGHT!', 'Hands off the golden nuts'], sub: (b) => `${b.l.rescued[0]} stolen coconuts came home again.` },
  { kind: 'gull', when: (l) => l.golden, say: ['Superstar falls on live TV', 'All that glitters gets bonked'], sub: () => 'The golden monster did not want to talk to us.' },
  { kind: 'nesten', when: (l) => l.brink, say: ['ONE LIFE LEFT. STILL WON', 'How is this ape alive?', 'My heart cannot take this'], sub: () => 'Viewers spilled their popcorn all over the jungle.' },
  { kind: 'jevn', when: (l) => (l.even?.[0] ?? 0) >= 2, say: ['Fight of the year. Again', 'Nobody dared to blink', 'Too close to call'], sub: (b) => `${b.l.even[0]} dead even fights in one show.` },
  { kind: 'sekund', when: (l) => l.late || l.last, say: ['Out at the last second!', 'The clock lost'], sub: () => 'The portal closed behind a very sweaty ape.' },
  { kind: 'haar', when: (l) => (l.hair?.[0] ?? 0) >= 2, say: ['ESCAPED BY A HAIR!', 'So close it could smell the bananas'], sub: (b) => `It happened ${b.l.hair[0]} times. The ape needs a nap.` },
  { kind: 'banan', when: (l) => l.slip, say: ['Banana 1, monster 0', 'Slip of the century', 'Peel good story'], sub: () => 'Experts call it the oldest trick in the jungle.' },
  { kind: 'alarm', when: (l) => l.alarm, say: ['Do not step there!', 'One small step, one big mistake'], sub: () => 'The red plate got the biggest gasp of the night.' },
  { kind: 'redning', when: (l) => l.saved, say: ['Boss with a big heart', 'A gift from above'], sub: () => 'The TV boss saved the show. And the ape.' },
  { kind: 'spak', when: (l) => l.broke, say: ['APE BREAKS TV STATION', 'The lever is in pieces'], sub: () => 'The TV boss is looking for the handle.' },
  { kind: 'kombo', when: (l) => l.combo, say: ['Pure TV magic', 'Who thinks of these things?'], sub: () => 'Two cards, one idea, millions of happy viewers.' },
  { kind: 'mutant', when: (l) => l.monster, say: ['What IS that thing?', 'Science has gone too far'], sub: () => 'The monster lab says everything is under control.' },
  { kind: 'mange', when: (l, b) => b.b >= 2e6, say: ['THE WHOLE JUNGLE WATCHED', 'Streets empty, sofas full'], sub: (b) => `${crowdText(b.b)} people at the same time.` },
  { kind: 'grusom', when: (l) => l.cruel || l.again, say: ['Give that ape a break!', 'Too much, says my grandma'], sub: () => 'Several viewers offered the ape a cup of tea.' },
  { kind: 'lett', when: (l) => l.soft || l.easy, say: ['Ape wins. Yawn', 'Was that all?'], sub: () => 'Our reporter fell asleep in the second row.' },
  { kind: 'kort', when: (l) => l.early, say: ['Shortest show ever?', 'Blink and you missed it'], sub: () => 'The popcorn was not even ready.' },
  { kind: 'reklame', when: (l) => l.cut, say: ['Ads! NOW?!', 'The most hated ad break in history'], sub: () => 'The shampoo company says sorry.' },
];
const ALWAYS = { kind: 'vanlig', say: ['Another night, another monster', 'Good evening, jungle', 'The show goes on'], sub: (b) => `${crowdText(b.b)} people were watching at the most.` };
const DRESSED = { 1: ['Almost in style', 'Nice try, nice colour'], 2: ['BEST DRESSED ON TV', 'This look is everywhere now', 'The jungle has a style icon'] };

// Det samme svaret for den samme sendingen, så forsiden ikke skifter når du ser på den igjen.
function dice(seed) { let n = [...seed].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7); return (list) => { n = (n * 1103515245 + 12345) >>> 0; return list[(n >>> 8) % list.length]; }; }

export function papers(book, { studio = '', theme = null, outfit = null, faces = [] } = {}) {
  const roll = dice(book.r);
  const names = [...PAPERS].sort((a, b) => a.length * (1 + (book.r.charCodeAt(0) % 5)) % 7 - b.length * (1 + (book.r.charCodeAt(0) % 5)) % 7);
  const page = (s, i) => ({ paper: names[i], head: roll(s.say), sub: s.sub(book), kind: s.kind, face: faces.length ? roll(faces) : null, theme: null });
  const good = STORIES.filter((s, _, all) => s.when(book.l, book) && !(s.kind === 'lett' && all.find((o) => o.kind === 'grusom').when(book.l, book))); // den kan ikke være både for slem og for snill
  const pages = [...good, ALWAYS].slice(0, 3).map(page);
  while (pages.length < 2) pages.push(page({ ...ALWAYS, say: ['Tomorrow: more monsters'] }, pages.length));
  // Traff apen temaet, er det en egen forside. Det er den eneste gleden av det, ved siden av å være fin.
  const hit = theme ? fits(theme, outfit) : 0;
  if (hit) pages[Math.min(2, pages.length)] = { paper: names[pages.length > 2 ? 2 : pages.length], head: roll(DRESSED[hit]), sub: `Tonight's theme was ${theme.name}. ${hit === 2 ? 'The ape nailed it.' : 'The colour was right, at least.'}`, kind: 'mote', face: null, theme: theme.k };
  const small = [`${starsOf(book)} of 5 stars`, `${crowdText(book.b)} at the most`, ...(faces.length ? [`Seen in the show: ${plain(faces[0])}`] : [])];
  return pages.map((p) => ({ ...p, small, viewers: book.b, stars: starsOf(book), studio, r: book.r, day: new Date().toISOString().slice(0, 10) }));
}

// --- Albumet ---

const known = (p) => p && typeof p === 'object' && ['paper', 'head', 'sub', 'kind', 'day', 'r'].every((k) => typeof p[k] === 'string') && Number.isFinite(p.viewers);
export function album() { try { const list = JSON.parse(localStorage.getItem(ALBUM)); return Array.isArray(list) ? list.filter(known) : []; } catch { return []; } }
export function clip(pages) { const list = [...pages, ...album().filter((p) => p.r !== pages[0]?.r)].slice(0, KEEPS); try { localStorage.setItem(ALBUM, JSON.stringify(list)); } catch { /* da er den bare med i kveld */ } return list; }
export function emptyAlbum() { try { localStorage.removeItem(ALBUM); } catch { /* da var det ingenting der */ } }
// De beste sendingene dine, etter hvor mange som så på.
export const bests = (n = 5) => [...new Map(album().map((p) => [p.r, p])).values()].sort((a, b) => b.viewers - a.viewers).slice(0, n);

// --- Kritikerne: tre som liker hver sin ting, så man ser hva som virket og hva som kan prøves neste gang ---

const count = (b, ...ks) => ks.reduce((n, k) => n + (b.l[k]?.[0] ?? 0), 0);
const held = (n) => Math.max(1, Math.min(5, Math.round(n)));
const most = (list) => list.find(([yes]) => yes)[1];
export function critics(b) {
  const great = (b.g ?? 0) / Math.max(30, b.t), kind = count(b, 'saved', 'card', 'friend', 'slip'), cruel = count(b, 'cruel', 'again'), soft = count(b, 'soft', 'easy'), wild = b.h ?? 0, slips = count(b, 'slip'), close = count(b, 'dodge', 'hair', 'brink');
  return [
    { name: 'Granny Moss', stars: held(3.4 + Math.min(1.6, kind * .8) - cruel * 1.2), says: most([[cruel, 'Poor little ape! I had to look away.'], [count(b, 'saved'), 'You saved it just in time. I cried!'], [kind, 'So nice of you to help.'], [true, 'Good. But a little help would not hurt.']]) },
    { name: 'Professor Peel', stars: held(1.5 + great * 4.5 + (soft ? -.5 : .5)), says: most([[soft > 1, 'Too easy. I solved a crossword.'], [great > .5, 'Very well balanced. I took notes.'], [(b.k?.length ?? 9) < 3, 'Always the same monsters. Mix them!'], [true, 'Good moments, with long gaps between.']]) },
    { name: "Lil' Coco", stars: held(2 + wild + Math.min(1, slips) - (count(b, 'ads', 'cut') ? 1 : 0)), says: most([[count(b, 'ads', 'cut'), 'ADS?! I went to get a snack.'], [slips, 'It SLIPPED! On a BANANA! Haha!'], [wild > 2, 'WILD! Again! Again!'], [close > 4, 'So close! Do it more!'], [true, 'Why no bananas?']]) },
  ];
}

// Ett råd til neste sending, etter det som manglet mest.
export function tipOf(b) {
  const arena = b.w === 'arena';
  return most([
    [count(b, 'early'), arena ? 'Start with a CALM wave. Let the ape warm up first.' : 'Go easy at the start. A longer show gets more people watching.'],
    [count(b, 'cruel', 'again') > 1, 'When the needle says TOO MEAN, send a life or a banana.'],
    [count(b, 'soft', 'easy') > 1, arena ? 'The ape is better than you think. Try a HOT or WILD wave.' : 'The ape is better than you think. Send in more.'],
    [arena && (b.k?.length ?? 0) < 4, 'Use more of your five monsters. The crowd loves a new face.'],
    [arena && (b.h ?? 0) < 3, 'Dare a WILD wave when the ape has many lives.'],
    [!count(b, 'slip'), 'Drop a banana peel in front of a monster. It never gets old.'],
    [arena, 'Put the archer behind a crowd. Then the ape has to choose.'],
    [true, 'Wait for a quiet moment, then send in something big.'],
  ]);
}
