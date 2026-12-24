# Rombyggeren og verdenen

- `bygger/` er siden på Macen, der Martin tegner rommene ovenfra.
- `verden/` gjør tegningen om til 3D. Åpne den i brillene for å spille.

Viktige filer i `verden/`:

- `bane.js`: hva et rom består av, og hvordan det lagres og deles.
- `lys.js`: regner ut lyset én gang når rommet åpnes.
- `verden.js` og `flater.js`: bygger rommet og bestemmer hvordan vegger, vann, ild og tåke ser ut.
- `lyd.js`: musikk og lyder, med retning og demping bak vegger.
- `spill.js`: kollisjon, styrespaker, portaler og lyset (B, Y eller L), som også er pause.
- `armer.js`: å gå med hendene i VR. Hendene er alltid der armene peker, men stopper foran vegger. Tallene øverst bestemmer hvor lett det er.
- `rom/martins-kart.json`: kartet Martin tegnet på ark, gjort om til ruter. I rombyggeren ligger det under «Mine rom».
- `oppstart.js` og `nyeste.js`: sørger for at samme lenke alltid gir siste utgave. GitHub lar ellers nettleseren bruke lagrede filer i ti minutter.
- `overfor.js`: sender rommet til brillene med en kode på fire tall, via PeerJS.

Spillet og rombyggeren kjører `HuntGame` fra `monstre/`. Monsteret kommer bare i rom der det er satt ut minst én monsterplass.

En portal kan ha `locked: true` og er da mørk og stengt til noe kaller `game.unlock()`. Med `to` fører den til et annet kart. Kartene står i `MAPS` i `bane.js`. Har det andre kartet en portal med `to` tilbake, kommer man ut av den. Ellers begynner man på start.

Når `rom/martins-kart.json` endres, vises det nye kartet først neste gang siden åpnes. Rommet som sist ble hentet fra Macen, ligger bak knappen «Bytt til».

Ruter kan ha skrått hjørne (`corner`), og `water` er 1 for vann, 2 for dypt vann og 3 for hull. Monsteret bruker `bane.blocked(x, y)` til å holde seg unna hull, dypt vann og portaler.

Lydene og bildene er laget med skriptene i `verktoy/`. Ingen opptak er brukt.
Lamper som flimrer, skifter aldri oftere enn hvert 0,35 sekund. Det gir under to blink i sekundet. Hold det under tre.

`bibliotek/peerjs.min.js` er [PeerJS](https://peerjs.com) 1.5.5 med MIT-lisens.

## Oppdraget

Rekkefølgen er Martins kart, romskipet, bum-kartet, romskipet igjen og nødpoden.

- `oppdrag.js`: nøkkelen i fire biter, basen med kraftfelt og fem minutter, husene på bum-kartet, strømkjernen og skjermen på håndleddet.
- `flukt.js`: turen hjem i nødpoden.
- `ute.js`: gress, bakker, hus, himmel og gjerde på bum-kartet.
- `romvesen.js`: de store hodene som kikker ned der taket skulle vært. Bare husene har tak.
- `partitur.js`: musikken. Den skifter tema etter kartet og blir mer intens når et monster er nær eller tiden er knapp.
- `verktoy/kart.mjs`: lager romskipet og bum-kartet, og legger oppdraget inn i Martins kart. Står basen der fra før, røres ikke Martins kart.

Spilleren har fem liv. Dør man, mistes ett liv, men biter og evner beholdes. Er alle brukt opp, begynner alt på nytt på det første kartet. Ekstra liv (`liv`) ligger på faste plasser, men er bare av og til der. Husene på bum-kartet er de samme til spillet startes på nytt.
