# Klippebordet

Siden der Peder klipper filmene i spillet og styrer kameraet selv: `https://pederegge.github.io/martins-backrooms/regi/`. Den kjører det ekte spillet, men rører ikke den lagrede turen og er aldri på nett med andre.

- `../verden/regi.js` er selve kameraet og klippene. Klippebordet og spillet bruker den samme filen.
- `../verden/regifiler.js` er filmene som er klippet om. Lim inn innholdet i `film-utsikt.json` slik: `export const EDITS = { ViewFilm: { … } };`. Navnet er klassen til filmen, og det står i `film` i filen.
- `scener.js` er filmene man kan velge, med `?film=navn`. En ny film trenger navn på bildene og en `start` som setter den i gang.
- Punktene er steder på kartet. En film som spilles der spilleren tilfeldigvis står (`gjensyn.js`), må først få punkter regnet fra midten av scenen.
- En film med opptak (`reel`) kan ikke klippes om før opptaket er slått av.
- Endrer du et bilde i filmen, gjelder klippene fortsatt, så lenge rekkefølgen på bildene er den samme.

## Scener som ikke er i spillet ennå, og fokus

- `?film=hand` er klippet med hånden til Produsenten. Alt den trenger, ligger i `regi/produsent/`, hentet med `bash regi/produsent/hent.sh <commit>`. `index.html` bytter ut `monstre/livsform.js` bare for denne scenen. Stolen står i null og ser mot +Z, så punktene i filen er målt fra den.
- Kilder: modellene, bildene og opptaket er laget for spillet. Lyden er satt sammen av CC0-opptak fra freesound.org, se `sperre/kilder.json` på grenen til Produsenten.
- En scene med `marks` i `scener.js` har dybdeskarphet, tegnet av `fokus.js`. Klippet får `focus: { stop, keys: [{ t, at, over }] }`: blenderen, og hvert skifte med tidspunkt, stedet som blir skarpt og sekundene det tar.
- Dybdeskarpheten er bare i klippebordet. I spillet må den bygges inn i filmen, og i brillene finnes den ikke.
