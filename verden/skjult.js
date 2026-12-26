// De hemmelige verdenene bak veggene med feil bilde: hvor portalene står, og hvor mange nuggets det er på hvert sted.
// Rutene er innerst i rommene bak de hemmelige veggene. Selve stedene er tretopp.js, klosser.js og lava.js, se hemmelig.js.
export const SECRETS = {
  tretopp: { from: 'martins-kart', x: 0, y: 17, turn: 1 },
  klosser: { from: 'martins-kart', x: 25, y: 30, turn: 0 },
  lava: { from: 'romskip', x: 4, y: 9, turn: 2 },
};
export const NUGGETS = { tretopp: 5, klosser: 5, lava: 5 };

export const isSecret = (key) => Object.hasOwn(SECRETS, key ?? '');

// Setter portalene inn på et vanlig kart. Det gylne lyset viser vei når du først er gjennom veggen.
export function addSecrets(bane) {
  for (const [to, s] of Object.entries(SECRETS)) {
    if (s.from !== bane.key || !bane.floorAt(s.x, s.y)) continue;
    bane.things = bane.things.filter((t) => t.x !== s.x || t.y !== s.y);
    bane.things.push({ type: 'portal', x: s.x, y: s.y, colour: 'varm', turn: s.turn, to });
  }
}
