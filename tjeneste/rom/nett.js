// Et merke for nettet noen kommer fra, så én person med mange faner ikke teller som mange. Se LESMEG.md.
// Det er et tall fra 0 til 65535, regnet ut av IP-adressen og dagen. Rundt 65 000 adresser får det samme tallet, så det kan ikke regnes tilbake til én, og i morgen er det et annet.
import { same, sign } from '../bevis.js';

export async function netOf(env, request, now = Date.now()) {
  if (env.KONTROLL && same(request.headers.get('x-kontroll'), env.KONTROLL)) return null; // våre egne prøver, se fyll.mjs
  if (env.PROVE) return new URL(request.url).searchParams.get('nett');
  const ip = request.headers.get('CF-Connecting-IP');
  if (!ip || !env.BEVIS) return null;
  // Et hjem med IPv6 har milliarder av adresser. De fire første delene er felles for alle.
  const place = ip.includes(':') ? expand(ip).slice(0, 4).join(':') : ip;
  return (await sign(env.BEVIS, `nett ${Math.floor(now / 864e5)} ${place}`)).slice(0, 4);
}

export function expand(ip) {
  const [front, back] = ip.toLowerCase().split('::');
  const parts = (t) => (t ? t.split(':') : []);
  const [a, b] = [parts(front), parts(back)];
  return [...a, ...Array(back === undefined ? 0 : Math.max(0, 8 - a.length - b.length)).fill('0'), ...b].map((p) => p.replace(/^0+(?=.)/, ''));
}
