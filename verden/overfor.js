// Sender et rom fra Macen til brillene med en kode på fire tall.
// PeerJS hjelper de to maskinene å finne hverandre. Selve rommet går rett mellom dem.
import { Bane } from './bane.js';

const PREFIX = 'martins-backrooms-rom-';
const MY_CODE = 'martins-backrooms.kode';

let library;
function peerjs() {
  library ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = new URL('./bibliotek/peerjs.min.js', import.meta.url);
    script.onload = () => resolve(window.peerjs.Peer);
    script.onerror = () => { library = null; reject(new Error('Could not load the connection.')); };
    document.head.append(script);
  });
  return library;
}

// Testene bruker en egen, lokal tjeneste.
const options = () => window.PEER_OPTIONS ?? {};
const newCode = () => String(Math.floor(1000 + Math.random() * 9000));

// Står og venter på brillene. getBane gir alltid den nyeste utgaven.
export class Sender {
  constructor(getBane, onChange) {
    this.getBane = getBane;
    this.onChange = onChange;
    this.code = localStorage.getItem(MY_CODE) ?? newCode();
    this.tries = 0;
    this.connect();
  }

  async connect() {
    this.onChange('kobler', this.code);
    try {
      const Peer = await peerjs();
      this.peer = new Peer(PREFIX + this.code, options());
    } catch {
      this.onChange('feil', this.code);
      return;
    }
    const { peer } = this;
    peer.on('open', () => {
      this.tries = 0;
      localStorage.setItem(MY_CODE, this.code);
      this.onChange('klar', this.code);
    });
    peer.on('connection', (line) => {
      line.on('open', () => line.send(JSON.stringify(this.getBane())));
      line.on('data', (message) => { if (message === 'takk') this.onChange('sendt', this.code); });
    });
    peer.on('disconnected', () => { if (!peer.destroyed) setTimeout(() => !peer.destroyed && peer.reconnect(), 2000); });
    peer.on('error', (error) => {
      if (error.type === 'unavailable-id') {
        // Koden er opptatt. Det kan være oss selv fra før siden ble lastet på nytt, så prøv litt før vi bytter.
        peer.destroy();
        if (++this.tries > 3) { this.code = newCode(); this.tries = 0; }
        setTimeout(() => this.connect(), 1500);
      } else if (!peer.open) {
        this.onChange('feil', this.code);
      }
    });
  }

  retry() {
    this.peer?.destroy();
    this.connect();
  }
}

export async function receive(code) {
  const Peer = await peerjs();
  const peer = new Peer(options());
  try {
    const text = await new Promise((resolve, reject) => {
      const fail = (message) => reject(new Error(message));
      const timer = setTimeout(() => fail('No contact. Is the room builder open on the Mac?'), 20000);
      peer.on('open', () => {
        const line = peer.connect(PREFIX + code, { reliable: true });
        line.on('data', (data) => {
          clearTimeout(timer);
          line.send('takk');
          resolve(String(data));
        });
      });
      peer.on('error', (error) => {
        clearTimeout(timer);
        fail(error.type === 'peer-unavailable' ? `Found no Mac with the code ${code}.` : 'No contact. Is the headset online?');
      });
    });
    const bane = Bane.from(JSON.parse(text));
    await new Promise((done) => setTimeout(done, 300)); // la takken komme fram før vi legger på
    return bane;
  } finally {
    peer.destroy();
  }
}
