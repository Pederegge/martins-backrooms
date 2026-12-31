// Draktene og hendene du kan kjøpe i butikken. De males rett på apen i skyggeleggeren, så de koster ingen ekstra tegnekall.
// Alt måles på figuren slik den står i Blender: x er ut mot venstre hånd, y er opp og z er fram. Armene henger da ned langs sidene.
// uDye er fargen på pelsen, der w er om den er farget, og uMark er mønsteret og ansiktsmalingen, i samme rekkefølge som i verden/stil.js.
// uDress sier hva apen har på seg: x er drakten og y er hendene, der 0 er ingenting. Det som stikker ut, som froskeøynene, er i verden/pynt-paa.js.
export const SUITS = ['', 'frosk', 'skjelett', 'ninja', 'romfarer', 'gull', 'galakse', 'pirat', 'godteri', 'robot'];
export const HANDS = ['', 'votter', 'regnbue', 'is', 'lava', 'gull', 'galakse'];

const PAINT = /* glsl */`
  uniform vec2 uDress, uMark; uniform vec4 uDye; uniform float uTime;
  vec3 dressGlow = vec3(0.0);
  float dressGold = 0.0, dressSteel = 0.0;
  float edge_(float d) { float w = fwidth(d) + 0.0008; return smoothstep(w, -w, d); }              // 1 innenfor, 0 utenfor
  float line_(vec2 p, vec2 a, vec2 b, float r) { vec2 k = b - a; return length(p - a - k * clamp(dot(p - a, k) / dot(k, k), 0.0, 1.0)) - r; }
  float oval_(vec2 p, vec2 r) { return (length(p / r) - 1.0) * min(r.x, r.y); }
  float box_(vec2 p, vec2 r) { vec2 d = abs(p) - r; return max(d.x, d.y); }
  vec3 hue_(float h) { return clamp(abs(fract(h + vec3(0.0, 0.667, 0.333)) * 6.0 - 3.0) - 1.0, 0.0, 1.0); }

  // Tåke og stjerner som driver sakte forbi, som om apen var et vindu ut i rommet.
  vec3 space_(vec3 p, out vec3 shine) {
    vec2 q = vec2(p.x + 0.7 * p.z, p.y);
    float a = texture2D(uNoise, q * 0.9 + vec2(uTime * 0.008, 0.0)).r, b = texture2D(uNoise, q * 1.7 - vec2(0.0, uTime * 0.011) + a * 0.25).r;
    float arm = smoothstep(0.44, 0.8, a * 0.55 + b * 0.55);
    vec3 cloud = mix(vec3(0.03, 0.02, 0.16), mix(vec3(0.42, 0.05, 0.5), vec3(0.03, 0.34, 0.66), smoothstep(0.4, 0.62, b)), arm);
    float star = 0.0;
    for (int i = 0; i < 2; i++) {
      vec2 g = q * (i == 0 ? 17.0 : 31.0) + float(i) * 7.3, id = floor(g);
      vec2 r = fract(sin(vec2(dot(id, vec2(12.9, 78.2)), dot(id, vec2(39.3, 11.1)))) * 4375.8);
      vec2 d = abs(fract(g) - 0.25 - 0.5 * r);
      float twinkle = 0.55 + 0.45 * sin(uTime * (1.5 + 2.0 * r.x) + r.y * 40.0);
      star += step(0.62, r.x) * twinkle * (smoothstep(0.1, 0.02, length(d)) + 0.6 * smoothstep(0.03, 0.0, min(d.x, d.y)) * smoothstep(0.24, 0.05, max(d.x, d.y)));
    }
    shine = cloud * 0.35 * arm + vec3(0.95, 0.95, 1.0) * star;
    return cloud;
  }

  vec3 suit_(vec3 c, vec3 p, float head, float arm, float tail) {
    float x = abs(p.x), front = step(0.0, p.z);
    float face = edge_(oval_(p.xy - vec2(0.0, 0.715), vec2(0.168, 0.128))) * smoothstep(0.05, 0.1, p.z) * head;  // hullet i hetta
    float body = (1.0 - head) * (1.0 - arm) * (1.0 - tail);
    if (uDress.x < 1.5) {                                        // frosk
      vec3 green = vec3(0.075, 0.42, 0.06);
      vec2 g = vec2(p.x * 9.0 + p.z * 5.0, p.y * 9.0 - p.z * 3.0), id = floor(g);
      vec2 r = fract(sin(vec2(dot(id, vec2(12.9, 78.2)), dot(id, vec2(39.3, 11.1)))) * 4375.8);
      float spot = edge_((length(fract(g) - 0.3 - 0.4 * r) - 0.12 - 0.13 * r.y) * 0.1) * step(0.45, r.x);
      vec3 to = mix(green, vec3(0.035, 0.24, 0.035), spot * (1.0 - front * head));
      to = mix(to, vec3(0.75, 0.82, 0.28), body * front * edge_(oval_(p.xy - vec2(0.0, 0.29), vec2(0.105, 0.19))));
      if (p.y < 0.035) to = mix(to, vec3(0.8, 0.36, 0.03), max(arm, body) * step(p.y, 0.0 + 0.035 * arm));       // tærne og fingrene
      return mix(to, c, face);
    }
    if (uDress.x < 2.5) {                                        // skjelett
      vec3 black = vec3(0.012, 0.011, 0.02), bone = vec3(0.86, 0.84, 0.72);
      float d = 1.0;
      if (arm > 0.5) {
        vec2 q = vec2(x, p.y);
        d = min(line_(q, vec2(0.172, 0.455), vec2(0.262, 0.286), 0.016), min(line_(q, vec2(0.272, 0.232), vec2(0.356, 0.04), 0.011), line_(q, vec2(0.297, 0.236), vec2(0.374, 0.05), 0.007)));
        d = min(d, min(length(q - vec2(0.268, 0.268)) - 0.024, min(length(q - vec2(0.167, 0.466)) - 0.026, length(q - vec2(0.362, 0.034)) - 0.02)));
        if (p.y < 0.02) d = max(abs(fract(p.z * 34.0 + 0.5) - 0.5) / 34.0 - 0.0085, min(abs(p.y + 0.066) , abs(p.y + 0.108)) < 0.005 ? 0.01 : -0.01);   // fingrene
      } else if (body > 0.5) {
        float up = p.y + 1.1 * x * x * (front > 0.5 ? 1.0 : -0.4);
        float ribs = max(abs(fract(up * 17.0) - 0.5) / 17.0 - 0.0125, max(x - 0.125 + 0.35 * max(0.0, 0.34 - p.y), max(0.262 - p.y, p.y - 0.49)));
        float spine = max(x - 0.016 - 0.006 * step(0.4, fract(p.y * 30.0)), max(0.1 - p.y, p.y - 0.5));
        float hips = max(abs(oval_(vec2(x - 0.052, p.y - 0.13), vec2(0.05, 0.04))) - 0.012, -1.0);
        d = min(ribs, min(spine, hips));
        if (x > 0.09 && p.y < 0.24) d = min(max(abs(length(vec2(x - 0.13, p.y - 0.16)) - 0.03) - 0.014, -1.0), max(abs(fract(x * 42.0) - 0.5) / 42.0 - 0.0065, max(p.y - 0.05, -0.02)));
      } else if (tail > 0.5) d = abs(fract(p.y * 21.0) - 0.5) / 21.0 - 0.015;
      vec3 to = mix(black, bone, edge_(d));
      dressGlow = bone * edge_(d) * 0.05 * (1.0 - head);
      if (head > 0.5) {
        // Hodeskallen: hvit foran, med svarte hull rundt øynene, nesehull og tenner.
        float skull = edge_(min(oval_(p.xy - vec2(0.0, 0.79), vec2(0.176, 0.155)), box_(p.xy - vec2(0.0, 0.665), vec2(0.096, 0.052)) - 0.024)) * smoothstep(0.03, 0.07, p.z);
        float holes = min(oval_(vec2(x - 0.083, p.y - 0.747), vec2(0.068, 0.076)), oval_(vec2(x - 0.012, p.y - 0.69), vec2(0.011, 0.02)));
        float teeth = max(max(abs(p.y - 0.638) - 0.021, x - 0.082), min(abs(p.y - 0.638) - 0.003, abs(fract(p.x * 40.0) - 0.5) / 40.0 - 0.0022));
        to = mix(to, bone, skull);
        to = mix(to, black, skull * max(edge_(holes), edge_(teeth)));
      }
      return to;
    }
    if (uDress.x < 3.5) {                                        // ninja
      vec3 cloth = vec3(0.018, 0.026, 0.07), dark = vec3(0.006, 0.008, 0.024), red = vec3(0.56, 0.018, 0.025);
      vec3 to = mix(cloth, cloth * 1.7, 0.5 + 0.5 * sin((p.y + 0.4 * x) * 90.0 + 5.0 * sin(p.x * 21.0)) * 0.12);
      if (arm > 0.5) {
        float wrap = step(p.y, 0.21) * step(-0.05, p.y);
        to = mix(to, mix(vec3(0.42, 0.42, 0.46), vec3(0.17, 0.17, 0.2), edge_(abs(fract((p.y + 0.35 * p.z) * 24.0) - 0.5) / 24.0 - 0.004)), wrap);
        if (p.y < -0.05) to = c;                                 // fingertuppene er bare
      }
      if (body > 0.5) {
        float slant = p.x * 0.8 + 0.52 - p.y - 0.09;               // jakka er lagt over fra den ene siden
        to = mix(to, dark, front * edge_(abs(slant) - 0.012) * step(0.24, p.y));
        to = mix(to, vec3(0.42, 0.42, 0.46), front * edge_(abs(slant + 0.02) - 0.006) * step(0.24, p.y));
        to = mix(to, red, edge_(abs(p.y - 0.225) - 0.024));
        to = mix(to, red * 0.55, edge_(abs(p.y - 0.225) - 0.002));
        to = mix(to, red * 1.25, front * edge_(oval_(p.xy - vec2(0.045, 0.225), vec2(0.026, 0.032))));
        if (p.y < 0.03) to = dark;
      }
      if (head > 0.5) {
        float slit = edge_(box_(p.xy - vec2(0.0, 0.752), vec2(0.128, 0.034)) - 0.03) * smoothstep(0.05, 0.1, p.z);
        to = mix(to, red, edge_(abs(p.y - 0.868 - 0.12 * p.z) - 0.024) * step(x, 0.205));
        return mix(to, c, slit);
      }
      return to;
    }
    if (uDress.x < 4.5) {                                        // romfarer
      if (head > 0.5) return c;
      vec3 white = vec3(0.78, 0.81, 0.86), grey = vec3(0.2, 0.23, 0.28), orange = vec3(0.95, 0.2, 0.015);
      vec3 to = white;
      if (arm > 0.5) {
        to = mix(to, orange, edge_(abs(p.y - 0.37) - 0.02));
        to = mix(to, grey, max(edge_(abs(p.y - 0.265) - 0.01), edge_(abs(p.y - 0.075) - 0.016)));
        to = mix(to, white * 0.62, max(edge_(abs(p.y - 0.285) - 0.003), edge_(abs(p.y - 0.245) - 0.003)));
        if (p.y < 0.058) to = orange;
      } else if (tail > 0.5) to = mix(white, orange, step(0.5, fract(p.y * 9.0)));
      else {
        to = mix(to, grey, edge_(0.505 - p.y));                    // kragen
        to = mix(to, vec3(0.62, 0.65, 0.7), edge_(abs(p.y - 0.53) - 0.012));
        to = mix(to, white * 0.6, max(edge_(abs(p.y - 0.2) - 0.004), edge_(abs(x - 0.118) - 0.003) * step(0.2, p.y)));
        vec2 q = p.xy - vec2(0.0, 0.36);
        to = mix(to, grey, front * edge_(box_(q, vec2(0.072, 0.052)) - 0.01));
        to = mix(to, vec3(0.02, 0.3, 0.42), front * edge_(box_(q - vec2(-0.022, 0.018), vec2(0.04, 0.02))));
        float beat = 0.02 + 0.012 * sin(q.x * 130.0 + uTime * 5.0) * smoothstep(0.02, 0.0, abs(fract(q.x * 9.0 - uTime * 0.6) - 0.5) - 0.2);
        float trace = front * edge_(abs(q.y - beat) - 0.0022) * edge_(box_(q - vec2(-0.022, 0.018), vec2(0.036, 0.018)));
        dressGlow += vec3(0.1, 0.9, 0.7) * trace * 0.6;
        for (int i = 0; i < 3; i++) {
          float on = front * edge_(length(q - vec2(-0.05 + 0.03 * float(i), -0.028)) - 0.0095);
          vec3 lamp = i == 0 ? vec3(0.9, 0.06, 0.03) : i == 1 ? vec3(0.95, 0.6, 0.03) : vec3(0.08, 0.75, 0.2);
          to = mix(to, lamp, on); dressGlow += lamp * on * 0.25;
        }
        to = mix(to, orange, front * edge_(box_(q - vec2(0.047, -0.004), vec2(0.014, 0.034))));
        if (x > 0.06 && p.y < 0.24) to = mix(to, orange, edge_(abs(length(vec2(x - 0.14, p.y - 0.17)) - 0.028) - 0.01));
        if (p.y < 0.045) to = grey;
      }
      return to;
    }
    if (uDress.x > 8.5) {                                        // robot
      vec3 metal = vec3(0.2, 0.235, 0.29) * (arm > 0.5 ? 0.8 : 1.0), dark = vec3(0.055, 0.065, 0.09), orange = vec3(0.95, 0.22, 0.015), neon = vec3(0.05, 0.85, 0.8);
      float shade = 0.8 + 0.35 * smoothstep(0.35, 0.75, texture2D(uNoise, vec2(p.x + p.z, p.y) * 0.7).r);
      vec3 to = metal * shade;
      if (arm > 0.5) {
        to = mix(to, dark, max(edge_(abs(p.y - 0.268) - 0.026), edge_(abs(p.y - 0.068) - 0.016)));
        to = mix(to, metal * 1.5, max(edge_(abs(p.y - 0.268) - 0.004), edge_(abs(p.y - 0.068) - 0.003)));
        to = mix(to, orange, max(edge_(0.405 - p.y), step(p.y, 0.052)));
        float strip = edge_(abs(p.y - 0.17) - 0.009);
        to = mix(to, neon, strip); dressGlow += neon * strip * 0.5;
      } else if (tail > 0.5) to = mix(metal * shade, dark, step(0.55, fract(p.y * 17.0)));
      else if (head > 0.5) {
        float rim = edge_(abs(oval_(p.xy - vec2(0.0, 0.715), vec2(0.182, 0.142))) - 0.006) * smoothstep(0.05, 0.1, p.z);
        to = mix(to, dark, max(edge_(abs(x - 0.075) - 0.0025), edge_(abs(p.y - 0.9 - 0.2 * p.z) - 0.0025)) * (1.0 - front * step(p.y, 0.86)));
        to = mix(to, neon, rim); dressGlow += neon * rim * 0.6;
        vec2 bolt = vec2(x - 0.145, p.y - 0.872);
        to = mix(to, metal * 1.6, edge_(length(bolt) - 0.012) * front);
      } else {
        to = mix(to, dark, max(edge_(abs(p.y - 0.175) - 0.0035), max(edge_(abs(x - 0.135) - 0.0025), edge_(abs(p.y - 0.485) - 0.012))));
        vec2 q = p.xy - vec2(0.0, 0.345);
        float screen = front * edge_(box_(q, vec2(0.084, 0.062)) - 0.012);
        to = mix(to, orange, front * edge_(box_(q, vec2(0.094, 0.072)) - 0.012));
        to = mix(to, vec3(0.012, 0.03, 0.045), screen);
        float bar = floor(q.x * 34.0), tall = 0.018 + 0.036 * (0.5 + 0.5 * sin(bar * 2.3 + uTime * (2.0 + 0.7 * mod(bar, 3.0))));
        float lit = screen * step(0.22, fract(q.x * 34.0)) * step(abs(q.x), 0.082) * step(-0.05, q.y) * step(q.y + 0.05, tall * 1.6) * step(0.3, fract(q.y * 90.0));
        vec3 lamp = mix(neon, vec3(1.0, 0.12, 0.5), smoothstep(-0.03, 0.04, q.y));
        to = mix(to, lamp, lit); dressGlow += lamp * lit * 0.9;
        float light = front * max(edge_(length(p.xy - vec2(-0.045, 0.235)) - 0.0125), edge_(length(p.xy - vec2(0.045, 0.235)) - 0.0125));
        to = mix(to, p.x > 0.0 ? orange : neon, light); dressGlow += (p.x > 0.0 ? orange : neon) * light * 0.5;
        if (p.y < 0.045) to = orange;
      }
      dressSteel = (1.0 - face) * step(to.r, to.b) * step(to.g, 0.5);
      return mix(to, c, face);
    }
    if (uDress.x > 7.5) {                                        // godteri: vaffel nederst, rosa glasur som renner, og strøssel
      vec3 pink = vec3(0.93, 0.21, 0.4), cream = vec3(0.93, 0.88, 0.76), red = vec3(0.78, 0.025, 0.05), mint = vec3(0.2, 0.75, 0.52);
      float turn = atan(p.x, p.z);
      vec2 g = vec2(turn * (arm > 0.5 ? 0.0 : 5.5) + p.x * 13.0, p.y * 26.0), id = floor(g);
      vec2 r = fract(sin(vec2(dot(id, vec2(12.9, 78.2)), dot(id, vec2(39.3, 11.1)))) * 4375.8);
      vec2 d = fract(g) - 0.3 - 0.4 * r;
      float way = r.x * 6.28;
      d = mat2(cos(way), sin(way), -sin(way), cos(way)) * d;
      float grain = edge_((line_(d, vec2(-0.16, 0.0), vec2(0.16, 0.0), 0.075)) * 0.05) * step(0.28, r.y);
      vec3 dust = r.y > 0.82 ? cream : r.y > 0.64 ? vec3(0.95, 0.72, 0.06) : r.y > 0.46 ? mint : vec3(0.12, 0.36, 0.9);
      vec3 cane = mix(cream, red, step(0.5, fract(p.y * 9.0 + p.z * 5.0 + p.x * 2.0)));
      if (tail > 0.5) return cane;
      if (arm > 0.5) return p.y < 0.055 ? mint : mix(pink, cane, step(p.y, 0.29 + 0.018 * sin(p.z * 60.0)));
      if (head > 0.5) return mix(mix(pink, dust, grain), c, face);
      float drip = 0.3 + 0.035 * sin(turn * 7.0) + 0.02 * sin(turn * 13.0 + 1.0);
      vec2 w = vec2(turn * 0.17 + p.y, turn * 0.17 - p.y) * 17.0;
      float groove = min(abs(fract(w.x) - 0.5), abs(fract(w.y) - 0.5));
      vec3 waffle = mix(vec3(0.36, 0.15, 0.035), vec3(0.78, 0.43, 0.13), smoothstep(0.03, 0.16, groove));
      vec3 to = mix(waffle, mix(pink, dust, grain), edge_(drip - p.y));
      return p.y < 0.035 ? mint : mix(to, pink * 0.6, edge_(abs(drip - 0.004 - p.y) - 0.004));
    }
    if (uDress.x > 6.5) {                                        // pirat
      vec3 blue = vec3(0.018, 0.05, 0.17), gold = vec3(0.95, 0.55, 0.06), cream = vec3(0.88, 0.84, 0.74), red = vec3(0.68, 0.025, 0.03), brown = vec3(0.17, 0.065, 0.025);
      if (tail > 0.5) return c;
      if (head > 0.5) {                                          // rødt tørkle med hvite prikker
        vec2 g = vec2(p.x + p.z * 0.6, p.y + p.z * 0.25) * 19.0;
        float dot_ = edge_((length(fract(g + vec2(0.5 * mod(floor(g.y), 2.0), 0.0)) - 0.5) - 0.17) / 19.0);
        float cloth = edge_(0.842 - 0.16 * p.z - p.y + 0.05 * step(p.z, -0.02));
        return mix(mix(c, red * 0.5, edge_(0.83 - 0.16 * p.z - p.y + 0.05 * step(p.z, -0.02))), mix(red, cream, dot_), cloth);
      }
      if (arm > 0.5) {
        if (p.y < 0.03) return c;
        vec3 to = blue;
        to = mix(to, gold, max(edge_(abs(p.y - 0.17) - 0.007), edge_(abs(p.y - 0.42) - 0.006)));
        to = mix(to, red, step(p.y, 0.163) * step(0.075, p.y));
        to = mix(to, gold, edge_(length(vec2(p.z - 0.0, p.y - 0.12)) - 0.016) * step(0.27, x));
        return mix(to, cream * (0.85 + 0.15 * sin(p.z * 190.0)), step(p.y, 0.075));
      }
      float open = 0.036 + 0.21 * max(0.0, p.y - 0.225);         // jakka er åpen foran
      vec3 shirt = mix(cream, red, step(0.5, fract(p.y * 21.0)));
      float inside = front * edge_(x - open);
      vec3 to = mix(blue, shirt, inside * step(0.2, p.y));
      to = mix(to, gold, front * edge_(abs(x - open - 0.008) - 0.0055) * step(0.2, p.y));
      for (int i = 0; i < 3; i++) to = mix(to, gold, front * edge_(length(vec2(x - open - 0.036, p.y - 0.29 - 0.062 * float(i))) - 0.0125));
      float belt = edge_(abs(p.y - 0.215) - 0.026);
      to = mix(to, brown * 0.5, belt);
      to = mix(to, gold, front * edge_(abs(box_(p.xy - vec2(0.0, 0.215), vec2(0.036, 0.029))) - 0.0075));
      if (p.y < 0.19) to = mix(brown * 1.4, brown * 1.9, step(0.5, fract(p.x * 24.0)) * 0.5);
      if (p.y < 0.05) to = vec3(0.03, 0.022, 0.02);
      return to;
    }
    if (uDress.x > 5.5) {                                        // galakse, fra samleboka
      vec3 shine, to = space_(p, shine);
      dressGlow += shine * (1.0 - face);
      return mix(to, c, face);
    }
    dressGold = 1.0 - face;                                      // gull
    return mix(vec3(0.95, 0.52, 0.045), c, face);
  }

  vec3 hands_(vec3 c, vec3 p) {
    float ragged = 0.035 * texture2D(uNoise, vec2(p.x * 3.0 + p.z * 4.0, p.z * 5.0)).r;
    float on = edge_(p.y - 0.13 - ragged + 0.017);
    if (uDress.y < 1.5) {                                        // votter
      on = edge_(p.y - 0.085);
      float knit = 0.82 + 0.18 * sin(p.y * 520.0) * sin((p.z + p.x) * 420.0);
      vec3 to = mix(vec3(0.72, 0.02, 0.03), vec3(0.93, 0.91, 0.85), step(0.05, p.y) + (1.0 - step(0.05, p.y)) * edge_(abs(p.y - 0.018 - 0.008 * abs(fract(p.z * 26.0) * 2.0 - 1.0)) - 0.004)) * knit;
      return mix(c, to, on);
    }
    if (uDress.y < 2.5) {                                        // regnbue
      vec3 to = pow(hue_(p.y * 3.4 + p.z * 1.2 - uTime * 0.12), vec3(1.6)) * 0.9 + 0.03;
      dressGlow += to * on * 0.1;
      return mix(c, to, on);
    }
    if (uDress.y < 3.5) {                                        // is
      float crack = abs(texture2D(uNoise, p.xy * 2.3 + p.z * 1.7).r - 0.5) * 2.0, small = abs(texture2D(uNoise, p.zy * 4.1 + p.x).g - 0.5) * 2.0;
      vec3 to = mix(vec3(0.75, 0.95, 1.0), vec3(0.1, 0.42, 0.72), smoothstep(0.0, 0.42, min(crack, small * 1.4)));
      dressGlow += to * on * (0.08 + 0.35 * smoothstep(0.06, 0.0, crack));
      return mix(c, to, on);
    }
    if (uDress.y < 4.5) {                                        // lava
      vec2 q = vec2(p.x + p.z, p.y);
      float slow = texture2D(uNoise, q * 1.6 + vec2(0.0, uTime * 0.02)).r * 0.25;
      float crust = abs(texture2D(uNoise, q * 3.1 + slow + vec2(uTime * 0.012, 0.0)).r - 0.5) * 2.0;
      float hot = smoothstep(0.3, 0.02, crust) * (0.8 + 0.2 * sin(uTime * 1.7 + p.y * 20.0));
      dressGlow += on * mix(vec3(0.75, 0.05, 0.0), vec3(1.5, 0.62, 0.08), hot) * hot;
      return mix(c, vec3(0.045, 0.02, 0.016), on);
    }
    if (uDress.y > 5.5) {                                        // galakse
      vec3 shine, to = space_(p * 1.4, shine);
      dressGlow += shine * on;
      return mix(c, to, on);
    }
    dressGold = max(dressGold, on);                              // gull
    return mix(c, vec3(0.95, 0.52, 0.045), on);
  }`;


const FUR = /* glsl */`
  // Pelsen, men ikke ansiktet, magen eller håndflatene. Der beholder apen sin egen hud.
  vec3 fur_(vec3 c, vec3 p, float head, float arm, float tail) {
    float front = smoothstep(0.02, 0.07, p.z);
    float bare = head * front * smoothstep(1.12, 0.94, length((p.xy - vec2(0.0, 0.705)) / vec2(0.165, 0.125)));
    bare = max(bare, (1.0 - head) * (1.0 - arm) * (1.0 - tail) * front * smoothstep(1.15, 0.95, length((p.xy - vec2(0.0, 0.29)) / vec2(0.115, 0.2))));
    float warm = smoothstep(-0.12, 0.02, c.r - c.b) * smoothstep(0.2, 0.36, dot(c, vec3(0.3, 0.59, 0.11)));   // hud er lys og ikke blå
    float strong = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b));
    warm = max(warm, smoothstep(0.0, 0.015, c.r - c.b) * (1.0 - smoothstep(0.12, 0.2, strong)));            // eller mørk og brun, som på Bo
    bare = max(bare * warm, arm * step(p.y, 0.015) * warm);
    bare = max(bare, (1.0 - arm) * (1.0 - head) * (1.0 - tail) * step(p.y, 0.2) * smoothstep(0.1, 0.05, strong) * smoothstep(0.03, 0.07, dot(c, vec3(0.3, 0.59, 0.11)))); // bandasjene på beina
    float on = 1.0 - bare;
    float light = dot(c, vec3(0.3, 0.59, 0.11));
    vec3 to = uDye.w > 0.5 ? uDye.rgb * clamp(0.45 + light * 2.3, 0.5, 1.5) : c;
    float x = p.x + 0.35 * p.z;
    if (uMark.x > 0.5 && uMark.x < 1.5) {                        // tiger
      float wave = p.y * 15.0 + 1.3 * abs(p.x) * 6.0 + 1.1 * sin(p.z * 21.0) + 0.5 * sin(p.x * 47.0);
      to = mix(to, to * 0.09, smoothstep(0.56, 0.7, 0.5 + 0.5 * sin(wave * 3.0)));
    } else if (uMark.x > 1.5 && uMark.x < 2.5) {                 // leopard: ringer med mørkere midte
      vec2 g = vec2(x * 13.0 + 4.0 * p.z, p.y * 13.0 - 3.0 * p.z), id = floor(g);
      vec2 r = fract(sin(vec2(dot(id, vec2(12.9, 78.2)), dot(id, vec2(39.3, 11.1)))) * 4375.8);
      float d = length(fract(g) - 0.32 - 0.36 * r) - 0.1 - 0.12 * r.y;
      to = mix(to, to * 0.55, edge_(d * 0.08));
      to = mix(to, to * 0.1, edge_((abs(d) - 0.065) * 0.08));
    } else if (uMark.x > 2.5 && uMark.x < 3.5) {                 // sokker
      float sock = max(arm * step(p.y, 0.17), max((1.0 - arm) * (1.0 - head) * (1.0 - tail) * step(p.y, 0.09), tail * step(p.z, -0.3)));
      sock = max(sock, head * step(0.215, abs(p.x)));
      to = mix(to, vec3(0.8, 0.8, 0.76), sock);
    } else if (uMark.x > 3.5 && uMark.x < 4.5) {                 // regnbue
      to = mix(vec3(0.02), hue_(p.y * 1.15 + 0.12 * p.z), 0.8) * clamp(0.5 + light * 2.0, 0.5, 1.1);
    } else if (uMark.x > 4.5 && uMark.x < 5.5) {                 // prikker som lyser
      vec2 g = vec2(x * 11.0 + 3.0 * p.z, p.y * 11.0), id = floor(g);
      vec2 r = fract(sin(vec2(dot(id, vec2(12.9, 78.2)), dot(id, vec2(39.3, 11.1)))) * 4375.8);
      float dot_ = edge_((length(fract(g) - 0.3 - 0.4 * r) - 0.07 - 0.09 * r.y) * 0.09) * on;
      vec3 tone = mix(vec3(0.05, 0.9, 0.75), vec3(0.75, 0.2, 1.0), r.x);
      to = mix(to, tone, dot_);
      dressGlow += tone * dot_ * (0.38 + 0.14 * sin(uTime * 1.6 + r.y * 30.0));
    } else if (uMark.x > 5.5 && uMark.x < 6.5) {                 // sebra: hvit pels med brede, svarte striper
      float wave = p.y * 52.0 + 11.0 * abs(p.x) + 1.6 * sin(p.z * 13.0) + 0.9 * sin(p.x * 19.0 + p.y * 7.0);
      vec3 pale = (uDye.w > 0.5 ? mix(uDye.rgb, vec3(1.0), 0.35) : vec3(0.82, 0.82, 0.78)) * clamp(0.6 + light * 1.4, 0.65, 1.1);
      to = mix(pale, vec3(0.018, 0.018, 0.024), smoothstep(-0.05, 0.25, sin(wave)));
    } else if (uMark.x > 6.5 && uMark.x < 7.5) {                 // frost: isblå, hvit øverst, med krystaller som glitrer
      vec2 g = vec2(x * 17.0 + 4.0 * p.z, p.y * 17.0), id = floor(g);
      vec2 r = fract(sin(vec2(dot(id, vec2(12.9, 78.2)), dot(id, vec2(39.3, 11.1)))) * 4375.8);
      vec2 d = abs(fract(g) - 0.3 - 0.4 * r);
      float gem = edge_((d.x + d.y + 6.0 * d.x * d.y - 0.1 - 0.12 * r.y) * 0.08) * on;
      float snow = smoothstep(0.3, 1.0, p.y + 0.05 * sin(p.x * 31.0) + 0.04 * sin(p.z * 27.0));
      to = mix(vec3(0.03, 0.24, 0.62), vec3(0.62, 0.86, 1.0), 0.04 + 0.66 * snow) * clamp(0.6 + light * 1.5, 0.65, 1.15);
      to = mix(to, vec3(0.93, 0.98, 1.0), gem);
      dressGlow += vec3(0.35, 0.7, 1.0) * gem * (0.12 + 0.3 * pow(0.5 + 0.5 * sin(uTime * 2.1 + r.x * 40.0), 6.0));
    } else if (uMark.x > 7.5 && uMark.x < 8.5) {                                  // lava: svart stein med glødende sprekker
      vec3 q = p * 7.5 + 0.35 * sin(p.yzx * 17.0);
      vec3 w = abs(sin(q + 1.7 * sin(q.zxy * 0.9)));
      float crack = min(w.x, min(w.y, w.z));
      float hot = smoothstep(0.26, 0.05, crack) * on;
      to = mix(vec3(0.035, 0.022, 0.02) * clamp(0.6 + light * 2.0, 0.7, 1.4), mix(vec3(0.75, 0.05, 0.0), vec3(1.0, 0.55, 0.08), smoothstep(0.12, 0.03, crack)), hot);
      dressGlow += mix(vec3(0.7, 0.06, 0.0), vec3(1.0, 0.45, 0.06), smoothstep(0.12, 0.03, crack)) * hot * (0.5 + 0.16 * sin(uTime * 1.3 + p.y * 9.0));
    } else if (uMark.x > 8.5) {                                  // romskipet: svart pels med lysende sekskanter, og en bølge av lys som går opp gjennom dem
      vec2 h = vec2(x + 0.25 * p.z, p.y) * 14.0, r = vec2(1.0, 1.732);
      vec2 a = mod(h, r) - 0.5 * r, b = mod(h - 0.5 * r, r) - 0.5 * r;
      vec2 g = dot(a, a) < dot(b, b) ? a : b, id = h - g;
      float rim = 0.5 - max(abs(g.x), dot(abs(g), vec2(0.5, 0.866)));
      float line = edge_((rim - 0.055) * 0.07) * on;
      float seed = fract(sin(dot(floor(id * 2.0 + 0.5), vec2(12.9, 78.2))) * 4375.8);
      float wave = pow(0.5 + 0.5 * sin(p.y * 6.0 - uTime * 1.7), 8.0);
      float full = step(0.84, seed) * smoothstep(0.05, 0.16, rim) * on;
      vec3 tone = mix(vec3(0.1, 1.0, 0.45), vec3(0.1, 0.75, 1.0), smoothstep(0.1, 0.95, p.y));
      to = vec3(0.012, 0.03, 0.036) * clamp(0.6 + light * 2.0, 0.7, 1.5);
      to = mix(to, tone * 0.5, max(line, full * 0.6));
      dressGlow += tone * (line * (0.26 + 0.6 * wave) + full * (0.16 + 0.5 * wave));
    }
    return mix(c, to, on);
  }

  // Maling i ansiktet. Øynene er i 0.083, 0.747, og munnen er i 0, 0.638.
  vec3 face_(vec3 c, vec3 p) {
    float x = abs(p.x), front = smoothstep(0.05, 0.09, p.z);
    if (uMark.y < 1.5) {                                         // kriger: to streker på hvert kinn, og en i pannen
      float d = min(line_(vec2(x, p.y), vec2(0.06, 0.672), vec2(0.15, 0.682), 0.0085), line_(vec2(x, p.y), vec2(0.07, 0.645), vec2(0.142, 0.652), 0.0085));
      c = mix(c, vec3(0.62, 0.02, 0.02), edge_(d) * front);
      return mix(c, vec3(0.85, 0.82, 0.74), edge_(max(x - 0.014, abs(p.y - 0.835) - 0.045)) * front);
    }
    if (uMark.y < 2.5) {                                         // et hjerte på hvert kinn
      vec2 q = (vec2(x, p.y) - vec2(0.118, 0.655)) / 0.026;
      q.y -= 0.55 * sqrt(abs(q.x)) - 0.25;
      return mix(c, vec3(0.85, 0.03, 0.16), edge_((length(q) - 1.0) * 0.02) * front);
    }
    if (uMark.y < 3.5) {                                         // en stjerne rundt det ene øyet
      vec2 q = p.xy - vec2(0.083, 0.747);
      float a = abs(mod(atan(q.x, q.y) + 0.6283, 1.2566) - 0.6283);
      float d = length(q) * (cos(a) + 1.05 * sin(a)) - 0.098;
      c = mix(c, vec3(0.9, 0.72, 0.1), edge_(d - 0.012) * front);
      return mix(c, vec3(0.05, 0.1, 0.55), edge_(d) * front);
    }
    if (uMark.y < 4.5) return mix(c, vec3(0.018, 0.018, 0.026), edge_(max(abs(p.y - 0.745 - 0.05 * x) - 0.062, x - 0.2)) * front); // en maske
    if (uMark.y < 5.5) {                                         // klovn
      c = mix(c, vec3(0.86, 0.85, 0.82), max(edge_(oval_(vec2(x - 0.083, p.y - 0.76), vec2(0.082, 0.098))), edge_(oval_(p.xy - vec2(0.0, 0.64), vec2(0.102, 0.045)))) * front);
      c = mix(c, vec3(0.75, 0.02, 0.03), edge_(length(vec2(x - 0.135, p.y - 0.672)) - 0.024) * front);
      return mix(c, vec3(0.75, 0.02, 0.03), edge_(abs(oval_(p.xy - vec2(0.0, 0.64), vec2(0.086, 0.03))) - 0.005) * front);
    }
    float d = min(line_(vec2(x, p.y), vec2(0.07, 0.672), vec2(0.165, 0.69), 0.0042), min(line_(vec2(x, p.y), vec2(0.072, 0.655), vec2(0.168, 0.655), 0.0042), line_(vec2(x, p.y), vec2(0.07, 0.638), vec2(0.16, 0.62), 0.0042))); // katt
    d = min(d, oval_(p.xy - vec2(0.0, 0.692), vec2(0.03, 0.019)));
    return mix(c, vec3(0.02, 0.018, 0.024), edge_(d) * front);
  }`;

export function dressing(shader, uTime) {
  shader.uniforms.uTime ??= uTime;
  shader.fragmentShader = shader.fragmentShader
    // Støyen er alt deklarert for figurene, så malingen legges rett foran main.
    .replace('void main() {', `${PAINT}\n${FUR}\nvoid main() {`)
    .replace('#include <color_fragment>', `#include <color_fragment>
      if (uDress.x + uDress.y + uDye.w + uMark.x + uMark.y > 0.5) {
        vec3 p_ = vSpot;
        float head_ = step(0.5, vHead);
        float tail_ = (1.0 - head_) * step(p_.z, -0.105 - 0.14 * step(0.2, p_.y) * step(abs(p_.x), 0.13));
        float arm_ = (1.0 - head_) * (1.0 - tail_) * step(0.13 + 0.25 * (0.509 - p_.y), abs(p_.x)) * step(p_.y, 0.6);
        #ifdef BARE_TOYET
          // Bare drakta eller hendene, uten apen. Det som slipper gjennom fargen under, er hud og pels, og blir borte.
          vec3 dark_ = vec3(0.0), lit_ = vec3(1.0);
          if (uDress.x > 0.5) { dark_ = suit_(dark_, p_, head_, arm_, tail_); lit_ = suit_(lit_, p_, head_, arm_, tail_); }
          if (uDress.y > 0.5 && arm_ > 0.5) { dark_ = hands_(dark_, p_); lit_ = hands_(lit_, p_); }
          if (lit_.r - dark_.r > 0.5) discard;
          dressGlow = vec3(0.0);
        #endif
        if (uDye.w + uMark.x > 0.5) diffuseColor.rgb = fur_(diffuseColor.rgb, p_, head_, arm_, tail_);
        if (uDress.x > 0.5) diffuseColor.rgb = suit_(diffuseColor.rgb, p_, head_, arm_, tail_);
        if (uDress.y > 0.5 && arm_ > 0.5) diffuseColor.rgb = hands_(diffuseColor.rgb, p_);
        if (uMark.y > 0.5 && head_ > 0.5 && abs(uDress.x - 2.5) > 1.0) diffuseColor.rgb = face_(diffuseColor.rgb, p_); // skjelettet og ninjaen har sitt eget ansikt
      }`)
    .replace('outgoingLight = film(outgoingLight);', `
      if (dressGold > 0.0) { // polert gull: mørkt og lyst i brede felter, og en glans som følger blikket
        vec3 r_ = reflect(normalize(vView), normalize(vWn));
        float sky_ = r_.y + 0.22 * sin(r_.x * 5.0 + r_.z * 4.0);
        vec3 shine_ = mix(vec3(0.2, 0.075, 0.006), vec3(0.82, 0.4, 0.03), smoothstep(-0.45, 0.35, sky_));
        shine_ = mix(shine_, vec3(1.25, 0.88, 0.26), smoothstep(0.62, 0.8, sky_));
        shine_ += vec3(1.0, 0.85, 0.5) * pow(max(0.0, 1.0 + dot(normalize(vView), normalize(vWn))), 3.0) * 0.22;
        outgoingLight = mix(outgoingLight, shine_ * (0.1 + 0.85 * dot(vSix, vec3(0.33))), dressGold * (1.0 - uHazeMix));
      }
      // Stål tar mindre farge av lyset enn pels, ellers blir roboten beige ved fakler.
      outgoingLight = mix(outgoingLight, dot(outgoingLight, vec3(0.3, 0.59, 0.11)) * vec3(0.56, 0.67, 0.84), dressSteel * 0.8 * (1.0 - uHazeMix));
      outgoingLight += dressGlow * (1.0 - uHazeMix);
      outgoingLight = film(outgoingLight);`);
}
