// Circular light field for the portrait. Positions are measured in portrait radii.
const vertex = `#version 300 es
out vec2 position;
void main() {
  vec2 corner = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  vec2 clip = corner * 2.0 - 1.0;
  position = clip * vec2(3.0, -3.0);
  gl_Position = vec4(clip, 0., 1.);
}`;

const fragment = `#version 300 es
precision highp float;
in vec2 position;
out vec4 pixel;
// Port of vgpu Triangle LED Hero's direct raycast and floor passes.
// MIT (c) 2025 Vercel, Inc. See public/VGPU-LICENSE.txt.
uniform vec3 leds[72];
uniform float colour, dark;
const float PI = 3.14159265;
const float RADIUS = 720. * (180. / 630.) * .4;
const vec3 LUMA = vec3(.2126, .7152, .0722);

float noiseAt(vec2 p) {
  return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715))));
}

vec3 radiance(vec2 p, float r, float jitter) {
  // Only cast rays within the angular span of the portrait. The two
  // tangent rays delimit the interval, replacing the triangle vertices.
  float extent = asin(1. / r);
  float stepAngle = extent * 2. / 24.;
  float start = -extent + stepAngle * (.5 + jitter);
  vec2 inward = -p / r;
  vec2 dir = mat2(cos(start),sin(start),-sin(start),cos(start)) * inward;
  mat2 rotate = mat2(cos(stepAngle),sin(stepAngle),-sin(stepAngle),cos(stepAngle));
  vec3 sum = vec3(0.);
  for (int i=0; i<24; i++) {
    float projection = -dot(p, dir);
    float t = projection - sqrt(max(0., projection*projection - r*r + 1.));
    vec2 hit = p + dir*t;
    float index = fract(atan(-hit.x,-hit.y)/(2.*PI)) * 72.;
    float distancePx = t * RADIUS;
    sum += leds[min(71,int(index))] * exp(-2. * distancePx / 720.) / max(1.,distancePx);
    dir = rotate * dir;
  }
  return sum * (50. / 24.);
}

vec3 tonemap(vec3 x) {
  // Lottes with HDR max 8, mid-in .18 and mid-out .267.
  vec3 mapped = pow(x, vec3(1.6)) / (pow(x, vec3(1.6*.977))*1.07303971 + .16741994);
  return clamp(pow(mapped, vec3(1./2.2)) * 1.05 - .025, 0., 1.);
}

void main() {
  float r = length(position);
  if (r < .99 || r >= 3.) {pixel = vec4(0.); return;}
  float gap = max(0., r - 1.);
  vec2 p = position * max(1., 1.00001/r);
  float jitter = (noiseAt(gl_FragCoord.xy) - .5) * .7;
  vec3 light = radiance(p, max(r,1.00001), jitter);
  float energy = dot(light, LUMA);
  float band = pow(max(0., 1. - gap/.046),4.);
  float rim = clamp((energy - 2.74)/(5. - 2.74),0.,1.) * band * 1.2;
  float tail = .65 * pow(clamp(energy / 8.85,0.,1.),.05);
  float strength = 1. - (1. - min(rim,1.)) * (1. - tail) + max(0.,rim - 1.);
  float grain = .3 * (noiseAt(gl_FragCoord.xy) + noiseAt(floor(gl_FragCoord.xy*2.12))
                      + noiseAt(floor(gl_FragCoord.xy*3.15)));
  vec3 hdr = max(mix(vec3(energy),light,1. + strength),vec3(0.));
  vec3 rgb = tonemap(hdr * (1. - .5*grain) * strength * .25);

  // Composite the dark-scene light over the page, fading at the canvas bounds.
  float alpha = max(max(rgb.r,rgb.g),rgb.b);
  vec3 tint = rgb / max(.0001,alpha);
  float ink = (1. - dark) * (1. - colour);
  tint = mix(tint,vec3(.15,.19,.31),ink);
  pixel = vec4(tint,alpha * (1. - .48*ink) * (1. - smoothstep(.75,2.,gap)));
}`;

// CSS handles browsers without WebGL2, including a lost graphics context.
export function makeGlow(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', { antialias:false, depth:false, premultipliedAlpha:false });
  const program = gl?.createProgram();
  if (!gl || !program) return;
  for (const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]] as const) {
    const shader = gl.createShader(type);
    if (!shader) return;
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return;
  }
  gl.useProgram(program);
  const uniform = (name:string) => gl.getUniformLocation(program,name);
  const leds = uniform('leds[0]'), colour = uniform('colour'), dark = uniform('dark');
  return (rgb:Float32Array, tint:number, isDark:boolean) => {
    gl.uniform3fv(leds,rgb);
    gl.uniform1f(colour,tint);
    gl.uniform1f(dark,Number(isDark));
    gl.drawArrays(gl.TRIANGLES,0,3);
  };
}
