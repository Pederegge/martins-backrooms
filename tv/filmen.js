// Filmen av det beste øyeblikket. Siden husker de siste meldingene om hvor alle er, og tar vare på dem rundt øyeblikkene som ga flest nye seere.
// Rammen med spillet tegner kampen på nytt og lager filmen (verden/tvfilm.js). Alt skjer på mobilen: ingenting sendes, og tale, navn og romkode er aldri med.
const BEFORE = 6, AFTER = 5.5;   // sekunder rundt øyeblikket
const APART = 5;                 // to øyeblikk må være minst så langt fra hverandre
const KEEPS = 6, SHOWS = 3;
const GOOD = 20_000;             // som i reprise.js
const MANY = 600;                // meldinger som mest på vent, ett minutt

// AV til filmene er gode nok til å deles. Prøves med ?film i adressen. Når den er av, lagres ingenting.
export const canFilm = () => new URLSearchParams(location.search).has('film') && typeof MediaRecorder !== 'undefined' && Boolean(HTMLCanvasElement.prototype.captureStream);

export class Reel {
  constructor() { this.clear(); }
  clear() { Object.assign(this, { syns: [], open: [], clips: [], word: null }); }

  take(d, t = performance.now() / 1000) {
    if (this.syns.length && this.syns[0][1].g !== d.g) { this.close(); this.syns = []; }
    this.syns.push([t, d]);
    while (this.syns[0][0] < t - BEFORE || this.syns.length > MANY) this.syns.shift();
    for (const c of this.open) c.syns.push([t, d]);
    if (this.open.some((c) => t - c.at >= AFTER)) this.close((c) => t - c.at >= AFTER);
  }

  // Meldingen om hvordan det står: et nytt ord med mange nye seere er et øyeblikk.
  watch({ y }, t = performance.now() / 1000) {
    const [n, words, gain] = y ?? [];
    if (n === undefined || n === this.word) return;
    const first = this.word === null;
    this.word = n;
    if (first || !(gain >= GOOD) || this.syns.length < 20) return;
    const last = this.open.at(-1);
    if (last && t - last.at < APART) { if (gain > last.gain) Object.assign(last, { words, gain, at: t }); return; }
    this.open.push({ words, gain, at: t, g: this.syns[0][1].g, syns: [...this.syns] });
  }

  close(done = () => true) {
    const over = this.open.filter(done);
    this.open = this.open.filter((c) => !over.includes(c));
    this.clips = [...this.clips, ...over.filter((c) => c.syns.at(-1)[0] - c.at > 2)].sort((a, b) => b.gain - a.gain).slice(0, KEEPS);
  }

  // De beste, det beste først. Hvert slag er med én gang.
  top() { this.close(); const said = new Set(); return this.clips.filter((c) => !said.has(c.words) && said.add(c.words)).slice(0, SHOWS); }
}

export const fileOf = (blob) => new File([blob], `apeduction-tv.${blob.type.includes('mp4') ? 'mp4' : 'webm'}`, { type: blob.type });

export async function share(file) {
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return 'shared'; } catch (error) { if (error.name === 'AbortError') return 'stopped'; }
  }
  save(file);
  return 'saved';
}

export function save(file) {
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: file.name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
}
