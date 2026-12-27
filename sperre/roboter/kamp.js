// En datastyrt spiller for arenaen. react: reaksjonstid i s, err: feil i siktet, dodge: hvor ofte den viker, rhythm: s mellom slag, parry
window.Robot = (kind) => {
  const P = { treg: { react: 0.6, err: 0.3, dodge: 0.45, rhythm: 1.0, turn: 2.6, parry: 0.1, shoot: 0.15, idle: 0.25, hop: 0.1 }, middels: { react: 0.38, err: 0.14, dodge: 0.75, rhythm: 0.7, turn: 4.5, parry: 0.3, shoot: 0.4, idle: 0.1, hop: 0.35 } }[kind];
  const R = { P, deaths: [], waves: [], hist: [], swingAt: 0, plan: new Map(), idle: 0, stuck: 0, friendsLost: [] };
  let n = 0; const rnd = () => (Math.sin(++n * 127.1 + T.t * 3.7) * 43758.5453 % 1 + 1) % 1; // egen, så den ikke forstyrrer spillet
  const g = T.game; const q = g.quest;
  const ang = (x) => Math.atan2(Math.sin(x), Math.cos(x));
  const lose = q.lose.bind(q); q.lose = (...a) => { const m = g.scare?.monster; const before = q.lives; R.deaths.push({ t: +T.t.toFixed(1), wave: q.fight?.wave ?? q.chapter?.wave ?? q.chapter?.beaten, by: m?.name, since: +(T.t - (R.last ?? 0)).toFixed(1), left: g.foes, lives: before - 1 }); const r = lose(...a); R.last = T.t + 1; return r; };
  // snur med begrenset fart mot en vinkel
  const face = (dt, x, z, y = null) => { const yaw = Math.atan2(-(x - g.head.x), -(z - g.head.z)) - g.body.rotation.y; const d = ang(yaw - g.camera.rotation.y); g.camera.rotation.y += Math.max(-P.turn * dt, Math.min(P.turn * dt, d)); const p = y === null ? 0 : Math.atan2(y - g.head.y, Math.hypot(x - g.head.x, z - g.head.z)); g.camera.rotation.x += Math.max(-3 * dt, Math.min(3 * dt, p - g.camera.rotation.x)); return Math.abs(d); };
  // taster som gir en bevegelse i verden (dx, dz) uansett hvor du ser
  const move = (dx, dz, run) => { const y = g.camera.rotation.y + g.body.rotation.y; const f = -dx * Math.sin(y) - dz * Math.cos(y), s = dx * Math.cos(y) - dz * Math.sin(y); const l = Math.hypot(f, s) || 1; const k = []; if (f / l > 0.38) k.push('KeyW'); if (f / l < -0.38) k.push('KeyS'); if (s / l > 0.38) k.push('KeyD'); if (s / l < -0.38) k.push('KeyA'); if (run) k.push('ShiftLeft'); T.keys(...k); };
  let way = null, wayAt = 0, was = [0, 0, 0], jig = 0;
  const go = (dt, x, z, run = true, look = true) => {
    if (!way || T.t > wayAt || Math.hypot(way.x - x, way.z - z) > 1) { const p = T.path(x, z); way = { x, z, p }; wayAt = T.t + 1; }
    const p = way.p; if (p) while (p.length > 1 && Math.hypot(p[0].x - g.head.x, p[0].z - g.head.z) < 0.7) p.shift();
    const aim = p && p.length > 1 ? p[0] : { x, z };
    if (T.t - was[2] > 1) { if (Math.hypot(g.head.x - was[0], g.head.z - was[1]) < 0.25) { R.stuck++; jig = T.t + 0.5; } was = [g.head.x, g.head.z, T.t]; }
    if (look) face(dt, aim.x, aim.z);
    let [dx, dz] = [aim.x - g.head.x, aim.z - g.head.z]; if (T.t < jig) [dx, dz] = [-dz, dx];
    move(dx, dz, run);
  };
  R.go = go; R.face = face;
  const alive = () => g.monsters.filter((m) => m.root.visible && m.sunk < 0.2 && m.away <= 0);
  R.fight = (dt) => {
    const now = T.t; const list = alive();
    R.hist.push([now, new Map(list.map((m) => [m, { x: m.hunter.x, z: m.hunter.z, a: m.attack, open: m.opened > 0 }]))]); while (R.hist.length > 2 && R.hist[1][0] < now - P.react) R.hist.shift();
    const seen = R.hist[0][1]; const known = [...seen].filter(([m]) => list.includes(m)).map(([m, s]) => ({ m, ...s, d: Math.hypot(s.x - g.head.x, s.z - g.head.z) })).sort((a, b) => (b.m === R.pick ? 0.6 : 0) - (a.m === R.pick ? 0.6 : 0) + a.d - b.d);
    if (!known.length) { T.keys(); const c = { x: 33 + 3 * Math.sin(now * 0.2), z: 37 + 2 * Math.cos(now * 0.2) }; if (Math.hypot(c.x - g.head.x, c.z - g.head.z) > 3) go(dt, c.x, c.z, false); else face(dt, 33, 30); return; }
    // en som har begynt å slå mot deg, og som du har rukket å se?
    const view = (k) => Math.abs(ang(Math.atan2(-(k.x - g.head.x), -(k.z - g.head.z)) - g.camera.rotation.y - g.body.rotation.y)) < 1.2;
    const threat = known.find((k) => k.a && k.m.attack === k.a && !k.a.spent && !k.m.prey && k.d < 5 && view(k));
    let t = known[0]; R.pick = t.m;
    if (threat) { t = threat; if (!R.plan.has(threat.a)) { const r = rnd(); const parry = r < P.parry && !threat.a.how.ring && !threat.a.how.charge; R.plan.set(threat.a, parry ? 'parer' : rnd() < P.dodge ? 'vik' : 'slå'); } }
    const plan = threat && R.plan.get(threat.a);
    const wob = P.err * Math.sin(now * 1.7) * (0.5 + 0.5 * Math.sin(now * 0.9 + 1)); const c = Math.cos(wob), s = Math.sin(wob);
    const [dx, dz] = [t.x - g.head.x, t.z - g.head.z];
    const off = face(dt, g.head.x + dx * c - dz * s, g.head.z + dx * s + dz * c, 0.9 * Math.min(1.5, t.m.kind.size));
    const swing = () => { if (now > R.swingAt) { R.swingAt = now + P.rhythm * (0.8 + 0.5 * rnd()); g.pressSwing(); } };
    if (R.idle > now) { T.keys(); return; } if (rnd() < P.idle * dt) R.idle = now + 0.8;
    if (plan === 'vik') {
      // til siden for kast og støt, bakover for de andre. Bare når det nærmer seg.
      const side = t.a.how.dash || t.a.how.charge || t.a.how.wide; const l = Math.hypot(dx, dz) || 1; const h = (t.m.time * 7 | 0) % 2 ? 1 : -1; t.a.h ??= h;
      const [ax, az] = side ? [-dz / l * t.a.h - 0.3 * dx / l, dx / l * t.a.h - 0.3 * dz / l] : [-dx / l, -dz / l];
      const cx = g.head.x + ax * 1.2, cz = g.head.z + az * 1.2;
      if (t.a.done < t.a.how.hits.length || t.a.wave !== undefined) { if (g.bane.isInside(cx, cz) && !g.bane.wallsBetween(g.head.x, g.head.z, cx, cz)) move(ax, az, true); else move(33 - g.head.x, 33 - g.head.z, true); return; }
    }
    if (plan === 'parer') { T.keys(); if (t.a.wind - t.a.time < 0.12 + 0.15 * rnd() && t.a.done === 0) { R.swingAt = 0; swing(); } return; }
    const reach = 1.35 + 0.35 * t.m.kind.size;
    if (t.d > reach) {
      if (g.blaster.owned && t.d > 3 && !g.bow.owned) { if (g.blaster.holding) { if (now > R.rel) g.releaseFire(); } else if (rnd() < P.shoot * dt * 2.5) { g.pressFire(); R.rel = now + 0.2 + rnd(); } }
      go(dt, t.x, t.z, t.d > 4, false);
    } else { T.keys(...(t.d < 0.9 ? ['KeyS'] : [])); if (off < 0.6) swing(); }
  };
  const saw = {};
  R.each = (dt) => {
    if (g.trip || g.scare || g.light || g.stuck) { T.keys(); way = null; if (g.blaster.holding) g.releaseFire(); return; }
    const st = q.fight ?? q.chapter; const s = st?.state; if (s !== R.was) { R.waves.push([+T.t.toFixed(0), s, st.wave ?? st.beaten, q.lives]); R.was = s; }
    const n = q.friends?.ids?.length; if (n !== undefined && R.n !== undefined && n < R.n) R.friendsLost.push([+T.t.toFixed(0), st?.wave]); R.n = n;
    if (s !== 'konsoll' && s !== 'slag' && g.blaster.holding) g.releaseFire();
    const near = (x, z, d) => Math.hypot(x - g.head.x, z - g.head.z) < d;
    if (s === 'sverd') { if (near(33, 33, 1.5)) { T.keys(); face(dt, 33, 33); } else go(dt, 33, 33); return; }
    const item = q.items.find((i) => !i.taken && ['sverddel', 'blaster', 'liv', 'evne', 'bue', 'skjold'].includes(i.kind) && (i.kind !== 'liv' || q.lives < 7));
    if (item && s !== 'slag') { go(dt, item.home.x, item.home.z, false); return; }
    if (s === 'slag') { R.fight(dt); return; }
    if (s === 'hack') { const n = q.fight.terminal.needs; if (n && !near(n.x, n.z + 1.2, 0.7)) go(dt, n.x, n.z + 1.2, false); else T.keys(); return; }
    if (s === 'konsoll') { const p = q.fight ? q.fight.projectors.left[0]?.target.position : null; if (!p) { T.keys(); return; } if (Math.hypot(33 - g.head.x, 36 - g.head.z) > 5) { go(dt, 33, 36, false); return; } T.keys(); const o = face(dt, p.x + P.err * 2 * Math.sin(T.t * 1.3), p.z, p.y + P.err * Math.sin(T.t * 1.9)); if (g.launcher?.owned) { if (o < 0.15 && T.t > (R.boom ?? 0)) { g.pressSwing(); R.boom = T.t + 1.6; } return; } if (g.blaster.holding) { if (T.t > R.rel) g.releaseFire(); } else if (o < 0.15 && T.t > (R.rel ?? 0) + 0.6) { g.pressFire(); R.rel = T.t + 0.3 + 0.7 * rnd(); } return; }
    if (s === 'valg') { // Kiki henger der til de tre festene er knust
      const a = q.fight.offering.left?.[0];
      if (!a) { T.keys(); return; }
      if (!near(a.x, a.z, 1.3)) { go(dt, a.x, a.z, false); return; }
      T.keys(); face(dt, a.x, a.z, a.floor + 0.8);
      if (T.t > R.swingAt) { R.swingAt = T.t + 0.8; g.pressSwing(); }
      return;
    }
    if (s === 'ferdig' && q.fight) { T.keys(); return; } // tåken henter deg
    T.keys(); if (!near(33, 36, 5)) go(dt, 33, 37, false);
  };
  T.each = R.each; T.robot = R; return R;
};
