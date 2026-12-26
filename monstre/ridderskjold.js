// Ridderskjoldet på venstre underarm i arenaen: langt og spisst nederst, som ridderne på hest hadde, med en ape i gull på grønn emalje.
// Holder du det mellom deg og den som slår, tar det imot slaget. Det sitter på armen, så hånden er ledig til blasteren.
// I brillene løftes armen foran deg, og på skjermen holdes X inne.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import * as look from '../verden/flater.js';

const [WIDE, TALL, BENT] = [0.40, 0.62, 0.075]; // bredden, høyden og hvor mye det buer, i meter
const HOLDS = 4;         // så mange slag tar det før armen må hvile
const EACH = 2.6;        // sekunder før det tåler ett til
const TIRED = 5;         // og så lenge er det nede når alle er brukt opp
const SHOWN = 2.6;       // så lenge vises det fram foran deg når du får det, før det setter seg på armen
const FACES = 0.45;      // så rett mot den som slår må det vende
const COVER = 0.52;      // så langt fra linja mellom øynene dine og den kan midten være
const CATCH = 0.36;      // og så nær midten tar det kuler

const [a, b, c, side, up, out] = Array.from({ length: 6 }, () => new THREE.Vector3());
const basis = new THREE.Matrix4();
const turn = new THREE.Quaternion();

// Halve bredden i høyden v, der 0 er toppen og 1 er spissen.
const half = (v) => (WIDE / 2) * (v < 0.12 ? 0.80 + 0.20 * Math.sin((v / 0.12) * Math.PI / 2) : v < 0.38 ? 1 : Math.sqrt(Math.max(0, 1 - ((v - 0.38) / 0.62) ** 2.1)) ** 1.25);
const height = (u, v) => TALL * (0.42 - v) + 0.035 * (1 - u * u) * Math.max(0, 1 - v / 0.15);
const place = (u, v, lift = 0) => { const x = u * half(v); return new THREE.Vector3(x, height(u, v), lift - BENT * (x / (WIDE / 2)) ** 2 - 0.05 * (v - 0.4) ** 2); };

// Skiltet malt på et ark: grønn emalje i to toner, gullkant, apen med krone og tre bananer.
function paint() {
  const canvas = Object.assign(document.createElement('canvas'), { width: 512, height: 768 });
  const pen = canvas.getContext('2d');
  const gold = '#d9a441';
  pen.fillStyle = '#0e4b3f';
  pen.fillRect(0, 0, 512, 768);
  pen.fillStyle = '#176a56';
  pen.beginPath(); pen.moveTo(256, 0); pen.lineTo(512, 0); pen.lineTo(512, 768); pen.lineTo(256, 768); pen.fill();
  // Et lyst bånd på skrå hver vei, som et tak over apen.
  pen.strokeStyle = '#e9dfc2';
  pen.lineWidth = 34;
  pen.beginPath(); pen.moveTo(-20, 560); pen.lineTo(256, 420); pen.lineTo(532, 560); pen.stroke();
  pen.strokeStyle = gold;
  pen.lineWidth = 7;
  for (const d of [-22, 22]) { pen.beginPath(); pen.moveTo(-20, 560 + d); pen.lineTo(256, 420 + d); pen.lineTo(532, 560 + d); pen.stroke(); }
  const disc = (x, y, rx, ry, colour) => { pen.fillStyle = colour; pen.beginPath(); pen.ellipse(x, y, rx, ry, 0, 0, 7); pen.fill(); };
  // Apen.
  for (const s of [-1, 1]) { disc(256 + s * 104, 252, 42, 48, gold); disc(256 + s * 106, 254, 22, 28, '#0e4b3f'); }
  disc(256, 238, 98, 96, gold);
  disc(256, 306, 78, 54, gold);
  pen.fillStyle = '#0e4b3f';
  for (const s of [-1, 1]) { disc(256 + s * 38, 236, 17, 22, '#0e4b3f'); disc(256 + s * 13, 292, 6, 5, '#0e4b3f'); }
  pen.strokeStyle = '#0e4b3f';
  pen.lineWidth = 9;
  pen.lineCap = 'round';
  pen.beginPath(); pen.arc(256, 296, 44, 0.5, Math.PI - 0.5); pen.stroke();
  pen.beginPath(); pen.moveTo(206, 202); pen.quadraticCurveTo(232, 186, 250, 206); pen.moveTo(306, 202); pen.quadraticCurveTo(280, 186, 262, 206); pen.stroke();
  // Krona.
  pen.fillStyle = '#f0c766';
  pen.beginPath(); pen.moveTo(178, 156); pen.lineTo(166, 74); pen.lineTo(214, 112); pen.lineTo(256, 56); pen.lineTo(298, 112); pen.lineTo(346, 74); pen.lineTo(334, 156); pen.closePath(); pen.fill();
  disc(256, 134, 10, 10, '#0e4b3f');
  // Bananene.
  for (const [x, y, r] of [[178, 590, -0.5], [334, 590, 0.5], [256, 662, 0]]) {
    pen.save(); pen.translate(x, y); pen.rotate(r); pen.fillStyle = '#e8bd4e';
    pen.beginPath(); pen.moveTo(-46, -20); pen.quadraticCurveTo(0, 52, 46, -20); pen.quadraticCurveTo(0, 14, -46, -20); pen.fill(); pen.restore();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function face() {
  const [across, down] = [12, 22];
  const [points, uvs, index] = [[], [], []];
  for (let j = 0; j <= down; j++) for (let i = 0; i <= across; i++) {
    const [u, v] = [(i / across) * 2 - 1, (j / down) * 0.996];
    const p = place(u, v);
    points.push(p.x, p.y, p.z);
    uvs.push(0.5 + p.x / WIDE, 1 - v);
    if (i < across && j < down) { const k = j * (across + 1) + i; index.push(k, k + across + 1, k + 1, k + 1, k + across + 1, k + across + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

// Kanten, naglene og reimene bak.
function metal() {
  const edge = [];
  for (let i = 0; i <= 10; i++) edge.push(place(-1 + i / 5, 0, 0.004));
  for (let j = 1; j <= 20; j++) edge.push(place(1, (j / 20) * 0.996, 0.004));
  for (let j = 19; j > 0; j--) edge.push(place(-1, (j / 20) * 0.996, 0.004));
  const parts = [new THREE.TubeGeometry(new THREE.CatmullRomCurve3(edge, true, 'catmullrom', 0.1), 90, 0.0115, 7, true)];
  for (const [u, v] of [[-0.82, 0.08], [0.82, 0.08], [-0.86, 0.32], [0.86, 0.32], [-0.8, 0.56], [0.8, 0.56], [0, 0.9]]) parts.push(new THREE.SphereGeometry(0.011, 8, 5).scale(1, 1, 0.6).translate(...place(u, v, 0.004).toArray()));
  for (const y of [0.09, -0.07]) parts.push(new THREE.TorusGeometry(0.052, 0.009, 5, 14, Math.PI).rotateX(-Math.PI / 2).rotateZ(Math.PI / 2).translate(0, y, -0.02));
  return mergeGeometries(parts.map((g) => { g.deleteAttribute('uv'); return g; }));
}

export class Kite {
  constructor(scene) {
    this.group = new THREE.Group();
    this.uniforms = { ...look.shared, uMap: { value: paint() }, uLight: { value: new THREE.Vector3(0.62, 0.54, 0.44) }, uOn: { value: 1 }, uFlash: { value: 0 } };
    this.front = new THREE.Mesh(face(), new THREE.ShaderMaterial({
      uniforms: this.uniforms, side: THREE.DoubleSide,
      vertexShader: 'varying vec3 vN, vWorld; varying vec2 vUv2; void main() { vUv2 = uv; vN = mat3(modelMatrix) * normal; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: /* glsl */`
        uniform sampler2D uMap, uNoise; uniform vec3 uLight; uniform float uOn, uFlash; varying vec3 vN, vWorld; varying vec2 vUv2;
        ${look.FINISH}
        ${look.AROUND}
        void main() {
          vec3 n = normalize(vN), view = normalize(cameraPosition - vWorld);
          bool inside = !gl_FrontFacing;
          if (inside) n = -n;
          float grit = texture2D(uNoise, vUv2 * vec2(1.3, 2.0)).r * 0.6 + texture2D(uNoise, vUv2 * vec2(5.0, 7.5)).g * 0.4;
          vec3 c = texture2D(uMap, vUv2).rgb;
          float gold = smoothstep(0.12, 0.3, c.r - c.b);
          // Riper gjennom emaljen, helt ned til stålet.
          float cut_ = smoothstep(0.035, 0.0, abs(texture2D(uNoise, vec2(vUv2.x * 0.7 + vUv2.y * 0.9, vUv2.y * 0.12)).r - 0.5)) * smoothstep(0.52, 0.66, grit);
          c = mix(c, vec3(0.42, 0.42, 0.40), cut_);
          float shine = max(gold, cut_);
          if (inside) { c = mix(vec3(0.17, 0.09, 0.05), vec3(0.32, 0.19, 0.10), texture2D(uNoise, vec2(vUv2.x * 6.0, vUv2.y * 0.6)).r); shine = 0.0; }
          float top = 0.72 + 0.35 * n.y;
          vec3 r = reflect(-view, n);
          float spark = pow(max(dot(r, normalize(vec3(0.2, 1.0, 0.15))), 0.0), 40.0);
          float rim = pow(1.0 - max(dot(n, view), 0.0), 4.0);
          vec3 o = c * uLight * 1.7 * top * (0.65 + 0.7 * grit) * (1.0 - 0.45 * shine);
          if (!inside) o += around(r, mix(0.22, 0.45, grit)) * mix(vec3(0.10 + 0.5 * rim), c, shine) * (0.5 + 0.5 * shine) + uLight * spark * (0.4 + 0.6 * shine);
          o *= mix(0.35, 1.0, uOn);
          o += (inside ? vec3(0.0) : vec3(1.0, 0.72, 0.28) * gold) * (0.10 * uOn + 1.6 * uFlash);
          gl_FragColor = vec4(finish(o), 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    this.trim = new THREE.Mesh(metal(), look.prop('#c9963c', { light: [0.66, 0.56, 0.44], shine: 0.95 }));
    this.group.add(this.front, this.trim);
    this.group.visible = false;
    scene.add(this.group);
    this.middle = new THREE.Vector3();
    this.reset();
  }

  reset() { this.left = HOLDS; this.idle = this.tired = this.raised = 0; this.owned = false; this.age = 0; }

  // hand er venstre hånd i brillene. På skjermen er den tom, og up_ er om knappen holdes inne.
  update(delta, hand, camera, up_, big = 1) {
    const { group, uniforms } = this;
    this.idle += delta;
    this.tired = Math.max(0, this.tired - delta);
    if (this.idle > EACH && this.left < HOLDS) { this.left++; this.idle = 0; }
    uniforms.uFlash.value *= Math.exp(-7 * delta);
    uniforms.uOn.value += ((this.tired > 0 ? 0 : 1) - uniforms.uOn.value) * Math.min(1, 5 * delta);
    group.visible = this.owned && Boolean(hand || !this.worn);
    if (!group.visible) { this.age = 0; return; }
    this.age += delta;
    const kick = uniforms.uFlash.value * 0.06;
    if (hand) {
      // Det sitter utenpå underarmen, så det vender fram når du holder armen på tvers foran deg.
      up.copy(hand.up ?? THREE.Object3D.DEFAULT_UP);
      out.crossVectors(up, hand.direction).normalize();
      up.crossVectors(hand.direction, out).normalize();
      side.crossVectors(up, out);
      group.position.copy(hand.position).addScaledVector(hand.direction, -0.10).addScaledVector(out, 0.075 - kick);
      group.quaternion.setFromRotationMatrix(basis.makeBasis(side, up, out));
      this.raised = 1;
    } else {
      this.raised += ((up_ ? 1 : 0) - this.raised) * (1 - Math.exp(-14 * delta));
      const r = this.raised;
      group.position.set(-0.66 + 0.52 * r, -0.62 + 0.48 * r, -0.66 + 0.08 * r + kick).applyMatrix4(camera.matrixWorld);
      camera.getWorldQuaternion(group.quaternion);
      group.quaternion.multiply(turn.setFromAxisAngle(a.set(0, 1, 0), Math.PI + 0.75 * (1 - r) + 0.15)).multiply(turn.setFromAxisAngle(a.set(0, 0, 1), 0.35 * (1 - r)));
    }
    if (this.age < SHOWN) this.show(camera, big);
    group.scale.setScalar(hand ? big : big * (1 - 0.28 * this.raised)); // på skjermen skal du se forbi det
    group.updateMatrixWorld(true);
    this.middle.set(0, 0.02, 0.01).applyMatrix4(group.matrixWorld);
    out.set(0, 0, 1).applyQuaternion(group.quaternion);
    this.facing = (this.facing ?? new THREE.Vector3()).copy(out);
  }

  // Snur seg rolig foran deg så du ser apen, og flyr så til armen.
  show(camera, big) {
    const { group, age } = this;
    if (!camera) return;
    const go = THREE.MathUtils.smoothstep(age, SHOWN - 0.8, SHOWN);
    a.set(-0.16, -0.10, -0.85 * big).applyMatrix4(camera.matrixWorld);
    camera.getWorldQuaternion(turn).multiply(new THREE.Quaternion().setFromAxisAngle(b.set(0, 1, 0), 0.55 * Math.sin(age * 1.6)));
    group.position.lerpVectors(a, group.position.clone(), go);
    group.quaternion.copy(turn.slerp(group.quaternion, go));
  }

  get ready() { return this.owned && this.group.visible && this.tired <= 0 && this.raised > 0.6; }

  // Er skjoldet mellom deg og dette stedet?
  meets(from, head) {
    if (!this.ready) return false;
    b.set(from.x - head.x, 0, from.z - head.z).normalize();
    if (this.facing.x * b.x + this.facing.z * b.z < FACES) return false;
    c.copy(this.middle).sub(head);
    const ahead = c.x * b.x + c.z * b.z;
    return ahead > 0.08 && Math.hypot(c.x - b.x * ahead, c.z - b.z * ahead) < COVER && c.y > -0.62 && c.y < 0.35;
  }

  // Treffer kulen skjoldet på veien fra a til b?
  stops(was, at, passes, size) { return this.ready && passes(was, at, this.middle) < CATCH + size; }

  // Tok støyten. Svarer ja når armen må hvile.
  spend() {
    this.uniforms.uFlash.value = 1;
    this.idle = 0;
    this.left--;
    if (this.left > 0) return false;
    this.left = HOLDS;
    this.tired = TIRED;
    return true;
  }
}
