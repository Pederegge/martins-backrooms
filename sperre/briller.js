// En simulert Quest 3. T.vr.move({ head, L, R }) setter hode og hender i stua (meter), og T.vr.press('R', 'trigger', 1) trykker.
(() => {
  const queue = new Map(); let n = 1; const raf = window.requestAnimationFrame.bind(window);
  T.vr = {
    frame(now) { const all = [...queue.values()]; queue.clear(); for (const f of all) f(now); },
  };
  window.requestAnimationFrame = (f) => { if (!T.loop) return raf(f); queue.set(++n, f); return n; };
  window.cancelAnimationFrame = (i) => { queue.delete(i); };
  const I = window.IWER; const d = T.vr.device = new I.XRDevice(I.metaQuest3);
  d.installRuntime({ forceInstall: true });
  d.position.set(0, 1.6, 0); d.ipd = 0.063;
  const put = (o, [x, y, z]) => o.position.set(x, y, z);
  T.vr.move = ({ head, L, R }) => { if (head) put(d, head); if (L) put(d.controllers.left, L); if (R) put(d.controllers.right, R); };
  T.vr.move({ L: [-0.25, 1.1, -0.35], R: [0.25, 1.1, -0.35] });
  // Vrir hodet. yaw og pitch i radianer.
  T.vr.look = (yaw, pitch = 0) => { const [a, b, c, e] = [Math.cos(yaw / 2), Math.sin(yaw / 2), Math.cos(pitch / 2), Math.sin(pitch / 2)]; d.quaternion.set(a * e, b * c, -b * e, a * c); };
  T.vr.press = (side, button, v = 1) => d.controllers[side === 'L' ? 'left' : 'right'].updateButtonValue(button, v); // trigger, squeeze, a-button, b-button, x-button, y-button, thumbstick
  T.vr.stick = (side, x, y) => d.controllers[side === 'L' ? 'left' : 'right'].updateAxes('thumbstick', x, y);
  // Tar tak i gulvet med hendene annenhver gang og drar, slik man går i spillet. amount er hvor langt hvert tak er.
  T.vr.crawl = (on = true, { amount = 0.7, beat = 0.55, low = 0.35 } = {}) => {
    if (!on) { T.vr.crawling = null; return; }
    let t = 0;
    T.vr.crawling = (dt) => { t += dt; const h = d.position; for (const [side, off] of [['L', 0], ['R', 0.5]]) { const p = ((t / beat / 2) + off) % 1; const down = p < 0.5; const k = down ? p * 2 : 2 - p * 2; T.vr.move({ [side]: [h.x + (side === 'L' ? -0.25 : 0.25), down ? low : low + 0.5 * Math.sin(Math.PI * (1 - k)) + 0.1, h.z - 0.55 + amount * k] }); } };
  };
})();
