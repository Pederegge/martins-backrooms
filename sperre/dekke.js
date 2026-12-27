// Kjører inne i siden. T.cover(gir) svarer med hvor stor del av bildet som er dekket av noe rett foran øynene, og hva det er.
(() => {
  const REACH = 1; // meter. Alt som er nærmere enn dette, teller
  const [W, H] = [240, 150];
  let kit = null;
  const plain = (three) => Object.fromEntries([three.FrontSide, three.BackSide, three.DoubleSide].map((side) => [side, new three.MeshBasicMaterial({ color: 0xffffff, side, fog: false, toneMapped: false })]));
  const label = (o, scene) => { const names = []; for (let p = o; p && p !== scene; p = p.parent) if (p.name || p.parent === scene) names.unshift(p.name || p.type); return names.slice(0, 1).concat(names.slice(1).slice(-1)).join('/'); };

  T.cover = async ({ reach = REACH, most = 0.02 } = {}) => {
    const three = await import('three');
    const g = T.game, { renderer: r, scene } = g;
    kit ??= { target: new three.WebGLRenderTarget(W, H), pixels: new Uint8Array(W * H * 4), looks: plain(three) };
    const eye = new three.PerspectiveCamera(g.camera.fov, W / H, g.camera.near, reach);
    if (!g.inVR) { eye.aspect = g.camera.aspect; eye.updateProjectionMatrix(); }
    scene.updateMatrixWorld(true);
    g.camera.getWorldPosition(eye.position); g.camera.getWorldQuaternion(eye.quaternion); eye.updateMatrixWorld(true);
    // Det som er gjennomsiktig, som tåke, slør, gnister og tekst, teller ikke.
    const [solid, kept] = [[], []];
    const visit = (o) => {
      if (!o.visible) return;
      if (o.material) {
        const m = Array.isArray(o.material) ? o.material[0] : o.material;
        kept.push([o, o.material]);
        if (o.isMesh && !m.transparent && m.colorWrite !== false && m.visible && !m.isShaderMaterial) solid.push([o, kit.looks[m.side]]); else kept.at(-1).push(o.visible);
      }
      o.children.forEach(visit);
    };
    visit(scene);
    const layer = 27, was = kept.map(([o]) => o.layers.mask), back = scene.background;
    for (const [o] of kept) o.layers.disable(layer);
    for (const [o, look] of solid) { o.layers.enable(layer); o.material = look; }
    eye.layers.set(layer);
    const { xr } = r, on = xr.enabled, clear = r.getClearColor(new three.Color()).clone(), alpha = r.getClearAlpha(), fog = scene.fog, shadows = r.shadowMap.autoUpdate;
    xr.enabled = false; scene.background = null; scene.fog = null; r.setClearColor(0, 0); r.shadowMap.autoUpdate = false;
    const share = () => {
      r.setRenderTarget(kit.target); r.clear(); T.render(scene, eye);
      r.readRenderTargetPixels(kit.target, 0, 0, W, H, kit.pixels);
      let n = 0; for (let i = 0; i < kit.pixels.length; i += 4) if (kit.pixels[i] > 127) n++;
      return n / (W * H);
    };
    let all = 0; const by = {};
    try {
      all = share();
      if (all > most) {
        const groups = new Map();
        for (const [o] of solid) { const n = label(o, scene); if (!groups.has(n)) groups.set(n, []); groups.get(n).push(o); o.layers.disable(layer); }
        for (const [n, list] of groups) { for (const o of list) o.layers.enable(layer); const s = share(); if (s > most / 2) by[n] = +s.toFixed(3); for (const o of list) o.layers.disable(layer); }
      }
    } finally {
      kept.forEach(([o, m], i) => { o.material = m; o.layers.mask = was[i]; });
      r.setRenderTarget(null); xr.enabled = on; scene.background = back; scene.fog = fog; r.setClearColor(clear, alpha); r.shadowMap.autoUpdate = shadows;
    }
    return { all: +all.toFixed(3), by };
  };
})();
