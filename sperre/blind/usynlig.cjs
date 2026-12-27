// Finnes det vegger man ikke ser? Går langs kanten av alt som stopper spilleren, ser rett mot det, og teller hvor mye som faktisk er tegnet der.
// node sperre/blind/usynlig.cjs <bane> [frø] [bilde]. Skriver stedene der man stoppes av ingenting.
const { open } = require('../lib.cjs');
const { skipFilm } = require('./hopp.cjs');

const look = async ([step, apart]) => {
  const THREE = await import(new URL('../vendor/three.module.js', location.href).href).catch(() => import('three'));
  const g = window.T.game, q = g.quest, b = g.bane, CELL = 2;
  for (const gate of q.chapter?.gates ?? []) for (const w of gate.walls ?? []) { const n = b.walls.indexOf(w); if (n >= 0) b.walls.splice(n, 1); }
  const at = b.start ? b.start() : b.things.find((t) => t.type === 'start');
  const safe = g.lastSafe, seen = new Map(), key = (i, j) => i * 100003 + j;
  const free = (x, z) => { if (!b.isInside(x, z)) return false; const p = g.collide(x, z); return p && Math.hypot(p.x - x, p.z - z) < 0.03; };
  const s = [Math.round((at.x + 0.5) * CELL / step), Math.round((at.y + 0.5) * CELL / step)];
  const queue = [s], edges = [];
  seen.set(key(...s), true);
  for (const [i, j] of queue) for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const [a, c] = [i + di, j + dj], k = key(a, c);
    if (!seen.has(k)) { const ok = free(a * step, c * step); seen.set(k, ok); if (ok) queue.push([a, c]); }
    if (seen.get(k)) continue;
    // Se dit du blir dyttet fra, ikke langs rutenettet.
    const p = g.collide(a * step, c * step);
    let out = p ? [p.x - a * step, p.z - c * step] : [0, 0];
    const far = Math.hypot(...out); if (far > 0.3 || far < 0.001) out = [-di, -dj];
    const len = Math.hypot(...out);
    edges.push([i * step, j * step, -out[0] / len, -out[1] / len]);
  }
  g.lastSafe = safe;
  const many = [];
  const taken = new Set();
  for (const e of edges) { const k = `${Math.round(e[0] / apart)},${Math.round(e[1] / apart)},${Math.round(e[2])},${Math.round(e[3])}`; if (!taken.has(k)) { taken.add(k); many.push(e); } }
  // Et lite bilde rett mot hindringen: fra knærne til øynene, en halv meter bredt, og litt forbi der du stoppes.
  const N = 24, { renderer } = g, scene = g.scene;
  const target = new THREE.WebGLRenderTarget(N, N, { depthTexture: new THREE.DepthTexture(N, N) });
  const flat = new THREE.WebGLRenderTarget(N, N);
  const cam = new THREE.OrthographicCamera(-0.25, 0.25, 0.5, -0.4, 0, 0.75);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { d: { value: target.depthTexture } }, depthTest: false, vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'uniform sampler2D d; varying vec2 v; void main() { gl_FragColor = vec4(step(texture2D(d, v).r, 0.9995)); }' }));
  quad.frustumCulled = false;
  const page = new THREE.Scene().add(quad), px = new Uint8Array(N * N * 4), ghosts = [];
  const xr = renderer.xr.enabled, auto = renderer.autoClear; renderer.xr.enabled = false; renderer.autoClear = true;
  const hide = [g.body, g.mate?.group, g.note].filter(Boolean).map((o) => [o, o.visible]); for (const [o] of hide) o.visible = false;
  for (const [x, z, dx, dz] of many) {
    const y = (b.groundAt?.(x, z) ?? 0) + 0.6;
    cam.position.set(x, y, z); cam.lookAt(x + dx, y, z + dz); cam.updateMatrixWorld(true);
    renderer.setRenderTarget(target); window.T.render(scene, cam);
    renderer.setRenderTarget(flat); window.T.render(page, cam);
    renderer.readRenderTargetPixels(flat, 0, 0, N, N, px);
    let n = 0; for (let i = 0; i < px.length; i += 4) if (px[i] > 100) n++;
    if (window.T.dry = false, n / (N * N) < 0.06) ghosts.push([x, z, dx, dz, n]);
  }
  for (const [o, v] of hide) o.visible = v;
  renderer.setRenderTarget(null); renderer.xr.enabled = xr; renderer.autoClear = auto;
  // Hva er det som stopper?
  const why = ([x, z, dx, dz]) => {
    const [px, pz] = [x + dx * 0.2, z + dz * 0.2];
    const box = b.furniture?.boxes.find((o) => { const c = Math.cos(o.turn), s = Math.sin(o.turn), u = (px - o.x) * c - (pz - o.z) * s, v = (px - o.x) * s + (pz - o.z) * c; return Math.abs(u) < o.wide / 2 + 0.4 && Math.abs(v) < o.deep / 2 + 0.4; });
    if (box) return `møbel ${box.name ?? box.kind ?? ''}`;
    const t = (b.trunks ?? []).find((o) => Math.hypot(o.x - px, o.z - pz) < o.r + 0.4);
    if (t) return `stamme r ${t.r.toFixed(2)} top ${t.top?.toFixed?.(1)}`;
    const inside = b.isInside(px, pz);
    const edge = Math.min(px, pz, b.width * CELL - px, b.height * CELL - pz) < 3; return (inside ? 'vegg' : 'utenfor') + (edge ? ' ytterst' : '');
  };
  return { looked: many.length, ghosts: ghosts.map((o) => [...o.map((v) => +v.toFixed(1)), why(o)]) };
};

(async () => {
  const [map, seed = 1] = process.argv.slice(2);
  const s = await open(map === 'martins-kart' ? { fresh: true, seed: +seed } : { map, seed: +seed });
  await s.run(4);
  if (map === 'martins-kart') await skipFilm(s);
  await s.run(2);
  await s.ev(() => T.draw());
  const r = await s.ev(look, [0.12, 0.6]);
  const by = {};
  for (const [x, z, dx, dz, n, why] of r.ghosts) (by[why] ??= []).push(`(${x}, ${z})`);
  console.log(`${map}: så på ${r.looked} steder, ${r.ghosts.length} der ingenting er tegnet`);
  for (const [why, where] of Object.entries(by)) console.log(`  ${why}: ${where.length} ${where.slice(0, 14).join(' ')}`);
  // Bilde fra tre meter unna, midt mot stedet du stoppes: BILDE=<mappe>. Ett bilde for hvert sted, høyst atten.
  if (process.env.BILDE) {
    const fs = require('fs'), shown = [];
    fs.mkdirSync(process.env.BILDE, { recursive: true });
    for (const [x, z, dx, dz, , why] of r.ghosts) {
      if (shown.length >= 18 || shown.some((o) => o.why === why ? Math.hypot(o.x - x, o.z - z) < 9 : Math.hypot(o.x - x, o.z - z) < 3)) continue;
      shown.push({ x, z, why });
      const url = await s.ev(([x, z, dx, dz]) => { const g = T.game, y = (g.bane.groundAt?.(x, z) ?? 0); return T.look(x - dx * 1.8, y + 1.5, z - dz * 1.8, x + dx * 0.4, y + 0.5, z + dz * 0.4); }, [x, z, dx, dz]);
      fs.writeFileSync(`${process.env.BILDE}/${map}-${String(shown.length).padStart(2, '0')}.png`, Buffer.from(url.split(',')[1], 'base64'));
      console.log(`  bilde ${shown.length}: ${why} (${x}, ${z}) mot (${dx.toFixed(1)}, ${dz.toFixed(1)})`);
    }
  }
  await s.close();
})().catch((e) => { console.error(e); process.exit(1); });
