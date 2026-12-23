// Sørger for at lenken alltid viser siste utgave av spillet.
// GitHub ber nettleseren bruke lagrede filer i ti minutter. Her spør vi alltid om de er endret først.
// Uendrede filer lastes ikke ned på nytt. Er nettet borte, brukes de som er lagret.
addEventListener('install', () => skipWaiting());
addEventListener('activate', (event) => event.waitUntil(clients.claim()));
addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return;
  event.respondWith(latest(request));
});

async function latest(request) {
  const answer = await fetch(request, { cache: 'no-cache' }).catch(() => fetch(request, { cache: 'force-cache' }));
  // Nettleseren har også et minne foran oss. Uten dette bruker den kodefiler derfra uten å spørre.
  const headers = new Headers(answer.headers);
  headers.set('Cache-Control', 'no-cache');
  return new Response(answer.body, { status: answer.status, statusText: answer.statusText, headers });
}
