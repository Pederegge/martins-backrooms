// Logoen til spillet, brukt i introen og rulleteksten. Den levende utgaven er i tittel.js.
import * as THREE from 'three';

const FILE = new URL('./bilder/logo-3.webp', import.meta.url).href;
export const LOGO = 948 / 1080; // bredde delt på høyde

export const logoImage = () => new THREE.ImageLoader().loadAsync(FILE);

export function logoTexture() {
  const map = new THREE.TextureLoader().load(FILE);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
