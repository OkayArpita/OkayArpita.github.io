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
uniform vec2 pointer;
uniform float phase, hover, colour, dark;

float grain(vec2 p) {
  return fract(52.982 * fract(dot(p, vec2(.06711056, .00583715)))) - .5;
}

void main() {
  float r = length(position);
  if (r < .98 || r > 3.) {pixel = vec4(0.); return;}
  vec2 normal = position / r;
  float gap = max(0., r - 1.);
  float angle = atan(normal.y,normal.x);
  float wave = angle - phase;

  // A broad rotating light and a pair of shorter, slower highlights.
  float idle = .52 + .28*cos(wave) + .22*cos(2.*wave + phase*.83)
                    + .08*sin(wave*4. - phase*1.4);
  float facing = dot(normal, pointer);
  float proximity = 1.-smoothstep(.08,2.18,length(pointer-normal));
  float focused = .05 + .95*max(proximity,1.-smoothstep(.05, .88,length(pointer)));
  focused *= mix(.22,1.,smoothstep(-.174,0.,facing + .22));
  float brightness = mix(clamp(idle,.05,1.),focused,hover);

  // Separate a narrow rim from the diffuse, grainy tail.
  float noise = grain(gl_FragCoord.xy);
  float rim = pow(1.-smoothstep(0.,.21,gap),4.) * 1.2;
  float soft = .65 * exp(-2.85*gap) + .16 * exp(-1.55*gap);
  float energy = (rim + soft) * brightness * (1. + noise*.15);
  float alpha = (1.-exp(-1.65*energy)) * (1.-smoothstep(1.4,2.,gap));

  // The RGB emitters stay in place while the light source moves.
  vec3 sectors = vec3(dot(normal,vec2(-.866,-.5)),normal.y,dot(normal,vec2(.866,-.5)));
  vec3 weights = pow(max(.5 + .5*sectors, vec3(0.)), vec3(3.));
  vec3 rgb = mat3(vec3(.896269,.027321,.051269),vec3(0.,.40724,.048172),
                  vec3(0.,.278894,1.)) * weights;
  rgb = sqrt(rgb / max(.001, max(max(rgb.r,rgb.g),rgb.b)));
  rgb = mix(rgb, vec3(1.), .36*smoothstep(.28,1.6,energy));
  vec3 mono = mix(vec3(.18,.21,.28), vec3(1.),dark);
  vec3 light = mix(mono,rgb,colour);
  float strength = mix(.52 + .48*colour,1.,dark);
  pixel = vec4(light,alpha*strength);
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
  const pointer = uniform('pointer'), phase = uniform('phase'), hover = uniform('hover');
  const colour = uniform('colour'), dark = uniform('dark');
  return (x:number, y:number, angle:number, amount:number, tint:number, isDark:boolean) => {
    gl.uniform2f(pointer,x,y);
    gl.uniform1f(phase,angle);
    gl.uniform1f(hover,amount);
    gl.uniform1f(colour,tint);
    gl.uniform1f(dark,Number(isDark));
    gl.drawArrays(gl.TRIANGLES,0,3);
  };
}
