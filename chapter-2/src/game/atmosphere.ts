import * as THREE from "three";

// A single tile of linearly interpolated noise feeds the cloud deck and the
// moving surface normals. The panoramas use display-space palettes.
export function noiseTile() {
  const pixels = new Uint8Array(256 * 256);
  let seed = 237;
  for (let i = 0; i < pixels.length; i++) {
    seed = (seed * 16807) % 2147483647;
    pixels[i] = seed & 255;
  }
  const tile = new THREE.DataTexture(pixels, 256, 256, THREE.RedFormat);
  tile.wrapS = tile.wrapT = THREE.RepeatWrapping;
  tile.magFilter = tile.minFilter = THREE.LinearFilter;
  tile.needsUpdate = true;
  return tile;
}

const atmosphere = `
uniform float uTime, uDay;
uniform vec3 uSun;
uniform sampler2D uNoise;
float noise(vec2 uv) { return texture2D(uNoise, uv / 256.).r; }
float fbm(vec2 p) {
  mat2 m = mat2(1.66, 1.27, -1.27, 1.66);
  float f = noise(p) * .51;
  p = m * p;
  f += noise(p) * .255;
  p = m * p;
  f += noise(p) * .135;
  p = m * p;
  return f + noise(p) * .1;
}
vec3 horizon(float glow) {
  return mix(vec3(.16,.265,.39), mix(vec3(.77,.836,.835),vec3(1.,.833,.576),glow),uDay);
}
`;

export const SKY_VERT = `
varying vec3 vPos;
void main() {
  vPos = position;
  vec4 clip = projectionMatrix * vec4(mat3(viewMatrix) * position,1.);
  gl_Position = clip.xyww;
}`;

export const SKY_FRAG =
  atmosphere +
  `
varying vec3 vPos;
void main() {
  vec3 dir = normalize(vPos);
  float h = max(dir.y, 0.);
  vec3 sun = normalize(uSun);
  float d = length(dir-sun);
  float halo = exp(-d*2.2);
  vec3 zenith = mix(vec3(.022,.042,.104),vec3(.105,.34,.56),uDay);
  vec3 blue = mix(vec3(.058,.126,.235),vec3(.355,.682,.816),uDay);
  vec3 col = mix(blue,zenith,smoothstep(.05,.82,h));
  col = mix(horizon(halo*1.37),col,1.-exp(-h*7.));
  vec2 p = dir.xz * 2.15 / (.09 + h) + uTime * vec2(.018,.006);
  float w = fbm(p);
  float density = w * .73 + fbm(p * 3. + w * 2.) * .27;
  float cloud = smoothstep(.47,.61,density)*smoothstep(.002,.115,h);
  vec3 lit = mix(vec3(.32,.45,.6),vec3(1.,.935,.831),uDay);
  vec3 base = mix(vec3(.086,.143,.228),vec3(.647,.725,.772),uDay);
  vec3 cloudCol = mix(lit,base,smoothstep(.51,.78,density));
  col = mix(col, cloudCol,cloud*.88);
  vec3 gold = mix(vec3(.42,.65,1.),vec3(1.,.667,.294),uDay);
  col += gold * (halo*.34 + exp(-d*10.)*.55 + exp(-d*32.)*.64) * (.42+.58*uDay);
  col += vec3(1.,.993,.86) * (1.-smoothstep(.031,.034,d));
  gl_FragColor = vec4(col,1.);
}`;
