// Det som ikke trengs mens du er i jungelen i starten, hentes først når du er ute av den og blir på dette kartet.
// Da er den første nedlastingen mye mindre. Går du videre til et annet kart, blir det aldri hentet.
let waiting = null;

// Sier fra når et kart åpnes: skal det vente, eller hentes alt med en gang?
export function hold(on) { waiting = on ? [] : null; }

// Gjør jobben nå, eller når ventingen er over.
export function later(job) { if (waiting) waiting.push(job); else job(); }

export function release() {
  const jobs = waiting;
  waiting = null;
  for (const job of jobs ?? []) job();
}
