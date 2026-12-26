# Rommene der venner spiller sammen

Tjenesten er ikke lagt ut. Tavla «Play with friends» i lobbyen vises først når `ROOMS` i `verden/rom.js` har en adresse.

- `rom.js`: tjenesten, en Cloudflare Worker med ett Durable Object for hvert rom.
- `wrangler.toml`: oppsettet.
- `prov.mjs`: prøver alt lokalt uten konto. Se øverst i fila.

## Slik virker det

- En åpner et rom og får en kode på seks sifre. Bare de som taster koden, kommer inn, og høyst fire.
- Alle kobler seg til tjenesten og aldri til hverandre. Derfor får ingen se IP-adressen til de andre.
- Ingen lyd, ingen skriving og ingen egne navn. Navnet følger plassen i rommet: Rocket, Biscuit, Turbo og Noodle.
- Den som har vært der lengst, er vert. Verten kan låse rommet og ta ut noen, og da låses det samtidig. Går verten, tar den neste over.
- Ryker nettet, prøver spillet i rundt 20 sekunder å komme tilbake til det samme rommet.

## Personvern

- Ingenting lagres. Mens man er inne, husker rommet plassen, apen, hatten og klærne. Når den siste går, er alt borte.
- Rommene legges i EU. Cloudflare ser IP-adressen når noen kobler til. Hos oss brukes den bare til å telle forsøk i ett minutt.
- Før den åpnes for andre enn familien: få den med i personvernerklæringen, sammen med topplista.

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
