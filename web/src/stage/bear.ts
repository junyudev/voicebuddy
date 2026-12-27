// Buddy's rig: springs for the body and a pose for the paws.
import { Face, type Eyes, type Mouth } from "./face.ts";
import { apply, clamp, type Mat4, mix, multiply, rotateX, rotateY, rotateZ, scale, spring3, Spring, translate } from "./math.ts";
import type { Vec3 } from "./shape.ts";

/** Right-paw positions; the left mirrors x. `on: "head"` follows the head. */
const POSES = {
  rest: { at: [0.66, -1.12, 0.62], turn: 0.2, on: "body" },
  hold: { at: [0.5, -1.3, 0.5], turn: 0.5, on: "body" },
  ears: { at: [0.93, 0.66, 0.36], turn: 0.9, on: "head" },
  cheeks: { at: [0.78, -0.42, 0.95], turn: 0.7, on: "head" },
  cheer: { at: [1.42, 0.72, 0.35], turn: -0.5, on: "body" },
  brace: { at: [0.72, -0.35, 1.45], turn: 0.1, on: "body" },
  tucked: { at: [0.5, -0.86, 0.1], turn: 0, on: "body" },
} satisfies Record<string, { at: Vec3; turn: number; on: "head" | "body" }>;

export type Pose = keyof typeof POSES;

export interface Mood {
  eyes?: Eyes;
  mouth?: Mouth;
  pose?: Pose;
  /** 0–1: rage, and the relief after it. */
  heat?: number;
  chill?: number;
  /** How far the fur stands up, 0–1. */
  lift?: number;
}

export class Bear {
  readonly face = new Face();
  private readonly yaw = new Spring(0, 90, 13);
  private readonly pitch = new Spring(0, 90, 13);
  private readonly roll = new Spring(0, 80, 11);
  private readonly shift = spring3([0, 0, 0], 110, 12);
  private readonly squash = new Spring(1, 240, 13);
  private readonly earTurn = [new Spring(0, 200, 11), new Spring(0, 200, 11)];
  private readonly paws = [spring3(POSES.rest.at as Vec3, 130, 15), spring3(POSES.rest.at as Vec3, 130, 15)];
  private readonly pawTurn = [new Spring(0.2, 120, 14), new Spring(0.2, 120, 14)];
  private readonly heatSpring = new Spring(0, 22, 9);
  private readonly chillSpring = new Spring(0, 14, 7);
  private readonly liftSpring = new Spring(0.3, 70, 10);
  private readonly baldSpring = new Spring(0, 30, 11);
  readonly wind: Vec3 = [0, 0, 0];
  pose: Pose = "rest";
  /** Where to look, −1…1 across the page. */
  readonly gaze = { x: 0, y: 0 };
  /** Extra lean on top of the gaze. */
  readonly lean = { yaw: 0, pitch: 0, roll: 0 };
  /** 0–1, trembling. */
  shiver = 0;
  parts: Mat4[] = [];
  readonly drag: Vec3[] = Array.from({ length: 5 }, () => [0, 0, 0]);
  private last: Vec3[] = [];

  feel({ eyes, mouth, pose, heat, chill, lift }: Mood) {
    if (eyes) this.face.eyes = eyes;
    if (mouth) this.face.mouth = mouth;
    if (pose) this.pose = pose;
    if (heat !== undefined) this.heatSpring.target = heat;
    if (chill !== undefined) this.chillSpring.target = chill;
    if (lift !== undefined) this.liftSpring.target = lift;
  }

  get heat() { return clamp(this.heatSpring.value); }
  get chill() { return clamp(this.chillSpring.value) * (1 - this.heat); }
  get lift() { return this.liftSpring.value; }
  get bald() { return clamp(this.baldSpring.value); }
  set bald(value: number) { this.baldSpring.target = value; }

  /** A shove, in head units per second. */
  hit([x, y, z]: Vec3, spin = 0) {
    this.shift[0].velocity += x;
    this.shift[1].velocity += y;
    this.shift[2].velocity += z;
    this.yaw.velocity += x * 0.9;
    this.pitch.velocity += -y * 0.5 - z * 0.35;
    this.roll.velocity += spin;
    this.earTurn.forEach((ear) => (ear.velocity += Math.abs(z) * 2 + Math.abs(x)));
  }
  /** Squash down (below 1) or stretch up. */
  boing(amount: number) { this.squash.velocity += amount; }

  step(time: number, dt: number) {
    const shake = this.shiver * 0.035;
    this.yaw.target = this.gaze.x * 0.42 + this.lean.yaw;
    this.pitch.target = this.gaze.y * 0.3 + this.lean.pitch;
    this.roll.target = this.lean.roll + this.gaze.x * -0.05;
    const yaw = this.yaw.step(dt) + Math.sin(time * 61) * shake;
    const pitch = this.pitch.step(dt) + Math.sin(time * 53) * shake * 0.6;
    const roll = this.roll.step(dt) + Math.sin(time * 1.1) * 0.022;
    const [x, y, z] = this.shift.map((s) => s.step(dt));
    const bob = Math.sin(time * 1.7) * 0.035;
    const breath = Math.sin(time * 1.7 + 0.6) * 0.012;
    const tall = clamp(this.squash.step(dt), 0.5, 1.6) + breath;
    const wide = 1 / Math.sqrt(tall);
    const head = [translate([x + Math.sin(time * 71) * shake, y + bob, z]), rotateZ(roll), rotateY(yaw), rotateX(pitch), scale([wide, tall, wide])].reduce(multiply);
    const blown = clamp(-this.wind[2] * 0.16, 0, 0.9);
    const parts = [head];
    [-1, 1].forEach((side, i) => {
      const flick = this.earTurn[i].step(dt) + Math.sin(time * 0.9 + i * 2) * 0.03;
      parts.push([head, translate([side * 0.82, 0.8, -0.03]), rotateZ(-side * (0.42 + flick * 0.5)), rotateX(-blown - flick * 0.4), translate([0, 0.06, 0])].reduce(multiply));
    });
    const pose = POSES[this.pose];
    [-1, 1].forEach((side, i) => {
      const local: Vec3 = [side * pose.at[0], pose.at[1], pose.at[2]];
      const target = pose.on === "head" ? apply(head, local) : [local[0] + x * 0.4, local[1] + y * 0.3 + bob * 0.5, local[2] + z * 0.4];
      const at = this.paws[i].map((s, axis) => {
        s.target = target[axis];
        return s.step(dt);
      }) as Vec3;
      this.pawTurn[i].target = pose.turn;
      parts.push([translate([at[0] + Math.sin(time * 67 + i) * shake, at[1], at[2]]), rotateZ(-side * this.pawTurn[i].step(dt))].reduce(multiply));
    });
    this.parts = parts;
    parts.forEach((m, i) => {
      const at = apply(m, [0, 0.4, 0.4]);
      const before = this.last[i] ?? at;
      at.forEach((value, axis) => {
        const speed = clamp((value - before[axis]) / Math.max(dt, 1e-3), -14, 14) * 0.13;
        this.drag[i][axis] = mix(this.drag[i][axis], speed, 1 - Math.exp(-dt * 14));
      });
      this.last[i] = at;
    });
    this.heatSpring.step(dt);
    this.chillSpring.step(dt);
    this.liftSpring.step(dt);
    this.baldSpring.step(dt);
    this.face.draw(time, dt);
  }

  /** The mouth, in head units. */
  get mouthAt(): Vec3 { return apply(this.parts[0], [0, -0.3, 0.98]); }
  /** An ear, left or right as seen on the page. */
  earAt(side: "left" | "right"): Vec3 { return apply(this.parts[side === "left" ? 1 : 2], [0, 0, 0.2]); }
}
