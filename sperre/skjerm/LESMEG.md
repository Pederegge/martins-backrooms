# Prøve spillet på datamaskin

Tre filer:

- `prove.cjs` er den faste prøven, og den er med i sperren. Den bruker ekte trykk på mus, taster og en liksom-håndkontroll. Den svarer med 1 om noe er galt.
- `spiller.cjs` er en server en agent spiller mot, med hele skjermbildet. `spiller.md` er oppdraget agenten får.
- `kontroll.cjs` er liksom-håndkontrollen de to andre bruker.

## En runde med testere

1. Frys en utgave i en egen arbeidsmappe: `git worktree add /tmp/runde <commit>`. Da kan noen rette mens andre spiller.
2. Velg stedene og hvem som spiller hvert sted: Mac med styreflate (viktigst), mus, bare taster og håndkontroll. Ta også med en som aldri har spilt, og en som er vant til skytespill.
3. Start høyst fire om gangen: `node sperre/skjerm/spiller.cjs <port> <sted> <mus, flate, taster eller kontroll> <bildemappe>`. Hver agent får `spiller.md`, adressen og rollen, og ikke noe om hva som nettopp er rettet.
4. Hver tester gir en karakter fra 1 til 10 og en liste: alvorlig (stopper deg), plagsomt og smått. En kritiker leser alle svarene til slutt og har siste ord.
5. Den som retter, skal ikke gi karakter. Det som var alvorlig, blir en ny prøve i `prove.cjs`.
6. Neste runde har nye testere. Ferdig er to runder på rad uten noe alvorlig og med minst 8 fra alle.

## Det prøven ikke kan si noe om

Hvordan styreflaten kjennes, om det går jevnt på en ekte Mac, og om det er gøy. Det må et menneske prøve.
Bildene i små ruter, som delene på byggetavla, er tomme her fordi tegningen er slått av til bildet tas. Det er ikke en feil i spillet.
