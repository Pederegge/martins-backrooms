// En spiller som følger ruta gjennom romskipet, se jakten.js: løper, klatrer, svinger, redder vennene, drar i spaken og holder Bo-kopiene unna til Pip er ferdig.
// Kjøres inne på siden: await ev(require('./jaktrobot.cjs')), og så T.each = (dt) => Chaser(dt). Hopper den ikke inn i jeten selv, er det T.walk som gjør resten.
module.exports = () => {
  const WIRES = [[52.7, 7.8], [47.3, 8.2], [34, 25.4], [34, 31.1]];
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
  window.Chaser = (dt) => {
    const g = T.game, f = g.quest?.flight;
    if (!f || g.quest.finale || g.trip) { T.keys(); return; }
    if (f.over) { ending(g, f, dt); return; }
    const h = g.head, { held } = g.slings, { peril, grab, fallen } = f;
    const ahead = (s) => { const d = f.dirAt(s); return { x: h.x + 3 * d.x, z: h.z + 3 * d.z }; };
    const kind = f.kindAt(f.s + 1.1) === 'opp' && !fallen ? 'opp' : f.kindAt(f.s + 0.35);
    let to = f.guide(), up = 0, keys = ['KeyW', 'ShiftLeft'];
    if (kind === 'gang' && f.kindAt(f.s - 0.7) === 'opp') keys.push('KeyV');
    if (peril?.state === 'holder') { to = peril.at; keys = off(h, to) < 1.3 ? [] : ['KeyW']; if (h.distanceTo(to) < 2) press('KeyQ'); up = Math.atan2(to.y - h.y, off(h, to)); }
    else if (grab?.state === 'holder' && !f.high) { to = grab.guard; keys = off(h, to) < 1.6 ? [] : ['KeyW']; if (off(h, to) < 1.9) press('KeyQ'); }
    else if (fallen) {
      if (fallen.y && off(h, fallen) < (fallen.x > 50 ? 0.7 : 1.2)) { to = fallen.z === 8 ? { x: fallen.x + (fallen.x < 50 ? -3 : 3), z: 8 } : { x: 34, z: 15 }; keys = ['KeyW', 'KeyV']; up = 0.4; }
    } else if (!held && f.feet > 1.5 && f.feet < 3.15 && g.climbable && kind === 'luft' && (Math.abs(h.x - 55.3) < 0.9 || Math.abs(h.x - 44.7) < 0.9)) { to = { x: h.x + (h.x > 50 ? 3 : -3), z: 8 }; keys = ['KeyW', 'KeyV']; up = 0.4; }
    else if (held) { const v = held.speed.x * g.forward.x + held.speed.z * g.forward.z; if (!(v > 1.5 && held.speed.y > 0.6)) keys.push('KeyV'); up = 0.1; } // slipper på vei opp
    else if (kind === 'opp') { to = ahead(f.kindAt(f.s + 0.5) === 'opp' ? f.s + 0.5 : f.s + 1.1); keys = ['KeyW', 'KeyV']; up = 0.4; }
    else if (kind === 'luft') { to = ahead(f.s + 0.5); const d = f.dirAt(f.s + 0.5); if (f.feet < 3 || WIRES.some((w) => { const a = (w[0] - h.x) * d.x + (w[1] - h.z) * d.z; return a > -1 && a < 3.5; })) keys.push('KeyV'); up = 0.1; }
    // Står den fast, går den litt til siden. Ingen spiller løper inn i den samme kassa i ti sekunder.
    const s = f.s + h.x + h.z;
    T.stuck = Math.abs(s - (T.was ?? 0)) < 0.02 && keys.length ? (T.stuck ?? 0) + dt : 0;
    T.was = s;
    if (T.stuck > 1.2 && !held && !peril) { keys = [Math.floor(T.t) % 2 ? 'KeyA' : 'KeyD', 'KeyW']; if (T.stuck > 2) T.stuck = 0; }
    aim(g, to, up);
    T.keys(...keys);
  };
};
