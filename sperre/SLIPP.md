# Før spillet åpnes for alle

## Klart til å åpne når

1. Sperren er grønn på akkurat den commiten som skal ut, og `vakt.sh` er grønn etterpå.
2. To hele gjennomspillinger i ekte Quest 3 på den samme utgaven, uten krasj, uten å sitte fast og uten tapt lagring. Den ene varer minst 45 minutter i ett strekk.
3. Måleren viser 72 bilder i sekundet på hvert sted i ekte briller. Kravet i butikkene er 60 på Quest og 72 på Pico og Steam Frame. Er et sted mellom 60 og 72, rettes det før spillet legges ut på Pico og Steam.
4. Minst fem voksne eller familier som ikke har sett spillet før, har prøvd det, og fire av fem kommer forbi havet uten hjelp.
5. Ingen av dem må stoppe på grunn av kvalme den første halvtimen.
6. Ingen kjente feil som stopper spillet, sletter noe, viser noe privat eller lar fremmede nå et barn.
7. Personvern, vilkår og Credits stemmer med det utgaven gjør.
8. Det er prøvd å gå tilbake til forrige utgave, og det tok under ti minutter.

Etter at en utgave er valgt, tas bare feil fra punkt 6 inn. Hver slik retting gir ny sperre og en ny kort runde i brillene.

## Gå tilbake

- GitHub Pages: reverser sammenslåingen (`git revert -m 1 <sammenslåingen>`), slå den inn og kjør `bash sperre/vakt.sh`. Spillet på en åpen forside henter den nye utgaven selv.
- apeduction.com: `npx wrangler@latest rollback` i mappen utgaven ble lagt ut fra. Det endrer ikke databasen.
- Databasen: D1 kan settes tilbake til et tidspunkt med `npx wrangler@latest d1 time-travel restore ape-toppliste --timestamp=<tid>`. Alt som er lagret etterpå, blir borte, så dette er siste utvei.
- Lagringen i brillene følger ikke med tilbake. Endres formen på den, må den gamle utgaven tåle den nye. `robust.cjs` prøver ødelagt lagring.

## Reservekopi

Koden ligger på GitHub. Nøkkelen til appen og `HEMMELIG` og `BEVIS` til tjenestene kan ikke lages på nytt, og skal ligge på to steder som ikke er i repoet. Databasen hentes ut en gang i uka med `npx wrangler@latest d1 export ape-toppliste --remote --output=<fil>`.
