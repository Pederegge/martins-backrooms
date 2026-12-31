// Ett liv: hele historien uten å dø. Går det galt, begynner du helt forfra.
// Turen lagres for seg selv, så «Continue» fører fortsatt til den vanlige historien.
import { loadMap } from './bane.js';
import { PLACES, dropTrip, readTrip } from './lagret.js';
import { ORDER } from './lett.js';
import { beat, clock } from './moduser.js';
import { enter } from './toppliste.js';

let last = null; // hvor du kom sist, så du får høre det når du begynner igjen

// Kartet du slapp på, eller det første. single er turen som er lagret, og er tom når du begynner forfra.
export async function map() {
  const trip = readTrip(true);
  const bane = await loadMap(trip && Object.hasOwn(PLACES, trip.map) ? trip.map : ORDER[0]);
  bane.single = trip ?? {};
  return bane;
}

export function hello(goal) {
  const text = last ? last : `One life.\n${goal}`;
  last = null;
  return text;
}

// Stormen er siste del av ruinbyen, men teller som et eget sted.
const placeOf = (quest) => (quest.chapter?.stage === 'båt' ? 'storm' : quest.bane.key);

export function lost(quest) {
  const place = placeOf(quest);
  dropTrip(true);
  beat('ettliv', { place: ORDER.indexOf(place) });
  enter('ettliv', { place: ORDER.indexOf(place) });
  last = PLACES[place] ? `You got to\n${PLACES[place]}.` : 'You died.\nTry again!';
}

export function won(quest) {
  dropTrip(true);
  const record = beat('ettliv', { time: quest.run }, ['time']);
  enter('ettliv', { time: quest.run });
  return `One life!\n${record ? 'New record: ' : ''}${clock(quest.run)}`;
}
