/*
 * @redactro · OpenShaders · pixel
 * https://openshaders.com/@redactro
 * Adapted for Reports. The original 82-layer field and pixel sampling positions
 * are retained. Each pixel cell is drawn at 2×2 samples then upscaled in CSS.
 * Only the ink is mapped to the paper accent.
 */
const VERTEX = `
@vertex fn vertexMain(@builtin(vertex_index) index: u32) -> @builtin(position) vec4f {
  let position = vec2f(f32((index << 1u) & 2u), f32(index & 2u));
  return vec4f(position * 2.0 - 1.0, 0.0, 1.0);
}
`;

export const FIELD_SHADER = VERTEX + `
struct Uniforms {
  resolution: vec2f,
  time: f32,
  padding: f32,
}
@group(0) @binding(0) var<uniform> u: Uniforms;

const HUE: f32 = 0.203135908;
const HUE_SPREAD: f32 = -0.299367309;
const HUE_TRAVEL: f32 = 1.59840095;
const CHROMA: f32 = 0.136454195;
const LIGHTNESS: f32 = 0.631875992;
const COLOUR_CYCLE: f32 = 0.217172801;
const THETA: f32 = 2.12666011;
const SHEAR: f32 = 0.966510773;
const SHRINK: f32 = 0.956981301;
const LAYERS: f32 = 82.0;
const WARP_FREQ_X: f32 = 0.546435952;
const WARP_FREQ_Y: f32 = 2.34833622;
const WARP_AMP_X: f32 = 0.149450868;
const WARP_AMP_Y: f32 = 0.0311441757;
const ASPECT_X: f32 = 2.06256986;
const ASPECT_Y: f32 = 0.207075253;
const OFFSET_X: f32 = 0.337413937;
const OFFSET_Y: f32 = -0.0416799039;
const TILT: f32 = 0.829487324;
const ZOOM: f32 = 1.12273371;
const CENTRE_X: f32 = 0.195164338;
const CENTRE_Y: f32 = -0.59105742;
const GLOW_SIZE: f32 = 0.00205194042;
const FALLOFF: f32 = 0.411748707;
const VIGNETTE: f32 = 0.106296614;
const FLOW_SPEED: f32 = 0.399649948;
const BREATH_RATE: f32 = 0.494610518;
const BREATH_AMOUNT: f32 = 0.0964510366;
const PHASE: f32 = 61.6846504;
const SOFTNESS: f32 = 0.00242040306;
const LIGHT_SWING: f32 = 0.233571306;
const TAU: f32 = 6.28318530718;

fn oklchToLinear(L: f32, C: f32, h: f32) -> vec3f {
  let a = C * cos(h);
  let b = C * sin(h);
  let l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  let m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  let s_ = L - 0.0894841775 * a - 1.2914855480 * b;
  var lms = vec3f(l_, m_, s_);
  lms = lms * lms * lms;
  return mat3x3f(4.0767416621, -1.2684380046, -0.0041960863,
                 -3.3077115913, 2.6097574011, -0.7034186147,
                 0.2309699292, -0.3413193965, 1.7076147010) * lms;
}

fn fmod(x: f32, y: f32) -> f32 { return x - y * floor(x / y); }

fn blueNoise(p: vec2f, frame: f32) -> f32 {
  let q = p + 5.588238 * fmod(frame, 64.0);
  return fract(52.9829189 * fract(0.06711056 * q.x + 0.00583715 * q.y));
}

@fragment fn fragmentMain(@builtin(position) position: vec4f) -> @location(0) vec4f {
  let R = u.resolution;
  let frag = vec2f(position.x, R.y - position.y);
  let pos = (frag - 0.5 * R) / R.y;
  let t = u.time * FLOW_SPEED + PHASE;
  let breath = (-sin(u.time * BREATH_RATE * 1.5) + sin(u.time * BREATH_RATE + 1.0)) * 0.25 + 0.5;

  var p = (pos - vec2f(CENTRE_X, CENTRE_Y)) * (ZOOM - breath * BREATH_AMOUNT);
  let ct = cos(TILT);
  let st = sin(TILT);
  p = mat2x2f(ct, st, -st, ct) * p;
  let fold = mat2x2f(cos(THETA), sin(THETA), -SHEAR, cos(THETA));

  let hue0 = HUE * TAU;
  let hue1 = hue0 + HUE_SPREAD * TAU;
  var color = vec3f(0.0);
  for (var i: f32 = 1.0; i <= LAYERS; i += 1.0) {
    p.x += -sin(p.y * WARP_FREQ_X + t + i * 0.007) * WARP_AMP_X;
    p.y += -sin(p.x * WARP_FREQ_Y - t + i * 0.02) * WARP_AMP_Y;
    p = fold * p * SHRINK;
    let q = p - vec2f(OFFSET_X + breath * 0.1, OFFSET_Y);
    let s = vec2f(q.x * ASPECT_X, q.y * ASPECT_Y);
    var glow = GLOW_SIZE / (dot(s, s) + SOFTNESS);
    glow *= 0.25 + breath * 0.4;
    let r = length(p);
    let k = sin(i * COLOUR_CYCLE + t * 1.2 + r * HUE_TRAVEL) * 0.5 + 0.5;
    let tint = clamp(oklchToLinear(LIGHTNESS + LIGHT_SWING * k, CHROMA * (0.75 + 0.35 * k), mix(hue0, hue1, k)), vec3f(0.0), vec3f(1.0));
    color += glow * tint * exp2(-r * FALLOFF);
  }
  let x = max(color, vec3f(0.0));
  color = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14);
  color = pow(clamp(color, vec3f(0.0), vec3f(1.0)), vec3f(0.85, 0.92, 0.98));
  color *= 1.0 - smoothstep(0.5, 1.6, length(pos)) * VIGNETTE;
  color += (blueNoise(frag, floor(u.time * 24.0)) - 0.5) / 255.0;
  return vec4f(clamp(color, vec3f(0.0), vec3f(1.0)), 1.0);
}
`;

// Four taps at +/- 0.25 cell. Reading single texels avoids interpolation
// between cells and leaves the edge of every pixel sharp on Retina screens.
export const RARITY_SHADER = VERTEX + `
@group(0) @binding(0) var tScene: texture_2d<f32>;
const LUMA = vec3f(0.2126, 0.7152, 0.0722);
const PAPER = vec3f(249.0,255.0,229.0) / 255.0;

@fragment fn fragmentMain(@builtin(position) position: vec4f) -> @location(0) vec4f {
  let p = vec2i(position.xy) * 2;
  let ink = (textureLoad(tScene,p,0).rgb +
    textureLoad(tScene,p + vec2i(1,0),0).rgb +
    textureLoad(tScene,p + vec2i(0,1),0).rgb +
    textureLoad(tScene,p + vec2i(1,1),0).rgb) * 0.25;
  let intensity = smoothstep(0.055,0.89,dot(LUMA, ink));
  return vec4f(intensity * mix(vec3f(0.91), PAPER, intensity), 1.0);
}
`;
