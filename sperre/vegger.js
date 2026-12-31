// Kjører inne i siden. Sammenligner det som er tegnet med det du kolliderer med, uten å tegne noe.
// V.gather() leser alle trekantene i det som står fast. V.map() går over alt man kan stå på, V.roam() spiller på måfå langs kantene.
(() => {
  const CELL = 0.5, EYES = 0.75, FAR = 100003, OFF = 0.013; // OFF: midt på streken til en vegg er det ingen vei ut, og der står ingen
  const V = window.V = {};
  // Alt som rører på seg selv, eller hører til deg, er ikke en del av stedet.
  const living = (g) => new Set([g.body, g.camera, g.mate?.group, g.note, g.words, g.veil, g.mist?.mesh, g.passage?.mesh, g.me?.root, g.quest?.friends?.group, ...(g.quest?.items ?? []).flatMap((i) => [i.group, i.mesh, i.model, i.root, i.object])].filter((o) => o?.isObject3D));
  const called = (o) => { const out = []; for (let p = o; p && out.length < 4; p = p.parent) if (p.name) out.push(p.name); return out.join('<') || o.material?.name || o.material?.type || '?'; };
  // Hvor tett er dette? 2: en vegg eller en ting. 1: blader, gitter og annet med hull i. 0: lys, tåke og glass.
  const kind = (m) => {
    if (!m || m.visible === false || m.colorWrite === false) return 0;
    if (m.blending === 2 || (m.transparent && (m.opacity < 0.5 || m.depthWrite === false))) return 0;
    if (m.alphaTest > 0 || m.transparent || m.alphaToCoverage) return 1;
    return /discard/.test(m.fragmentShader ?? '') ? 1 : 2;
  };
  V.gather = () => {
    const g = window.T.game, skip = living(g), list = [], away = new Set(), odd = new Map();
    const names = [], kinds = [], what = []; let tris = new Float32Array(9e6), many9 = 0;
    // Bare det som er innenfor banen, for utsikten rundt er det ingen som går i.
    const [W, H] = [(g.bane.wide ?? 32) * 2 + 1, (g.bane.long ?? 32) * 2 + 1];
    g.scene.updateMatrixWorld(true);
    const M = g.scene.matrixWorld.constructor, P = g.head.constructor;
    const walk = (o, seen) => {
      if (skip.has(o)) return;
      seen = seen && o.visible;
      if (o.isMesh && !o.isSkinnedMesh && o.geometry?.attributes.position) { list.push(o); if (!seen) away.add(o); }
      for (const c of o.children) walk(c, seen);
    };
    walk(g.scene, true);
    const p = new P(), m = new M(), one = new M();
    for (const o of list) {
      const geo = o.geometry, pos = geo.attributes.position, idx = geo.index, mats = Array.isArray(o.material) ? o.material : [o.material];
      if (geo.isInstancedBufferGeometry) { const n = called(o); odd.set(n, (odd.get(n) ?? 0) + 1); continue; }
      const parts = geo.groups.length && mats.length > 1 ? geo.groups.map((q) => [q.start, q.count, mats[q.materialIndex]]) : [[0, Infinity, mats[0]]];
      const total = idx ? idx.count : pos.count, [from, many] = [geo.drawRange.start, geo.drawRange.count];
      const id = names.length; names.push(called(o));
      const times = o.isInstancedMesh ? o.count : 1, w = new Float32Array(pos.count * 3);
      if (times > 400 && parts.every(([, , m]) => kind(m) < 2)) continue; // gress og løv
      for (let t = 0; t < times; t++) {
        if (o.isInstancedMesh) { o.getMatrixAt(t, one); m.multiplyMatrices(o.matrixWorld, one); } else m.copy(o.matrixWorld);
        for (let i = 0; i < pos.count; i++) { p.fromBufferAttribute(pos, i).applyMatrix4(m); w[3 * i] = p.x; w[3 * i + 1] = p.y; w[3 * i + 2] = p.z; }
        for (const [start, count, mat] of parts) {
          let k = kind(mat); if (!k) continue; if (away.has(o)) k = 0.5; // det som er gjemt nå, kan bli tegnet når du kommer nærmere
          for (let i = Math.max(start, from); i + 2 < Math.min(start + count, total, from + many); i += 3) {
            const a = [0, 1, 2].map((n) => 3 * (idx ? idx.getX(i + n) : i + n));
            const [x0, x1, x2, z0, z1, z2] = [w[a[0]], w[a[1]], w[a[2]], w[a[0] + 2], w[a[1] + 2], w[a[2] + 2]];
            if ((x0 < -1 && x1 < -1 && x2 < -1) || (z0 < -1 && z1 < -1 && z2 < -1) || (x0 > W && x1 > W && x2 > W) || (z0 > H && z1 > H && z2 > H)) continue;
            if (many9 + 9 > tris.length) { const more = new Float32Array(tris.length * 2); more.set(tris); tris = more; }
            for (const q of a) { tris[many9++] = w[q]; tris[many9++] = w[q + 1]; tris[many9++] = w[q + 2]; }
            what.push(id); kinds.push(k);
          }
        }
      }
    }
    // Ruter på en halv meter, så hver stråle bare møter det som er nær.
    const grid = new Map(), T3 = tris; let wide = [];
    for (let i = 0; i < what.length; i++) {
      const q = 9 * i, x0 = Math.floor(Math.min(T3[q], T3[q + 3], T3[q + 6]) / CELL), x1 = Math.floor(Math.max(T3[q], T3[q + 3], T3[q + 6]) / CELL), z0 = Math.floor(Math.min(T3[q + 2], T3[q + 5], T3[q + 8]) / CELL), z1 = Math.floor(Math.max(T3[q + 2], T3[q + 5], T3[q + 8]) / CELL);
      if (!Number.isFinite(x0 + x1 + z0 + z1)) continue;
      if ((x1 - x0 + 1) * (z1 - z0 + 1) > 4000) { wide.push(i); continue; }
      for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) { const k = x * FAR + z; const l = grid.get(k); if (l) l.push(i); else grid.set(k, [i]); }
    }
    Object.assign(V, { grid, wide, tri: T3, what, kinds, names, odd: [...odd], list });
    return { tris: what.length, meshes: names.length, odd: V.odd };
  };
  const NONE = [];
  // Første treff fra a mot retning d (lengde far). least er hvor tett det må være. Svarer [avstand, trekant, normalens y] eller null.
  const cast = V.cast = (ax, ay, az, dx, dy, dz, far, least = 2) => {
    let best = far, hit = -1, ny = 0, back = false;
    const tri = V.tri;
    const test = (i) => {
      if (V.kinds[i] < least) return;
      const q = 9 * i, e1x = tri[q + 3] - tri[q], e1y = tri[q + 4] - tri[q + 1], e1z = tri[q + 5] - tri[q + 2], e2x = tri[q + 6] - tri[q], e2y = tri[q + 7] - tri[q + 1], e2z = tri[q + 8] - tri[q + 2];
      const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz;
      if (Math.abs(det) < 1e-9) return;
      const tx = ax - tri[q], ty = ay - tri[q + 1], tz = az - tri[q + 2], u = (tx * px + ty * py + tz * pz) / det; if (u < -1e-4 || u > 1.0001) return;
      const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (dx * qx + dy * qy + dz * qz) / det; if (v < -1e-4 || u + v > 1.0001) return;
      const t = (e2x * qx + e2y * qy + e2z * qz) / det;
      if (t >= 0 && t < best) { best = t; hit = i; back = det < 0; const nx = e1y * e2z - e1z * e2y, n2 = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x; ny = Math.abs(n2) / (Math.hypot(nx, n2, nz) || 1); }
    };
    const bx = ax + dx * far, bz = az + dz * far;
    for (let x = Math.floor(Math.min(ax, bx) / CELL); x <= Math.floor(Math.max(ax, bx) / CELL); x++) for (let z = Math.floor(Math.min(az, bz) / CELL); z <= Math.floor(Math.max(az, bz) / CELL); z++) for (const i of V.grid.get(x * FAR + z) ?? NONE) test(i);
    for (const i of V.wide) test(i);
    return hit < 0 ? null : [best, hit, ny, back];
  };
  // Er dette punktet inne i en ting? Da ser man baksiden av den nesten uansett hvor man ser. Svarer navnet på tingen, eller null.
  const AROUND = []; for (let i = 0; i < 14; i++) { const y = 1 - (2 * i + 1) / 14, r = Math.sqrt(1 - y * y), a = i * 2.39996 + 0.3; AROUND.push([r * Math.cos(a), y, r * Math.sin(a)]); }
  const inside = V.inside = (x, y, z) => {
    let backs = 0, fronts = 0, name = null;
    for (const [dx, dy, dz] of AROUND) {
      const hit = cast(x, y, z, dx, dy, dz, 4, 2);
      if (hit?.[3]) { backs++; name = [V.names[V.what[hit[1]]], hit[1]]; } else if (++fronts > 2) return null;
    }
    return backs >= 12 ? name : null;
  };
  const nameOf = (hit) => V.names[V.what[hit[1]]];
  // Delen denne trekanten hører til: alt som henger sammen med den. Svarer { x0, x1, y0, y1, z0, z1, round }, der round er radien når den er rund sett ovenfra.
  let owner = null;
  V.piece = (i) => {
    const { tri, what } = V, at = (q) => `${what[Math.floor(q / 9)]}:${Math.round(tri[q] * 500)},${Math.round(tri[q + 1] * 500)},${Math.round(tri[q + 2] * 500)}`;
    if (owner?.tri !== tri) { owner = { tri, of: new Map() }; for (let n = 0; n < what.length; n++) for (const o of [0, 3, 6]) { const k = at(9 * n + o), l = owner.of.get(k); if (l) l.push(n); else owner.of.set(k, [n]); } }
    const seen = new Set([i]), queue = [i], pts = [], out = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9, z0: 1e9, z1: -1e9 };
    for (let n = 0; n < queue.length && n < 30000; n++) for (const o of [0, 3, 6]) {
      const q = 9 * queue[n] + o, [x, y, z] = [tri[q], tri[q + 1], tri[q + 2]]; pts.push([x, z]);
      out.x0 = Math.min(out.x0, x); out.x1 = Math.max(out.x1, x); out.y0 = Math.min(out.y0, y); out.y1 = Math.max(out.y1, y); out.z0 = Math.min(out.z0, z); out.z1 = Math.max(out.z1, z);
      for (const k of owner.of.get(at(q))) if (!seen.has(k)) { seen.add(k); queue.push(k); }
    }
    const [cx, cz, r] = [(out.x0 + out.x1) / 2, (out.z0 + out.z1) / 2, (out.x1 - out.x0 + out.z1 - out.z0) / 4], far = Math.max(...pts.map(([x, z]) => Math.hypot(x - cx, z - cz)));
    out.round = far < r * 1.12 ? +far.toFixed(2) : 0;
    return out;
  };
  // Setter deg et sted uten å spille, og spør spillet om det samme som når du går.
  const stand = (g, x, low, z) => { g.head.set(x, low + EYES, z); g.body.position.y = low; g.low = low; g.bane.gather?.(x, z, low + EYES); }; // i jungelen regnes bare stammene nær deg med
  const keep = (g) => { const was = { head: g.head.clone(), body: g.body.position.clone(), low: g.low, safe: g.lastSafe }; return () => { g.head.copy(was.head); g.body.position.copy(was.body); g.low = was.low; g.lastSafe = was.safe; }; };
  // Et punkt oppå hver ting det går an å stå på.
  V.raised = (b) => [
    ...(b.pieces ?? []).filter((p) => !p.gone && !p.moves).flatMap((p) => { const [w, d] = [p.x1 - p.x0, p.z1 - p.z0], [n, m] = [Math.max(1, Math.round(w / 3)), Math.max(1, Math.round(d / 3))], out = []; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const [x, z] = [p.x0 + w * (i + 0.5) / n, p.z0 + d * (j + 0.5) / m], t = p.along === 'x' ? (x - p.x0) / w : (z - p.z0) / d; out.push([x, p.h0 + (p.h1 - p.h0) * t, z]); } return out; }),
    ...(b.houses?.floors ?? []).map((f) => { const [x, z] = [(f.x0 + f.x1) / 2, (f.z0 + f.z1) / 2]; return [x, f.at(x, z), z]; }),
    ...(b.trunks ?? []).filter((t) => t.stand).map((t) => [t.x, t.top, t.z]),
  ];
  // step er rutene i meter. seeds er flere steder å begynne, ellers prøves alle ruter som ikke ble nådd, hver for seg.
  V.map = ({ step = 0.2, most = 400000, all = true, raised = true } = {}) => {
    const g = window.T.game, b = g.bane, back = keep(g), seen = new Map(), out = { through: [], ghost: [], floor: [], sunk: [], drop: [], parts: [], inside: [], roof: [] };
    const key = (i, j, l) => (i * 4096 + j) * 256 + (Math.round(l / 0.6) & 255);
    let nodes = 0, part = 0; const at = b.start(), bottom = g.low - 7;
    // Hemmelige vegger skal du gå gjennom.
    const secret = (x, z, a, c) => { const [i, j, m, n] = [x, z, a, c].map((v) => Math.floor(v / 2)); return i !== m ? b.edge(true, Math.max(i, m), j) === 2 : j !== n && b.edge(false, i, Math.max(j, n)) === 2; };
    const heights = [0.75, 0.6, 0.45, 0.3, 0.95];
    const flood = (sx, slow, sz) => {
      const queue = [[Math.round(sx / step), Math.round(sz / step), slow]]; let size = 0;
      seen.set(key(queue[0][0], queue[0][1], slow), part);
      for (let n = 0; n < queue.length && nodes < most; n++) {
        const [i, j, low] = queue[n], x = i * step + OFF, z = j * step + OFF; nodes++; size++;
        const wet = b.waterAt(Math.floor(x / 2), Math.floor(z / 2));
        // Gulvet under deg.
        const deep = wet > 1 || b.holeAt?.(Math.floor(x / 2), Math.floor(z / 2));
        if (!deep) {
          const hit = cast(x + 0.013, low + 0.6, z + 0.017, 0, -1, 0, 6, 2) ?? cast(x + 0.013, low + 0.6, z + 0.017, 0, -1, 0, 6, 0.4);
          if (!hit) out.floor.push([x, low, z, part, 9, '-']);
          else { const over = hit[0] - 0.6; if (over > 0.22) out.floor.push([x, low, z, part, over, nameOf(hit)]); else if (over < -0.2) out.sunk.push([x, low, z, part, -over, nameOf(hit)]); }
        }
        { stand(g, x, low, z); const roof = b.headroomAt?.(x, z) ?? Infinity, hit = roof - low < 9 || b.climb ? cast(x + 0.013, low + EYES, z + 0.017, 0, 1, 0, 4, 2) : null; if (hit && hit[2] > 0.5 && roof > low + EYES + hit[0] + 0.3 && !b.solidAt?.(x, low + EYES + hit[0] + 0.15, z)) out.roof.push([x, low, z, part, +(low + EYES + hit[0]).toFixed(2), nameOf(hit), hit[1]]); }
        const thing = inside(x, low + EYES, z); if (thing) out.inside.push([x, low, z, part, 0, thing[0], thing[1]]);
        for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const [a, c] = [i + di, j + dj], [ax, az] = [a * step + OFF, c * step + OFF];
          stand(g, x, low, z); g.lastSafe = { x, z };
          const p = g.collide(ax, az), ok = b.isInside(ax, az) && Math.hypot(p.x - ax, p.z - az) < 0.03;
          if (!ok) {
            // Her stopper du. Er det noe å se?
            let found = false;
            for (const h of [0.15, 0.4, 0.75, 1.1]) { for (const t of [0, -0.5, 0.5]) { const [vx, vz] = [di * Math.cos(t) - dj * Math.sin(t), di * Math.sin(t) + dj * Math.cos(t)]; if (cast(x, low + h, z, vx, 0, vz, 0.28 + 0.1 + step + 0.3, 0.4)) { found = true; break; } } if (found) break; }
            if (!found) out.ghost.push([x, low, z, part, di, dj]);
            continue;
          }
          stand(g, ax, low, az);
          const next = g.baseAt(ax, az), up = next - low;
          if (next < bottom) continue; // ned i dypet, der du faller og begynner på nytt
          if (up > 0.6) out.drop.push([x, low, z, part, up, 'opp']);
          // Går du gjennom noe her? eye er sant når det er i høyde med øynene, og tall er hvor mange av høydene det dekker.
          let first = null, tall = 0, eye = false;
          if (!secret(x, z, ax, az)) for (const h of heights) { const hit = cast(x, Math.max(low, next) + h, z, di, 0, dj, step, 2); if (hit && hit[2] < 0.8) { tall++; if (h === 0.75) eye = true; first ??= [hit, h]; } }
          if (first) { const [hit, h] = first; out.through.push([x + di * hit[0], Math.max(low, next) + h, z + dj * hit[0], part, eye ? 1 : 0, nameOf(hit), di, dj, tall, Math.max(low, next), hit[1]]); }
          if (next < low - 0.5) { // du faller ned langs kanten, og dyttes ut fra den på veien
            stand(g, ax, next, az); const q = g.collide(ax, az); if (Math.hypot(q.x - ax, q.z - az) > 0.03) { const [m, n2] = [Math.round(q.x / step), Math.round(q.z / step)], [mx, mz] = [m * step + OFF, n2 * step + OFF]; stand(g, mx, next, mz); const e = g.collide(mx, mz); if (Math.hypot(e.x - mx, e.z - mz) > 0.03 || Math.abs(g.baseAt(mx, mz) - next) > 0.3 || !b.isInside(mx, mz)) continue; const k = key(m, n2, next); if (!seen.has(k)) { seen.set(k, part); queue.push([m, n2, next]); } continue; }
          }
          const k = key(a, c, next); if (!seen.has(k)) { seen.set(k, part); queue.push([a, c, next]); }
        }
      }
      out.parts.push([part, size * step * step, sx, slow, sz]); part++;
    };
    { const [x, z] = [(at.x + 0.5) * 2, (at.y + 0.5) * 2]; stand(g, g.head.x, g.low, g.head.z); flood(g.head.x, g.low, g.head.z); void x; void z; }
    if (all) {
      const [w, h] = [b.wide ?? 32, b.long ?? 32], been = new Set([...seen.keys()].map((k) => { const q = Math.floor(k / 256); return `${Math.floor(Math.floor(q / 4096) * step / 2)},${Math.floor((q % 4096) * step / 2)}`; }));
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (!b.floorAt(x, y) || been.has(`${x},${y}`)) continue;
        const [px, pz] = [(x + 0.5) * 2, (y + 0.5) * 2]; stand(g, px, 0, pz); g.lastSafe = { x: px, z: pz };
        const p = g.collide(px, pz); if (Math.hypot(p.x - px, p.z - pz) > 0.03) continue;
        const low = g.baseAt(px, pz); if (low < bottom || b.solidAt?.(px, low + 0.5, pz)) continue; const from = seen.size; flood(px, low, pz);
        if (seen.size > from) for (const k of [...seen.keys()].slice(from)) { const q = Math.floor(k / 256); been.add(`${Math.floor(Math.floor(q / 4096) * step / 2)},${Math.floor((q % 4096) * step / 2)}`); }
      }
    }
    // Alt man kan hoppe eller klatre opp på: hyller, dekk, tak og etasjer.
    if (raised) for (const [px, h, pz] of V.raised(b)) {
      if (!b.isInside(px, pz) || seen.has(key(Math.round(px / step), Math.round(pz / step), h))) continue;
      stand(g, px, h, pz); g.lastSafe = { x: px, z: pz };
      const p = g.collide(px, pz); if (Math.hypot(p.x - px, p.z - pz) > 0.03 || Math.abs(g.baseAt(px, pz) - h) > 0.05 || b.solidAt?.(px, h + 0.5, pz)) continue;
      flood(px, h, pz);
    }
    back(); out.nodes = nodes; V.seen = seen; V.step = step;
    return out;
  };
  // Ting du skal finne, som står inne i en vegg: [hva, x, y, z, hvor nær veggen er, navnet på den].
  V.stuck = (near = 0.22) => {
    const out = [];
    for (const i of window.T.game.quest?.items ?? []) {
      if (i.taken || i.on) continue; // on: den henger i beltet på en vakt, og flytter på seg
      const { x, y, z } = i.home, thing = inside(x, y, z); let best = null;
      for (let k = 0; k < 16; k++) { const a = (k * Math.PI) / 8, hit = cast(x, y, z, Math.cos(a), 0, Math.sin(a), near, 1); if (hit && !(hit[0] > (best?.[0] ?? 9))) best = hit; }
      if (thing || best) out.push([`${i.kind} ${i.id ?? ''}`, x, y, z, best ? +best[0].toFixed(2) : 0, thing?.[0] ?? nameOf(best)]);
    }
    return out;
  };
  // Flater som ligger oppå hverandre og flimrer. gap i meter.
  V.flicker = ({ gap = 0.004, least = 0.05 } = {}) => {
    const { tri, kinds, what } = V, planes = new Map(), out = new Map();
    const n3 = (q) => { const a = [tri[q + 3] - tri[q], tri[q + 4] - tri[q + 1], tri[q + 5] - tri[q + 2]], b = [tri[q + 6] - tri[q], tri[q + 7] - tri[q + 1], tri[q + 8] - tri[q + 2]], n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = Math.hypot(...n); return l < 1e-7 ? null : [...n.map((v) => v / l), l / 2]; };
    for (let i = 0; i < what.length; i++) {
      if (kinds[i] < 2) continue; const q = 9 * i, n = n3(q); if (!n || n[3] < 0.01) continue;
      const d = n[0] * tri[q] + n[1] * tri[q + 1] + n[2] * tri[q + 2], k = `${n.slice(0, 3).map((v) => Math.round(v * 50)).join()},${Math.round(d / 0.02)}`;
      const l = planes.get(k); const it = [i, n, d]; if (l) l.push(it); else planes.set(k, [it]);
    }
    const inTri = (q, p) => { const s = [0, 3, 6].map((o) => [tri[q + o], tri[q + o + 1], tri[q + o + 2]]); const [a, b, c] = s, v0 = c.map((v, k) => v - a[k]), v1 = b.map((v, k) => v - a[k]), v2 = p.map((v, k) => v - a[k]), dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2], d00 = dot(v0, v0), d01 = dot(v0, v1), d02 = dot(v0, v2), d11 = dot(v1, v1), d12 = dot(v1, v2), D = d00 * d11 - d01 * d01; if (Math.abs(D) < 1e-12) return false; const u = (d11 * d02 - d01 * d12) / D, v = (d00 * d12 - d01 * d02) / D; return u > 0.02 && v > 0.02 && u + v < 0.98; };
    let work = 0;
    for (const l of planes.values()) {
      if (l.length < 2 || l.length > 4000) continue;
      for (let a = 0; a < l.length; a++) for (let c = 0; c < l.length; c++) {
        if (a === c || what[l[a][0]] === what[l[c][0]] || Math.abs(l[a][2] - l[c][2]) > gap || l[a][1][3] > l[c][1][3] || ++work > 3e7) continue;
        const q = 9 * l[a][0], mid = [0, 1, 2].map((k) => (tri[q + k] + tri[q + 3 + k] + tri[q + 6 + k]) / 3);
        if (!inTri(9 * l[c][0], mid)) continue;
        const k = [V.names[what[l[a][0]]], V.names[what[l[c][0]]]].sort().join(' | '), o = out.get(k) ?? { area: 0, at: mid, n: l[a][1].slice(0, 3) }; o.area += l[a][1][3]; out.set(k, o);
      }
    }
    return [...out].filter(([, o]) => o.area > least).map(([k, o]) => [k, +o.area.toFixed(2), o.at.map((v) => +v.toFixed(2)), o.n.map((v) => +v.toFixed(2))]).sort((a, b) => b[1] - a[1]);
  };
  // Spiller på ekte med tastene langs kantene, og melder fra når du går gjennom noe tegnet, kastes, eller synker under gulvet du ser.
  V.roam = async (seconds, { dt = 1 / 30, jump = 0.15, climb = false, seed = 1, each } = {}) => {
    const T = window.T, g = T.game, out = { through: [], thrown: [], under: [], buried: [], stuck: [], out: [], inside: [], over: [], far: 0, t: 0 }; let r = seed * 7919;
    const rnd = () => { r = (r * 16807 + 11) % 2147483647; return r / 2147483647; };
    let last = null, way = rnd() * 6.28, left = 0, still = 0, hold = 0, tried = 0; const map = g.bane, from = T.t, before = T.each;
    const quiet = () => g.trip || g.scare || g.stuck || g.light || g.homing || g.slings?.hanging || g.seated || g.travelling || g.readying;
    T.each = (d) => {
      before?.(d); each?.(d);
      if (quiet()) { last = null; T.keys(); return; }
      left -= d; hold -= d;
      if (left < 0) { way += (rnd() - 0.5) * 2.6; left = 0.6 + rnd() * 2.5; if (climb ? rnd() < 0.7 : rnd() < jump) hold = climb ? 0.2 + rnd() * 3 : 0.35; }
      if (T.vr) { // i brillene går du med stikka, og lener deg fram og tilbake i stua samtidig
        const lean = 0.3 * Math.sin(T.t * 2.1), side = 0.2 * Math.sin(T.t * 1.3), turn = way + Math.PI - g.body.rotation.y;
        T.vr.look(turn); T.vr.move({ head: [side, 1.6 + 0.25 * Math.min(0, Math.sin(T.t * 0.7)), -lean], L: [side - 0.25, 1.1, -0.35 - lean], R: [side + 0.25, 1.1, -0.35 - lean] });
        T.vr.stick('L', 0, -1); T.vr.press('R', 'b-button', hold > 0 ? 1 : 0);
      } else { T.face(g.head.x + Math.sin(way), g.head.z + Math.cos(way)); T.keys('KeyW', 'ShiftLeft', ...(hold > 0 ? ['KeyV'] : [])); }
      const now = [g.head.x, g.head.y, g.head.z];
      if (last) {
        const [dx, dy, dz] = now.map((v, k) => v - last[k]), far = Math.hypot(dx, dz);
        out.far += far;
        if (far > (T.vr ? 7 : 3.6 * 1.6) * d + 0.12) out.thrown.push([...last, ...now, +far.toFixed(2)]);
        if (far > 0.005) { const hit = cast(...last, dx / far, 0, dz / far, far, 2); if (hit && hit[2] < 0.8) out.through.push([...last, dx / far, dz / far, nameOf(hit)]); }
        if (dy < -0.02) { const hit = cast(...last, 0, -1, 0, -dy, 2); if (hit) out.under.push([...now, 'falt gjennom ' + nameOf(hit)]); }
        if (dy > 0.005) { const hit = cast(...last, 0, 1, 0, dy + 0.05, 2); if (hit && hit[2] > 0.5) out.over.push([...now, 'opp gjennom ' + nameOf(hit)]); }
        still = far < 0.004 ? still + d : 0;
        if (still > 0.4) { way += 1.3 + rnd(); still = 0; tried++; if (tried > 9) { out.stuck.push(now); tried = 0; } } else if (far > 0.05) tried = 0;
      }
      const thing = inside(...now); if (thing) out.inside.push([...now, thing[0]]);
      // Øynene skal være over gulvet, også i døra til et hus på en bakke. I vann er det annerledes.
      if (!g.bane.waterAt(Math.floor(now[0] / 2), Math.floor(now[2] / 2)) && now[1] - (g.bane.groundAt?.(now[0], now[2]) ?? 0) < 0.1) out.buried.push([...now, 'gulvet']);
      last = now;
    };
    while (T.t - from < seconds && g.bane === map && g.running) await T.run(Math.min(5, seconds), { dt });
    T.each = before; T.keys(); out.t = T.t - from; out.map = g.bane?.key; return out;
  };
})();
