// Compile a full-screen pass. Both effects retain a CSS fallback.
export function createPass(canvas: HTMLCanvasElement, vertex: string, fragment: string) {
  const gl = canvas.getContext('webgl2', {
    antialias: false,
    depth: false,
    alpha: true,
    premultipliedAlpha: true,
  });
  const program = gl?.createProgram();
  if (!gl || !program) return;
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return;
  }
  gl.useProgram(program);
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  return { gl, uniform };
}
