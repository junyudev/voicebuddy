// The one canvas behind the page. Buddy stands in whichever [data-slot] is
// closest to the middle of the window and flies there when that changes.
import { Atlas } from "./atlas.ts";
import { Bear, type Pose } from "./bear.ts";
import { reduced } from "../dom.ts";
import { buffer, type GL, program, texture, upload, vertexArray } from "./gl.ts";
import { Loose } from "./loose.ts";
import { clamp, mix, seeded, Spring } from "./math.ts";
import { FIELD_FRAGMENT, FIELD_VERTEX, FUR_FRAGMENT, FUR_VERTEX, SKIN_FRAGMENT, SKIN_VERTEX } from "./shaders.ts";
import { growStrands, skinMesh, VISOR, type Strands, type Vec3 } from "./shape.ts";

/** Characters per strand. */
const LINKS = 3;
const FUR = ["收到", "好的", "在吗", "改一版", "辛苦了", "马上", "没问题", "稍等", "哈哈哈", "已读", "周一给", "再改改", "嗯嗯", "谢谢", "先这样", "OK", "yes", "LGTM", "ASAP", "FYI", "brb", "omw", "sure", "haha", "ok!", "nvm", "thx", "ship", "消消气", "Buddy"];

interface Ring { x: number; y: number; radius: number; strength: number; speed: number }

export interface Slot { element: HTMLElement; pose?: Pose; scale: number }

export class Stage {
  readonly bear = new Bear();
  readonly loose: Loose;
  readonly rings: Ring[] = [];
  /** Extra wind from a voice, in head units; scrolling adds its own. */
  readonly blow: Vec3 = [0, 0, 0];
  /** How far the page's dots hum on their own. */
  hum = 0.1;
  time = 0;
  /** Called every frame before drawing. */
  readonly ticks = new Set<(dt: number, time: number) => void>();
  onSlot: (slot: Slot) => void = () => {};
  place = { x: 0, y: 0, r: 1 };

  private readonly gl: GL;
  private readonly strands: Strands;
  private readonly glyphs: Float32Array;
  private readonly life: Float32Array;
  /** The order strands let go in, 0–1. */
  private readonly order: Float32Array;
  private readonly targets: Float32Array;
  private readonly buffers;
  private readonly programs;
  private readonly skinCount: number;
  private readonly atlas: Atlas;
  private readonly faceTexture;
  private readonly random = seeded(7);
  private slots: Slot[] = [];
  private slot?: Slot;
  private readonly offset = { x: new Spring(0, 46, 11), y: new Spring(0, 46, 11), r: new Spring(0, 70, 14) };
  private width = 1;
  private height = 1;
  private ratio = 1;
  private lastScroll = scrollY;
  private scrollWind = 0;
  private last = 0;
  private frame = 0;
  private slow = 0;
  private gone = 0;
  private words = new Spring(0, 9, 6);
  private visible = true;
  private pointer = { x: -9999, y: -9999, dx: 0, dy: 0 };
  private readonly hand = [0, 0, 0, 0];

  constructor(readonly canvas: HTMLCanvasElement, { strands: count = 9000 } = {}) {
    const gl = canvas.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: "high-performance" });
    if (!gl) throw new Error("WebGL2 is unavailable");
    this.gl = gl;
    this.strands = growStrands(count, this.random);
    const n = this.strands.count;
    this.glyphs = new Float32Array(n * LINKS * 2);
    this.targets = new Float32Array(n * LINKS * 4);
    this.life = new Float32Array(n * 2);
    this.order = new Float32Array(n);
    this.atlas = new Atlas(gl, 64, 20, 800);
    this.faceTexture = texture(gl);
    for (let s = 0; s < n; s++) this.write(s, FUR[Math.floor(this.random() * FUR.length)]);
    this.rankStrands();

    const corners = buffer(gl, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]));
    const skin = skinMesh();
    this.skinCount = skin.indices.length;
    const perStrand = { size: 4, divisor: LINKS };
    this.buffers = {
      glyphs: buffer(gl, this.glyphs, { dynamic: true }),
      life: buffer(gl, this.life, { dynamic: true }),
      targets: buffer(gl, this.targets, { dynamic: true }),
    };
    const skinVertices = buffer(gl, skin.vertices);
    this.programs = {
      fur: program(gl, FUR_VERTEX, FUR_FRAGMENT, ["a_corner", "a_root", "a_normal", "a_groom", "a_cell", "a_life", "a_target"]),
      skin: program(gl, SKIN_VERTEX, SKIN_FRAGMENT, ["a_position", "a_normal", "a_part"]),
      field: program(gl, FIELD_VERTEX, FIELD_FRAGMENT, ["a_corner"]),
      furArray: vertexArray(gl, [
        { buffer: corners, index: 0, size: 2 },
        { buffer: buffer(gl, this.strands.root), index: 1, ...perStrand },
        { buffer: buffer(gl, this.strands.normal), index: 2, ...perStrand },
        { buffer: buffer(gl, this.strands.groom), index: 3, ...perStrand },
        { buffer: this.buffers.glyphs, index: 4, size: 2, divisor: 1 },
        { buffer: this.buffers.life, index: 5, size: 2, divisor: LINKS },
        { buffer: this.buffers.targets, index: 6, size: 4, divisor: 1 },
      ]),
      skinArray: vertexArray(gl, [
        { buffer: skinVertices, index: 0, size: 3, stride: 28 },
        { buffer: skinVertices, index: 1, size: 3, stride: 28, offset: 12 },
        { buffer: skinVertices, index: 2, size: 1, stride: 28, offset: 24 },
      ], buffer(gl, skin.indices, { elements: true })),
      fieldArray: vertexArray(gl, [{ buffer: corners, index: 0, size: 2 }]),
    };
    this.loose = new Loose(gl, corners);

    window.addEventListener("resize", () => this.measure());
    this.measure();
    window.addEventListener("pointermove", (event) => {
      const { x, y, r } = this.place;
      this.bear.gaze.x = clamp((event.clientX - x) / (r * 3.2), -1, 1);
      this.bear.gaze.y = clamp((event.clientY - y) / (r * 3.2), -1, 1);
      this.pointer = { x: event.clientX, y: event.clientY, dx: this.pointer.dx + event.movementX, dy: this.pointer.dy + event.movementY };
    }, { passive: true });
    document.addEventListener("visibilitychange", () => this.run(!document.hidden));
    document.fonts.addEventListener("loadingdone", () => {
      this.atlas.redraw();
      this.loose.redraw();
    });
  }

  /* ---------- Fur ---------- */

  private write(strand: number, text: string) {
    const characters = [...text];
    for (let k = 0; k < LINKS; k++) {
      const at = (strand * LINKS + k) * 2;
      this.glyphs[at] = this.atlas.glyph(characters[k % characters.length]);
      this.glyphs[at + 1] = k;
    }
  }
  private rankStrands() {
    const { count, root, normal } = this.strands;
    let crown = 0;
    for (let s = 0; s < count; s++) {
      const [x, y, z, part] = root.subarray(s * 4, s * 4 + 4);
      // The top goes first, then the front; the cheeks hold on.
      this.order[s] = clamp(0.42 - y * 0.24 - z * 0.1 + (normal[s * 4 + 3] - 0.5) * 0.7 + (part > 2 ? 0.22 : 0), 0, 0.99);
      const [cx, cy] = [root[crown * 4], root[crown * 4 + 1]];
      if (part === 0 && y - Math.abs(x) * 2 - Math.abs(z) > cy - Math.abs(cx) * 2 - Math.abs(root[crown * 4 + 2])) crown = s;
    }
    // One hair in the middle never lets go. It's also the cowlick.
    this.order[crown] = 9;
    const { groom } = this.strands;
    groom.set([0.35, 1, 0.25, groom[crown * 4 + 3] * 2.6], crown * 4);
  }

  /** What people say grows into the fur. */
  feed(text: string, share = 0.12) {
    const characters = [...text.replace(/\s+/g, "")];
    if (!characters.length) return;
    const pieces = Array.from({ length: Math.ceil(characters.length / LINKS) }, (_, i) => characters.slice(i * LINKS, i * LINKS + LINKS).join(""));
    for (let i = 0; i < this.strands.count * share; i++) this.write(Math.floor(Math.random() * this.strands.count), pieces[i % pieces.length]);
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.buffers.glyphs);
    this.gl.bufferSubData(this.gl.ARRAY_BUFFER, 0, this.glyphs);
  }

  /** The share of fur that's gone, 0–1. Lower it and hair grows back. */
  get baldness() { return this.gone; }
  set baldness(share: number) {
    const next = clamp(share);
    if (Math.abs(next - this.gone) < 1e-4) return;
    const { count } = this.strands;
    for (let s = 0; s < count; s++) {
      const off = this.order[s] < next;
      const was = this.life[s * 2] > 0;
      if (off && !was) this.life[s * 2] = this.time + Math.random() * 0.12;
      if (!off && was) {
        this.life[s * 2] = 0;
        this.life[s * 2 + 1] = this.time + Math.random() * 0.5;
      }
    }
    this.gone = next;
    this.bear.bald = next;
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.buffers.life);
    this.gl.bufferSubData(this.gl.ARRAY_BUFFER, 0, this.life);
  }

  /** Lays the fur out as big words across `width` pixels around the slot, or back on Buddy. */
  spell(text: string | null, { width = this.width * 0.8, weight = 800 } = {}) {
    this.words.target = text ? 1 : 0;
    if (reduced) this.words.value = this.words.target;
    if (!text) return;
    const lines = text.split("\n");
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    const em = 120;
    const font = `${weight} ${em}px "Maple", "PingFang SC", "Microsoft YaHei", sans-serif`;
    const dress = () => {
      ctx.font = font;
      // A monospaced space is far too wide at this size.
      ctx.wordSpacing = `${-em * 0.3}px`;
    };
    dress();
    canvas.width = Math.ceil(Math.max(...lines.map((line) => ctx.measureText(line).width))) + 20;
    canvas.height = Math.ceil(lines.length * em * 1.12) + 20;
    dress();
    ctx.textBaseline = "middle";
    lines.forEach((line, i) => ctx.fillText(line, 10, 10 + em * 1.12 * (i + 0.5)));
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const inside = (x: number, y: number) => data[(Math.floor(y) * canvas.width + Math.floor(x)) * 4 + 3] > 120;
    let area = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i] > 120) area++;
    const total = this.strands.count * LINKS;
    // Fewer, larger characters read better than all of them; the rest drift off.
    const pitch = Math.max(Math.sqrt(area / Math.min(total * 0.86, 7000)), (6 * canvas.width) / width);
    const spots: [number, number][] = [];
    for (let y = pitch / 2; y < canvas.height; y += pitch) {
      for (let x = pitch / 2; x < canvas.width; x += pitch) if (inside(x, y)) spots.push([x, y]);
    }
    const unit = width / canvas.width / this.place.r;
    // Centred on the ink: a full stop leaves most of its cell empty.
    const across = spots.map(([x]) => x);
    const middle = (Math.min(...across) + Math.max(...across)) / 2;
    const order = Array.from({ length: total }, (_, i) => i).sort(() => Math.random() - 0.5);
    this.targets.fill(0);
    spots.slice(0, total).forEach(([x, y], i) => {
      this.targets.set([(x - middle) * unit, -(y - canvas.height / 2) * unit, (Math.random() - 0.5) * 0.08, pitch * unit * 1.42], order[i] * 4);
    });
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.buffers.targets);
    this.gl.bufferSubData(this.gl.ARRAY_BUFFER, 0, this.targets);
  }
  /** The first moment: characters strewn over the page gather into Buddy. */
  arrive() {
    this.settle(0);
    const { x, y, r } = this.place;
    for (let i = 0; i < this.targets.length; i += 4) {
      this.targets.set([(Math.random() * this.width * 1.1 - x) / r, (y - Math.random() * this.height * 1.1) / r, (Math.random() - 0.5) * 2, 0.05 + Math.random() * 0.12], i);
    }
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.buffers.targets);
    this.gl.bufferSubData(this.gl.ARRAY_BUFFER, 0, this.targets);
    this.words.value = 1;
    this.words.target = 0;
  }

  /** Buddy and whatever flies around him, alone, `r` px in radius on a `side` px square. */
  snapshot(side: number, r: number) {
    const { place, canvas } = this;
    const scale = r / place.r;
    [this.width, this.height, this.ratio, canvas.width, canvas.height] = [side, side, 1, side, side];
    this.place = { x: side / 2, y: side / 2, r };
    this.draw({ x: side / 2 - place.x * scale, y: side / 2 - place.y * scale, scale });
    const still = document.createElement("canvas");
    still.width = still.height = side;
    still.getContext("2d")!.drawImage(canvas, 0, 0);
    this.place = place;
    this.measure();
    this.draw();
    return still;
  }

  /* ---------- Page ---------- */

  setSlots(slots: Slot[]) {
    this.slots = slots;
    this.slot = undefined;
  }
  private slotPlace({ element, scale }: Slot) {
    const box = element.getBoundingClientRect();
    return { x: box.left + box.width / 2, y: box.top + box.height / 2, r: Math.min(box.width / 2.9, box.height / 3) * scale };
  }
  private settle(dt: number) {
    const middle = this.height * 0.5;
    let best: Slot | undefined;
    let nearest = Infinity;
    for (const slot of this.slots) {
      const box = slot.element.getBoundingClientRect();
      if (!box.width) continue;
      const away = Math.abs(box.top + box.height / 2 - middle) - (slot === this.slot ? this.height * 0.08 : 0);
      if (away < nearest) [best, nearest] = [slot, away];
    }
    if (!best) return;
    const home = this.slotPlace(best);
    if (best !== this.slot) {
      const flies = this.slot !== undefined && !reduced;
      this.offset.x.value = flies ? this.place.x - home.x : 0;
      this.offset.y.value = flies ? this.place.y - home.y : 0;
      this.offset.r.value = flies ? this.place.r - home.r : 0;
      this.slot = best;
      if (best.pose) this.bear.pose = best.pose;
      this.onSlot(best);
    }
    this.place = { x: home.x + this.offset.x.step(dt), y: home.y + this.offset.y.step(dt), r: Math.max(8, home.r + this.offset.r.step(dt)) };
  }
  /** Page pixels of a point in head units. */
  toPage([x, y, z]: Vec3) {
    const near = 5.5 / (5.5 - Math.min(z, 4.9));
    return { x: this.place.x + x * near * this.place.r, y: this.place.y - y * near * this.place.r };
  }
  get mouth() { return this.toPage(this.bear.mouthAt); }
  /** The slot Buddy stands in, or is flying to. */
  get current() { return this.slot; }

  ring(x: number, y: number, strength = 0.8, speed = 620) {
    if (reduced) return;
    this.rings.push({ x, y, radius: 0, strength, speed });
    if (this.rings.length > 8) this.rings.shift();
  }

  measure() {
    this.width = document.documentElement.clientWidth;
    this.height = innerHeight;
    // Eight million pixels keep the smallest characters sharp without filling a laptop's memory.
    this.ratio = Math.min(devicePixelRatio || 1, [2, 1.5, 1][this.slow], Math.sqrt(8e6 / (this.width * this.height)));
    this.canvas.width = Math.round(this.width * this.ratio);
    this.canvas.height = Math.round(this.height * this.ratio);
  }

  /* ---------- Loop ---------- */

  run(on: boolean) {
    cancelAnimationFrame(this.frame);
    this.visible = on;
    if (!on) return;
    this.last = performance.now();
    const loop = (now: number) => {
      if (!this.visible) return;
      this.frame = requestAnimationFrame(loop);
      const elapsed = (now - this.last) / 1000;
      this.last = now;
      this.pace(elapsed);
      this.advance(Math.min(elapsed, 0.05));
    };
    this.frame = requestAnimationFrame(loop);
  }
  // A machine that can't keep up gets fewer pixels, in two steps. A steady 30 fps is
  // what a laptop saving its battery is allowed, so that counts as keeping up.
  private budget = 0;
  private pace(elapsed: number) {
    this.budget = mix(this.budget, elapsed > 0.042 ? 1 : 0, 0.02);
    if (this.budget < 0.75 || this.slow > 1) return;
    this.slow++;
    this.budget = 0;
    this.measure();
  }

  advance(dt: number) {
    this.time += dt;
    const scrolled = scrollY - this.lastScroll;
    this.lastScroll = scrollY;
    this.scrollWind = mix(this.scrollWind, clamp(scrolled / Math.max(dt, 1e-3) / 1500, -2.2, 2.2), 1 - Math.exp(-dt * 10));
    this.settle(dt);
    this.ticks.forEach((tick) => tick(dt, this.time));
    const wind = this.bear.wind;
    const flight = [this.offset.x.velocity, -this.offset.y.velocity].map((v) => clamp((-v / Math.max(this.place.r, 1)) * 0.22, -2, 2));
    wind[0] = this.blow[0] + flight[0];
    wind[1] = this.blow[1] + flight[1] - this.scrollWind;
    wind[2] = this.blow[2];
    this.stroke(dt);
    this.bear.step(this.time, dt);
    this.words.step(dt);
    for (const ring of this.rings) {
      ring.radius += ring.speed * dt;
      ring.strength *= Math.exp(-dt * 1.7);
    }
    while (this.rings.length && this.rings[0].strength < 0.02) this.rings.shift();
    this.loose.step(dt);
    this.draw();
  }

  /** Combs the fur along the pointer's path. */
  private stroke(dt: number) {
    const { pointer, place, hand } = this;
    hand[0] = (pointer.x - place.x) / place.r;
    hand[1] = -(pointer.y - place.y) / place.r;
    const speed = (moved: number) => clamp(moved / place.r / Math.max(dt, 1e-3) * 0.42, -2.6, 2.6);
    const ease = 1 - Math.exp(-dt * 9);
    hand[2] = mix(hand[2], speed(pointer.dx), ease);
    hand[3] = mix(hand[3], speed(-pointer.dy), ease);
    pointer.dx = pointer.dy = 0;
  }
  /** Whether a page point is on Buddy's head. */
  over(x: number, y: number) {
    return this.words.value < 0.1 && Math.hypot((x - this.place.x) / 1.15, y - this.place.y) < this.place.r;
  }

  /** The page's ink for the current mood, as CSS channels. */
  get ink(): Vec3 {
    const { heat, chill } = this.bear;
    const blend = (a: Vec3, b: Vec3, t: number) => a.map((v, i) => mix(v, b[i], t)) as Vec3;
    return blend(blend([0.62, 0.58, 1], [0.36, 0.95, 0.88], chill), [1, 0.33, 0.2], heat);
  }

  private draw(lens?: { x: number; y: number; scale: number }) {
    const { gl, bear, programs, place } = this;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);

    const field = programs.field;
    field.use();
    gl.uniform2f(field.at("u_view"), this.width, this.height);
    gl.uniform1f(field.at("u_scale"), this.ratio);
    gl.uniform1f(field.at("u_time"), this.time);
    gl.uniform1f(field.at("u_scroll"), scrollY % 13);
    gl.uniform3fv(field.at("u_ink"), this.ink);
    gl.uniform1f(field.at("u_hum"), this.hum);
    const rings = new Float32Array(32);
    this.rings.forEach((ring, i) => rings.set([ring.x, ring.y, ring.radius, ring.strength], i * 4));
    gl.uniform4fv(field.at("u_rings"), rings);
    gl.bindVertexArray(programs.fieldArray);
    if (!lens) gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    const near = place.y > -place.r * 3 && place.y < this.height + place.r * 3;
    if (near || this.words.value > 0.01) {
      upload(gl, this.faceTexture, bear.face.canvas);
      const parts = new Float32Array(bear.parts.flat());
      const shared = (p: typeof programs.fur) => {
        gl.uniform2f(p.at("u_view"), this.width, this.height);
        gl.uniform3f(p.at("u_place"), place.x, place.y, place.r);
        gl.uniformMatrix4fv(p.at("u_part"), false, parts);
        gl.uniform1f(p.at("u_heat"), bear.heat);
        gl.uniform1f(p.at("u_chill"), bear.chill);
        gl.uniform1f(p.at("u_time"), this.time);
      };
      if (this.words.value < 0.42) {
        const skin = programs.skin;
        skin.use();
        shared(skin);
        gl.uniform4f(skin.at("u_visor"), VISOR.y, VISOR.w, VISOR.h, VISOR.r);
        gl.uniform2f(skin.at("u_gaze"), -bear.gaze.x * 0.16, bear.gaze.y * 0.12);
        gl.uniform1f(skin.at("u_bald"), bear.bald);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.faceTexture);
        gl.uniform1i(skin.at("u_face"), 0);
        gl.bindVertexArray(programs.skinArray);
        // As the fur leaves for the words, the body shrinks away under it.
        const shrink = 1 - clamp(this.words.value / 0.42) ** 2;
        gl.uniform3f(skin.at("u_place"), place.x, place.y, place.r * shrink);
        gl.drawElements(gl.TRIANGLES, this.skinCount, gl.UNSIGNED_SHORT, 0);
      }

      const fur = programs.fur;
      fur.use();
      shared(fur);
      gl.uniform3fv(fur.at("u_drag"), new Float32Array(bear.drag.flat()));
      gl.uniform3fv(fur.at("u_wind"), bear.wind);
      gl.uniform1f(fur.at("u_lift"), bear.lift);
      gl.uniform1f(fur.at("u_length"), Math.max(0.082, 5.4 / place.r) * Math.sqrt(9000 / this.strands.count));
      gl.uniform1f(fur.at("u_columns"), this.atlas.columns);
      gl.uniform1f(fur.at("u_words"), this.words.value);
      gl.uniform1f(fur.at("u_still"), reduced ? 1 : 0);
      gl.uniform4fv(fur.at("u_hand"), this.hand);
      gl.activeTexture(gl.TEXTURE0);
      this.atlas.bind();
      gl.uniform1i(fur.at("u_atlas"), 0);
      gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      gl.bindVertexArray(programs.furArray);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.strands.count * LINKS);
      gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    }

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    this.loose.draw(this.width, this.height, lens);
    gl.depthMask(true);
    gl.bindVertexArray(null);
  }
}
