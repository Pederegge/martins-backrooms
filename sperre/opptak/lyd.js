// Kjører inne i siden når lyden til en stående film tas opp. Alt spillet sender til høyttaleren, går også til et opptak.
// Klokka i spillet følger klokka i lydsystemet, så lyden varer akkurat like lenge som bildet.
(() => {
  const outs = new Map(); const { connect } = AudioNode.prototype;
  AudioNode.prototype.connect = function (to, ...more) {
    if (to instanceof AudioDestinationNode && !(this.context instanceof OfflineAudioContext)) {
      if (!outs.has(this.context)) outs.set(this.context, this.context.createMediaStreamDestination());
      connect.call(this, outs.get(this.context));
    }
    return connect.call(this, to, ...more);
  };
  window.LYD = async (step = 1 / 30) => {
    const { game } = T, c = game.context;
    await c.resume();
    const rec = new MediaRecorder(outs.get(c).stream, { mimeType: 'audio/webm;codecs=opus', audioBitsPerSecond: 256000 });
    const parts = []; rec.ondataavailable = (e) => parts.push(e.data);
    const film = () => game.quest.finale;
    // Venter til filmen er i gang, akkurat som når bildet tas opp.
    const pause = (ms) => new Promise((ok) => { const from = T.real(); const look = () => (T.real() - from >= ms ? ok() : requestAnimationFrame(look)); look(); });
    for (let n = 0; n < 3000 && film() && !film().going; n++) { T.tick(step / 2); await pause(4); }
    rec.start();
    const from = c.currentTime; let done = 0, late = 0; const cuts = []; let left = film()?.shots.length;
    while (film()?.shots) {
      const due = c.currentTime - from;
      while (done < due && film()?.shots) {
        T.tick(step);
        // I det svarte mellom to klipp venter filmen på det nye. Klokka til filmen står da, og det skal ikke telle med.
        if (film()?.shots && film().shot && !film().going) { late++; if (late % 4 === 0) await pause(4); continue; }
        done += step;
        if (film()?.shots && film().shots.length !== left) { left = film().shots.length; cuts.push(+done.toFixed(2)); }
      }
      await pause(4);
    }
    const stopped = new Promise((ok) => { rec.onstop = ok; }); rec.stop(); await stopped;
    const data = new Uint8Array(await new Blob(parts).arrayBuffer()); let text = '';
    for (let i = 0; i < data.length; i += 32768) text += String.fromCharCode(...data.subarray(i, i + 32768));
    return { seconds: +(c.currentTime - from).toFixed(2), film: +done.toFixed(2), cuts, late, sound: btoa(text) };
  };
})();
