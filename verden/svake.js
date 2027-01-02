// Den lette utgaven, til eldre briller som Quest 2. Banene, fiendene og reglene er de samme, men det tegnes grovere.
// Den er av til noen ber om den med ?light i adressen. lett/ i roten er en kort lenke hit. Resten av spillet spør LIGHT.
//   her: store bilder i halv størrelse, og ting byttes til den grove formen nærmere deg
//   skarphet.js: relieffet i flatene, streken rundt figurene og den tykke pelsen er av fra start, og bildet kan bli grovere. Går det jevnt, kommer skarpheten, streken og relieffet tilbake, i den rekkefølgen
//   stemning.js: bare det av stemningen som er gratis
//   sol.js og dagslys.js: mindre skyggebilder, skjerming.js: grovere ting på romskipet
//   publikum.js: hver tredje tilskuer er borte, og færre er fine
//   ruinlys.js og raavirke.js: færre kanter på stokker og sekker. borg.js: festningen deles, så bare den delen du ser mot tegnes
//   spill.js: monstrene får den grove formen nærmere deg, se thinFoes i grovt.js
import * as THREE from 'three';
import { HALVES } from './halve.js';

export const LIGHT = new URLSearchParams(location.search).has('light');

// Det ekstra til Quest 3: ekte skygger på sanden, flere fine tilskuere, skarpere stein og tykkere pels. Andre briller, mobil og Mac er som før.
// skarphet.js slår det av igjen når brillene ikke rekker det. ?rich=1 tvinger det på for prøver, og ?rich=0 av.
const asked = new URLSearchParams(location.search).get('rich');
export const FORCED = asked !== null && asked !== '0' && !LIGHT;
export const RICH = FORCED || (asked !== '0' && !LIGHT && /OculusBrowser/.test(navigator.userAgent) && !/Quest 2|Quest Pro/.test(navigator.userAgent));

export const outlines = { on: !LIGHT }; // streken rundt figurene. skarphet.js slår den på når brillene har ledig tid

const CLOSER = 0.6;  // så stor del av avstanden den grove formen kommer på
const BIG = 1024;    // bilder inne i figurene som er bredere eller høyere enn dette, halveres

// Hvor mange kanter noe rundt får. Tynne stokker, tau og rør ser like ut med færre.
export const sides = (many) => (LIGHT && many > 5 ? Math.max(5, Math.round(many * 0.6)) : many);

// Bildene i halve.js ligger ferdig halvert i bilder/lett/, laget av verktoy/lettbilder.py.
export const lighter = (url) => (LIGHT ? url.replace(/\/bilder\/([a-z0-9-]+)\.webp$/, (whole, name) => (HALVES.has(name) ? `/bilder/lett/${name}.webp` : whole)) : url);

if (LIGHT) {
  THREE.DefaultLoadingManager.setURLModifier(lighter);

  const { load } = THREE.ImageBitmapLoader.prototype;
  THREE.ImageBitmapLoader.prototype.load = function (url, done, ...rest) {
    return load.call(this, url, (bitmap) => {
      const { width, height } = bitmap;
      if (Math.max(width, height) <= BIG) { done?.(bitmap); return; }
      createImageBitmap(bitmap, { resizeWidth: width / 2, resizeHeight: height / 2, resizeQuality: 'medium', premultiplyAlpha: 'none', colorSpaceConversion: 'none' })
        .then((small) => { bitmap.close(); return small; }, () => bitmap)
        .then((map) => done?.(map));
    }, ...rest);
  };

  const { addLevel } = THREE.LOD.prototype;
  THREE.LOD.prototype.addLevel = function (object, distance = 0, ...rest) { return addLevel.call(this, object, distance * CLOSER, ...rest); };
}
