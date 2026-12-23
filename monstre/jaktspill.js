// Spillet med et monster som jager deg, og en egen kropp. Bygger på Game i verden/spill.js.
import * as THREE from 'three';
import { Game } from '../verden/spill.js';
import { Light } from '../verden/lys.js';
import { Figure, loadFigure } from './figur.js';
import { CHOICES, Hunter } from './jeger.js';
import { PlayerBody } from './kropp.js';
import { Voice } from './stemme.js';

const MONSTER = './figurer/monster.glb';
const PLAYER = './figurer/spiller.glb';
const STRIDE = { Gå: 1.5, Løp: 3.6 }; // farten bevegelsene er laget for

// Jumpscaren, i sekunder. Bildet blir mørkt én gang og lyst én gang, så det blir aldri blinking.
const RUSH = 0.25;      // monsteret er helt oppe i ansiktet ditt
const DARKEN = 1.15;    // det begynner å bli mørkt
const DARK = 1.75;      // helt svart
const BACK = 3.2;       // du står på start igjen
const LIT = 4.1;        // lyset er tilbake
const CLOSE = 0.85;     // så langt fra øynene står det når det angriper

const smooth = THREE.MathUtils.smoothstep;
const v = new THREE.Vector3();

// Mørket som lukker seg rundt synsfeltet, og teksten etterpå. Sitter fast foran øynene.
function makeCurtain() {
  const curtain = new THREE.Mesh(new THREE.SphereGeometry(0.4, 24, 16), new THREE.ShaderMaterial({
    uniforms: { uShut: { value: 0 } },
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform float uShut; varying vec3 vDir;
      void main() {
        float edge = 1.0 - (normalize(vDir).z * -0.5 + 0.5); // 0 rett fram, 1 bak
        float dark = smoothstep(0.0, 0.35, edge * 0.7 + uShut * 1.4 - 0.7);
        dark = max(dark, smoothstep(0.75, 1.0, uShut));
        gl_FragColor = vec4(vec3(0.12, 0.0, 0.0) * (1.0 - uShut), dark * min(1.0, uShut * 4.0));
      }`,
    side: THREE.BackSide, transparent: true, depthTest: false, depthWrite: false,
  }));
  curtain.renderOrder = 1000;
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const pen = canvas.getContext('2d');
  pen.font = '700 130px ui-rounded, system-ui, sans-serif';
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.fillStyle = '#c9b98a';
  pen.fillText('Den tok deg', 512, 128);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const text = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.25), new THREE.MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false }));
  text.position.z = -1.5;
  text.renderOrder = 1001;
  curtain.visible = text.visible = false;
  return { curtain, text };
}

export class HuntGame extends Game {
  constructor(container) {
    super(container);
    Object.assign(this, makeCurtain());
    this.camera.add(this.curtain, this.text);
    this.scare = null;
    this.onState = () => {};
  }

  async open(bane) {
    const [monster, player] = await Promise.all([loadFigure(MONSTER), loadFigure(PLAYER)]);
    await super.open(bane);
    const light = new Light(bane);
    this.hunter = new Hunter(bane, CHOICES);
    this.monster = new Figure(monster, light);
    this.me = new PlayerBody(player, light);
    this.voice = new Voice(this.context, bane, this.sound.master);
    this.scene.add(this.monster.root, this.me.root);
    const start = bane.start();
    this.restart((start.x + 0.5) * 2, (start.y + 0.5) * 2);
  }

  close() {
    this.endScare();
    this.voice?.stop();
    this.monster?.dispose();
    this.me?.dispose();
    this.voice = this.monster = this.me = this.hunter = null;
    super.close();
  }

  place(start) {
    super.place(start);
    this.me?.reset();
  }

  // Monsteret gjemmer seg langt unna, og du får litt fred.
  restart(x, z) {
    this.monster.root.visible = this.hunter.hide(x, z);
    this.foot = 0;
    this.onState(this.hunter.state);
  }

  // Trygg-knappen stopper alt med en gang, også midt i jumpscaren.
  setSafe(on) {
    super.setSafe(on);
    if (!this.hunter) return;
    this.endScare();
    if (on) {
      this.hunter.state = 'borte';
      this.monster.root.visible = false;
      this.onState('trygg');
    } else this.restart(this.head.x, this.head.z);
  }

  endScare() {
    if (!this.scare) return;
    this.scare = null;
    this.voice?.hush();
    this.curtain.visible = this.text.visible = false;
    this.monster.uniforms.uFront.value = 0;
  }

  startScare() {
    if (this.scare || this.safe || !this.hunter) return;
    const from = this.monster.root.position.clone();
    const flat = v.copy(this.forward).setY(0);
    if (flat.lengthSq() < 0.05) flat.set(from.x - this.head.x, 0, from.z - this.head.z);
    // På skjermen snus blikket mot monsteret. I VR snur vi aldri hodet for deg. Da kommer monsteret dit du ser.
    if (!this.inVR) flat.set(from.x - this.head.x, 0, from.z - this.head.z);
    if (flat.lengthSq() < 0.001) flat.set(0, 0, 1);
    flat.normalize();
    this.scare = { time: 0, from, dir: flat.clone(), yaw: this.camera.rotation.y, pitch: this.camera.rotation.x, moved: false };
    // Under angrepet tegnes monsteret foran veggene, så det aldri forsvinner inn i en vegg du står inntil.
    this.monster.uniforms.uFront.value = 1;
    this.monster.root.visible = true;
    this.monster.play('Angrep', { once: true, fade: 0.1 });
    this.voice.scream();
    this.onState('jumpscare');
  }

  step(delta) {
    const scare = this.scare;
    if (!scare) super.step(delta);
    else {
      // Du kan ikke gå mens det skjer, men knappene leses fortsatt, så trygg-knappen virker.
      const position = this.body.position.clone();
      const turn = this.body.rotation.y;
      const { low } = this;
      super.step(delta);
      this.low = low;
      this.body.position.copy(position);
      this.body.rotation.y = turn;
      this.body.updateMatrixWorld(true);
      this.head.setFromMatrixPosition(this.camera.matrixWorld);
    }
    if (!this.hunter) return;
    if (this.scare) this.playScare(delta);
    else this.hunt(delta);
    this.me.update(delta, { head: this.head, forward: this.forward, floor: this.low, inVR: this.inVR, hands: this.inVR ? this.hands() : {} });
    this.voice.update(this.monster.root.position, this.head, {
      present: this.monster.root.visible && !(this.scare?.time > DARKEN), chasing: this.hunter.state === 'jager',
    });
  }

  hunt(delta) {
    if (!this.monster.root.visible) return;
    const { hunter } = this;
    const before = hunter.state;
    const running = this.inVR ? Boolean(this.sprint) : this.me.speed > 2.7;
    const caught = hunter.update(delta, { x: this.head.x, z: this.head.z, running });
    if (hunter.state !== before) this.onState(hunter.state);
    this.monster.root.position.set(hunter.x, hunter.y, hunter.z);
    this.monster.root.rotation.y = hunter.turn;
    if (hunter.speed < 0.2) this.monster.play('Stå');
    else {
      const name = hunter.state === 'jager' ? 'Løp' : 'Gå';
      this.monster.play(name, { speed: hunter.speed / STRIDE[name] });
      // Ett tramp hver gang en fot treffer gulvet: to ganger per runde i bevegelsen.
      const action = this.monster.now;
      const foot = Math.floor((action.time / action.getClip().duration) * 2);
      if (foot !== this.foot) this.voice.once('tramp', name === 'Løp' ? 0.9 : 0.5);
      this.foot = foot;
    }
    this.monster.update(delta, this.head);
    if (caught) this.startScare();
  }

  playScare(delta) {
    const s = this.scare;
    s.time += delta;
    const t = s.time;
    if (t < BACK) {
      const root = this.monster.root;
      const near = smooth(t, 0, RUSH);
      v.copy(this.head).addScaledVector(s.dir, CLOSE);
      root.position.set(THREE.MathUtils.lerp(s.from.x, v.x, near), root.position.y, THREE.MathUtils.lerp(s.from.z, v.z, near));
      root.rotation.y = Math.atan2(-s.dir.x, -s.dir.z);
      this.monster.update(delta, this.head);
      // Uansett hvor høy du er, kommer ansiktet rett foran øynene dine.
      const face = this.monster.bones.Hode;
      if (face) {
        root.updateWorldMatrix(true, true);
        face.getWorldPosition(v);
        root.position.y += (this.head.y - 0.1 - v.y) * smooth(t, 0.1, 0.5);
      }
      if (!this.inVR) {
        const want = Math.atan2(-s.dir.x, -s.dir.z);
        const off = Math.atan2(Math.sin(want - s.yaw), Math.cos(want - s.yaw));
        this.camera.rotation.y = s.yaw + off * near;
        this.camera.rotation.x = s.pitch * (1 - near);
      }
    } else if (!s.moved) {
      s.moved = true;
      this.place(this.bane.start());
      this.low = this.bane.waterAt(this.bane.start().x, this.bane.start().y) ? -0.38 : 0;
      this.body.updateMatrixWorld(true);
      this.head.setFromMatrixPosition(this.camera.matrixWorld);
      this.monster.root.visible = false;
    }
    const shut = t < BACK ? smooth(t, DARKEN, DARK) : 1 - smooth(t, BACK, LIT);
    this.curtain.visible = shut > 0;
    this.curtain.material.uniforms.uShut.value = shut;
    this.text.visible = t > DARK && t < BACK;
    this.text.material.opacity = smooth(t, DARK, DARK + 0.4) * (1 - smooth(t, BACK - 0.3, BACK));
    if (t >= LIT) {
      this.endScare();
      this.restart(this.head.x, this.head.z);
    }
  }

  // Hvor kontrollerne er akkurat nå, og hvilken vei de peker.
  hands() {
    const out = {};
    const { xr } = this.renderer;
    const frame = xr.getFrame();
    const space = xr.getReferenceSpace();
    if (!frame || !space) return out;
    for (const source of xr.getSession().inputSources) {
      if (!source.gripSpace || source.handedness === 'none') continue;
      const grip = frame.getPose(source.gripSpace, space);
      const ray = frame.getPose(source.targetRaySpace, space);
      if (!grip || !ray) continue;
      const p = grip.transform.position;
      const o = ray.transform.orientation;
      out[source.handedness === 'left' ? 'L' : 'R'] = {
        position: new THREE.Vector3(p.x, p.y, p.z).applyMatrix4(this.body.matrixWorld),
        direction: new THREE.Vector3(0, 0, -1).applyQuaternion(new THREE.Quaternion(o.x, o.y, o.z, o.w)).transformDirection(this.body.matrixWorld),
      };
    }
    return out;
  }
}
