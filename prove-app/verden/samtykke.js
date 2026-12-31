// Jaet til å hjelpe oss med tall, og ordene det spørres med. Både forsiden, helsevarselet og menyene bruker dem, så det står det samme overalt.
// Jaet er frivillig, og spillet er det samme uten. Uten et ja leses og lagres ingenting for tellingen, og ingen feil sendes av seg selv.
// Endrer du hva som sendes, må ordene her, parents.html og personvernsiden endres først, og alle må spørres på nytt: øk ROUND.
// Alt er av, og spørsmålet er borte, til ON er sann. parents.html og personvernsiden må si at vi teller før det skjer. Se «Slå den på» i tjeneste/LESMEG.md.
import { TESTING } from './tester.js';

const ON = globalThis.APE_TELL ?? true; // globalThis er bare for prøvene
const PRACTICE = /\/(ny-spiller|prove|prove-app|test|reserve|trygg)\//;

// Den som har bedt nettleseren om å slippe, blir ikke spurt og telles ikke.
export const refuses = () => navigator.globalPrivacyControl === true || navigator.doNotTrack === '1';
// Kan vi spørre her?
export const countingOpen = () => ON && !TESTING && !refuses() && !PRACTICE.test(location.pathname);

const ALONE = 'chimps.varsel'; // jaet fra før bare til at feil sendes av seg selv, se varsel.js. Det nye svaret gjelder i stedet
const KEPT = 'chimps.hjelp'; // «ja1» eller «nei1». Tallet er hvilken utgave av spørsmålet de svarte på
const ROUND = 1;

let told = null; // får vi ikke lagret, gjelder svaret til siden lukkes
const read = () => { try { return localStorage.getItem(KEPT) ?? told; } catch { return told; } };

export const answered = () => read()?.endsWith(String(ROUND)) ?? false;
export const helps = () => countingOpen() && read() === `ja${ROUND}`;
const listeners = [];
export const onHelp = (f) => { listeners.push(f); };
export function setHelp(yes) {
  told = `${yes ? 'ja' : 'nei'}${ROUND}`;
  try { localStorage.setItem(KEPT, told); localStorage.removeItem(ALONE); } catch { /* da spør vi igjen neste gang */ }
  for (const f of listeners) f(yes);
}

export const ASK = {
  title: 'Help us make the game better?',
  text: 'We are a father and son making this game, and we want it to be even more fun. If you say yes, the game sends us numbers. They show what players like, what is too hard and what breaks, so we know what to fix and what to make more of. It never says who you are. The game is the same if you say no.',
  yes: 'Play and help',
  no: 'Just play',
  wrong: 'Not quite. Ask a grown-up to help.',
};

// Det man kan lese mer om. words er linjene, og link siden med alt. I brillene er hver av dem en egen side, så de må få plass der.
export const MORE = [
  { id: 'health', name: 'Health and safety', words: [
    'The game has flashing lights. They can cause seizures. If you or someone in your family has had one, ask a doctor first.',
    'Stop at once if you feel sick or dizzy.',
    'Some parts are scary. We suggest ages 10 and up, with a grown-up nearby.',
    'Take a break every 30 minutes, and clear the space around you.'] },
  { id: 'terms', name: 'The rules', link: 'https://apeduction.com/terms.html', words: [
    'When you play, you agree to the terms. If you are under 18, a parent must read them and say yes first.',
    'The game is free and still being made, so things can break or change.',
    'Be kind to other players. If someone ruins it for others, we can shut them out.',
    'You look after yourself and the room you play in.'] },
  { id: 'privacy', name: 'Privacy', link: 'https://apeduction.com/privacy.html', words: [
    'We do not ask for your name or email.',
    'How far you are in the game is saved on your own device, not with us.',
    'When you play with others, our server passes on how your ape moves, and your voice if voice chat is on.',
    'There are no ads, and we never sell information about you.'] },
  { id: 'counts', name: 'What do we count?', only: true, words: [
    'Where players get to, and where they get stuck, die or stop.',
    'Which games they choose, how hard, how long, and if they play with others or want another round.',
    'What they try on and get in the shop.',
    'If the game crashes or stutters, what the error was and what kind of machine you use.',
    'If someone comes back another day. Your device remembers that and only sends a yes.',
    'No name, no account and no number that follows you. We keep the totals for one year.',
    'You can turn it off in Settings at any time.'] },
];
