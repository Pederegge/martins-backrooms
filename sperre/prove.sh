#!/bin/bash
# Legger en utgave på testlenken, uten å røre Martins lenke: https://pederegge.github.io/martins-backrooms/prove/verden/
#   bash sperre/prove.sh [commit]
# Lager en ny commit oppå siste main der bare prove/ er byttet, og skriver ut navnet på den. Den legges ut med en vanlig pull request.
# Utgaven husker for seg selv, så den aldri rører turen, poengene eller rekordene i den vanlige på samme briller.
set -euo pipefail
cd "$(dirname "$0")/.."
git fetch -q origin main
FROM=$(git rev-parse "${1:-HEAD}^{commit}"); MAIN=$(git rev-parse origin/main)
export GIT_INDEX_FILE=$(mktemp -u)
trap 'rm -f "$GIT_INDEX_FILE"' EXIT
git read-tree "$MAIN"
git rm -rq --cached --ignore-unmatch prove
for d in verden monstre vendor room; do git read-tree --prefix="prove/$d/" "$FROM:$d"; done
PAGE=$(git show "$FROM:verden/index.html" | VERSION=${FROM:0:7} python3 -c '
import os, sys
page = sys.stdin.read()
def swap(old, new):
    global page
    assert page.count(old) == 1, f"fant ikke «{old}» i verden/index.html"
    page = page.replace(old, new)
swap("<title>APEduction</title>", "<title>APEduction test " + os.environ["VERSION"] + "</title>")
swap("href=\"../trygg/", "href=\"../../trygg/")
swap("<script type=\"importmap\">", """<script>
for (const how of ["getItem", "setItem", "removeItem"]) {
  const real = Storage.prototype[how];
  Storage.prototype[how] = function (key, ...more) { return real.call(this, `prove.${key}`, ...more); };
}
</script>
<script type="importmap">""")
sys.stdout.write(page)' | git hash-object -w --stdin)
git update-index --add --cacheinfo "100644,$PAGE,prove/verden/index.html"
git commit-tree "$(git write-tree)" -p "$MAIN" -m "Testlenken har nå ${FROM:0:7}" -m "$(git log -1 --format=%s "$FROM")"
