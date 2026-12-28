// Lagringen i nettleseren kan være sperret eller full. Da husker spillet i stedet til siden lukkes, så det starter og går som vanlig.
// Må stå først på siden, før noe annet leser det som er lagret. window.forgetful er sann når noe ikke ble lagret.
(() => {
  // Virker den, legges bare det som ikke fikk plass, i minnet.
  const backed = (real) => {
    const spare = new Map();
    const { getItem, setItem, removeItem, clear } = Storage.prototype;
    return {
      getItem: (key) => spare.get(String(key)) ?? getItem.call(real, key),
      setItem(key, value) {
        try { setItem.call(real, key, value); spare.delete(String(key)); } catch { spare.set(String(key), String(value)); window.forgetful = true; }
      },
      removeItem(key) { spare.delete(String(key)); removeItem.call(real, key); },
      clear() { spare.clear(); clear.call(real); },
    };
  };
  const memory = () => {
    const all = new Map();
    window.forgetful = true;
    return new Proxy({
      getItem: (key) => all.get(String(key)) ?? null,
      setItem: (key, value) => { all.set(String(key), String(value)); },
      removeItem: (key) => { all.delete(String(key)); },
      clear: () => all.clear(),
      key: (i) => [...all.keys()][i] ?? null,
      get length() { return all.size; },
    }, {
      ownKeys: () => [...all.keys()], // Object.keys gir det som er lagret, som i nettleseren
      getOwnPropertyDescriptor: (_, key) => (all.has(key) ? { value: all.get(key), enumerable: true, configurable: true } : undefined),
    });
  };
  const own = new Map();
  for (const name of ['localStorage', 'sessionStorage']) {
    let real = null;
    try { real = window[name]; } catch { /* sperret */ }
    if (real) own.set(real, backed(real));
    else try { Object.defineProperty(window, name, { value: memory(), configurable: true }); } catch { /* da går det som før */ }
  }
  for (const what of ['getItem', 'setItem', 'removeItem', 'clear']) {
    const plain = Storage.prototype[what];
    Storage.prototype[what] = function (...how) { return own.has(this) ? own.get(this)[what](...how) : plain.apply(this, how); };
  }
})();
