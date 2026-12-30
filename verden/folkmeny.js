// Sidene i pausemenyen om dem du er sammen med: demp, blokker eller meld fra der du står, uten å gå til tavla i lobbyen.
// Den nærmeste står øverst. Rommet står i rom.js, og grunnene er de samme som på tavla.
import { MOST } from './menytavle.js';
import { GRAVE, meets, strangersTalk } from './rom.js';
import { WHY } from './romtavle.js';
import { VoicePage, voiceRow } from './talevalg.js';

export class PeoplePages {
  constructor(menu) {
    Object.assign(this, { menu, room: menu.game.together.room, voice: menu.game.together.voice, about: null, told: '', moves: '', sure: false, seen: '', page: 0 });
    this.voicePage = new VoicePage(menu, 'folk');
    this.room.on('flytt', ({ seat, ok, done }) => {
      if (seat !== this.about) return;
      this.moves = done ? 'Moved to another room' : ok ? 'Sent. One more must agree' : 'Not yet. Try again in a while';
      this.seen = '';
    });
  }

  titles() { return { folk: 'PLAYERS', tale: 'VOICE CHAT', person: this.room.nameOf(this.about).toUpperCase(), grunn: 'WHAT HAPPENED?' }; }

  // Knappen på den første siden.
  button() {
    const { room } = this;
    if (!room.inside || (room.alone && room.open)) return [];
    return [...this.menu.game.together.tv.button(), { name: 'PLAYERS', about: this.voice.able ? 'Voice chat, mute or report' : 'Voice chat is off', page: 'folk' }];
  }

  back(page, from) { return { name: 'BACK', about: '', stay: true, run: () => { this.sure = false; this.menu.turn(page, from); } }; }

  far(seat) {
    const { game } = this.menu;
    const guest = game.together.guests.get(seat);
    return guest?.shown ? Math.hypot(guest.head.x - game.head.x, guest.head.z - game.head.z) : Infinity;
  }

  list() {
    const { room, voice, menu } = this;
    const seats = [...room.people.keys()].sort((a, b) => this.far(a) - this.far(b));
    // Din egen mikrofon står øverst, så den er lett å slå av.
    const mic = voice.able ? [{ name: voice.on ? 'TURN MY MIC OFF' : 'TURN MY MIC ON', about: voice.problem ? 'No microphone' : voice.silent ? `No sound from ${voice.micName}` : voice.on ? 'They can hear you' : 'Nobody can hear you', stay: true, run: () => voice.toggle() }] : [];
    const top = [...mic, ...(room.open ? [] : voiceRow())];
    // Er det flere enn det er plass til, blar du. De nærmeste står på den første siden.
    const space = MOST - top.length - 1;
    const each = seats.length > space ? space - 1 : space;
    const pages = Math.max(1, Math.ceil(seats.length / each));
    if (this.page >= pages) this.page = 0;
    const more = pages > 1 ? [{ name: 'MORE APES', about: `Page ${this.page + 1} of ${pages}`, stay: true, run: () => { this.page = (this.page + 1) % pages; menu.turn('folk'); } }] : [];
    return [...top, ...seats.slice(this.page * each, (this.page + 1) * each).map((seat) => ({
      name: room.nameOf(seat).toUpperCase(), about: voice.muted.has(seat) ? 'Muted' : voice.isLoud(seat) ? 'Talking' : voice.able && !room.people.get(seat).talk && (!room.open || meets()) ? 'Has not turned on voice chat' : room.people.get(seat).lag ? 'On your team' : '', stay: true,
      run: () => { Object.assign(this, { about: seat, told: '', moves: '', sure: false }); menu.turn('person'); },
    })), ...more, this.back('root', 'folk')];
  }

  person() {
    const { room, voice, about } = this;
    if (!room.people.has(about)) return [{ name: 'GONE', about: this.moves || this.told || 'They are not here now', stay: true, run: () => this.menu.turn('folk') }, this.back('folk')];
    const muted = voice.muted.has(about);
    const list = [{ name: muted ? 'UNMUTE' : 'MUTE', about: muted ? 'Hear them again' : 'Only you stop hearing them', stay: true, run: () => voice.mute(about) }];
    // Uten navn fra kontoen er det ingen å blokkere til neste gang.
    if (room.people.get(about).name) {
      list.push({ name: this.sure ? 'PRESS AGAIN' : 'BLOCK', about: 'You never see each other again', stay: true, run: () => { if (this.sure) { this.told = 'Blocked'; room.block(about); } this.sure = !this.sure; } });
      list.push({ name: 'REPORT', about: this.told || (room.open && strangersTalk() ? 'We get the last minute of their voice' : 'Tell us what happened'), page: 'grunn' });
    }
    if (room.open) {
      const { lag, asked } = room.people.get(about);
      list.unshift(lag ? { name: 'LEAVE THE TEAM', about: 'You can still play here', stay: true, run: () => room.teamUp() } : { name: asked === 'spør' ? 'SAY YES TO TEAM UP' : 'TEAM UP', about: { spurt: 'Asked. They must say yes', fullt: 'A team can be 4', spør: 'They asked you' }[asked] ?? 'Go into the games together', stay: true, run: () => room.teamUp(about) });
    }
    // Bare mot en du ikke kjenner. Den det gjelder, får ikke vite hvem som spurte.
    if (room.open && !room.people.get(about).lag) list.push({ name: 'MOVE THEM OUT', about: this.moves || 'If one more player agrees', stay: true, run: () => { if (!voice.muted.has(about)) voice.mute(about); room.moveOut(about); } });
    return [...list, this.back('folk')];
  }

  reasons() {
    return [...WHY.map((words, why) => ({ name: words, about: this.room.open && GRAVE.includes(why) ? 'You never see each other again' : '', stay: true, run: () => { this.told = 'Sent. Tell a grown-up too'; if (!this.voice.muted.has(this.about)) this.voice.mute(this.about); this.room.report(this.about, why); this.menu.turn('person'); } })), this.back('person', 'grunn')];
  }

  // Tegner på nytt når noen kommer, går eller snakker.
  update() {
    const { menu, room, voice } = this;
    if (!['folk', 'person'].includes(menu.page)) return;
    const now = `${menu.page} ${room.stamp} ${voice.stamp} ${[...room.people.keys()].map((s) => voice.isLoud(s))}`;
    if (now === this.seen) return;
    this.seen = now;
    menu.refresh();
  }
}
