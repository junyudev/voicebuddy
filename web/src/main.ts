import { $, $$, reduced, store, T, zh } from "./dom.ts";
import { ears, type Exhibit, finale, nap, pair, phone, rules, snap, tape } from "./exhibits.ts";
import { pet } from "./pet.ts";
import { Scream } from "./scream.ts";
import { Show } from "./show.ts";
import { sound } from "./sound.ts";
import type { Pose } from "./stage/bear.ts";
import { Stage } from "./stage/stage.ts";

const root = document.documentElement;

document.addEventListener("click", (event) => {
  if (!(event.target as Element).closest("[data-switch-lang]")) return;
  const next = zh ? "en" : "zh";
  store.set("lang", next);
  const url = new URL(location.href);
  url.searchParams.set("lang", next);
  location.replace(url);
});

const mute = $("[data-sound]");
const paintMute = () => mute.setAttribute("aria-pressed", String(sound.muted));
mute.addEventListener("click", () => {
  sound.muted = !sound.muted;
  paintMute();
});
paintMute();
$$("[data-label-zh]").forEach((element) => element.setAttribute("aria-label", T(element.dataset.labelZh!, element.dataset.labelEn!)));

// Without WebGL 2 the page keeps its words, its downloads and a picture of Buddy.
const stage = (() => {
  try {
    return new Stage($<HTMLCanvasElement>(".stage"), { strands: innerWidth < 760 ? 5200 : 9000 });
  } catch (error) {
    root.dataset.still = "";
    throw error;
  }
})();
const show = new Show(stage);
const scream = new Scream(stage, show);
pet(stage);

const exhibits = new Map<string, Exhibit>([
  ["hero", { enter: () => stage.bear.feel({ pose: "hold" }), leave: () => show.leave() }],
  ["buddy", tape(stage)],
  ["rules", rules(stage)],
  ["snap", snap(stage)],
  ["context", pair(stage)],
  ["trust", ears(stage)],
  ["basics", nap(stage)],
  ["phone", phone(stage)],
  ["get", finale(stage)],
]);
/** The section Buddy is performing in; only a scene that started gets to end. */
let entered: string | undefined;
let arriving = 0;
const enter = (id: string) => {
  exhibits.get(id)?.enter();
  entered = id;
};
const leave = () => {
  clearTimeout(arriving);
  if (entered === undefined) return;
  exhibits.get(entered)?.leave();
  entered = undefined;
  stage.loose.clear();
  stage.bear.feel({ eyes: "open", mouth: "none", heat: 0, chill: 0, lift: 0 });
  stage.bear.face.level = 0;
};
stage.onSlot = ({ element }) => {
  const next = element.closest("section")!.id;
  leave();
  // The show can start before Buddy has settled in, so it always hears that he's gone.
  if (next !== "hero") show.leave();
  stage.bear.lean.roll = Number(element.dataset.roll ?? 0);
  // He gets there first, then starts.
  arriving = window.setTimeout(enter, 480, next);
};
stage.setSlots($$("[data-slot]").map((element) => ({ element, pose: element.dataset.pose as Pose | undefined, scale: Number(element.dataset.scale ?? 1) })));
if (!reduced) stage.arrive();

// Timers run on in a hidden tab while the canvas and the sound stand still, so nothing plays there.
document.addEventListener("visibilitychange", () => {
  const id = entered;
  if (!document.hidden) {
    if (stage.current) stage.onSlot(stage.current);
    return;
  }
  leave();
  if (id === "hero") scream.hush();
});

// The page takes on Buddy's temperature. The background follows every frame; the ink colours
// the whole page, so it changes ten times a second at most.
const last = { heat: "", chill: "", ink: "", at: 0 };
stage.ticks.add((_, time) => {
  const [heat, chill] = [stage.bear.heat.toFixed(3), stage.bear.chill.toFixed(3)];
  if (heat !== last.heat) document.body.style.setProperty("--heat", (last.heat = heat));
  if (chill !== last.chill) document.body.style.setProperty("--chill", (last.chill = chill));
  const ink = `rgb(${stage.ink.map((v) => Math.round(v * 255)).join(" ")})`;
  if (ink === last.ink || time - last.at < 0.1) return;
  last.at = time;
  root.style.setProperty("--ink", (last.ink = ink));
});
stage.run(true);

// A lost graphics context leaves the picture; when it comes back, so does he.
stage.canvas.addEventListener("webglcontextlost", (event) => {
  event.preventDefault();
  leave();
  scream.close();
  sound.weather(0, 0);
  stage.run(false);
  root.dataset.still = "";
});
stage.canvas.addEventListener("webglcontextrestored", () => location.reload());

// For captures, and for whoever opens the console.
Object.assign(window, { vb: { stage, show, sound } });
console.log(T("%c别翻了，毛都在这儿：vb.stage.baldness = 1", "%cLooking for fur? vb.stage.baldness = 1"), "font-weight: bold; color: #9e94ff");
