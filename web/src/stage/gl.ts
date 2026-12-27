// The few WebGL2 helpers the stage needs.

export type GL = WebGL2RenderingContext;

export interface Program {
  use(): void;
  at(name: string): WebGLUniformLocation | null;
}

export function program(gl: GL, vertex: string, fragment: string, attributes: string[]): Program {
  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, `#version 300 es\nprecision highp float;\n${source}`);
    gl.compileShader(shader);
    return shader;
  };
  const handle = gl.createProgram()!;
  const shaders = [compile(gl.VERTEX_SHADER, vertex), compile(gl.FRAGMENT_SHADER, fragment)];
  shaders.forEach((shader) => gl.attachShader(handle, shader));
  attributes.forEach((name, i) => gl.bindAttribLocation(handle, i, name));
  gl.linkProgram(handle);
  if (!gl.getProgramParameter(handle, gl.LINK_STATUS)) {
    throw new Error(shaders.map((shader) => gl.getShaderInfoLog(shader)).join("\n") + gl.getProgramInfoLog(handle));
  }
  shaders.forEach((shader) => gl.deleteShader(shader));
  const locations = new Map<string, WebGLUniformLocation | null>();
  return {
    use: () => gl.useProgram(handle),
    at(name) {
      if (!locations.has(name)) locations.set(name, gl.getUniformLocation(handle, name));
      return locations.get(name)!;
    },
  };
}

export interface Attribute {
  buffer: WebGLBuffer;
  index: number;
  size: number;
  stride?: number;
  offset?: number;
  divisor?: number;
}

export function vertexArray(gl: GL, attributes: Attribute[], elements?: WebGLBuffer) {
  const vao = gl.createVertexArray()!;
  gl.bindVertexArray(vao);
  for (const { buffer, index, size, stride = 0, offset = 0, divisor = 0 } of attributes) {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.enableVertexAttribArray(index);
    gl.vertexAttribPointer(index, size, gl.FLOAT, false, stride, offset);
    gl.vertexAttribDivisor(index, divisor);
  }
  if (elements) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, elements);
  gl.bindVertexArray(null);
  return vao;
}

export function buffer(gl: GL, data: Float32Array | Uint16Array, { dynamic = false, elements = false } = {}) {
  const target = elements ? gl.ELEMENT_ARRAY_BUFFER : gl.ARRAY_BUFFER;
  const handle = gl.createBuffer()!;
  gl.bindBuffer(target, handle);
  gl.bufferData(target, data, dynamic ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
  return handle;
}

/** A mipmapped texture, bound and still empty. */
export function texture(gl: GL) {
  const handle = gl.createTexture()!;
  gl.bindTexture(gl.TEXTURE_2D, handle);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  return handle;
}

export function upload(gl: GL, handle: WebGLTexture, source: HTMLCanvasElement) {
  gl.bindTexture(gl.TEXTURE_2D, handle);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  gl.generateMipmap(gl.TEXTURE_2D);
}
