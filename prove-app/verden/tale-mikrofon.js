// Samler lyden fra mikrofonen i biter på 60 millisekunder. Kjører i lydtråden, se tale.js.
const LONG = 2880; // 60 ms med 48 000 i sekundet

registerProcessor('mikrofon', class extends AudioWorkletProcessor {
  constructor() {
    super();
    this.bit = new Float32Array(LONG);
    this.full = 0;
  }

  process([[sound]]) {
    for (let from = 0; sound && from < sound.length;) {
      const some = Math.min(sound.length - from, LONG - this.full);
      this.bit.set(sound.subarray(from, from + some), this.full);
      this.full += some;
      from += some;
      if (this.full < LONG) continue;
      this.port.postMessage(this.bit, [this.bit.buffer]);
      this.bit = new Float32Array(LONG);
      this.full = 0;
    }
    return true;
  }
});
