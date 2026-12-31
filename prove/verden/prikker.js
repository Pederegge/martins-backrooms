// Støv, gnister og ildfluer er prikker som måles i punkter på skjermen. Når bildet blir skarpere, er det flere punkter, og da må prikkene følge med for å se like store ut.
// Tallene i shaderne er for ett punkt per punkt på siden. Alle ShaderMaterial med gl_PointSize får dette av seg selv, så nye prikker trenger ingenting.
import * as THREE from 'three';

let renderer = null;
// I brillene og på mobil er størrelsen slik den alltid har vært. Små bilder ved siden av, som speil, har sin egen størrelse.
const wide = matchMedia('(pointer: fine)').matches && !/OculusBrowser|Quest|Android/.test(navigator.userAgent);
export const dots = () => (!wide || !renderer || renderer.xr.isPresenting || renderer.getRenderTarget() ? 1 : Math.max(1, renderer.getPixelRatio()));
const uDots = { get value() { return dots(); } };

export function follow(its) {
  renderer = its;
  THREE.ShaderMaterial.prototype.onBeforeCompile = function swell(shader) {
    if (!/gl_PointSize\s*=/.test(shader.vertexShader)) return;
    shader.uniforms.uDots = uDots;
    shader.vertexShader = `uniform float uDots;\n${shader.vertexShader.replace(/gl_PointSize\s*=\s*([^;]+);/g, 'gl_PointSize = uDots * ($1);')}`;
  };
}
