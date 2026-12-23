# Monsteret og spillerens kropp

[Prøvesiden](https://pederegge.github.io/martins-backrooms/monstre/) har et monster som jager deg, en jumpscare og en egen kropp. Begge figurene er midlertidige dukker. Hovedspillet i `verden/` er ikke endret.

- `jeger.js`: hva monsteret gjør. Fart, syn og hvor lenge det leter, står øverst i `CHOICES`.
- `jaktspill.js`: setter monsteret inn i spillet og styrer jumpscaren.
- `kropp.js`: kroppen din, med armer som følger kontrollerne.
- `figur.js`: gir figurene lys og tåke fra rommet.
- `stemme.js`: lydene til monsteret.
- `figurer/`: figurene slik spillet leser dem.

## Regler for jumpscaren

- Bildet blir mørkt én gang og lyst én gang. Det skal aldri blinke mer enn tre ganger i sekundet.
- Trygg-knappen (B, Y eller L) stopper alt med en gang, også midt i angrepet.
- Kameraet flyttes eller ristes aldri i VR. Det er monsteret som beveger seg.

## Fra Blender til spillet

Figurene lages i Blender 5.3. Hver fil har ett skjelett og bevegelsene `Stå`, `Gå` og `Løp`. Monsteret har også `Angrep`. Navnene på knoklene og bevegelsene må ikke endres.

```
python3.13 -m pip install bpy==5.3.1 numpy
cd monstre/verktoy
python3.13 lag_midlertidig.py <mappe>
python3.13 eksporter.py <mappe>/monster-midlertidig.blend ../figurer/monster.glb
python3.13 eksporter.py <mappe>/spiller-midlertidig.blend ../figurer/spiller.glb
python3.13 lyder.py ../lyd
```

`eksporter.py` sier fra hvis noe mangler eller figuren er for tung for Quest 2. Martins tegninger skal ikke legges i dette prosjektet.
