// Flytter studioet til en annen mobil eller datamaskin med seks tall. Den ene viser tallene, og den andre skriver dem.
// Det går gjennom et vanlig rom med kode, som bare finnes mens dette pågår. Ingenting lagres der. Etterpå har begge det samme studioet.
const GONE = 5 * 60e3;       // så lenge venter den som viser tallene
const QUIET = 8e3;           // og så lenge venter den som skriver dem

export class Move {
  // rooms er adressen til rommene. mine() er studioet her som tekst, og got(text) får det fra den andre. says(tilstand, mer) sier hvordan det går.
  constructor(rooms, { mine, got, says }) { Object.assign(this, { rooms, mine, got, says }); }

  show() { this.open('ny', true); }
  type(code) { this.open(code, false); }

  open(path, shows) {
    this.stop();
    let line;
    try { line = new WebSocket(`${this.rooms}/rom/${path}?v=1`); } catch { this.says('feil', 'No contact. Try again.'); return; }
    Object.assign(this, { line, shows, done: false });
    const tell = (d, to) => line.send(JSON.stringify({ t: 'm', k: 'tv', d, to }));
    this.late = setTimeout(() => this.fail(shows ? 'Nobody typed the numbers. Try again.' : 'That is not a moving code. Check the numbers.'), shows ? GONE : QUIET);
    this.beat = setInterval(() => { if (line.readyState === 1) line.send('ping'); }, 20000);
    line.onmessage = ({ data }) => {
      if (this.line !== line || data === 'pong' || typeof data !== 'string') return;
      let m;
      try { m = JSON.parse(data); } catch { return; }
      if (m.t === 'hei') { if (shows) this.says('kode', m.code); else tell({ a: 'flytt', s: this.mine() }, m.boss); return; } // et spill som får dette, bryr seg ikke
      if (m.t !== 'm' || m.k !== 'tv' || typeof m.d?.s !== 'string') return;
      if (shows && m.d.a === 'flytt') { if (this.got(m.d.s, true) === false) return; tell({ a: 'flyttet', s: this.mine() }, m.f); this.finish(400); }
      if (!shows && m.d.a === 'flyttet') { if (this.got(m.d.s, false) !== false) this.finish(0); }
    };
    line.onclose = ({ code }) => { if (this.line === line && !this.done) this.fail(code === 4002 ? 'No studio with those numbers.' : code === 4005 ? 'Too many tries. Wait a minute.' : 'No contact. Try again.'); };
  }

  finish(wait) { this.done = true; clearTimeout(this.late); this.late = setTimeout(() => this.stop(), wait); this.says('ferdig'); }
  fail(why) { this.stop(); this.says('feil', why); }
  stop() { const { line } = this; this.line = null; clearTimeout(this.late); clearInterval(this.beat); line?.close(); }
}
