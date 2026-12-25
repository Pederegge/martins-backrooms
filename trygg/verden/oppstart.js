// Slår på nyeste.js før resten av spillet lastes, så gamle og nye filer aldri blandes.
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

async function freshFiles() {
  const worker = navigator.serviceWorker;
  if (!worker || worker.controller) return;
  const inControl = new Promise((done) => worker.addEventListener('controllerchange', done, { once: true }));
  await worker.register(new URL('./nyeste.js', import.meta.url));
  await inControl;
}

// Virker det ikke, starter spillet likevel.
await Promise.race([freshFiles().catch(() => {}), wait(3000)]);
await import('./side.js');
