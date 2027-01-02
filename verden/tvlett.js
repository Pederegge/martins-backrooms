// Rammene i appen (tvalene.html og tvblikk.html) spiller runden uten lyd, og den ene tegner ingenting. Da hentes ikke det de aldri bruker. Må stå før modulene.
// Lydene får et øyeblikk stillhet. ?uten=bilder gjelder den som ikke tegner: alle bilder blir én prikk, også dem inni figurene.
(() => {
  const asked = new URLSearchParams(location.search);
  const blind = document.currentScript.dataset.uten === 'bilder';
  const SOUND = /\.(mp3|flac|ogg|wav)$/;
  const PICTURE = /\.(webp|png|jpe?g)$/;
  const LATER = /figurer\/(monster-|mutant|sagmann|skjold|ildmaker)/; // monstrene som kommer i senere bølger
  const ELSE = /\/room\/|bilder\/(stueting|lobby-|hus-|portal-|flis-|romskip-)/; // bilder fra andre steder enn kampene
  const DOT = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
  const skips = (url) => PICTURE.test(url.pathname) && (blind || (asked.has('sted') && ELSE.test(url.pathname)));

  // Et tidels sekund stillhet, som en lydfil.
  const still = (() => {
    const n = 800;
    const b = new DataView(new ArrayBuffer(44 + 2 * n));
    const put = (at, words) => [...words].forEach((c, i) => b.setUint8(at + i, c.charCodeAt(0)));
    put(0, 'RIFF'); b.setUint32(4, 36 + 2 * n, true); put(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true);
    b.setUint32(24, 8000, true); b.setUint32(28, 16000, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); put(36, 'data'); b.setUint32(40, 2 * n, true);
    return b.buffer;
  })();

  // Det som ikke trengs før kampen er i gang, venter til siden sier fra, eller til det har gått en stund.
  let held = null;
  let free = null;
  globalThis.tvlett = {
    hold(seconds = 20) { if (!held) { held = new Promise((ok) => { free = ok; }); setTimeout(free, seconds * 1000); } },
    free() { free?.(); },
  };

  const fetches = window.fetch.bind(window);
  window.fetch = async (what, how) => {
    const url = new URL(what?.url ?? what, location.href);
    if (SOUND.test(url.pathname)) return new Response(still.slice(0), { headers: { 'content-type': 'audio/wav' } });
    if (held && LATER.test(url.pathname)) await held;
    if (blind && url.pathname.endsWith('.glb')) { // de små utgavene, se verktoy/tvtynn.cjs. Er det ingen, hentes den store
      const small = await fetches(new URL(`tynne/${url.pathname.split('/').pop()}`, document.baseURI)).catch(() => null);
      if (small?.ok) return small;
    }
    return fetches(what, how);
  };
  const { get, set } = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
  Object.defineProperty(HTMLImageElement.prototype, 'src', { configurable: true, get, set(v) { set.call(this, /^(data|blob):/.test(v) || !skips(new URL(v, document.baseURI)) ? v : DOT); } });
  if (blind) {
    const dot = Object.assign(document.createElement('canvas'), { width: 4, height: 4 });
    const makes = window.createImageBitmap.bind(window);
    window.createImageBitmap = () => makes(dot);
  }
})();
