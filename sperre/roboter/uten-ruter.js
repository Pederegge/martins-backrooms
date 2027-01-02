// Veifinner for baner uten ruter (by og øy). Lag på høyde.
(() => {
  const S = 0.5, BODY = 0.22;
  const C = window.C = { stucks: [], bodyR: 0.3 };
  C.spot = (x, z, h) => { // gulv og om kroppen får plass
    const b = T.game.bane, eyes = h + 0.75;
    if (!b.isInside(x, z)) return null;
    const y = b.floorFor(x, z, eyes + 0.1);
    const e2 = y + 0.75;
    const was = b.eyes; b.eyes = () => e2;
    let ok = true;
    for (const w of b.wallsAt(x, z, e2)) if (b.constructor.gap(w, x, z) < 0.15 + C.bodyR) { ok = false; break; }
    if (ok) for (const t of b.trunks) if (b.above ? !b.above(t) && Math.hypot(t.x - x, t.z - z) < t.r + C.bodyR : false) { ok = false; break; }
    if (ok) { const i = Math.floor(x / 2), j = Math.floor(z / 2); for (const [v, a, c, d] of [[true, i, j, x - i * 2], [true, i + 1, j, i * 2 + 2 - x], [false, i, j, z - j * 2], [false, i, j + 1, j * 2 + 2 - z]]) if (d < C.bodyR && [1, 3].includes(b.edge(v, a, c))) { ok = false; break; } }
    if (ok && b.ceilingAt(x, z) - y < 0.85) ok = false;
    b.eyes = was;
    return ok ? y : null;
  };
  C.path = (gx, gz, gy = null, { cost = null, near = 0.7, max = 60000 } = {}) => {
    const g = T.game, h0 = g.head.y - 0.75;
    const heap = []; const push = (n) => { heap.push(n); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p].f <= heap[i].f) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const a = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let k = 2 * i + 1; if (k >= heap.length) break; if (k + 1 < heap.length && heap[k + 1].f < heap[k].f) k++; if (heap[i].f <= heap[k].f) break; [heap[k], heap[i]] = [heap[i], heap[k]]; i = k; } } return a; };
    const key = (i, j, y) => `${i},${j},${Math.round(y / 0.8)}`;
    const best = new Map(); const [si, sj] = [Math.round(g.head.x / S), Math.round(g.head.z / S)];
    let n = 0; const starts = []; for (let i = si - 1; i <= si + 1; i++) for (let j = sj - 1; j <= sj + 1; j++) { const y = C.spot(i * S, j * S, h0); if (y !== null && y - h0 < 0.4 && !g.bane.walls?.some(([ax, az, bx, bz]) => { const s = (px, pz, qx, qz, rx, rz) => (qx - px) * (rz - pz) - (qz - pz) * (rx - px); const [hx, hz, cx, cz] = [g.head.x, g.head.z, i * S, j * S]; return s(hx, hz, cx, cz, ax, az) * s(hx, hz, cx, cz, bx, bz) < 0 && s(ax, az, bx, bz, hx, hz) * s(ax, az, bx, bz, cx, cz) < 0; })) starts.push({ i, j, y, g: Math.hypot(i * S - g.head.x, j * S - g.head.z), f: Math.hypot(i * S - g.head.x, j * S - g.head.z), p: null }); } if (!starts.length) starts.push({ i: si, j: sj, y: h0, g: 0, f: 0, p: null }); starts.forEach(push);
    while (heap.length && n++ < max) {
      const a = pop(); const k = key(a.i, a.j, a.y); if (best.has(k)) continue; best.set(k, 1);
      const [x, z] = [a.i * S, a.j * S];
      if (Math.hypot(x - gx, z - gz) < near && (gy === null || Math.abs(a.y - gy) < 1)) { const out = []; for (let q = a; q; q = q.p) out.unshift({ x: q.i * S, z: q.j * S, y: q.y }); return out; }
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const [i, j] = [a.i + dx, a.j + dz];
        const y = C.spot(i * S, j * S, a.y); if (y === null || y - a.y > 0.55 || y - a.y < -1.5) continue;
        const mid = C.spot((a.i + dx / 2) * S, (a.j + dz / 2) * S, a.y); if (mid === null || mid - a.y > 0.45 || y - mid > 0.45) continue; // en brå kant over 0,45 m (STEP i terreng.js) går ikke spilleren opp uten å klatre
        if (best.has(key(i, j, y))) continue;
        const g2 = a.g + Math.hypot(dx, dz) * S + (cost ? cost(i * S, j * S, y) : 0);
        push({ i, j, y, g: g2, f: g2 + Math.hypot(i * S - gx, j * S - gz), p: a });
      }
    }
    return null;
  };
  // Går dit med tastene (eller fremdrift gitt av C.drive). Svarer { ok, t, stuck }.
  C.go = async (x, z, { y = null, near = 0.7, limit = 120, run = true, until = null, cost = null, each = null } = {}) => {
    const g = T.game; const bane = g.bane, from = T.t; const before = T.each; let way = null, reached = false, still = 0, last = [g.head.x, g.head.z], stuck = 0, side = 0, fails = 0, none = false;
    const deaths = T.game.quest.lives;
    T.each = (dt) => {
      before?.(dt); each?.(dt);
      if (g.trip || g.scare || g.stuck || g.light || g.quest?.finale) { way = null; C.drive(dt, null); last = [g.head.x, g.head.z]; still = 0; return; }
      if (Math.hypot(x - g.head.x, z - g.head.z) < near && (y === null || Math.abs(g.head.y - 0.75 - y) < 1.1)) { reached = true; C.drive(dt, null); return; }
      if (!way) { way = C.path(x, z, y, { cost, near: near * 0.8 }); if (!way) { if (++fails > 5) none = true; C.drive(dt, null); return; } way.push({ x, z }); }
      while (way.length > 1 && Math.hypot(way[0].x - g.head.x, way[0].z - g.head.z) < (C.tol ?? 0.4)) way.shift();
      still += dt;
      if (still > 1.2) { if (Math.hypot(g.head.x - last[0], g.head.z - last[1]) < 0.35) { stuck++; C.stucks.push([+T.t.toFixed(1), ...g.head.toArray().map((v) => +v.toFixed(2)), way[0] && [+way[0].x.toFixed(1), +way[0].z.toFixed(1)]]); side = 0.5; way = null; } last = [g.head.x, g.head.z]; still = 0; if (!way) return; }
      side = Math.max(0, side - dt);
      C.drive(dt, way[0], { run, side: side ? (stuck % 2 ? -1 : 1) : 0 });
    };
    await T.run(limit, { until: () => reached || none || g.bane !== bane || (until && until(g)) });
    T.each = before; C.drive(0, null);
    return { ok: reached, none, t: +(T.t - from).toFixed(1), stuck, lost: deaths - T.game.quest.lives, head: g.head.toArray().map((v) => +v.toFixed(1)) };
  };
  C.keysDrive = (dt, to, { run, side } = {}) => { if (!to) { T.keys(); return; } T.face(to.x, to.z); T.keys('KeyW', ...(run ? ['ShiftLeft'] : []), ...(side ? [side < 0 ? 'KeyA' : 'KeyD'] : [])); };
  C.drive = C.keysDrive;
  // VR: hodet snus, og hendene drar i bakken etter tur.
  let ph = 0; const amount = 0.62; let beat = 0.5; C.pace=(b)=>{beat=b;};
  C.vrDrive = (dt, to) => {
    const d = T.vr.device, h = d.position, g = T.game;
    if (!to) { T.vr.move({ L: [h.x - 0.25, 1.0, h.z - 0.3], R: [h.x + 0.25, 1.0, h.z - 0.3] }); return; }
    const yaw = Math.atan2(-(to.x - g.head.x), -(to.z - g.head.z)) - g.body.rotation.y; T.vr.look(yaw, -0.2); ph += dt;
    const [f, r] = [[-Math.sin(yaw), -Math.cos(yaw)], [Math.cos(yaw), -Math.sin(yaw)]];
    for (const [side, off] of [['L', 0], ['R', 0.5]]) { const p = ((ph / beat / 2) + off) % 1; const down = p < 0.5, k = down ? p * 2 : 2 - p * 2; const out = 0.55 - amount * k, s = side === 'L' ? -0.25 : 0.25; T.vr.move({ [side]: [h.x + f[0] * out + r[0] * s, down ? C.low ?? 0.35 : 0.45 + 0.5 * Math.sin(Math.PI * (1 - k)) + 0.1, h.z + f[1] * out + r[1] * s] }); }
  };
  C.says = (from) => T.says.slice(from).map(([t, s]) => `${t} ${s.replace(/\n/g, ' / ')}`);
})();
