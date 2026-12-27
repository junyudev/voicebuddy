// Characters drawn once into a square grid of cells, on demand. Each goes to the
// GPU by itself: sending the whole grid stalls Safari for a tenth of a second.
import { texture, type GL } from "./gl.ts";

export const FONT = '"Maple", ui-monospace, "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", monospace';

export class Atlas {
  private readonly ctx;
  private readonly cells = new Map<string, number>();
  private readonly handle;
  private stale = true;
  private next = 0;

  constructor(private readonly gl: GL, private readonly cell: number, readonly columns: number, private readonly weight: number) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = cell;
    this.ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    this.handle = texture(gl);
    const side = cell * columns;
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, side, side, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  }

  /** The cell of a character. A full atlas starts over from its oldest cells. */
  glyph(text: string) {
    const known = this.cells.get(text);
    if (known !== undefined) return known;
    const index = this.next++ % (this.columns * this.columns);
    for (const [key, value] of this.cells) if (value === index) this.cells.delete(key);
    this.cells.set(text, index);
    this.draw(text, index);
    return index;
  }
  private draw(text: string, index: number) {
    const { ctx, gl, cell } = this;
    const wide = /[^\u0000-\u024f]/.test(text);
    ctx.clearRect(0, 0, cell, cell);
    ctx.fillStyle = "#fff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `${this.weight} ${cell * (wide ? 0.86 : 0.92)}px ${FONT}`;
    // Latin sits higher, so that g and y keep their tails.
    ctx.fillText(text, cell / 2, cell * (wide ? 0.53 : 0.48), cell * 0.98);
    gl.bindTexture(gl.TEXTURE_2D, this.handle);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, (index % this.columns) * cell, Math.floor(index / this.columns) * cell, gl.RGBA, gl.UNSIGNED_BYTE, ctx.canvas);
    this.stale = true;
  }

  /** Draws every known character again, after a web font arrives. */
  redraw() { this.cells.forEach((index, text) => this.draw(text, index)); }

  bind() {
    const { gl } = this;
    gl.bindTexture(gl.TEXTURE_2D, this.handle);
    if (this.stale) gl.generateMipmap(gl.TEXTURE_2D);
    this.stale = false;
    return this.handle;
  }
}
