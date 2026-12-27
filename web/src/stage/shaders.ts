// Everything Buddy is made of. Positions are in head units until `project`
// puts them on the page: u_place is the head's centre and radius in CSS pixels.

const COMMON = `
uniform vec2 u_view;
uniform vec3 u_place;
const float CAMERA = 5.5;
vec4 project(vec3 p) {
  float near = CAMERA / (CAMERA - min(p.z, CAMERA - .6));
  vec2 px = u_place.xy + vec2(p.x, -p.y) * near * u_place.z;
  return vec4(px / u_view * vec2(2., -2.) + vec2(-1., 1.), clamp(-p.z * .12, -.98, .98), 1.);
}`;

// Ink on paper: five stops from shadow to highlight for each temperature.
const INK = `
uniform float u_heat;
uniform float u_chill;
vec3 stops(vec3 a, vec3 b, vec3 c, vec3 d, vec3 e, float t) {
  t = clamp(t, 0., 1.) * 4.;
  return t < 1. ? mix(a, b, t) : t < 2. ? mix(b, c, t - 1.) : t < 3. ? mix(c, d, t - 2.) : mix(d, e, t - 3.);
}
vec3 ink(float t, float heat, float chill) {
  vec3 calm = stops(vec3(.075,.05,.23), vec3(.22,.17,.66), vec3(.47,.43,.98), vec3(.80,.78,1.), vec3(1.), t);
  vec3 hot = stops(vec3(.20,.01,.03), vec3(.62,.03,.05), vec3(1.,.22,.10), vec3(1.,.66,.24), vec3(1.,.97,.86), t);
  vec3 cool = stops(vec3(.01,.12,.17), vec3(.03,.36,.47), vec3(.22,.80,.82), vec3(.74,1.,.95), vec3(1.), t);
  return mix(mix(calm, cool, chill), hot, heat);
}`;

export const FUR_VERTEX = `
${COMMON}
${INK}
in vec2 a_corner;
in vec4 a_root;
in vec4 a_normal;
in vec4 a_groom;
in vec2 a_cell;   // atlas cell, segment along the strand
in vec2 a_life;   // when the strand blew off (0: it hasn't), when it started to grow
in vec4 a_target; // where this character sits in the big words and its size, in head units; size 0: nowhere
uniform mat4 u_part[5];
uniform vec3 u_drag[5];
uniform vec3 u_wind;
uniform float u_time;
uniform float u_lift;
uniform float u_length;
uniform float u_columns;
uniform float u_words;
uniform float u_still;  // 1: nothing flies, what goes just fades
uniform vec4 u_hand;  // where the pointer touches, and how fast it moves
out vec2 v_uv;
out vec4 v_color;

float hash(float n) { return fract(sin(n * 91.7) * 47453.5); }
vec3 swirl(vec3 p, float t) {
  return vec3(sin(p.y * 2.3 + t * 1.7) + sin(p.z * 3.1 - t), sin(p.z * 2.1 + t * 1.3) + sin(p.x * 2.7 + t * .8), sin(p.x * 2.4 - t * 1.1) + sin(p.y * 3.3 + t)) * .5;
}

void main() {
  int part = int(a_root.w);
  float seed = a_normal.w;
  float segment = a_cell.y;
  vec3 root = (u_part[part] * vec4(a_root.xyz, 1.)).xyz;
  vec3 N = normalize(mat3(u_part[part]) * a_normal.xyz);
  vec3 T = normalize(mat3(u_part[part]) * a_groom.xyz);

  float grown = a_life.y > 0. ? clamp((u_time - a_life.y) * 1.6 - segment * .25, 0., 1.) : 1.;
  grown = grown * (2. - grown);
  float h = u_length * a_groom.w * grown;
  float w = h * 1.02;

  // Gusts come in waves; a strong wind also combs the noise flat.
  float force = length(u_wind);
  vec3 gust = u_wind * (.72 + .5 * sin(u_time * (9. + 8. * seed) + dot(root, vec3(3., 5., 2.)) + seed * 6.28));
  gust += swirl(root * 1.4, u_time * (1. + force * 5.)) * (.05 + force * .34);
  vec3 pull = vec3(0., -.24, 0.) - u_drag[part] + gust;
  vec2 reach = root.xy - u_hand.xy;
  float touch = exp(-dot(reach, reach) * 6.) * step(-.3, root.z);
  pull += vec3(u_hand.zw * 1.5, -length(u_hand.zw) * .5) * touch;
  vec3 d = normalize(mix(T, N, clamp(u_lift + (seed - .5) * .22, .02, 1.)));
  vec3 p = root + N * .005;
  for (float i = 0.; i <= segment; i++) {
    d = normalize(d + pull * (.42 + .3 * i));
    float inside = dot(d, N);
    if (inside < .06) d = normalize(d + N * (.06 - inside));
    if (i < segment) p += d * h * .82;
  }

  // Blown off: the whole strand tumbles away on the wind that took it.
  float alive = 1.;
  if (a_life.x > 0.) {
    float age = u_time - a_life.x;
    vec3 away = normalize(N * .9 + vec3((hash(seed) - .5) * 1.2, hash(seed + .3) * .9, .2 + hash(seed + .7) * 1.6));
    float reach = 1. - exp(-age * 1.9);
    p += (away * reach * (3.2 + 4.5 * hash(seed + .1)) + swirl(p + seed * 9., u_time) * age * .35 + vec3(0., -age * age * .55, 0.)) * (1. - u_still);
    float spin = age * (6. + 10. * hash(seed + .5));
    if (u_still < .5) d = normalize(vec3(cos(spin + seed * 6.), sin(spin + seed * 6.), sin(spin * .7) * .6));
    alive = 1. - smoothstep(mix(.8, 0., u_still), mix(1.9, .5, u_still), age);
    h *= 1. + reach * .5;
    w *= 1. + reach * .5;
  }

  vec3 side = cross(d, vec3(0., 0., 1.));
  side = length(side) < .05 ? vec3(1., 0., 0.) : normalize(side);
  // Keep most characters readable instead of mirrored.
  if (side.x < 0.) side = -side;
  vec3 up = -d;
  float light = dot(N, normalize(vec3(-.42, .72, .62))) * .5 + .5;

  // Into the big words: each character leaves on its own beat and lands upright.
  float go = u_words * 1.9 - seed * .55 - hash(seed + segment) * .35;
  float m = clamp(go, 0., 1.);
  m = m * m * (3. - 2. * m);
  if (m > 0.) {
    vec3 mid = swirl(root * 1.3 + seed, u_time * .8) * 1.5 * sin(m * 3.1416);
    vec3 spot = a_target.w > 0. ? a_target.xyz : root * (1.5 + seed) + vec3(0., 0., -1.5);
    // The letters part around a pointer and close behind it.
    vec2 gap = spot.xy - u_hand.xy;
    float near = length(gap);
    float part = exp(-near * near * 9.);
    spot += vec3(gap / max(near, .02) * part * .34, part * .5);
    p = mix(p, spot, m) + mid;
    side = normalize(mix(side, vec3(1., 0., 0.), m));
    up = normalize(mix(up, vec3(0., 1., 0.), m));
    float size = mix(w, a_target.w * (.92 + .08 * sin(u_time * 2. + seed * 40.)), m);
    w = h = size;
    d = -up;
    if (a_target.w <= 0.) alive *= 1. - m;
    light = mix(light, .86 + .5 * hash(seed * 3. + segment), m);
  }

  vec3 at = p + side * a_corner.x * w * .5 - up * (.5 - a_corner.y * .5) * h;
  gl_Position = project(at);
  if (alive * grown < .02) gl_Position = vec4(2., 2., 2., 1.);

  float rim = pow(1. - clamp(N.z, 0., 1.), 2.6) * (1. - m);
  float tip = segment * .09;
  float tone = light * .78 + tip + (seed - .5) * .26 - .06;
  // Heat climbs from the chin; the ears go last.
  float heat = clamp(u_heat * 1.9 - (root.y * .5 + .5) * .75 + (seed - .5) * .2, 0., 1.);
  vec3 color = ink(tone, heat, u_chill);
  vec3 glow = mix(mix(vec3(1., .55, .86), vec3(.5, 1., .92), u_chill), vec3(1., .85, .35), heat);
  color = mix(color, glow, rim * .55 * smoothstep(-.8, .9, N.x * .7 - N.y));
  // The hollow of the ears.
  if ((part == 1 || part == 2) && a_normal.z > .72 && length(a_root.xy) < .24) color = mix(color, glow, .75);
  v_color = vec4(color, alive);
  vec2 cell = vec2(mod(a_cell.x, u_columns), floor(a_cell.x / u_columns));
  v_uv = (cell + vec2(a_corner.x, -a_corner.y) * .5 + .5) / u_columns;
}`;

export const FUR_FRAGMENT = `
in vec2 v_uv;
in vec4 v_color;
uniform sampler2D u_atlas;
out vec4 o;
void main() {
  float a = texture(u_atlas, v_uv, -.6).a;
  // A dark outline keeps each character apart from the fur behind it.
  float edge = max(fwidth(a) * 1.2, .14);
  float body = clamp((a - .46) / edge + .5, 0., 1.);
  float cover = clamp((a - .12) / .12, 0., 1.) * v_color.a;
  if (cover < .1) discard;
  o = vec4(mix(v_color.rgb * vec3(.16, .13, .3), v_color.rgb, body), cover);
}`;

export const SKIN_VERTEX = `
${COMMON}
in vec3 a_position;
in vec3 a_normal;
in float a_part;
uniform mat4 u_part[5];
out vec3 v_local;
out vec3 v_normal;
out vec3 v_world;
flat out int v_part;
void main() {
  int part = int(a_part);
  vec4 p = u_part[part] * vec4(a_position, 1.);
  v_local = a_position;
  v_world = p.xyz;
  v_normal = mat3(u_part[part]) * a_normal;
  v_part = part;
  gl_Position = project(p.xyz);
}`;

export const SKIN_FRAGMENT = `
${INK}
in vec3 v_local;
in vec3 v_normal;
in vec3 v_world;
flat in int v_part;
uniform vec4 u_visor;   // centre y, half width, half height, corner radius
uniform vec2 u_gaze;    // parallax under the glass
uniform float u_bald;
uniform float u_time;
uniform sampler2D u_face;
out vec4 o;
float visor(vec2 p) {
  vec2 q = abs(p - vec2(0., u_visor.x)) - u_visor.yz + u_visor.w;
  return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - u_visor.w;
}
void main() {
  vec3 N = normalize(v_normal);
  vec3 L = normalize(vec3(-.42, .72, .62));
  float light = dot(N, L) * .5 + .5;
  float shine = pow(max(dot(reflect(-L, N), vec3(0., 0., 1.)), 0.), 38.);
  // Under the fur it's nearly black. Bald, it's a polished plum.
  vec3 under = ink(.02, u_heat, u_chill) * .55;
  vec3 plum = mix(vec3(.36, .27, .74), vec3(.98, .74, .93), smoothstep(.25, .95, light));
  plum = mix(plum, vec3(1., .45, .36) * (.45 + light * .7), u_heat * .55);
  vec3 color = mix(under, plum + shine * .95, u_bald);

  if (v_part == 0 && v_local.z > 0.) {
    float edge = visor(v_local.xy);
    float inside = smoothstep(.012, -.012, edge);
    if (inside > 0.) {
      vec2 p = (v_local.xy - vec2(0., u_visor.x)) / u_visor.yz;
      vec2 uv = (p + u_gaze) * vec2(.5, -.5) + .5;
      vec3 glass = mix(vec3(.030, .020, .105), vec3(.19, .13, .62), pow(clamp(.5 - p.y * .5, 0., 1.), 2.2));
      glass += vec3(.62, .22, .62) * pow(clamp(1. - length(p - vec2(.35, -1.15)), 0., 1.), 1.6) * .8;
      glass = mix(glass, vec3(.03, .20, .25) + vec3(.02, .25, .28) * clamp(.5 - p.y * .5, 0., 1.), u_chill * .8);
      glass = mix(glass, vec3(.16, .01, .02) + vec3(.55, .06, .02) * pow(clamp(.5 - p.y * .5, 0., 1.), 2.), u_heat);
      // A fine dot matrix behind the glass, and the face it shows.
      vec2 grid = fract(uv * vec2(88., 61.)) - .5;
      float dots = smoothstep(.52, .30, length(grid));
      vec3 lit = texture(u_face, uv).rgb;
      vec3 halo = textureLod(u_face, uv, 3.5).rgb * .55 + textureLod(u_face, uv, 5.).rgb * .75;
      vec3 screen = glass * (.86 + .28 * dots) + halo * mix(vec3(.55, .6, 1.), vec3(1., .5, .25), u_heat) + lit * (.72 + .36 * dots);
      // Glass: a soft window reflection and a dark lip.
      float sheen = smoothstep(.55, .95, p.y + .16 * p.x) * smoothstep(1.02, .72, length(p));
      screen += vec3(.55, .6, 1.) * sheen * .22;
      screen *= smoothstep(0., -.06, edge) * .55 + .45;
      color = mix(color, screen, inside);
    }
  }
  o = vec4(color, 1.);
}`;

// Loose characters in page pixels: a rant in flight, an answer coming back.
export const LOOSE_VERTEX = `
in vec2 a_corner;
in vec4 a_place;  // x, y, size in px, depth
in vec4 a_look;   // rotation, cell, stretch, unused
in vec4 a_color;
uniform vec2 u_view;
uniform float u_columns;
out vec2 v_uv;
out vec4 v_color;
void main() {
  float c = cos(a_look.x), s = sin(a_look.x);
  vec2 q = a_corner * .5 * a_place.z * vec2(1., a_look.z);
  vec2 px = a_place.xy + vec2(q.x * c - q.y * s, q.x * s + q.y * c);
  gl_Position = vec4(px / u_view * vec2(2., -2.) + vec2(-1., 1.), clamp(-a_place.w * .12, -.98, .98), 1.);
  vec2 cell = vec2(mod(a_look.y, u_columns), floor(a_look.y / u_columns));
  v_uv = (cell + a_corner * .5 + .5) / u_columns;
  v_color = a_color;
}`;

export const LOOSE_FRAGMENT = `
in vec2 v_uv;
in vec4 v_color;
uniform sampler2D u_atlas;
out vec4 o;
void main() {
  float a = texture(u_atlas, v_uv, -.5).a * v_color.a;
  if (a < .01) discard;
  o = vec4(v_color.rgb * a, a);
}`;

// Sound on paper: a field of dots that swell where a ring passes.
export const FIELD_VERTEX = `
in vec2 a_corner;
void main() { gl_Position = vec4(a_corner, .99, 1.); }`;

export const FIELD_FRAGMENT = `
uniform vec2 u_view;
uniform float u_scale;
uniform float u_time;
uniform float u_scroll;
uniform vec3 u_ink;
uniform float u_hum;
uniform vec4 u_rings[8]; // centre in px, radius, strength
out vec4 o;
void main() {
  vec2 px = vec2(gl_FragCoord.x, u_view.y * u_scale - gl_FragCoord.y) / u_scale;
  const float CELL = 13.;
  vec2 page = px + vec2(0., u_scroll);
  vec2 id = floor(page / CELL);
  vec2 centre = (id + .5) * CELL - vec2(0., u_scroll);
  float swell = 0.;
  for (int i = 0; i < 8; i++) {
    vec4 ring = u_rings[i];
    if (ring.w <= 0.) continue;
    float off = (distance(centre, ring.xy) - ring.z) / 74.;
    swell += ring.w * exp(-off * off) * (1. + .35 * cos(off * 5.));
  }
  float drift = sin(id.x * .37 + u_time * .5) * sin(id.y * .29 - u_time * .4) * sin((id.x + id.y) * .11 + u_time * .23);
  swell += u_hum * max(drift, 0.);
  float r = CELL * .46 * clamp(sqrt(max(swell, 0.)), 0., 1.);
  float d = length(page - (id + .5) * CELL);
  float a = smoothstep(r + .6, r - .6, d) * step(.35, r) * clamp(.12 + swell * .5, 0., .6);
  o = vec4(u_ink * a, a);
}`;
