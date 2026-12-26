// Beviset en spiller viser når den skal inn i et rom med venner: hvem den er på topplista, signert av tjenesten i tjeneste.js.
// Rommene i rom/ leser det med den samme hemmeligheten, BEVIS. who er fast for hver spiller, men kan ikke spores tilbake til kontoen.
const LASTS = 10 * 60e3;

const encoder = new TextEncoder();
const hex = (buffer) => [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('');

export async function sign(secret, text) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, encoder.encode(text)));
}

// Bruker like lang tid uansett hvor de er ulike, så ingen kan gjette seg fram tegn for tegn.
export function same(a, b) {
  if (typeof a !== 'string' || a.length !== b.length) return false;
  let off = 0;
  for (let i = 0; i < a.length; i++) off |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return !off;
}

// name er de tre tallene i satser.js, ape er nøkkelen til apen, og voice er om en voksen har sagt ja til tale.
export async function makePass(secret, { id, name, ape, voice }, now = Date.now()) {
  const body = [(await sign(secret, `hvem ${id}`)).slice(0, 24), ...name, ape, voice ? 1 : 0, now + LASTS].join('.');
  return `${body}.${await sign(secret, body)}`;
}

// Svarer { who, name, ape, voice }, eller null når beviset er falskt eller for gammelt.
export async function readPass(secret, text, now = Date.now()) {
  if (!secret || typeof text !== 'string' || text.length > 300) return null;
  const cut = text.lastIndexOf('.');
  const body = text.slice(0, cut);
  if (cut < 0 || !same(text.slice(cut + 1), await sign(secret, body))) return null;
  const [who, a, b, n, ape, voice, until] = body.split('.');
  return Number(until) > now ? { who, name: [a, b, n].map(Number), ape, voice: voice === '1' } : null;
}
