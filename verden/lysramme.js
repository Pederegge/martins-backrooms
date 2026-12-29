// Lysende rammer til butikken og poengene i lobbyen: mørkt metall med lyslister, og skjær på veggen bak.
// Lyset er malt på, så en ramme koster to tegnekall og ingenting å regne ut.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { SIX } from '../monstre/figur.js';

export const METAL = '#141b22';
export const ICE = '#54e4ff';
export const SUN = '#ffc94d';

// En form med én farge, klar til å slås sammen med andre.
export function tinted(g, colour) {
  const { r, g: green, b } = new THREE.Color(colour);
  const n = g.attributes.position.count;
  const c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.set([r, green, b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  g.deleteAttribute('normal');
  g.deleteAttribute('uv');
  return g.index ? g.toNonIndexed() : g;
}
export const bar = (w, h, d, x, y, z, colour) => tinted(new THREE.BoxGeometry(w, h, d).translate(x, y, z), colour);
const lit = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, toneMapped: false }); // den samme til alle, så sammekall.js kan tegne dem i ett
export const lights = (parts) => new THREE.Mesh(mergeGeometries(parts), lit);

// Skjæret på veggen rundt noe som lyser. wide og high er målene på det som lyser.
export function halo(wide, high, colour, much = 0.6, reach = 0.6) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(wide + 2 * reach, high + 2 * reach), new THREE.ShaderMaterial({
    uniforms: { uHalf: { value: new THREE.Vector2(wide / 2, high / 2) }, uTint: { value: new THREE.Color(colour).multiplyScalar(much) }, uReach: { value: reach } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec2 uHalf; uniform vec3 uTint; uniform float uReach; varying vec2 vAt; void main() { float far = max(1.0 - length(max(abs(vAt) - uHalf, 0.0)) / uReach, 0.0); gl_FragColor = vec4(uTint * far * far, 1.0); }',
  }));
  mesh.position.z = 0.03;
  return mesh;
}

// Rammen rundt en tavle som henger out fra veggen, med midten i null: metall bak, en lyslist rundt, og sterkere hjørner.
export function framed(wide, high, out, colour) {
  const root = new THREE.Group();
  const [w, h] = [wide / 2 + 0.028, high / 2 + 0.028];
  const parts = [bar(wide + 0.1, high + 0.1, 0.06, 0, 0, out - 0.035, METAL)];
  for (const s of [-1, 1]) {
    parts.push(bar(2 * w, 0.01, 0.012, 0, s * h, out, colour), bar(0.01, 2 * h, 0.012, s * w, 0, out, colour));
    for (const t of [-1, 1]) parts.push(bar(0.16, 0.022, 0.018, s * (w - 0.075), t * h, out + 0.002, '#e9fbff'), bar(0.022, 0.16, 0.018, s * w, t * (h - 0.075), out + 0.002, '#e9fbff'));
  }
  root.add(lights(parts), halo(wide + 0.1, high + 0.1, colour));
  return root;
}

// Bakgrunnen på tavlene: mørkt glass som er lysere øverst, med et svakt rutenett.
export function glass(pen, w, h, tint = '84, 228, 255') {
  pen.globalAlpha = 1;
  const down = pen.createLinearGradient(0, 0, 0, h);
  down.addColorStop(0, '#0d2431');
  down.addColorStop(0.45, '#07121b');
  down.addColorStop(1, '#040a10');
  pen.fillStyle = down;
  pen.fillRect(0, 0, w, h);
  pen.fillStyle = `rgba(${tint}, .045)`;
  for (let y = 0; y < h; y += 40) pen.fillRect(0, y, w, 1.5);
  for (let x = 0; x < w; x += 40) pen.fillRect(x, 0, 1.5, h);
}

// Lyslister høyt på veggene, med lys som faller nedover veggen. Hver er [x, z, lengden, veien den ser], som i wall() i lobby.js.
export function ledges(list, y, out, colour, much = 0.17, fall = 1.7) {
  const root = new THREE.Group();
  const place = (g, [x, z, , turn]) => g.rotateY(turn).translate(x, 0, z);
  root.add(lights(list.flatMap((at) => [place(bar(at[2], 0.05, 0.05, 0, y + 0.035, out + 0.02, METAL), at), place(bar(at[2], 0.016, 0.03, 0, y, out + 0.025, '#c9f6ff'), at)])));
  const wash = list.map((at) => {
    const g = tinted(new THREE.PlaneGeometry(at[2], fall, 24, 6).translate(0, y - fall / 2, out + 0.012), colour);
    const { position: p, color: c } = g.attributes;
    for (let i = 0; i < p.count; i++) { const k = much * (1 - (y - p.getY(i)) / fall) ** 2 * Math.min(1, (at[2] / 2 - Math.abs(p.getX(i))) / 0.8); c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k); }
    return place(g, at);
  });
  root.add(new THREE.Mesh(mergeGeometries(wash), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
  return root;
}

// Tegner med skjær rundt, som et lysrør. draw er det som skal lyse.
export function glowing(pen, colour, reach, draw) {
  pen.save();
  Object.assign(pen, { shadowColor: colour, shadowBlur: reach });
  draw();
  pen.restore();
}

// Et felt på en tavle, med en lyslist i venstre kant.
export function slot(pen, x, y, w, h, colour, much = 0.1) {
  pen.save();
  const across = pen.createLinearGradient(x, 0, x + w, 0);
  across.addColorStop(0, colour);
  across.addColorStop(1, 'rgba(84, 228, 255, 0.25)');
  pen.globalAlpha = much;
  pen.fillStyle = across;
  pen.beginPath(); pen.roundRect(x, y, w, h, 10); pen.fill();
  pen.globalAlpha = 1;
  Object.assign(pen, { shadowColor: colour, shadowBlur: 14, fillStyle: colour });
  pen.fillRect(x, y + 6, 6, h - 12);
  pen.restore();
}

// En hel tavle av mørkt glass med runde hjørner og lyslist rundt. Utenfor er den gjennomsiktig.
export function pane(pen, w, h, colour = ICE, round = 44) {
  const edge = (by) => { pen.beginPath(); pen.roundRect(by, by, w - 2 * by, h - 2 * by, round - by / 2); };
  pen.clearRect(0, 0, w, h);
  pen.save();
  edge(20);
  pen.clip();
  glass(pen, w, h);
  pen.restore();
  glowing(pen, colour, 18, () => { Object.assign(pen, { strokeStyle: colour, lineWidth: 5 }); edge(20); pen.stroke(); pen.stroke(); });
  // Sterkere hjørner.
  pen.save();
  Object.assign(pen, { strokeStyle: '#e9fbff', lineWidth: 11, lineCap: 'round', shadowColor: colour, shadowBlur: 16 });
  const [far, long] = [20, 78];
  for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    pen.save();
    pen.translate(a ? w : 0, b ? h : 0);
    pen.scale(a ? -1 : 1, b ? -1 : 1);
    pen.beginPath(); pen.moveTo(far, far + long); pen.lineTo(far, far + 28); pen.arcTo(far, far, far + 28, far, 28); pen.lineTo(far + long, far); pen.stroke();
    pen.restore();
  }
  pen.restore();
}

// Lyskjegler. Hver form er en kjegle med fargen sin i tint, og bare den bakerste halvdelen tegnes, så lyset ikke legger seg over den som står i det.
export function beams(parts) {
  const mesh = new THREE.Mesh(mergeGeometries(parts), new THREE.ShaderMaterial({
    uniforms: { uPower: { value: 1 }, uTime: { value: 0 } },
    transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 tint; varying vec3 vTint; varying vec3 vN; varying vec3 vView; varying vec3 vAt; varying float vDown;
      void main() { vTint = tint; vAt = position; vDown = 1.0 - uv.y; vec4 at = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vView = at.xyz; gl_Position = projectionMatrix * at; }`,
    fragmentShader: `uniform float uPower; uniform float uTime; varying vec3 vTint; varying vec3 vN; varying vec3 vView; varying vec3 vAt; varying float vDown;
      void main() {
        float round_ = abs(dot(normalize(vN), normalize(vView)));
        float dust = 0.88 + 0.12 * sin(vAt.x * 19.0 + uTime * 0.5) * sin(vAt.y * 11.0 - uTime * 0.7);
        float down = mix(1.0, 0.16, smoothstep(0.0, 0.95, vDown)) * smoothstep(1.0, 0.8, vDown);
        gl_FragColor = vec4(vTint * (round_ * round_ * down * dust * uPower), 1.0);
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  return mesh;
}

// Lyset på en figur på en scene. out er veien den står vendt, lit er om den er i lyset, power hvor mye lyset er på, og high hvor høyt lampen henger.
// Varmt ovenfra på den som er i lyset, blått og svakt på de andre, og en lys kant bakfra på alle.
export function limelight(figure, place, out, lit, power, high) {
  const { uSix, uKey, uKeyAt } = figure.uniforms;
  const much = lit * power;
  SIX.forEach((n, i) => {
    const front = n[0] * out.x + n[2] * out.z;
    const warm = much * (n[1] > 0 ? 1.15 : n[1] < 0 ? 0.3 : 0.52 + 0.34 * front);
    const cold = (1 - 0.75 * lit) * (n[1] > 0 ? 0.6 : n[1] < 0 ? 0.18 : 0.36 + 0.14 * front);
    uSix.value[i].set(warm + 0.78 * cold, 0.93 * warm + 0.92 * cold, 0.8 * warm + 1.2 * cold);
  });
  uKeyAt.value[0].copy(place).addScaledVector(out, 0.75).setY(high);
  uKey.value[0].set(0.34, 0.29, 0.2).multiplyScalar(much);
  uKeyAt.value[1].copy(place).addScaledVector(out, -0.6).setY(high - 0.47);
  uKey.value[1].set(0.75, 1.05, 1.5).multiplyScalar(0.5 + 0.7 * much);
}
