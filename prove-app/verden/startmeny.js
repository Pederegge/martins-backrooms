// Startmenyen. Den kommer ved siden av logoen når spillet starter, se opens() i intro.js, og blir stående til du velger.
// En ny spiller får to store valg: lek med venner i jungelen, eller begynn på historien. De andre får også fortsette, lobbyen og jungelen.
// Hvordan man velger, står i menytavle.js.
import { PLACES, isFresh, otherTrip, playFirst, playsFirst, readTrip, wasHome } from './lagret.js';
import { HIGH, MenuBoard, TALL } from './menytavle.js';
import { setLevel } from './nivaa.js';
import { roomsOpen } from './rom.js';
import { VoicePage } from './talevalg.js';
import { FriendsPage } from './vennemeny.js';

const [RIGHT, AWAY, SIZE] = [0.98, 2.3, 1.65]; // meter til høyre for midten, meter fram, og hvor stor tavla er
const HEIGHT = 0.02;

export class StartMenu extends MenuBoard {
  // group er det tittelen står i. played er om du har vært gjennom åpningen, hurry kalles når noen trykker før menyen er framme, og pick når du har valgt.
  constructor(game, group, { played, hurry, pick }) {
    super(game);
    Object.assign(this, { group, hurry, pick });
    this.saved = readTrip();
    this.other = otherTrip();
    if (roomsOpen()) this.party = new FriendsPage(this, game.together.room, () => this.together());
    this.voice = new VoicePage(this, 'friends');
    this.played = played || Boolean(this.saved) || wasHome() || playsFirst();
  }

  // Til jungelen for den som er ny. De andre møtes i lobbyen.
  together() {
    if (this.played && !playsFirst()) { this.pick('lobby'); return; }
    this.jungle();
  }

  get meets() { return this.played && !playsFirst() ? 'GO TO LOBBY' : 'GO TO JUNGLE'; }

  jungle() {
    playFirst();
    this.pick('jungle');
  }

  titles() { return { root: this.played ? 'WELCOME BACK' : 'WELCOME', fresh: 'HOW HARD?', friends: 'FRIENDS', tale: 'VOICE CHAT', ...super.titles() }; }

  root() {
    const { saved, other, played } = this;
    const list = [];
    if (saved && Object.hasOwn(PLACES, saved.map)) list.push({ name: 'CONTINUE', about: PLACES[saved.map], run: () => this.pick('continue', saved) });
    if (other && Object.hasOwn(PLACES, other.map)) list.push({ name: 'CONTINUE OLD GAME', about: PLACES[other.map], run: () => this.pick('other', other) });
    const friends = this.party ? { name: 'PLAY WITH FRIENDS', about: this.party.about, page: 'friends' } : null;
    if (!played) return [friends ?? { name: 'PLAY IN THE JUNGLE', about: 'Climb, explore and play', run: () => this.jungle() }, { name: 'START THE STORY', about: 'Your friends need you', page: 'fresh' }, ...this.extras()];
    list.push({ name: isFresh() ? 'START THE STORY' : 'START NEW GAME', about: saved ? 'Your old game is kept' : 'From the very beginning', page: 'fresh' });
    if (friends) list.push(friends);
    list.push({ name: 'GO TO LOBBY', about: 'Games, hats and friends', run: () => this.pick('lobby') });
    list.push({ name: 'GO TO JUNGLE', about: 'Climb, explore and play', run: () => this.jungle() });
    return [...list, ...this.extras()];
  }

  // En ny tur begynner med å velge hvor vanskelig den skal være.
  fresh() {
    return [
      ...this.levels().filter((row) => row.id).map((row) => ({ ...row, stay: false, run: () => { setLevel(row.id); this.pick('new'); } })),
      { name: 'BACK', about: '', stay: true, run: () => this.turn('root', 'fresh') },
    ];
  }

  friends() { return this.party.rows(); }
  tale() { return this.voice.rows(); }

  // Siden som tegner mer enn knapper, og tar imot tall fra tastaturet.
  get sheet() { return { friends: this.party, tale: this.voice }[this.page]; }

  paint(text) { this.sheet?.paint(text); }

  show() {
    const { mesh, group } = this;
    mesh.scale.setScalar(SIZE);
    mesh.position.set(RIGHT, 0, -AWAY);
    mesh.rotation.y = -Math.atan2(RIGHT, AWAY) * 0.7; // litt mot deg
    group.add(mesh);
    this.game.freeMouse();
    this.raise();
  }

  // Tavla er like høy uansett, men knappene fyller bare øverste del. Det de fyller, skal stå midt i synet.
  draw() {
    this.mesh.position.y = HEIGHT - (0.5 - this.end / 2 / TALL) * HIGH * SIZE;
    this.mesh.updateWorldMatrix(true, false);
    super.draw();
  }

  leave() {
    this.chosen = true;
    super.leave();
  }

  update() {
    if (this.open && this.game.inVR) this.point();
    if (this.open && this.page === 'friends') this.party.update();
  }

  hover(e) { if (this.open) this.sees(this.under(e)); }

  click(e) { if (this.open) super.click(e); else this.hurry(); }

  // Er menyen ikke framme ennå, haster det. Alt annet venter til du har valgt.
  key(code) {
    if (!this.open) this.hurry();
    else if (!this.sheet?.key(code)) super.key(code);
    return true;
  }
}
