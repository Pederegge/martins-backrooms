// Det du ser og hører når en evne virker. Alt ligger i kanten av synsfeltet eller ute i rommet.
// Bildet flytter seg aldri av det, og ingenting blinker, så ingen blir kvalm i brillene.
import * as THREE from 'three';
import * as look from '../verden/flater.js';
import { SKILLS } from './evner.js';

const COLOURS = Object.fromEntries(Object.entries(SKILLS).map(([id, s]) => [id, new THREE.Color(s.colour)]));
const FADE = { fart: 3, frys: 2.2, usynlig: 3, armer: 3, radar: 3, brol: 1.4, sjokk: 2.4 }; // hvor fort det kommer og går
const WAVES = { brol: [11, 9], frys: [14, 11], radar: [22, 13], usynlig: [3, 5], fart: [4, 9], armer: [3, 7], sjokk: [5, 9] }; // hvor langt ut ringen går, og hvor fort
const REST = 0.5;      // så mye er igjen av det i kanten av synet etter to sekunder
const LAST = 2;        // sekunder før det er slutt begynner det å puste, så du merker det
const PING = 2.4;      // sekunder mellom ringene fra Alien Sight
const way = new THREE.Vector3();
const { clamp, lerp } = THREE.MathUtils;

function rim() {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.34, 24, 16), new THREE.ShaderMaterial({
    uniforms: {
      uTime: look.shared.uTime, uNoise: look.shared.uNoise, uAhead: { value: new THREE.Vector3(0, 0, -1) }, uWay: { value: new THREE.Vector3(0, 0, -1) }, uRush: { value: 0 }, uTurn: { value: 0 }, uFall: { value: 0 },
      ...Object.fromEntries(Object.keys(SKILLS).map((id) => [`u_${id}`, { value: 0 }])),
    },
    side: THREE.BackSide, transparent: true, depthTest: false, depthWrite: false, premultipliedAlpha: true,
    vertexShader: 'varying vec3 vWay; void main() { vWay = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform vec3 uAhead, uWay; uniform float uTime, uRush, uTurn, uFall, u_fart, u_sjokk, u_armer, u_usynlig, u_brol, u_frys, u_radar;
      varying vec3 vWay;
      float rnd(float n) { return fract(sin(n * 78.233) * 43758.5453); }
      vec3 light = vec3(0.0); float veil = 0.0;
      void add(vec3 c, float much, float cover) { light += c * much; veil = max(veil, much * cover); }
      void main() {
        vec3 d = normalize(vWay);
        float off = acos(clamp(dot(d, uAhead), -1.0, 1.0));
        float edge = smoothstep(0.38, 0.95, off), brim = smoothstep(0.62, 1.05, off);
        vec2 flat2 = vec2(d.x + 0.7 * d.z, d.y * 1.4 - 0.4 * d.z); // uten skjøt noe sted
        float n1 = texture2D(uNoise, flat2 * 0.55).r, n2 = texture2D(uNoise, flat2 * 2.3 + 0.37).g;

        if (max(u_fart, uFall) > 0.0) {
          // Fartsstriper som strømmer ut fra dit du er på vei. uTurn telles opp av farten din.
          vec3 s = normalize(cross(uWay, vec3(0.03, 1.0, 0.02))), u = cross(s, uWay);
          float turn = atan(dot(d, u), dot(d, s)) / 6.28318 * 90.0, cell = floor(turn);
          float from = acos(clamp(dot(d, uWay), -1.0, 1.0));
          float run = fract(from * 0.55 - uTurn * (0.7 + 0.6 * rnd(cell)) + rnd(cell + 7.0));
          float line = smoothstep(0.5, 0.1, abs(fract(turn) - 0.5) / (0.25 + 0.5 * rnd(cell + 3.0))) * smoothstep(0.0, 0.5, run) * smoothstep(1.0, 0.85, run) * step(0.5, rnd(cell + 11.0));
          add(vec3(1.0, 0.80, 0.34), line * edge * smoothstep(0.25, 0.6, from) * 0.75 * uRush * u_fart, 0.5);
          add(vec3(0.80, 0.86, 0.92), line * edge * smoothstep(0.3, 0.8, from) * smoothstep(3.0, 2.4, from) * 0.17 * uFall, 0.3);
          add(vec3(0.75, 0.42, 0.06), brim * 0.16 * u_fart, 0.3);
        }
        if (u_frys > 0.0) {
          // Is som gror inn fra kanten.
          float ice = smoothstep(0.50, 0.95, brim * 1.0 + (n1 - 0.5) * 0.9 + (n2 - 0.5) * 0.5 - 0.42 * (1.0 - u_frys));
          float vein = smoothstep(0.05, 0.0, abs(n2 - 0.5)) * edge;
          add(vec3(0.62, 0.93, 1.0), (ice * (0.32 + 0.45 * n2) + vein * 0.28 + 0.05) * u_frys, 0.75);
        }
        if (u_usynlig > 0.0) {
          float band = 0.5 + 0.5 * sin(n1 * 26.0 + uTime * 1.1);
          add(vec3(0.72, 0.82, 1.0), (edge * 0.12 + brim * 0.20 * band * band) * u_usynlig, 0.4);
        }
        if (u_armer > 0.0) {
          float hot = smoothstep(0.10, 0.0, abs(n1 - 0.5 + 0.05 * sin(uTime * 0.9))) * edge;
          add(vec3(1.0, 0.34, 0.07), (hot * 0.42 + brim * 0.15) * u_armer, 0.4);
        }
        if (u_radar > 0.0) {
          vec2 g = vec2(atan(d.x, d.z), asin(d.y)) * 9.0;
          float net = smoothstep(0.06, 0.0, min(abs(fract(g.x) - 0.5), abs(fract(g.y) - 0.5)));
          float sweep = smoothstep(0.10, 0.0, abs(d.y - 0.9 * sin(uTime * 0.8)));
          add(vec3(0.62, 0.30, 1.0), (net * edge * 0.20 + sweep * 0.10 + brim * 0.16) * u_radar, 0.4);
        }
        if (u_brol > 0.0) add(vec3(1.0, 0.12, 0.10), edge * (0.35 + 0.4 * n1) * u_brol, 0.5);
        if (u_sjokk > 0.0) {
          float arc = smoothstep(0.035, 0.0, abs(n1 - 0.5 + 0.10 * (n2 - 0.5))) * edge;
          add(vec3(0.45, 0.80, 1.0), (arc * 1.1 + brim * 0.22) * u_sjokk, 0.4);
        }
        gl_FragColor = vec4(light, veil);
        #include <colorspace_fragment>
      }`,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 905;
  mesh.visible = false;
  return mesh;
}

// En ring som går ut fra deg langs bakken, med et slør av lys over seg.
function wave() {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 64, 1, true), new THREE.ShaderMaterial({
    uniforms: { uNoise: look.shared.uNoise, uTint: { value: new THREE.Color() }, uOn: { value: 0 }, uHigh: { value: 1 } },
    side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vUv; varying vec3 vWorld; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform vec3 uTint; uniform float uOn; varying vec2 vUv; varying vec3 vWorld;
      void main() {
        float n = texture2D(uNoise, vec2(vUv.x * 5.0, vUv.y * 0.35)).r;
        float glow = pow(1.0 - vUv.y, 2.5) * (0.4 + 1.1 * n) + 1.6 * smoothstep(0.06, 0.0, vUv.y);
        gl_FragColor = vec4(uTint * glow * uOn * smoothstep(0.5, 1.6, distance(vWorld, cameraPosition)), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.visible = false;
  return mesh;
}

export class Effects {
  constructor(scene, context) {
    this.sounds = context;
    this.rim = rim();
    this.waves = [wave(), wave(), wave()];
    scene.add(this.rim, ...this.waves);
    this.much = Object.fromEntries(Object.keys(SKILLS).map((id) => [id, 0]));
    this.burst = {};
    this.before = new THREE.Vector3();
    this.reset();
  }

  get context() { return this.sounds(); }

  reset() {
    for (const id of Object.keys(this.much)) this.much[id] = 0;
    this.burst = {};
    this.age = {};
    this.on = new Set();
    this.rush = this.spent = 0;
    this.ping = 0;
    for (const w of this.waves) w.visible = false;
    this.rim.visible = false;
    this.whistle?.source.stop(); // hvert rom har sin egen lyd
    this.whistle = null;
    this.air = 0;
  }

  // Evnen ble slått på. at er der ringen begynner.
  start(id, at, output) {
    this.output = output;
    if (['brol', 'sjokk'].includes(id)) this.burst[id] = 1;
    this.ring(id, at);
    const say = {
      fart: () => { this.noise(400, 5200, 0.55, 0.16); this.tone('sawtooth', 90, 420, 0.5, 0.05); },
      frys: () => { this.tone('sine', 1900, 240, 1.1, 0.10); this.tone('sine', 2850, 1420, 1.6, 0.05); this.noise(6000, 900, 1.0, 0.08); this.tone('sine', 70, 34, 1.4, 0.30); },
      usynlig: () => { this.noise(2600, 500, 0.8, 0.09); this.tone('sine', 660, 990, 0.7, 0.05); },
      armer: () => { this.tone('sawtooth', 44, 82, 0.7, 0.20); this.tone('sine', 60, 38, 0.8, 0.30); },
      brol: () => { this.tone('sine', 62, 28, 1.3, 0.40); this.noise(900, 90, 1.1, 0.16); },
      radar: () => this.sonar(1),
      sjokk: () => { this.noise(7000, 1500, 0.35, 0.14); this.tone('square', 120, 60, 0.3, 0.05); },
    };
    say[id]?.();
  }

  stop(id) {
    if (id === 'frys') { this.tone('sine', 240, 1500, 0.7, 0.08); this.noise(900, 6000, 0.5, 0.07); }
    else if (id === 'fart') this.noise(3800, 300, 0.7, 0.12);
    else if (id !== 'brol' && id !== 'sjokk') this.tone('sine', 520, 220, 0.4, 0.06);
  }

  ring(id, at) {
    const free = this.waves.find((w) => !w.visible) ?? this.waves[0];
    [free.userData.far, free.userData.speed] = WAVES[id];
    free.userData.now = 0.3;
    free.position.copy(at);
    free.material.uniforms.uTint.value.copy(COLOURS[id]);
    free.visible = true;
  }

  // --- Lydene er laget med regning. De går gjennom resten av lyden i rommet. ---

  tone(type, from, to, time, volume) {
    const { context, output } = this;
    if (!output || context.state !== 'running') return;
    const now = context.currentTime;
    const o = new OscillatorNode(context, { type, frequency: from });
    o.frequency.exponentialRampToValueAtTime(to, now + time);
    this.send(o, new BiquadFilterNode(context, { type: 'lowpass', frequency: type === 'sine' ? 8000 : 900 }), time, volume);
  }

  noise(from, to, time, volume) {
    const { context, output } = this;
    if (!output || context.state !== 'running') return;
    const f = new BiquadFilterNode(context, { type: 'bandpass', frequency: from, Q: 0.9 });
    f.frequency.exponentialRampToValueAtTime(to, context.currentTime + time);
    this.send(new AudioBufferSourceNode(context, { buffer: this.static(), loop: true }), f, time, volume);
  }

  // To sekunder med sus, som alt annet lages av.
  static() {
    if (this.hiss) return this.hiss;
    const { context } = this;
    this.hiss = new AudioBuffer({ length: context.sampleRate * 2, sampleRate: context.sampleRate });
    const data = this.hiss.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return this.hiss;
  }

  send(source, filter, time, volume) {
    const now = this.context.currentTime;
    const gain = new GainNode(this.context, { gain: 0 });
    gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.06, time * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0008, now + time);
    source.connect(filter).connect(gain).connect(this.output);
    source.start();
    source.stop(now + time + 0.05);
  }

  // Vinden i ørene når du faller. Den vokser med farten og er borte i det du lander.
  wind(speed) {
    const much = clamp((speed - 2) / 9, 0, 1);
    this.air = much;
    const { context, output } = this;
    if (!much && !this.whistle) return;
    if (!output || context.state !== 'running') return;
    if (!this.whistle) {
      const data = this.static();
      const source = new AudioBufferSourceNode(context, { buffer: data, loop: true });
      const filter = new BiquadFilterNode(context, { type: 'bandpass', frequency: 300, Q: 0.6 });
      const gain = new GainNode(context, { gain: 0 });
      source.connect(filter).connect(gain).connect(output);
      source.start();
      this.whistle = { source, gain, filter };
    }
    this.whistle.gain.gain.setTargetAtTime(0.55 * much ** 1.4, context.currentTime, much ? 0.06 : 0.03);
    this.whistle.filter.frequency.setTargetAtTime(260 + 1100 * much, context.currentTime, 0.08);
  }

  sonar(strong) { this.tone('sine', 1180, 1120, 0.9, 0.09 * strong); this.tone('sine', 590, 560, 1.1, 0.06 * strong); }

  // --- Hvert bilde ---

  update(delta, { skills, head, forward, floor, inVR, calm, plunge = 0, output = this.output }) {
    this.output = output;
    this.wind(calm ? 0 : plunge);
    const { uniforms } = this.rim.material;
    let any = false;
    for (const id of Object.keys(this.much)) {
      const left = skills.owned.get(id)?.left ?? 0;
      const active = left > 0 && !['brol', 'sjokk'].includes(id) && !calm;
      if (active) this.on.add(id);
      else if (this.on.delete(id) && !calm) this.stop(id);
      this.age[id] = active ? (this.age[id] ?? 0) + delta : 0;
      // Sterkest når det slås på. Så roer det seg, så du ser fiendene like godt som ellers.
      let goal = active ? lerp(1, REST, clamp((this.age[id] - 0.7) / 1.3, 0, 1)) : 0;
      if (active && left < LAST) goal *= 0.55 + 0.45 * Math.cos((LAST - left) * Math.PI * 2);
      if (this.burst[id] !== undefined) {
        this.burst[id] -= delta * FADE[id];
        if (this.burst[id] <= 0) delete this.burst[id];
        this.much[id] = calm ? 0 : Math.max(0, this.burst[id] ?? 0);
      } else this.much[id] += clamp(goal - this.much[id], -delta * FADE[id], delta * FADE[id]);
      uniforms[`u_${id}`].value = this.much[id];
      any ||= this.much[id] > 0.004;
    }
    // Hvor fort og hvilken vei du beveger deg. Stripene kommer bare når du faktisk er i fart.
    way.copy(head).sub(this.before).divideScalar(Math.max(delta, 0.001));
    this.before.copy(head);
    way.y *= 0.3;
    const fast = way.length();
    if (fast < 15) {
      this.rush = lerp(this.rush, clamp((fast - 0.8) / 2.2, 0, 1), Math.min(1, delta * 4));
      if (fast > 0.6) uniforms.uWay.value.lerp(way.normalize(), Math.min(1, delta * 5)).normalize();
    }
    this.spent += delta * (0.4 + 1.3 * this.rush);
    uniforms.uTurn.value = this.spent;
    uniforms.uRush.value = this.rush * (inVR ? 0.55 : 1);
    uniforms.uAhead.value.copy(forward);
    this.rim.position.copy(head);
    uniforms.uFall.value = lerp(uniforms.uFall.value, this.air, Math.min(1, delta * (this.air ? 6 : 14)));
    this.rim.visible = (any || uniforms.uFall.value > 0.01) && !calm;
    if (this.on.has('radar')) {
      this.ping -= delta;
      if (this.ping <= 0) { this.ping = PING; this.ring('radar', way.copy(head).setY(floor)); this.sonar(0.6); }
    } else this.ping = PING;
    for (const w of this.waves) {
      if (!w.visible) continue;
      const u = w.userData;
      u.now += delta * u.speed;
      const part = u.now / u.far;
      w.scale.set(u.now, 0.7 + 1.1 * part, u.now);
      w.position.y = floor + w.scale.y / 2;
      w.material.uniforms.uOn.value = (1 - part) ** 1.3 * 0.8;
      if (part >= 1 || calm) w.visible = false;
    }
  }
}
