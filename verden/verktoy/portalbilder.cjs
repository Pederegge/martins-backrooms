// Tar bildene som står inne i portalene, i spillet slik det er nå:
//     node verden/verktoy/portalbilder.cjs                 alle stedene, rundt fem minutter
//     node verden/verktoy/portalbilder.cjs jungel arena    bare disse
//     node verden/verktoy/portalbilder.cjs jungel --prov /tmp/bilder     legger dem i en egen mappe og endrer ingenting
// Uten --prov får bildet et nytt nummer i navnet, og portalbilde.js, sperre/kilder.json og rom/filer.json rettes. Trenger playwright og python3 med PIL.
//
// Kameraet står i at (x og z i meter), så høyt som high i portalbilde.js, og ser mot to. cast er figurer som settes inn: hvem, hvordan, og hvor (x og z).
const fs = require('fs'), path = require('path');
const { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '../..');
const { open } = require('../../sperre/lib.cjs');

const SHOTS = {
  'martins-kart': { lobby: true, at: [13, 6.2], to: [13, 0] },
  jungel: { mode: true, at: [78.5, 43], to: [72, 14] },
  gladiator: { mode: true, at: [33, 43], to: [33, 20], cast: [['kriger', 'kriger', 33.7, 38.8]] },
  bossjakt: { mode: true, as: 'gladiator', at: [20, 35], to: [40, 30], cast: [['golem', 'golemboss', 26.2, 33.4]] },
  duell: { mode: true, at: [57, 22], to: [57, 5], cast: [['ape', '', 57.1, 18.8]] },
  monsteret: { mode: true, at: [33, 45], to: [33, 30], cast: [['mutant', 'mutant', 33.3, 42.1]] },
  kokos: { mode: true, at: [33, 47], to: [33, 30] },
  ting: { mode: true, at: [20, 20], to: [40, 22] },
  uendelig: { mode: true, at: [33, 43], to: [33, 20], cast: [['vanlig', 'vanlig', 33.5, 37]] },
  overlev: { mode: true, at: [29, 79], to: [29, 60] },
  sandbox: { mode: true, at: [57, 22], to: [57, 40], cast: [['leke', 'hugeduck', 56.2, 26.6], ['leke', 'huge', 58.4, 29], ['leke', 'hugebanana', 57.6, 25]] },
  havet: { at: [32, 21], to: [30, 40], y: -3 },
  bum: { at: [31, 5], to: [38, 25] },
  ruinbyen: { at: [24, 90], to: [34, 60] },
  kopiene: { at: [32, 25], to: [50, 25] },
  romskip: { at: [57, 31], to: [57, 10] },
  arena: { at: [20, 35], to: [40, 30] },
  tretopp: { mode: true, at: [33, 59], to: [33, 40] },
  klosser: { mode: true, at: [29, 59], to: [29, 40] },
  lava: { mode: true, at: [27, 63], to: [27, 40] },
  kjokken: { mode: true, at: [31, 49], to: [31, 20] },
  takene: { mode: true, at: [33, 67], to: [33, 40] },
  maane: { mode: true, at: [41, 73], to: [41, 40] },
};

const SCALE = 2; // tegnes større enn det skal bli, så kantene blir jevne

async function take(key, { WIDE, HIGH, VIEW, PLACES }, file) {
  const shot = SHOTS[key];
  const done = JSON.stringify({ all: true });
  const s = await open({ ...(shot.lobby ? {} : shot.mode ? { mode: shot.as ?? key } : { map: key }), seed: 7, w: WIDE * SCALE, h: HIGH * SCALE, scale: 1, quiet: true, prepare: `for (const end of ['', '.test']) localStorage.setItem('chimps.laaser' + end, '${done}'); localStorage.setItem('chimps.intro-3', '1'); localStorage.setItem('chimps.ny', 'false');` });
  try {
    if (shot.lobby) { await s.ev(async () => { await T.side.enter(T.side.map); }); await s.run(15, { until: 'game.starts?.open' }); await s.pick('GO TO LOBBY'); await s.run(4); }
    const busy = () => s.ev(() => Boolean(T.game.trip || T.game.quest?.finale || T.game.readying));
    await s.run(3);
    for (let i = 0; i < 40 && await busy(); i++) await s.run(1);
    await s.run(2);
    await s.page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
    // Du står rett bak kameraet, så det som bare tegnes nær deg, er med.
    await s.ev(({ at, to }) => { const g = T.game; const d = Math.hypot(to[0] - at[0], to[1] - at[1]); g.body.position.x += at[0] - g.head.x; g.body.position.z += at[1] - g.head.z; T.face(at[0] + (to[0] - at[0]) * 9 / d, at[1] + (to[1] - at[1]) * 9 / d); }, shot);
    await s.run(1.5);
    // Apene hentes én om gangen etter at stedet er åpnet.
    const many = (shot.cast ?? []).filter(([figure]) => figure === 'ape').length;
    for (let i = 0; i < 60 && await s.ev((many) => ([T.game.quest.chapter, ...Object.values(T.game.quest.chapter ?? {})].map((o) => o?.bots).find(Array.isArray) ?? []).length < many, many); i++) { await s.run(0.3); await new Promise((r) => setTimeout(r, 200)); }
    await s.ev(async ({ cast = [], at }) => {
      const g = T.game, c = g.quest.chapter;
      const bots = [c, ...Object.values(c ?? {})].map((o) => o?.bots).find(Array.isArray) ?? [];
      const free = [...bots], stay = [], used = new Set();
      for (const [figure, kind, x, z] of cast) {
        const turn = Math.atan2(at[0] - x, at[1] - z);
        if (figure === 'ape') {
          const b = free.splice(Math.max(0, free.findIndex((o) => o.name === kind)), 1)[0];
          stay.push(() => { Object.assign(b, { away: false, pace: 0 }); Object.assign(b.chimp, { x, z, heading: turn }); });
          continue;
        }
        if (figure === 'leke') { const V = g.head.constructor; const { late } = T; T.late = () => { late?.(); c.toys.add(kind, new V(x, g.baseAt(x, z) + 0.5, z), new V()); }; continue; }
        if (figure !== kind || !g.monsters.some((o) => o.figures[figure])) (await g.recruit(figure))();
        const m = [...g.monsters].reverse().find((o) => o.figures[figure]);
        used.add(m);
        m.rise(kind, { x, z });
        stay.push(() => { Object.assign(m.hunter, { x, z, turn, speed: 0, goal: null }); m.root.position.x = x; m.root.position.z = z; m.root.rotation.y = turn; });
      }
      // De andre apene og monstrene er ikke med, og ingen har navn over seg.
      // Den siste apen kan komme etter dette, så det regnes ut når bildet tas.
      const seen = new Set(bots.filter((b) => !free.includes(b)));
      T.cast = () => { for (const m of used) for (const o of m.figure.meshes) o.visible = true; }; // de tegnes ellers bare når du ser mot dem
      T.aside = () => (cast.length ? [...bots.map((b) => b.plate), c.board?.mesh, c.board?.root, ...bots.filter((b) => !seen.has(b)).map((b) => b.chimp.root), ...g.monsters.filter((m) => !used.has(m)).map((m) => m.root)] : []);
      T.pose = () => stay.forEach((f) => f());
    }, shot);
    // Figurer som nettopp er hentet, vises først når de er tegnet i mørket noen ganger, se ankomst.js.
    for (let i = 0; i < 16; i++) { await s.ev((draw) => { T.pose(); if (draw) T.draw(); }, Boolean(shot.cast)); await s.run(0.25); }
    await s.ev(() => { T.pose(); T.late?.(); });
    if (await s.ev(() => Boolean(T.late))) await s.run(0.15); // lekene settes inn til slutt, så de ikke rekker å trille
    const url = await s.ev(({ at, to, y, high, VIEW }) => {
      const g = T.game, c = g.camera.clone().clear(), V = g.head.constructor;
      const low = y ?? Math.max(g.baseAt(at[0], at[1]), -50);
      c.position.set(at[0], low + (y === undefined ? high : 0), at[1]);
      c.lookAt(new V(to[0], c.position.y, to[1]));
      const near = 1; // så hendene og det du holder i dem, ikke er med
      c.projectionMatrix.makePerspective(-VIEW.side * near, VIEW.side * near, VIEW.up * near, -VIEW.down * near, near, g.camera.far);
      c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
      c.updateMatrixWorld(true);
      // Bort med det som bare er ditt: hendene, kroppen, klokka, Mango og beskjedene.
      const mine = [...T.aside(), ...g.camera.children, ...g.body.children.filter((o) => o !== g.camera), g.me?.root, g.arms?.root, g.mate?.group, g.quest?.panel, g.quest?.chapter?.race?.mesh, g.sword?.model, g.blaster?.model].filter((o) => o?.isObject3D && o.visible);
      for (const o of g.scene.children) if (o.visible && o !== g.world.group && o !== g.quest?.group && !(g.monsters ?? []).some((m) => m.root === o || m.root?.parent === o) && !o.isLight && !(o.userData.stays)) mine.push(o);
      for (const o of mine) o.visible = false;
      T.cast();
      g.scene.add(c); T.dry = false;
      try { T.render(g.scene, c); return g.renderer.domElement.toDataURL('image/png'); } finally { T.dry = true; g.scene.remove(c); }
    }, { ...shot, high: PLACES[key].high, VIEW });
    fs.writeFileSync(`${file}.png`, Buffer.from(url.split(',')[1], 'base64'));
  } finally { await s.close(); }
  execFileSync('python3', ['-c', 'import sys\nfrom PIL import Image\nImage.open(sys.argv[1]).convert("RGB").resize((int(sys.argv[3]), int(sys.argv[4])), Image.LANCZOS).save(sys.argv[2], quality=82, method=6)', `${file}.png`, `${file}.webp`, WIDE, HIGH].map(String));
  fs.unlinkSync(`${file}.png`);
}

(async () => {
  const args = process.argv.slice(2);
  const trial = args.includes('--prov') ? args.splice(args.indexOf('--prov'), 2)[1] : null;
  const code = path.join(ROOT, 'verden/portalbilde.js');
  const text = fs.readFileSync(code, 'utf8');
  // Målene står i spillet, så bildet og portalen alltid er enige.
  const pick = (name) => new Function(`return ${text.match(new RegExp(`export const ${name} = (\\{[\\s\\S]*?\\n?\\});`))[1]}`)();
  const [WIDE, HIGH] = text.match(/\[WIDE, HIGH\] = \[(\d+), (\d+)\]/).slice(1).map(Number);
  const set = { WIDE, HIGH, VIEW: pick('VIEW'), PLACES: pick('PLACES') };
  const keys = args.length ? args : Object.keys(SHOTS);
  for (const key of keys) if (!SHOTS[key] || !set.PLACES[key]) throw new Error(`Kjenner ikke stedet ${key}`);
  if (trial) fs.mkdirSync(trial, { recursive: true });
  const folder = trial ?? path.join(ROOT, 'verden/bilder');
  const queue = [...keys];
  const work = async () => {
    for (let key = queue.shift(); key; key = queue.shift()) {
      const old = set.PLACES[key].file;
      const next = fs.existsSync(path.join(folder, `portal-${key}-${old}.webp`)) ? old + 1 : old;
      const name = trial ? key : `portal-${key}-${next}`;
      await take(key, set, path.join(folder, name));
      console.log(name);
      if (trial || next === old) continue;
      fs.unlinkSync(path.join(folder, `portal-${key}-${old}.webp`));
      for (const [file, a, b] of [[code, new RegExp(`(\\n  '?${key}'?: \\{ file: )\\d+`), `$1${next}`], ...['sperre/kilder.json', 'verden/rom/filer.json'].map((f) => [path.join(ROOT, f), `portal-${key}-${old}.webp`, `${name}.webp`])]) fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace(a, b));
    }
  };
  await Promise.all([work(), work(), work()]);
})().catch((e) => { console.error(e); process.exit(1); });
