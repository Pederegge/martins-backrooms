# [▶ NEW GAME (nytt spill)](https://pederegge.github.io/martins-backrooms/ny/)

## [▶ Family test](https://pederegge.github.io/martins-backrooms/verden/?family&test)

# [▶ CONTINUE (fortsett)](https://pederegge.github.io/martins-backrooms/verden/)

## [Testrommet](https://pederegge.github.io/martins-backrooms/)

## [Rombyggeren (på Macen)](https://pederegge.github.io/martins-backrooms/bygger/)

# Backrooms i VR

Et skrekkspill for Meta Quest 3 som kjører i nettleseren på brillene.

Denne versjonen er bare et testrom. Det viser om VR starter, hvor jevnt bildet går, og om det er mulig å høre hvor en lyd kommer fra.

Prøv det på egen maskin med `python3 -m http.server` i denne mappen, og åpne `http://localhost:8000`.

3D-biblioteket i `vendor` er [Three.js](https://threejs.org) versjon 0.188.0, med MIT-lisens.

## Grafikken

Lyset er regnet ut på forhånd i Blender og lagret som et bilde, slik at brillene slipper å gjøre det mens man spiller. Teksturene er laget med egne skript.

```
pip install bpy numpy scipy opencv-python-headless
cd tools
python textures.py ../room
python bake.py ../room 200
```

Vegger og lamper står øverst i `tools/bake.py`. Kjør skriptene på nytt etter en endring.

`teknikkprove/` er en egen side som finner ut hvor mye brillene rekker å tegne i nettleseren. Den hører ikke til spillet, og kan slettes når teknikken til butikkene er valgt.
