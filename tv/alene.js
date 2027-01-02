// Spill uten noen i brillene: en skjult ramme spiller en ekte kamp med en datastyrt ape (verden/tvalene.js). For resten av siden ser det ut som en vanlig forbindelse til et rom.
const APES = [
  { k: 'kiki', name: 'Kiki', says: 'Fast, and loves the camera' },
  { k: 'bo', name: 'Bo', says: 'Strong, slow and hungry' },
  { k: 'pip', name: 'Pip', says: 'Scared, but learns fast' },
];
export { APES };
// Det hver ape husker: hvilken sending den er på, og hva som har slått den ut.
const KEEP = 'apeduction.tv.alene';
const kept = () => { try { return JSON.parse(localStorage.getItem(KEEP)) ?? {}; } catch { return {}; } };
export const showOf = (ape) => kept()[ape]?.nr ?? 1;

export const PLACES = [
  { k: 'gladiator', name: 'The Colosseum', says: 'Send in monsters. Pull the Mayhem lever', picture: 'portal-gladiator-2' },
  { k: 'overlev', name: 'Build to survive', says: 'Build towers and traps. Guard the golden coconuts', picture: 'portal-overlev-1' },
];

// Det stedet trenger, hentes fra man har valgt det, så det ligger klart når rammene spør. Lista lages av verden/verktoy/tvfiler.cjs. Mangler noe der, hentes det som før.
const AT_ONCE = 16;
// Først det den skjulte kampen må ha for å begynne, og så det bildet trenger.
const list = () => (list.is ??= fetch(new URL('./filer.json', import.meta.url)).then((r) => r.json()));
async function gets(files, goes, tell = () => {}) {
  const left = [...files];
  const next = async () => { for (let f = left.shift(); f && goes(); f = left.shift()) { try { await (await fetch(new URL(`../${f[0]}`, import.meta.url))).arrayBuffer(); } catch { /* da henter rammen den selv */ } tell(f[1]); } };
  await Promise.all(Array.from({ length: AT_ONCE }, next));
}
async function warms(place, tells, goes) {
  const mine = (await list())[place];
  const all = mine.kamp.reduce((n, [, size]) => n + size, 0);
  let got = 0;
  await gets(mine.kamp, goes, (size) => tells((got += size) / all));
  await gets(mine.bilde, goes);
}
// Det begge stedene trenger, begynner å komme mens man leser forsiden. Den som skal til en venn, trenger det meste av det samme.
export async function early(goes) {
  const { gladiator, overlev } = await list();
  const both = new Set(overlev.kamp.map(([f]) => f));
  await gets(gladiator.kamp.filter(([f]) => both.has(f)), goes);
}

// Rammen begynner med en gang stedet er valgt. Hvem som spiller, får den vite i cast().
export class Alone {
  constructor(place, tells = () => {}) {
    Object.assign(this, { place, readyState: 0, onmessage: null, onclose: null, done: 0, built: false, tells });
    const frame = this.frame = document.createElement('iframe');
    frame.title = 'The fight';
    frame.tabIndex = -1;
    frame.setAttribute('aria-hidden', 'true');
    frame.style.cssText = 'position:fixed;left:0;top:0;width:32px;height:32px;opacity:.01;pointer-events:none;border:0;z-index:-1'; // synlig nok til at nettleseren lar den gå
    this.hear = ({ data, origin, source }) => {
      const m = data?.alene;
      if (origin !== location.origin || source !== frame.contentWindow || !m) return;
      if (m.t === 'klar') { this.readyState = 1; this.gives({ t: 'hei', seat: 3, boss: 0, who: [{ seat: 0, me: null }] }); } else if (m.t === 'bygd') { this.built = true; this.sends(); this.says(); } else if (m.t === 'feil') this.close(true); else if (m.t === 'husk') localStorage.setItem(KEEP, JSON.stringify({ ...kept(), [this.ape]: { nr: m.nr, known: m.known } })); else if (m.t === 'sier') this.talks?.(m); else this.gives(m);
    };
    addEventListener('message', this.hear);
    warms(place, (part) => { this.done = part; this.says(); }, () => this.readyState !== 3).catch(() => { /* rammen henter alt selv */ });
    frame.src = `../verden/tvalene.html?sted=${place}${new URLSearchParams(location.search).has('prove') ? '&prove' : ''}`;
    document.body.append(frame);
  }

  // Hvor langt den er kommet, fra 0 til 1.
  says() { this.tells(this.built ? 0.95 : 0.8 * this.done); }

  cast(ape, talks) { Object.assign(this, { ape, talks }); this.sends(); }
  sends() { if (this.built && this.ape) this.frame.contentWindow.postMessage({ side: { t: 'hvem', hvem: this.ape, nr: showOf(this.ape), husker: kept()[this.ape]?.known ?? {} } }, location.origin); }

  // Det levende bildet er framme. Da kan monstrene til de senere bølgene hentes.
  shown() { this.frame.contentWindow?.postMessage({ side: { t: 'bilde' } }, location.origin); }

  gives(m) { this.onmessage?.({ data: JSON.stringify(m) }); }
  send(text) { if (this.readyState === 1 && text !== 'ping') this.frame.contentWindow.postMessage({ side: JSON.parse(text) }, location.origin); }
  // Produsenten er tilbake på kartet. Er sendingen slutt, begynner den neste.
  more() { if (this.readyState === 1) this.frame.contentWindow.postMessage({ side: { t: 'mer' } }, location.origin); }
  close(failed = false) { this.readyState = 3; removeEventListener('message', this.hear); this.frame.remove(); if (failed) this.onclose?.({ code: 1011 }); }
}
