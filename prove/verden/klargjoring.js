// Gjør et nytt sted klart i skjermkortet mens du fortsatt er i tunnelen, litt for hvert bilde.
// Før ble alt laget i ett eneste bilde når kartet var bygget. Da sto tunnelen stille til det var ferdig, og i brillene så det ut som om spillet hang.
import * as THREE from 'three';

const HOLDS = [8000, 3000]; // så mange millisekunder venter vi, og så går det videre uansett. Andre runde tar bare det som kom til etterpå
const ROUNDS = 4;       // så mange ganger ser vi etter mer
const LEAST = 300;      // så lenge venter vi på ett bilde
const PIECE = 4;        // så mange millisekunder brukes i hvert bilde
const PIXELS = 1.2e6;   // så mange bildepunkter sendes om gangen, eller ett bilde hvis det er større
const POINTS = 40000;   // så mange punkter tegnes om gangen
const MANY = 24;        // og så mange ting
const NEW = 2;          // og så mange programmer som aldri har vært brukt, for første gang tar lengst tid
const HASTE = 4;        // er det helt svart, er det ingen tunnel som kan hakke, og da gjøres så mange ganger mer om gangen
const APART = 30;       // laget i three.js det tegnes i, så bare de som står for tur, blir med

const KEPT = 400;       // så mange programmer beholdes, også når ingen bruker dem lenger

const materialsOf = (o) => [o.material].flat().filter(Boolean);
const isDrawn = (o) => (o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.geometry && !o.userData.within; // det siste tegnes av sammekall.js
const sizeOf = (map) => (map.image?.width ?? 0) * (map.image?.height ?? 0);
// To ting med samme materiale trenger hvert sitt program når de er bygget ulikt.
const shapeOf = (o) => [o.isInstancedMesh, o.isSkinnedMesh, o.isBatchedMesh, Boolean(o.instanceColor), o.receiveShadow, ...Object.keys(o.geometry.attributes)].join();

// Et program er det som tar lengst tid å lage, og three.js kaster det når den siste som bruker det, er borte.
// Her beholdes de til du kommer tilbake, eller til det neste stedet trenger det samme. Er det for mange, kastes de som er brukt for lengst siden.
const kept = new Set();
function keep({ info: { programs }, properties }, material) {
  for (const p of kept) if (!programs.includes(p)) kept.delete(p); // skjermkortet har begynt på nytt
  for (const p of programs) {
    if (!kept.has(p)) p.usedTimes++;
    else if (p.usedTimes === 1) continue;
    kept.delete(p);
    kept.add(p); // de som er i bruk, står sist
  }
  for (const p of kept) {
    if (kept.size <= KEPT || p.usedTimes > 1) break;
    const used = material && properties.get(material).programs;
    if (!used) break;
    kept.delete(p);
    used.set(`gammelt ${p.id}`, p); // three.js kaster det sammen med dette materialet
  }
}

// three.js gir en egen shader et nytt nummer hver gang den siste som bruker den, er borte, og da finner den ikke igjen programmet. Derfor får den ikke vite det.
const numbered = new WeakSet();
const stay = ({ target }) => { target.isShaderMaterial = false; queueMicrotask(() => { target.isShaderMaterial = true; }); };
function keepNumber(material) {
  if (!material.isShaderMaterial || numbered.has(material)) return;
  numbered.add(material);
  material.addEventListener('dispose', stay);
}

// Et lite bilde ingen ser, med samme fargeregning som i brillene. Ellers lages programmene på nytt der.
export function hiddenPicture(renderer) {
  const both = renderer.xr.isMultiview && renderer.createMultiviewRenderTarget(16, 16); // brillene tegner begge øynene i ett, og det er egne programmer
  if (both) return both;
  const target = new THREE.WebGLRenderTarget(16, 16);
  target.texture.colorSpace = renderer.outputColorSpace;
  target.isXRRenderTarget = true;
  return target;
}

// Tegner scenen til det bildet, og setter alt tilbake.
export function drawHidden(renderer, scene, camera, target) {
  const { enabled } = renderer.xr;
  const before = renderer.getRenderTarget();
  renderer.xr.enabled = false;
  renderer.setRenderTarget(target);
  try { renderer.render(scene, camera); } finally {
    renderer.setRenderTarget(before);
    renderer.xr.enabled = enabled;
  }
}

// Ett bilde, og så går arbeidet videre. Det venter til bildet er sendt til skjermen.
export class Breath {
  constructor() {
    this.done = new Promise((ready) => { this.ready = ready; });
    setTimeout(this.ready, LEAST); // er brillene av eller fanen skjult, kommer det ikke noe bilde
  }

  update() { setTimeout(this.ready); return true; }

  stop() { this.ready(); }
}

// Venter til noe banen selv setter i gang, er ferdig, men aldri lenger enn most millisekunder. Da lages det mens det er mørkt.
export class Patience {
  constructor(work, most) {
    this.done = new Promise((ready) => { this.ready = ready; });
    work.then(this.ready, this.ready);
    setTimeout(this.ready, most);
  }

  update() { return false; }

  stop() { this.ready(); }
}

export class Readying {
  // earlier er den første runden, og det den gjorde, gjøres ikke om igjen.
  // skip er det som ikke skal med, og pace er hvor mye som gjøres om gangen når det ikke er mørkt.
  constructor(game, earlier = null, { skip = [], pace = 1 } = {}) {
    const { renderer, scene, camera } = game;
    Object.assign(this, { game, renderer, scene, camera, pace, skip: new Set(skip) });
    this.round = (earlier?.round ?? 0) + 1;
    this.holds = HOLDS[earlier ? 1 : 0];
    this.drawn = earlier?.drawn ?? new WeakSet();
    this.done = new Promise((ready) => { this.ready = ready; });
    this.work = this.steps();
  }

  // Kalles for hvert bilde. Svarer med sant når alt er klart.
  update(now) {
    const from = performance.now();
    const { veil, passage } = this.game;
    this.haste = veil.visible && veil.material.opacity > 0.97 && !passage.mesh.visible && !this.calm ? HASTE : this.pace;
    this.began ??= now;
    let finished = false;
    let over = now - this.began > this.holds;
    if (!over && this.busy()) return false;
    while (!over && performance.now() - from < PIECE * this.haste) {
      const { value, done } = this.work.next();
      over = finished = done;
      if (value === 'next') { this.mark(); break; } // resten av dette bildet er brukt opp på skjermkortet
    }
    if (over) { this.short = !finished; this.stop(); }
    return over;
  }

  // Skjermkortet får ikke mer før det er ferdig med det forrige. Ellers hoper det seg opp, og så stopper bildet likevel.
  mark() {
    this.turns = (this.turns ?? 0) + 1;
    const gl = this.renderer.getContext();
    this.fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
  }

  busy() {
    if (!this.fence) return false;
    const gl = this.renderer.getContext();
    if (!gl.isContextLost() && gl.getSyncParameter(this.fence, gl.SYNC_STATUS) !== gl.SIGNALED) return true;
    gl.deleteSync(this.fence);
    this.fence = null;
    return false;
  }

  // Noen har ventet lenge nok. Nå får den bare så mange millisekunder til, og det meste av hvert bilde.
  hurry(holds) { if (this.calm) Object.assign(this, { calm: false, holds, began: undefined }); }

  stop() {
    this.work.return();
    keep(this.renderer, this.last);
    this.ready();
  }

  each(tell, o = this.scene) {
    if (this.skip.has(o)) return;
    tell(o);
    for (const child of o.children) this.each(tell, child);
  }

  // Har det kommet noe nytt siden sist?
  more() {
    let fresh = false;
    if (this.round < ROUNDS) this.each((o) => { fresh ||= isDrawn(o) && !this.drawn.has(o); });
    return fresh;
  }

  * steps() {
    const { renderer, scene } = this;
    const all = [];
    this.each((o) => { if (isDrawn(o) && !this.drawn.has(o)) all.push(o); });
    yield;
    // Programmene lages ved siden av i skjermkortet, så det går an å tegne imens.
    const known = new Set(renderer.info.programs);
    const met = new Set();
    for (const o of all) {
      const fresh = materialsOf(o).map((m) => `${m.uuid} ${shapeOf(o)}`).filter((k) => !met.has(k));
      if (!fresh.length) continue;
      fresh.forEach((k) => met.add(k));
      this.compile(o);
      yield;
    }
    this.game.rehearse?.();
    yield 'next';
    const maps = new Set(all.flatMap((o) => this.mapsOf(o)));
    yield;
    let sent = 0;
    for (const map of maps) {
      if (sent && sent + sizeOf(map) > PIXELS * this.haste) { yield 'next'; sent = 0; }
      renderer.initTexture(map);
      sent += sizeOf(map);
    }
    yield 'next';
    while (!renderer.info.programs.every((p) => known.has(p) || p.isReady())) yield 'next';
    // Så tegnes alt i små biter. Da er formene også på plass.
    const target = hiddenPicture(renderer);
    const used = new Set(known);
    try {
      for (let i = 0; i < all.length;) {
        const some = [];
        for (let points = 0, first = 0; i < all.length && some.length < MANY * this.haste && points < POINTS * this.haste && first < NEW * this.haste; i++) {
          for (const m of materialsOf(all[i])) {
            const { currentProgram } = renderer.properties.get(m);
            if (!used.has(currentProgram)) { used.add(currentProgram); first++; }
          }
          some.push(all[i]);
          this.drawn.add(all[i]);
          points += (all[i].geometry.attributes.position?.count ?? 0) * (all[i].isInstancedMesh ? all[i].count : 1);
        }
        this.draw(some, target);
        yield 'next';
      }
    } finally { target.dispose(); }
  }

  // compile() tar med alt som henger under, så barna tas av imens. De får sin egen tur.
  compile(o) {
    this.last = materialsOf(o)[0] ?? this.last;
    materialsOf(o).forEach(keepNumber); // før three.js ser det, så vi hører det først når det kastes
    const { children } = o;
    o.children = [];
    try { this.renderer.compile(o, this.camera, this.scene); } finally { o.children = children; }
  }

  // Bildene som ikke er i skjermkortet ennå.
  mapsOf(o) {
    const { properties } = this.renderer;
    return materialsOf(o).flatMap((m) => [...Object.values(m), ...Object.values({ ...properties.get(m).uniforms, ...m.uniforms }).map((u) => u?.value)])
      .filter((map) => map?.isTexture && !map.isRenderTargetTexture && !map.isDepthTexture && !map.isVideoTexture && map.version > 0 && map.image && properties.get(map).__version !== map.version);
  }

  draw(some, target) {
    const { renderer, scene, camera } = this;
    const mask = camera.layers.mask;
    const was = [];
    // Det de henger i, kan være skjult.
    const show = (o) => { for (let p = o; p && p !== scene; p = p.parent) if (!p.visible) { was.push([p, 'visible', false]); p.visible = true; } };
    for (const o of some) {
      show(o);
      was.push([o, 'frustumCulled', o.frustumCulled], [o.layers, 'mask', o.layers.mask]);
      o.frustumCulled = false;
      o.layers.set(APART);
    }
    camera.layers.set(APART);
    try { drawHidden(renderer, scene, camera, target); } finally {
      camera.layers.mask = mask;
      for (const [o, key, value] of was.reverse()) o[key] = value;
    }
  }
}
