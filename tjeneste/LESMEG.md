# Kontoene og topplista for hele verden

Tjenesten ligger på https://ape-toppliste.apeduction.workers.dev fra 27.12.2026. Spillet bruker den bare på briller der spillet er åpnet med `?family` én gang, se `verden/familie.js`. Der får tavla i lobbyen knappen «Play the world». Alle andre sender ingenting.

- `tjeneste.js`: tjenesten, en Cloudflare Worker. Den bruker satsene i `verden/satser.js`, de samme som spillet.
- `bevis.js`: beviset en spiller viser i rommene i `rom/`.
- `skjema.sql`: databasen (Cloudflare D1).
- `wrangler.toml`: oppsettet.
- `prov.mjs`: prøver alt lokalt uten konto. Se øverst i fila.

## Hva spillerne møter

- Uka: høyst 30 spillere med omtrent like mange poeng fra før. Den begynner på nytt mandag, norsk tid kl. 01 om vinteren og 02 om sommeren.
- Dagens utfordring: den samme for alle, og den beste runden teller.
- Alle tider: de tre øverste, deg selv og dem rundt deg.
- Venner: en gruppe på høyst 30, med en kode på seks sifre som man gir til hverandre selv.

## Kontoen

- En konto er et navn fra ordlistene, apen, poengene og det spilleren har samlet. Ingen e-post og ikke noe passord.
- Koden på tolv sifre er måten å logge inn på nye briller. Den kan vises igjen under «My account» så lenge man er logget inn ett sted. Er den borte, og brillene også, er kontoen borte.
- «New code» gir en ny kode og logger ut alle andre briller. Høyst åtte briller kan være inne samtidig.
- Det man har fra før, blir med når kontoen lages: høyst 3000 poeng til sammen og 500 i uka. Det slutter 1. februar 2027 (`BEFORE_ENDS`), så ingen kan finne på en fortid.
- På egne briller følger tingene med: pungen, butikktingene, samleboka, rekordene, låsene, trehytta, materialene og historien. `verden/flytting.js` sier hva og hvordan. Hos en venn teller bare poengene.
- Har to briller endret noe hver for seg, legges alt man har samlet sammen. Det det bare kan være én av, som trehytta, blir den som ble lagret sist.
- Flere på de samme brillene kan ha hver sin konto. De deler fortsatt pung og ting der.

Meta: `/meta` knytter kontoen til Meta-kontoen og logger inn med den. Den er av til hemmeligheten `META` er satt til `OC|appnummer|hemmelighet`. Den krever et engangstall fra Meta, og det gir Meta i dag bare til vanlige apper. En nettapp i butikken får bare et nummer uten bevis, og det er ikke nok til å logge inn. Kilder: https://developers.meta.com/horizon/documentation/native/ps-ownership og https://developers.meta.com/horizon/documentation/web/ps-iap/

Rommene: `pass()` i `verden/nett.js` gir et bevis som varer i ti minutter, og `readPass(env.BEVIS, tekst)` i `bevis.js` gir `{ who, name, ape, voice }`. `voice` er fra den eldre veien til tale, som spillet ikke bruker lenger.

## Personvern

Dette lagres, og ikke noe mer:

| Hva | Hvorfor | Hvor lenge |
| --- | --- | --- |
| Tilfeldig nummer, tallene bak navnet, apen | så lista kan vise deg | til du sletter kontoen, eller ett år etter sist du var innom |
| Poeng til sammen | alle tider-lista | det samme |
| Poeng i uka og i dagens utfordring | ukelista og dagslista | fem uker og åtte dager |
| Gruppekoden | vennelista | til du går ut |
| Det du har samlet og rekordene | så det følger med til nye briller | som kontoen |
| Hvilke briller som er logget inn, som tilfeldige numre | så de kan logges ut | til de logges ut |
| Koden, forseglet, og om en voksen har sagt ja til tale | innlogging og rommene | som kontoen |

- Navnene settes sammen av ordlistene i `satser.js`. Ingen kan skrive noe selv. Bokstavene fra lobbyen sendes aldri, heller ikke de i rekordlistene.
- Ingen e-post, alder eller IP-adresse lagres av oss. Cloudflare ser IP-adressen når noen kobler til, og den brukes til å telle forsøk i ett minutt.
- En voksen må si ja først. Regnestykket holder små barn unna, men beviser ikke at det er en voksen. `samtykke` i databasen sier hvordan det ble gitt, og `alder` er en gruppe, begge klare til en ordentlig løsning.
- «Delete account» sletter alt med en gang, på alle briller.
- Databasen lages med `--jurisdiction=eu`, så den blir liggende i EU. Det kan bare velges når den lages.
- Før andre enn familien får lage konto: et nøytralt spørsmål om aldersgruppe, et samtykke som holder, en kort personvernerklæring, og noen som kan jussen. Aldersgrensen i Norge er 13 år, og den er foreslått hevet til 15.

## Meldinger om feil i spillet (på fra utgaven etter 28.12.2026)

Knappen «Something went wrong» på forsiden og i pausemenyen, og feil spillet merker selv når en voksen har sagt ja. Koden er `verden/varsel.js` og `feil.js` her. Hva som kan være med, står i `verden/feilord.js`: utgave, sted, type maskin, briller eller skjerm, valget spilleren gjorde, og selve feilen uten adresser, lange tall og tekst i anførselstegn. Ikke navn, konto, IP-adresse eller klokkeslett. Like meldinger samme dag er én rad med et antall. Alt slettes etter 90 dager.

Peder sa ja 28.12.2026. Skal den slås på et nytt sted, er rekkefølgen: personvernsiden og `verden/parents.html` sier hva som sendes, `skjema.sql` kjøres på nytt og tjenesten legges ut (se under), og til slutt settes `ON` i `verden/varsel.js` til sann.

Les listen: `npx wrangler@latest d1 execute ape-toppliste --remote --command "SELECT utgave, sted, maskin, vr, hva, tekst, SUM(antall) AS n FROM feil GROUP BY 1, 2, 3, 4, 5, 6 ORDER BY n DESC LIMIT 40"`

## Hva spillerne synes

«TELL US» i pausemenyen spør om stedet er gøy, og så hva som burde vært annerledes. Etter en modus, og når historien er over, spør regnskapet det samme én gang for hvert sted til siden lukkes. Valgene står i `verden/feilord.js`, og svarene går samme vei og ligger i samme tabell som feilene. En feil følger aldri med et slikt svar.

Peder leser alt på `/svar` på tjenesten (`svarside.js`), med et passord. Brukernavnet kan være hva som helst. Siden finnes ikke før hemmeligheten er satt: `npx wrangler@latest secret put TALL`. Tjenesten må legges ut før spillet, for den gamle avviser de nye valgene.

## Juks

Spillet kjører hos spilleren, og koden er åpen, så juks kan ikke stoppes helt. Dette gjør det lite verdt:

- Spillet sender hva som er gjort, ikke poeng. Tjenesten regner selv, med tak på hver runde.
- Hver spiller får bare plass til 40 nye poeng i minuttet, og høyst 2500 på en gang.
- Hver pakke har et nummer og telles én gang. Nøkkelen til hver brille er signert av tjenesten.
- De samme brillene kan spørre høyst 40 ganger i minuttet (`TAKT`), og høyst 1500 kontoer kan ha noe lagret (`SAVES`), så databasen ikke går full.
- En konto uten poeng slettes etter en måned.
- Koder kan gjettes ti ganger i minuttet fra samme nett, og det finnes tusen milliarder av dem.
- Det man har samlet, kan jukses med. Det synes bare hos en selv og gir ikke plass på lista.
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
5. `openssl rand -hex 32 | npx wrangler@latest secret put HEMMELIG`. Den må aldri byttes, for da slutter alle koder og innlogginger å virke.
6. Lag en `BEVIS` på samme måte, og legg den samme verdien inn i `rom/` også.
7. Sett adressen inn som `SERVER` i `verden/nett.js`, prøv på testlenken, og legg ut som vanlig.

Prøv etterpå at det virker på ordentlig: `node ekte.mjs`. Den lager to spillere og sletter dem igjen. `BEVIS` kan ikke leses ut. Må den lages på nytt, settes den nye i begge tjenestene samtidig.

`PROVE` skal aldri settes på den ekte tjenesten. Den slipper inn prøvene.
