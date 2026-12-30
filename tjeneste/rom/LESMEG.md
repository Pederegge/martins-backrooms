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

## De åpne stedene: lobbyen, Sandbox og jungelen

Her møtes spillere som ikke kjenner hverandre. **De er stengt til Peder har sagt ja**, både på tjenesten og i spillet.

- Tjenesten: hemmeligheten `AAPEN`. Finnes den ikke, er lobbyen stengt. Er den et ord, slipper bare de med ordet inn, og er den `alle`, er den åpen.
  - Prøve med familien: `npx wrangler@latest secret put AAPEN`, og skriv et ord. Åpne så siden med `?family&apen=<ordet>` én gang på hver brille.
  - Stenge med en gang: `npx wrangler@latest secret delete AAPEN`. Alle som er inne, kobles fra, og ingen kommer inn igjen. Det trengs ingen ny utgave av spillet.
- Spillet: `FOR_ALL` i `verden/rom.js` må være sant før knappen vises for alle.
- Stengt i landene i `SHUT` i `aapent.js`, nå Storbritannia. Landet kommer fra Cloudflare og lagres ikke.
- Hvert rom er på ett sted. Fordeleren setter deg i rommet på det stedet med flest folk, så lenge hele laget får plass. Det er plass til 24 i hvert rom i lobbyen og i jungelen og åtte i Sandbox (`seatsOf` i `aapent.js`, og `placesIn` i `verden/rom.js`), og et nytt åpnes når det trengs. Et lag er høyst fire.
- Modusene er også åpne steder (`ROUNDS` i `aapent.js`): `sted=duell` finner en runde med plass til hele laget, og åpner en ny når de andre er fulle. Med `bare=1` er runden bare for laget. Meldingene i en runde vaskes i `cleanNews`, så setninger ikke går gjennom.
- To som møtes på et åpent sted, kan bli et lag (`{ t: 'lag', seat }`) når begge har sagt ja. De får ikke et rom med kode, så reglene for tale med fremmede gjelder fortsatt.
- Merk om antallet: Spillet må være ute med 24 farger (`NAMES` i `verden/rom.js`) før tjenesten legges ut med så mange plasser. Hvordan brillene klarer å tegne så mange, står i `verden/flertall.js`.
- Drar du et annet sted, er du ute av det åpne rommet og tilbake i rommet til laget ditt.
- I lobbyen går bare plasseringen, utseendet, evnen til et monster, tre apelyder og praten mellom fremmede. Leker, hatter og møbler flyttes bare hos deg selv.
- I Sandbox deler alle i rommet lekene, monstrene og apene. Bonks er alltid av. Banen er tilfeldig og lik for alle i rommet.
- I jungelen er alle på besøk i basen til den som kom først. Bare den og laget kan bygge og ta ned, og det stoppes både i tjenesten og i spillet. Går den, er det basen til den neste. Ingens egen base endres av et besøk.
- Både leker og det laget bygger, kan i prinsippet brukes til å lage tegn og ord, som i andre byggespill. Da er det blokkering og melding som gjelder.
- Ingen kan låse rommet, og ingen kan alene ta ut andre. Blokkerer du noen, blir dere borte for hverandre med en gang, og neste gang også. De andre merker ingenting.
- Kommer en fremmed tett på, blir den gjennomsiktig.
- Er noen til bry, kan rommet flytte den: pausemenyen, PLAYERS, navnet, MOVE THEM OUT. Da dempes den med en gang for den som trykket, og er to enige, flyttes den til et annet rom og kommer ikke tilbake til det samme på ti minutter. Ingen trenger å følge med på dette.
  - Så det ikke kan brukes til å fryse noen ut: et lag har én stemme til sammen, laget til den som flyttes blir med, ingen får vite hvem som stemte eller at det stemmes, og det er ingen straff. En stemme gjelder i tre minutter, nummeret må være ti minutter gammelt, dere må ha vært sammen i 20 sekunder, og man kan stemme mot høyst tre på ti minutter.
  - To venner som lar være å gå inn som lag, regnes som to. Da kan de få en tredje flyttet, men ikke mer enn det. Er det bare to i rommet, er det blokkering som gjelder.
  - Reglene står i `vote` i `aapent.js`. Stemmene er borte når den som stemte går, og regnes ikke som meldinger.

### Tale med fremmede

- Egen bryter: hemmeligheten `TALE_APEN`. Bare `alle` slår den på. Finnes den ikke, er de åpne stedene uten tale. `npx wrangler@latest secret put TALE_APEN` slår på, og `secret delete TALE_APEN` slår av for alle som kommer inn etterpå.
- For dem over 13. Spillet spør om fødselsåret første gang og lagrer bare om du er over 13, på brillene (`verden/alder.js`). Den som fyller 13 i år, regnes som yngre, for vi spør ikke om datoen. I Meta-utgaven kommer svaret fra aldersgruppen hos Meta. De over 13 snakker da uten å vente på foreldresjekken. Er aldersgruppen ukjent, er talen med fremmede av, og de spiller ellers med som vanlig.
- Under 13 trengs ja fra en voksen. Familien svarer på et gangestykke på forsiden med `?family`. Alle andre går gjennom foreldresjekken under, og da er det svaret i tjenesten som gjelder, ikke det brillene sier.
- Alderen er det spilleren selv som oppgir. Tjenesten kan ikke kontrollere den.
- Lyden går til laget ditt overalt. Ellers går den bare til dem som er nærmere enn 14 meter, eller ni når det er flere enn åtte i rommet, på samme sted, har tale, og ikke har dempet eller blokkert deg.
- Det siste minuttet av praten til hver spiller ligger i minnet i tjenesten, og bare det noen kunne høre. Går spilleren, er det borte.
- Demp, blokker og meld fra i pausemenyen, under PLAYERS. Den nærmeste står øverst. Tavla i lobbyen virker også.
- Hør lyden fra dem som er meldt: sett hemmeligheten `KONTROLL` til et langt, tilfeldig ord, og bruk `hor.mjs`. Uten `KONTROLL` kommer ingen til lyden.

### Åpent for alle, med tale for dem over 13

Valgt av Peder 29.12.2026. Oppskriften for å åpne og stenge ligger i `publisering/tekster/aapning-oppskrift.md`.

- Spillet: `FOR_ALL = true` og `STRANGERS_TALK = true` i `verden/rom.js`. `FOR_ALL` åpner også rommene med kode for alle.
- Tjenesten: `AAPEN` og `TALE_APEN` er begge `alle`. `KONTROLL` må være satt, ellers kan ingen høre det som meldes. `TIL` er adressen som får e-post.
- Alderen er det spilleren svarer selv på nettsiden. I Meta-utgaven kommer den fra Meta.
- De under 13 kan leke med fremmede, men verken hører eller høres av dem. Vennene fra rommet med kode hører hverandre overalt (`flokk`). Gangestykket i familien gjelder bare venner.
- Bare lobbyen og lekene, uten tale mellom fremmede: slett `TALE_APEN`. Vennene hører hverandre fortsatt. Teksten i spillet følger ikke med, så sett også `STRANGERS_TALK = false` ved neste utgave.
- Det bare venner hører, tas det aldri vare på, heller ikke når noen melder fra.
- Prøvd lokalt i `prov.mjs`, `sjekk-aapent.mjs` og `venner/aapning.cjs`.

### Full lobby uten 24 spillere

`ORD=<ordet> node fyll.mjs lobby 23` fyller rommet med aper som går i ring rundt den første ekte spilleren, også mot den ekte tjenesten. Slik prøves en full lobby i brillene uten å åpne for noen. Den slutter av seg selv etter ti minutter.

### Foreldresjekken

Koden er i `forelder.js` her og i `verden/forelder.js`. **Av så lenge en av de fire hemmelighetene mangler.** Prøvd mot en etterligning i `prov.mjs`, ikke mot Kids Web Services selv.

1. Barnet skriver e-posten til en forelder på forsiden, under Voice chat. Tjenesten sender den videre til Kids Web Services (Epic) sammen med et tilfeldig merke, og lagrer den ikke.
2. Forelderen bekrefter hos dem at hen er voksen, og kommer til `/forelder/ja`. Der står det hva det gjelder, og svaret er ja eller nei. Å åpne siden lagrer ingenting, og hvert spørsmål kan bare besvares én gang.
3. Tjenesten lagrer merket til brillene, ja, og når. Siden viser en lenke som tar det tilbake, og det kan også gjøres i spillet. Prater barnet da, stopper praten innen et minutt.

- Kids Web Services sier bare at noen er voksen. Svaret på `/forelder/svar` alene slår derfor aldri på talen.
- Kommer ikke forelderen til siden vår, for eksempel fordi hen er bekreftet fra før, er talen av. Det må prøves med `navn+verified@` i testdelen.
- Spørsmål uten svar slettes etter sju dager. Tre e-poster i døgnet fra samme brille, og seks fra samme nett.
- Hemmelighetene, `npx wrangler@latest secret put <navn>`: `KWS_ID` og `KWS_NOKKEL` (client id og secret), `KWS_SVAR` (webhook secret) og `KWS_RETUR` (verification secret). De er ulike i testdelen og den ekte. Står det en annen adresse i portalen, settes den i `KWS_API` og `KWS_AUTH`.
- Prøve som familien: legg til `&foreldre` i adressen. Da kommer e-posten i stedet for gangestykket.
- Slå av for alle: `npx wrangler@latest secret delete KWS_ID`. De som alt har ja, beholder det. `TALE_APEN` slår av all tale med fremmede, og `TALE_VENNER` i wrangler.toml talen i rom med kode.

### Taket på kostnaden

Rommene koster mest, også når det er få i dem. Fordeleren teller timene de er åpne. 4600 timer i måneden er rundt 500 kroner med åtte som rører seg og snakker. Et rom med 24 teller som 1,73 timer, og et med én som 0,68 (`tak.js`), så taket er det samme uansett hvor fulle rommene er (regnet ut 29.12.2026 fra prisene under, ikke målt). Når 80 prosent er brukt, er det høyst 12 åpne rom på likt, og over taket høyst 3. Da står det FULL RIGHT NOW på tavla, og spillet prøver igjen hvert tolvte sekund. Praten slås ikke av. Taket er altså mykt: tre rom med 24 i, døgnet rundt, teller som rundt 3800 timer i måneden, så det kan i verste fall bli opp mot det dobbelte. Rommene med kode telles med, men stoppes aldri: er de mange, blir det færre åpne rom. Fordeleren får et merke for rommet og hvor mange som er der, ikke koden eller hvem.

Så lenge kontoen er på gratisutgaven, koster ingenting, men døgnet er lite: 28 timer med åpne rom, eller rundt 70 timer der noen rører seg og prater (1400 forespørsler i timen, målt i to nettlesere og regnet ut 29.12.2026, ikke målt hos Cloudflare). `MANGE` i wrangler.toml er hvor mange som kan være på de åpne stedene til sammen. Med 8 inne hele tiden varer det over fem timer. Er det fullt, får nye vite det og spiller med botene, og de slipper inn når noen går. Et lag deles ikke, og den som var inne for under halvannet minutt siden, slipper inn igjen. Rommene teller meldingene de får, så det er det virkelige forbruket som gjelder, ikke et anslag. Se det med `curl -H "x-kontroll: $KONTROLL" <adressen>/opptak/bruk`: `brukt` er delen av døgnet, `inne` er hvor mange som er der. På de åpne stedene samles to plasseringer (fire når ingen er nær) og to lydpakker i hver melding. Er alt brukt, stopper også rommene med kode til kl. 01 norsk vintertid. Derfor står `PLAN = "gratis"` i wrangler.toml. Da slipper ingen nye inn på de åpne stedene når 60 prosent er brukt (`dayShare` i `tak.js`). De som er inne, blir der. På Workers Paid tas linja bort. Cloudflare har også en egen bremse for Durable Objects som settes i oversikten deres. Den stopper nye rom, men er ikke et helt tak på regningen, for åpne forbindelser går videre: https://developers.cloudflare.com/durable-objects/platform/spend-management/

### Hva som lagres
- Har en forelder sagt ja: merket til brillene, tidspunktet, og nøkkelen i lenken som tar det tilbake. Ikke e-post eller navn. Det slettes når det tas tilbake, og ellers etter 12 måneder. Da må forelderen svare på nytt. Personvernsiden lover det.
- Brillene får et tilfeldig nummer, signert av oss. Det ligger bare på brillene. Vi ser det når du kobler til, men lagrer det ikke. Sletter du nettleserdataene, får du et nytt.
- Melder noen fra, lagres et merke regnet ut av nummeret, merket til den som meldte fra, rommet, tiden og grunnen, i 90 dager som før. Var det tale, lagres også det siste minuttet den meldte sa, i 30 dager. Den som meldte fra, er ikke med i opptaket. I tillegg husker fordeleren de to merkene i ett døgn for å telle.
- Har tre ulike spillere på tre ulike nett meldt fra om den samme på ett døgn, er den ute av de åpne stedene i et døgn. Neste gang er det en uke, og den tredje gangen for godt. Etter hver gang må det tre nye meldinger til. Nummer som er yngre enn ti minutter, teller ikke. Merket og tallet på ganger huskes i et år, og for godt når den er ute for godt. Sletter noen nettleserdataene, får de et nytt nummer og slipper inn igjen. Det kan vi ikke hindre uten konto.
- Ble noen flyttet, husker fordeleren merket og rommet, så den ikke havner der igjen med en gang. Det gjelder i ti minutter og slettes innen et døgn.
- Fordeleren vet hvor mange det er i hvert rom, og ikke hvem. Unntaket er den som nettopp ble flyttet.
- Steng ute noen for godt ved å legge merket (`mot` i meldingen) inn i `STENGT`.

E-post når noen melder fra: sett adressen med `npx wrangler@latest secret put TIL`. Uten det lagres meldingen, men ingen får beskjed. Ikke prøvd med ekte e-post.

Gjenstår: prøving av e-posten, og prøving på den ekte tjenesten og i ekte briller.

## Personvern

- Rommet med kode lagrer ingenting, bortsett fra når noen melder fra om en spiller, se under. Mens man er inne, husker rommet plassen, apen, hatten og klærne. Når den siste går, er alt borte.
- Rommene legges i EU. Cloudflare ser IP-adressen når noen kobler til. Hos oss brukes den bare til å telle forsøk i ett minutt.
- Før den åpnes for andre enn familien: få den med i personvernerklæringen, sammen med topplista.

## Prating med venner

Lyden går gjennom det samme rommet som alt annet, i pakker på 60 millisekunder (Opus, 24 kbit i sekundet). Ingen kobler seg til hverandre, så IP-adressene er skjult også her. Pakkene sendes rett videre og lagres aldri, verken her eller i brillene.

Laget hører hverandre hele tiden: alle i et rom med kode, uansett avstand og modus, og de du kom sammen med på de åpne stedene. Talen er på i alle rom med kode, uten testord og konto, så lenge `TALE_VENNER` i wrangler.toml er `alle`. Er den tom, er det bare de med ordet til de åpne stedene som kan snakke med vennene sine. På de åpne stedene gjelder fortsatt `AAPEN` og `TALE_APEN`. Nummeret til brillene følger med inn i rommet, så de andre kan dempe, blokkere og melde fra. I rom med kode tas det aldri vare på noe av lyden, heller ikke når noen melder fra.

- Talen slås på på forsiden, i startmenyen under PLAY WITH FRIENDS, eller i pausemenyen under PLAYERS. Den kan slås av og på mens man er i rommet (meldingen `tale`).
- Spillet spør om fødselsåret første gang og lagrer bare om du er over 13. Er du yngre, må en voksen si ja. Familien svarer på et gangestykke. Hos alle andre går det gjennom Foreldresjekken, og til den virker, er talen av for dem.
- Jaet gjelder bare venner når de åpne stedene er stengt for spilleren. Åpnes de, spør vi på nytt.
- Mangler den ene tale, står det i beskjeden når dere møtes, på tavla og under PLAYERS.
- `TALE` og jaet på kontoen er den eldre veien. Spillet bruker den ikke lenger.

- Mikrofonen er bare i bruk når noen i rommet kan høre den, og slippes helt når den slås av. Et merke foran øynene viser om den er på, i bruk eller av. Venstre stikke inn, M på tastaturet eller knappen på tavla slår den av og på.
- Alle kan dempe hverandre på tavla. Da stopper lyden i tjenesten. Dempingen følger spilleren ut og inn igjen, så lenge du selv er i rommet. Verten kan fortsatt ta ut noen.
- Stemmen kommer fra apen. Er dere på hver deres bane, høres den som på radio.
- De uten tale får aldri lyden. De hører apelyder når noen prater, og roper selv med hånden foran munnen (N på tastaturet).
- Lyd vi ikke lagrer, kan vi heller ikke høre på etterpå. Det finnes ingen måte å melde fra om noe som ble sagt.
- Koster: å snakke hele tiden er rundt 3000 forespørsler i timen, omtrent like mye som to spillere bruker på å røre seg. Skulle det bli for tregt, er Cloudflare Realtime alternativet (WebRTC, 1000 GB gratis i måneden og så 0,05 dollar per GB, sjekket 26.12.2026).

## Gjetting og tull

- Det finnes 900 000 koder, og ett nett får 20 forsøk i minuttet.
- For lange eller for mange meldinger lukker forbindelsen.
- Høyst fire fra samme nett kan være på de åpne stedene samtidig (`EACH_NET` i `aapent.js`). Den femte får vite at det er fullt og spiller med botene. Hev tallet når `MANGE` heves, hvis det rammer noen.
- Flere på samme nett teller som én når noen meldes eller stemmes ut, og et nett kan sende høyst ti meldinger om andre i døgnet.
- Nettet kjennes igjen på et tall fra 0 til 65535, regnet ut av IP-adressen og dagen (`nett.js`). Det kan ikke regnes tilbake til adressen, er et annet i morgen, og slettes innen en uke. IP-adressen lagres aldri.
- Vennene fra et rom med kode får et bevis fra rommet (`flokkbevis`), som gjelder i tolv timer. Uten det regnes ingen som venn på de åpne stedene, selv om de kjenner koden. Spillet må derfor legges ut før tjenesten.
- Våre egne prøver kommer forbi grensene med `KONTROLL`, se `fyll.mjs`.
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

## Skiltet «OWNER»

Skiltet slås på med datamaskinen bak speilet i lobbyen. Tjenesten viser det bare for kontoene i `EIER`, og de andre får vite at skiltet er på, ikke hvem kontoen er. Uten `EIER` ser vennene i rom med kode det som før, og på åpne steder ser ingen det.

1. Logg inn på kontoen i spillet på Macen. Finn merket i konsollen på spillsiden: `(await (await import('./nett.js')).pass()).split('.')[0]`.
2. `npx wrangler@latest secret put EIER`, og lim inn merket. Flere skilles med mellomrom.

## Blokkere og melde fra

Trykk på ! ved navnet på tavla i lobbyen. Det virker for spillere med konto. De uten har ikke noe som kan kjennes igjen, og dem kan man dempe eller la verten ta ut.

- Blokkere: lyden stopper begge veier med en gang. Er det verten som blokkerer, må den andre ut, og rommet låses. Etterpå kommer de to aldri inn i samme rom. Den som kommer sist, får ikke bli. Den blokkerte får bare vite at rommet er låst.
- Lista ligger på brillene og følger kontoen. Den oppheves på tavla, under «Blocked». Rommet får den når man går inn.
- Melde fra: man velger en av fem grunner, og `ape-toppliste` lagrer hvem, hvilket rom, når og grunnen i tabellen `melding`. Ingen lyd og ingen tekst. Den slettes etter 90 dager. Hver spiller kan melde fra om den samme én gang så lenge de er inne.

Se meldingene, de nyeste først. Grunnene er 0 stygge ord, 1 mobbing, 2 spurte om private ting, 3 voksenprat og 4 noe annet:

`npx wrangler d1 execute ape-toppliste --remote --command "SELECT datetime(tid/1000,'unixepoch') AS naar, * FROM melding ORDER BY tid DESC LIMIT 50"`

Steng ute en spiller ved å legge `mot` fra meldingen inn i `STENGT` i wrangler.toml, og kjør `npx wrangler deploy`. Den som er inne, blir der til den går ut.

Ingen får beskjed når det kommer en melding. Noen må se etter. Før det åpnes for andre enn familien, må det avgjøres hvem det er og hvor ofte, eller settes opp en e-post til en adresse Peder velger. Det siste krever et eget domene hos Cloudflare.
