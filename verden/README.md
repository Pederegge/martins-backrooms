# Rombyggeren og verdenen

- `bygger/` er siden på Macen, der Martin tegner rommene ovenfra.
- `verden/` gjør tegningen om til 3D. Åpne den i brillene for å spille.

Viktige filer i `verden/`:

- `bane.js`: hva et rom består av, og hvordan det lagres og deles.
- `lys.js`: regner ut lyset én gang når rommet åpnes.
- `verden.js` og `flater.js`: bygger rommet og bestemmer hvordan vegger, vann, ild og tåke ser ut.
- `lyd.js`: musikk og lyder, med retning og demping bak vegger.
- `spill.js`: gange, kollisjon, styrespaker og trygg-knappen (B, Y eller L).
- `overfor.js`: sender rommet til brillene med en kode på fire tall, via PeerJS.

Lydene og bildene er laget med skriptene i `verktoy/`. Ingen opptak er brukt.
Lamper som flimrer, skifter aldri oftere enn hvert 0,35 sekund. Det gir under to blink i sekundet. Hold det under tre.

`bibliotek/peerjs.min.js` er [PeerJS](https://peerjs.com) 1.5.5 med MIT-lisens.
