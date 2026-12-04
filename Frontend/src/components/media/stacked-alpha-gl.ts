/** WebGL program that recombines a stacked-alpha frame (colour over matte) into RGBA. */
const VERTEX_SHADER = `
attribute vec2 a_position;
varying vec2 v_uv;
void main() {
  v_uv = a_position * 0.5 + 0.5;
  gl_Position = vec4(a_position, 0.0, 1.0);
}
`;

// Rows are clamped to texel centres inside each half so filtering never reads across the seam.
const FRAGMENT_SHADER = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D u_frame;
uniform vec2 u_colorRows;
uniform vec2 u_alphaRows;
varying vec2 v_uv;
void main() {
  float colorV = clamp(0.5 + v_uv.y * 0.5, u_colorRows.x, u_colorRows.y);
  float alphaV = clamp(v_uv.y * 0.5, u_alphaRows.x, u_alphaRows.y);
  vec3 color = texture2D(u_frame, vec2(v_uv.x, colorV)).rgb;
  float alpha = texture2D(u_frame, vec2(v_uv.x, alphaV)).g;
  gl_FragColor = vec4(color * alpha, alpha);
}
`;

export type GlResources = {
  program: WebGLProgram;
  buffer: WebGLBuffer;
  texture: WebGLTexture;
  colorRows: WebGLUniformLocation;
  alphaRows: WebGLUniformLocation;
};

function compile(gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

export function createResources(gl: WebGLRenderingContext): GlResources | null {
  const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
  const program = gl.createProgram();
  if (!vertex || !fragment || !program) {
    if (vertex) gl.deleteShader(vertex);
    if (fragment) gl.deleteShader(fragment);
    if (program) gl.deleteProgram(program);
    return null;
  }
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  const buffer = gl.createBuffer();
  const texture = gl.createTexture();
  const colorRows = gl.getUniformLocation(program, "u_colorRows");
  const alphaRows = gl.getUniformLocation(program, "u_alphaRows");
  const position = gl.getAttribLocation(program, "a_position");
  if (!gl.getProgramParameter(program, gl.LINK_STATUS) || !buffer || !texture || !colorRows || !alphaRows || position < 0) {
    gl.deleteProgram(program);
    if (buffer) gl.deleteBuffer(buffer);
    if (texture) gl.deleteTexture(texture);
    return null;
  }

  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.uniform1i(gl.getUniformLocation(program, "u_frame"), 0);
  gl.disable(gl.BLEND);
  gl.clearColor(0, 0, 0, 0);
  return { program, buffer, texture, colorRows, alphaRows };
}

