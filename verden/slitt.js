// Slitt treverk og rustet metall til løse ting av bokser og sylindre, med ekte bilder i stedet for bare flekker.
// Bildet legges rett på etter hvilken vei flaten vender, så formene trenger ikke egne koordinater.
import * as THREE from 'three';
import * as look from './flater.js';
import { picture } from './ruinlys.js';

const maps = {};
function map(name) {
  if (!maps[name]) {
    maps[name] = { value: null };
    picture(name, { along: 4 }).then((image) => { maps[name].value = image; }, () => { delete maps[name]; });
  }
  return maps[name];
}

function make(name, colour, light, defines, extra) {
  return new THREE.ShaderMaterial({
    uniforms: { ...look.shared, uMap: map(name), uColour: { value: new THREE.Color(colour) }, uLight: { value: new THREE.Vector3(...light) }, ...extra },
    defines,
    vertexShader: /* glsl */`
      varying vec3 vTurned, vWorld, vAt, vOwn;
      void main() {
        vAt = position; vOwn = normal;
        vTurned = mat3(modelMatrix) * normal;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uMap; uniform vec3 uColour, uLight; uniform vec4 uPlace; uniform float uRust;
      varying vec3 vTurned, vWorld, vAt, vOwn;
      ${look.FINISH}
      ${look.AROUND}
      void main() {
        vec3 n = normalize(vTurned), view = normalize(cameraPosition - vWorld);
        if (dot(n, view) < 0.0) n = -n;
        float top = 0.725 + 0.275 * n.y;
        float rim = pow(1.0 - max(dot(n, view), 0.0), 3.0);
        float spark = pow(max(dot(reflect(-view, n), normalize(vec3(0.2, 1.0, 0.1))), 0.0), 24.0);
        vec3 side = abs(vOwn);
        #ifdef WOOD
          #ifdef UPRIGHT
            vec2 at = vec2(side.x > side.z ? vAt.z : vAt.x, vAt.y);
          #else
            vec2 at = side.y > 0.6 ? vAt.xz : side.x > side.z ? vAt.yz : vAt.yx;
          #endif
          vec3 image = texture2D(uMap, at * uPlace.xy + uPlace.zw).rgb;
          vec3 c = image * uColour * uLight * top * 2.6 + uLight * (0.06 * rim + 0.1 * spark * image.r);
        #else
          vec2 at = side.y > 0.6 ? vAt.xz : side.x > side.z ? vAt.zy : vAt.xy;
          vec3 image = texture2D(uMap, at * uPlace.xy + uPlace.zw).rgb;
          float grey = dot(image, vec3(0.3, 0.5, 0.2));
          float rust = smoothstep(0.03, 0.1, image.r - image.b) * uRust; // der malingen er borte
          vec3 c = mix(uColour * (0.55 + 1.1 * grey), image * 1.7, rust) * uLight * top;
          c += uLight * (0.3 * rim + spark) * 0.5 * (1.0 - rust);
          c += around(reflect(-view, n), 0.35 + 0.45 * rust) * mix(uColour, vec3(1.0), rim) * 0.7 * (1.0 - 0.85 * rust) * (0.3 + grey);
        #endif
        c = mix(c, uFogColour * uLight * 0.6, fogAmount(distance(vWorld, cameraPosition)));
        gl_FragColor = vec4(finish(c, vWorld, uLight), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

// Bord med årene på langs. upright er en stokk langs y. board er bredden på ett bord i meter, og low er der det første begynner.
export function wood(colour, light, { board = 0.09, low = 0, upright = false } = {}) {
  return make('hus-gulv', colour, light, { WOOD: '', ...(upright && { UPRIGHT: '' }) }, { uPlace: { value: new THREE.Vector4(0.125 / board, 0.9, -low * 0.125 / board, 0.3) }, uRust: { value: 0 } });
}

// Malt eller blankt metall. rust er hvor mye som er rustet, fra 0 til 1, og size er hvor mange meter bildet dekker.
export function metal(colour, light, { rust = 0.8, size = 1.1, shift = [0.1, 0.35] } = {}) {
  return make('by-rust', colour, light, {}, { uPlace: { value: new THREE.Vector4(1 / size, 1 / size, ...shift) }, uRust: { value: rust } });
}
