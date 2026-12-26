// Lager bilder/gjengen-1.webp: de fire apene hver for seg, til bildet i lobbyen (se bildet.js). Rekkefølgen er Bo, Kiki, Pip og deg.
// node verden/verktoy/gjengen.cjs   (trenger playwright)
const fs = require('fs'), path = require('path');
const { open, ROOT } = require('../../sperre/lib.cjs');

(async () => {
  const s = await open({ quiet: true });
  const url = await s.ev(async () => {
    const at = (f) => import(new URL(f, location.href).href);
    const THREE = await at('../vendor/three.module.js');
    const { Chimp, bodyOf, loadApes } = await at('./ape.js');
    const { FRIENDS } = await at('./apeliv.js');
    const { wear } = await at('./pynt.js');
    const { shared } = await at('./flater.js');
    const SIZE = 512;
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.setPixelRatio(1);
    r.setSize(SIZE, SIZE);
    r.setClearColor(0, 0);
    const fog = shared.uFog.value;
    shared.uFog.value = 0;
    // Varmt lys fra venstre, som ved bålet.
    const light = { at: (x, y, z, nx, ny, nz) => { const a = Math.max(0, -0.6 * nx + 0.45 * ny + 0.7 * nz); return [0.34 + 0.95 * a, 0.32 + 0.78 * a, 0.36 + 0.55 * a, 0, 0, 0, 0, 0, 0, 0]; } };
    const file = await loadApes();
    const me = await loadApes('blaa');
    const sheet = Object.assign(document.createElement('canvas'), { width: 2 * SIZE, height: 2 * SIZE });
    const pen = sheet.getContext('2d');
    const poses = [
      { turn: 0.12, L: [0.62, 0.95, 0.1], R: [-0.62, 0.9, 0.12], mood: 'laugh' },
      { turn: -0.25, L: [0.5, 1.12, 0.12], R: [-0.3, 0.45, 0.3], mood: 'laugh' },
      { turn: 0.2, L: [0.34, 1.05, 0.15], R: [-0.3, 0.5, 0.25], mood: 'happy' },
      { turn: -0.1, L: [0.3, 0.45, 0.3], R: [-0.5, 1.0, 0.12], mood: 'laugh' },
    ];
    for (const [i, p] of poses.entries()) {
      const who = FRIENDS[i] ?? null;
      const scene = new THREE.Scene();
      const c = new Chimp(who ? bodyOf(file, who) : me, light, scene, { x: 0, z: 0, heading: p.turn, legs: true, whole: true });
      if (who) wear(c, who.wears);
      if (who?.also) wear(c, who.also);
      const eye = new THREE.Vector3(0, 0.7, 4);
      for (let k = 0; k < 60; k++) c.update(0.05, eye, { look: eye, mood: p.mood, hands: { L: new THREE.Vector3(...p.L), R: new THREE.Vector3(...p.R) } });
      const camera = new THREE.PerspectiveCamera(22, 1, 0.1, 30);
      camera.position.set(0, 0.68, 4);
      camera.lookAt(0, 0.62, 0);
      scene.updateMatrixWorld(true);
      scene.traverse((o) => { o.frustumCulled = false; });
      await new Promise((ok) => { setTimeout(ok, 600); });
      r.render(scene, camera);
      pen.drawImage(r.domElement, (i % 2) * SIZE, Math.floor(i / 2) * SIZE);
    }
    shared.uFog.value = fog;
    return sheet.toDataURL('image/webp', 0.88);
  });
  const out = path.join(ROOT, 'verden/bilder/gjengen-1.webp');
  fs.writeFileSync(out, Buffer.from(url.split(',')[1], 'base64'));
  console.log(Math.round(fs.statSync(out).size / 1024), 'kB', s.errors.slice(0, 2));
  await s.close();
})();
