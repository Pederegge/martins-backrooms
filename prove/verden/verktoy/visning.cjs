// Tar opp de korte klippene Mango viser fra modusene, i spillet slik det er nå, se visning.js:
//     node verden/verktoy/visning.cjs                      alle, rundt fem minutter
//     node verden/verktoy/visning.cjs duell                bare dette
//     node verden/verktoy/visning.cjs duell --prov /tmp/x  åtte bilder på ett ark i en egen mappe, og endrer ingenting
// Uten --prov får klippet et nytt nummer i navnet, og visning.js og sperre/kilder.json rettes. Et nytt klipp føres opp begge steder først. Trenger playwright og ffmpeg.
const fs = require('fs'), path = require('path');
const { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '../..');
const { open } = require('../../sperre/lib.cjs');

const [FPS, WIDE, HIGH, LONG] = [24, 640, 360, 2.6];
const SCALE = 1.5; // tegnes større enn det skal bli, så kantene blir jevne

// ready gjør stedet klart, og kjøres i spillet. Svarer den false, prøves den igjen når mer er hentet. film svarer med hvor kameraet står (from), hva det ser på (to) og hvor vidt (fov), t sekunder inn.
const CLIPS = {
  // To aper skyter på hverandre, den ene går i bakken, og den andre jubler.
  duell: {
    seed: 1,
    ready: async () => {
      const g = T.game, c = g.quest.chapter;
      if (g.trip || !c?.apes) { await T.run(1); return false; }
      if (c.ground.key !== 'bum') { c.pick('bum'); c.ring(); await T.run(8); return false; }
      const l = T.lane ??= T.straight(12, 7);
      if (c.match.state !== 'runde') { c.match.start(); await T.run(8); }
      const [a, b, ...rest] = c.apes.bots;
      T.place = (o, far, side, turn) => { const [x, z] = l(far, side); c.apes.enter(o, { x, z, heading: l.turn + turn }); };
      T.duel = { squad: c.apes, a, b, foes: rest };
      T.place(a, 4.2, 0.1, Math.PI); T.place(b, 2.5, -1.1, 0);
      for (const o of c.apes.bots) Object.assign(c.match.get(o.name), { rounds: 99 });
      rest.forEach((o, i) => T.place(o, 5.4 + i, i % 2 ? -2.4 : -1, Math.PI));
      await T.run(0.1);
      return true;
    },
    film: (t) => {
      const l = T.lane, { squad, a, b, foes } = T.duel, d = T.duel;
      T.game.scene.traverse((o) => { if (o.renderOrder === 850) o.scale.setScalar(0); });
      if (!d.shot) { d.shot = true; a.stop('shoot', 4, { foe: b.name, shots: 9, how: 'pistol', way: 0.3 }); }
      if (t < 1.75) for (const [o, far, side] of [[a, 4.2, 0.1], [b, 2.7, -1]]) { const [x, z] = l(far, side); Object.assign(o.chimp, { x, z }); }
      if (t > 0.3 && !d.back) { d.back = true; for (const o of foes) o.stop('shoot', 4, { foe: b.name, shots: 9, how: 'pistol' }); }
      if (t > 1.75 && !d.hit) { d.hit = true; squad.knock(b, a.chimp, 'rakett'); }
      return { from: l(0.9 + 0.2 * t, -0.35, 0.85), to: l(4.2, -0.75, 0.5), fov: 50 };
    },
  },
  // Monsteret løper etter to aper, rett mot deg.
  monsteret: {
    seed: 3,
    ready: async () => { T.lane ??= T.straight(15, 9); const [l] = [T.lane]; await T.cast([['bo', ...l(2.6, -0.65)], ['kiki', ...l(3.2, 0.65)]]); return T.beast('mutant', ...l(0.5, 0)); },
    film: (t, dt) => {
      const l = T.lane, z = 2.6 + t * (l.long - 5.6) / 2.6, [a, b] = T.apes, turn = { heading: l.turn };
      T.runs(a, dt, ...l(z, -0.85 + 0.08 * Math.sin(t * 5)), 9, turn); T.runs(b, dt, ...l(z + 0.4, 0.8 - 0.08 * Math.sin(t * 4)), 8, turn);
      T.stalks(...l(z - 1.9 + 0.4 * t, 0.06 * Math.sin(t * 3)), l.turn, 4.4);
      return { from: l(z + 2.5, 0.03, 0.6), to: l(z - 1, 0, 0.95), fov: 64 };
    },
  },
  // Den første bossen kommer gående mot deg og brøler.
  bossjakt: {
    ready: async () => T.beast('golemboss', 33, 26, 'golem'),
    film: (t) => {
      const z = 26 + 1.7 * Math.min(t, 1.5);
      T.stalks(33, z, 0, t < 1.5 ? 1.7 : 0);
      if (t > 1.5 && !T.roared) { T.roared = true; T.monster.roar = 1.2; }
      return { from: [33.9 - 0.12 * t, 0.55, 32.6 - 0.25 * t], to: [33, 1.75, z], fov: 58 };
    },
  },
  // Vakten går forbi tre statuer. Når den har gått, åpner den i midten øynene og ser etter den.
  ting: {
    ready: async () => {
      const c = T.game.quest.chapter, { statues, bane } = c, m = bane.middle;
      if (!statues.ready || c.state !== 'gjem') { await T.run(1); return false; }
      c.update = () => {};
      T.game.world.lights(true);
      statues.clear();
      const { POSES, strike } = await import(new URL('statuer.js', location.href).href);
      for (const g of c.gold) g.mesh.visible = false;
      const [star, thinker, hero] = [['orang', -1.15], ['stjerne', 0], ['gibbon', 1.15]].map(([ape, x], i) => { const kind = [...statues.moulds.keys()].includes(ape) ? ape : statues.apes[i]; return statues.add(kind, { pose: strike(POSES[[8, 4, 2][i]], statues.moulds.get(kind).tall), x: m.x + x, z: m.z + 3.5, turn: -0.12 * x, kind: ['sand', 'marmor', 'bronse'][i] }); });
      Object.assign(T, { star, thinker, hero });
      const b = c.apes.seekers[0];
      T.guard = b;
      c.apes.land(b, { x: m.x - 2.4, z: m.z + 4.25, turn: Math.PI / 2 });
      for (const o of c.apes.bots) if (o !== b) { o.chimp.root.visible = false; o.plate.visible = false; if (o.thing) o.thing = null; }
      await T.run(1);
      return true;
    },
    film: (t, dt) => {
      const c = T.game.quest.chapter, m = c.bane.middle, b = T.guard, x = m.x - 2.4 + 1.9 * t;
      b.chimp.root.visible = true;
      b.update(dt, { x: m.x, y: 1, z: m.z + 30 }, { x: x + 1.2, z: m.z + 4.25, close: 0.1, speed: 1.9 });
      b.plate.visible = false;
      c.apes.lamps[0].show(b);
      T.thinker.open = t > 1.45 ? Math.min(1, (t - 1.45) * 7) * (t % 1.9 > 1.82 ? 0.1 : 1) : 0;
      c.statues.update(dt, { x: m.x, y: 1, z: m.z + 6 }, []);
      return { from: [m.x - 0.2 + 0.1 * t, 0.85, m.z + 6 - 0.15 * t], to: [m.x + 0.05, 0.66, m.z + 3], fov: 52, alone: true };
    },
  },
  // Lobbyen når alt er åpent: hallen med portalene, og så tett forbi noen av dem.
  lobby: {
    mode: 'martins-kart',
    long: 3.7,
    ready: async () => { const q = T.game.quest; q.finale?.dispose(); q.finale = null; T.game.trip = null; await T.run(1); return Boolean(q.lobby?.gates || q.gates); },
    film: (t) => {
      const { group } = T.game.quest.lobby, V = T.game.head.constructor, at = (x, y, z) => group.localToWorld(new V(x, y, z)).toArray();
      return t < 1.9 ? { from: at(9.2, 1.5, 17.5 - 1.1 * t), to: at(11.4, 1.2, 4), fov: 66 } : { from: at(8.4, 1.2, -1.4 + 1.3 * (t - 1.9)), to: at(13, 1.2, 2.6 + 1.3 * (t - 1.9)), fov: 66 };
    },
  },
  // Apebyen, tre steder. Den er med på turen i åpningen, se apeby.js.
  jungel: {
    long: 3.9,
    ready: async () => {
      const g = T.game;
      if (!T.sent) { T.sent = true; g.whisk({ to: 'jungel', dark: true, first: true }); }
      if (g.trip || !g.quest.chapter?.story?.mates.length) { await T.run(1); return false; }
      await T.run(2);
      return true;
    },
    film: (t) => {
      const [from, to] = [[[44, 3.4, 50.5], [45, 3.5, 60]], [[67.6, 2.2, 58.8], [67.6, 3.4, 48]], [[53, 7.5, 41], [45, 8, 37]]][Math.min(2, Math.floor(t / 1.3))];
      const go = 0.03 * (t % 1.3);
      return { from: from.map((v, i) => v + (to[i] - v) * go), to, fov: 60 };
    },
  },
};

const HELP = () => {
  // Et rett stykke gang uten noe i veien. Svarer med en funksjon som gir stedet så langt inn og så langt til siden, og høyden når den er med.
  const along = (x, z, [dx, dz]) => Object.assign((far, side, high) => { const p = [x + dx * far + dz * side, z + dz * far - dx * side]; return high === undefined ? p : [p[0], T.game.baseAt(...p) + high, p[1]]; }, { turn: Math.atan2(dx, dz) });
  const clear = (l, from, to, wide) => {
    const { bane } = T.game, free = [];
    for (let far = from; far <= to; far += 0.5) for (const side of [-wide, 0, wide]) {
      const [x, z] = l(far, side), mid = l(from, 0);
      if (!bane.floorAt(Math.floor(x / 2), Math.floor(z / 2)) || bane.wallsBetween(...mid, x, z) || bane.furniture?.touches?.(x, 0.4, z) || bane.solidAt?.(x, 0.4, z) || bane.things.some((t) => Math.hypot((t.x + 0.5) * 2 - x, (t.y + 0.5) * 2 - z) < 1.4)) return false;
      free.push(1);
    }
    return true;
  };
  const WAYS = [[0, 1], [1, 0], [0, -1], [-1, 0]];
  T.straight = (most, least) => {
    for (let long = most; long >= least; long--) for (let y = 0; y < 60; y++) for (let x = 0; x < 60; x++) for (const way of WAYS) { const l = along(2 * x + 1, 2 * y + 1, way); if (clear(l, 0, long, 0.8)) return Object.assign(l, { long }); }
    throw new Error('Fant ikke noen rett gang');
  };
  // En plass ved en vegg, med åpent gulv foran.
  T.nook = (deep) => {
    for (const { wall: [x, z], out } of T.game.quest.chapter.things.places()) { const l = along(x, z, out); if (clear(l, 0.4, deep, 1.3)) return l; }
    throw new Error('Fant ikke noen ledig vegg');
  };
  // Vennene som skuespillere: [hvem, x, z].
  T.cast = async (list) => {
    if (T.apes) return;
    const [{ Hero }, { loadApes }, { FRIENDS }] = await Promise.all(['helt.js', 'ape.js', 'apeliv.js'].map((f) => import(new URL(f, location.href).href)));
    const file = await loadApes(), at = { bo: 0, kiki: 1, pip: 2 };
    const who = (name) => FRIENDS.find((f) => String(f.id ?? f.name).toLowerCase() === name) ?? FRIENDS[at[name]];
    T.apes = list.map(([name, x, z]) => new Hero(T.game, file, { x, z, who: who(name), legs: true }));
  };
  // Apene som ellers er i modusen, og skiltene, er ikke med når scenen er satt opp.
  T.names = () => (T.game.quest.chapter?.apes?.bots ?? []).map((b) => b.plate);
  T.extras = () => { const c = T.game.quest.chapter; return [...[c, ...Object.values(c)].map((o) => o?.bots).filter(Array.isArray).flat().flatMap((b) => [b.plate, b.chimp.root]), c.board?.mesh, c.board?.root]; };
  // Flytter en av dem. fast er hvor fort armene går.
  T.runs = (hero, dt, x, z, fast, { heading = 0, mood = 'horror', moving = true } = {}) => {
    const g = T.game, beat = Math.abs(Math.sin((hero.beat = (hero.beat ?? x) + dt * fast)));
    Object.assign(hero.chimp, { x, z, heading });
    hero.y = g.baseAt(x, z);
    hero.pose(dt, { moving, mood, high: 0.12 * beat * (fast ? 1 : 0) });
  };
  // Henter et monster. Svarer nei til det er kommet.
  T.beast = async (kind, x, z, figure = kind) => {
    const g = T.game;
    if (T.monster) return true;
    if (!g.monsters.some((o) => o.figures[figure])) { T.learns ??= g.recruit(figure).then((learn) => { T.learn = learn; }); if (!T.learn) return false; T.learn(); }
    const m = T.monster = [...g.monsters].reverse().find((o) => o.figures[figure]);
    m.rise(kind, { x, z });
    m.hunter.update = () => false;
    await T.run(1.5);
    return true;
  };
  T.stalks = (x, z, turn, speed) => { const m = T.monster; Object.assign(m.hunter, { x, z, turn, speed, state: 'jager', stun: 0 }); m.root.position.x = x; m.root.position.z = z; m.root.rotation.y = turn; m.attack = null; };
  // Du står rett bak kameraet, så det som bare tegnes nær deg, er med, og lyset er som når du er der selv.
  T.follow = ({ from, to, alone }) => {
    if (alone) return;
    const g = T.game, [dx, dz] = [to[0] - from[0], to[2] - from[2]], d = Math.hypot(dx, dz) || 1;
    g.body.position.x += from[0] - 1.2 * dx / d - g.head.x; g.body.position.z += from[2] - 1.2 * dz / d - g.head.z;
    g.head.x = from[0] - 1.2 * dx / d; g.head.z = from[2] - 1.2 * dz / d;
    T.face(to[0], to[2]);
  };
  // Tegner det kameraet ser, uten det som bare er ditt: hendene, kroppen, klokka, Mango og beskjedene.
  T.film = ({ from, to, fov }) => {
    const g = T.game, V = g.head.constructor;
    const c = T.lens ??= g.camera.clone().clear();
    g.scene.add(c);
    c.position.set(...from); c.fov = fov; c.aspect = innerWidth / innerHeight; c.near = 0.1;
    c.lookAt(new V(...to)); c.updateProjectionMatrix(); c.updateMatrixWorld(true);
    const mine = [...g.camera.children, ...g.body.children.filter((o) => o !== g.camera), g.me?.root, g.arms?.root, g.mate?.group, g.quest?.panel, g.quest?.chapter?.race?.mesh, g.sword?.model, g.blaster?.model, g.bar?.mesh, ...(g.quest?.chapter?.story?.way?.meshes ?? []), ...(T.apes || T.monster ? T.extras() : T.names())].filter((o) => o?.isObject3D && o.visible);
    for (const o of mine) o.visible = false;
    if (T.apes || T.monster) for (const m of g.monsters) if (m === T.monster) for (const o of m.figure.meshes) o.visible = true; else if (m.root.visible) { m.root.visible = false; mine.push(m.root); }
    T.dry = false;
    g.screening?.showBehind?.(true); try { T.render(g.scene, c); return g.renderer.domElement.toDataURL('image/jpeg', 0.95); } finally { T.dry = true; g.screening?.showBehind?.(false); g.scene.remove(c); for (const o of mine) o.visible = true; }
  };
};

async function take(key, folder, every) {
  const clip = CLIPS[key], long = clip.long ?? LONG;
  const s = await open({ mode: clip.mode ?? key, seed: clip.seed ?? 7, w: WIDE, h: HIGH, scale: SCALE, quiet: true, prepare: "localStorage.setItem('chimps.laaser', '{\"all\":true}'); localStorage.setItem('chimps.intro-3', '1');" });
  try {
    await s.run(6);
    await new Promise((r) => setTimeout(r, 1500));
    await s.run(2);
    await s.ev(HELP);
    for (let i = 0; i < 40 && await s.ev(`(${clip.ready})()`) === false; i++) await new Promise((r) => setTimeout(r, 400));
    await s.ev(`T.shoot = ${clip.film}`);
    // Alt som skal vises, må være tegnet noen ganger først, se ankomst.js.
    for (let i = 0; i < 8; i++) { await s.ev(() => { const view = T.shoot(0, 1 / 24); T.follow(view); T.film(view); }); await s.run(1 / FPS); }
    let n = 0;
    for (let i = 0; i < FPS * long; i++) {
      const url = await s.ev(([t, dt, draws]) => { const view = T.shoot(t, dt); T.follow(view); return draws ? T.film(view) : null; }, [i / FPS, 1 / FPS, i % every === 0]);
      if (url) fs.writeFileSync(path.join(folder, `${String(n++).padStart(3, '0')}.jpg`), Buffer.from(url.split(',')[1], 'base64'));
      await s.run(1 / FPS);
    }
    if (s.errors.length) console.log(key, s.errors.slice(0, 2));
  } finally { await s.close(); }
}

// Lager filmen av bildene, og gir den et nytt nummer der det gamle er brukt.
function keep(key, folder) {
  const code = path.join(ROOT, 'verden/visning.js'), list = path.join(ROOT, 'sperre/kilder.json');
  const old = Number(new RegExp(`\\n  ${key}: (\\d+)`).exec(fs.readFileSync(code, 'utf8'))[1]);
  const file = (n) => path.join(ROOT, 'verden/opptak', `visning-${key}-${n}.webm`);
  const next = fs.existsSync(file(old)) ? old + 1 : old;
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', FPS, '-i', path.join(folder, '%03d.jpg'), '-vf', `scale=${WIDE}:${HIGH}:flags=lanczos,format=yuv420p`, '-c:v', 'libvpx-vp9', '-crf', '33', '-b:v', '0', '-row-mt', '1', file(next)]);
  if (next === old) return;
  fs.unlinkSync(file(old));
  fs.writeFileSync(code, fs.readFileSync(code, 'utf8').replace(new RegExp(`(\\n  ${key}: )\\d+`), `$1${next}`));
  fs.writeFileSync(list, fs.readFileSync(list, 'utf8').replace(`visning-${key}-${old}.webm`, `visning-${key}-${next}.webm`));
}

(async () => {
  const args = process.argv.slice(2);
  const trial = args.includes('--prov') ? args.splice(args.indexOf('--prov'), 2)[1] : null;
  const keys = args.length ? args : Object.keys(CLIPS);
  for (const key of keys) {
    const folder = fs.mkdtempSync(path.join(require('os').tmpdir(), 'visning-'));
    await take(key, folder, trial ? Math.ceil(FPS * (CLIPS[key].long ?? LONG) / 8) : 1);
    if (trial) {
      fs.mkdirSync(trial, { recursive: true });
      execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', path.join(folder, '%03d.jpg'), '-vf', 'scale=480:-2,tile=4x2', '-frames:v', '1', path.join(trial, `${key}.jpg`)]);
    }
    else keep(key, folder);
    fs.rmSync(folder, { recursive: true });
    console.log(key);
  }
})().catch((e) => { console.error(e); process.exit(1); });
