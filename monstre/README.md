# Monstrene og spillerens kropp

[Prøvesiden](https://pederegge.github.io/martins-backrooms/monstre/) viser det samme som hovedspillet i `verden/`, men der kan du trykke J for å se jumpscarene og K for å få en evne. Figurene er bygget etter tegninger.

- `jeger.js`: hva et monster gjør. Fart, syn og hvor lenge det leter, står øverst i `CHOICES`.
- `tyngde.js`: tyngden i monstrene. De lener seg i farten og svingene, hendene står fast i gulvet, hodet finner deg før kroppen snur, og kjeven følger stemmen.
- `monster.js`: slagene av monstre, `vanlig`, `liten`, `stor`, `sag`, `kriger`, `kjempe`, `kryper`, `hornet` og `spytter`, og hva som skiller dem.
- `duell.js`: parering, balanse, det svake punktet som lyser i brystet, og våpen som slås ut av hendene. Holder du sverdet på tvers, tar det imot slaget. Løfter du det rett før slaget, treffer du mens monsteret lyser rødt, eller slår du det nok ganger, mister det balansen og står åpent. Små fiender med ett liv stoppes alltid av et treff. Våpen på bakken kan du ta opp med venstre hånd og kaste (T på skjermen), og eieren går og henter det etter noen sekunder. Bossene blir rasende ved halv styrke: de brøler, lærer slaget i `second` og roper på `calls` i `KINDS`. Små fiender hopper unna når du svinger, og løper når en stor faller.
- `treff.js`: det du ser når noe treffer. Lys som henger etter bladet, merker der det traff, ring ved parering og avvæpning. `game.slow(sekunder, hvor mye)` lar monstrene gå saktere et øyeblikk uten at spilleren merker det i egne bevegelser. `Lesson` i `duell.js` er det lysende sverdet som viser hvordan man blokkerer, til man har fått det til to ganger (`chimps.blokk` i nettleseren).
- `flokk.js`: hvem som får angripe når de er mange, og varselet før et slag.
- `skygger.js`: de enorme, mørke romvesenene over romskipet, der kartet har merket «romvesen».
- `kjemper.js`: armen deres.
- `figur.js`: `uDried` tørker inn det røde på monstrene, og `uFade` løser opp hoder i lys. Spillet skal ikke ha friskt blod.
- `sverd.js` og `klinge.js`: strømsverdet, og hvordan det ser ut for hver oppgradering.
- `blaster.js`: blasteren minibossen slipper.
- `aal.js`: ålen i vannet. Størrelse, fart og hvor lenge den venter, står øverst i `EELS`. Den store i havet er fast og har pigger. Et bitt eller et stikk dytter deg unna og koster litt luft, men aldri et liv (`sting` i `jaktspill.js`).
- `titan.js`: den hvite titanen i ruinbyen. Banen sier hvor føttene er, resten bøyes her.
- `blekksprut.js`: blekksprutmonsteret i stormen. Banen sier hvor kroppen og tuppene på de åtte armene er.
- `ledd.js`: leddene og huden de to deler.
- `bamser.js`: bamsene på gresset om dagen.
- `vindu.js`: romvesenet som slår mot ruta i poden.
- `skremsel.js`: jumpscarene.
- `armband.js`: tek-armbåndet på høyre arm, der evnene settes inn som minnekort.
- `evner.js`: evnene, hvor lenge de virker og hvor lenge de må hvile.
- `kjempekamp.js`: titanen som fiende i arenaen, seksten meter høy. Merket i sanden viser hvor foten kommer. Den feier med armen og griper deg eller en av vennene dine. Slå anklene som lyser, så velter den, og da når du nakken.
- `bosser.js`: de andre bossene, hva de tåler og hvilke angrep de går gjennom. Angrepene står i `angrep.js`, og merkene, steinene og lavaen på bakken i `stein.js`. Slagene de vanlige fiendene veksler mellom, er `moves` i `monster.js`.
- `blekkampen.js`: blekkspruten i arenaen. Den bygger på `kjempekamp.js`, og kommer opp av vannet i midten. Tre avhogde armer, så synker hodet ned til deg.
- `jaktspill.js`: setter alt sammen i spillet. Bygger på `kampspill.js` (evnene, sverdet, buen, blasteren, skjoldet og duellen), som bygger på `skrekkspill.js` (skremmene, teppet og risting i hendene).
- `kropp.js`: kroppen din, med armer som følger kontrollerne.
- `strek.js`: tegneseriestilen på apen, med skygge i to trinn og mørk strek rundt. Gjelder figurer med `_STREK` på punktene.
- `drakt.js`: draktene og hanskene fra butikken, malt på apen i skyggekoden. De følger kroppen fordi de regnes ut fra formen i hvilestilling, så alle apene kan bruke dem.
- `liv.js`: øynene til apen, blunking, blikk og ører som rykker til.
- `mimikk.js`: ansiktsuttrykkene. Hodet er bygget uten munn og bryn (`verktoy/lag_spiller.py`), og de tegnes her. Uttrykkene står i `LOOKS`, målene per ape i `FACES`, med `rest` for det som er eget når apen er i ro. Endres et hode, skriv ut målene på nytt med `MAAL=1 APE=<navn>` og bytt linja i `FACES`. En film uten egen klokke bruker `pose(figure, { fierce: 0.7, hurt: 0.3 })`.
- `pels.js`: tykk pels i lag for figurer med `_PELS` på punktene. Den valgte apen har glatte flater og bruker den ikke.
- `svommetak.js`: crawl og brysttak for apen når du spiller på skjerm.
- `figur.js`: gir figurene lys og tåke fra rommet.
- `stemme.js`: lydene.
- `figurer/`: figurene slik spillet leser dem.

Å gå, svømme og klatre med armene ligger i `verden/armer.js`, og vannet i `verden/vann.js`. Lange svømmetak gir fart, og korte plask gir lite. Grensene heter `TAKE` øverst i `armer.js`.

## Hvor monstrene er

Hver plass som er merket «monster» på kartet, har sitt eget monster, høyst tre per kart. De holder seg helst i sin del av kartet. De svømmer i dypt vann, med bare øynene over vannet, men går ikke gjennom hemmelige vegger, portaler, hull eller kraftfeltet rundt basen.

Der det er dag, ligger de nede i bakken. Når det blir natt, graver de seg opp.

## Sverdet og romvesenene

Sverdet trekkes opp av vannet der kartet har merket «sverd», og blir kraftigere for hver del. På skjerm slår du med museknappen eller mellomrom.

Skyggene på romskipet slår hendene ned mot deg. En rød ring på gulvet viser hvor hånden kommer, i rundt to sekunder. Gå ut av ringen, eller slå hånden vekk med sverdet. Tidene og avstandene står øverst i `skygger.js`. De begynner ikke før du har kommet deg sju meter fra der du startet, og for hver gang de har tatt deg, sikter de litt lenger.

Blasteren er bygget i Blender av `verktoy/lag_blaster.py` og ligger i `figurer/blaster.glb`. Den har ikke skjelett. Delene `Lop`, `LukeL`, `LukeR` og `Avtrekker` flytter spillet på, og alt i delen `Plasma` males lyseblått av spillet. Hold inne avtrekkeren på blasteren i omtrent et sekund og slipp, så kommer det store skuddet. Panseret til `hornet` må slås av før det tar skade, og `spytter` holder avstand.

## Ålen og bamsene

Ålen svømmer i ring rundt deg, stopper og åpner kjeften. Rett før den stuper, har den valgt retning, og da svømmer man til siden. Et skudd eller et slag skremmer den vekk. Den store kommer ikke inn der det er trangere enn to ruter. I de dype bassengene bor det en liten, som bare angriper når man er lenge i vannet.

Bamsene tar aldri liv. Når det blir natt, sitter de stille og følger deg med blikket.

## Lyset er pause

B, Y eller L skrur på lyset. Mens det er på, står alt stille, også spilleren. Hver gang det kommer på, står hvert monster én meter nærmere, målt langs veien det må gå. Avstanden heter `closer` i `jeger.js`.

## Buen

`game.gainBow()` gir buen med fire piler. I VR ligger den i venstre hånd, og strengen tas med avtrekkeren på høyre. På skjerm trekker du med høyre museknapp, og på prøvesiden gir B deg buen. Mens du har den, er sverdet og blasteren borte. Fart, siktehjelp og sprengning står øverst i `bue.js`.

## Titanen

Banen gir `figure.update` stedene føttene står. `peek` får den ned på huk, og `reach` strekker en hånd fram. `Taken` i `grep.js` er scenen der den tar deg. Kroppen er 8,6 meter bred når den går og 10 meter på huk, så velg steder med plass.

## Regler for jumpscarene

- Det skal aldri blinke mer enn tre ganger i sekundet. Rommet blir mørkt og lyst igjen høyst to ganger i en hel jumpscare.
- Kameraet flyttes eller ristes aldri i VR. Det er monsteret som beveger seg.
- Tar du av brillene eller åpner Meta-menyen, stopper spillet og lyden.

## Fra Blender til spillet

Figurene lages i Blender 5.3. Spilleren har lange armer, og to korte lår med bandasje etter at beina er tatt. Hver fil har ett skjelett og bevegelsene `Stå`, `Gå` og `Løp`. Monsteret har også `Angrep` og `Svøm`. Navnene på knoklene og bevegelsene må ikke endres.

```
python3.13 -m pip install bpy==5.3.1 numpy scipy scikit-image opencv-python-headless
cd monstre/verktoy
python3.13 lag_monster.py <mappe>/monster.blend
python3.13 lag_monster.py <mappe>/monster-liten.blend liten
python3.13 lag_monster2.py <mappe>/monster-sag.blend
python3.13 lag_romvesen.py <mappe>/romvesen.blend <mappe>/romvesen-arm.blend
python3.13 lag_spiller.py <mappe>/spiller.blend   # APE=r1 til r9, kose, loeve og flere gir de andre utgavene
python3.13 lag_aal.py <mappe>/aal.blend
python3.13 lag_bamse.py <mappe>/bamse.blend
python3.13 lag_vakt.py <mappe>/vakt.blend
python3.13 lag_boddel.py <mappe>/boddel.blend
python3.13 lag_bue.py <mappe>/bue.blend
python3.13 lag_titan.py <mappe>/titan.blend
python3.13 lag_blekksprut.py <mappe>/blekksprut.blend
python3.13 lag_max.py <mappe>/max.blend
python3.13 eksporter.py <mappe>/monster.blend ../figurer/monster.glb
python3.13 eksporter.py <mappe>/spiller.blend ../figurer/spiller.glb
python3.13 lyder.py ../lyd
```

`liten` kan byttes med `stor`, `kriger`, `kjempe`, `kryper`, `hornet` eller `spytter`. Alle slagene har samme skjelett og bevegelser.

Apene man kan velge ved speilet, står i `valgt.js`. Hver av dem har `figurer/spiller-<navn>.glb` (bygget med `APE=<navn>`, og den blå heter `valgt` og Kiki `kiki3`), `figurer/fange-<navn>.glb` og en rute i `figurer/aper-2.webp`. Endres kroppen i `lag_spiller.py`, må alle bygges på nytt, og filen må få nytt navn (`EDITION` i `valgt.js`). `kjennetegn.js` er teipen til Bo, armbåndene og plasteret til Kiki og beltet til Pip. Vennene Kiki, Bo og Pip kan bare velges til modusene. De står i `PALS`, og ansiktene lages av `verden/verktoy/venneaper.cjs`.

`lag_monster.py`, `lag_monster2.py`, `lag_romvesen.py`, `lag_spiller.py`, `lag_aal.py`, `lag_bamse.py`, `lag_vakt.py`, `lag_titan.py` og `lag_blekksprut.py` bygger figurene fra bunnen av. Er en .blend-fil endret for hånd, skal bare `eksporter.py` kjøres, ellers forsvinner endringene.

Titanen og blekkspruten er ti ganger så store i spillet som i Blender, og har ingen ferdige bevegelser. Armene til blekkspruten finnes bare i `blekksprut.js`.

Hunden Max har heller ingen ferdige bevegelser. `hund.js` regner ut hvordan han går, løper, sitter, ligger og biter, og setter potene på bakken.

Knokkelen `Munn` på monsteret er stedet øynene dine havner når det biter. `Øyne` på spilleren er øyehøyden.

`eksporter.py` sier fra hvis noe mangler eller figuren er for tung for brillene. Martins tegninger skal ikke legges i dette prosjektet.

## Å være et monster

I garderoben i lobbyen, og på tavla bak speilet, kan man velge å være et monster man har møtt. Da følger armene til monsteret dine egne hender, både foran deg og i speilet, og hodet nikker når du nikker. Sagbladet går fortere når du svinger armen. Går du ut av rommet, er du apen igjen. Koden er i `forkledning.js`, og hvem man kan være står i `FIGURES` i `verden/figurer.js`.

A i brillene og F på skjerm bruker evnen til monsteret, både der og i Be the monster. Hvem som har hvilken evne, og hva den gjør, står i `POWERS` i `monsterevner.js`. Dukkene i garderoben er til å prøve dem på.
