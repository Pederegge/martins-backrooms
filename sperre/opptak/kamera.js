// Kjører inne i siden når en film tas opp, etter inni.js. Hvert bilde settes sammen av mange tegninger: litt forskjellige steder i en oval linse,
// og litt forskjellige tider mens lukkeren er åpen. Slik blir dybdeskarpheten, bevegelsen og kantene ekte, og ikke noe som er lagt på etterpå.
window.OPPTAK = true;
window.KAMERA = async ({ w = 1920, h = 804, times = 6, spots = 8, flat = false } = {}) => {
  const THREE = await import('three');
  const { game } = T;
  const { renderer: r, scene } = game;
  const eyes = flat ? [0] : [-1, 1];
  const N = times * spots;
  const gl = r.getContext();
  gl.getExtension('EXT_color_buffer_float'); gl.getExtension('EXT_float_blend');
  const target = (tw, th, o) => new THREE.WebGLRenderTarget(tw, th, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });
  const one = target(w, h, { depthBuffer: true });
  one.texture.colorSpace = r.outputColorSpace; one.isXRRenderTarget = true; // samme farger som på skjermen
  const sums = eyes.map(() => target(w, h, { type: THREE.HalfFloatType }));
  const [a, b] = [0, 1].map(() => target(w >> 2, h >> 2, { type: THREE.HalfFloatType }));
  const out = target(w, h);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false;
  const flatCam = new THREE.Camera();
  const mat = (uniforms, body, more = {}) => new THREE.ShaderMaterial({ uniforms: { t: { value: null }, ...uniforms }, vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: `varying vec2 u; uniform sampler2D t; ${body}`, depthTest: false, depthWrite: false, ...more });
  // Lyse punkter får styrken sin tilbake, så de blir ovale flekker når de er ute av fokus.
  const add = mat({ k: { value: 1 / N }, boost: { value: 2 } }, `uniform float k, boost; void main() { vec3 c = pow(texture2D(t, u).rgb, vec3(2.2)); float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * (1.0 + boost * smoothstep(0.8, 1.0, l)) * k, 1.0); }`, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
  const bright = mat({}, 'void main() { vec3 c = texture2D(t, u).rgb; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(min(c, vec3(6.0)) * smoothstep(0.85, 2.2, l), 1.0); }');
  const smear = mat({ d: { value: new THREE.Vector2() } }, 'uniform vec2 d; void main() { vec3 c = vec3(0.0); float s = 0.0; for (int i = -12; i <= 12; i++) { float f = exp(-float(i * i) / 60.0); c += texture2D(t, u + d * float(i)).rgb * f; s += f; } gl_FragColor = vec4(c / s, 1.0); }');
  const glow = target(w >> 2, h >> 2, { type: THREE.HalfFloatType });
  const grade = mat({ streak: { value: a.texture }, soft: { value: glow.texture }, dark: { value: 0 }, n: { value: 0 }, flare: { value: 1 }, light: { value: 1 } }, `uniform sampler2D streak, soft; uniform float dark, n, flare, light;
    float rnd(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + n) * 43758.5453); }
    void main() {
      vec2 p = u - 0.5; vec2 q = p * vec2(1.0, 0.42);
      float away = dot(q, q);
      vec2 s = p * (1.0 - 0.035 * away) + 0.5, off = p * 0.0022 * (0.3 + 4.0 * away);
      vec3 c = vec3(texture2D(t, s + off).r, texture2D(t, s).g, texture2D(t, s - off).b);
      c += flare * (texture2D(streak, s).rgb * vec3(0.16, 0.42, 1.0) * 0.55 + texture2D(soft, s).rgb * 0.16);
      c *= 0.9 * light * (1.0 - 0.95 * away);
      c = mix(c, c * c * (3.0 - 2.0 * min(c, vec3(1.0))), 0.28);
      vec3 over = max(c - 0.7, 0.0); c = min(c, vec3(0.7)) + 0.3 * over / (over + 0.3);
      c = pow(max(c, 0.0), vec3(1.0 / 2.2)) * (1.0 - dark);
      gl_FragColor = vec4(c + (rnd(gl_FragCoord.xy) - 0.5) * 0.014 * (1.0 - dark), 1.0);
    }`);
  const pass = (m, from, to, clear = true) => { m.uniforms.t.value = from.texture; quad.material = m; r.setRenderTarget(to); r.autoClear = clear; T.render(quad, flatCam); r.autoClear = true; };
  const cam = new THREE.PerspectiveCamera(30, w / h, 0.05, 900);
  const V = (...v) => new THREE.Vector3(...v);
  const lens = { eye: null, aim: null, focus: null };
  // Den gylne spiralen: jevnt spredt i linsa. Den er halvparten så bred som den er høy.
  const spot = (i, n) => { const f = Math.sqrt((i + 0.5) / n), g = i * 2.399963; return [0.5 * f * Math.cos(g), f * Math.sin(g)]; };
  const halton = (i, base) => { let f = 1, v = 0; for (; i > 0; i = Math.floor(i / base)) { f /= base; v += f * (i % base); } return v; };
  const sheet = new OffscreenCanvas(w * eyes.length, h); const pen = sheet.getContext('2d');
  const bytes = new Uint8Array(w * h * 4), turned = new ImageData(w, h);
  let count = 0;

  // Hvor kameraet står, og hva det ser på og er skarpt på. shot er det skriptet sier om bildet, se filmer.js.
  const place = (film, shot, fresh, dt) => {
    const near = film.cast?.find((c) => c.chimp?.root.visible)?.chimp;
    const eye = shot.eye?.(film, V) ?? game.camera.getWorldPosition(V());
    const ahead = game.camera.getWorldDirection(V());
    const seen = near ? V(near.x, near.ground + 0.55, near.z) : eye.clone().addScaledVector(ahead, 8);
    const aim = shot.aim?.(film, V) ?? eye.clone().addScaledVector(ahead, 8);
    const focus = shot.focus?.(film, V) ?? seen;
    const k = fresh ? 1 : 1 - Math.exp(-dt * (shot.ease ?? 5));
    for (const [name, to] of Object.entries({ eye, aim, focus })) lens[name] = fresh || !lens[name] ? to : lens[name].lerp(to, name === 'eye' ? 1 : k);
    cam.fov = typeof shot.fov === 'function' ? shot.fov(film) : shot.fov ?? 30;
    cam.position.copy(lens.eye); cam.up.set(0, 1, 0); cam.lookAt(lens.aim); cam.updateMatrixWorld(true);
  };
  const draw = (shot, i, k) => {
    const deep = Math.max(0.4, lens.focus.clone().sub(cam.position).dot(cam.getWorldDirection(V())));
    const base = cam.matrixWorld.clone();
    const apart = Math.min(0.062, 0.0095 * deep); // så lite at det bakerste aldri skiller seg mer enn øynene tåler
    for (const [e, eye] of eyes.entries()) {
      const [sx, sy] = spot((i * 5 + k) % N, N);
      const size = shot.lens ?? 0.03;
      add.uniforms.boost.value = shot.boost ?? 2;
      Object.assign(grade.uniforms.flare, { value: shot.flare ?? 1 }); Object.assign(grade.uniforms.light, { value: shot.light ?? 1 });
      const [ox, oy] = [sx * size + (flat ? 0 : eye * apart * 0.5), sy * size];
      cam.updateProjectionMatrix();
      const m = cam.projectionMatrix.elements;
      m[8] += (-m[0] * ox) / deep + ((halton(i + 1, 2) - 0.5) * 2.4) / w;
      m[9] += (-m[5] * oy) / deep + ((halton(i + 1, 3) - 0.5) * 2.4) / h;
      cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
      cam.matrixWorld.copy(base).multiply(new THREE.Matrix4().makeTranslation(ox, oy, 0));
      cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
      cam.matrixWorldAutoUpdate = cam.matrixAutoUpdate = false;
      r.setRenderTarget(one); r.clear(); T.render(scene, cam);
      pass(add, one, sums[e], i === 0);
    }
    cam.matrixWorldAutoUpdate = cam.matrixAutoUpdate = true;
    cam.matrixWorld.copy(base);
  };
  // Ett ferdig bilde, som en jpeg i base64. Svarer null når filmen er slutt.
  // skip: spill videre uten å tegne, når noen andre tar dette bildet.
  return async (shots, dt = 1 / 24, skip = false) => {
    const step = (dt * 0.5) / times;
    let dark = 0, film = null, at = 0;
    const kids = game.camera.children;
    for (let k = 0; k < times; k++) {
      T.tick(step);
      film = game.quest.finale;
      if (!film?.shots) return null;
      // I det svarte mellom to klipp venter filmen på det nye. Da går ikke klokka, og det skal ikke tas opp.
      let waits = 0;
      while (film.shot && !film.going && waits++ < 600) { T.tick(step); await new Promise((ok) => setTimeout(ok, 5)); }
      if (!film.shot) { k--; await new Promise((ok) => setTimeout(ok, 20)); if (count++ > 2000) return null; continue; }
      const index = shots.total - film.shots.length;
      const shot = shots.list[index] ?? {};
      place(film, shot, index !== shots.last, step * 2);
      shots.last = index;
      dark += (game.veil.visible ? game.veil.material.opacity : 0) / times;
      const shown = kids.map((o) => o.visible); kids.forEach((o) => { o.visible = false; });
      if (dark < times && !skip) for (let i = 0; i < spots; i++) draw(shot, k * spots + i, k);
      kids.forEach((o, i) => { o.visible = shown[i]; });
    }
    at = film.time;
    T.tick(dt * 0.5);
    if (skip) { shots.frame = (shots.frame ?? 0) + 1; return { at }; }
    for (const [e, sum] of sums.entries()) {
      pass(bright, sum, a);
      smear.uniforms.d.value.set(1.2 / (w >> 2), 0); pass(smear, a, b);
      smear.uniforms.d.value.set(0, 1.2 / (h >> 2)); pass(smear, b, glow);
      for (const [d, x, y] of [[1.5, a, b], [5, b, a]]) { smear.uniforms.d.value.set(d / (w >> 2), 0); pass(smear, x, y); }
      grade.uniforms.dark.value = Math.min(1, dark); grade.uniforms.n.value = (shots.frame = (shots.frame ?? 0) + 1) % 97;
      pass(grade, sum, out);
      r.readRenderTargetPixels(out, 0, 0, w, h, bytes);
      for (let y = 0; y < h; y++) turned.data.set(bytes.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
      pen.putImageData(turned, e * w, 0);
    }
    r.setRenderTarget(null);
    const blob = await sheet.convertToBlob({ type: 'image/jpeg', quality: 0.97 });
    const data = new Uint8Array(await blob.arrayBuffer()); let text = '';
    for (let i = 0; i < data.length; i += 32768) text += String.fromCharCode(...data.subarray(i, i + 32768));
    return { at, dark: +dark.toFixed(2), mean: +(bytes.reduce((s, v, i) => (i % 97 ? s : s + v), 0) / (bytes.length / 97)).toFixed(1), picture: btoa(text) };
  };
};
