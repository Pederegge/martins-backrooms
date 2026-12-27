// Hopper over filmen i starten, til du står i lobbyen.
exports.skipFilm = async (s) => {
  await s.run(3); // filmen er ikke i gang ennå
  for (let i = 0; i < 20 && !await s.ev(() => !T.game.quest.finale && !T.game.trip && T.game.quest.way); i++) {
    await s.ev(() => dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter', key: 'Enter', bubbles: true }))); await s.run(1.7);
    await s.ev(() => dispatchEvent(new KeyboardEvent('keyup', { code: 'Enter', key: 'Enter', bubbles: true }))); await s.run(0.4);
  }
  await s.ev(() => T.game.quest.way.finish());
};

// Slipper Mango ut av buret slik en spiller gjør: går bort, ser på platen og holder Space. Så rett til døra, til kraftfeltet er av.
exports.freeMango = async (s) => {
  if (!await s.ev(() => Boolean(T.game.quest.way?.cage && !T.game.quest.way.cage.free))) return;
  await s.ev(() => { const { root } = T.game.quest.way.cage, p = root.localToWorld(T.game.head.clone().set(0.2, 0, 1.4)); return T.walk(p.x, p.z, { limit: 25, near: 0.2 }); });
  await s.ev(() => { const { at } = T.game.quest.way.cage.lock; T.face(at.x, at.z, at.y); T.keys('Space'); });
  await s.run(3, { until: 'game.quest.way.cage.free' });
  await s.ev(() => T.keys());
  if (!await s.ev(() => T.game.quest.way.cage.free)) throw new Error('Buret til Mango gikk ikke opp');
  await s.run(20, { until: "game.quest.way.cage.state !== 'ut'" });
  await s.ev(() => { const { door } = T.game.quest.way.cage; return T.walk(door.x, door.z, { limit: 40, near: 1.5 }); });
  await s.run(12, { until: 'game.quest.way.cage.opened' });
  if (!await s.ev(() => T.game.quest.way.cage.opened)) throw new Error('Døra i lobbyen gikk ikke opp');
};
