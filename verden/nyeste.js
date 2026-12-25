// Sørger for at lenken alltid viser siste utgave av spillet.
// GitHub ber nettleseren bruke lagrede filer i ti minutter. Her spør vi alltid om de er endret først.
// Uendrede filer lastes ikke ned på nytt. Svarer ikke nettet, brukes de som er lagret.
const PATIENCE = 8000; // så lenge venter vi på svar før vi tar den lagrede filen

addEventListener('install', () => skipWaiting());
addEventListener('activate', (event) => event.waitUntil(clients.claim()));
addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  event.respondWith(latest(request));
});

// Et svar som kom fram, men som bare sier at tjeneren er opptatt, er ikke filen.
const busy = (answer) => answer.status === 429 || answer.status >= 500;

async function ask(request) {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), PATIENCE);
  try {
    const answer = await fetch(request, { cache: 'no-cache', signal: stop.signal });
    if (busy(answer)) throw new Error(`Status ${answer.status}`);
    return answer;
  } finally {
    clearTimeout(timer);
  }
}

async function latest(request) {
  const answer = await ask(request).catch(() => fetch(request, { cache: 'force-cache' }));
  // Nettleseren har også et minne foran oss. Uten dette bruker den kodefiler derfra uten å spørre.
  const headers = new Headers(answer.headers);
  headers.set('Cache-Control', 'no-cache');
  return new Response(answer.body, { status: answer.status, statusText: answer.statusText, headers });
}
