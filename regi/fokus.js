// Dybdeskarphet slik et ekte objektiv gjør det: hvor uskarpt noe er, følger av linsa, blenderen, avstanden til det som er i fokus og avstanden til tingen.
// Bildet tegnes av spillet som før. Så hentes det og dybden, og det uskarpe legges oppå. Bare på skjerm, brillene har ingen linse.
import * as THREE from 'three';

const SENSOR = 0.036;       // et fullformatkamera, i meter bortover
const MOST = 0.045;         // den største uskarpe ringen, som del av høyden på bildet
export const STOPS = [1.4, 2, 2.8, 4, 5.6, 8, 11, 16];

// Hvor uskarpt noe er på den avstanden, som del av bredden på bildet. mm er linsa.
export const spread = (away, focus, mm, stop) => { const f = mm / 1000; return (((f * f) / (stop * Math.max(0.02, focus - f))) * Math.abs(away - focus)) / away / SENSOR; };

// Fokus er { stop, keys: [{ t, at, over }] }. Hvert punkt er stedet det er skarpt fra da av, og over er sekundene skiftet tar.
// Regnet i én delt på meter, for da går skiftet jevnt for øyet.
export function focusAt({ keys }, t, depthOf) {
  let v = 1 / depthOf(keys[0].at);
  for (const k of keys.slice(1)) if (t > k.t) v += (1 / depthOf(k.at) - v) * (k.over > 0 ? THREE.MathUtils.smoothstep(t, k.t, k.t + k.over) : 1);
  return 1 / v;
}

const FULL = 'varying vec2 vAt; void main() { vAt = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const DEPTH = /* glsl */`
  uniform sampler2D uDepth; uniform vec2 uRange; uniform float uFocus, uMuch, uMost;
  float away(vec2 at) { float d = texture2D(uDepth, at).x; return uRange.x * uRange.y / (uRange.y - d * (uRange.y - uRange.x)); }
  // Ringen i deler av høyden. Minus er foran det som er skarpt.
  float ring(float d) { return clamp(uMuch * (d - uFocus) / d, -uMost, uMost); }`;

export class Lens {
  constructor(renderer) {
    this.renderer = renderer;
    this.own = {
      uPicture: { value: null }, uDepth: { value: null }, uSoft: { value: null }, uRange: { value: new THREE.Vector2() }, uSize: { value: new THREE.Vector2() },
      uFocus: { value: 1 }, uMuch: { value: 0 }, uMost: { value: MOST }, uPeak: { value: 0 }, uSpot: { value: new THREE.Vector2() },
    };
    const pass = (fragmentShader) => new THREE.ShaderMaterial({ uniforms: this.own, vertexShader: FULL, fragmentShader, depthTest: false, depthWrite: false });
    // Halvparten så stort, i lineært lys, så lyse punkter blir lyse skiver. Størrelsen på ringen ligger i alfa.
    this.small = pass(`uniform sampler2D uPicture; uniform vec2 uSize; varying vec2 vAt; ${DEPTH}
      void main() { vec2 h = 0.5 / uSize; vec3 c = vec3(0.0); float r = 1.0;
        for (int i = 0; i < 4; i++) { vec2 at = vAt + h * (vec2(i & 1, i >> 1) * 2.0 - 1.0); c += pow(texture2D(uPicture, at).rgb, vec3(2.2)); float o = ring(away(at)); r = o < r ? o : r; }
        gl_FragColor = vec4(c / 4.0, r); }`);
    // Ringer utover fra punktet. Det som er foran, flyter over det skarpe, men det som er bak, gjør det ikke.
    this.soft = pass(`uniform sampler2D uSoft; uniform vec2 uSize; uniform float uMost; varying vec2 vAt;
      void main() {
        vec4 mid = texture2D(uSoft, vAt); float wide = uSize.x / uSize.y, px = 2.0 / uSize.y;
        vec3 sum = mid.rgb; float all = 1.0, front = 0.0;
        float turn = 6.2832 * fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.00584))));
        for (int i = 1; i <= 96; i++) {
          float far = uMost * sqrt(float(i) / 96.0), a = turn + 2.39996 * float(i);
          vec4 one = texture2D(uSoft, vAt + far * vec2(cos(a) / wide, sin(a)));
          float r = abs(one.a);
          if (one.a > mid.a) r = min(r, 2.0 * abs(mid.a));
          float in_ = smoothstep(far - px, far + px, r);
          sum += mix(sum / all, one.rgb, in_); all += 1.0;
          front += in_ * step(one.a, min(mid.a, 0.0) - 0.0001);
        }
        gl_FragColor = vec4(sum / all, max(smoothstep(0.35 * px, 1.6 * px, abs(mid.a)), clamp(front / 30.0, 0.0, 1.0)));
      }`);
    this.whole = pass(`uniform sampler2D uPicture, uSoft; uniform vec2 uSize; uniform float uPeak; varying vec2 vAt; ${DEPTH}
      float light(vec2 at) { return dot(texture2D(uPicture, at).rgb, vec3(0.3, 0.59, 0.11)); }
      void main() {
        vec4 soft = texture2D(uSoft, vAt); vec3 c = mix(texture2D(uPicture, vAt).rgb, pow(soft.rgb, vec3(1.0 / 2.2)), soft.a);
        if (uPeak > 0.0) { vec2 h = 1.0 / uSize; // kantene som er skarpe, som peaking på et kamera
          float edge = abs(light(vAt + vec2(h.x, 0.0)) - light(vAt - vec2(h.x, 0.0))) + abs(light(vAt + vec2(0.0, h.y)) - light(vAt - vec2(0.0, h.y)));
          c = mix(c, vec3(0.1, 1.0, 0.45), uPeak * smoothstep(0.02, 0.09, edge) * (1.0 - smoothstep(0.7 * h.y, 1.5 * h.y, abs(ring(away(vAt)))))); }
        gl_FragColor = vec4(c, 1.0); }`);
    this.pick = pass(`varying vec2 vAt; uniform vec2 uSpot; ${DEPTH}
      void main() { float d = 200.0; // det nærmeste rundt trykket, så man ikke treffer glipen mellom to ting
        for (int i = 0; i < 25; i++) d = min(d, away(uSpot + 0.006 * (vec2(i % 5, i / 5) - 2.0)));
        d /= 200.0; vec3 v = fract(d * vec3(1.0, 255.0, 65025.0)); gl_FragColor = vec4(v - v.yzz * vec3(1.0 / 255.0, 1.0 / 255.0, 0.0), 1.0); }`);
    this.plate = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.whole);
    this.plate.frustumCulled = false;
    this.flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.one = new THREE.WebGLRenderTarget(1, 1);
    this.alone = new THREE.Scene().add(this.plate);
    this.size = new THREE.Vector2();
  }

  fit() {
    const { size, renderer } = this;
    renderer.getDrawingBufferSize(size);
    if (this.deep?.width === size.x && this.deep.height === size.y) return;
    for (const o of [this.deep, this.a, this.b, this.picture]) o?.dispose();
    const [w, h] = [size.x, size.y];
    this.picture = new THREE.FramebufferTexture(w, h);
    this.picture.minFilter = this.picture.magFilter = THREE.LinearFilter;
    this.deep = new THREE.WebGLRenderTarget(w, h, { depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) });
    const half = { type: THREE.HalfFloatType, depthBuffer: false };
    [this.a, this.b] = [0, 0].map(() => new THREE.WebGLRenderTarget(w >> 1, h >> 1, half));
    Object.assign(this.own.uPicture, { value: this.picture });
    Object.assign(this.own.uDepth, { value: this.deep.depthTexture });
    this.own.uSize.value.copy(size);
  }

  through(material, target) { this.plate.material = material; this.renderer.setRenderTarget(target); this.paint(this.alone, this.flat); }

  // Tegner bildet med dybdeskarphet. paint er den vanlige tegningen i spillet.
  draw(paint, scene, camera, { focus, mm, stop, peak = 0 }) {
    const { renderer, own } = this;
    this.paint = paint;
    this.fit();
    paint(scene, camera);
    renderer.copyFramebufferToTexture(this.picture);
    const seen = [];
    camera.traverse((o) => { if (o !== camera && o.visible) { seen.push(o); o.visible = false; } }); // tekst og mørke foran øynene er ikke i rommet
    renderer.setRenderTarget(this.deep);
    paint(scene, camera);
    for (const o of seen) o.visible = true;
    own.uRange.value.set(camera.near, camera.far);
    own.uFocus.value = focus;
    const f = mm / 1000;
    own.uMuch.value = (0.5 * (f * f) * camera.aspect) / (stop * Math.max(0.02, focus - f)) / SENSOR; // halve ringen, målt i høyder
    own.uPeak.value = peak;
    this.through(this.small, this.a);
    own.uSoft.value = this.a.texture;
    this.through(this.soft, this.b);
    own.uSoft.value = this.b.texture;
    this.through(this.whole, null);
  }

  // Hvor langt unna det som er i bildet der, er. x og y går fra 0 til 1, nederst til venstre.
  away(x, y) {
    if (!this.deep) return null;
    this.own.uSpot.value.set(x, y);
    this.through(this.pick, this.one);
    const dots = new Uint8Array(4);
    this.renderer.readRenderTargetPixels(this.one, 0, 0, 1, 1, dots);
    this.renderer.setRenderTarget(null);
    return (dots[0] / 255 + dots[1] / 65025 + dots[2] / 16581375) * 200;
  }
}
