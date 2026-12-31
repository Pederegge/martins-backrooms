// Testutgaven husker for seg selv, så den aldri leser eller endrer turen i den vanlige utgaven på samme maskin. Må stå først på hver side.
for (const how of ['getItem', 'setItem', 'removeItem']) {
  const real = Storage.prototype[how];
  Storage.prototype[how] = function (key, ...more) { return real.call(this, `prove.${key}`, ...more); };
}
Storage.prototype.clear = function () { for (const key of Object.keys(this)) if (key.startsWith('prove.')) delete this[key]; };
globalThis.APE_ROOMS ??= 'wss://rooms.apeduction.com'; // rom med kode er åpne, de åpne stedene er stengt her
try {
  if (localStorage.getItem('chimps.laaser') === null) localStorage.setItem('chimps.laaser', '{"all":true}'); // alle modusene er åpne
  if (localStorage.getItem('chimps.tv') === null) localStorage.setItem('chimps.tv', '1');
  if (localStorage.getItem('chimps.hjemme') === null) localStorage.setItem('chimps.hjemme', 'true'); // rett til lobbyen
} catch { /* uten lagring */ }
