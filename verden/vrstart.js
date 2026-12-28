// Logoen og tre prikker i brillene til spillet er klart, se enterVR i spill.js.
// Appen fra Metas butikk åpner siden med ?app. Da går vi rett inn i VR uten at noen trykker på noe.
// Spillet er ikke lastet ennå, så her tegner vi logoen og tre prikker selv til det er klart. Meta vil se noe i brillene innen fire sekunder.
(() => {
  if (!navigator.xr) return;
  // Hentes med en gang, ellers står den i kø bak resten av spillet. Ikke tittel.webp, for der ligger apen i deler på et ark.
  const logo = new Image();
  logo.fetchPriority = 'high';
  logo.src = new URL('bilder/logo-2.webp', document.baseURI).href;
  const VERT = 'attribute vec2 p; uniform mat4 view, proj; uniform vec4 box; varying vec2 uv; void main() { uv = p * .5 + .5; gl_Position = proj * view * vec4(box.xy + p * box.zw, -2.5, 1.); }';
  const FRAG = 'precision mediump float; varying vec2 uv; uniform sampler2D pic; uniform float dot; void main() { gl_FragColor = dot < 0. ? texture2D(pic, uv) : vec4(.91, .8, .32, 1.) * dot * smoothstep(.5, .44, length(uv - .5)); }';

  async function wait(session) {
    const gl = document.createElement('canvas').getContext('webgl', { xrCompatible: true, alpha: false });
    await gl.makeXRCompatible();
    session.updateRenderState({ baseLayer: new XRWebGLLayer(session, gl) });
    const space = await session.requestReferenceSpace('local-floor');
    const prog = gl.createProgram();
    for (const [type, code] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
      const part = gl.createShader(type);
      gl.shaderSource(part, code);
      gl.compileShader(part);
      gl.attachShader(prog, part);
    }
    gl.linkProgram(prog);
    gl.useProgram(prog);
    const at = Object.fromEntries(['view', 'proj', 'box', 'dot'].map((name) => [name, gl.getUniformLocation(prog, name)]));
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(gl.getAttribLocation(prog, 'p'));
    gl.vertexAttribPointer(gl.getAttribLocation(prog, 'p'), 2, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0.106, 0.098, 0.059, 1);

    let shape = 0; // høyden delt på bredden, og 0 til bildet er hentet
    const ready = () => {
      if (done) return;
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, logo);
      for (const [name, value] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, name, value);
      shape = logo.height / logo.width;
    };

    let done = false;
    if (logo.complete && logo.naturalWidth) ready(); else logo.onload = ready;
    let next = 0;
    let high = null; // øyehøyden, så logoen står rett foran både store og små
    const quad = (x, y, w, h, dot) => { gl.uniform4f(at.box, x, y, w, h); gl.uniform1f(at.dot, dot); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
    const draw = (now, frame) => {
      if (done) return;
      next = session.requestAnimationFrame(draw);
      const pose = frame.getViewerPose(space);
      if (!pose) return;
      high ??= pose.transform.position.y;
      const { baseLayer } = session.renderState;
      gl.bindFramebuffer(gl.FRAMEBUFFER, baseLayer.framebuffer);
      gl.clear(gl.COLOR_BUFFER_BIT);
      for (const view of pose.views) {
        const { x, y, width, height } = baseLayer.getViewport(view);
        gl.viewport(x, y, width, height);
        gl.uniformMatrix4fv(at.view, false, view.transform.inverse.matrix);
        gl.uniformMatrix4fv(at.proj, false, view.projectionMatrix);
        if (shape) quad(0, high + 0.1, 0.8, 0.8 * shape, -1);
        for (const i of [-1, 0, 1]) quad(i * 0.16, high - 0.45, 0.045, 0.045, 0.35 + 0.65 * Math.max(0, Math.sin(now / 350 - i)));
      }
    };
    next = session.requestAnimationFrame(draw);
    return () => { done = true; session.cancelAnimationFrame(next); };
  }

  window.waitInVR = wait;
  if (!new URLSearchParams(location.search).has('app')) return;

  // Spillet henter økten her i stedet for å be om en ny. stop() kalles rett før spillet tegner selv.
  const start = { session: null, stop: () => {} };
  window.appStart = start;
  start.ready = navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'] }).then(async (session) => {
    start.session = session;
    session.addEventListener('end', () => { start.session = null; start.stop(); });
    start.stop = await wait(session).catch((error) => { window.trouble?.(`Error: the waiting picture stopped. ${error.message}`); return () => {}; });
    return true;
  }).catch(() => false); // da står den vanlige knappen der

  // Meta krever at spillet spør om aldersgruppen hver gang det starter. alder.js bruker svaret til å avgjøre hvem som får snakke med fremmede.
  // age er slik Meta sa det, og kan leses i brillene når appen prøves. Uten nett prøver vi et par ganger til og lar spillet gå videre.
  const ask = async () => {
    for (const wait of [0, 5000, 30000]) {
      if (wait) await new Promise((done) => setTimeout(done, wait));
      try {
        const shop = await window.getDigitalGoodsService('https://quest.meta.com/billing');
        start.age = await shop.getUserAccountAgeCategory();
        const teen = grown(start.age);
        if (teen !== null) return teen;
      } catch (error) { start.ageTrouble = String(error?.message ?? error); }
    }
    return null;
  };
  // Meta skriver CH, TN og AD, eller de lengre navnene. Alt annet er ukjent, for da er det tryggest å ikke gjette.
  const grown = (age) => {
    const word = String(age && typeof age === 'object' ? Object.values(age).find((v) => typeof v === 'string') : age).toUpperCase();
    if (/^(CH|CHILD)$/.test(word)) return false;
    return /^(TN|TEEN|EARLY_TEEN|LATE_TEEN|AD|ADULT)$/.test(word) ? true : null;
  };
  start.teen = ask(); // over 13, under 13, eller null når Meta ikke svarte
})();
