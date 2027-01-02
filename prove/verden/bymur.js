// Det som stikker ut fra den store muren rundt ruinbyen, bare på Quest 3: sokkel, blinde buer, skråstivere, gesimser med konsoller, skyteskår, nedløpsrør og rekkverk.
// Muren selv står i theWall() i ruinby.js, og dette legges utenpå den. Alt har samme stoff som muren, så det tegnes sammen med den.
// Under tre meter stikker det høyst 65 cm ut, for dit kan du gå.
import { roll } from './ruinhus.js';

const DARK = [0.2, 0.19, 0.19];

// faces er { a, along, out, long, n }: hjørnet der siden begynner, veien langs den, veien ut, lengden og hvor mange felt den har.
// taken(x, z) er høyden på huset som står inntil der, og null om det er fritt. plain er felt som bare får gesims.
// low er det nederst, som bare trengs når du er i nærheten, og high det som synes over hustakene. shady er en side sola aldri når.
export function facade({ low: below, high: above, iron }, faces, taken) {
  for (const [f, { a, along, out, long, n, plain = [], shady = false }] of faces.entries()) {
    const wide = long / n;
    const at = (u, y, o) => [a[0] + along[0] * u + out[0] * o, y, a[1] + along[1] * u + out[1] * o];
    let pile = below;
    const quad = (points, tint) => pile.quad(...points.map((p) => at(...p)), tint, null, 0.13);
    const side = shady ? 0.3 : 1; // ellers får kantene sol gjennom muren
    const tone = (c) => [c, c * 0.97, c * 0.92];
    // En stein som står ut fra muren. lean er hvor mye lenger ut den går nederst.
    const block = (u0, u1, y0, y1, o, c, { lean = 0, under = true, top = true, roofed = false } = {}) => {
      const [up, low] = [tone(roofed ? c * 0.42 : c), tone(roofed ? c : c * 0.74)], p = o + lean;
      quad([[u0, y0, p], [u1, y0, p], [u1, y1, o], [u0, y1, o]], [low, low, up, up]);
      for (const u of [u0, u1]) quad([[u, y0, 0], [u, y0, p], [u, y1, o], [u, y1, 0]], [tone(c * 0.5 * side), low.map((v) => v * side), up.map((v) => v * side), tone(c * 0.6 * side)]);
      if (top) quad([[u0, y1, 0], [u1, y1, 0], [u1, y1, o], [u0, y1, o]], tone(c * 1.15));
      if (under) quad([[u0, y0, 0], [u1, y0, 0], [u1, y0, p], [u0, y0, p]], tone(c * 0.34));
    };
    const bar = (p, q, r, tint = [0.62, 0.42, 0.3], sides = 4) => iron.rod(at(...p), at(...q), r, tint.map((c) => c * side), sides);

    for (let i = 0; i < n; i++) {
      const s = i * 7.3 + f * 31, mid = (i + 0.5) * wide, r = (k) => roll(s + k);
      const from = Math.max(...[0.1, 0.5, 0.9].map((t) => { const [x, , z] = at(wide * (i + t), 0, 1); return taken(x, z); }), 0);
      const free = !from && !plain.includes(i);
      pile = below;

      if (!from) {
        // Sokkelen, i ujevne steiner.
        for (let u = i * wide + 0.75, k = 0; u < (i + 1) * wide - 0.8; k++) {
          const to = Math.min((i + 1) * wide - 0.75, u + 1.1 + 1.2 * r(k + 20));
          block(u + 0.03, to - 0.03, -1.6, 1.05 + 0.3 * r(k + 40), 0.2, 0.62 + 0.2 * r(k + 30), { lean: 0.28, under: false }); u = to;
        }
        // Skråstiveren utenpå ribben.
        block(i * wide - 0.95, i * wide + 0.95, -1.6, 2.6, 0.55, 0.6 + 0.12 * r(1), { lean: 0.1, under: false });
        block(i * wide - 0.8, i * wide + 0.8, 2.6, 11.6, 0.42, 0.72 + 0.12 * r(2), { lean: 0.5 });
      }
      if (free) {
        // Den blinde buen: to pilarer, en ring av kilesteiner, og mørkt innenfor.
        const [inner, outer, spring] = [Math.min(2.05, wide / 2 - 1.75), Math.min(2.9, wide / 2 - 0.95), 6.6 + 0.8 * r(3)];
        for (const e of [-1, 1]) {
          const [u0, u1] = [mid + e * inner, mid + e * outer].sort((p, q) => p - q);
          for (let y = -1.6, k = 0; y < spring - 0.1; k++) { const to = Math.min(spring, y + 1.5 + 0.8 * r(k + e * 3 + 9)); block(u0, u1, y + 0.03, to, 0.4 + 0.07 * (k % 2), 0.7 + 0.22 * r(k * 3 + e + 11), { under: k > 0 }); y = to; }
          block(u0 - 0.14, u1 + 0.14, spring - 0.12, spring + 0.3, 0.64, 0.86);
        }
        const ring = (k, rad, o) => { const t = Math.PI * (1 - k / 9); return [mid + Math.cos(t) * rad, spring + 0.3 + Math.sin(t) * rad, o]; };
        const gone = r(4) < 0.35 ? 3 + Math.floor(4 * r(5)) : -1; // noen steder har en stein falt ut
        for (let k = 0; k < 9; k++) {
          quad([[mid, spring + 0.3, 0.05], ring(k, inner + 0.05, 0.05), ring(k + 1, inner + 0.05, 0.05), ring(k + 1, inner + 0.05, 0.05)], DARK);
          if (k === gone) continue;
          const [o, c] = [k === 4 ? 0.78 : 0.48 + 0.08 * (k % 2), 0.74 + 0.22 * r(k + 50)], e = k === 4 ? 0.3 : 0;
          const [p, q, v, w] = [ring(k + 0.03, inner, o), ring(k + 0.97, inner, o), ring(k + 0.97, outer + e, o), ring(k + 0.03, outer + e, o)], back = (c) => [c[0], c[1], 0];
          quad([p, q, v, w], [tone(c * 0.8), tone(c * 0.8), tone(c), tone(c)]);
          quad([p, q, back(q), back(p)], tone(c * 0.4)); quad([w, v, back(v), back(w)], tone(c * 1.1));
          quad([p, w, back(w), back(p)], tone(c * 0.5 * side)); quad([q, v, back(v), back(q)], tone(c * 0.5 * side));
        }
        quad([[mid - inner, -1.6, 0.05], [mid + inner, -1.6, 0.05], [mid + inner, spring + 0.32, 0.05], [mid - inner, spring + 0.32, 0.05]], [[0.42, 0.4, 0.37], [0.42, 0.4, 0.37], DARK, DARK]);
        const what = r(6);
        if (what < 0.4) { // et gitter, rustet og bøyd
          for (let k = 0; k < 6; k++) { const u = mid + (k - 2.5) * inner * 0.34; bar([u, -1, 0.2], [u + 0.25 * (r(k + 60) - 0.5) * (k === 3 ? 4 : 1), spring + 0.3 + Math.sqrt(Math.max(0, inner ** 2 - (u - mid) ** 2)), 0.2], 0.05); }
          for (const y of [1.2, 3.4, 5.6]) bar([mid - inner, y, 0.22], [mid + inner, y, 0.22], 0.05);
        } else if (what < 0.75) { // murt igjen, og delvis rast ut
          for (let y = -1, k = 0; y < spring - 0.6 - 2.5 * r(7); y += 0.78, k++) for (let j = 0; j < 3; j++) if (r(k * 5 + j + 70) < 0.86) block(mid - inner + (j / 3) * inner * 2 + 0.04, mid - inner + ((j + 1) / 3) * inner * 2 - 0.04, y, y + 0.72, 0.13 + 0.14 * r(k * 3 + j), 0.42 + 0.22 * r(k + j * 7), { under: false });
        }
      }
      // Gesimsen med konsoller under, og det som er igjen av brystningen over.
      const ledge = 12.4;
      pile = above;
      if (from < ledge) {
        // Konsollene smalner nedover og blir mørke oppunder hyllen, ellers ser de ut som løse klosser.
        for (let k = 0; k < 5; k++) { const u = (i + (k + 0.5) / 5) * wide; block(u - 0.3, u + 0.3, ledge - 1.5, ledge, 1.1, 0.8, { lean: -0.95, top: false, under: false, roofed: true }); }
        quad([[i * wide, ledge - 1, 0.04], [(i + 1) * wide, ledge - 1, 0.04], [(i + 1) * wide, ledge, 0.04], [i * wide, ledge, 0.04]], [tone(0.62), tone(0.62), DARK, DARK]);
        block(i * wide, (i + 1) * wide, ledge, ledge + 0.5, 1.3, 0.9);
        for (let k = 0; k < 6; k++) if (r(k + 80) < 0.72) block((i + k / 6) * wide + 0.05, (i + (k + 1) / 6) * wide - 0.05, ledge + 0.5, ledge + 0.9 + (k % 2) * 0.55 + 0.35 * r(k + 90), 1.22, 0.72 + 0.2 * r(k + 95), { under: false });
      }
      // To høye skyteskår, og en mindre gesims høyt oppe.
      if (from < 16) for (const e of [-1, 1]) {
        const u = mid + e * wide * 0.2;
        quad([[u - 0.42, 17, 0.06], [u + 0.42, 17, 0.06], [u + 0.42, 22, 0.06], [u - 0.42, 22, 0.06]], DARK);
        for (const d of [-1, 1]) block(u + d * 0.62 - 0.2, u + d * 0.62 + 0.2, 16.8, 22.1, 0.3, 0.74 + 0.1 * r(e + d + 100), { under: false });
        block(u - 0.95, u + 0.95, 22.1, 22.7, 0.45, 0.84); block(u - 0.95, u + 0.95, 16.3, 16.8, 0.45, 0.84);
      }
      for (let k = 0; k < 4; k++) { const u = (i + (k + 0.5) / 4) * wide; block(u - 0.3, u + 0.3, 26.1, 27.5, 0.8, 0.76, { lean: -0.68, top: false, under: false, roofed: true }); }
      block(i * wide, (i + 1) * wide, 27.5, 28.1, 0.95, 0.88);
      // Nedløpsrør ved ribben og rekkverk på gesimsen.
      if (!from && r(8) < 0.6) {
        // Utenfor pilaren, og brukket av over hodehøyde.
        const u = i * wide + 1.15, o = 0.86, foot = 3 + 1.5 * r(9);
        bar([u, foot, o], [u, ledge - 0.9, o], 0.15, [0.55, 0.36, 0.26], 6); bar([u, ledge - 0.95, o], [u, ledge - 0.3, 0.1], 0.15, [0.5, 0.33, 0.24], 6);
        for (const y of [foot + 0.3, 7.6, 10.4]) { bar([u, y, o], [u, y + 0.22, o], 0.2, [0.42, 0.3, 0.24], 6); bar([u, y + 0.1, 0], [u, y + 0.1, o], 0.05, [0.42, 0.3, 0.24]); }
      }
    }
  }
}
