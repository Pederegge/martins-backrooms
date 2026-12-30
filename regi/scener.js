// Filmene man kan klippe. start setter i gang filmen på banen, slik spillet gjør det.
import { SCENE_TRIP } from './felles.js';

export const SCENES = {
  utsikt: {
    name: 'Toppen i solnedgang', film: 'ViewFilm', map: 'jungel', trip: SCENE_TRIP('jungel'),
    takes: ['Over kronene', 'Rundt toppen', 'Fram mot apene', 'Fire ansikter', 'Kiki', 'Bo', 'Bakfra, mot sola'],
    ready: (game) => Boolean(game.quest.chapter),
    async start(game, wait) {
      const { chapter: { top, life } } = game.quest;
      top.put(56, 30, Math.PI);
      top.jump(4, 6); // solnedgang
      top.hold(true);
      await wait(1500);
      for (let i = 0; i < 50 && life && !life.mates.length; i++) await wait(100);
      const { ViewFilm } = await import('../verden/utsikt.js');
      return new ViewFilm(game, top, life?.mates ?? [], () => {}); // de som bor her, er borte så lenge, ellers er alle der to ganger
    },
  },
  hand: {
    name: 'Hånden til Produsenten', film: 'HandFilm', map: 'romskip', trip: SCENE_TRIP('romskip', { sword: { owned: true, power: 3, blaster: true } }),
    takes: ['Hånden'], sound: 'produsent/produsent-hand-3.mp3', quiet: true, // bare lyden til klippet, ikke den fra banen
    async start(game) {
      const film = await import('./produsent/film.js');
      Object.assign(this, { marks: film.SPOTS, clip: film.clip, before: film.before }); // det man kan stille skarpt på med én knapp, og oppsettet det begynner med
      return film.start(game);
    },
  },
};
