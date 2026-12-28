// Når spillet sist ble lagt ut. Kommer det en ny utgave mens forsiden står åpen, lastes den av seg selv.
const EVERY = 60_000;
const MENDED = 'apeduction.byttet'; // utgaven vi alt har hentet gamle filer på nytt for

// GitHub setter samme tid på alle filene hver gang noe legges ut.
async function published() {
  const answer = await fetch(new URL('./index.html', import.meta.url), { method: 'HEAD', cache: 'no-store' });
  if (!answer.ok) return 0;
  const when = Date.parse(answer.headers.get('Last-Modified'));
  if (when) return when;
  // apeduction.com sier ikke når filene er lagt ut. Der legger samle.sh tiden i en egen fil.
  const stamp = await fetch(new URL('./utgave.txt', import.meta.url), { cache: 'no-store' });
  return stamp.ok ? Date.parse((await stamp.text()).trim()) || 0 : 0;
}

let mine = 0; // utgaven siden ble åpnet med

// Tiden den ble lagt ut, som i 2026-12-28T00:17, eller ingenting før vi vet det.
export const version = () => (mine ? new Date(mine).toISOString().slice(0, 16) : '');

// Uten nyeste.js kan nettleseren ha brukt kodefiler fra forrige utgave. De hentes på nytt, og svaret er om det var noen.
async function mend(now) {
  if (navigator.serviceWorker?.controller || sessionStorage.getItem(MENDED) === String(now)) return false;
  const code = performance.getEntriesByType('resource').map((e) => e.name).filter((name) => name.startsWith(location.origin) && name.endsWith('.js'));
  const old = (await Promise.all([...new Set(code)].map(async (url) => {
    const { headers } = await fetch(url, { cache: 'force-cache' });
    return Date.parse(headers.get('Last-Modified')) < now ? url : null;
  }))).filter(Boolean);
  if (!old.length) return false;
  await Promise.all(old.map((url) => fetch(url, { cache: 'reload' }).then((answer) => answer.arrayBuffer())));
  sessionStorage.setItem(MENDED, String(now));
  return true;
}

// Du trykket på UPDATE GAME. Siden lastes på nytt med de nyeste filene. Rommet huskes, så du kommer tilbake til vennene dine.
export async function update() {
  await published().then(mend).catch(() => false);
  location.reload();
}

// idle sier om det er greit å laste siden på nytt nå. Svaret er en funksjon som sjekker med en gang.
export function keepNew(place, idle) {
  const check = async () => {
    const now = await published().catch(() => 0);
    if (!now) return;
    if (!mine) {
      mine = now;
      place.textContent = `Updated ${new Date(now).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`;
      if (await mend(now).catch(() => false) && idle()) location.reload();
    } else if (now > mine && idle()) location.reload();
  };
  check();
  setInterval(() => { if (!document.hidden && idle()) check(); }, EVERY);
  return check;
}
