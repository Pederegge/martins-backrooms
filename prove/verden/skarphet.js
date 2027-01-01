// Hvor skarpt bildet i brillene er. Det begynner forsiktig og blir skarpere trinn for trinn så lenge brillene henger med.
// Mister de bilder, går det ett trinn ned igjen, og så går det en stund før det prøver det trinnet på nytt. Et kort hakk skal ikke gi grovt bilde resten av banen.
import { shared } from './flater.js';
import { thicker, thinner } from '../monstre/pels.js';
import { FORCED, LIGHT, RICH, outlines } from './svake.js';

const read = (key) => { try { return localStorage.getItem(key); } catch { return null; } };

const OLDER = /Quest 2|Quest Pro/.test(navigator.userAgent); // disse tegner omtrent halvparten så mye som Quest 3
const BIG = LIGHT ? 1 : OLDER ? 1.1 : 1.25;              // plassen som settes av, som del av det brillene selv foreslår
const [INKED, FINE] = [1, 2];                             // det den lette utgaven får tilbake: streken rundt figurene, og så relieffet også
// Størrelsen på bildet, hvor grovt det er ytterst, og det over. Meta vil ha minst 0,85. Skjermene i Quest 3 har plass til omtrent 1,25
const STEPS = LIGHT ? [[0.75, 1, 0], [0.85, 1, 0], [1, 0.8, 0], [1, 0.8, INKED], [1, 0.8, FINE]]
  : OLDER ? [[0.85, 1], [0.9, 1], [1, 0.8], [1.1, 0.6]]
    : RICH ? [[0.9, 1, 0], [1, 0.8, 0], [1.1, 0.5, 0], [1.1, 0.5, 1], [1.2, 0.2, 1], [1.25, 0, 1]] // det siste er det ekstra til Quest 3, se svake.js. Det ryker før bildet blir grovere enn 1,1
      : [[0.9, 1], [1, 0.8], [1.1, 0.5], [1.2, 0.2], [1.25, 0]];
export const MOST = STEPS.length;
const FIRST = LIGHT || OLDER ? 1 : RICH ? 3 : 2;                    // trinnet det begynner på
const FIXED = LIGHT ? 1 : OLDER ? 0 : 2;                 // og størrelsen når den ikke kan endres underveis
const STIFF = 'chimps.fast-bilde';                       // husker at brillene ikke endrer størrelsen underveis, selv om de sier det
const AGAIN = 30;                                        // så mange sekunder må det gå jevnt før et trinn som var for tungt, prøves på nytt. Dobles hver gang
const CALM = 5;                                          // så mange sekunder må alt gå jevnt før neste trinn
const LATE = 1.45;                                       // et bilde som bruker så mye mer enn vanlig, kom for sent

export const RATE = 72;                                   // målet i bilder i sekundet, på alle briller

export class Sharpness {
  constructor(renderer) {
    this.xr = renderer.xr;
    // Uten denne kan ikke størrelsen endres underveis, og da står den på det trygge trinnet.
    this.able = typeof XRView !== 'undefined' && 'requestViewportScale' in XRView.prototype && !read(STIFF);
    this.widths = {};
    this.xr.setFramebufferScaleFactor(this.able ? BIG : STEPS[FIXED][0]);
    this.reset();
  }

  // En ny bane kan være tyngre eller lettere enn den forrige.
  reset() {
    this.top = STEPS.length - 1;
    this.rest = this.good = 0;
    this.again = AGAIN;
    this.tried = false;
    this.rich ??= false;
    this.fine = !LIGHT; // dybden i fugene og platene er på
    shared.uFine.value = LIGHT ? 0 : 1;
    thinner(LIGHT);
    this.set(FIRST);
    shared.uRich.value = Number(this.rich);
  }

  set(step) {
    this.step = step;
    Object.assign(this, { time: 0, late: 0, count: 0 });
    this.xr.setFoveation(STEPS[step][1]);
    const rich = RICH && Boolean(STEPS[step][2]);
    if (rich !== this.rich) { this.rich = rich; thicker(rich); this.rest = 2.5; }
    if (!LIGHT) return;
    const more = STEPS[step][2];
    outlines.on = more >= INKED;
    if (this.fine !== more >= FINE) { this.fine = !this.fine; this.rest = 2.5; }
  }

  // Ble bildet virkelig større eller mindre på dette trinnet? Hvis ikke settes det av en fast, trygg størrelse neste gang.
  check() {
    const wide = this.xr.getCamera?.().cameras?.[0]?.viewport?.z;
    if (!wide) return;
    this.widths[STEPS[this.step][0]] = wide; // to trinn kan ha samme størrelse
    const all = Object.values(this.widths);
    if (!LIGHT && all.length > 1 && all.every((w) => w === all[0])) { this.able = false; try { localStorage.setItem(STIFF, '1'); } catch { /* da prøves det igjen */ } }
  }

  // Kalles for hvert bilde. busy er når noe lastes, og da sier ikke tiden noe om hvor tungt det er å tegne.
  update(now, busy = false) {
    const gap = now - (this.last ?? now);
    this.last = now;
    if (shared.uFine.value !== Number(this.fine)) shared.uFine.value = Math.min(1, Math.max(0, shared.uFine.value + (this.fine ? 1 : -1) * Math.min(gap, 50) / 1500)); // tones, så du ikke ser det
    if (shared.uRich.value !== Number(this.rich)) shared.uRich.value = Math.min(1, Math.max(0, shared.uRich.value + (this.rich ? 1 : -1) * Math.min(gap, 50) / 1500));
    if (!this.xr.isPresenting || FORCED) return;
    const space = this.able && this.xr.getReferenceSpace();
    const pose = space && this.xr.getFrame()?.getViewerPose(space);
    for (const view of pose?.views ?? []) view.requestViewportScale?.(STEPS[this.step][0] / BIG);
    this.rest = Math.max(0, this.rest - gap / 1000); // venter til dybden er tonet bort, før det måles på nytt
    if (busy || !gap || gap > 200 || this.rest) { Object.assign(this, { time: 0, late: 0, count: 0 }); return; }
    const usual = 1000 / (this.xr.getSession()?.frameRate || RATE);
    this.time += gap / 1000;
    this.count++;
    if (gap > usual * LATE) this.late++;
    if (this.able && this.count === 20) this.check();
    if (this.late > 6 && this.late > this.count * 0.06) {
      if (this.tried) this.again = Math.min(this.again * 2, 240);
      this.tried = false;
      this.good = 0;
      // Skarpheten er viktigere enn dybden i flatene og tykk pels, så den ryker først.
      if (!LIGHT && this.fine && this.step < 2) { this.fine = false; thinner(true); this.rest = 2.5; this.set(this.step); }
      else if (this.step) { this.top = this.step - 1; this.set(this.step - 1); }
      else this.set(0);
    } else if (this.time > CALM) {
      this.good = this.late <= 2 ? this.good + this.time : 0;
      if (this.good > this.again && this.step === this.top) { // lenge jevnt: dybden tilbake først, og så ett trinn til
        this.good = 0;
        this.tried = this.top < STEPS.length - 1 || !this.fine;
        if (!LIGHT && !this.fine) { this.fine = true; thinner(false); this.rest = 2.5; } else this.top = Math.min(this.top + 1, STEPS.length - 1);
      }
      this.set(this.late <= 2 ? Math.min(this.top, this.step + 1) : this.step);
    }
  }
}

// Det samme på en datamaskin: en stor skjerm har opptil fire ganger så mange punkter som en liten, og da rekker ikke alle maskiner å tegne jevnt.
// Bildet begynner så skarpt som skjermen er, og blir litt grovere når det hakker. Hjelper det ikke, er det noe annet som er tregt, og da går det tilbake.
// En stor skjerm med ett punkt per punkt på siden gir hakkete kanter. Der prøver det seg oppover, og går tilbake hvis det blir tregere av det.
const RATIOS = [1, 0.8, 0.65, 0.5];
const FINER = [1.5, 2];   // trinn -1 og -2: punkter per punkt på siden
const DOTS = 20e6;        // så mange punkter tegnes det høyst
const HEAVIER = 1.15;     // så mye lengre tid kan det gå mellom bildene på et finere trinn før det er for tungt
const PLAYABLE = 22;      // millisekunder mellom bildene. Går det tregere, prøves ikke noe finere
const LOWEST = 0.8;       // aldri færre punkter enn dette per punkt på siden
const WINDOW = 3;         // sekunder det måles over
const EVEN = 1.12;       // så like må bildene på forsiden være for at de viser takten til skjermen
const STEADY = 1000 / 60; // går det jevnt i 60, er det bra, også på en skjerm som klarer 120

export class ScreenSharpness {
  constructor(renderer) {
    this.renderer = renderer;
    this.step = 0;
    this.finest = -FINER.length; // det fineste trinnet denne maskinen har klart
    this.roomy = matchMedia('(pointer: fine)').matches && !/OculusBrowser|Quest|Android/.test(navigator.userAgent);
    this.vain = 0; // så lang tid gikk det mellom bildene da et grovere bilde ikke hjalp
    this.own = null; // millisekunder mellom bildene på denne skjermen, når den er tregere enn 60 i sekundet
    this.reset();
  }

  // Måler skjermens egen takt på forsiden, der det nesten ikke er noe å tegne. En fjernsynsskjerm kan stå på 25 eller 30, og da er det ikke maskinen som er treg.
  // free sier om forsiden fortsatt er framme. Kalles igjen når man kommer ut, for vinduet kan være flyttet til en annen skjerm.
  listen(free) {
    const turn = this.turn = (this.turn ?? 0) + 1;
    let last = 0, gaps = [];
    const look = (now) => {
      if (turn !== this.turn || !free()) return;
      if (last) gaps.push(now - last);
      last = now;
      if (gaps.length === 40) {
        gaps.sort((a, b) => a - b);
        if (gaps[34] < gaps[5] * EVEN) { this.own = gaps[20] > STEADY * 1.1 ? gaps[20] : null; return; }
        gaps = []; // noe lastes fortsatt
      }
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  }

  ratioAt(step) {
    const full = Math.min(devicePixelRatio, 2);
    if (step < 0) return FINER[-1 - step];
    return Math.max(Math.min(LOWEST, full), full * RATIOS[step]);
  }

  // Kan det bli finere enn skjermen selv? Ikke på mobil og i brillene, der strømmen og varmen teller mer.
  finer() {
    const next = this.step - 1;
    if (this.step > 0 || next < -FINER.length || next < this.finest || !this.roomy) return false;
    const { clientWidth: w, clientHeight: h } = this.renderer.domElement;
    const ratio = this.ratioAt(next);
    return ratio > Math.min(devicePixelRatio, 2) && w * h * ratio * ratio <= DOTS;
  }

  apply() {
    const ratio = this.ratioAt(this.step);
    if (ratio !== this.renderer.getPixelRatio()) this.renderer.setPixelRatio(ratio);
  }

  clear() { this.gaps = []; this.time = 0; }

  // Et nytt sted kan være lettere, så det får prøve ett trinn skarpere.
  reset() {
    if (this.step > 0) this.step--;
    this.before = null;
    this.trying = 0; // tiden mellom bildene før det finere trinnet, mens det prøves
    this.stuck = navigator.webdriver === true; // prøvene våre skal ha samme bilde hver gang
    this.wait = 2; // det første som tegnes på et nytt sted, er alltid tregere
    this.clear();
    this.apply();
  }

  update(now, busy = false) {
    const gap = now - (this.last ?? now);
    this.last = now;
    if (this.stuck) return;
    if (busy || !(gap > 0) || gap > 250) { this.clear(); return; } // noe lastes, eller fanen har ligget bak
    if (this.wait > 0) { this.wait -= gap / 1000; return; }
    this.gaps.push(gap);
    this.time += gap / 1000;
    if (this.time < WINDOW && !(this.trying && this.time > 0.7 && this.time * 1000 > this.gaps.length * Math.max(this.trying * 1.4, PLAYABLE))) return; // et finere trinn som er altfor tungt, slippes med en gang
    const sorted = [...this.gaps].sort((a, b) => a - b);
    const usual = Math.min(this.own ?? STEADY, sorted[Math.floor(sorted.length / 4)]); // det skjermen klarer når alt går bra
    if (this.own && usual < this.own * 0.8) this.own = null; // vinduet er flyttet til en raskere skjerm
    const late = sorted.filter((g) => g > usual * LATE).length / sorted.length;
    const mean = (1000 * this.time) / this.gaps.length;
    this.clear();
    // Var det finere trinnet for tungt? Da går det tilbake. En ujevn skjerm eller et opptak er like ujevnt på begge trinn, og teller ikke.
    if (this.trying) {
      const worse = mean > Math.max(this.trying * HEAVIER, STEADY * 1.06);
      this.trying = 0;
      if (worse) { this.finest = ++this.step; this.wait = 0.5; this.apply(); return; }
    }
    if (this.before === null && mean < PLAYABLE && this.finer()) { this.step--; this.trying = mean; this.wait = 0.5; this.apply(); return; }
    if (this.before !== null) { // var det verdt det?
      const { before } = this;
      this.before = null;
      if (mean > before * 0.92) { this.vain = before; this.step--; this.apply(); return; }
    }
    if (this.step < 0 && late > 0.1 && mean > Math.max(this.vain * 1.2, PLAYABLE)) { this.finest = ++this.step; this.wait = 0.5; this.apply(); return; } // et tungt sted
    // Er det skjermen eller kabelen som er ujevn, hjelper det ikke å tegne grovere. Da prøves det bare én gang, og på nytt hvis det blir mye tregere.
    if (this.step >= 0 && late > 0.1 && mean > this.vain * 1.2 && this.step < RATIOS.length - 1 && this.ratioAt(this.step + 1) < this.ratioAt(this.step)) {
      this.before = mean;
      this.step++;
      this.wait = 0.5;
      this.apply();
    }
  }
}
