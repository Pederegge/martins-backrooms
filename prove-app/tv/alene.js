// Spill uten noen i brillene: en skjult ramme spiller en ekte kamp med en datastyrt ape (verden/tvalene.js). For resten av siden ser det ut som en vanlig forbindelse til et rom.
const APES = [
  { k: 'kiki', name: 'Kiki', says: 'Fast, and loves the camera' },
  { k: 'bo', name: 'Bo', says: 'Strong, slow and hungry' },
  { k: 'pip', name: 'Pip', says: 'Scared of everything, and learns fast' },
];
export { APES };
// Det hver ape husker: hvilken sending den er på, og hva som har slått den ut.
const KEEP = 'apeduction.tv.alene';
const kept = () => { try { return JSON.parse(localStorage.getItem(KEEP)) ?? {}; } catch { return {}; } };
export const showOf = (ape) => kept()[ape]?.nr ?? 1;

export class Alone {
  constructor(ape, talks) {
    Object.assign(this, { readyState: 0, onmessage: null, onclose: null });
    const frame = this.frame = document.createElement('iframe');
    frame.title = 'The fight';
    frame.tabIndex = -1;
    frame.setAttribute('aria-hidden', 'true');
    frame.style.cssText = 'position:fixed;left:0;top:0;width:32px;height:32px;opacity:.01;pointer-events:none;border:0;z-index:-1'; // synlig nok til at nettleseren lar den gå
    this.hear = ({ data, origin, source }) => {
      const m = data?.alene;
      if (origin !== location.origin || source !== frame.contentWindow || !m) return;
      if (m.t === 'klar') { this.readyState = 1; this.gives({ t: 'hei', seat: 3, boss: 0, who: [{ seat: 0, me: null }] }); } else if (m.t === 'feil') this.close(true); else if (m.t === 'husk') localStorage.setItem(KEEP, JSON.stringify({ ...kept(), [ape]: { nr: m.nr, known: m.known } })); else if (m.t === 'sier') talks(m); else this.gives(m);
    };
    addEventListener('message', this.hear);
    frame.src = `../verden/tvalene.html?sted=gladiator&hvem=${encodeURIComponent(ape)}&nr=${showOf(ape)}&husker=${encodeURIComponent(JSON.stringify(kept()[ape]?.known ?? {}))}${new URLSearchParams(location.search).has('prove') ? '&prove' : ''}`;
    document.body.append(frame);
  }

  gives(m) { this.onmessage?.({ data: JSON.stringify(m) }); }
  send(text) { if (this.readyState === 1 && text !== 'ping') this.frame.contentWindow.postMessage({ side: JSON.parse(text) }, location.origin); }
  // Produsenten er tilbake på kartet. Er sendingen slutt, begynner den neste.
  more() { if (this.readyState === 1) this.frame.contentWindow.postMessage({ side: { t: 'mer' } }, location.origin); }
  close(failed = false) { this.readyState = 3; removeEventListener('message', this.hear); this.frame.remove(); if (failed) this.onclose?.({ code: 1011 }); }
}
