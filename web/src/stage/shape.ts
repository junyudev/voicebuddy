// Buddy's body, from the app icon's outline (scripts/voicebuddy-icons.py) blown up
// into 3D. One unit is half the head's height; y is up and z faces the visitor.
// Parts are star-shaped, so a radius per direction is enough for both the skin
// mesh and the strands that grow on it.

export type Vec3 = [number, number, number];

export const HEAD = 0;
export const EAR_L = 1;
export const EAR_R = 2;
export const PAW_L = 3;
export const PAW_R = 4;
export const PARTS = 5;

/** The visor's outline on the head's front, in head units: centre y, half size, corner radius. */
export const VISOR = { y: -0.13, w: 0.86, h: 0.6, r: 0.55 };

const HEAD_BOX: Vec3 = [1.19, 1.0, 0.94];
const HEAD_ROUND = 0.88;
const EAR: Vec3 = [0.37, 0.37, 0.24];
const PAW: Vec3 = [0.29, 0.25, 0.24];

const headDistance = (x: number, y: number, z: number) => {
  const qx = Math.abs(x) - HEAD_BOX[0] + HEAD_ROUND;
  const qy = Math.abs(y) - HEAD_BOX[1] + HEAD_ROUND;
  const qz = Math.abs(z) - HEAD_BOX[2] + HEAD_ROUND;
  const outside = Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0));
  return outside + Math.min(Math.max(qx, qy, qz), 0) - HEAD_ROUND;
};

const headRadius = ([x, y, z]: Vec3) => {
  let near = 0.5;
  let far = 2;
  for (let i = 0; i < 14; i++) {
    const mid = (near + far) / 2;
    if (headDistance(x * mid, y * mid, z * mid) > 0) far = mid;
    else near = mid;
  }
  return far;
};

const ellipsoidRadius = ([a, b, c]: Vec3) => ([x, y, z]: Vec3) => 1 / Math.hypot(x / a, y / b, z / c);

const LIMB = [EAR, EAR, PAW, PAW];
const RADIUS = [headRadius, ...LIMB.map(ellipsoidRadius)];

export const visorDistance = (x: number, y: number) => {
  const qx = Math.abs(x) - VISOR.w + VISOR.r;
  const qy = Math.abs(y - VISOR.y) - VISOR.h + VISOR.r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - VISOR.r;
};

const direction = (u: number, v: number): Vec3 => {
  const theta = u * Math.PI * 2;
  const phi = v * Math.PI;
  return [Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta)];
};
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: Vec3): Vec3 => {
  const length = Math.hypot(...a) || 1;
  return [a[0] / length, a[1] / length, a[2] / length];
};

const surface = (part: number, u: number, v: number): Vec3 => {
  const d = direction(u, v);
  const r = RADIUS[part](d);
  return [d[0] * r, d[1] * r, d[2] * r];
};
/** The normal at a point of the surface: which way the shape's distance grows. */
const normalAt = (part: number, [x, y, z]: Vec3): Vec3 => {
  if (part !== HEAD) {
    const [a, b, c] = LIMB[part - 1];
    return unit([x / a ** 2, y / b ** 2, z / c ** 2]);
  }
  const past = (value: number, half: number) => Math.sign(value) * Math.max(Math.abs(value) - half + HEAD_ROUND, 0);
  return unit([past(x, HEAD_BOX[0]), past(y, HEAD_BOX[1]), past(z, HEAD_BOX[2])]);
};

/** The skin under the fur: position, normal and part per vertex. */
export function skinMesh() {
  const vertices: number[] = [];
  const indices: number[] = [];
  for (let part = 0; part < PARTS; part++) {
    const columns = part === HEAD ? 72 : 28;
    const rows = part === HEAD ? 48 : 18;
    const base = vertices.length / 7;
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= columns; i++) {
        const p = surface(part, i / columns, j / rows);
        vertices.push(...p, ...normalAt(part, p), part);
      }
    }
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < columns; i++) {
        const a = base + j * (columns + 1) + i;
        indices.push(a, a + 1, a + columns + 1, a + 1, a + columns + 2, a + columns + 1);
      }
    }
  }
  return { vertices: new Float32Array(vertices), indices: new Uint16Array(indices) };
}

export interface Strands {
  count: number;
  /** x, y, z, part */
  root: Float32Array;
  /** normal xyz, seed */
  normal: Float32Array;
  /** groom direction xyz, length */
  groom: Float32Array;
}

/** Evenly spread roots over every part, leaving the visor bare. */
export function growStrands(count: number, random: () => number): Strands {
  const cells: { part: number; u: number; v: number; du: number; dv: number; area: number }[] = [];
  for (let part = 0; part < PARTS; part++) {
    const columns = part === HEAD ? 80 : 30;
    const rows = part === HEAD ? 52 : 20;
    // Paws and ears are small and close to the eye, so they get denser fur.
    const weight = part === HEAD ? 1 : 1.35;
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < columns; i++) {
        const [u, v, du, dv] = [i / columns, j / rows, 1 / columns, 1 / rows];
        const a = surface(part, u, v);
        const area = Math.hypot(...cross(sub(surface(part, u + du, v), a), sub(surface(part, u, v + dv), a)));
        const [x, y, z] = surface(part, u + du / 2, v + dv / 2);
        if (part === HEAD && z > 0.2 && visorDistance(x, y) < -0.05) continue;
        cells.push({ part, u, v, du, dv, area: area * weight });
      }
    }
  }
  const total = cells.reduce((sum, cell) => sum + cell.area, 0);
  const root: number[] = [];
  const normal: number[] = [];
  const groom: number[] = [];
  let carry = 0;
  for (const cell of cells) {
    carry += (cell.area / total) * count;
    while (carry >= 1) {
      carry -= 1;
      const u = cell.u + random() * cell.du;
      const v = cell.v + random() * cell.dv;
      const p = surface(cell.part, u, v);
      if (cell.part === HEAD && p[2] > 0.2 && visorDistance(p[0], p[1]) < 0.015) continue;
      const n = normalAt(cell.part, p);
      // Combed out from the crown and down; the ears and paws fan outward.
      const flow: Vec3 = cell.part === HEAD ? [p[0] * 0.85, -0.75 + p[1] * 0.25, p[2] * 0.25] : [p[0] * 1.6, p[1] * 1.6 - 0.12, -0.25];
      const along = dot(flow, n);
      const t = unit([flow[0] - n[0] * along + (random() - 0.5) * 0.3, flow[1] - n[1] * along, flow[2] - n[2] * along + (random() - 0.5) * 0.2]);
      root.push(...p, cell.part);
      normal.push(...n, random());
      // Shorter around the visor so the face stays clear.
      const near = cell.part === HEAD && p[2] > 0 ? Math.min(Math.max(visorDistance(p[0], p[1]) / 0.3, 0), 1) : 1;
      const size = cell.part === HEAD ? 0.55 + 0.45 * near : 0.72;
      groom.push(...t, size * (0.8 + random() * 0.45));
    }
  }
  return { count: root.length / 4, root: new Float32Array(root), normal: new Float32Array(normal), groom: new Float32Array(groom) };
}
