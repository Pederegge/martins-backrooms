// Produsenten: romvesenet som styrer showet. På avstand en i flosshatt og kappe, tett på er alt sammen kropp.
// Innsiden av kappa kan skifte farge så fint at den viser bilder, som huden på en blekksprut. Det røde lyset på stilken henger foran den og lyser på ansiktet.
// Figuren lages av verktoy/lag_produsent.py. Bevegelsene heter Stå, Ramme, Vis, Klapp og Bøy.
import * as THREE from 'three';
import { FINISH, shared } from '../verden/flater.js';
import { Figure, loadFigure } from './figur.js';
import { formOf } from './livsform.js';

const FILE = './figurer/produsent.glb';
const RED = [1.0, 0.045, 0.02];
const PULSE = 2.4; // sekunder mellom hvert blink. Rolig, langt under tre i sekundet
const COLS = 4, ROWS = 3;
const smooth = THREE.MathUtils.smoothstep;
const at = new THREE.Vector3();

// Alle bildene samlet i ett, så kappa er ett tegnekall.
export async function reel(urls) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024; canvas.height = 576;
  const g = canvas.getContext('2d'), [w, h] = [canvas.width / COLS, canvas.height / ROWS];
  await Promise.all(urls.slice(0, COLS * ROWS).map(async (url, i) => {
    const image = new Image();
    image.src = url;
    await image.decode();
    const cut = Math.min(image.width / w, image.height / h);
    g.drawImage(image, (image.width - w * cut) / 2, (image.height - h * cut) / 2, w * cut, h * cut, (i % COLS) * w, Math.floor(i / COLS) * h, w, h);
  }));
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

function lining(own) {
  const m = new THREE.MeshBasicMaterial({ color: 0x1c0a10 });
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, own, Object.fromEntries(['uFog', 'uTime', 'uFogColour', 'uShade', 'uGrade', 'uDeep', 'uBlast', 'uNoise', 'uDrift', 'uDriftAt', 'uBeyond', 'uBeyondAt', 'uVivid', 'uPunch', 'uToneLow', 'uToneHigh', 'uFine'].map((k) => [k, shared[k]])));
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vAt; varying vec3 vWorld, vOut;')
      .replace('#include <fog_vertex>', 'vAt = vec2(uv.x, 1.0 - uv.y); vWorld = (modelMatrix * vec4(transformed, 1.0)).xyz; vOut = inverseTransformDirection(normalize(transformedNormal), viewMatrix);');
    // Normalene regnes bare ut når noe trenger dem.
    shader.vertexShader = shader.vertexShader.replace('#if defined ( USE_ENVMAP ) || defined ( USE_SKINNING )', '#if 1');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${FINISH}\nuniform sampler2D uReel, uNoise; uniform float uLive, uOne, uFine; uniform vec3 uRoom; varying vec2 vAt; varying vec3 vWorld, vOut;`)
      .replace('#include <opaque_fragment>', `
        vec3 eye_ = normalize(cameraPosition - vWorld);
        float far_ = distance(cameraPosition, vWorld), turn_ = 1.0 - abs(dot(normalize(vOut), eye_));
        vec3 skin_ = outgoingLight * uRoom * (0.6 + 0.9 * texture2D(uNoise, vAt * 5.0).r) + uRoom * 0.05 * pow(turn_, 4.0);
        // Huden er delt i små fargeceller. På avstand ser man bildet, og tett på ser man cellene.
        vec2 grid_ = vec2(210.0, 158.0), cell_ = vAt * grid_;
        cell_.x += 0.5 * mod(floor(cell_.y), 2.0);
        vec2 id_ = floor(cell_), in_ = fract(cell_) - 0.5;
        vec2 mid_ = (id_ + 0.5 - vec2(0.5 * mod(id_.y, 2.0), 0.0)) / grid_;
        mid_ = mix(mid_, vAt, smoothstep(2.0, 4.5, far_));
        // Kappa er 3,6 meter bred og 2,7 høy. Enten er hele ett bilde, eller så er den en vegg av skjermer.
        vec2 wall_ = (mid_ - vec2(0.0, 0.02)) * vec2(4.0, 4.0);
        vec2 box_ = fract(wall_), which_ = floor(wall_);
        float pick_ = mod(which_.x + which_.y * 5.0 + floor(uTime / 7.0 + which_.x * 0.37 + which_.y * 0.61), 12.0);
        float frame_ = smoothstep(0.0, 0.05, box_.x) * smoothstep(1.0, 0.95, box_.x) * smoothstep(0.0, 0.06, box_.y) * smoothstep(1.0, 0.94, box_.y);
        vec2 from_ = mix((vec2(mod(pick_, 4.0), 2.0 - floor(pick_ / 4.0)) + clamp(box_, 0.02, 0.98)) / vec2(4.0, 3.0), vec2(clamp(mid_.x, 0.01, 0.99) / 4.0, (2.0 + clamp((mid_.y - 0.12) * 1.02, 0.01, 0.99)) / 3.0), uOne);
        vec3 shown_ = texture2D(uReel, from_).rgb;
        shown_ = shown_ * shown_ * 0.5 + shown_ * 0.62;
        float dots_ = mix(1.0, smoothstep(0.52, 0.30, length(in_)) * 1.35, smoothstep(6.0, 1.5, far_) * uFine);
        // Bildet brer seg ut fra ryggen, i ujevn kant.
        float reach_ = smoothstep(0.0, 0.10, uLive * 1.35 - distance(mid_, vec2(0.5, 0.62)) * 1.5 - 0.22 * texture2D(uNoise, mid_ * 3.0).r);
        float swell_ = 0.86 + 0.14 * sin(uTime * 1.1 - 9.0 * distance(mid_, vec2(0.5, 0.6)));
        skin_ += shown_ * dots_ * mix(frame_, 1.0, uOne) * reach_ * swell_ * step(0.001, uLive);
        outgoingLight = finish(mix(skin_, uFogColour, fogAmount(far_) * (1.0 - 0.6 * reach_)));
        #include <opaque_fragment>`);
  };
  return m;
}

export class Producer {
  static load() { return loadFigure(FILE); }

  constructor(file, light, { reel: map = null } = {}) {
    this.figure = new Figure(file, light, { own: true, wet: 0.5, form: formOf('produsent') });
    this.root = this.figure.root;
    const { uniforms } = this.figure;
    uniforms.uDried.value = 0;
    this.lining = { uReel: { value: map }, uLive: { value: 0 }, uOne: { value: 0 }, uRoom: { value: new THREE.Vector3() } };
    for (const mesh of this.figure.meshes) {
      const name = mesh.name.normalize('NFC');
      if (name === 'Skjerm') { mesh.material.dispose(); mesh.material = lining(this.lining); }
      if (name === 'Lykt') this.bulb = mesh;
    }
    this.time = 0;
    this.open = 0;   // hvor mye av kappa som viser bilder
    this.live = 1;   // styrken på det røde lyset
    this.play('Stå');
  }

  play(name, options) { this.show = name === 'Vis'; this.figure.play(name, { fade: 0.5, once: name !== 'Stå' && name !== 'Klapp', ...options }); }

  update(delta, eye) {
    this.time += delta;
    this.figure.update(delta, eye);
    this.open += ((this.show ? smooth(this.figure.now?.time ?? 0, 0.8, 2.4) : 0) - this.open) * Math.min(1, delta * 4);
    this.lining.uLive.value = this.lining.uReel.value ? this.open : 0;
    const { uniforms, samples } = this.figure;
    const six = uniforms.uSix.value;
    this.lining.uRoom.value.copy(six[2]).add(six[4]).multiplyScalar(0.5);
    // Lyset tennes fort og dør ut sakte, som en glødetråd.
    const beat = (this.time % PULSE) / PULSE;
    const glow = this.live * (0.12 + 0.88 * smooth(beat, 0, 0.12) * (1 - smooth(beat, 0.42, 0.85)));
    this.glow = glow;
    const look = this.bulb?.material.userData.glow;
    look?.set(0.12 + 0.75 * glow, 0.002 + 0.012 * glow, 0.002 + 0.008 * glow);
    this.figure.bones.Stilk3?.getWorldPosition(at);
    if (this.bulb && samples) {
      uniforms.uLampAt.value.copy(this.tip(at));
      uniforms.uLamp.value.set(...RED).multiplyScalar(0.34 * glow);
    }
  }

  // Hvor lyset på stilken er i verden.
  tip(out) { const { Stilk3 } = this.figure.bones; return out.set(0, 0.36, 0).applyMatrix4(Stilk3.matrixWorld); }

  dispose() { this.figure.dispose(); }
}

// Skyggen av Produsenten bak et matt glass. Figuren tegnes svart i et lite bilde for seg, og glasset gjør det uskarpt.
// Jo nærmere glasset den står, jo skarpere blir den. Bare det røde lyset har farge.
// Selve glasset er ett tegnekall. Bildet bak tegnes på nytt SHOTS ganger i sekundet, og aldri når ingen ser glasset.
const SHOTS = 15;
export class BehindGlass {
  // wide og high er størrelsen på glasset i meter. rgb er lyset i rommet bak.
  constructor(file, { wide = 3.4, high = 3.2, rgb = [0.20, 0.42, 0.40] } = {}) {
    this.scene = new THREE.Scene();
    this.producer = new Producer(file, { at: () => new Array(10).fill(0) });
    const black = new THREE.MeshBasicMaterial({ color: 0, side: THREE.DoubleSide }), red = this.red = new THREE.MeshBasicMaterial({ color: 0xff0000 });
    for (const m of this.producer.figure.meshes) { m.material.dispose(); m.material = m === this.producer.bulb ? red : black; m.visible = !/^(Skjerm|Tenner|Øyne)/.test(m.name.normalize('NFC')); }
    this.scene.add(this.producer.root);
    this.scene.background = new THREE.Color(0, 1, 0); // grønt er lys, rødt er lykta
    this.target = new THREE.WebGLRenderTarget(256, 256, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    this.camera = new THREE.OrthographicCamera(-wide / 2, wide / 2, high, 0, 0.1, 12);
    this.camera.position.set(0, 0, 6);
    this.wait = 0;
    this.uniforms = { uShot: { value: this.target.texture }, uSoft: { value: 2.6 }, uRgb: { value: new THREE.Vector3(...rgb) }, uDim: { value: 1 }, ...Object.fromEntries(['uFog', 'uTime', 'uFogColour', 'uShade', 'uGrade', 'uDeep', 'uBlast', 'uNoise', 'uDrift', 'uDriftAt', 'uBeyond', 'uBeyondAt', 'uVivid', 'uPunch', 'uToneLow', 'uToneHigh'].map((k) => [k, shared[k]])) };
    this.pane = new THREE.Mesh(new THREE.PlaneGeometry(wide, high).translate(0, high / 2, 0), new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: 'varying vec2 vAt; varying vec3 vWorld; void main() { vAt = uv; vec4 p = modelMatrix * vec4(position, 1.0); vWorld = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
      fragmentShader: `${FINISH}
        uniform sampler2D uShot, uNoise; uniform float uSoft, uDim; uniform vec3 uRgb; varying vec2 vAt; varying vec3 vWorld;
        void main() {
          // Riflet glass: loddrette riller bryter bildet litt til siden, og resten er dogg.
          float rib_ = sin(vAt.x * 260.0), mist_ = texture2D(uNoise, vAt * vec2(1.3, 1.1)).r, run_ = texture2D(uNoise, vec2(vAt.x * 9.0, vAt.y * 0.5)).g;
          vec2 at_ = vAt + vec2(rib_ * 0.0035, 0.0); float wide_ = uSoft * 0.0042;
          vec3 shot_ = texture2D(uShot, at_, uSoft * 0.7).rgb * 2.0;
          for (int i = 0; i < 8; i++) { float a_ = float(i) * 0.7854 + 0.4; shot_ += texture2D(uShot, at_ + vec2(cos(a_), sin(a_)) * wide_ * (i % 2 == 0 ? 1.0 : 2.1), uSoft * 0.7).rgb; }
          shot_ /= 10.0;
          float up_ = 0.35 + 0.95 * exp(-5.0 * dot(vAt - vec2(0.5, 0.62), vAt - vec2(0.5, 0.62)));
          vec3 c = uRgb * uDim * up_ * (0.75 + 0.4 * mist_) * (0.92 + 0.08 * rib_) * (0.035 + 0.965 * shot_.g) * (0.86 + 0.22 * smoothstep(0.55, 0.75, run_));
          c += vec3(1.0, 0.04, 0.02) * shot_.r * 1.5;
          vec2 edge_ = smoothstep(vec2(0.0), vec2(0.035), vAt) * smoothstep(vec2(0.0), vec2(0.035), 1.0 - vAt);
          c *= 0.25 + 0.75 * edge_.x * edge_.y;
          gl_FragColor = vec4(finish(mix(c, uFogColour, 0.5 * fogAmount(distance(vWorld, cameraPosition)))), 1.0);
        }`,
    }));
    this.pane.name = 'Glasset';
    this.near = 0; // 0 er langt bak i rommet, og 1 er helt inntil glasset
  }

  update(delta, renderer, eye) {
    this.producer.update(delta, eye);
    this.red.color.setRGB(0.10 + 0.9 * this.producer.glow, 0, 0);
    this.uniforms.uSoft.value = 4.2 - 3.4 * this.near;
    if ((this.wait -= delta) > 0 || !this.pane.visible) return;
    this.wait = 1 / SHOTS;
    const [xr, target] = [renderer.xr.enabled, renderer.getRenderTarget()];
    renderer.xr.enabled = false;
    renderer.setRenderTarget(this.target);
    renderer.render(this.scene, this.camera);
    renderer.setRenderTarget(target);
    renderer.xr.enabled = xr;
  }

  dispose() { this.producer.dispose(); this.target.dispose(); this.pane.material.dispose(); this.pane.geometry.dispose(); this.pane.removeFromParent(); }
}
