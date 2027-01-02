// Modusene som er laget, men ikke sluppet ennå. Peder valgte 29.12.2026 hva som er åpent fra start, og resten kommer én bolk om gangen.
// Den øverste er neste. Slipper du en modus, tar du den ut av lista og legger ut en ny utgave. Ingenting åpnes av klokka, så datoene kan flyttes.
// Tjenesten med verdenslista bruker også denne, gjennom satser.js. Den må legges ut på nytt når lista endres, ellers regner den feil på dagens utfordring.
// The Colosseum (gladiator) ble åpnet for alle fra start 2.1.2027, etter ja fra Peder.
export const WAITING = [['ting'], ['bossjakt'], ['uendelig']];

// 0 er ute, 1 er den neste, og høyere tall kommer senere.
export const turnOf = (key) => WAITING.findIndex((group) => group.includes(key)) + 1;
