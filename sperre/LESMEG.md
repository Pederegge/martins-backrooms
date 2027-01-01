# Sperrene

Ingenting legges ut på Martins lenke før dette er grønt. Kjøres fra mappen til repoet, på en ferdig commit der siste main er slått inn.

1. `node sperre/sperre.cjs` prøver den commiten du står på mot det som ligger ute. Rundt fire minutter, og den bruker hele maskinen, så kjør ingenting annet samtidig. `--raskt` sjekker bare filene.
2. Står det `SE PÅ …/ark.jpg`, åpner du arket. Venstre er før, høyre er nå. Endringer du ikke har laget selv, er en feil til det motsatte er vist. Venner og monstre som har flyttet seg, er i orden.
3. `bash sperre/prove.sh` skriver ut en commit som legger utgaven på testlenken. Push den til din egen gren og slå den sammen med en vanlig pull request. Den endrer bare `prove/`.
4. Prøv i ekte briller på https://pederegge.github.io/martins-backrooms/prove/verden/ (med `?test` bak får du en knapp per sted).
5. Slå sammen selve endringen (kravene før åpning for alle, og hvordan man går tilbake, står i `SLIPP.md`), og kjør `bash sperre/vakt.sh`. Er den rød, reverseres sammenslåingen.

## Hva den stopper

- Filer: siste main mangler, rester etter en konflikt, kode som ikke kan leses, bilder, lyder og modeller byttet under samme navn, bilder og opptak som ser private ut, filer over 8 MB, endringer i `reserve/` og `trygg/`.
- Rettigheter: et bilde, en lyd, en modell eller en skrift uten kilde i `kilder.json`, et navn vi må nevne som ikke står på Credits, navn andre eier, ekte fornavn på oss selv, en nettadresse vi ikke har sagt ja til, nøkler, og adresser som ikke er foretakets. Prøves alene med `node sperre/rett.cjs` på et sekund.
- Steder: et sted eller en modus som gir feil, ikke åpner seg eller ikke slipper deg ut igjen, og kroppen nede i gulvet når du huker deg.
- Tyngde: flere tegnekall eller trekanter enn i `grenser.json`. Nye steder får 200 tegnekall til de får sin egen linje. Ingen får mer enn 200 tegnekall og 1 000 000 trekanter for begge øynene, for målet er 72 bilder i sekundet på alle plattformer. En grense heves bare når stedet er prøvd i ekte briller uten å hakke.
- Bilder: et bilde som er blitt helt ensfarget. Andre endringer kommer på arket og må ses på.
- Historien: roboten kommer ikke fra introen og hjem igjen på tre forsøk.
- Moduser: en modus på tavla starter ikke, eller har ingen vei hjem.
- Samleboka: noe som kan samles, slås, bygges eller låses opp, er ikke med i boka i lobbyen, eller mangler bilde. Prøves alene med `node sperre/boka.cjs` på noen sekunder.
- Datamaskin: mus, taster eller håndkontroll virker ikke på skjerm: startmenyen, pausen, lading, buen, cockpiten, lekekassen eller byggingen. Prøves alene med `node sperre/skjerm/prove.cjs`, og ett sted med `node sperre/skjerm/prove.cjs /tmp/bilder bue`. Rundt ett minutt.
- Syn: din egen kropp eller det du har på deg, dekker for mye av bildet, eller ett skritt inn i portalen hjem avslutter runden i en modus. Prøves alene med `node sperre/syn.cjs 0 1`, og med `vr` bak i simulerte briller.
- Knapper: en knapp på en tavle tar ikke trykket ute i hjørnene. En bred knapp trenger `half` i `Buttons`, og `mid` når merket sitter ved siden av teksten. Prøves alene med `node sperre/knapper.cjs <mappe>`, som også tegner inn hvor hver knapp virker.
- Navn og Play: koden bruker et navn som ikke finnes, eller spillet starter ikke når man trykker Play uten lagret tur. De andre prøvene legger `game` i vinduet, så de merker det ikke. Prøves alene med `node sperre/navn.cjs` og `node sperre/trykk.cjs`. Trenger `npm install` i `sperre/` én gang.
- Starter: Mango, Kiki eller tingene du har med deg er feil når du kommer inn med Continue, fra lobbyen eller med gongen. Prøves alene med `node sperre/starter.cjs <mappe>`.
- Portaler: rommet synes mens du er i tunnelen, eller stedet er ikke klart når det blir lyst, så bildet stopper. Prøves alene med `node sperre/portaler.cjs 0 6` (del 0 av 6), og med `vr` bak i simulerte briller.
- Vegger: en spiller som løper på måfå i 40 sekunder med ti bilder i sekundet på hvert sted, går gjennom noe som er tegnet, faller gjennom gulvet, får øynene under gulvet, kastes av gårde eller sitter fast, eller når en ting man skal hente ligger inne i veggen. Prøves alene med `node sperre/vegger.cjs vakt 0 1`.
- Robust: spillet starter ikke når nettleseren ikke får lagre, bildet fryser ved en feil, det går videre uten kontrollere, hendene ses bak Meta-menyen, en reise uten nett låser seg, feilmeldingen sender noe den ikke skal, startmenyen venter på at lobbyen skal tegnes, regnskapet venter på den neste banen, eller lobbyen etter historien blir for tung eller mangler noe i bildet. Prøves alene med `node sperre/robust.cjs 12 13` (del 12 av 13).

## Hva den ikke ser

Den simulerte brillen har ikke skjermkortet til en Quest 3. Hakking, kvalme, lyd, hvordan noe kjennes, og om en fiende står i veien der det finnes en omvei, må prøves av et menneske.

## Den lette utgaven

`lett/` (eller `?light` i adressen) er samme spill for eldre briller som Quest 2. Hva som er lettere, står øverst i `verden/svake.js`. Sperren prøver den ikke. Får et stort bilde nytt navn, kjøres `python3 verden/verktoy/lettbilder.py`, ellers hentes det i full størrelse. `lett/?test` gir en knapp per sted og tallene fra måleren.

## Når noe nytt kommer til

Nye steder i `verden/tester.js` og nye moduser i `verden/moduser.js` prøves av seg selv. En ny bane i historien trenger en robot i `hele.cjs`. Endrer du hvordan en bane løses, må roboten endres i samme pull request.

En ny fil skrives inn i `kilder.json`, i gruppen med samme kilde. Er den hentet utenfra, trenger den en ny gruppe med lisens og lenke til siden der lisensen står, og navnet på Credits hvis lisensen krever det. Vet du ikke hvor den kommer fra, skal den ikke med.

En ny nettadresse skrives inn i `HOSTS` i `rett.cjs`. Får den vite noe om spilleren, må personvernsiden rettes først.

Sidene og butikkteksten prøves før de legges ut med `node sperre/rett.cjs --sider <mappe>`. Da sjekkes også at dagene på personvernsiden er de samme som i tjenestene.

Nytt som kan samles, trenger en linje i `verden/samlebok-liste.js` og et bilde fra `node verden/verktoy/bokbilder.cjs`. Skal det ikke være med, skrives det i `SKIP` i `boka.cjs` med en grunn.

## Henger det sammen?

En robot ser ikke at noe er rart. Gå gjennom `LOGIKK.md` før hver utgave, og ta bare med punktene endringen kan ha berørt.

## Skjønner en ny spiller banen?
`blind/` har testspillere som ikke kjenner fasiten. Roboten som bare følger Mango, er med i sperren. Agentene som spiller blindt, startes for hånd når en bane er ny eller oppgaven er endret. Se `blind/LESMEG.md`.

## Sitter noen fast?

- `blind/fremme.cjs <bane> [oppsett] [frø]`: kan alt du skal hente, nås? Er med i sperren, med fire oppsett på hver bane.
- `blind/dytt.cjs <bane>`: blir du kastet eller sittende fast langs noen kant?
- `vegger.cjs <sted>`: sammenligner alt som er tegnet med alt man kolliderer med, over hele stedet: ting man går gjennom, usynlige vegger, gulv man svever over eller synker i, flater som flimrer, steder øynene havner inne i noe, tak man klatrer opp gjennom, og ting man skal hente som ligger inne i en vegg. For hvert funn står det hvor stor delen er. `KLATRE=1` lar den som løper på måfå, også klatre. `BILDE=<mappe>` tar bilde av hvert funn. Usynlige vegger ved hemmelige rom og ytterst på kartet er med vilje, så se på bildene. `BRILLER=1 LANG=40` løper i simulerte briller.
- `blind/usynlig.cjs <bane>`: stoppes du av noe som ikke er tegnet? `BILDE=<mappe>` lager bilder. Det som er for langt unna spilleren, tegnes ikke, så se på bildene før du tror på tallet.
- `blind/pause.cjs <bane>`: virker alle valgene i pausemenyen, uten at noe går tapt?
