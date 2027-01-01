// Spiller hele historien i ett, fra introen til man våkner i lobbyen igjen. node hele.cjs <seed> <mappe til bilder> [skjerm]
// Fra et senere sted: START=arena node hele.cjs 1 /tmp/x
const { open } = require('./lib.cjs'); const { freeMango } = require('./blind/hopp.cjs'); const fs = require('fs');
const seed = +process.argv[2] || 1, D = process.argv[3] || '/tmp/hele' + seed; fs.mkdirSync(D, { recursive: true });
const from = process.env.START === 'martins-kart' ? undefined : process.env.START; // den første banen har ingenting å fortsette fra
(async () => {
  const s = await open({ ...(from ? { map: from } : { fresh: true }), seed, quiet: true }); const saves = {}; let n = 0; const real = Date.now();
  const ev = s.ev, j = (...a) => console.log(...a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))));
  const shot = (t) => s.shot(`${D}/${String(n++).padStart(2, '0')}-${t}.png`);
  // Mellom to baner kan det komme et minne som har sitt eget sted uten navn. Da ventes det til det er over.
  const at = async () => { if (!(await ev(() => T.game.bane.key))) await s.run(60, { until: 'game.bane.key' }); return ev(() => T.game.bane.key); };
  const loops = async (most, f) => { for (let i = 0; i < most; i++) { if (await f(i)) return true; } return false; };
  const play = {
    intro: async () => {
      // Bli med vennene fra pytten, gjennom løvet til lagunen, over soppene og lianen, opp trappa og ut i paviljongen. Der kommer UFO-en, og så våkner du i lobbyen.
      await s.run(20, { until: 'game.starts?.open' }); await s.run(1); await shot('startmenyen'); await s.begin(); await s.run(3); await shot('pytten');
      await s.run(40, { until: 'game.quest.finale?.leaders?.met' }); await shot('klemmen');
      await ev(() => { const way = [[31.4, 45], [31, 39.9], [31, 37.3], [31, 34.6], [31, 29.5]]; T.each = () => { const g = T.game, l = g.quest.finale?.lessons; if (!l || l.now > 4) { T.keys(); return; } const [x, z] = way[l.now], d = Math.hypot(x - g.head.x, z - g.head.z); T.face(x, z); if (d < 0.35) { T.keys(); return; } const hop = l.now >= 1 && g.head.z < 39.7 && g.head.z > 38.8; T.keys('KeyW', ...(hop ? ['Space'] : [])); }; });
      await loops(60, async () => { await s.run(2); return ev(() => T.game.bane.key === 'jungel' && !T.game.trip); }); await s.run(3); await shot('lagunen'); await s.run(8);
      await ev(() => { const low = [[77, 66.2], [61.2, 67.7], [57.6, 65.6], [58.9, 60.9]], high = [[53, 60.6], [53, 54], [60.6, 54], [60.6, 61.5], [52.8, 61.5], [52.8, 56], [56, 50], [56, 41], [56, 31], [56, 26]];
        T.each = () => { const c = T.game.quest.chapter?.story, y = c?.summit; if (!c || y?.on || y?.part === 'sammen' || y?.part === 'mat') { T.keys(); return; } const [x, z] = y ? high[Math.min(9, y.at + 1)] : low[Math.min(3, c.stop)]; T.face(x, z); T.game.keys.add('KeyW'); }; }); // ikke T.keys, for grepet om lianen er også en tast
      await s.run(180, { until: 'game.quest.chapter?.story?.summit' }); await shot('kjempetreet');
      await s.run(120, { until: "game.quest.chapter?.story?.summit?.part === 'sammen'" }); await s.run(4); await shot('paviljongen');
      await s.run(90, { until: 'game.quest.chapter?.story?.summit?.on' }); await s.run(10); await shot('straalen');
      await loops(20, async () => { await s.run(2); return ev(() => Boolean(T.game.quest.finale)); }); await s.run(2); await shot('utenfra');
      await s.run(70, { until: "game.quest.finale?.part === 'vindu'" }); // skipet flyr inn over fjellene først, se kommer.js
      await s.run(200, { until: "game.bane.key === 'martins-kart' && !game.quest.finale && !game.trip" }); await ev(() => { T.each = null; T.keys(); });
    },
    'martins-kart': () => loops(70, async () => {
      const r = await ev(async () => { const g = T.game, q = g.quest; if ((g.bane.key ?? 'martins-kart') !== 'martins-kart') return 'ut'; let goal, what; const bits = q.items.filter((i) => i.kind === 'bit' && !i.taken); const len = (p) => T.path(p.x, p.z)?.length ?? 999;
        if (q.key) { const p = g.bane.things.find((t) => t.type === 'portal' && t.locked); goal = { x: (p.x + .5) * 2, z: (p.y + .5) * 2 }; what = 'port'; } else if (bits.length) { bits.sort((a, b) => len(a.home) - len(b.home)); goal = bits[0].home; what = 'bit'; } else { goal = q.table.position; what = 'bord'; }
        const n0 = q.carried.size + q.placed.size; await N.go(goal.x, goal.z, { limit: 9, near: what === 'bord' ? 1.6 : 0.3, until: what === 'bit' ? `game.quest.carried.size+game.quest.placed.size>${n0}` : undefined }); if (q.seized?.busy) await T.run(1); }); // Kiki bæres gjennom porten, og den slipper deg inn etterpå
      return r === 'ut'; }),
    bum: () => loops(40, async () => {
      const r = await ev(async () => { const g = T.game, q = g.quest; if ((g.bane.key ?? 'bum') !== 'bum') return 'ut'; T.skip ??= new Set(); if (q.core) { const t = g.bane.things.find((t) => t.type === 'portal'); if (!t) return; await T.walk(t.x * 2 + 1, t.y * 2 + 1, { limit: 12, near: 0.1 }); return; }
        // Kjernen dukker opp når du er i huset. Går roboten fra den, må den tilbake og ta den.
        const seen = q.items.find((i) => i.kind === 'kjerne' && !i.taken); if (seen) { await T.walk(seen.home.x, seen.home.z, { limit: 60, near: 0.2, until: (g) => g.quest.core }); return; }
        const know = q.clues.said; const hs = q.houses.filter((h) => !q.visited.has(h) && !T.skip.has(h)).map((h) => ({ h, fit: know.every((c) => c.fits(h)), d: Math.hypot((h.x + h.w / 2) * 2 - g.head.x, (h.y + h.h / 2) * 2 - g.head.z) })).sort((a, b) => (know.length >= 3 ? b.fit - a.fit : 0) || a.d - b.d);
        if (!hs.length) { T.skip.clear(); return; } const { h } = hs[0], lives = q.lives; await T.walk((h.x + h.w / 2) * 2, (h.y + h.h / 2) * 2, { limit: 60, near: 0.8, until: (g) => g.quest.lives < lives || g.quest.core }); T.skip.add(h); });
      await s.run(1); return r === 'ut'; }),
    havet: async () => {
      await s.run(12, { until: '!game.trip' });
      await ev(() => { const g = T.game; T.each = (dt) => { if (g.trip) { T.keys(); return; } const d = g.quest.dive; if (!d) return; const near = (a) => a.sort((p, q) => Math.hypot(p.x - g.head.x, p.z - g.head.z) - Math.hypot(q.x - g.head.x, q.z - g.head.z))[0];
        if (d.air < 22) T.low = true; if (d.air > 78) T.low = false; const pearls = g.quest.items.filter((i) => i.kind === 'perle' && !i.taken && !i.stowed).map((i) => i.home); let q;
        if (T.low) { const [x, z] = d.springs.map((p) => p).sort((a, b) => Math.hypot(a[0] - g.head.x, a[1] - g.head.z) - Math.hypot(b[0] - g.head.x, b[1] - g.head.z))[0]; q = { x, y: 3 - g.bane.deepAt(x, z), z }; } else if (pearls.length) q = near(pearls); else { const t = g.bane.things.find((t) => t.type === 'portal'); const [x, z] = [t.x * 2 + 1, t.y * 2 + 1]; q = { x, y: 3 - g.bane.deepAt(x, z), z }; }
        // Langt unna: følg bunnen, så stupene ikke er i veien.
        const far = Math.hypot(q.x - g.head.x, q.z - g.head.z); if (far > 6) { const [x, z] = [4, 2].map((k) => [g.head.x + (q.x - g.head.x) * k / far, g.head.z + (q.z - g.head.z) * k / far]).sort((a, b) => g.bane.deepAt(...a) - g.bane.deepAt(...b))[0]; q = { x, y: Math.max(q.y, 3.5 - g.bane.deepAt(x, z)), z }; }
        T.st = (T.st ?? 0) + dt; if (T.st > 2) { T.st = 0; if (T.lastH && T.lastH.distanceTo(g.head) < .8) { T.rygg = 1.6; T.sd = -(T.sd ?? -1); } T.lastH = g.head.clone(); } T.rygg = (T.rygg ?? 0) - dt;
        T.face(q.x, q.z, q.y); if (T.rygg > 0) g.camera.rotation.y += 1.7 * T.sd; T.keys('KeyW', 'ShiftLeft'); }; });
      await s.run(500, { until: "(game.bane.key ?? 'havet') !== 'havet'" }); await ev(() => { T.each = null; T.keys(); });
    },
    ruinbyen: async () => {
      await s.run(40, { until: '!game.quest.finale && !game.trip' });
      const done = await loops(90, async () => { const r = await ev(() => C.turn(10)); return r.what === 'ferdig' || r.same?.startsWith('båt'); }); await shot('båten'); saves.strand = await ev(() => localStorage.getItem('chimps.lagret'));
      await ev(() => { C.storm(1); }); await loops(40, async (i) => { await s.run(12, { until: 'game.bane.key==="oya"' }); if (i % 3 === 1) await shot('storm'); return (await at()) === 'oya'; });
      await ev(() => { T.each = null; T.keys(); }); return done;
    },
    oya: () => loops(300, async () => { if (await at() !== 'oya') return true; if (await ev(() => Boolean(T.game.quest.chapter?.siege))) { await s.run(3); return false; } await ev(() => C.turnO()); if (await ev(() => Boolean(T.game.trip))) await s.run(4); }),
    kopiene: async () => { await ev(() => { Robot('middels'); const g = T.game; let read = 0; T.each = (dt) => { const c = g.quest.chapter; if (g.trip || g.scare || g.light || g.stuck || !c?.rooms) { T.keys(); return; } if (c.found) { T.keys(); return; }
        if (c.free) { const k = c.kiki; if (c.bold !== undefined || k.step === 'stengt') { T.keys(); return; } // Bo viser vei til Kiki, og så holder du på platen hennes
          const at = k.button.at, out = k.step === 'dit' || k.step === 'slår', to = out ? { x: 25.5, z: 13 } : { x: at.x, z: at.z + 1.1 };
          if (Math.hypot(to.x - g.head.x, to.z - g.head.z) > 0.45) { T.robot.go(dt, to.x, to.z, false); return; } const o = T.robot.face(dt, at.x, at.z, at.y); if (k.step !== 'klar' || o > 0.12) T.keys(); else T.keys('Enter'); return; }
        const h = g.head, eye = c.cameras.lit(h.x, h.z, 0.6), soon = c.cameras.lit(h.x + g.forward.x * 1.2, h.z + g.forward.z * 1.2, 0.5); // kameraene skanner gulvet, så den går unna lyset og venter til det er forbi
        if (eye && !c.cameras.rest) { T.face(2 * h.x - eye.x, 2 * h.z - eye.z); T.keys('KeyW'); return; } if (soon && !c.cameras.rest) { T.keys(); return; }
        const b = c.rooms[c.freed].booths.find((b) => b.real && !b.friend); if (!b || b.open) { T.keys(); return; } const to = { x: b.at.x + Math.sin(b.heading) * 1.1, z: b.at.z + Math.cos(b.heading) * 1.1 };
        if (Math.hypot(to.x - g.head.x, to.z - g.head.z) > 0.45) { read = 0; T.robot.go(dt, to.x, to.z, false); return; } read += dt; const o = T.robot.face(dt, b.at.x, b.at.z, b.at.y); if (read < 2 || o > 0.12) T.keys(); else T.keys('Enter'); }; });
      await s.run(500, { until: "(game.bane.key ?? 'kopiene') !== 'kopiene'" }); await ev(() => { T.each = null; T.keys(); }); },
    arena: async () => { await ev(() => { Robot('middels'); }); await loops(60, async (i) => { await s.run(20, { until: "(game.bane.key??'arena')!=='arena'" }); if (i % 4 === 2) await shot('kamp'); return ((await at()) ?? 'arena') !== 'arena'; }); await ev(() => { T.each = null; T.keys(); }); },
    romskip: async () => { await ev(() => { let rest = 0; T.each = (dt) => { const g = T.game, c = g.quest?.clones; if (!c?.on || g.trip || (rest -= dt) > 0) return; const near = c.up.filter((o) => o.state !== 'faller').sort((a, b) => Math.hypot(a.ape.x - g.head.x, a.ape.z - g.head.z) - Math.hypot(b.ape.x - g.head.x, b.ape.z - g.head.z))[0]; if (near && Math.hypot(near.ape.x - g.head.x, near.ape.z - g.head.z) < 2.3) { rest = 0.5; c.wound(near, 1.6); } }; }); // den slår seg gjennom kopiene av Bo
      await loops(160, async () => { if (await ev(() => T.game.quest.clones?.gate.visible)) { await s.run(1); return false; } if (await ev(() => ['Between', 'Recall', 'Tally'].includes(T.game.quest.finale?.constructor.name))) { await s.run(3); return false; } const goal = await ev(() => { const q = T.game.quest; if (q.finale) return null; const c = q.items.filter((i) => i.kind === 'celle' && !i.taken).map((i) => [T.path(i.home.x, i.home.z)?.length ?? 999, i.home.x, i.home.z]).sort((a, b) => a[0] - b[0])[0]; return c ? c.slice(1) : [q.pod.position.x, q.pod.position.z]; }); if (!goal) return true; await ev(([x, z]) => T.walk(x, z, { limit: 20, until: 'game.quest.finale' }), goal); await s.run(0.4); });
      await ev(() => { T.each = () => { const f = T.game.quest.finale; T.keys(); if (!f) return; const ahead = () => T.face(T.game.head.x + f.group.matrixWorld.elements[8] * -9, T.game.head.z + f.group.matrixWorld.elements[10] * -9); const push = (w) => { const p = w.spot.getWorldPosition(T.game.head.clone()); T.face(p.x, p.z, p.y); T.keys('Space'); };
        if (f.part === 'knapper') { const w = f.wanted(); if (w && f.time > 1.2 && f.idle > .8) push(w); } else if (f.part === 'sikte' && f.wait) { if (f.idle > 1.5) push(f.wanted()); } else if (['tunnel', 'hyper', 'hjem'].includes(f.part)) ahead(); else if (f.part === 'fly' || f.part === 'sikte') { ahead(); const fl = f.flight; let x, y; if (f.part === 'sikte') { const w = fl.heading(...f.target).applyQuaternion(fl.away.quaternion); x = Math.atan2(w.x, -w.z); y = Math.asin(w.y) - 0.21; } else { x = Math.sin(T.t * .7); y = Math.cos(T.t * .5) * .6; } T.keys(...(x > .05 ? ['KeyD'] : x < -.05 ? ['KeyA'] : []), ...(y > .05 ? ['KeyW'] : y < -.05 ? ['KeyS'] : [])); } }; });
      await loops(60, async (i) => { await s.run(4); const p = await ev(() => { const f = T.game.quest.finale; return f?.constructor.name === 'BoardFilm' ? 'ombord' : f?.part; }); if (i % 4 === 1) await shot('flukt-' + p); return !p || p === 'jungel'; }); await s.run(12); await shot('hjemme');
      await s.run(240, { until: 'game.bane.key==="jungel" && !game.quest.finale && !game.trip && game.quest.time > 5' }); await shot('fri');
      await ev(() => { const c = T.game.quest.chapter; c.top.put(58.4, 24.6, 0); }); await s.run(2); await ev(() => T.game.pressUse()); await s.run(1.5); await ev(() => T.game.pressUse());
      await loops(14, async () => { await s.run(8, { until: "game.bane.key==='martins-kart' && !game.quest.finale" }); await shot('gong'); return ev(() => T.game.bane.key === 'martins-kart' && !T.game.quest.finale); }); await ev(() => { T.each = null; T.keys(); }); },
  };
  try {
    await ev(() => { T.lost = []; });
    for (const f of ['rom', 'uten-ruter', 'byb', 'stormb', 'oyb', 'kamp']) await s.page.evaluate(fs.readFileSync(`${__dirname}/roboter/${f}.js`, 'utf8'));
    if (!from) { await play.intro(); j('introen ferdig', await s.state()); await shot('lobby'); await freeMango(s); j('Mango er fri'); await shot('mango'); }
    const order = ['martins-kart', 'havet', 'bum', 'ruinbyen', 'oya', 'kopiene', 'arena', 'romskip']; const next = [...order.slice(1), 'martins-kart'];
    for (const key of order.slice(from ? order.indexOf(from) : 0)) {
      const t0 = (await s.state()).t; await s.run(2); await shot(key); saves[key] = await ev(() => localStorage.getItem('chimps.lagret'));
      const lives = await ev(() => T.game.quest.lives); await play[key](); await s.run(15, { until: '!game.travelling && game.trip?.kind !== "kart"' });
      const st = await s.state(); const ok = st.map === next[order.indexOf(key)]; j(ok ? 'OK  ' : 'STOPP', key, `${(st.t - t0).toFixed(0)} s`, `liv ${lives} -> ${st.lives}`, 'nå', st.map, 'venner', await ev(() => T.game.quest.survivors), 'evner', await ev(() => [...T.game.skills.owned.keys()]), 'feil', s.errors.length);
      if (!ok) { await shot('stopp'); j(st); break; }
    }
    await s.run(3); await shot('slutt'); j(await s.state()); j('lagring', await ev(() => ({ ...localStorage })));
    fs.writeFileSync(`${D}/lagringer.json`, JSON.stringify(saves)); fs.writeFileSync(`${D}/sagt.txt`, (await ev(() => T.says)).map(([t, w]) => `${t} ${w.replace(/\n/g, ' / ')}`).join('\n'));
  } catch (e) { j('KRASJ', String(e.stack).slice(0, 900)); } finally { j('feil', [...new Set(s.errors)].slice(0, 8), `${((Date.now() - real) / 1000).toFixed(0)} s ekte tid`); await s.close(); }
})();
