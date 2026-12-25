// Viser på siden hva som gikk galt, og hvor lang tid hvert steg tok. Brukes av ny.html mens vi leter etter en feil i brillene.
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
  document.body.append(box);
  say(navigator.userAgent);
  addEventListener('error', (e) => say(`Error: ${e.message ?? 'a file did not load'} ${e.filename ?? e.target?.src ?? ''}:${e.lineno ?? ''}`), true);
  addEventListener('unhandledrejection', (e) => say(`Error: ${e.reason?.message ?? e.reason}`));
  // Feil i skyggeleggerne kommer bare i konsollen, og den ser man ikke i brillene.
  const { error } = console;
  console.error = (...what) => { say(`Error: ${what.map((w) => w?.message ?? w).join(' ')}`); error.apply(console, what); };
  document.addEventListener('webglcontextlost', () => say('Error: the graphics stopped (context lost)'), true);
  const ask = navigator.xr?.requestSession;
  if (ask) navigator.xr.requestSession = async function (...how) {
    say('VR: asked for');
    const session = await ask.apply(this, how);
    say('VR: open');
    session.addEventListener('end', () => say('VR: closed'));
    session.requestAnimationFrame(() => say('VR: first picture'));
    return session;
  };
  const play = document.getElementById('play');
  const ready = setInterval(() => { if (!play.disabled) { say('The page is ready'); clearInterval(ready); } }, 100);
})();
