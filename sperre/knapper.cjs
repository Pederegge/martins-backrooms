// Tar knappene trykket helt ut i hjørnene? Finner alle tavlene som er framme, og trykker på hver knapp i midten og i alle hjørnene, med klikk på skjermen og med hånd i brillene.
//   node knapper.cjs [mappe]   med mappe lages et bilde av hver tavle, der det som tar trykket, er tegnet inn. Se om det stemmer med det som er tegnet på tavla.
// RØDT når et trykk ikke gjør noe eller treffer naboen.
const fs = require('fs'), path = require('path');
const { boot } = require('./modushjelp.cjs');
const ROUND = ['Lobby', 'OwnerComputer', 'GuestSign']; // ekte, runde knapper som er mindre enn trykket
const out = process.argv[2];
if (out) fs.mkdirSync(out, { recursive: true });

// Kjøres i siden. Leter etter tavlene fra spillet og innover, for ingen har en liste over dem.
async function find() {
  const { Buttons } = await import('./knapper.js');
  const [seen, got, ready] = [new Set(), new Map(), [[T.game, 'game', 0]]];
  while (ready.length) {
    const [o, name, deep] = ready.shift();
    if (!o || typeof o !== 'object' || seen.has(o) || o.isObject3D || o.isMaterial || o.isTexture || o.isBufferGeometry || ArrayBuffer.isView(o) || o instanceof EventTarget) continue;
    seen.add(o);
    if (o instanceof Buttons) { got.set(o, name); continue; }
    if (deep > 7) continue;
    const next = o instanceof Map ? [...o.values()] : o instanceof Set ? [...o] : null;
    for (const [k, v] of next ? next.map((v) => ['', v]) : Object.entries(Object.getOwnPropertyDescriptors(o)).filter(([, d]) => 'value' in d).map(([k, d]) => [k, d.value])) ready.push([v, Array.isArray(o) || next ? name : `${o.constructor?.name ?? name}`, deep + 1]);
  }
  for (const b of window.used ?? []) if (!got.has(b) && b.list[0]?.does && b.list[0].mesh.parent?.parent) got.set(b, 'Signer'); // navnetavla ligger ikke i spillet
  return [...got];
}

async function press(name) {
  const V = T.game.head.constructor;
  const lines = [];
  for (const [buttons, owner] of await window.find()) {
    if (name && owner !== name) continue;
    const { list } = buttons;
    const wide = list.map((b, i) => [b, i]).filter(([b]) => b.half && !b.off);
    if (!wide.length) { lines.push({ owner, all: list.length, tried: 0, bad: [] }); continue; }
    const bad = [];
    for (const [b, i] of wide) {
      b.mesh.updateWorldMatrix(true, false);
      const [x, y] = b.half, [a, c] = b.mid ?? [0, 0];
      for (const [u, v] of [[0, 0], [-1, -1], [-1, 1], [1, -1], [1, 1]]) {
        const at = b.mesh.localToWorld(new V(a + u * x * 0.97, c + v * y * 0.97, 0));
        const normal = b.mesh.localToWorld(new V(a + u * x * 0.97, c + v * y * 0.97, 1)).sub(at).normalize();
        for (const inVR of [false, true]) {
          // Skrått fra siden, slik man står når man ser på en stor tavle.
          const head = at.clone().addScaledVector(normal, 0.7).add(new V(0.15, 0.1, 0.05));
          const hand = { position: at.clone().addScaledVector(normal, 0.1), direction: normal.clone().negate() };
          const game = { inVR, head, forward: at.clone().sub(head).normalize(), hands: () => (inVR ? { R: hand } : {}), keys: new Set() };
          const fresh = Object.assign(Object.create(buttons), { game, aim: null, ready: { R: true }, last: {}, clicked: !inVR });
          const hit = fresh.read();
          if (hit !== i) bad.push(`knapp ${i} ${inVR ? 'hånd' : 'klikk'} ${u},${v} ga ${hit}`);
        }
      }
    }
    lines.push({ owner, all: list.length, tried: wide.length, bad });
  }
  return lines;
}

// Den som eier tavla: den første som har en Buttons i seg og heter det.
async function owner(name) {
  const { Buttons } = await import('./knapper.js');
  const [seen, ready] = [new Set(), [T.game]];
  while (ready.length) {
    const o = ready.shift();
    if (!o || typeof o !== 'object' || seen.has(o) || o.isObject3D || o.isMaterial || o.isTexture || o.isBufferGeometry || ArrayBuffer.isView(o) || o instanceof EventTarget) continue;
    seen.add(o);
    if (o.constructor?.name === name && o.buttons instanceof Buttons) return o;
    const list = o instanceof Map ? [...o.values()] : o instanceof Set ? [...o] : Object.values(Object.getOwnPropertyDescriptors(o)).map((d) => d.value);
    ready.push(...list);
  }
  throw new Error(`fant ikke ${name}`);
}

(async () => {
  let red = 0;
  const s = await boot({ seed: 5, w: 1280, h: 800, prepare: "localStorage.setItem('chimps.intro-3', '1'); localStorage.setItem('chimps.navn', JSON.stringify({ now: 'AAA', recent: ['AAA', 'BBB', 'CCC', 'DDD'] }));" });
  await s.page.evaluate(`window.find = ${find}; window.press = ${press}; window.used = new Set(); import('./knapper.js').then(({ Buttons }) => { const { read } = Buttons.prototype; Buttons.prototype.read = function () { if (Object.hasOwn(this, 'list')) window.used.add(this); return read.call(this); }; });`);
  const tell = async (place, name) => {
    for (const { owner, all, tried, bad } of await s.ev((name) => window.press(name), name)) {
      console.log(`${place}: ${owner} | ${tried} av ${all} brede`);
      if (!tried && all && !ROUND.includes(owner)) { red++; console.log(`RØDT ${place}, ${owner}: knappene mangler half, så de tar bare trykket i midten`); }
      if (bad.length) { red++; console.log(`RØDT ${place}, ${owner}: ${bad.length} trykk bommer. ${bad.slice(0, 4).join('; ')}`); }
    }
  };
  // Tegner inn det som tar trykket, og tar bilde rett forfra.
  const picture = async (file, name) => {
    if (!out) return;
    // Rommene tegnes bare når du er i dem.
    const spots = await s.ev(async (name) => {
      const V = T.game.head.constructor;
      return [...await window.find()].filter(([{ list }, n]) => n === name && list.some((b) => b.half)).map(([{ list }]) => { const b = list[list.length >> 1]; const p = b.mesh.localToWorld(new V(0, 0, 1)); return [p.x, p.z]; });
    }, name);
    if (name !== 'Signer' && spots[0]) { await s.tp(...spots[0]); await s.run(1); }
    const urls = await s.ev(async (name) => {
      const V = T.game.head.constructor, THREE = await import('three');
      const urls = [];
      for (const [{ list }, owner] of await window.find()) {
        if (owner !== name) continue;
        const wide = list.filter((b) => b.half && !b.off), marks = [];
        const mid = new V();
        for (const b of wide) {
          const [x, y] = b.half, [a, c] = b.mid ?? [0, 0];
          const line = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => new V(a + u * x, c + v * y, 0.02))), new THREE.LineBasicMaterial({ color: 0xff00ff, depthTest: false }));
          b.mesh.add(line); marks.push(line); b.mesh.updateWorldMatrix(true, true); mid.add(b.mesh.localToWorld(new V(a, c, 0)));
        }
        if (!wide.length) continue;
        mid.divideScalar(wide.length);
        const far = mid.clone().add(wide[0].mesh.localToWorld(new V(0, 0, 1)).sub(wide[0].mesh.localToWorld(new V())).normalize().multiplyScalar(name === 'Signer' ? 0.5 : 1.25));
        urls.push(T.look(far.x, far.y, far.z, mid.x, mid.y, mid.z));
        for (const m of marks) m.removeFromParent();
      }
      return urls;
    }, name);
    urls.forEach((u, i) => fs.writeFileSync(path.join(out, `${file}${i || ''}.jpg`), Buffer.from(u.split(',')[1], 'base64')));
  };
  s.tell = tell; s.picture = picture;
  try {
    await s.stop(1, 4);
    if (await s.ev(() => T.game.bane.key !== 'martins-kart' || Boolean(T.game.quest.finale))) { await s.run(15, { until: 'game.starts?.open' }); await s.pick('GO TO LOBBY'); await s.run(25, { until: "game.bane.key==='martins-kart'&&!game.trip" }); await s.run(3); }
    await tell('Lobbyen');
    for (const name of await s.ev(async () => (await window.find()).map(([, n]) => n))) await picture(`lobby-${name}`, name);
    await s.ev(async () => { (await import('./navn.js')).ask(0); });
    await s.run(2);
    await tell('Navnet, velg', 'Signer'); await picture('navn-velg', 'Signer');
    // Sidene som ikke er framme med en gang.
    await s.ev(async () => { const b = [...await window.find()].find(([, n]) => n === 'Signer')?.[0]; b.list.at(-1).does(); });
    await s.run(1);
    await tell('Navnet, bokstavene', 'Signer'); await picture('navn-skriv', 'Signer');
    const board = async (name, change, label) => { await s.ev(`window.owner('${name}').then((o) => { ${change} })`); await s.run(0.5); await tell(label, name); await picture(label.replace(/\W+/g, '-'), name); };
    await s.page.evaluate(`window.owner = ${owner};`);
    await board('Shop', 'o.page = 1; o.pick = o.pack; o.draw(); for (const b of o.buttons.list) b.off = !o.works(b.kind, false);', 'Butikken, pakkene');
    for (const page of ['door', 'grown', 'login', 'whose', 'mine', 'code']) await board('RankBoard', `${page === 'grown' ? 'o.sum = { a: 6, b: 7, right: 42, answers: [42, 41, 48] };' : ''} o.page = '${page}'; o.lay(); o.draw();`, `Topplista, ${page}`);
  } catch (e) { red++; console.log('RØDT, prøven stoppet:', e.message.slice(0, 300)); }
  try {
    const n = await s.ev(() => [...document.querySelectorAll('#stops button')].findIndex((b) => /big jungle/.test(b.textContent)) + 1);
    await s.stop(n, 6); await tell('Jungelen'); await picture('leir', 'CampMirror');
  } catch (e) { red++; console.log('RØDT, prøven stoppet:', e.message.slice(0, 300)); }
  try {
    const bad = await s.ev(async () => {
      const { Cards } = await import('./kort.js');
      const V = T.game.head.constructor, bad = [];
      const cards = new Cards(T.game, T.game.scene);
      cards.show([0, 1, 2].map((i) => ({ name: `K${i}`, note: '', art: 'club', price: 5, can: true })), T.game.forward.clone(), 'prøve');
      cards.age = 1; cards.update(0.01, {}); cards.age = 1; cards.update(0.01, {});
      Object.defineProperty(cards, 'game', { value: Object.assign(Object.create(T.game), { inVR: true, shudder() {} }) });
      Object.defineProperty(cards.game, 'inVR', { value: true });
      for (let i = 0; i < 3; i++) for (const [u, v] of [[0, 0], [-1, -1], [-1, 1], [1, -1], [1, 1]]) {
        const { mesh } = cards.faces[i]; mesh.updateWorldMatrix(true, false);
        const at = mesh.localToWorld(new V(u * 0.088, v * 0.118, 0)), n = mesh.localToWorld(new V(u * 0.088, v * 0.118, 1)).sub(at).normalize();
        cards.ready = { R: true };
        const got = cards.update(0.001, { R: { position: at.addScaledVector(n, 0.1), direction: n.negate() } });
        if (got !== i) bad.push(`kort ${i} ${u},${v} ga ${got}`);
      }
      cards.dispose?.();
      return bad;
    });
    console.log('Build to survive: 3 kort');
    if (bad.length) { red++; console.log(`RØDT Kortene: ${bad.slice(0, 5).join('; ')}`); }
  } catch (e) { red++; console.log('RØDT, prøven stoppet:', e.message.slice(0, 300)); }
  if (s.errors.length) { red++; console.log('RØDT feil underveis', s.errors[0].slice(0, 300)); }
  if (!red) console.log('GRØNT');
  await s.close();
  process.exit(red ? 1 : 0);
})();
