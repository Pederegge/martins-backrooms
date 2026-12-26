// Midlertidig, til den ekte kommer fra kontotråden.
const key = (secret) => crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
export async function writePass(secret, data) { const body = btoa(JSON.stringify({ ...data, until: Date.now() + 600000 })); return `${body}.${hex(await crypto.subtle.sign('HMAC', await key(secret), new TextEncoder().encode(body)))}`; }
export async function readPass(secret, text) {
  const [body, sign] = text.split('.');
  if (!secret || !sign || hex(await crypto.subtle.sign('HMAC', await key(secret), new TextEncoder().encode(body))) !== sign) return null;
  const { until, ...data } = JSON.parse(atob(body));
  return until > Date.now() ? data : null;
}
