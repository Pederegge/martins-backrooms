// Hvor skarpt bildet i brillene er. Det begynner forsiktig og blir skarpere trinn for trinn så lenge brillene henger med.
// Mister de bilder, går det ett trinn ned igjen, og så prøver det ikke det trinnet på nytt på samme bane.
import { shared } from './flater.js';
import { thinner } from '../monstre/pels.js';
import { LIGHT, outlines } from './svake.js';

const BIG = LIGHT ? 1 : 1.25;                            // plassen som settes av, som del av det brillene selv foreslår
const [INKED, FINE] = [1, 2];                             // det den lette utgaven får tilbake: streken rundt figurene, og så relieffet også
// Størrelsen på bildet, hvor grovt det er ytterst, og det over. Meta vil ha minst 0,85
const STEPS = LIGHT ? [[0.75, 1, 0], [0.85, 1, 0], [1, 0.8, 0], [1, 0.8, INKED], [1, 0.8, FINE]] : [[0.9, 1], [1, 0.8], [1.1, 0.6], [1.2, 0.4]];
export const MOST = STEPS.length;
const FIRST = LIGHT ? 1 : 0;                             // trinnet det begynner på
const CALM = 5;                                          // så mange sekunder må alt gå jevnt før neste trinn
const LATE = 1.45;                                       // et bilde som bruker så mye mer enn vanlig, kom for sent

export const RATE = 72;                                   // målet i bilder i sekundet, på alle briller

export class Sharpness {
  constructor(renderer) {
    this.xr = renderer.xr;
    // Uten denne kan ikke størrelsen endres underveis, og da står den på det trygge trinnet.
    this.able = typeof XRView !== 'undefined' && 'requestViewportScale' in XRView.prototype;
    this.xr.setFramebufferScaleFactor(this.able ? BIG : STEPS[FIRST][0]);
    this.reset();
  }

  // En ny bane kan være tyngre eller lettere enn den forrige.
  reset() {
    this.top = STEPS.length - 1;
    this.rest = 0;
    this.fine = !LIGHT; // dybden i fugene og platene er på
    shared.uFine.value = LIGHT ? 0 : 1;
    thinner(LIGHT);
    this.set(FIRST);
  }

  set(step) {
    this.step = step;
    Object.assign(this, { time: 0, late: 0, count: 0 });
    this.xr.setFoveation(STEPS[step][1]);
    if (!LIGHT) return;
    const more = STEPS[step][2];
    outlines.on = more >= INKED;
    if (this.fine !== more >= FINE) { this.fine = !this.fine; this.rest = 2.5; }
  }

  // Kalles for hvert bilde. busy er når noe lastes, og da sier ikke tiden noe om hvor tungt det er å tegne.
  update(now, busy = false) {
    const gap = now - (this.last ?? now);
    this.last = now;
    if (shared.uFine.value !== Number(this.fine)) shared.uFine.value = Math.min(1, Math.max(0, shared.uFine.value + (this.fine ? 1 : -1) * Math.min(gap, 50) / 1500)); // tones, så du ikke ser det
    if (!this.able || !this.xr.isPresenting) return;
    const space = this.xr.getReferenceSpace();
    const pose = space && this.xr.getFrame()?.getViewerPose(space);
    for (const view of pose?.views ?? []) view.requestViewportScale?.(STEPS[this.step][0] / BIG);
    this.rest = Math.max(0, this.rest - gap / 1000); // venter til dybden er tonet bort, før det måles på nytt
    if (busy || !gap || gap > 200 || this.rest) { Object.assign(this, { time: 0, late: 0, count: 0 }); return; }
    const usual = 1000 / (this.xr.getSession()?.frameRate || RATE);
    this.time += gap / 1000;
    this.count++;
    if (gap > usual * LATE) this.late++;
    if (this.late > 6 && this.late > this.count * 0.06) {
      // Skarpheten er viktigere enn dybden i flatene og tykk pels, så den ryker først.
      if (!LIGHT && this.fine && this.step < 2) { this.fine = false; thinner(true); this.rest = 2.5; this.set(this.step); }
      else if (this.step) { this.top = this.step - 1; this.set(this.step - 1); }
      else this.set(0);
    } else if (this.time > CALM) this.set(this.late <= 2 ? Math.min(this.top, this.step + 1) : this.step);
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
