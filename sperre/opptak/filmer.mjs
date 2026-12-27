// Filmene som tas opp. begin kjører inne i siden og starter filmen, og list er ett sett valg per klipp: hvor kameraet står (eye),
// hva det ser på (aim), hva som er skarpt (focus), hvor smalt det ser i grader (fov) og hvor stor linsa er i meter (lens). Det som mangler, tas fra spillet.
// tall er de samme klippene i stående format, for sosiale medier.
// Funksjonene sendes som tekst, så de kan bare bruke det de får: filmen og V(x, y, z).
const TOP = `
  const c = T.game.quest.chapter; c.top.put(56, 30, Math.PI); c.top.jump(7, 20); c.top.hold(true); await T.run(1.5);
  const { Raid } = await import('/verden/ufojakt.js'); const { seenTaken } = await import('/verden/hentet.js'); const b = T.game.bane;
  class R extends Raid { get up() { return 21.5; } }
  const r = new R(T.game, c.top.both, { low: 40, floor: (x, z) => Math.max(b.floorFor(x, z, 60), 30) }); r.ship(); r.spot.set(56, 37.5); r.again = false;
  T.game.quest.finale = null; await real(3000); seenTaken(r, 37.8, () => {});`;

export const FILMS = {
  hentet: { jungle: true, begin: TOP, list: [
    { fov: 34, lens: 0.07, boost: 0, flare: 0.5, light: 0.85, aim: (f, V) => { const c = f.me.chimp; return V(c.x, c.ground + 1.1, c.z); }, ease: 7 },
    { fov: 56, lens: 0.015, boost: 0.3, flare: 0.6, light: 0.85, focus: (f, V) => V(56, 48, 37.5) },
  ], tall: [
    { fov: 42, lens: 0.05, boost: 0, flare: 0.25, light: 0.78, aim: (f, V) => { const c = f.me.chimp; return V(c.x, c.ground + 0.9, c.z); }, ease: 7 },
    { fov: 74, lens: 0.01, boost: 0.3, flare: 0.5, light: 1, aim: (f, V) => V(56, 43.5, 37.5), focus: (f, V) => V(56, 48, 37.5) },
  ] },
  arena: { map: 'arena', begin: 'q.finale?.dispose(); q.finale = null; g.trip = null; q.tell();', list: [
    { fov: 40, lens: 0.07, aim: (f, V) => { const c = f.outs[0].chimp; const [s, k] = f.road; return V(c.x + 0.25 * k, c.ground + 1, c.z - 0.25 * s); } },
    // Forfra, helt lavt og mellom de to fremste vaktene, så ansiktene synes.
    { fov: 36, lens: 0.06, boost: 1.5, eye: (f, V) => { const c = f.outs[0].chimp; const [s, k] = f.road; return V(c.x + 4.6 * s + 0.5 * k, c.ground + 0.7, c.z + 4.6 * k - 0.5 * s); },
      aim: (f, V) => { const c = f.outs[0].chimp; return V(c.x, c.ground + 0.95, c.z); }, focus: (f, V) => { const c = f.outs[0].chimp; const [s, k] = f.road; return V(c.x + 0.3 * s, c.ground + 0.7, c.z + 0.3 * k); } },
    { fov: 32, lens: 0.05, aim: (f, V) => { const p = f.game.quest.fight.offering.cage.position; return V(p.x, p.y + 0.4, p.z); }, focus: (f, V) => { const p = f.game.quest.fight.offering.cage.position; return V(p.x, p.y + 0.4, p.z + 0.2); } },
    { fov: 54, lens: 0.05, boost: 1, aim: (f, V) => V(33, f.floor + 1.55, 40.3), focus: (f, V) => (f.t < 2.2 ? V(f.pip.chimp.x, f.floor + 0.7, f.pip.chimp.z) : V(33, f.floor + 2.4, 40.3)), ease: 3 }, // skarpt på Pip først, så på bøddelen
  ] },
  illusjon: { map: 'arena', begin: `q.finale?.dispose(); q.finale = null; g.trip = null; q.between = false; await T.run(1); await real(2500); await T.run(1);
    const { offering } = q.fight; if (offering?.kiki) offering.kiki.root.visible = false;
    const { IllusionFilm } = await import('/verden/illusjonsfilm.js'); q.finale = new IllusionFilm(g, q.group, () => {});`, list: [
    { fov: 30, lens: 0.05 },
    { fov: 44, lens: 0.05, boost: 1, eye: (f, V) => V(33.15, f.floor + 0.42, 37.7 + 0.03 * f.t), aim: (f, V) => V(32.9, f.floor + 1.12, 40.5), focus: (f, V) => V(33, f.floor + 0.7, 40.4) },
    { fov: 46, lens: 0.035, boost: 1, eye: (f, V) => V(33.5, f.floor + 1.15, 45.2 - 0.06 * f.t), aim: (f, V) => V(33, f.floor + 2, 32) },
    { fov: 48, lens: 0.035, boost: 1, eye: (f, V) => V(33.3, f.floor + 0.85, 45 - 0.05 * f.t), aim: (f, V) => V(33, f.floor + 2.9, 32) },
    { fov: 44, lens: 0.05 },
  ] },
};
