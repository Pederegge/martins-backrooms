# Rombyggeren og verdenen

**Midlertidig (25.12.2026):** `trygg/` er en kopi av utgaven fra 24.12 kl. 23.31 (PR 40). Lenken dit vises bare når spillet ikke starter, og uten `?old` i adressen sendes man til den nyeste. Rett koden i `verden/` og `monstre/`, ikke i `trygg/`. Når spillet er bekreftet å åpne i Martins briller, slettes `trygg/`, `ny.html` og lenken `#older`.

- `bygger/` er siden på Macen, der Martin tegner rommene ovenfra.
- `verden/` gjør tegningen om til 3D. Åpne den i brillene for å spille.

Viktige filer i `verden/`:

- `bane.js`: hva et rom består av, og hvordan det lagres og deles.
- `lys.js`: regner ut lyset én gang når rommet åpnes.
- `verden.js` og `flater.js`: bygger rommet og bestemmer hvordan vegger, vann, ild og tåke ser ut.
- `lyd.js`: musikk og lyder, med retning og demping bak vegger.
- `smaatt.js`: små regnestykker som mange filer bruker, som `wrap`, `gap`, `between`, `pick` og `roll`. Bruk dem i stedet for å skrive dem på nytt.
- `spill.js`: kollisjon, styrespaker, portaler og lyset (B, Y eller L), som også er pause.
- `armer.js`: å gå med hendene i VR. Hendene er alltid der armene peker, men stopper foran vegger. Tallene øverst bestemmer hvor lett det er.
- `rom/martins-kart.json`: kartet Martin tegnet på ark, gjort om til ruter. I rombyggeren ligger det under «Mine rom».
- `utgave.js`: viser på forsiden når spillet sist ble lagt ut, og laster siden på nytt når det kommer noe nyere.
- `oppstart.js` og `nyeste.js`: sørger for at samme lenke alltid gir siste utgave. GitHub lar ellers nettleseren bruke lagrede filer i ti minutter. Stopper lastingen, prøver `oppstart.js` én gang til uten `nyeste.js`, og sier så hva som stoppet.
- `feil.js`: viser feil og tider nederst på siden når noe går galt, for i brillene ser man ikke konsollen.
- `maaler.js`: måleren bak «Meter: off» nederst på forsiden. Den viser bilder i sekundet mens du spiller, og en oppsummering per bane på forsiden etterpå. Tallene ligger bare i nettleseren. Er den av, lastes ikke fila. «Code» er tiden til JavaScript, og «Graphics» er skjermkortet. Har ikke brillene en klokke for skjermkortet, sier skarpheten fra `skarphet.js` om det er plass igjen.
- `logo.js`: logoen til APEduction som ett bilde, i introen og rulleteksten. Bildet er `bilder/logo-2.webp`, og ikonet i fanen er `bilder/ikon-2.webp`. Lagringen i nettleseren heter fortsatt `chimps`, så ingen mister det de har.
- `tittel.js` og `tittel.css`: den levende logoen, der UFO-en tar apen og P-en. Den første er i brillene (`Title`), den andre er på forsiden. Begge bruker lagene i `bilder/tittel.webp`, med mål fra `tittel-lag.js`. Endres logoen, lages alle tre på nytt sammen. Jungelen bak forsiden er `bilder/forside.webp`.
- `credits.html`: hvem som har laget lyder og bilder, med lenker til lisensene. Hentes noe nytt utenfra, skal det stå både her og i denne fila.
- `overfor.js`: sender rommet til brillene med en kode på fire tall, via PeerJS.

Spillet og rombyggeren kjører `HuntGame` fra `monstre/`. Monsteret kommer bare i rom der det er satt ut minst én monsterplass.

En portal kan ha `locked: true` og er da mørk og stengt til noe kaller `game.unlock()`. Med `to` fører den til et annet kart. Kartene står i `MAPS` i `bane.js`. Har det andre kartet en portal med `to` tilbake, kommer man ut av den. Ellers begynner man på start.

Når `rom/martins-kart.json` endres, vises det nye kartet først neste gang siden åpnes. Rommet som sist ble hentet fra Macen, ligger bak knappen «Bytt til».

Ruter kan ha skrått hjørne (`corner`), og `water` er 1 for vann, 2 for dypt vann og 3 for hull. Monsteret bruker `bane.blocked(x, y)` til å holde seg unna hull, dypt vann og portaler.

Lydene og bildene er laget med skriptene i `verktoy/`. Bare stemmen til apen (`lyd/sjimp-*.mp3`) er laget av opptak, og de er av ville sjimpanser:
Schel AM, Townsend SW, Machanda Z, Zuberbühler K, Slocombe KE (2013), [Chimpanzee Alarm Call Production Meets Key Criteria for Intentionality](https://doi.org/10.1371/journal.pone.0076674), PLoS ONE 8(10): e76674, Audio S2 og S3, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Vi har klippet dem og endret tonehøyde, lengde og klang med `verktoy/sjimpanse.py`. Kilden står også i rulleteksten i `flukt.js`, og den må bli stående.
Lamper som flimrer, skifter aldri oftere enn hvert 0,35 sekund. Det gir under to blink i sekundet. Hold det under tre.

Rommene bak vinduene i `hus.js` og bildet `bilder/hus-rom.webp` bygger på [three-fenestra](https://www.npmjs.com/package/three-fenestra) 0.3.0 av Edgar Perez, med MIT-lisens. Lisensen ligger i `bibliotek/three-fenestra-LICENSE.txt`. Kledningen, taket, gresset, listene og trærne på gressbanen er fra [Poly Haven](https://polyhaven.com) (CC0): Weathered Plank Siding, Raw Plank Wall, Grey Roof Tiles, Sparse Grass og Tree Small 02.

Kontrollerne i `modeller/touchplus.glb` og `bilder/kontrollere.webp` er fra [WebXR Input Profiles](https://github.com/immersive-web/webxr-input-profiles) 1.0.20 med MIT-lisens (`bibliotek/LICENSE-webxr-input-profiles.txt`). `verktoy/touchplus.py` slår dem sammen.

`bibliotek/peerjs.min.js` er [PeerJS](https://peerjs.com) 1.5.5 med MIT-lisens.

## Oppdraget

Rekkefølgen er jungelen, Martins kart, bum-kartet, havet, ruinbyen, stormen, øya, kopiene, arenaen, romskipet og romjageren, og så jungelen igjen.

- `rist.js`: ristingen i portalene og i superfarten. Omgivelsene rister, kontrollerne dirrer og det rumler, men hodet ditt holdes i ro.
- `lett.js`: hvor lett spillet er. Tid, liv, luft, antall monstre, vakter og håndtak, og hvor rolig monsteret på den første banen er.
- `oppdrag.js`: nøkkelen i fire biter, basen med kraftfelt og åtte minutter, husene på bum-kartet, strømkjernen og skjermen på håndleddet.
- `flukt.js`: turen hjem. Nøkkelen, to spaker og fire knapper starter jageren mens et av de enorme romvesenene holder seg fast i nesa og slår på ruta, så kommer hangaren, galaksen, hyperfart, jorda, jungelen (`hjemkomst.js`). Rulleteksten henger i verdensrommet og passeres underveis (`rulletekst.js`). Hjemme er man så lenge man vil, og på toppen av stubben tar en ny UFO deg til lobbyen. Teksten og tidene står øverst i fila. `cockpit.js` er selve cockpiten, og `jager.js` er jageren rundt den, både på romskipet og i lufta.
- `gulerom.js` og `moebler.js`: de gule gangene med tykke vegger, rester av himling og møbler. Alt er bygget og lyssatt med `verktoy/gulerom.py` (Blender, rundt ti minutter, `--rask` gir et grovt utkast på ett). Endrer du gulv, vegger eller lamper i Martins kart, må skriptet kjøres på nytt. Til det er gjort, vises de gamle gangene. Møblene stopper deg, hendene og monstrene, og monstrene ser ikke gjennom dem.
- Flisrommene, betonghallen og kjelerommet på samme kart bygges av `verktoy/kjeller.py` på samme måte (rundt 35 minutter, `--rask` gir et utkast). Tingene i dem er fra [Poly Haven](https://polyhaven.com) (CC0). Lampene under vann, nødlysene og arbeidslampene står i `rom/kjeller.json`.
- `bakvegg.js`: tegner ikke det som står bak vegger på Martins kart. Hvilke ruter som ser hverandre, står i `rom/sikt.json`. Endrer du gulv eller vegger, kjør `node verden/verktoy/sikt.cjs`. Til det er gjort, tegnes alt.
- `skjerming.js`: det samme på de andre innendørsbanene, men regnet ut mens du spiller. Figurer som er bak deg eller bak en vegg, tegnes heller ikke, på noen bane. Prøves med `likt.cjs`, som sammenligner bildene med og uten.
- `ankomst.js`: nye ting midt i spillet får materialet sitt laget ved siden av, og vises når det er klart. Ellers stopper bildet.
- `bildelager.js`: tar bildene fra forrige bane ut av skjermkortet når den nye er klar.
- `eng.js`: gressbanen nær deg. Gresset flytter seg med deg, og her er også stiene mellom husene, blomstene, sommerfuglene, ildfluene, lyktene, postkassene og klesvasken.
- `sand.js`: sanden i arenaen, som husker spor.
- `lyskaster.js`: de to lyskasterne i arenaen, som følger monstrene nærmest deg.
- `gjenskinn.js`: et lite bilde av alt rundt deg, som metall speiler. Bruk `AROUND` fra `flater.js` i nye materialer, eller `prop()` med `shine` på 0,6 eller mer. Det stopper når brillene ikke rekker mer.
- Tøy: `WIND` i `flater.js` er vinden, den samme overalt. `prop()` med `cloth` gir tøy som er festet øverst.
- `vingestriper.js`: stripene fra vingespissene, ilden fra motorene og skallet av tåke rundt romjageren på flyturen hjem.
- `hus.js`: husene på gresset sett utenfra, og rommene bak vinduene, som regnes ut i hver rute. `utenfor.js`: åsene og trærne utenfor kraftfeltet. `sol.js`: skyggene fra sola, tegnet én gang sett fra sola. Bildene pakkes med `verktoy/ute_bilder.py`.
- `avtrykk.js`: støv, strå, sand og gnister der hendene treffer, og håndavtrykk i sanden. Hva som spruter fra hvert underlag, står i `KINDS`. `uPush` i `flater.js` er det som skyver gresset til side, og fylles i `pushGrass()` i `spill.js`.
- Lys på figurer: de får lyset i rommet fra seks kanter, og i tillegg retning og kantlys fra de to sterkeste lampene (`strongest()` i `lys.js`). `key` på en lyskilde gjør den sterkere for figurer enn for vegger og gulv. Alle figurer på en bane skal bruke `world.light`, ellers mangler lyskildene banen har lagt til selv.
- `../monstre/fjaer.js`: fjærer til haler og ører som svinger etter, og til kropper som rykker når de blir truffet.
- `metall.js`: slitt metall med lys, brukt av cockpiten, romjageren og UFO-en. Formene ligger i `modeller/` og bildene i `bilder/`, og alt lages med `verktoy/skip.py` (Blender, tar noen minutter). Med `--rask` får du en grov prøve.
- `teknikk.js`: maskinene og skjermene i samme stil: konsollen på tribunen, nøkkelstasjonen, nøkkelen, strømkjernen, klokka på hånden, kontrollrommet og møblene i lobbyen. Lages med `verktoy/teknikk.py`. `blank`, `write` og `cells` tegner skjermene, så alle ser like ut.
- `eier.js`: datamaskinen bak speilet, med navneskiltet OWNER og flyving.
- Dybde i flatene: `relief` og `shine` i `LOOKS` i `verden.js` bestemmer hvor dype fuger og plater virker, og hvor blanke slitte flekker er. Det regnes ut av selve bildet i `flater.js`, bare nær deg, og `skarphet.js` slår det av hvis brillene ikke rekker det.
- Lys og farge: alle flater går gjennom samme filmkurve (`FILM` i `flater.js`), og hver bane har sin fargetone i `GRADES` i `verden.js`. `gloss` i `LOOKS` er hvor mye lampene speiler seg i gulvet. Skyggen under figurene er `monstre/bakkeskygge.js`, og under tønner og møbler `contacts` i `flater.js`.
- `lagret.js`: hvor langt spilleren er kommet, for «Continue» på forsiden. Lagres når du kommer til en ny bane, og bare i nettleseren. Bort når du er hjemme.
- `klang.js`: etterklangen på hvert sted. `underlag.js`: lyden av hendene mot gulv, gress, sand og metall, regnet ut i nettleseren.
- `stov.js`: støv, pollen og ildfluer i lufta. `komfort.js`: synsfeltet snevres inn i ytterkanten når noe annet enn armene dine flytter deg, mot kvalme. Den måler farten selv, så nye ting som flytter spilleren er med. Valget heter COMFORT i innstillingene.
- `atmos.js`: stemningslydene på hvert sted. `veiviser.js`: lysene i gulvet på romskipet. `dypet.js`: havdypet og fallet ned i det. Skjelettet, apehodet, romskipet, porten og steinene lages av `verktoy/dypet.py`, som også tar med hvor mye lys som slipper til i hvert hjørne. `publikum.js`: tilskuerne i arenaen. Figurene lages av `verktoy/publikum.py`, i en nær og en fjern utgave.
- `ruinby.js`, `ruinhus.js` og `ruinflate.js`: ruinbyen. `ruinhus.js` lager husene, dekkene, bilvrakene og steinene, og `ruinflate.js` er materialet med ruhet, sot og støv. `ruinrom.js` er rommene man bare ser inn i, over der man kan klatre.
  Flatene er fotografert og kommer fra [Poly Haven](https://polyhaven.com) (CC0): Damaged Plaster, Rough Plaster Brick 04, Concrete Debris, Cracked Concrete og Rusty Metal 04. De pakkes med `verktoy/by_bilder.py`.
  Lys og skygge er regnet ut på forhånd og ligger i `bilder/by-lys.webp`. Flytter du noe stort i byen, må bildet lages på nytt med `verktoy/lysrom.js`.
- `oya.js`, `oykapittel.js`, `snik.js` og `leir.js`: øya, en snikebane. `ROUTES` i `oya.js` er rundene til vaktene, og `HOUSES`, `ACROSS` og `LOOSE` i `leir.js` er murene. Alle murer er høyere enn vaktene, så er det en mur mellom dere, ser de deg ikke.
  Busken av blader er over deg så lenge du dukker (C på skjerm), og radaren over klokka viser murene, vaktene og hva de ser. Antall vakter og hvor lenge de leter står i `lett.js`.
- `kosmos.js`: galaksen, jorda, planetene og hyperfarten. Bildene er fra NASA og lages med `verktoy/kosmos.py`.
- `hav.js`: undervannsbanen med luft og perler.
- `portaler.js`: portalene og tunnelen mellom dem.
- `kamp.js`: bølgene i arenaen. Hvor mange fiender og hva slags står øverst i fila.
- `kopiene.js`: banen mellom øya og arenaen. I hvert av tre rom sitter fire som ser ut som Bo, bak glass, og én er ekte. Velger du riktig, drar en stråle ham videre til neste rom, og i det siste slår Pip den av. Klapper du to ganger, klapper kopiene likt tilbake. Bo svarer først andre gang, og da løfter han hånda. Kopiene er Mimicen til Martin. Hvem som er ekte, trekkes hver gang. Tar en kopi deg, er den tilbake bak glasset etterpå, og platen dens er slukket. «Continue» husker hvilke rom som er løst (`fri` og numrene i `stage`). Hvor farlige de er, står i `COPIES` i `lett.js`. Når Bo er fri, kommer vaktene. Pip finner en luftesjakt, men blir hos deg, og så kastes dere i arenaen (`arrest.js`).
- `gjemt.js`: kassene, tønnene, kistene og skrinene. PLACES sier hva som finnes på hver bane og hvor mye av det som ligger i dem. Oppdraget eier tingene, og de er `stowed` til noe åpnes.
- `taake.js`: tåken som stiger og letter mellom arenaen og romskipet, uten at det blir mørkt eller stille.
- `mimic.js`: det kopiene sier høyt. De har en forvrengt, kopiert stemme i ti sekunder (`BORROWED`), og så ryker den og du hører deres egen. Bak glasset ryker den hvis du blir stående foran en kopi like lenge. Ordene lages med `verktoy/mimic.py` av talemodellen Kokoro (Apache 2.0). Stemmene er kunstige.
- `ape.js`: apene i cellene og i hjemkomsten. Det en kopi kan ha for mye av, står i `EXTRAS`. Kroppen er `fange.glb`, en lett utgave av `spiller.glb` laget med `verktoy/fange.mjs`. Endres spilleren, må den lages på nytt.
- `slenge.js`: tau, lianer og taubaner man griper med knappen på siden av kontrolleren, og slipper for å fly videre. På skjerm holder man V. Et kapittel setter `game.slings`. Kjettingene på de vanlige kartene står i `CHAINS` i `skjult.js`.
- `hemmelig.js`, `skjult.js` og `nuggets.js`: de hemmelige verdenene bak veggene med feil bilde. `skjult.js` sier hvor portalene står og hvor mange nuggets det er på hvert sted, `nuggets.js` husker dem du har funnet, og `hemmelig.js` er det stedene har felles. Å falle koster ingenting, og kartet du kom fra, står stille til du er tilbake.
- `kiste.js` og `kistehatter.js`: skattekisten i hver av de hemmelige verdenene, skiltet over portalene som viser hvor langt du er kommet, og hattene i kistene. Hver nugget i de verdenene har `hint`, det Mango sier når den viser vei, og `via` når du må innom et annet sted først. En ny verden trenger `chest` i kapittelet sitt og en hatt med `chest` i `varer.js`.
- `samling.js`: kronen apen får når du har alle nuggetene. Nuggetene på de vanlige kartene står i `HIDDEN` i `skjult.js`.
- `tretopp.js`, `klosser.js` og `lava.js`: tretoppene, klosseverdenen og smelteverket. Dekkene, tauene, fellene og nuggetene står øverst i hver fil. Bildene på klossene tegnes i koden, i `treklosser.js`. Stykker som flytter på seg eller forsvinner, har `moves`, så du aldri begynner igjen på et av dem.
- `kjokken.js`, `takene.js` og `maane.js`: det store kjøkkenet, takene over skyene og månen. Portalene står i det minste huset, øverst på parkeringshuset og i det skjulte rommet hos kopiene, og finnes først når spillet er fullført (`skjult.js`). Kapitler som må huske noe til du kommer tilbake, har `keep()`. `maling.js` er bildet på malte ting.
- `kjokkenbygg.js`, `kjokkenflater.js`, `kjokkentrykk.js` og `maur.js`: alt man ser på kjøkkenet, glasuren, stålet og baksten, det som er trykket på esker og glass, og maurene. `takpynt.js` er takvinduene, plantekassene, lyslenkene og rutene på takene, og `maanepynt.js` er landeren, bilen, veksthuset og roboten på månen.
- `skilt.js`: alle skilt ute i banene. `sign(linjer, { kind })` der `kind` er `tre`, `metall`, `papir`, `duk` eller `lys`. `underskygge.js`: `grounded()` legger myke skygger under ting som står på et gulv, alle i ett tegnekall.
- `dagslys.js`: lyset i de hemmelige verdenene. Skyggene fra sola tegnes én gang når banen åpnes, `rich` gir relieff i stein og treverk, `blocky` gir de malte klossene årer og runde kanter, og `lamplit` lar lampene lyse på det som står rundt.
- `dyr.js` og `klossape.js`: papegøyene, salamanderne, apekongen i stein og jern, fossene, og klossapen med klossdyrene. Formene i `modeller/hemmelig.glb` lages av `verktoy/hemmelig.py`.
- `gladiator.js`: Gladiator, der man bare er i arenaen og overlever så lenge man kan. Bølgene, premiene og livene står øverst i fila. Man kommer dit fra portalen i lobbyen eller knappen på forsiden, og rekorden lagres bare i nettleseren.
- `moduser.js`: lista over spillmodusene, tavla i lobbyen der man velger, rekordene (bare i nettleseren), og det man hadde med fra historien, som legges til side og gis tilbake. En ny modus er en linje i lista, et kart i `MAPS` i `bane.js` og en fil med et kapittel. Skal den dele portal med en annen, står den i `also` på portalen i `plantegning.js` (som Boss rush og Gladiator).
- `ganger.js`: lager ganger og rom som er nye hver gang, med forheng man kan gjemme seg bak og en port inn til startrommet.
- `bli-monster.js`: Bli monsteret, der apene gjemmer seg og man leter etter dem. Tallene for rundene er `PREY` i `lett.js`.
- `uendelig.js`: Uendelige ganger, der man leter etter portalen ned til neste etasje før klokka er ute. Hver etasje gir mer tid, og poengene er sekunder, etasjer og bananer (`frukt.js`). Tallene er `DEEPER` i `lett.js`.
- `gangrom.js`: innredningen i gangene fra `ganger.js`: tak med hull, karmer, rør, møbler, piler og spor på veggene. Kall `dress(bane, …)` når kartet er ferdig satt opp.
- `gjemsel.js`: Gjemsel i mørket, der ett monster leter bak forhengene. Tallene er `NIGHTS` i `lett.js`.
- `medspillere.js`: medspillere som styres av spillet, med hvert sitt navn, ape og lynne. `gjemmere.js` er det de gjør i Gjemsel.
- `kokos.js`: kokosnøttkastingen. Ett minutt på et dekk i tretoppene, der du kaster på blinker om kapp med apene i `kastere.js`. Et kast mot gongen setter i gang runden. Tallene står som `COCONUTS` i `lett.js`, og musikken er laget fra grunnen til dette spillet.
- `statuelek.js`: «Be a statue», fire runder i en hall full av apestatuer. I to av dem er du en statue: når lyset er på, står du stille, og når det er av, går du, tar gullbananer og finner en ny positur. I de to andre er du vakt og skal finne ut hvem som er levende. I brillene er posituren din der du holder hodet og hendene, på skjerm velges den med Q. Tallene står i `STATUES` i `lett.js`. Apene er i `statueaper.js`, og med venner over nett er en av dere vakt, se `statuenett.js`.
- `statuer.js`: støper statuene. En ape settes i positur én gang, og formen regnes ut og lagres, så hver statue er ett kall uten skjelett. Her er positurene, steinslagene og målingen av hvor mye noen har rørt seg.
- `statuehall.js`: hallen til «Be a statue», etter planen i `rom/statuehall.json`. `verktoy/statuehall.py` tegner bildene, bygger formene og baker lampelys og måneskinn hver for seg. Det må kjøres på nytt når planen endres. Den låner verktøy fra `tinghus.py`, og noen av bildene derfra brukes også på kjøkkenet og takene.
- `toppliste.js`: de fem beste rundene i hver modus, og tavla i lobbyen som viser hvem som leder i hvert spill. Den som leder, har krone på apen sin. Alt ligger bare på enheten. En modus til får en liste ved å legges i `LISTS` og kalle `openList` når den åpnes og `enter` når en runde er slutt.
- `navn.js`: panelet der den som spilte, velger tre bokstaver når en runde kom på lista. Mens det er framme, er `signing()` sann. `leaderOf` i `toppliste.js` sier hvem man skal slå.
- `satser.js`: hva alt er verdt i poeng, oppgavene (`LISTS`), dagens utfordring og ordene navnene lages av. Tjenesten i `tjeneste/` bruker den samme fila, så den skal ikke hente noe annet. En ny oppgave er én linje i `LISTS`, og en ny modus én linje i `ROUNDS`.
- `oppgaver.js`: poengene du kan handle for, og hvor langt du er på oppgavene. Skal noe nytt telles i en oppgave, kaller du `did('navn')` der det skjer. Skal det gi poeng der og da, legger du det i `EXTRAS` og kaller `bonus('navn', sted)`. En fiende gir poeng når kampen kaller `game.onFell({ health, size }, sted)`. Runder i modusene gir poeng fra `enter` i `toppliste.js`.
- `flytting.js`: får spillet et nytt lager i `localStorage` med noe man har samlet eller klart, skal det inn i `STORES` her, ellers blir det igjen på de gamle brillene. Holder en fil på en kopi av lageret, leser den på nytt med `onFresh` fra `friskt.js`.
- `samlet.js`: det hver spiller har tjent til sammen, i uka og i dag. `rangtavle.js` er tavla i lobbyen, `nett.js` er kontoen og veien til lista for hele verden (av til `SERVER` er satt), `flytting.js` er det som følger kontoen til nye briller, og `plusser.js` er tallene som spretter opp der du får poeng.
- `samlebok-liste.js`: alt som kan samles, side for side, og hintene. `samlebok.js` er boka i lobbyen, `samlebok-form.js` er formene og `samlebok-tegn.js` det som er malt, `funn.js` husker funnene, `samler.js` følger med mens du spiller, og `samlebok-bilder.js` er lista over bildene. Nye bilder lages med `verktoy/bokbilder.cjs`.
- `laaser.js`: hva som er låst i lobbyen til du har gjort noe i historien. Oppgavene og hintene står i `LOCKS`, og `earn('nøkkel')` kalles der det skjer. Tingene man finner, er i `laasting.js`. Den som har spilt før, beholder alt åpent, `?test` har alt åpent, og skiltet for gjester gjelder til siden lukkes.
- `varer.js`: alt som er til salgs, med pris og hvor det sitter. `butikk.js` er boden i lobbyen, `pynt-paa.js` lager tingene og setter dem på en ape, `antrekk.js` holder dem på spilleren på alle baner, og `haandspor.js` er boblene og stjernene bak hendene. Drakter og hansker males på apen i `monstre/drakt.js`. Bildene i butikken lages på nytt med `verktoy/butikkbilder.cjs` når noe endres.
- Poeng kommer bare av å spille. Butikken har ingen ekte penger, ingen tilfeldige kasser og ingenting som forsvinner. Ingenting gjør deg sterkere, men hunden Max slåss sammen med deg. Alle som bruker de samme brillene, deler poengene.
- `max.js`: hunden Max. Han følger deg, vil bli klappet og slåss i arenaen. I Gladiator og Bossjakt er han med i stedet for en av de to apene, så topplistene er like for alle, og i Ett liv er han ikke med i kampen. Han dør aldri. Etter tre slag løper han unna, hviler i 14 sekunder og kommer tilbake. Tallene står øverst i filen. `makskrok.js` er kurven og skiltet i lobbyen, der han låses opp for poeng, og ballen han henter. Lydene lages av `verktoy/hundelyd.py`.
- `klapp.js`, `minne.js`, `etterlatt.js`: historien om vennene. Du klapper to ganger, og en venn svarer med ett klapp. `etterlatt.js` legger ut tingene de mistet, og de som har `memory: true`, gir et kort minne i svart og hvitt der bare tingen har farge. Et nytt minne er en ny del i STORIES i `minne.js`. Stemmen og lydene lages av `verktoy/minner.py`.
- `holdut.js`: Pip hacker datamaskinen ved portalen på øya mens du holder vaktene unna med kokosnøtter. `smaaprat.js`: det vennene sier underveis, i bobla over hodet. En ny replikk er en linje i SAYS.
- `aperop.js`, `fangeskip.js`, `laas.js`: ropene langt borte, Kiki i buret over ruinbyen, og armbåndet som tas av når du er hjemme.
- `ofring.js`, `rop.js`: Kiki i buret over gropa i arenaen. Buret senkes for hver bølge, og hun kaster kokosnøtter på monstrene. Før siste bølge faller garn over de andre, døra ONE APE MAY LEAVE går opp, og du griper kjettingen ved gropa. `rop.js` er ropet «RUN!».
- `skumring.js`: lobbyen den aller første gangen, mørk og stille, med lys og aperop fra døra til historien. Tavlene våkner når du går bort til dem, og ingenting er låst. `isNew` i `lagret.js` avgjør hvem det gjelder.
- `sofakrok.js`: sofaen og TV-en i lobbyen. Du tar en kontroller og setter deg, en ape spiller mot deg og en annen ser på, og ellers spiller apene mot hverandre. Mens du sitter, er `game.seated` satt, og knappene går til TV-en.
- `retro/`: spillene på TV-en. `konsoll.js` er menyen, plassene og poengene, `tennis.js` og `slaass.js` er spillene, `piksler.js` og `aper.js` tegner, og `pipelyd.js` er lyden. Spillene går i faste steg på 1/60 sekund, og spør hver plass om knappene. En plass er en bot, eller noen med `read()`, så en ekte medspiller kan ta plassen til en bot senere. Alt er tegnet og skrevet for dette spillet.
- `kroker.js`: kjøkkenet og scenen i portalhallen, med mat, trommer og mikrofon. En ny ting å holde er en linje i `PROPS`. `lekenett.js` viser vennene hva du gjør med lekene i lobbyen.
- `duellregler.js`: reglene i Gun Ape PvP, med tallene i `DUEL` i `lett.js`. Baner med `bubble` i `duellbaner.js` har reglene i `DUEL_BUBBLE`: en boble som tåler treff, ett våpen om gangen og et stort våpen i midten hvert minutt. `duellboble.js` viser boblene. Figuren du er, er bare utseende der.
- `sandkasse.js`: Sandbox, der man velger en bane fra Gun Ape PvP og leker uten klokke og poeng, alene eller med opptil tre venner. `lekeboks.js` er panelet på X (G på skjerm), `lekeplass.js` lekene, og `lekedyr.js` monstrene man setter ut. En ny leke er en linje i `KINDS` i `lekeplass.js`. En ny bane i `duellbaner.js` kommer med av seg selv. Den grønne portalen fører til den neste banen (`after` i `duellbaner.js`), og fra Endless halls til etasjen under. Valgene, monstrene og vennene blir med.
- `ett-liv.js`: Ett liv, hele historien uten å dø. Den har ikke lenger noen portal, for Sandbox tok plassen. Rekordene, turen og pokalen til dem som har spilt den, er der fortsatt.
- `bossjakt.js`: Bossjakt, seks store monstre etter hverandre i arenaen, på tid. Rekkefølgen er `BOSSES` i `lett.js`.
- `../monstre/skjold.js`: skjoldet til krigeren i den siste bølgen og i Gladiator. Det tar slag forfra til plankene er borte, og er til side når den stikker.
- `arena.js`: tribunene, tilskuerne, ildfatene og fanene rundt sanden.
- `galleri.js`: buegangen øverst i arenaen, med søyler, fakler og folk i åpningene.
- `skip.js`: ribbene og hologrammene i romskipet. `tanker.js`: tankene, med det vanlige monsteret sovende i væsken.
- `figurer.js`: alle figurene du kan være, snille og onde. Hvem som er låst til du har møtt dem, hva kroppen kan, hvilke moduser de er med i, og bildene av dem.
- `garderobe.js`: garderoben i lobbyen og det samme bak speilet, der alle er åpne. Figuren følger med ut i lobbyen, jungelen og de fleste modusene, også når den er et monster (`GAMES` i `figurer.js`), men ikke i historien.
- `../monstre/monsterevner.js` og `../monstre/kastevaapen.js`: de to evnene hvert monster har når du er det, og det de kaster (lavakule, stein, nett og spyd).
- Motorsagene høres likt enten monsteret jager deg, er en venn eller er deg selv: `Engine` i `../monstre/stemme.js`. Lydene (`kjedetomgang`, `kjedegass`, `kjederus` og `kjedebitt`) er klippet av ekte opptak fra Freesound, begge CC0: [431741](https://freesound.org/s/431741/) av Stefan021 og [345994](https://freesound.org/s/345994/) av ivolipa. De lages av `../monstre/verktoy/lag_motorsag.py`.
- `stil.js` og `leirspeil.js`: det du endrer på deg selv ved leirbålet i jungelen. Listene med farger, mønstre, maling og roller står i `stil.js`, tavla og tvillingen på stubben i `leirspeil.js`, og selve malingen i `../monstre/drakt.js`. Vennene i rommet får det gjennom `sammen.js` og `gjest.js`.
- `speil.js`: speilene som virker.
- `trener.js`: lysende hender og noen få ord som viser hvordan man går fort og svømmer. Den tier når man har fått det til én gang. Hendene lages i `viserhender.js`.
- `lobby.js`: lobbyen der du våkner, etter tegningen til Martin: bordet med øksene, speilet, benken og det låste skapet. Bak speilet er en hemmelig gang med kontrollpult, monstertavle, bann-hammer og spillerliste. Hammeren (`hammer.js`) kan tas ned og svinges, og det du slår på, blir stemplet BANNED. Den blir i lobbyen. Lista gjør ingenting før flere kan spille sammen.
- `apelyd.js`: lydene apen lager innimellom, etter hvordan den har det. Pausene og stemningene står øverst i fila.
- `intro.js`: starten. Du styrer selv i jungelen (`jungel.js`) og velger selv om du vil lære å gå, skyve deg opp og klatre (`ovelser.js`). Så kommer UFO-en (`ufo.js`), turen ut i galaksen og benken i romskipet (`inngrep.js`, med lampene og røyken i `operasjonslys.js` og romvesenet og laseren i `forsok.js`). Tidene står øverst i filene. `film.js` er felles for starten og slutten. Bladene, barken og skogbunnen til jungelen lages i Blender med `verktoy/jungel.py`.
- `pytt.js`: det aller første i jungelen. Du ser deg selv i en sølepytt og spiser en banan med din egen hånd (mellomrom på skjerm). Speilbildet er en ekstra figur under bakken, så det trengs ikke noe ekstra bilde.
- `vaakne.js`: du våkner liggende på bordet i lobbyen, setter deg opp foran speilet og kommer deg ned på gulvet. Tar fem sekunder.
- `knapper.js`: knapper man trykker på med hånden, i kontrollrommet og i romjageren.
- `ute.js`: gress, bakker, hus, himmel og gjerde på bum-kartet.
- `romvesen.js`: de store hodene som kikker ned der taket skulle vært. Bare husene har tak.
- `partitur.js`: musikken. På kartene i spillet er den hjertet i `puls.js`. Rom fra rombyggeren har musikken som er valgt der.
- `havlaat.js`: låta i havet. Den spiller fra begynnelse til slutt og tier når en ål er ute etter deg. Skriptet ligger i prosjektmappen musikk/dkc-28-12.
- `loypelaat.js`: låta til hinderløypa. Den går i ring mens du løper, får et oppløp etter den siste ringen og et sluttslag i mål. Skriptet er loype.py i samme mappe.
- `bygglaat.js`: låta til Build to survive (`bygg-runde.mp3`). Den har en del til byggingen, en til bølgen og en til den siste bølgen, og en slutt når du vinner eller taper. Skriptene er ny3.py, ny3miks.py og bygg_kutt.py i mappen musikk/bygg-31-12/runde-2.
- `havlaat.js`: de hele låtene i havet (`hav-laat.mp3`), på øya (`oy-snik-2.mp3`), på romskipet (`romskip-laat.mp3`), i den store jungelen (`skog-laat.mp3`) ved lagunen der (`lagune-laat.mp3`), i ruinbyen (`ruinby-laat.mp3`), i stormen (`storm-laat.mp3`), over trærne og i jungelen om natten (`traer-laat.mp3`), i Sandbox (`lek-laat.mp3`) og på månen (`maane-laat.mp3`). De tier når noen er ute etter deg. Skriptene er hav3.py i mappen musikk/dkc-28-12, oy3.py i musikk/kveld-28-12/hav-stil, og dk2.py, nye.py og dkf.py i musikk/kveld-28-12/runde-3, nye2.py i runde-4, ruin2.py i ruinbyen-2 og innspill.py i innspill.
- `massiv.js`: gjør det som ligger på havbunnen fast, trekant for trekant. `squeeze` i `spill.js` skyver spilleren ut igjen.
- `puls.js`: hjertet. Musikken er stille eller lav det meste av tiden og skinner i korte høydepunkter, mens resten av lyden viker. Et nytt høydepunkt lages med `game.sound.shine(kind, sekunder)`, der kind er `rolig`, `jakt` eller `stor`. Tempoet går i fire trinn, fra 77 slag i hvile til 108 i jakt, og hvert trinn har sine egne instrumenter. Når det er 60 sekunder igjen på klokka (`left` i `mood()`), går den for fullt på 120 slag, på alle kart, også i havet. Lobbyen har en roligere utgave. Når romjageren er klar på romskipet, tar låten `flukt` over og følger scenene i `Finale` (`ACTS` i `partitur.js`): heltetemaet mens du flyr, et løft når siktet er låst (`locked`), 120 slag i hyperfarten og dur når jorda kommer. Strykerne er med vilje sjeldne: fela og celloen kommer bare i `rare`, hver åttende runde. Bongoer, congas og store trommer spilles slag for slag etter mønstrene i `WALK`, `CREEP`, `RUN` og `STORM`, og bongoene kommer sist. På flukten svarer et kor av sjimpanser temaet (`fly-aper*`, `hyper-aper*`, `hjem-aper` og `ut-drag`). De er klippet av de samme opptakene som stemmen til apen, så kilden over gjelder dem også. Lydene ligger i `lyd/puls/`.

  Instrumentene er fra VSCO 2 CE, VCSL og Karoryfer (CC0). Fiolinen er klipp av innspillinger med John Garner, MinJi Kim og Ko Donghwi (Team DR) fra [Bach Violin Dataset](https://github.com/salu133445/bach-violin-dataset), brukt med lisensen [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). De er klippet, stemt og lagt i et felles rom. Navnene må bli stående i rulleteksten.
- `verktoy/kart.mjs`: lager romskipet, bum-kartet og arenaen, og legger oppdraget inn i Martins kart. Står basen der fra før, røres ikke Martins kart.

Spilleren har fem liv. Dør man, mistes ett liv, men man beholder det man har funnet, og i arenaen fortsetter man på samme bølge. Er alle brukt opp, får man fem nye, og bare banen man er på, begynner på nytt. I arenaen beholder man sverdet og bølgene man har slått også da. For hvert liv som ryker i en bølge, blir den litt roligere, se `MERCY` i `kamp.js`. Ekstra liv (`liv`) ligger på faste plasser, men er bare av og til der. Husene på bum-kartet er de samme til spillet startes på nytt.

## Dag og natt

Der det er gress ute, bytter det mellom dag og natt (`dogn.js`): 35 sekunder dag, 18 sekunder solnedgang, 150 sekunder natt og 14 sekunder morgen. Tidene står øverst i fila. Om dagen er det sol, blomster og malte hus, og ingen tåke. Om natta kommer tåka, romvesenene og monstrene. `world.night` går fra 0 til 1, og er alltid 1 på kart uten gress. Lysknappen stopper også sola. Om dagen spilles `musikk-sol`, som går saktere mens sola synker. Om natta er det hjertet som slår.
