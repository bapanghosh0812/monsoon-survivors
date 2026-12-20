import * as THREE from 'three';

/** Shared shader uniforms for the storm: time, wind, cloud shadows and water waves. */
export const storm = {
  uTime: { value: 0 },
  uWind: { value: 0.5 },
  uCloud: { value: 0.22 },
  uWave: { value: 0.12 },
};

const NOISE = /* glsl */ `
varying vec2 vCloudW;
uniform float uTime;
uniform float uCloud;
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), u.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), u.x), u.y);
}
float cloudN(vec2 p) { return vn(p) * 0.65 + vn(p * 2.3 + 7.1) * 0.35; }
`;

const WORLD_XZ = /* glsl */ `
{
  vec4 cw = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    cw = instanceMatrix * cw;
  #endif
  vCloudW = (modelMatrix * cw).xz;
}
`;

const CLOUD_FRAG = /* glsl */ `
{
  float cn = cloudN(vCloudW * 0.03 + vec2(uTime * 0.045, uTime * 0.018));
  gl_FragColor.rgb *= 1.0 - uCloud * smoothstep(0.42, 0.72, cn);
}
`;

const SWAY = /* glsl */ `
{
  vec3 ip = modelMatrix[3].xyz;
  #ifdef USE_INSTANCING
    ip += instanceMatrix[3].xyz;
  #endif
  float hh = max(0.0, transformed.y);
  float sw = sin(uTime * 1.8 + ip.x * 0.35 + ip.z * 0.27) * 0.6 + sin(uTime * 3.3 + ip.x * 0.9 + ip.z) * 0.25;
  transformed.x += (sw + uWind * 0.7) * uWind * hh * hh * 0.012;
  transformed.z += sin(uTime * 1.3 + ip.z * 0.4) * uWind * hh * hh * 0.008;
}
`;

const WAVE = /* glsl */ `
{
  vec4 wp4 = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    wp4 = instanceMatrix * wp4;
  #endif
  wp4 = modelMatrix * wp4;
  float top = step(-0.02, position.y);
  float wv = sin(wp4.x * 0.8 + uTime * 1.9) * 0.5 + sin(wp4.z * 1.1 - uTime * 1.5 + wp4.x * 0.3) * 0.4 + sin((wp4.x + wp4.z) * 2.3 + uTime * 3.2) * 0.15;
  transformed.y += top * wv * uWave;
}
`;

function patch(mat: THREE.Material, opts: { sway?: boolean; wave?: boolean }, key: string): void {
  mat.onBeforeCompile = shader => {
    shader.uniforms.uTime = storm.uTime;
    shader.uniforms.uWind = storm.uWind;
    shader.uniforms.uCloud = storm.uCloud;
    shader.uniforms.uWave = storm.uWave;
    shader.vertexShader = 'varying vec2 vCloudW;\nuniform float uTime;\nuniform float uWind;\nuniform float uWave;\n' + shader.vertexShader;
    let begin = '#include <begin_vertex>';
    if (opts.sway) begin += '\n' + SWAY;
    if (opts.wave) begin += '\n' + WAVE;
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', begin);
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n' + WORLD_XZ);
    shader.fragmentShader = NOISE + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n' + CLOUD_FRAG);
  };
  mat.customProgramCacheKey = () => key;
}

/** Adds moving cloud shadows to a material. */
export function cloudy<M extends THREE.Material>(mat: M, key = 'cloudy'): M {
  patch(mat, {}, key);
  return mat;
}

/** Material for plants: cloud shadows plus bending in the wind. */
export function swaying<M extends THREE.Material>(mat: M): M {
  patch(mat, { sway: true }, 'sway');
  return mat;
}

/** Material for water: cloud shadows plus moving waves. */
export function wavy<M extends THREE.Material>(mat: M): M {
  patch(mat, { wave: true }, 'wave');
  return mat;
}
