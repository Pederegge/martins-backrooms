# Testspillere som aldri har sett spillet

Robotene i `sperre/` kjenner fasiten, så de finner aldri ut at en spiller ikke skjønner noe. Det gjør disse to.

## 1. Roboten som bare følger Mango
`node mango.cjs <bane> [frø]` går dit papegøyen flyr og ingen andre steder, uten at noe jager. Kommer den ikke fram, er veien feil. Den er en del av `sperre.cjs`. Lager du en ny bane, legger du den til i `NEED` og i `guided` i `sperre.cjs`.

Banen må si hva du skal til nå, enten som ting i `quest.items` eller som `wanted` i kapittelet. Er det vegger som ikke er ruter på kartet, må kapittelet også ha `ways`, se øya.

## 2. En agent som spiller blindt
Start `ROOT=<mappa> node spiller.cjs <port> <bane, modus:navn eller ny> <bildemappe> [frø]`. Gi en agent `spiller.md`, porten, hvem den er (barnet, den nye eller den utålmodige) og høyst 60 til 80 kommandoer. Agenten får bare bilder, beskjeder og lyder. Den må ikke få vite noe om banen.

Bestått er når spilleren selv kan svare på hva den skulle gjøre, hvorfor, og om det virket, og kommer i mål. Gjør dette når en bane er ny, når oppgaven eller beskjedene er endret, og før en testrunde med mennesker. En bane som stryker, legges ikke ut som ferdig.

## Dette kan bare mennesker i briller svare på
Om grep, kast og lading sitter i hendene, om lydene høres fra riktig sted, om man blir kvalm, og om det er gøy.
