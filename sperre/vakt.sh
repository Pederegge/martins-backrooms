#!/bin/bash
# Etter at noe er lagt ut: venter til siste main er publisert, og sjekker at hver fil på nettet er lik. Rundt ett minutt.
#   bash sperre/vakt.sh
set -uo pipefail
cd "$(dirname "$0")/.."
git fetch -q origin main; H=$(git rev-parse origin/main); D=$(mktemp -d); trap 'rm -rf "$D"' EXIT
echo "main ${H:0:7} $(git log -1 --format=%s "$H")"
for _ in $(seq 1 45); do
  S=$(gh api "repos/pederegge/martins-backrooms/actions/runs?per_page=1&head_sha=$H" --jq '.workflow_runs[0]|"\(.status) \(.conclusion)"')
  [[ $S == completed* ]] && break; sleep 10
done
echo "publisering: $S"; [ "$S" = "completed success" ] || { echo RØDT; exit 1; }
FOLDERS=(); for d in verden monstre vendor room test prove; do git cat-file -e "$H:$d" 2>/dev/null && FOLDERS+=("$d"); done
git archive "$H" "${FOLDERS[@]}" | tar -x -C "$D"; cd "$D"
export H
same() { for n in 1 2 3; do curl -sf "https://pederegge.github.io/martins-backrooms/$1?v=$H$n" | cmp -s - "$1" && return; sleep 5; done; echo "  ULIK $1"; }
export -f same
BAD=$(find . -type f -printf '%P\0' | xargs -0 -P16 -I{} bash -c 'same "$1"' - {})
echo "$(find . -type f | wc -l) filer sammenlignet"
[ -z "$BAD" ] && echo GRØNT || { head -20 <<<"$BAD"; echo "RØDT, gå tilbake til forrige utgave"; exit 1; }
