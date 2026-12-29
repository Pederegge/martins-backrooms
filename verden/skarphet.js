// Hvor skarpt bildet i brillene er. Det begynner forsiktig og blir skarpere trinn for trinn så lenge brillene henger med.
// Mister de bilder, går det ett trinn ned igjen, og så prøver det ikke det trinnet på nytt på samme bane.
import { shared } from './flater.js';
import { thinner } from '../monstre/pels.js';

const BIG = 1.25;                                        // plassen som settes av, som del av det brillene selv foreslår
const STEPS = [[0.9, 1], [1, 0.8], [1.1, 0.6], [1.2, 0.4]]; // størrelsen på bildet, og hvor grovt det er ytterst. Meta vil ha minst 0,85
const CALM = 5;                                          // så mange sekunder må alt gå jevnt før neste trinn
const LATE = 1.45;                                       // et bilde som bruker så mye mer enn vanlig, kom for sent

export const RATE = 72;                                   // målet i bilder i sekundet, på alle briller

export class Sharpness {
  constructor(renderer) {
    this.xr = renderer.xr;
    // Uten denne kan ikke størrelsen endres underveis, og da står den på det trygge trinnet.
    this.able = typeof XRView !== 'undefined' && 'requestViewportScale' in XRView.prototype;
    this.xr.setFramebufferScaleFactor(this.able ? BIG : STEPS[0][0]);
    this.reset();
  }

  // En ny bane kan være tyngre eller lettere enn den forrige.
  reset() {
    this.top = STEPS.length - 1;
    this.rest = 0;
    this.fine = true; // dybden i fugene og platene er på
    shared.uFine.value = 1;
    thinner(false);
    this.set(0);
  }

  set(step) {
    this.step = step;
    Object.assign(this, { time: 0, late: 0, count: 0 });
    this.xr.setFoveation(STEPS[step][1]);
  }

  // Kalles for hvert bilde. busy er når noe lastes, og da sier ikke tiden noe om hvor tungt det er å tegne.
  update(now, busy = false) {
    const gap = now - (this.last ?? now);
    this.last = now;
    if (!this.fine && shared.uFine.value > 0) shared.uFine.value = Math.max(0, shared.uFine.value - Math.min(gap, 50) / 1500); // toner bort, så du ikke ser det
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
      if (this.fine && this.step < 2) { this.fine = false; thinner(true); this.rest = 2.5; this.set(this.step); }
      else if (this.step) { this.top = this.step - 1; this.set(this.step - 1); }
      else this.set(0);
    } else if (this.time > CALM) this.set(this.late <= 2 ? Math.min(this.top, this.step + 1) : this.step);
  }
}
