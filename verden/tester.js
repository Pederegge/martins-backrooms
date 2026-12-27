// Testdager. Med ?test i adressen får forsiden en knapp for hver bane, så ingen må spille alt på nytt for å prøve den ene.
// Turen lagres for seg, så den vanlige turen på samme briller står urørt.
export const TESTING = new URLSearchParams(location.search).has('test');

// Det du ville hatt med deg hit i historien.
const bring = (map, more = {}) => ({ map, lives: 5, time: 0, core: !['havet', 'bum'].includes(map), friends: null, sword: null, stage: null, skills: ['fart'], waiting: [], ...more });
const armed = { friends: [0, 1, 2], sword: { owned: true, power: 3, blaster: true } };

// Uten trip begynner stedet uten noe fra før. then er det som skal skje når du er framme.
export const STOPS = [
  { name: 'Start', map: 'martins-kart' },
  { name: 'The sea', map: 'havet', trip: bring('havet') },
  { name: 'The crooked houses', map: 'bum', trip: bring('bum') },
  { name: 'The ruined city', map: 'ruinbyen', trip: bring('ruinbyen') },
  { name: 'The storm', map: 'ruinbyen', trip: bring('ruinbyen', { stage: 'strand' }) },
  { name: 'The island', map: 'oya', trip: bring('oya') },
  { name: 'The copies', map: 'kopiene', trip: bring('kopiene') },
  { name: 'The arena', map: 'arena', trip: bring('arena') },
  { name: 'The spaceship', map: 'romskip', trip: bring('romskip', armed) },
  { name: 'The flight home', map: 'romskip', trip: bring('romskip', armed), then: (quest) => quest.launch() },
  { name: 'Secret: treetops', map: 'tretopp', trip: bring('tretopp') },
  { name: 'Secret: blocks', map: 'klosser', trip: bring('klosser') },
  { name: 'Secret: lava', map: 'lava', trip: bring('lava', armed) },
  { name: 'Secret: kitchen', map: 'kjokken', trip: bring('kjokken') },
  { name: 'Secret: rooftops', map: 'takene', trip: bring('takene', armed) },
  { name: 'Secret: the moon', map: 'maane', trip: bring('maane', armed) },
  { name: 'The big jungle', map: 'jungel', trip: bring('jungel') },
  { name: 'Above the trees', map: 'krone', trip: bring('krone') },
];
