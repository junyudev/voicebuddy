// Buddy can be stroked and poked anywhere on the page.
import { onTap, T } from "./dom.ts";
import { sound } from "./sound.ts";
import { clamp } from "./stage/math.ts";
import type { Stage } from "./stage/stage.ts";

const PATIENCE = T(["？", "……", "干嘛", "再戳就秃了"], ["?", "...", "what", "I’ll go bald"]);

export function pet(stage: Stage) {
  let pokes = 0;
  let calm = 0;
  let face = 0;
  const free = (target: EventTarget | null) => !(target as Element | null)?.closest?.("a, button, input, .reply");
  window.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse") return;
    document.documentElement.classList.toggle("petting", free(event.target) && stage.over(event.clientX, event.clientY));
  }, { passive: true });
  onTap(window, (event) => {
    if (!free(event.target) || !stage.over(event.clientX, event.clientY)) return;
    if (event.type === "pointerdown") event.preventDefault();
    sound.start();
    sound.squeak();
    const { bear, place } = stage;
    bear.boing(-3.2);
    bear.hit([(place.x - event.clientX) / place.r * 1.6, (event.clientY - place.y) / place.r * 1.2, -1.6], (Math.random() - 0.5) * 3);
    stage.ring(event.clientX, event.clientY, 0.45, 480);
    clearTimeout(calm);
    clearTimeout(face);
    calm = window.setTimeout(() => {
      pokes = 0;
      stage.baldness = 0;
    }, 3200);
    pokes++;
    const word = PATIENCE[Math.floor((pokes - 1) / 2)];
    if (pokes % 2 && word) {
      bear.face.text = word;
      face = window.setTimeout(() => (bear.face.text = ""), 760);
    }
    if (pokes > PATIENCE.length * 2) stage.baldness = clamp((pokes - PATIENCE.length * 2) * 0.09);
  });
}
