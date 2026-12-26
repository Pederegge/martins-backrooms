// Spiller hele byen fra tilstanden. Svarer med neste mål.
C.shelters = [[14,133.5],[46.5,134],[29,127.5],[35.4,117],[7,121],[9,104.5],[28.4,95.5],[7.2,86],[29,82.5],[35.8,78.5],[7,74.5],[28.4,65.5],[9,61.5],[35.6,58],[7,48.5],[29,46],[19,35.6],[41.5,40.5],[54,50],[55.5,36.5],[54,89],[42,89.5]];
C.goal = () => { const g = T.game, c = g.quest.chapter, p = c.power, h = g.head;
  if (c.stage === 'strand') return c.can === 'ligger' ? { what: 'kanne', x: c.canAt.x, z: c.canAt.z, near: 1 } : { what: 'båt', x: 33.5, z: 4, near: 0.6 };
  if (c.stage === 'båt') return null;
  if (C.hide && c.titan.state === 'jager' && !c.bane.covered(h.x, h.z)) { const s = C.shelters.map((s) => [Math.hypot(s[0]-h.x, s[1]-h.z), s]).sort((a, b) => a[0]-b[0])[0][1]; return { what: 'skjul', x: s[0], z: s[1], near: 0.6 }; }
  if (C.hide && c.titan.bow && c.titan.bow.time > 1.6 && c.titan.bow.up === undefined && Math.hypot(c.titan.bow.at.x-h.x, c.titan.bow.at.z-h.z) < 5) { const s = C.shelters.map((s) => [Math.hypot(s[0]-h.x, s[1]-h.z), s]).filter((s) => s[0] > 5).sort((a, b) => a[0]-b[0])[0][1]; return { what: 'rømmer', x: s[0], z: s[1], near: 0.6 }; }
  if (C.hide && c.titan.state === 'jager') return { what: 'vent', wait: 0.4 };
  const spy = Math.min(Math.hypot(c.titan.spot.x-h.x, c.titan.spot.z-h.z), Math.hypot(c.titan.at.x-h.x, c.titan.at.z-h.z));
  if (C.hide && c.stage === 'by' && c.bane.covered(h.x, h.z) && spy < 9 && T.t - (C.left ?? 0) > 14) { C.since ??= T.t; if (T.t - C.since < 7) return { what: 'titter', wait: 0.4 }; C.left = T.t; } C.since = null;
  if (c.open && c.stage === 'by' && c.bane.shut.has('h 15 15')) return { what: 'titter', wait: 0.5 };
  if (c.open) return { what: 'port', x: 32, z: 26, near: 1 };
  if (p.stage === 'på') return { what: 'spak', x: 38.6, z: 35.3, near: 0.8, then: [38.6, 33.6, 1] };
  if (p.stage === 'bryter') return { what: 'bryter', x: 44.6, z: 89.6, near: 0.9, then: [44.6, 91, 1] };
  if (p.found === 2) return { what: 'trafo', x: 42, z: 89.9, near: 0.9, then: [42, 91, 1] };
  const q = p.parts.filter((q) => q.state === 'ligger').map((q) => [Math.hypot(q.at.x-h.x, q.at.z-h.z), q]).sort((a, b) => a[0]-b[0])[0][1];
  return { what: q.place.name, x: q.at.x, z: q.at.z, y: q.at.y, near: 1.3 }; };
C.same = () => { const c = T.game.quest.chapter; return [c.stage, c.can, c.open, c.power.stage, c.power.found, c.power.placed, C.hide && c.titan.state === 'jager', c.bane.covered(T.game.head.x, T.game.head.z) && c.titan.state === 'jager', Boolean(c.titan.bow?.time > 1.6 && c.titan.bow.up === undefined)].join(); };
C.turn = async (most = 8) => { const g = T.game; const m = C.goal(); if (!m) return { what: 'ferdig' }; const was = C.same();
  if (m.wait) { T.keys(); await T.run(m.wait); return { what: m.what }; }
  const r = await C.go(m.x, m.z, { y: m.y ?? null, near: m.near, limit: most, until: () => C.same() !== was });
  if (r.ok && m.then) { C.act(...m.then); await T.run(3, { until: () => C.same() !== was || g.trip }); T.keys(); }
  if (r.none) await T.run(1.5);
  return { what: m.what, ...r, same: C.same() }; };
C.act = (x, z, y) => { T.face(x, z, y); T.keys('Space'); };
