// Tar bildene som står inne i portalene, i spillet slik det er nå:
//     node verden/verktoy/portalbilder.cjs                 alle stedene, rundt fem minutter
//     node verden/verktoy/portalbilder.cjs jungel arena    bare disse
//     node verden/verktoy/portalbilder.cjs jungel --prov /tmp/bilder     legger dem i en egen mappe og endrer ingenting
// Uten --prov får bildet et nytt nummer i navnet, og portalbilde.js, sperre/kilder.json og rom/filer.json rettes. Trenger playwright og python3 med PIL.
//
// Kameraet står i at (x og z i meter), så høyt som high i portalbilde.js, og ser mot to. cast er figurer som settes inn: hvem, hvordan, og hvor (x og z). En ape kan også være «agent»: dress, sløyfe og løftet pistol.
const fs = require('fs'), path = require('path');
const { execFileSync } = require('child_process');
const ROOT = path.join(__dirname, '../..');
const { open } = require('../../sperre/lib.cjs');

// Kler en ape i smoking og lar den stå med pistolen løftet ved kinnet. Kjøres i spillet. Pelsen farges svart og er jakka, og skjorta, slagene og sløyfa legges på brystet.
async function dressUp({ name, turn, lift }) {
  const load = (f) => import(new URL(f, location.href).href);
  const [{ wear }, { paint }, { litMaterial }, { mergeGeometries }] = await Promise.all([load('pynt-paa.js'), load('formfarge.js'), load('../monstre/figur.js'), load('../vendor/utils/BufferGeometryUtils.js')]);
  const THREE = await load('../vendor/three.module.js');
  const c = T.game.quest.chapter;
  const b = [c, ...Object.values(c ?? {})].map((o) => o?.bots).find(Array.isArray).find((o) => o.name === name);
  if (!b) throw new Error('Kjenner ikke apen. Her er ' + [c, ...Object.values(c ?? {})].map((o) => o?.bots).find(Array.isArray).map((o) => o.name));
  const { chimp } = b, { figure } = chimp, bone = figure.bones.Bryst;
  wear(chimp, { style: { fur: 'black' } }, { head: true });
  // Brystet slik det er tegnet, så skjorta følger formen.
  const skins = figure.meshes.filter((m) => m.skeleton?.bones.includes(bone) && !/ strek$/.test(m.name));
  const still = skins.map((m) => new THREE.Mesh(m.geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })));
  const ray = new THREE.Raycaster();
  const front = (x, y) => { ray.set(new THREE.Vector3(x, y, 1), new THREE.Vector3(0, 0, -1)); return ray.intersectObjects(still)[0]?.point.z ?? 0; };
  const cloth = (wide, long, out, colour, at) => { // at(u, v) er stedet på brystet
    const g = new THREE.PlaneGeometry(1, 1, wide, long), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const [x, y] = at(p.getX(i) + 0.5, 0.5 - p.getY(i)); p.setXYZ(i, x, y, front(x, y) + out); }
    g.computeVertexNormals();
    return paint(g, colour, 0);
  };
  const [TOP, END] = [0.5, 0.17];
  const half = (v) => 0.082 * (1 - v) ** 0.8 + 0.004;
  const y = (v) => TOP + (END - TOP) * v;
  const parts = [cloth(12, 24, 0.008, '#f7f5ee', (u, v) => [(2 * u - 1) * half(v), y(v)])];
  for (const s of [-1, 1]) parts.push(cloth(4, 24, 0.014, '#3b4152', (u, v) => [s * (half(v) + u * 0.044 * Math.min(1, 6 * v + 0.35) * (1 - 0.75 * v)), y(v)]));
  for (const v of [0.34, 0.56]) parts.push(paint(new THREE.SphereGeometry(0.007, 10, 8).translate(0, y(v), front(0, y(v)) + 0.012), '#15161c', 0));
  const z = front(0, TOP - 0.015) + 0.022;
  for (const s of [-1, 1]) parts.push(paint(new THREE.ConeGeometry(0.036, 0.075, 20).rotateZ(s * Math.PI / 2).scale(1, 1, 0.5).translate(s * 0.034, TOP - 0.015, z), '#c4142a', 0));
  parts.push(paint(new THREE.SphereGeometry(0.015, 14, 10).translate(0, TOP - 0.015, z + 0.006), '#8e0c1c', 0));
  const { skeleton } = skins[0], holder = new THREE.Group();
  holder.applyMatrix4(skeleton.boneInverses[skeleton.bones.indexOf(bone)]);
  holder.add(new THREE.Mesh(mergeGeometries(parts.map((g) => { g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; })), litMaterial(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), figure.uniforms)));
  holder.children[0].frustumCulled = false;
  bone.add(holder);
  // Den samme stillingen i hvert bilde, uansett hva den hadde tenkt å gjøre. Lyset i kanten, som viser hvem som er hvem i spillet, er av.
  const aura = figure.uniforms.uAura.value.set(0, 0, 0);
  aura.set = () => new THREE.Vector3();
  const { update } = chimp;
  chimp.update = (delta, eye) => {
    const { x, z: along } = T.game.head;
    chimp.heading = turn - 0.3;
    chimp.ground = lift; // høyt nok til at den fyller portalen
    update.call(chimp, delta, eye, { look: { x, y: chimp.ground + 0.85, z: along }, hands: { R: chimp.spot(-0.3, 0.5, 0.26), L: chimp.spot(0.3, 0.12, 0.05) } });
    // Fingrene knyttes rundt skjeftet.
    for (const [bone, much] of [['FingreR', 1.45], ['TupperR', 1.6], ['TommelR', -0.6]]) figure.bones[bone].quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), much));
  };
  // Slank, med lyddemper og grep som står rett ut fra løpet, så den er lett å kjenne igjen.
  const rod = (r, long, z) => new THREE.CylinderGeometry(r, r, long, 20).rotateX(Math.PI / 2).translate(0, 0.06, z);
  b.gun.geometry = mergeGeometries([
    paint(new THREE.BoxGeometry(0.045, 0.055, 0.25).translate(0, 0.055, -0.09), '#5b6272', 0), paint(new THREE.BoxGeometry(0.047, 0.02, 0.25).translate(0, 0.085, -0.09), '#aeb6c6', 0),
    paint(rod(0.024, 0.17, -0.29), '#2b303c', 0), paint(rod(0.0255, 0.012, -0.22), '#aeb6c6', 0), paint(rod(0.0255, 0.012, -0.37), '#aeb6c6', 0),
    paint(new THREE.BoxGeometry(0.042, 0.15, 0.065).rotateX(-0.25).translate(0, -0.03, 0), '#4a2e1c', 0),
    paint(new THREE.TorusGeometry(0.03, 0.006, 8, 24).rotateY(Math.PI / 2).translate(0, 0.012, -0.07), '#aeb6c6', 0),
  ].map((g) => { g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; }));
  Object.defineProperty(b, 'aims', { get: () => new THREE.Vector3(-0.1, 1, 0.1).normalize(), set() {} });
  const all = b.update.bind(b);
  b.update = (...how) => { all(...how); b.gun.rotateZ(-Math.PI / 2); b.gun.translateY(0.06).translateZ(-0.01); };  // fra siden, og så langt ut av hånda at grepet og avtrekkeren synes
}

const SHOTS = {
  'martins-kart': { lobby: true, at: [13, 6.2], to: [13, 0] },
  jungel: { mode: true, at: [106, 71], to: [75, 20] },
  gladiator: { mode: true, at: [33, 43], to: [33, 20], cast: [['kriger', 'kriger', 33.7, 38.8]] },
  bossjakt: { mode: true, as: 'gladiator', at: [20, 35], to: [40, 30], cast: [['golem', 'golemboss', 26.2, 33.4]] },
  duell: { mode: true, at: [57, 22], to: [57, 5], cast: [['ape', 'Ooka', 57.15, 20.62, 'agent']] },
  monsteret: { mode: true, at: [33, 45], to: [33, 30], cast: [['mutant', 'mutant', 33.3, 42.1]] },
  kokos: { mode: true, at: [33, 47], to: [33, 30] },
  ting: { mode: true, at: [31, 35.2], to: [31, 20] },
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

// Det som må settes opp i spillet før bildet tas.
const READY = {
  // Lyset er på, og to statuer flankerer veien inn mot den store.
  ting: async () => {
    const c = T.game.quest.chapter, { statues, bane: { middle: m } } = c;
    if (!statues.ready) return false;
    const { POSES, strike } = await import(new URL('statuer.js', location.href).href);
    statues.clear();
    for (const [x, z, i, kind] of [[-1.05, 3.6, 4, 'marmor'], [1.05, 3.7, 2, 'bronse'], [-3.4, 0.6, 8, 'sand'], [3.5, 0.4, 6, 'marmor']]) { const ape = statues.apes[(i / 2) % statues.apes.length]; statues.add(ape, { pose: strike(POSES[i], statues.moulds.get(ape).tall), x: m.x + x, z: m.z + z, turn: -0.15 * x, kind }); }
    for (const b of c.apes.bots) for (const o of [b.chimp.root, b.plate]) o.scale.setScalar(0);
    for (const l of c.apes.lamps) for (const o of [l.root, l.pool]) o.scale.setScalar(0);
    for (const g of c.gold) g.mesh.scale.setScalar(0);
    c.update = (d) => statues.update(d, { x: m.x, y: 1, z: m.z + 5 });
    T.game.world.lights(true);
    return true;
  },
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
    for (const [, name, x, z, how] of shot.cast ?? []) if (how === 'agent') await s.ev(dressUp, { name, lift: 0.17, turn: Math.atan2(shot.at[0] - x, shot.at[1] - z) });
    // Klokka i spillet går bare når det kjøres, så ventingen må ligge her.
    if (READY[key]) for (let i = 0; i < 80 && !await s.ev(`(${READY[key]})()`); i++) await s.run(0.5);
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
      g.screening?.showBehind?.(true); try { T.render(g.scene, c); return g.renderer.domElement.toDataURL('image/png'); } finally { T.dry = true; g.screening?.showBehind?.(false); g.scene.remove(c); }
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
