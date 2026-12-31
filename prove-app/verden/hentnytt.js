// Henter alle kodefilene på nytt, forbi det nettleseren har liggende. Er gamle og nye filer blandet etter en ny utgave, starter ikke spillet, og da hjelper det ikke bare å laste siden om igjen.
// Skal ikke hente noe fra andre filer her, for det kan være de som er gamle.
const LATELY = 'apeduction.hentet'; // når det sist ble gjort, så siden ikke laster om og om igjen
const AGAIN = 120_000;              // millisekunder

const seen = new Set();
const mine = (url) => url.startsWith(location.origin) && /\.js(\?|$)/.test(url);
try {
  performance.setResourceTimingBufferSize?.(5000); // nettleseren husker ellers bare de 250 første, og vi har flere
  new PerformanceObserver((list) => { for (const { name } of list.getEntries()) if (mine(name)) seen.add(name); }).observe({ type: 'resource', buffered: true });
} catch { /* da gjelder lista under */ }
export const codeFiles = () => { for (const { name } of performance.getEntriesByType('resource')) if (mine(name)) seen.add(name); return [...seen]; };

export const freshCode = (most = 20_000) => Promise.race([
  Promise.all(codeFiles().map((url) => fetch(url, { cache: 'reload' }).then((answer) => answer.arrayBuffer()).catch(() => {}))),
  new Promise((done) => setTimeout(done, most)),
]);

// Er feilen av det slaget? Nettleserne sier det på hver sin måte.
export const isMixed = (error) => error instanceof SyntaxError || /export named|import(ing|ed)?\b.*(module|binding|script)|module script|requested module/i.test(error?.message ?? '');

// Svarer med usant hvis det nettopp er prøvd.
export function mayMend() {
  try {
    if (Date.now() - Number(sessionStorage.getItem(LATELY) || 0) < AGAIN) return false;
    sessionStorage.setItem(LATELY, String(Date.now()));
    return true;
  } catch { return false; }
}
