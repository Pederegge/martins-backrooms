// Viser nederst på siden hva som gikk galt, og hvor lang tid hvert steg tok. Går alt bra, er det skjult.
// I brillene ser man ikke konsollen, så et bilde av denne teksten er det vi har å gå etter.
(() => {
  const began = performance.now();
  const lines = [];
  const LAST = 'apeduction.vrstart'; // står igjen hvis nettleseren krasjet mens VR åpnet
  const remember = (text) => { try { text ? localStorage.setItem(LAST, text) : localStorage.removeItem(LAST); } catch { /* går fint uten */ } };
  // Spilleren skal ikke møte kode. Den ligger bak et trykk, for den som skal hjelpe.
  const fold = document.createElement('details');
  const box = document.createElement('pre');
  fold.style.cssText = 'margin:24px;color:#c9bf94';
  fold.innerHTML = '<summary style="cursor:pointer">Something went wrong. Show details</summary>';
  fold.append(box);
  box.style.cssText = 'position:relative;white-space:pre-wrap;margin:12px 0;font:16px/1.4 monospace;color:#c9bf94';
  const say = (text) => {
    if (lines.length >= 14) return;
    lines.push(`${((performance.now() - began) / 1000).toFixed(1)} s  ${String(text).slice(0, 420)}`);
    box.textContent = lines.join('\n');
  };
  fold.hidden = true;
  const wrong = (text) => { fold.hidden = false; say(text); };
  window.trouble = wrong;
  document.body.append(fold);
  say(navigator.userAgent);
  try {
    const before = localStorage.getItem(LAST);
    if (before) wrong(`Error: VR stopped last time. ${before}`);
    remember('');
  } catch { /* går fint uten */ }
  addEventListener('error', (e) => wrong(`Error: ${e.message ?? 'a file did not load'} ${e.filename ?? e.target?.src ?? ''}:${e.lineno ?? ''}`), true);
  addEventListener('unhandledrejection', (e) => wrong(`Error: ${e.reason?.message ?? e.reason}`));
  // Feil i skyggeleggerne kommer bare i konsollen, og den ser man ikke i brillene.
  const { error } = console;
  console.error = (...what) => { wrong(`Error: ${what.map((w) => w?.message ?? w).join(' ')}`); error.apply(console, what); };
  document.addEventListener('webglcontextlost', () => wrong('Error: the graphics stopped (context lost)'), true);
  const ask = navigator.xr?.requestSession;
  if (ask) navigator.xr.requestSession = async function (...how) {
    say('VR: asked for');
    remember('Asked for');
    const session = await ask.apply(this, how).catch((error) => { remember(''); wrong(`Error: VR did not open. ${error.message}`); throw error; });
    say('VR: open');
    remember('Opened, no picture');
    let seen = false;
    session.addEventListener('end', () => { remember(''); (seen ? say : wrong)('VR: closed'); });
    session.requestAnimationFrame(() => { seen = true; say('VR: first picture'); setTimeout(remember, 5000, ''); });
    return session;
  };
  const play = document.getElementById('play');
  const ready = setInterval(() => { if (!play.disabled) { clearInterval(ready); if (play.textContent !== 'Try again') say('The page is ready'); } }, 100);
})();
