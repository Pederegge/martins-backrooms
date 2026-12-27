// Er du i tunnelen eller i mørket hele veien, og er stedet klart når det blir lyst? Prøver hver bane og modus fram, og porten derfra videre.
// node sperre/portaler.cjs [del] [antall deler] [vr]
const { boot } = require('./modushjelp.cjs');
const [part = 0, parts = 1] = process.argv.slice(2).filter((a) => /^\d+$/.test(a)).map(Number);
const vr = process.argv.includes('vr');
const LEFT = 3; // så mange materialer kan mangle når det blir lyst, for noe hentes mens du kommer

// Sandbox er der det begynner, og Ett liv går rett til en av de andre.
(async () => {
  const s = await boot({ vr, w: 320, h: 200, prepare: () => { localStorage.setItem('chimps.intro-3', '1'); } });
  const { keys } = await s.ev(async () => ({ keys: Object.keys((await import(new URL('bane.js', location.href).href)).MAPS) }));
  await s.mode(8, 4);
  await s.ev(() => {
    const { game } = T;
    const unready = () => { let n = 0; game.scene.traverse((o) => { for (const m of [o.material].flat().filter(Boolean)) if (o.layers.mask === 1 && !game.renderer.properties.get(m).currentProgram) n++; }); return n; };
    const warm = game.warm.bind(game);
    game.warm = () => { if (T.trip) T.trip.left ??= unready(); warm(); }; // bare den første gangen, for en film kan gjøre klart sitt eget sted senere
    const { render } = game.renderer;
    game.renderer.render = (...all) => {
      if (T.trip && all[1] === game.camera && game.renderer.getRenderTarget()?.width !== 16) { // ikke det lille bildet ingen ser
        const t = T.trip; const { trip, passage, veil, finale = game.quest?.finale } = game;
        const cover = Math.max(passage.mesh.visible ? Math.min(1, passage.uniforms.uShow.value * 2) : 0, veil.visible ? veil.material.opacity : 0);
        if (cover > 0.95) t.under = true;
        t.frames++;
        // Fra det er dekket til stedet er klart, skal ingenting annet synes. En film som har begynt, er noe du skal se.
        if (t.under && (game.readying || game.cold || trip?.kind === 'kart') && cover < 0.95 && !finale) t.bare = Math.min(t.bare ?? 1, cover);
        if (game.readying) t.held = (t.held ?? 0) + 1;
      }
      return render(...all);
    };
  });
  const go = async (what, target) => {
    const from = await s.ev(([t]) => {
      const { game } = T;
      const { finale } = game.quest; finale?.dispose?.(); game.quest.finale = null; game.endTrip(); game.scare = null; T.keys();
      T.trip = { frames: 0, from: game.bane.key };
      const gate = t.own === undefined ? null : game.bane.things.filter((o) => o.type === 'portal' && o.to)[t.own];
      T.trip.to = gate?.to ?? t.to;
      game.startTrip('kart', gate ?? { ...game.bane.start(), ...t });
      return game.bane.key;
    }, [target]);
    const there = await s.run(60, { until: '!game.travelling && !game.readying && !game.cold && game.trip?.kind !== "kart" && T.trip.under' });
    const map = await s.ev(() => T.game.bane.key ?? (T.game.quest.finale ? T.trip.to : 'ingenting')); // et minne har sitt eget sted, og banen kommer etterpå
    await s.run(1.5);
    const r = await s.ev(() => ({ ...T.trip, ways: T.game.bane.things.filter((o) => o.type === 'portal' && o.to).length }));
    r.map = map;
    const bad = [!there.done && 'kom ikke fram', r.map !== r.to && `havnet i ${r.map}`, r.bare !== undefined && `synlig i tunnelen (${r.bare.toFixed(2)})`, r.left > LEFT && `${r.left} ting var ikke klare`, !r.held && 'ble ikke gjort klart i tunnelen'].filter(Boolean);
    console.log(`${bad.length ? 'RØDT' : 'ok'} ${what}: ${from} til ${r.to}, ${r.held ?? 0} bilder i tunnelen, ${r.left ?? 0} ikke klare${bad.length ? ' | ' + bad.join(', ') : ''}`);
    if (bad.length) process.exitCode = 1;
    return r;
  };
  try {
    for (const to of keys.filter((k, i) => !['sandbox', 'ettliv'].includes(k) && i % parts === part)) {
      const r = await go('fram', { to });
      if (r.ways && r.map === to) await go('porten', { own: 0 });
    }
  } catch (e) { console.log('RØDT', e.message); process.exitCode = 1; }
  if (s.errors.length) { console.log('RØDT feil:', [...new Set(s.errors)].slice(0, 5).join('\n')); process.exitCode = 1; }
  if (!process.exitCode) console.log('GRØNT');
  await s.close();
  process.exit();
})();
