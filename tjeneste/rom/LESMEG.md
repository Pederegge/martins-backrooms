# Rommene der venner spiller sammen

Tjenesten er ikke lagt ut. Tavla «Play with friends» i lobbyen vises først når `ROOMS` i `verden/rom.js` har en adresse.

- `rom.js`: tjenesten, en Cloudflare Worker med ett Durable Object for hvert rom.
- `wrangler.toml`: oppsettet.
- `prov.mjs`: prøver alt lokalt uten konto. Se øverst i fila.

## Slik virker det

- En åpner et rom og får en kode på seks sifre. Bare de som taster koden, kommer inn, og høyst fire.
- Alle kobler seg til tjenesten og aldri til hverandre. Derfor får ingen se IP-adressen til de andre.
- Ingen skriving og ingen egne navn. Navnet følger plassen i rommet (Rocket, Biscuit, Turbo og Noodle), eller kontoen, der det er fra ordlistene.
- Prating er av til en voksen slår den på, se under.
- Den som har vært der lengst, er vert. Verten kan låse rommet og ta ut noen, og da låses det samtidig. Går verten, tar den neste over.
- Ryker nettet, prøver spillet i rundt 20 sekunder å komme tilbake til det samme rommet.

## Den åpne lobbyen

Her møtes spillere som ikke kjenner hverandre. **Den er stengt til Peder har sagt ja**, både på tjenesten og i spillet.

- Tjenesten: hemmeligheten `AAPEN`. Finnes den ikke, er lobbyen stengt. Er den et ord, slipper bare de med ordet inn, og er den `alle`, er den åpen.
  - Prøve med familien: `npx wrangler@latest secret put AAPEN`, og skriv et ord. Åpne så siden med `?family&apen=<ordet>` én gang på hver brille.
  - Stenge med en gang: `npx wrangler@latest secret delete AAPEN`. Alle som er inne, kobles fra, og ingen kommer inn igjen. Det trengs ingen ny utgave av spillet.
- Spillet: `FOR_ALL` i `verden/rom.js` må være sant før knappen vises for alle.
- Stengt i landene i `SHUT` i `aapent.js`, nå Storbritannia. Landet kommer fra Cloudflare og lagres ikke.
- Fordeleren setter deg i rommet med flest folk der hele laget får plass. Det er fire i hvert rom, og et nytt åpnes når det trengs.
- Går du inn i en portal, er du ute av den åpne lobbyen og tilbake i rommet til laget ditt. Fremmede blir aldri med inn i en modus.
- Ingen tale, heller ikke for laget. Tjenesten lukker forbindelsen til den som sender lyd.
- Mellom fremmede går bare plasseringen, utseendet, evnen til et monster og tre apelyder. Alt annet stoppes i tjenesten. Leker, hatter og møbler flyttes bare hos deg selv, så de kan ikke brukes til å skrive eller tegne til andre.
- Det er ingen vert, og ingen kan ta ut andre. Blokkerer du noen, blir dere borte for hverandre med en gang, og neste gang også. De andre merker ingenting.
- Kommer en fremmed tett på, blir den gjennomsiktig.

Hva som lagres:
- Brillene får et tilfeldig nummer, signert av oss. Det ligger bare på brillene. Vi ser det når du kobler til, men lagrer det ikke. Sletter du nettleserdataene, får du et nytt.
- Melder noen fra, lagres et merke regnet ut av nummeret, merket til den som meldte fra, rommet, tiden og grunnen, i 90 dager som før. I tillegg husker fordeleren de to merkene i ett døgn for å telle.
- Har tre ulike spillere meldt fra om den samme på ett døgn, er den ute av den åpne lobbyen i et døgn. Nummer som er yngre enn ti minutter, teller ikke. Merket til den som er ute, slettes når døgnet er over, senest en time etterpå.
- Fordeleren vet hvor mange det er i hvert rom, og ikke hvem.
- Steng ute noen for godt ved å legge merket (`mot` i meldingen) inn i `STENGT`.

E-post når noen melder fra: ta bort # foran `[[send_email]]` i wrangler.toml når domenet er hos Cloudflare, og sett adressen med `npx wrangler@latest secret put TIL`. Uten det lagres meldingen, men ingen får beskjed. Ikke prøvd med ekte e-post.

Gjenstår: prøving av e-posten, og prøving på den ekte tjenesten og i ekte briller.

## Personvern

- Rommet lagrer ingenting, bortsett fra når noen melder fra om en spiller, se under. Mens man er inne, husker rommet plassen, apen, hatten og klærne. Når den siste går, er alt borte.
- Rommene legges i EU. Cloudflare ser IP-adressen når noen kobler til. Hos oss brukes den bare til å telle forsøk i ett minutt.
- Før den åpnes for andre enn familien: få den med i personvernerklæringen, sammen med topplista.

## Prating

Lyden går gjennom det samme rommet som alt annet, i pakker på 60 millisekunder (Opus, 24 kbit i sekundet). Ingen kobler seg til hverandre, så IP-adressene er skjult også her. Pakkene sendes rett videre og lagres aldri, verken her eller i brillene.

Tre ting må stemme før noen kan snakke eller høre andre:
1. `TALE` i wrangler.toml åpner for spilleren. Tom er av for alle, en liste med spillere (feltet `who` i beviset) er bare for dem, og `alle` er alle med konto. **Den skal ikke settes til mer enn familien før Peder har sagt ja til reglene.**
2. Kontoen har ja til tale fra en voksen. Det står i beviset, som er signert, se tjeneste/bevis.js. `BEVIS` er den samme hemmeligheten som i tjenesten til topplista.
3. En voksen har slått den på i brillene, på forsiden. Knappen er bare der på lenken med `?tale` til den slippes for flere, se `VOICE` i verden/tale.js. Da ber også nettleseren om lov til å bruke mikrofonen.

- Mikrofonen er bare i bruk når noen i rommet kan høre den, og slippes helt når den slås av. Et merke foran øynene viser om den er på, i bruk eller av. Venstre stikke inn, M på tastaturet eller knappen på tavla slår den av og på.
- Alle kan dempe hverandre på tavla. Da stopper lyden i tjenesten. Dempingen følger spilleren ut og inn igjen, så lenge du selv er i rommet. Verten kan fortsatt ta ut noen.
- Stemmen kommer fra apen. Er dere på hver deres bane, høres den som på radio.
- De uten tale får aldri lyden. De hører apelyder når noen prater, og roper selv med hånden foran munnen (N på tastaturet).
- Lyd vi ikke lagrer, kan vi heller ikke høre på etterpå. Det finnes ingen måte å melde fra om noe som ble sagt.
- Koster: å snakke hele tiden er rundt 3000 forespørsler i timen, omtrent like mye som to spillere bruker på å røre seg. Skulle det bli for tregt, er Cloudflare Realtime alternativet (WebRTC, 1000 GB gratis i måneden og så 0,05 dollar per GB, sjekket 26.12.2026).

## Gjetting og tull

- Det finnes 900 000 koder, og ett nett får 20 forsøk i minuttet.
- For lange eller for mange meldinger lukker forbindelsen.
- Spillet viser bare aper, hatter og klær som finnes i spillet, og kaster alt annet.
- Alt en spiller sier om seg selv, kan jukses med. Det gjelder også i modusene, så det som teller, bestemmes hos verten.

## Pris (sjekket 26.12.2026)

Gratis opp til 100 000 forespørsler og 13 000 GB-sekunder om dagen, der 20 meldinger teller som én forespørsel. Hver spiller sender høyst ti plasseringer i sekundet. Det holder til rundt 28 timer med to spillere i et rom om dagen, eller 14 timer med fire. Blir det mer, kommer ingen inn før kl. 01 norsk vintertid. Neste trinn er 5 dollar i måneden og holder til rundt 280 slike timer med to i måneden før man betaler litt mer for hver time. Kilde: https://developers.cloudflare.com/durable-objects/platform/pricing/

## Legge den ut

Det er den samme kontoen som til topplista. I mappen `tjeneste/rom/`:

1. `npx wrangler@latest login`, hvis det ikke er gjort for topplista.
2. `npx wrangler@latest deploy`. Den skriver adressen, som slutter på `workers.dev`.
3. Sett adressen inn som `ROOMS` i `verden/rom.js`, med `wss://` foran i stedet for `https://`. Prøv på testlenken med to briller, og legg ut som vanlig.

`PROVE` skal aldri settes på den ekte tjenesten. Den slipper inn prøvene. At rommene havner i EU, kan først prøves på den ekte tjenesten, for det er slått av i prøvene.

Får spillet en ny adresse, må den inn i `ORIGINS` i `rom.js`. Endres meldingene, økes `PROTO` både der og i `verden/rom.js`.

## For spillmodusene

`game.together.room` er rommet, og `game.together.guests` er vennene, med `x`, `z`, `head`, `hands`, `name` og `shown`.

- `room.leads` er sant hos den ene som kjører botene og reglene.
- `room.tell('navn', data)` sier noe til alle de andre, og `room.hear('navn', (data, seat) => {})` hører det. `seat` settes av tjenesten og kan ikke forfalskes.
- `room.on('kom' | 'borte' | 'inne' | 'ut', …)` sier fra når noen kommer og går. Er `room.boss` en annen etter «borte», har noen tatt over.

## Blokkere og melde fra

Trykk på ! ved navnet på tavla i lobbyen. Det virker for spillere med konto. De uten har ikke noe som kan kjennes igjen, og dem kan man dempe eller la verten ta ut.

- Blokkere: lyden stopper begge veier med en gang. Er det verten som blokkerer, må den andre ut, og rommet låses. Etterpå kommer de to aldri inn i samme rom. Den som kommer sist, får ikke bli. Den blokkerte får bare vite at rommet er låst.
- Lista ligger på brillene og følger kontoen. Den oppheves på tavla, under «Blocked». Rommet får den når man går inn.
- Melde fra: man velger en av fem grunner, og `ape-toppliste` lagrer hvem, hvilket rom, når og grunnen i tabellen `melding`. Ingen lyd og ingen tekst. Den slettes etter 90 dager. Hver spiller kan melde fra om den samme én gang så lenge de er inne.

Se meldingene, de nyeste først. Grunnene er 0 stygge ord, 1 mobbing, 2 spurte om private ting, 3 voksenprat og 4 noe annet:

`npx wrangler d1 execute ape-toppliste --remote --command "SELECT datetime(tid/1000,'unixepoch') AS naar, * FROM melding ORDER BY tid DESC LIMIT 50"`

Steng ute en spiller ved å legge `mot` fra meldingen inn i `STENGT` i wrangler.toml, og kjør `npx wrangler deploy`. Den som er inne, blir der til den går ut.

Ingen får beskjed når det kommer en melding. Noen må se etter. Før det åpnes for andre enn familien, må det avgjøres hvem det er og hvor ofte, eller settes opp en e-post til en adresse Peder velger. Det siste krever et eget domene hos Cloudflare.
