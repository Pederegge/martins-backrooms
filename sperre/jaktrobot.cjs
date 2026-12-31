// En spiller som følger ruta gjennom romskipet, se jakten.js: løper, klatrer, spretter, svinger, slåss, redder vennene, drar i spaken og holder Bo-kopiene unna til Pip er ferdig.
// Kjøres inne på siden: await ev(require('./jaktrobot.cjs')), og så T.each = (dt) => Chaser(dt). Hopper den ikke inn i jeten selv, er det T.walk som gjør resten.
module.exports = () => {
  const press = (code) => dispatchEvent(new KeyboardEvent('keydown', { code }));
  let rest = 0;
  const aim = (g, to, up = 0) => { const h = g.head; g.camera.rotation.set(up, Math.atan2(-(to.x - h.x), -(to.z - h.z)) - g.body.rotation.y, 0); };
  const off = (h, o) => Math.hypot(o.x - h.x, o.z - h.z);
  // Etter kontrollrommet: spaken, hangaren og kampen.
  const ending = (g, f, dt) => {
    const { clones: c, studio: st } = g.quest;
    const h = g.head, lead = f.guide(), lever = !st.power && lead.x > 10 && lead.x < 10.9;
    if (lever && off(h, lead) < 1.3) { aim(g, lead); T.keys(); press('KeyE'); T.keys('Space'); return; }
    if (st.power && h.x > 9.5 && !c.done) { aim(g, h.x > 13 || Math.abs(h.z - 46) > 1.5 ? { x: 12, z: 46 } : { x: 8, z: 46 }); T.keys('KeyW', 'ShiftLeft'); return; }
    if (c.on) {
      const near = c.crew.filter((q) => !['borte', 'nede', 'mot pip', 'strøm', 'faller'].includes(q.state)).sort((a, b) => off(h, a.ape) - off(h, b.ape))[0];
      if (!near) { T.keys(); return; }
      const far = off(h, near.ape);
      aim(g, near.ape);
      T.keys(...(near.state === 'løfter' && far < 2.4 ? ['KeyS'] : far > 1.5 ? ['KeyW'] : []));
      if (far < 2.3 && (rest -= dt) <= 0) { rest = 0.6; c.wound(near, 1.6); }
      return;
    }
    aim(g, lead);
    T.keys('KeyW', 'ShiftLeft');
  };
  // Laserne som ruller mot deg på båndene, og pressene som slår.
  const down = (o, t) => { const k = (((t / o.seconds + o.phase) % 1) + 1) % 1; return k > 0.6 && k < 0.92; };
  const PRESSES = [[51.4, 2.9, 0], [47.6, 2.9, 0.45], [37.8, 2.6, 0.2]].map(([x, seconds, phase]) => ({ x, seconds, phase }));
  const belt = (h, r) => {
    const keys = [];
    const next = PRESSES.find((o) => h.x > o.x - 0.9 && h.x < o.x + 2.6);
    const wait = next && h.x > next.x + 0.95 && [0.15, 0.35, 0.55, 0.75, 0.95].some((t) => down(next, r.time + t + (h.x - next.x - 0.9) / 3.5));
    if (!wait) keys.push('KeyW', 'ShiftLeft'); else if (h.x < next.x + 1.3) keys.push('KeyS');
    if (r.beams.some((b) => b.rolls && b.on > 0.2 && Math.abs(b.from.y - r.feet) < 1.2 && h.x - b.from.x > -0.1 && h.x - b.from.x < (wait ? 0.75 : 1.5))) keys.push('KeyV');
    return keys;
  };
  window.Chaser = (dt) => {
    const g = T.game, f = g.quest?.flight;
    if (!f || g.quest.finale || g.trip) { T.keys(); return; }
    if (f.over) { ending(g, f, dt); return; }
    const h = g.head, { held } = g.slings, { peril, rush: r, brawls } = f;
    rest -= dt;
    const ahead = (s) => { const d = f.dirAt(s); return { x: h.x + 3 * d.x, z: h.z + 3 * d.z }; };
    const bite = () => { if (rest <= 0) { rest = 0.4; press('KeyQ'); } };
    const kind = f.kindAt(f.s + 1.1) === 'opp' ? 'opp' : f.kindAt(f.s + 0.35);
    let to = f.guide(), up = 0, keys = ['KeyW', 'ShiftLeft'];
    const foe = brawls.on && brawls.crew.filter((c) => c.state !== 'nede' && c.state !== 'borte').sort((a, b) => off(h, a) - off(h, b))[0];
    const disc = r.on;
    // Neste stempel på veien, når det er like høyt som du står.
    const spring = !disc && r.springs.find((o) => Math.abs(o.top - r.feet) < 1.3 && off(h, o) < 5.5 && f.whereIs(o) > f.s - 1.2);
    if (held) { const v = held.speed.x * g.forward.x + held.speed.z * g.forward.z; to = ahead(f.s + 0.5); if (!(v > 1.5 && held.speed.y > 0.6)) keys.push('KeyV'); up = 0.1; } // slipper på vei opp
    else if (r.flight) keys = [];
    else if (peril?.state === 'holder') { to = peril.at; keys = off(h, to) < 1.3 ? [] : ['KeyW']; if (h.distanceTo(to) < 2) bite(); up = Math.atan2(to.y - h.y, off(h, to)); }
    else if (foe) { to = foe.position; keys = off(h, to) < 1.4 ? [] : ['KeyW']; if (h.distanceTo(to) < 1.9) bite(); }
    else if (disc) keys = r.clear(disc) || r.load > 0 ? ['KeyW'] : [];
    else if (spring && kind !== 'opp' && kind !== 'luft' && !(h.z > 52.6 && h.x > 44.9)) { to = spring; keys = ['KeyW']; }
    else if (h.z > 52.6 && h.x < 54.6 && h.x > 34.2 && r.feet > 4) { to = { x: h.x - 3, z: 54.3 }; keys = belt(h, r); }
    else if (kind === 'opp') { to = ahead(f.kindAt(f.s + 0.5) === 'opp' ? f.s + 0.5 : f.s + 1.1); keys = ['KeyW', 'KeyV']; up = 0.4; }
    else if (kind === 'luft') { to = ahead(f.s + 0.5); keys.push('KeyV'); up = 0.1; }
    else if (f.kindAt(f.s - 0.7) === 'opp') keys.push('KeyV');
    // Står den fast, går den litt til siden.
    const s = f.s + h.x + h.z;
    T.stuck = Math.abs(s - (T.was ?? 0)) < 0.02 && keys.length ? (T.stuck ?? 0) + dt : 0;
    T.was = s;
    if (T.stuck > 1.2 && !held && !peril && !foe && !disc) { keys = [Math.floor(T.t) % 2 ? 'KeyA' : 'KeyD', 'KeyW']; if (T.stuck > 2) T.stuck = 0; }
    aim(g, to, up);
    T.keys(...keys);
  };
};
