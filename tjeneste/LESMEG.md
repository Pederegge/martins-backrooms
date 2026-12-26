# Topplista for hele verden

Tjenesten er ikke lagt ut, og spillet sender ingenting før `SERVER` i `verden/nett.js` har en adresse. Da får tavla i lobbyen knappen «Play the world».

- `tjeneste.js`: tjenesten, en Cloudflare Worker. Den bruker satsene i `verden/satser.js`, de samme som spillet.
- `skjema.sql`: databasen (Cloudflare D1).
- `wrangler.toml`: oppsettet.
- `prov.mjs`: prøver alt lokalt uten konto. Se øverst i fila.

## Hva spillerne møter

- Uka: høyst 30 spillere med omtrent like mange poeng fra før. Den begynner på nytt mandag, norsk tid kl. 01 om vinteren og 02 om sommeren.
- Dagens utfordring: den samme for alle, og den beste runden teller.
- Alle tider: de tre øverste, deg selv og dem rundt deg.
- Venner: en gruppe på høyst 30, med en kode på seks sifre som man gir til hverandre selv.

## Personvern

- Navnene settes sammen av ordlistene i `satser.js`. Ingen kan skrive noe selv, så ingen kan røpe hvem de er. Bokstavene fra lobbyen sendes aldri.
- Lagret om en spiller: en tilfeldig id, tallene bak navnet, apen, poeng, gruppekoden og når den sist var innom. Ingen e-post og ingen IP-adresse lagres av oss. Cloudflare ser IP-adressen når noen kobler til.
- En voksen må si ja først. Regnestykket holder små barn unna, men beviser ikke at det er en voksen.
- «Leave the world» sletter spilleren med en gang. Den som ikke har spilt på et år, slettes av seg selv.
- Databasen lages med `--jurisdiction=eu`, så den blir liggende i EU. Det kan bare velges når den lages.
- Før den åpnes for andre enn familien: lag en kort personvernerklæring, og la noen som kan jussen, se på samtykke for barn. Aldersgrensen i Norge er 13 år, og den er foreslått hevet til 15.

## Juks

Spillet kjører hos spilleren, og koden er åpen, så juks kan ikke stoppes helt. Dette gjør det lite verdt:

- Spillet sender hva som er gjort, ikke poeng. Tjenesten regner selv, med tak på hver runde.
- Hver spiller får bare plass til 40 nye poeng i minuttet, og høyst 2500 på en gang.
- Hver pakke har et nummer og telles én gang. Nøkkelen til hver spiller er signert av tjenesten.
- Dagens utfordring avviser tall ingen kan få.
- Ligaene er små og nye hver uke, så en som jukser, ødelegger bare for noen få i noen dager. Ingen premier har verdi utenfor spillet.

Dukker det opp en umulig spiller, slettes den for hånd: `npx wrangler d1 execute ape-toppliste --remote --command "DELETE FROM spiller WHERE total > ..."`.

## Pris (sjekket 26.12.2026)

Gratis opp til 100 000 forespørsler, 5 millioner leste og 100 000 skrevne rader om dagen. Anslått holder det til rundt 1000 spillere om dagen. Blir det mer, stopper lista til neste døgn, og spillet sender poengene da. Neste trinn er 5 dollar i måneden. Kilder: https://developers.cloudflare.com/workers/platform/pricing/ og https://developers.cloudflare.com/d1/platform/pricing/

## Legge den ut

Kontoen må lages av den som eier spillet. Resten kjøres i mappen `tjeneste/`:

1. `npx wrangler@latest login`
2. `npx wrangler@latest d1 create ape-toppliste --jurisdiction=eu`, og sett `database_id` fra svaret inn i `wrangler.toml`.
3. `npx wrangler@latest d1 execute ape-toppliste --remote --file=skjema.sql`
4. `npx wrangler@latest deploy`. Den skriver adressen, som slutter på `workers.dev`.
5. `openssl rand -hex 32 | npx wrangler@latest secret put HEMMELIG`
6. Sett adressen inn som `SERVER` i `verden/nett.js`, prøv på testlenken, og legg ut som vanlig.

`PROVE` skal aldri settes på den ekte tjenesten. Den slipper inn prøvene.
