// Hopper over filmen i starten, til du står i lobbyen.
exports.skipFilm = async (s) => {
  await s.run(3); // filmen er ikke i gang ennå
  for (let i = 0; i < 20 && !await s.ev(() => !T.game.quest.finale && !T.game.trip && T.game.quest.way); i++) {
    await s.ev(() => dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter', key: 'Enter', bubbles: true }))); await s.run(1.7);
    await s.ev(() => dispatchEvent(new KeyboardEvent('keyup', { code: 'Enter', key: 'Enter', bubbles: true }))); await s.run(0.4);
  }
  await s.ev(() => T.game.quest.way.finish());
};
