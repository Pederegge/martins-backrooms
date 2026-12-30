#!/bin/bash
# Henter scenen med Produsenten fra en commit, så den kan klippes før den er med i spillet: bash regi/produsent/hent.sh <commit>
# Bare filer i denne mappen endres. index.html peker monstre/livsform.js hit for denne scenen, så spillet er urørt.
# Slett mappen når scenen er i spillet, og pek scener.js og index.html på de vanlige filene.
set -euo pipefail
cd "$(dirname "$0")"
FROM=$(git rev-parse "$1^{commit}")
sed -e "s#'\.\./verden/bilder/skinn#'./skinn#; s#'\.\./verden/#'../../verden/#g; s#'\./figur\.js'#'../../monstre/figur.js'#; s#'\./livsform\.js'#'../../monstre/livsform.js'#; s#'\./figurer/#'../regi/produsent/#g" <(git show "$FROM:monstre/produsent.js") > scene.js
sed -e "s#'\.\./verden/bilder/skinn#'./skinn#; s#'\.\./verden/#'../../verden/#g; s#from '\./#from '../../monstre/#g" <(git show "$FROM:monstre/livsform.js") > livsform.js
for f in $(git ls-tree --full-tree --name-only "$FROM" monstre/figurer/ verden/bilder/ verden/lyd/ verden/opptak/ 2>/dev/null | grep -E '/(produsent|skinn-stol)'); do git show "$FROM:$f" > "$(basename "$f")"; done
echo "$FROM" > utgave.txt
ls -la
