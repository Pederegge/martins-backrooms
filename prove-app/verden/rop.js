// «RUN!» over hodet på den som roper. Det samme ropet i starten av spillet og i arenaen, så du kjenner det igjen.
import * as THREE from 'three';

export class Shout {
  // Henges i parent, high meter over det.
  constructor(parent, high, size = 1) {
    const canvas = Object.assign(document.createElement('canvas'), { width: 256, height: 96 });
    const pen = canvas.getContext('2d');
    pen.font = '900 76px ui-rounded, system-ui, sans-serif';
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.lineWidth = 12;
    pen.strokeStyle = '#0b1512';
    pen.strokeText('RUN!', 128, 50);
    pen.fillStyle = '#ffe27a';
    pen.fillText('RUN!', 128, 50);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    this.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, depthTest: false }));
    this.sprite.scale.set(1.1 * size, 0.41 * size, 1);
    this.sprite.renderOrder = 6;
    this.sprite.position.set(0, high, 0);
    parent.add(this.sprite);
  }

  dispose() {
    this.sprite.removeFromParent();
    this.sprite.material.map.dispose();
    this.sprite.material.dispose();
  }
}
