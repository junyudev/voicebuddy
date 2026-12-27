// The visor's screen: two eyes and a mouth, each a closed outline that melts
// from one shape into the next.
import { clamp, Spring } from "./math.ts";

type Point = [number, number];
const N = 40;
const loop = (at: (t: number) => Point): Point[] => Array.from({ length: N }, (_, i) => at(i / N));

const superellipse = (rx: number, ry: number, power = 2): Point[] =>
  loop((t) => {
    const a = t * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    return [Math.sign(c) * Math.abs(c) ** (2 / power) * rx, Math.sign(s) * Math.abs(s) ** (2 / power) * ry];
  });
const capsule = (rx: number, ry: number): Point[] =>
  loop((t) => {
    const a = t * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const r = Math.min(rx, ry);
    return [c * r + Math.sign(c) * (rx - r) * Math.min(1, Math.abs(c) * 8), s * r + Math.sign(s) * (ry - r) * Math.min(1, Math.abs(s) * 8)];
  });
/** A stroke of constant width along a path, as an outline. */
const stroke = (path: (t: number) => Point, width: number): Point[] =>
  loop((t) => {
    const there = t < 0.5;
    const u = clamp(there ? t * 2 : 2 - t * 2, 0.0001, 0.9999);
    const [x, y] = path(u);
    const [ax, ay] = path(clamp(u - 0.01));
    const [bx, by] = path(clamp(u + 0.01));
    const length = Math.hypot(bx - ax, by - ay) || 1;
    const taper = Math.min(1, Math.sqrt(clamp(Math.min(u, 1 - u) * 12)));
    const side = (there ? 1 : -1) * width * 0.5 * taper;
    return [x - ((by - ay) / length) * side, y + ((bx - ax) / length) * side];
  });
const chevron = (direction: 1 | -1): Point[] => stroke((t) => [direction * (t < 0.5 ? -18 + t * 72 : 18 - (t - 0.5) * 72), -26 + t * 52], 15);
const cut = (points: Point[], slope: number, level: number): Point[] => points.map(([x, y]) => [x, Math.max(y, level + slope * x)]);

/** Left-eye outlines in screen pixels; the right eye mirrors x. */
const EYES = {
  open: capsule(17, 35),
  wide: superellipse(29, 33, 2.2),
  soft: capsule(18, 26),
  angry: cut(capsule(21, 32), 0.75, -9),
  flat: capsule(24, 7),
  asleep: stroke((t) => [-25 + t * 50, 6 + Math.sin(t * Math.PI) * 11], 10),
  happy: stroke((t) => [-26 + t * 52, 10 - Math.sin(t * Math.PI) * 28], 15),
  wince: chevron(1),
  dizzy: stroke((t) => {
    const a = t * Math.PI * 4.6;
    return [Math.cos(a) * (4 + t * 24), Math.sin(a) * (4 + t * 24)];
  }, 8),
  heart: loop((t) => {
    const a = t * Math.PI * 2;
    return [Math.sin(a) ** 3 * 30, -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * 1.9];
  }),
  star: loop((t) => {
    const a = t * Math.PI * 2 - Math.PI / 2;
    const r = 14 + 20 * Math.abs(Math.cos(a * 2)) ** 3;
    return [Math.cos(a) * r, Math.sin(a) * r];
  }),
} satisfies Record<string, Point[]>;

const MOUTHS = {
  none: capsule(0.5, 0.5),
  smile: stroke((t) => [-17 + t * 34, Math.sin(t * Math.PI) * 11], 8),
  flat: capsule(16, 4),
  wobble: stroke((t) => [-30 + t * 60, Math.sin(t * Math.PI * 5) * 6], 8),
  small: superellipse(9, 11),
  round: superellipse(20, 24),
  yell: superellipse(42, 34, 2.6),
  chew: superellipse(26, 9, 2.4),
  vacuum: superellipse(76, 62, 2.2),
} satisfies Record<string, Point[]>;

export type Eyes = keyof typeof EYES;
export type Mouth = keyof typeof MOUTHS;

export const FACE_W = 344;
export const FACE_H = 240;

export class Face {
  readonly canvas = document.createElement("canvas");
  // Read back every frame, so it stays off the GPU: Safari takes 10 ms to fetch it otherwise.
  private readonly ctx = this.canvas.getContext("2d", { willReadFrequently: true })!;
  private eye: Point[] = EYES.open.map((p) => [...p]);
  private lip: Point[] = MOUTHS.none.map((p) => [...p]);
  private readonly mouthSize = new Spring(0, 260, 20);
  private readonly drop = new Spring(0, 200, 20);
  eyes: Eyes = "open";
  mouth: Mouth = "none";
  /** 0–1, opens the mouth and stretches the eyes with a voice. */
  level = 0;
  /** Text shown instead of the face. */
  text = "";
  private blinkAt = 2;

  constructor() {
    this.canvas.width = FACE_W;
    this.canvas.height = FACE_H;
  }

  draw(time: number, dt: number) {
    const { ctx } = this;
    const follow = 1 - Math.exp(-dt * 22);
    const melt = (from: Point[], to: Point[]) =>
      from.forEach((p, i) => {
        p[0] += (to[i][0] - p[0]) * follow;
        p[1] += (to[i][1] - p[1]) * follow;
      });
    melt(this.eye, EYES[this.eyes]);
    melt(this.lip, MOUTHS[this.mouth]);
    this.mouthSize.target = this.mouth === "none" ? 0 : 1;
    this.drop.target = this.mouth === "none" ? 0 : this.mouth === "vacuum" ? -46 : -20;
    const grown = Math.max(0, this.mouthSize.step(dt));
    const drop = this.drop.step(dt);

    if (time > this.blinkAt) this.blinkAt = time + 2.2 + Math.random() * 3.4;
    const blinks = this.eyes === "open" || this.eyes === "soft" || this.eyes === "wide";
    const lid = blinks ? clamp(Math.abs(this.blinkAt - time - 0.09) / 0.09, 0.08, 1) : 1;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, FACE_W, FACE_H);
    ctx.fillStyle = "#f6f4ff";
    if (this.text) {
      ctx.font = `800 ${Math.min(120, (FACE_W * 0.8) / Math.max(1, [...this.text].length * 0.95))}px "Maple", "PingFang SC", monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(this.text, FACE_W / 2, FACE_H / 2 + 6);
      return;
    }
    const trace = (points: Point[], x: number, y: number, sx: number, sy: number) => {
      ctx.beginPath();
      points.forEach(([px, py], i) => (i ? ctx.lineTo(x + px * sx, y + py * sy) : ctx.moveTo(x + px * sx, y + py * sy)));
      ctx.closePath();
      ctx.fill();
    };
    const spread = this.mouth === "vacuum" ? 96 : 62;
    const shrink = this.mouth === "vacuum" ? 0.62 : 1;
    const stretch = (1 + this.level * 0.28) * lid * shrink;
    for (const side of [-1, 1]) trace(this.eye, FACE_W / 2 + side * spread, FACE_H / 2 + 6 + drop, -side * shrink, stretch);
    if (grown > 0.02) {
      const y = FACE_H / 2 + (this.mouth === "vacuum" ? 34 : 52);
      const open = 1 + this.level * 0.7;
      trace(this.lip, FACE_W / 2, y, grown, grown * open);
      if (this.mouth === "vacuum" || this.mouth === "yell") {
        // An open mouth is a hole with everything going down it.
        ctx.fillStyle = "#000";
        trace(this.lip, FACE_W / 2, y, grown * 0.86, grown * open * 0.82);
        ctx.strokeStyle = this.mouth === "vacuum" ? "#5c4bd8" : "#4a2050";
        ctx.lineWidth = 5;
        ctx.beginPath();
        for (let i = 0; i < 90; i++) {
          const a = i * 0.21 - time * 9;
          const r = (i / 90) * 0.8;
          const [rx, ry] = this.mouth === "vacuum" ? [76, 62] : [38, 28];
          ctx[i ? "lineTo" : "moveTo"](FACE_W / 2 + Math.cos(a) * r * rx * grown, y + Math.sin(a) * r * ry * grown * open);
        }
        ctx.stroke();
      }
    }
  }
}
