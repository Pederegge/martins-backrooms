// Spillet hadde et annet navn før. Tar med det som ble lagret under det gamle navnet, så ingen rekorder eller rom blir borte.
// Må stå før alt annet som leser lagringen. Det gjøres én gang, og det gamle blir liggende, så reserveutgavene også finner det.
(() => {
  const OLD = 'martins-backrooms.';
  const DONE = 'apeduction.flyttet';
  const KEPT = ['gladiator', 'sistekjempe', 'kode', 'siste', 'sistekode', 'kartet', 'valgt', 'rom'];
  try {
    if (localStorage.getItem(DONE)) return;
    for (const name of KEPT) {
      const before = localStorage.getItem(OLD + name);
      if (before !== null && localStorage.getItem(`apeduction.${name}`) === null) localStorage.setItem(`apeduction.${name}`, before);
    }
    localStorage.setItem(DONE, '1');
  } catch { /* uten lagring er det ingenting å ta med */ }
})();
