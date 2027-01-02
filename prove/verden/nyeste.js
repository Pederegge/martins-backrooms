// Sørger for at lenken alltid viser siste utgave av spillet.
// GitHub ber nettleseren bruke lagrede filer i ti minutter. Her spør vi alltid om de er endret først.
// Uendrede filer lastes ikke ned på nytt. En lagret fil som kan være gammel, brukes bare når nettet er helt borte.
const PATIENCE = 8000; // så lenge venter vi på svar før vi spør en gang til

addEventListener('install', () => skipWaiting());
addEventListener('activate', (event) => event.waitUntil(clients.claim()));
addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  event.respondWith(latest(request));
});

// Et svar som kom fram, men som bare sier at tjeneren er opptatt, er ikke filen.
const busy = (answer) => answer.status === 429 || answer.status >= 500;
const whole = (answer) => { if (busy(answer)) throw new Error(`Status ${answer.status}`); return answer; };

async function ask(request) {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), PATIENCE);
  try {
    const answer = await fetch(request, { cache: 'no-cache', signal: stop.signal });
    return whole(answer);
  } finally {
    clearTimeout(timer);
  }
}

async function latest(request) {
  const answer = await ask(request)
    .catch(() => fetch(request, { cache: 'no-cache' }).then(whole))
    .catch(async () => {
      const old = await fetch(request, { cache: 'force-cache' });
      for (const page of await clients.matchAll()) page.postMessage('old');
      return old;
    });
  // En videresending må nettleseren følge selv. Den kan ikke lages på nytt her, og da åpner ikke siden.
  if (answer.type === 'opaqueredirect') return answer;
  // Nettleseren har også et minne foran oss. Uten dette bruker den kodefiler derfra uten å spørre.
  const headers = new Headers(answer.headers);
  headers.set('Cache-Control', 'no-cache');
  return new Response(answer.body, { status: answer.status, statusText: answer.statusText, headers });
}
