// Prøveadressen husker for seg selv, så den aldri leser eller endrer det du har i appen eller spillet ellers. Må stå først på siden.
for (const how of ['getItem', 'setItem', 'removeItem']) {
  const real = Storage.prototype[how];
  Storage.prototype[how] = function (key, ...more) { return real.call(this, `prove-app.${key}`, ...more); };
}
Storage.prototype.clear = function () { for (const key of Object.keys(this)) if (key.startsWith('prove-app.')) delete this[key]; };
globalThis.APE_ROOMS = ''; // ingen rom her, bare apene som spiller selv
navigator.sendBeacon = () => false; // ingen telling
