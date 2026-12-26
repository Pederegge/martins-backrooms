// Rulleteksten på vei hjem. Navnene henger ute i verdensrommet mellom steinene, og du flyr forbi dem.
import * as THREE from 'three';
import { canvasTexture } from './kosmos.js';
import { LOGO, logoImage } from './logo.js';

const LOGO_WIDE = 560;    // i bildepunkter
const HIGH = 2560;        // høyden på bildet alle skiltene tegnes i
// Hvert skilt, som linjer med tekst og størrelse. Lisensene (CC BY) krever at de som tok opp apene og fiolinistene, er nevnt.
const SIGNS = [
  null, // logoen
  [['Ideas, maps and monsters', 44], ['Martin', 104]],
  [['Made together with', 44], ['Dad', 104]],
  [['Code, pictures and sound', 44], ['Claude', 104]],
  [['Playtesters', 44], ['Jonas Bidva and', 80], ['Lukas Bidva', 80]],
  [['Wild ape recordings (changed)', 44], ['Schel et al. 2013', 64], ['PLoS ONE, CC BY 4.0', 48]],
  [['Violin', 44], ['John Garner, MinJi Kim', 58], ['Ko Donghwi (Team DR)', 58], ['Bach Violin Dataset, CC BY 3.0, edited', 44]],
];
const PIXEL = 1 / 29;     // meter per bildepunkt
const FAR = 190;          // så langt framme dukker de opp
const EVERY = 2.3;        // sekunder mellom dem
const SET = 55;           // nærmere enn dette henger de stille. Før det følger de kursen din, så du alltid flyr forbi dem
const ROOM = 7;           // så mange meter over deg går kanten av skiltet, så vennene på dashbordet ikke står foran
const LEAN = 0.3;          // annethvert skilt er litt til venstre, og annethvert litt til høyre, i bredder
export const LONG = (SIGNS.length + 1) * EVERY + 4; // sekunder til det siste er bak deg

const [at, side, up] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
const turned = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);

export class Credits {
  // flight er flyturen, se flytur.js. Skiltene står i det samme rommet som steinene. home er hvor mange av de fire som kommer hjem, med deg.
  constructor(flight, home = 4) {
    this.flight = flight;
    this.time = 0;
    this.next = 0;
    const { pen, map } = canvasTexture(1024, HIGH);
    this.map = map;
    map.anisotropy = 8;
    this.material = new THREE.ShaderMaterial({
      uniforms: { uMap: { value: map } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: 'varying vec2 vUv; varying float vFar; void main() { vUv = uv; vec4 v = modelViewMatrix * vec4(position, 1.0); vFar = length(v.xyz); gl_Position = projectionMatrix * v; }',
      fragmentShader: `uniform sampler2D uMap; varying vec2 vUv; varying float vFar;
        void main() {
          vec4 t = texture2D(uMap, vUv);
          gl_FragColor = vec4(t.rgb, t.a * smoothstep(${FAR.toFixed(1)}, ${(FAR * 0.72).toFixed(1)}, vFar) * smoothstep(3.0, 11.0, vFar));
          #include <colorspace_fragment>
        }`,
    });
    pen.textAlign = 'center';
    pen.lineJoin = 'round';
    let y = 0;
    const last = home === 4 ? [['Nobody', 92], ['gets left.', 92]] : [[home > 1 ? `${home} of 4` : 'Only you', 104], ['came home.', 72]];
    this.signs = [...SIGNS, last].map((lines, i) => {
      const top = y;
      let wide = LOGO_WIDE;
      if (lines) {
        wide = 0;
        y += 12;
        for (const [text, size] of lines) {
          y += size * 1.05;
          pen.font = `800 ${size}px system-ui, sans-serif`;
          Object.assign(pen, { fillStyle: '#ffe39a', strokeStyle: 'rgba(10, 12, 16, 0.8)', lineWidth: 5 + size * 0.1 });
          pen.strokeText(text, 512, y);
          pen.fillText(text, 512, y);
          wide = Math.max(wide, pen.measureText(text).width + 24);
          y += size * 0.25;
        }
        y += 12;
      } else {
        const high = LOGO_WIDE / LOGO;
        y += high + 24;
        logoImage().then((logo) => { pen.drawImage(logo, 512 - LOGO_WIDE / 2, top + 12, LOGO_WIDE, high); map.needsUpdate = true; }, () => {});
      }
      const g = new THREE.PlaneGeometry(wide * PIXEL, (y - top) * PIXEL);
      const { uv } = g.attributes;
      for (let k = 0; k < 4; k++) uv.setXY(k, 0.5 + (uv.getX(k) - 0.5) * (wide / 1024), 1 - (y - uv.getY(k) * (y - top)) / HIGH);
      const mesh = new THREE.Mesh(g, this.material);
      mesh.renderOrder = 5;
      mesh.frustumCulled = false;
      mesh.visible = false;
      flight.field.add(mesh);
      const x = i ? (i % 2 ? -1 : 1) : 0;
      return { mesh, x, out: [x * wide * PIXEL * LEAN, (y - top) * PIXEL / 2 + ROOM], set: false };
    });
  }

  // Er det noe å lese framme akkurat nå?
  get showing() { return this.signs.some((s) => s.mesh.visible); }

  update(delta) {
    const { flight, signs } = this;
    this.time += delta;
    if (this.next < signs.length && this.time > this.next * EVERY) {
      const s = signs[this.next++];
      s.far = FAR;
      s.mesh.visible = true;
      this.hang(s, 1);
    }
    for (const s of signs) {
      if (!s.mesh.visible) continue;
      if (!s.set) {
        s.far -= flight.speed * delta;
        this.hang(s, 1 - Math.exp(-delta * 5));
        s.set = s.far < SET;
      } else if (at.subVectors(s.mesh.position, flight.at).dot(flight.way) < -12) s.mesh.visible = false;
    }
  }

  // Så langt foran deg, og til siden for kursen.
  hang({ mesh, x, far, out }, much) {
    const { flight } = this;
    side.set(1, 0, 0).applyQuaternion(flight.quaternion);
    up.crossVectors(side, flight.way);
    at.copy(flight.at).addScaledVector(flight.way, far).addScaledVector(side, out[0]).addScaledVector(up, out[1]);
    // Avstanden er alltid riktig, og bare retningen henger litt etter når du svinger.
    mesh.position.lerp(at, much);
    turned.copy(flight.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(UP, -0.2 * x)); // litt vendt mot deg
    mesh.quaternion.slerp(turned, much);
  }

  dispose() {
    for (const { mesh } of this.signs) { mesh.removeFromParent(); mesh.geometry.dispose(); }
    this.material.dispose();
    this.map.dispose();
  }
}
