// Foreldresjekken: en forelder sier ja til tale for et barn under 13. Er de åpne stedene stengt for barnet, gjelder det bare venner i rom med kode, og det er det forelderen får lese. Se LESMEG.md.
// Kids Web Services (Epic) bekrefter bare at den som svarer, er voksen. Hva det gjelder, og ja eller nei, spør vi om på vår egen side etterpå.
// E-posten går rett videre til dem. Vi lagrer bare merket til brillene, ja, og når.
import { same, sign } from '../bevis.js';

const [AUTH, API] = ['https://auth.kidswebservices.com', 'https://api.kidswebservices.com']; // KWS_AUTH og KWS_API går foran
const DAY = 864e5;
export const WAITING = 7 * DAY;  // så lenge kan forelderen bruke på å svare
export const LASTS = 365 * DAY;    // så lenge gjelder et ja. Så slettes det, og forelderen spørres på nytt. Personvernsiden lover det
const LATE = DAY;                // og så lenge virker siden med ja og nei etter at den voksne er bekreftet
const ASKS = 3;                  // e-poster fra samme brille på ett døgn
const ASKS_NET = 6;              // og fra samme nett, så ingen kan bruke oss til å fylle innboksen til andre
const LONGEST = 20000;           // tegn i et svar utenfra
const MAIL = /^[^\s@<>"]{1,64}@[^\s@<>"]{1,180}\.[^\s@<>".]{2,24}$/;

export const parentsReady = (env) => Boolean(env.KWS_ID && env.KWS_NOKKEL && env.KWS_SVAR && env.KWS_RETUR);

const random = () => crypto.randomUUID().replaceAll('-', '');
const idIn = (text) => { try { const { id } = JSON.parse(text); return /^[0-9a-f]{32}$/.test(id) ? id : null; } catch { return null; } };
// Når en hemmelighet byttes, kommer det en signatur for hver av dem. Én riktig er nok.
const sealed = async (secret, text, seals) => { const right = await sign(secret, text); return seals.some((s) => same(s, right)); };

// Det fordeleren husker. everyone er om svaret også gjelder fremmede. spurt: venter på svar. ja: en forelder har sagt ja. av: lenken som tar det tilbake.
export const memory = {
  // Et nytt spørsmål. Svarer med merket som følger e-posten, eller ingenting når det er spurt for mange ganger.
  async ask(storage, { who, everyone = false, net = null }, now = Date.now()) {
    const all = [...await storage.list({ prefix: 'spurt:' })].filter(([, q]) => now - q.at < DAY);
    if (all.filter(([, q]) => q.who === who).length >= ASKS || (net !== null && all.filter(([, q]) => q.net === net).length >= ASKS_NET)) return null;
    const id = random();
    await storage.put(`spurt:${id}`, { who, at: now, everyone, ...(net !== null && { net }) });
    return id;
  },
  forget: (storage, { id }) => storage.delete(`spurt:${id}`),
  // Kids Web Services sier at den som svarte, er voksen. Det er ikke et ja til tale.
  async adult(storage, { id }) {
    const q = await storage.get(`spurt:${id}`);
    if (q && !q.adult) await storage.put(`spurt:${id}`, { ...q, adult: true });
  },
  // Venter spørsmålet fortsatt på svar, og hva gjelder det? 'alle', 'venner' eller ingenting.
  waits: async (storage, { id }, now = Date.now()) => { const q = await storage.get(`spurt:${id}`); return q && now - q.at < WAITING ? q.everyone ? 'alle' : 'venner' : null; },
  // Forelderen svarer. Hvert spørsmål kan bare besvares én gang. Et ja gir nøkkelen til å ta det tilbake.
  async answer(storage, { id, yes }, now = Date.now()) {
    if (!await memory.waits(storage, { id }, now)) return { gone: true };
    const { who, everyone } = await storage.get(`spurt:${id}`);
    for (const [key, q] of await storage.list({ prefix: 'spurt:' })) if (q.who === who) await storage.delete(key);
    await memory.off(storage, { who });
    if (!yes) return { yes: false };
    const off = random();
    await storage.put(`ja:${who}`, { at: now, off, everyone });
    await storage.put(`av:${off}`, { who, at: now });
    return { yes: true, off };
  },
  async off(storage, { who, off }) {
    const mine = who ?? (await storage.get(`av:${off}`))?.who;
    const said = mine && await storage.get(`ja:${mine}`);
    if (!said) return false;
    await storage.delete(`ja:${mine}`);
    await storage.delete(`av:${said.off}`);
    return true;
  },
  holds: async (storage, { off }, now = Date.now()) => now - (await storage.get(`av:${off}`))?.at < LASTS,
  async state(storage, { who }, now = Date.now()) {
    const said = await storage.get(`ja:${who}`);
    if (now - said?.at < LASTS) return said.everyone ? 'ja' : 'venner';
    const mine = [...(await storage.list({ prefix: 'spurt:' })).values()].filter((q) => q.who === who && now - q.at < WAITING);
    return mine.some((q) => q.adult) ? 'voksen' : mine.length ? 'venter' : 'nei';
  },
};

let pass = null; // { text, until, id }. Nøkkelen til Kids Web Services varer en time
async function passOf(env, now = Date.now()) {
  if (pass?.id === env.KWS_ID && pass.until > now) return pass.text;
  const answer = await fetch(`${env.KWS_AUTH ?? AUTH}/auth/realms/kws/protocol/openid-connect/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'APEduction', Authorization: `basic ${btoa(`${env.KWS_ID}:${env.KWS_NOKKEL}`)}` },
    body: 'grant_type=client_credentials&scope=verification',
  });
  if (!answer.ok) return null;
  const { access_token: text, expires_in: lasts } = await answer.json();
  pass = { text, id: env.KWS_ID, until: now + (Number(lasts) || 60) * 900 };
  return text;
}

// Ber Kids Web Services sende e-posten.
async function mail(env, { email, land, id }) {
  for (let i = 0; i < 2; i++) {
    const text = await passOf(env);
    if (!text) return false;
    const answer = await fetch(`${env.KWS_API ?? API}/v1/verifications/send-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': 'APEduction', Authorization: `Bearer ${text}` },
      body: JSON.stringify({ email, location: land, language: land === 'NO' ? 'no' : 'en', userContext: 'parent', externalPayload: JSON.stringify({ id }) }),
    });
    if (answer.status !== 401) return answer.ok;
    pass = null;
  }
  return false;
}

// Spillet spør. what er 'spor' med e-posten, 'stand', eller 'av'. ask er fordeleren.
export async function fromGame(env, ask, what, { who, email, land, everyone, net = null }) {
  if (what === 'av') { await ask('off', { who }); return { stand: 'nei' }; }
  if (what === 'stand') return { stand: await ask('state', { who }) };
  if (typeof email !== 'string' || !MAIL.test(email)) return { feil: 'adresse' };
  const id = await ask('ask', { who, everyone, net });
  if (!id) return { feil: 'mange' };
  let sent = false;
  try { sent = await mail(env, { email, land, id }); } catch { /* ingen kontakt */ }
  if (sent) return { stand: 'venter' };
  await ask('forget', { id });
  return { feil: 'sendt' };
}

// Svaret fra Kids Web Services. Det kan komme flere ganger. Adressen til forelderen er med, og blir ikke lest.
export async function fromKws(request, env, ask) {
  if (request.method !== 'POST') return new Response('nei', { status: 405 });
  if (!env.KWS_SVAR) return new Response('ikke klar', { status: 503 });
  const body = await request.text();
  const parts = (request.headers.get('x-kws-signature') ?? '').split(',').map((p) => p.trim().split('='));
  const time = parts.find(([k]) => k === 't')?.[1];
  if (!time || body.length > LONGEST || !await sealed(env.KWS_SVAR, `${time}.${body}`, parts.filter(([k]) => k === 'v1').map(([, v]) => v))) return new Response('nei', { status: 403 });
  let said = null;
  try { said = JSON.parse(body); } catch { /* ikke noe vi kjenner */ }
  const id = idIn(said?.payload?.externalPayload);
  if (said?.name === 'parent-verified' && said.payload.status?.verified === true && id) await ask('adult', { id });
  return new Response('ok');
}

const WORDS = {
  en: {
    title: { alle: 'Voice chat with other players', venner: 'Voice chat with friends' },
    ask: { alle: 'Your child wants to talk with other players in APEduction. The choice is yours.', venner: 'Your child wants to talk with friends in APEduction. The choice is yours.' },
    friends: ['Only players in the same private room can hear your child. The room has a code, and your child chooses who gets it.', 'Voices are sent to the others in the room. They are not recorded or saved.', 'Your child cannot talk with players in open places. If that opens later, we ask you again.'],
    squad: 'Friends in a private room can hear your child everywhere in the game. The room has a code, and your child chooses who gets it.',
    strangers: ['Players your child does not know can hear them when they are close to each other in the open places in the game.', 'The last minute of each voice is held in memory. It is saved only if someone reports the player, and deleted after 30 days.'],
    rules: ['Your child can turn off the microphone, and mute, block or report others, at any time.', 'We save your answer and the time, linked to a random number on the headset. We do not save your email address or your name. Your answer is deleted after 12 months, and then we ask again.'],
    yes: 'Yes, allow voice chat', no: 'No',
    said: ['Voice chat is allowed', 'Go back to the game and turn it on there. You can take your answer back in the game, or with this link. Save it now, because we cannot send it to you later.'],
    not: ['Voice chat stays off', 'Your child can still play without it. You can close this page.'],
    off: ['Turn off voice chat?', 'Your child will no longer be able to talk with others in the game.'], turn: 'Turn it off',
    gone: ['Voice chat is off', 'You can close this page.'],
    bad: ['This link does not work', 'It may be old or already used. Start again from the game.'],
  },
  no: {
    title: { alle: 'Tale med andre spillere', venner: 'Tale med venner' },
    ask: { alle: 'Barnet ditt vil snakke med andre spillere i APEduction. Du bestemmer.', venner: 'Barnet ditt vil snakke med venner i APEduction. Du bestemmer.' },
    friends: ['Bare de som er i det samme private rommet, kan høre barnet. Rommet har en kode, og barnet velger hvem som får den.', 'Stemmene sendes til de andre i rommet. De tas ikke opp og lagres ikke.', 'Barnet kan ikke snakke med spillere på åpne steder. Åpnes det senere, spør vi deg på nytt.'],
    squad: 'Venner i et privat rom kan høre barnet overalt i spillet. Rommet har en kode, og barnet velger hvem som får den.',
    strangers: ['Spillere barnet ikke kjenner, kan høre det når de er nær hverandre på de åpne stedene i spillet.', 'Det siste minuttet av hver stemme ligger i minnet. Det lagres bare hvis noen melder fra om spilleren, og slettes etter 30 dager.'],
    rules: ['Barnet kan når som helst slå av mikrofonen, og dempe, blokkere eller melde fra om andre.', 'Vi lagrer svaret ditt og tidspunktet sammen med et tilfeldig nummer på brillene. Vi lagrer ikke e-postadressen eller navnet ditt. Svaret slettes etter 12 måneder, og da spør vi på nytt.'],
    yes: 'Ja, tillat tale', no: 'Nei',
    said: ['Tale er tillatt', 'Gå tilbake til spillet og slå den på der. Du kan ta svaret tilbake i spillet, eller med denne lenken. Lagre den nå, for vi kan ikke sende den til deg senere.'],
    not: ['Talen er fortsatt av', 'Barnet kan spille uten. Du kan lukke denne siden.'],
    off: ['Slå av tale?', 'Barnet kan ikke lenger snakke med andre i spillet.'], turn: 'Slå av',
    gone: ['Talen er av', 'Du kan lukke denne siden.'],
    bad: ['Lenken virker ikke', 'Den kan være gammel eller brukt. Start på nytt fra spillet.'],
  },
};

const STYLE = 'body{margin:0;background:#14120c;color:#f3ecd2;font:18px/1.5 system-ui,sans-serif}main{max-width:34em;margin:0 auto;padding:32px 20px}h1{font-size:28px;line-height:1.2}li{margin:8px 0}button{font:inherit;padding:14px 22px;margin:12px 12px 0 0;border-radius:10px;border:1px solid #f3ecd2;background:none;color:inherit;cursor:pointer}button.yes{background:#ffd257;border-color:#ffd257;color:#14120c;font-weight:700}a{color:#ffd257;overflow-wrap:anywhere}';

// Adressen har signaturen i seg, så den sendes ikke videre, og siden lagres ikke i nettleseren.
function page(lang, [title, words], more = '', status = 200) {
  return new Response(`<!doctype html><html lang="${lang}"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><title>${title}</title><style>${STYLE}</style><main><h1>${title}</h1><p>${words}</p>${more}</main></html>`, {
    status,
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'" },
  });
}

const langOf = (request) => (/^(no|nb|nn)\b/i.test(request.headers.get('Accept-Language') ?? '') ? 'no' : 'en');
const answerOf = async (request) => { try { return (await request.formData()).get('svar'); } catch { return null; } };

// Hit kommer forelderen rett etter bekreftelsen. Å åpne siden lagrer ingenting, bare knappene gjør det.
export async function parentPage(request, env, ask, now = Date.now()) {
  const lang = langOf(request);
  const say = WORDS[lang];
  const asked = new URL(request.url).searchParams;
  const [status, payload] = [asked.get('status') ?? '', asked.get('externalPayload') ?? ''];
  const bad = () => page(lang, say.bad);
  if (!env.KWS_RETUR || !await sealed(env.KWS_RETUR, `${status}:${payload}`, asked.getAll('signature'))) return bad();
  let sure = null;
  try { sure = JSON.parse(status); } catch { /* da er den ikke bekreftet */ }
  const id = idIn(payload);
  if (sure?.verified !== true || !id || !(Math.abs(now - Number(sure.timestamp) * 1000) < LATE)) return bad();
  if (request.method === 'POST') {
    const said = await answerOf(request);
    if (said !== 'ja' && said !== 'nei') return bad();
    const { gone, yes, off } = await ask('answer', { id, yes: said === 'ja' });
    if (gone) return bad();
    if (!yes) return page(lang, say.not);
    const link = `${new URL(request.url).origin}/forelder/av?k=${off}`;
    return page(lang, say.said, `<p><a href="${link}">${link}</a></p>`);
  }
  const about = await ask('waits', { id });
  if (!about) return bad();
  const rules = [...(about === 'alle' ? [say.squad, ...say.strangers] : say.friends), ...say.rules];
  return page(lang, [say.title[about], say.ask[about]], `<ul>${rules.map((r) => `<li>${r}</li>`).join('')}</ul><form method="post"><button class="yes" name="svar" value="ja">${say.yes}</button><button name="svar" value="nei">${say.no}</button></form>`);
}

// Lenken som tar jaet tilbake.
export async function offPage(request, ask) {
  const lang = langOf(request);
  const say = WORDS[lang];
  const off = new URL(request.url).searchParams.get('k') ?? '';
  if (!/^[0-9a-f]{32}$/.test(off) || !await ask('holds', { off })) return page(lang, say.bad);
  if (request.method !== 'POST') return page(lang, say.off, `<form method="post"><button class="yes" name="svar" value="av">${say.turn}</button></form>`);
  await ask('off', { off });
  return page(lang, say.gone);
}
