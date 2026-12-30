// Kjører inne i siden. T.run(sekunder) spiller fort, T.walk({x,z}) går dit med tastene, T.draw() tegner ett bilde.
(() => {
  let now = performance.now(); let own = false; const real = performance.now.bind(performance);
  performance.now = () => (own ? now : real());
  const later = []; const [st, ct] = [window.setTimeout.bind(window), window.clearTimeout.bind(window)]; let id = 1e9;
  window.setTimeout = (f, ms = 0, ...a) => { if (!own || ms < 100) return st(f, ms, ...a); later.push({ id: ++id, at: now + ms, f: () => f(...a) }); return id; };
  window.clearTimeout = (i) => { const k = later.findIndex((l) => l.id === i); if (k >= 0) later.splice(k, 1); else ct(i); };
  const pause = (ms) => new Promise((r) => st(r, ms));
  const T = window.T = {
    real,
    log: [], says: [], ms: [],
    seed(n) { let a = n >>> 0; Math.random = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; },
    hook(game) {
      T.game = game; const r = game.renderer;
      T.render = r.render.bind(r);
      T.dry = true;
      r.render = (...a) => { if (!T.dry || r.getRenderTarget()?.width === 112) T.render(...a); /* bildene i byggeboka, ellers er rutene tomme */ else if (r.xr.enabled && r.xr.isPresenting && a[1] === game.camera) r.xr.updateCamera(a[1]); };
      const lock = game.lock; game.lock = () => {};
      const loop = r.setAnimationLoop.bind(r);
      r.setAnimationLoop = (f) => { if (T.vr) { T.loop = f && (() => T.vr.frame(now)); if (f && !own) { now = real(); own = true; } loop(f); return; } T.loop = f; if (f && !own) { now = real(); own = true; game.last = now; } if (!f) loop(null); };
      const say = game.say; game.say = function (t, s, ...more) { if (t) { T.says.push([+(T.t).toFixed(1), t]); } return say.call(this, t, s, ...more); };
      const enter = game.shot; void enter; void lock; T.tung?.(game);
    },
    t: 0,
    each: null, // kalles før hvert bilde: roboten
    tick(dt = 1 / 30) {
      now += dt * 1000; T.t += dt;
      for (const l of later.filter((l) => l.at <= now)) { later.splice(later.indexOf(l), 1); l.f(); }
      T.each?.(dt);
      const a = real(); T.loop?.(); T.ms.push(real() - a);
      if (T.ms.length > 5000) T.ms.splice(0, 2500);
    },
    // Spiller så mange sekunder, eller til until (tekst som blir en funksjon av game) er sann. Svarer med tiden det tok.
    async run(seconds, { until, dt = 1 / 30 } = {}) {
      const stop = typeof until === 'string' ? new Function('game', `return (${until})`) : until;
      const from = T.t; let n = 0;
      while (T.t - from < seconds) {
        if (stop?.(T.game)) return { done: true, t: +(T.t - from).toFixed(1) };
        T.tick(dt);
        if (T.game.travelling || T.game.readying || (T.game.quest?.opening)) await pause(T.game.readying ? 0 : 30); else if (++n % 40 === 0) await pause(0);
      }
      return { done: Boolean(stop?.(T.game)), t: +(T.t - from).toFixed(1) };
    },
    draw() { const g = T.game; T.dry = false; g.last = now - 1; now += 1; try { T.loop?.(); T.render(g.scene, g.camera); return g.renderer.domElement.toDataURL('image/png'); } finally { T.dry = true; } },
    // Tegner det du ser fra et sted. Kameraet flyttes bare for dette bildet.
    look(x, y, z, tx, ty, tz) {
      const g = T.game; const c = g.camera.clone(); const V = g.head.constructor;
      c.position.set(x, y, z); c.lookAt(new V(tx, ty, tz)); c.updateMatrixWorld(true);
      const kids = g.camera.children.filter((k) => k.visible); kids.forEach((k) => { k.visible = false; });
      for (const o of [g.bane?.scenery?.meadow, g.bane?.scenery?.thicket]) o?.around?.all(); // plantene bak deg tegnes ellers ikke
      g.scene.add(c); T.dry = false;
      g.screening?.showBehind?.(true); try { T.render(g.scene, c); return g.renderer.domElement.toDataURL('image/png'); } finally { T.dry = true; g.screening?.showBehind?.(false); g.scene.remove(c); kids.forEach((k) => { k.visible = true; }); }
    },
    state() {
      const g = T.game, q = g.quest;
      return { t: +T.t.toFixed(1), map: g.bane?.key, running: g.running, head: g.head.toArray().map((v) => +v.toFixed(2)), trip: g.trip?.kind ?? null, scare: Boolean(g.scare), lives: q?.lives, left: Math.round(q?.left ?? 0), stage: q?.chapter?.stage, unlocked: q?.unlocked, note: T.says.at(-1), asleep: g.asleep, hunters: g.hunters?.map((h) => [h.state, +h.x.toFixed(1), +h.z.toFixed(1)]) };
    },
    keys(...on) { const k = T.game.keys; k.clear(); for (const c of on) k.add(c); },
    // Snur seg mot et punkt. pitch 0 er rett fram.
    face(x, z, y = null) { const { game: g } = T; const dx = x - g.head.x, dz = z - g.head.z; g.camera.rotation.y = Math.atan2(-dx, -dz) - g.body.rotation.y; g.camera.rotation.x = y === null ? 0 : Math.max(-1.45, Math.min(1.45, Math.atan2(y - g.head.y, Math.hypot(dx, dz)))); },
    // Veien i ruter fra der du er. secret: gå gjennom hemmelige vegger også. avoid(x, y) er ruter du ikke vil i.
    path(tx, tz, { secret = false, avoid, through = false } = {}) {
      const { game: g } = T, b = g.bane, S = 32, C = 2; const W = b.width ?? S, H = b.height ?? S; void W; void H;
      const start = [Math.floor(g.head.x / C), Math.floor(g.head.z / C)], goal = [Math.floor(tx / C), Math.floor(tz / C)];
      const key = (x, y) => `${x},${y}`; const from = new Map([[key(...start), null]]); const queue = [start];
      while (queue.length) {
        const [x, y] = queue.shift();
        if (x === goal[0] && y === goal[1]) { const out = []; let k = key(x, y); while (k) { const [a, c] = k.split(',').map(Number); out.unshift({ x: (a + 0.5) * C, z: (c + 0.5) * C }); k = from.get(k); } return out; }
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const [nx, ny] = [x + dx, y + dy];
          if (from.has(key(nx, ny)) || !b.floorAt(nx, ny) || b.holeAt?.(nx, ny)) continue;
          const e = dx ? b.edge(true, Math.max(x, nx), y) : b.edge(false, x, Math.max(y, ny));
          if (e === 1 || e === 3 || (e === 2 && !secret)) continue;
          if (b.blocked?.(nx, ny) && !(nx === goal[0] && ny === goal[1]) && !b.sheltered?.(nx, ny)) continue;
          if (avoid?.(nx, ny)) continue;
          if (!through && b.furniture?.touches((nx + 0.5) * C, 0.5, (ny + 0.5) * C, 0.29) && !(nx === goal[0] && ny === goal[1])) continue; // tanker og møbler midt i ruta
          from.set(key(nx, ny), key(x, y)); queue.push([nx, ny]);
        }
      }
      return through ? null : T.path(tx, tz, { secret, avoid, through: true });
    },
    // Går dit med W. Svarer { ok, t, stuck }. Bare for baner med ruter (ikke ruinbyen og øya).
    async walk(tx, tz, { run = true, near = 0.6, limit = 180, secret, avoid, until, each } = {}) {
      const g = T.game; const from = T.t; let way = null, last = [g.head.x, g.head.z], still = 0, stuck = 0, side = 0;
      const bane = g.bane; const stop = typeof until === 'string' ? new Function('game', `return (${until})`) : until;
      const before = T.each; let reached = false;
      T.each = (dt) => {
        before?.(dt); each?.(dt);
        if (g.trip || g.scare || g.stuck || g.light) { way = null; T.keys(); return; }
        const gone = Math.hypot(tx - g.head.x, tz - g.head.z);
        if (gone < near) { reached = true; T.keys(); return; }
        way ??= T.path(tx, tz, { secret, avoid });
        if (!way) { T.keys(); return; }
        while (way.length > 1 && Math.hypot(way[0].x - g.head.x, way[0].z - g.head.z) < 0.7) way.shift();
        const aim = way.length > 1 ? way[0] : { x: tx, z: tz };
        still += dt;
        if (still > 1) { if (Math.hypot(g.head.x - last[0], g.head.z - last[1]) < 0.3) { stuck++; side = 0.5; way = null; } last = [g.head.x, g.head.z]; still = 0; if (!way) return; }
        T.face(aim.x, aim.z); side = Math.max(0, side - dt);
        T.keys('KeyW', ...(run ? ['ShiftLeft'] : []), ...(side ? [stuck % 2 ? 'KeyA' : 'KeyD'] : []));
      };
      const r = await T.run(limit, { until: () => reached || g.bane !== bane || stop?.(g) });
      T.each = before; T.keys();
      return { ok: reached, t: r.t, stuck, bane: g.bane?.key, noPath: !way && !reached, head: g.head.toArray().map((v) => +v.toFixed(1)) };
    },
    // Tegnekall og trekanter fra der du står, uten å telle det som ikke synes.
    cost() { const g = T.game, i = g.renderer.info; i.reset?.(); T.dry = false; try { T.render(g.scene, g.camera); return { calls: i.render.calls, tris: i.render.triangles, points: i.render.points }; } finally { T.dry = true; } },
  };
})();
