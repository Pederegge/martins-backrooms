# Monsteret og spillerens kropp

[Prøvesiden](https://pederegge.github.io/martins-backrooms/monstre/) har et monster som jager deg, en jumpscare og en egen kropp. Begge figurene er bygget etter tegninger. Hovedspillet i `verden/` og rombyggeren bruker det samme monsteret, men bare i rom der det er satt ut en monsterplass.

- `jeger.js`: hva monsteret gjør. Fart, syn og hvor lenge det leter, står øverst i `CHOICES`.
- `jaktspill.js`: setter monsteret inn i spillet og styrer jumpscaren.
- `kropp.js`: kroppen din, med armer som følger kontrollerne.
- `figur.js`: gir figurene lys og tåke fra rommet.
- `stemme.js`: lydene til monsteret.
- `figurer/`: figurene slik spillet leser dem.

## Hvor monsteret er

Det starter på en av plassene som er merket «monster» på kartet. Kart uten en slik plass har ikke noe monster, bortsett fra på prøvesiden, som bruker `unmarked: true`. Det svømmer i dypt vann, med bare øynene over vannet, men går ikke i hull eller portaler. Kommer du til en del av kartet det ikke når, dukker det opp på plassen sin der etter noen sekunder.

## Lysknappen

B, Y eller L skrur på lyset. Hver gang det kommer på, står monsteret én meter nærmere, målt langs veien det må gå. Avstanden heter `closer` i `jeger.js`. Lyset står på til knappen trykkes igjen.

## Regler for jumpscaren

- Bildet blir mørkt én gang og lyst én gang. Det skal aldri blinke mer enn tre ganger i sekundet.
- Nødstoppen (A eller X, og X på Macen) stopper alt med en gang, også midt i angrepet.
- Kameraet flyttes eller ristes aldri i VR. Det er monsteret som beveger seg.

## Fra Blender til spillet

Figurene lages i Blender 5.3. Hver fil har ett skjelett og bevegelsene `Stå`, `Gå` og `Løp`. Monsteret har også `Angrep` og `Svøm`. Navnene på knoklene og bevegelsene må ikke endres.

```
python3.13 -m pip install bpy==5.3.1 numpy scipy scikit-image opencv-python-headless
cd monstre/verktoy
python3.13 lag_monster.py <mappe>/monster.blend
python3.13 lag_spiller.py <mappe>/spiller.blend
python3.13 eksporter.py <mappe>/monster.blend ../figurer/monster.glb
python3.13 eksporter.py <mappe>/spiller.blend ../figurer/spiller.glb
python3.13 lyder.py ../lyd
```

`lag_monster.py` og `lag_spiller.py` bygger figurene fra bunnen av. Er en .blend-fil endret for hånd, skal bare `eksporter.py` kjøres, ellers forsvinner endringene.

Knokkelen `Munn` på monsteret er stedet øynene dine havner når det biter. `Øyne` på spilleren er øyehøyden.

`eksporter.py` sier fra hvis noe mangler eller figuren er for tung for Quest 2. Martins tegninger skal ikke legges i dette prosjektet.
