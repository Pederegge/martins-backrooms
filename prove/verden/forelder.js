// Ja fra en forelder til tale, for dem under 13. Kids Web Services bekrefter at forelderen er voksen, og tjenesten husker svaret.
// Her sendes e-posten videre én gang, og den lagres ikke. Se tjeneste/rom/forelder.js.
import { parentSays } from './alder.js';
import { FAMILY } from './familie.js';
import { askRooms } from './rom.js';

// Familien sier ja med et gangestykke, se tale-side.js. Med ?foreldre i adressen får de den samme veien som alle andre, så den kan prøves.
export const byMail = !FAMILY || new URLSearchParams(location.search).has('foreldre');

// Svarer 'stengt', 'nei', 'venter', 'voksen' (bekreftet, men ikke svart ennå), 'ja', 'venner' når jaet bare gjelder venner, eller 'borte' uten kontakt.
async function ask(what, more) {
  const answer = await askRooms(`forelder/${what}`, more);
  if (answer?.stand === 'ja') parentSays('post');
  if (answer?.stand === 'venner') parentSays('post-venner');
  return answer ?? { stand: 'borte' };
}

export const parentState = async () => (await ask('stand')).stand;
export const askParent = (epost) => ask('spor', { epost });
// Forelderen tar jaet tilbake. Slettes bare her når tjenesten har slettet det.
export async function takeBack() {
  const done = (await ask('av')).stand === 'nei';
  if (done) parentSays(false);
  return done;
}
