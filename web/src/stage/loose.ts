// Loose characters in page pixels. Each one runs a small script of its own and
// is gone when the script says so.
import { Atlas } from "./atlas.ts";
import { buffer, program, vertexArray, type GL } from "./gl.ts";
import { LOOSE_FRAGMENT, LOOSE_VERTEX } from "./shaders.ts";

export interface Glyph {
  text: string;
  x: number;
  y: number;
  /** Depth in head units; the bear's face is near 1. */
  z: number;
  size: number;
  turn: number;
  stretch: number;
  color: [number, number, number];
  alpha: number;
  age: number;
  cell: number;
  tick: (glyph: Glyph, dt: number) => boolean;
}

const LIMIT = 900;
const FLOATS = 12;

export class Loose {
  private list: Glyph[] = [];
  private readonly data = new Float32Array(LIMIT * FLOATS);
  private readonly atlas: Atlas;
  private readonly program;
  private readonly instances: WebGLBuffer;
  private readonly vao: WebGLVertexArrayObject;

  constructor(private readonly gl: GL, corners: WebGLBuffer) {
    this.atlas = new Atlas(gl, 144, 14, 800);
    this.program = program(gl, LOOSE_VERTEX, LOOSE_FRAGMENT, ["a_corner", "a_place", "a_look", "a_color"]);
    this.instances = buffer(gl, this.data, { dynamic: true });
    const shared = { buffer: this.instances, size: 4, stride: FLOATS * 4, divisor: 1 };
    this.vao = vertexArray(gl, [
      { buffer: corners, index: 0, size: 2 },
      { ...shared, index: 1, offset: 0 },
      { ...shared, index: 2, offset: 16 },
      { ...shared, index: 3, offset: 32 },
    ]);
  }

  redraw() { this.atlas.redraw(); }

  add(glyph: Partial<Glyph> & Pick<Glyph, "text" | "x" | "y" | "tick">) {
    if (this.list.length >= LIMIT) this.list.shift();
    const full: Glyph = { z: 2, size: 24, turn: 0, stretch: 1, color: [1, 1, 1], alpha: 1, age: 0, cell: this.atlas.glyph(glyph.text), ...glyph };
    this.list.push(full);
    return full;
  }
  clear() { this.list = []; }

  step(dt: number) {
    this.list = this.list.filter((glyph) => {
      glyph.age += dt;
      return glyph.tick(glyph, dt);
    });
  }

  /** `lens` moves and scales page pixels, for a still of its own size. */
  draw(width: number, height: number, lens = { x: 0, y: 0, scale: 1 }) {
    if (!this.list.length) return;
    const { gl, data } = this;
    this.list.sort((a, b) => a.z - b.z);
    this.list.forEach((g, i) => data.set([g.x * lens.scale + lens.x, g.y * lens.scale + lens.y, g.size * lens.scale, g.z, g.turn, g.cell, g.stretch, 0, ...g.color, g.alpha], i * FLOATS));
    gl.bindBuffer(gl.ARRAY_BUFFER, this.instances);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, this.list.length * FLOATS);
    this.program.use();
    gl.activeTexture(gl.TEXTURE0);
    this.atlas.bind();
    gl.uniform1i(this.program.at("u_atlas"), 0);
    gl.uniform2f(this.program.at("u_view"), width, height);
    gl.uniform1f(this.program.at("u_columns"), this.atlas.columns);
    gl.bindVertexArray(this.vao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.list.length);
  }
}
