// Apen gir lyd fra seg innimellom, så du hører hvordan den har det. Sjelden og lavt, og aldri den samme to ganger på rad.
const FIRST = 14;            // sekunder på en ny bane før den sier noe
const GAP = 16;              // minst så lenge er den stille, også når det skjer noe
const QUIET = [50, 95];      // og så lenge går det når ingenting skjer
const LEVEL = 0.42;
const FEW = 2;               // så få liv igjen, og den er redd

// Hver stemning har lydene sine: navn, styrke og fart.
const MOODS = {
  glad: [['sjimp-glad', 1, 1], ['sjimp-glad', 0.9, 1.14], ['sjimp-vaakne', 1.1, 1.18]],
  stolt: [['sjimp-rop', 0.9, 1.12], ['sjimp-glad', 1.1, 1.06]],
  rolig: [['sjimp-vaakne', 0.8, 1.06], ['sjimp-glad', 0.55, 0.94]],
  urolig: [['sjimp-vaakne', 0.8, 0.9], ['sjimp-klynk2', 0.5, 1.05]],
  redd: [['sjimp-klynk2', 0.75, 1], ['sjimp-klynk', 0.65, 1.06], ['sjimp-klynk2', 0.7, 1.12]],
  lettet: [['pesing', 0.6, 1.15], ['sjimp-vaakne', 0.9, 1]],
};
const between = ([a, b]) => a + Math.random() * (b - a);

export class ApeVoice {
  constructor(game) {
    this.game = game;
    this.wait = between(QUIET) * 0.6;
    this.still = FIRST;
    this.last = '';
  }

  // Noe har skjedd. Er det for kort tid siden sist, lar den det være.
  feel(mood) {
    if (this.still > 0) return false;
    const list = MOODS[mood].filter(([name, , rate]) => name + rate !== this.last);
    const [name, level, rate] = list[Math.floor(Math.random() * list.length)];
    const { game } = this;
    this.last = name + rate;
    this.still = GAP;
    this.wait = between(QUIET);
    this.mood = mood;
    game.me?.alive?.say(0.6); // synes i speil
    // Lyden kommer fra din egen munn, rett under øynene.
    game.sound?.from(name, [game.head.x, game.head.y - 0.12, game.head.z], { level: LEVEL * level, rate: rate * (0.97 + 0.06 * Math.random()), reach: 2 });
    return true;
  }

  // calm er om det er plass til den nå. Midt i en film, en skrekkscene, en kamp eller under vann er den stille.
  update(delta, calm) {
    const { game } = this;
    const { quest } = game;
    this.still -= delta;
    const found = (quest.carried?.size ?? 0) + (quest.placed?.size ?? 0) + (quest.dive?.found?.size ?? 0);
    const now = { bane: game.bane, done: quest.done ?? 0, found, lives: quest.lives, skills: game.skills?.owned?.size ?? 0 };
    const hunted = (game.monsters ?? []).some((m) => m.root.visible && m.away <= 0 && m.hunter.state === 'jager');
    const was = this.was ?? now;
    this.was = now;
    this.chased = hunted ? (this.chased ?? 0) + delta : this.chased;
    if (now.bane !== was.bane) { this.still = Math.max(this.still, FIRST); this.chased = 0; return; }
    if (!calm) return;
    if (now.done > was.done) this.feel('stolt');
    else if (now.lives > was.lives || now.found > was.found || now.skills > was.skills) this.feel('glad');
    if (hunted) return; // da skal du høre monsteret
    if (this.chased > 4) { this.chased = 0; this.feel('lettet'); return; }
    this.chased = 0;
    this.wait -= delta;
    if (this.wait > 0) return;
    this.wait = 5;
    const day = game.world?.sun?.day ?? 0;
    this.feel(quest.lives <= FEW && !quest.single ? 'redd' : day > 0.5 ? 'glad' : quest.lobby && quest.lobby.where() !== 'ute' ? 'rolig' : 'urolig');
  }
}
