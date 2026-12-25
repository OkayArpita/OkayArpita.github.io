#version 300 es
// Port of vgpu's Holographic Card, MIT (c) 2025 Vercel, Inc.
// https://vgpu.sh/examples/holographic-card • public/VGPU-LICENSE.txt
precision highp float;
in vec2 uv;
out vec4 pixel;
uniform vec2 pointer, tilt, size;
uniform vec4 cover;

vec3 wavelength(float w) {
  vec3 response = (w - vec3(.610,.545,.460)) / vec3(.045,.038,.032);
  return exp(-.5 * response * response) * smoothstep(.38,.41,w) * (1. - smoothstep(.70,.78,w));
}

vec3 diffraction(vec2 across, vec2 lightView) {
  float path = 1.65 * abs(dot(lightView, across));
  float along = dot(lightView, vec2(-across.y,across.x));
  return (wavelength(path) + wavelength(path/2.)/4. + wavelength(path/3.)/9.) * exp(-along*along/.36);
}

float etchedPhase(vec2 p) {
  vec2 q = p + vec2(.085*sin(7.*p.y + sin(4.*p.x)), .07*sin(6.*p.x - 3.*p.y)) - vec2(.13,.08);
  float r = length(q * vec2(1.,.76));
  return r*142. + 1.7*sin(3.*atan(q.y,q.x) + 8.*r);
}

float engraving(float phase) {
  return 1. - smoothstep(.04, .04 + clamp(fwidth(phase),.02,.9),abs(sin(phase)));
}

void main() {
  vec2 halfSize = vec2(.64, .64*size.y/size.x);
  vec2 p = (2.*uv - 1.) * halfSize;
  vec2 center = pointer * halfSize;
  vec2 delta = p - center;
  float sweep = dot(delta,vec2(.72,.52)) + .08*sin(p.y*4. + p.x*3.);
  float glint = exp(-sweep*sweep/(.085*.085));
  vec2 spot = delta * vec2(1.05,.72);
  float spotlight = exp(-dot(spot,spot)*2.6);
  float light = exp(-sweep*sweep/(.36*.36)) * spotlight;
  vec2 lightView = normalize(vec3(-delta,1.2)).xy + normalize(vec3(-p,3.)).xy - tilt*2.;
  float phase = etchedPhase(p);
  vec2 gradient = vec2(dFdx(phase),-dFdy(phase));
  vec2 across = gradient / max(length(gradient),.00001);
  vec3 spectrum = diffraction(across,lightView);
  float hue = dot(lightView,vec2(.48,-.32)) + p.y*.32 + phase*.003;
  vec3 pearl = vec3(.55,.52,.64) + vec3(.43,.40,.34)*cos(6.283185*(hue+vec3(.05,.38,.63)));
  float noise = fract(sin(dot(floor(uv*size),vec2(127.1,311.7))) * 43758.545);
  vec3 shine = pearl * light * .24 + (.5*pearl+.5)*glint*spotlight*.12;
  shine += pearl * pow(noise,24.) * glint * spotlight * .22;

  // Keep the photograph intact. Its clear coating catches only the moving glint.
  vec2 edge = min(uv-cover.xy,cover.zw-uv)*size;
  float dist = min(edge.x,edge.y);
  float photo = smoothstep(-1.,1.,dist);
  float echo = engraving(etchedPhase(p - vec2(.007,-.004) - tilt*.012));
  float reveal = .06 + .24*spotlight + 1.15*light;
  vec3 foil = engraving(phase)*.65*(vec3(.12,.14,.18) + pearl*.65 + spectrum*.12);
  foil += echo*.145*(pearl+spectrum*.2);
  vec2 grid = fract(p*20.) - .5;
  foil += .17*(1.-smoothstep(.015,.05,length(grid)));
  vec3 reflection = shine + reveal*foil;
  // Dim the engraving underneath the description for contrast.
  float text = smoothstep(cover.w,cover.w+.06,uv.y);
  float margin = min(uv.x,1.-uv.x);
  float attenuation = 1.-.66*text*smoothstep(.01,.14,margin);
  vec3 result = mix(reflection*attenuation,shine*.39,photo);
  pixel = vec4(result,1.);
}
