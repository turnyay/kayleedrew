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

export const WATER_VERT = `
uniform float uTime;
varying vec3 vWorld;
void main(){
  vec4 w = modelMatrix * vec4(position,1.);
  w.y += .084*sin(w.x*.62+w.z*.41+uTime)+.089*sin(w.z*1.09-uTime*.82);
  vWorld = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

export const WATER_FRAG =
  atmosphere +
  `
varying vec3 vWorld;
uniform sampler2D uShore;
void main(){
  vec3 ray = vWorld - cameraPosition;
  vec3 dir = normalize(ray);
  vec3 sun = normalize(uSun);
  vec2 p = vWorld.xz;
  float distanceToEye = length(ray);
  float t = uTime;
  float shoal = fbm(p*.044);
  float swell = sin(p.x*.65+p.y*.34+t)+sin(p.y*1.15-t*.89);
  // Anisotropic ripples preserve the long streaks of reflected sunlight.
  vec2 wave = mat2(.86,.51,-.51,.86)*p*vec2(1.35,4.3) + swell*.34;
  float a = noise(wave+vec2(.18,t*.48));
  float b = noise(wave*2.1+vec2(t*.35,-t*.74));
  float c = noise(wave*.36+vec2(.12,t*.28));
  float chop = a*.35 + b*.24 + c*.41;
  vec3 deep = mix(vec3(.019,.071,.133),vec3(.029,.254,.445),uDay);
  vec3 shallows = mix(vec3(.037,.226,.274),vec3(.14,.52,.568),uDay);
  vec2 uv = (p+vec2(1500.,3000.))/vec2(5000.,4000.);
  float coast = texture2D(uShore,vec2(uv.x,1.-uv.y)).r*255.;
  float nearShore = 1.-smoothstep(0.,56.,coast);
  vec3 col = mix(deep, shallows,clamp(.85*nearShore+shoal*.56-.18,0.,1.));
  float stones=fbm(p*.75+vec2(a,b)*.42);
  col += nearShore*uDay*(stones-.5)*vec3(.22,.26,.19);
  col += vec3(.1,.25,.29)*(chop-.45+swell*.046);
  float haze = smoothstep(150.,3300.,distanceToEye);
  float shallowsEdge = 1.-smoothstep(.25,8.+swell,coast);
  vec3 wetStone = vec3(.45,.485,.45) + (stones-.5)*.4 + (chop-.5)*.16;
  col = mix(col,wetStone,shallowsEdge*.78*uDay);
  col += (1.-smoothstep(.15,1.4+swell*.45,coast))*vec3(.19,.21,.22)*(.32+uDay*.68);
  vec3 sky = horizon(exp(-2.2*length(dir-sun)));
  col = mix(col,sky,.32*pow(1.-abs(dir.y),4.)+.53*haze);
  float sparkle = exp(-abs(dir.y+sun.y)*3.)*exp(-pow(abs(dot(dir.xz,vec2(sun.z,-sun.x)))*6.,1.35));
  float glint = smoothstep(.52,.755,chop+abs(swell)*.045);
  vec3 reflection = mix(vec3(.46,.72,1.),vec3(1.,.793,.48),uDay);
  col += reflection * sparkle * (.18+1.38*glint);
  col += smoothstep(.78,.89,chop)*.52;
  col = mix(col,sky,smoothstep(2300.,5550.,distanceToEye));
  gl_FragColor=vec4(col,1.);
}`;
