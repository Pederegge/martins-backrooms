// Viser nederst på siden hva som gikk galt, og hvor lang tid hvert steg tok. Går alt bra, er det skjult.
// I brillene ser man ikke konsollen, så et bilde av denne teksten er det vi har å gå etter.
(() => {
  const began = performance.now();
  const lines = [];
  const box = document.createElement('pre');
  box.style.cssText = 'position:relative;white-space:pre-wrap;margin:24px;font:16px/1.4 monospace;color:#c9bf94';
  const say = (text) => {
    if (lines.length >= 14) return;
    lines.push(`${((performance.now() - began) / 1000).toFixed(1)} s  ${String(text).slice(0, 420)}`);
    box.textContent = lines.join('\n');
  };
  box.hidden = true;
  const wrong = (text) => { box.hidden = false; say(text); };
  window.trouble = wrong;
  document.body.append(box);
  say(navigator.userAgent);
  addEventListener('error', (e) => wrong(`Error: ${e.message ?? 'a file did not load'} ${e.filename ?? e.target?.src ?? ''}:${e.lineno ?? ''}`), true);
  addEventListener('unhandledrejection', (e) => wrong(`Error: ${e.reason?.message ?? e.reason}`));
  // Feil i skyggeleggerne kommer bare i konsollen, og den ser man ikke i brillene.
  const { error } = console;
  console.error = (...what) => { wrong(`Error: ${what.map((w) => w?.message ?? w).join(' ')}`); error.apply(console, what); };
  document.addEventListener('webglcontextlost', () => wrong('Error: the graphics stopped (context lost)'), true);
  const ask = navigator.xr?.requestSession;
  if (ask) navigator.xr.requestSession = async function (...how) {
    say('VR: asked for');
    const session = await ask.apply(this, how).catch((error) => { wrong(`Error: VR did not open. ${error.message}`); throw error; });
    say('VR: open');
    let seen = false;
    session.addEventListener('end', () => (seen ? say : wrong)('VR: closed'));
    session.requestAnimationFrame(() => { seen = true; say('VR: first picture'); });
    return session;
  };
  const play = document.getElementById('play');
  const ready = setInterval(() => { if (!play.disabled) { clearInterval(ready); if (play.textContent !== 'Try again') say('The page is ready'); } }, 100);
})();
