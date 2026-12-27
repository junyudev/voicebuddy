// What Buddy does with words: takes them off the page and gives others back.
import { el, reduced, type Run, T, zh } from "./dom.ts";
import { sound } from "./sound.ts";
import { clamp, mix, smooth } from "./stage/math.ts";
import type { Stage } from "./stage/stage.ts";

interface Spot { x: number; y: number; size?: number }

/** Chinese moves by character, English by word with its letters kept whole. */
export const pieces = (text: string) => (/[\u3400-\u9fff\u3040-\u30ff]/.test(text) ? [...text] : (text.match(/\S+\s*|\s+/g) ?? []));

/** Every visible character of an element, where it stands on the page. */
function lettersOf(element: HTMLElement) {
  const size = parseFloat(getComputedStyle(element).fontSize) * 1.1;
  const range = document.createRange();
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const letters: { text: string; x: number; y: number; size: number }[] = [];
  while (walker.nextNode()) {
    let at = 0;
    for (const text of walker.currentNode.textContent ?? "") {
      range.setStart(walker.currentNode, at);
      range.setEnd(walker.currentNode, (at += text.length));
      const box = range.getBoundingClientRect();
      if (text.trim() && box.width) letters.push({ text, x: box.left + box.width / 2, y: box.top + box.height / 2, size });
    }
  }
  return letters;
}

/** Lifts elements off the page and pulls their characters to `goal`. Resolves once they're in. */
export async function pull(stage: Stage, elements: HTMLElement[], goal: () => Spot, run: Run, spread = 420) {
  const letters = elements.flatMap(lettersOf);
  elements.forEach((element) => element.classList.add("eaten"));
  if (!reduced) {
    letters.forEach(({ text, x, y, size }, i) => {
      const delay = (i / letters.length) * spread * 0.001 + Math.random() * 0.12;
      const bend = (Math.random() - 0.5) * 160;
      stage.loose.add({
        text, x, y, size, z: 3,
        tick: (g) => {
          const t = clamp((g.age - delay) / 0.62);
          const near = t * t * t;
          const to = goal();
          const arc = Math.sin(near * Math.PI) * bend;
          g.x = mix(x, to.x, near) + arc;
          g.y = mix(y, to.y, near) - Math.abs(arc) * 0.5;
          g.turn = near * bend * 0.04;
          g.size = mix(size, 5, near);
          g.stretch = 1 + Math.sin(near * Math.PI) * 0.8;
          return t < 1;
        },
      });
    });
  }
  await run.wait(spread + 700);
}

export async function eat(stage: Stage, elements: HTMLElement[], run: Run, { spread = 420 } = {}) {
  stage.bear.feel({ eyes: "wince", mouth: "vacuum", lift: 0.6 });
  sound.suck(0.9);
  await pull(stage, elements, () => stage.mouth, run, spread);
  await swallow(stage, run, 2);
}

/** Chews what's in there and gulps. */
export async function swallow(stage: Stage, run: Run, bites = 3) {
  stage.bear.feel({ eyes: "wince", mouth: "chew", lift: 0.3 });
  stage.bear.boing(1.6);
  for (let i = 0; i < bites; i++) {
    sound.chew();
    stage.bear.boing(i % 2 ? 1.1 : -1.4);
    await run.wait(170);
  }
  sound.gulp();
  stage.bear.boing(-2.4);
  stage.bear.feel({ eyes: "soft", mouth: "none", lift: 0 });
  await run.wait(260);
}

/** Uncovers `target` once its characters have flown there from `source`. */
export function send(stage: Stage, target: HTMLElement, source: () => Spot, seconds = 0.42) {
  const letters = [...(target.textContent ?? "").trim()];
  if (reduced || !letters.length) return target.classList.remove("bit--away");
  const size = parseFloat(getComputedStyle(target).fontSize) * 1.12;
  letters.forEach((text, i) => {
    const lift = 50 + Math.random() * 60 + size * 0.6;
    stage.loose.add({
      text, ...source(), size: 6, z: 3,
      tick: (g) => {
        // Wiped while its letters were on their way.
        if (!target.isConnected) return false;
        const t = smooth(clamp(g.age / seconds));
        const box = target.getBoundingClientRect();
        const from = source();
        g.x = mix(from.x, box.left + (box.width / letters.length) * (i + 0.5), t);
        g.y = mix(from.y, box.top + box.height / 2, t) - Math.sin(t * Math.PI) * lift;
        g.size = mix(8, size, t);
        g.turn = (1 - t) * 2.5 * (i % 2 ? 1 : -1);
        return g.age < seconds;
      },
    });
  });
  setTimeout(() => target.classList.remove("bit--away"), seconds * 1000);
}

/** Types `text` into `host`, each piece flying out of Buddy's mouth, or `from` somewhere else. */
export async function type(stage: Stage, host: HTMLElement, text: string, run: Run, { pace = zh ? 62 : 95, babble = true, from = undefined as (() => Spot) | undefined } = {}) {
  const bits = pieces(text).map((piece) => el("span", "bit bit--away", piece));
  host.classList.remove("bit--away");
  host.replaceChildren(...bits);
  if (!from) stage.bear.feel({ eyes: "happy", mouth: "small" });
  for (const bit of bits) {
    send(stage, bit, from ?? (() => stage.mouth));
    if (!from) stage.bear.face.level = Math.random();
    if (babble && bit.textContent?.trim()) sound.babble(bit.textContent);
    await run.wait(/[，。！？,.!?]/.test(bit.textContent ?? "") ? pace * 2.6 : pace);
  }
  stage.bear.face.level = 0;
  if (!from) stage.bear.feel({ mouth: "smile" });
  await run.wait(480);
}

/** The snap itself, comic-book size, where the finger was. */
export function crack(stage: Stage, x: number, y: number) {
  const letters = [...T("啪", "SNAP")];
  const size = Math.min(T(230, 150), innerWidth * T(0.5, 0.34));
  const half = (letters.length * size * T(1, 0.62)) / 2;
  const middle = clamp(x, half, innerWidth - half);
  letters.forEach((text, i) => stage.loose.add({
    text, x: middle + (i - (letters.length - 1) / 2) * size * 0.62, y, size, z: 4, turn: (Math.random() - 0.5) * 0.3, color: [...stage.ink],
    tick: (g) => {
      g.size = size * (1 + Math.exp(-g.age * 18) * 0.7);
      g.alpha = 1 - smooth(clamp((g.age - 0.35) / 0.3));
      return g.age < 0.65;
    },
  }));
}

/** Turns elements to dust: from left to right, their characters crumble and blow away. */
export function dust(stage: Stage, elements: HTMLElement[]) {
  const letters = reduced ? [] : elements.flatMap(lettersOf);
  elements.forEach((element) => element.classList.add("eaten"));
  letters.forEach(({ text, x, y, size }) => {
    const wait = (x / innerWidth) * 0.6 + Math.random() * 0.3;
    const [drift, rise] = [90 + Math.random() * 160, 40 + Math.random() * 110];
    const blow = (g: { x: number; y: number }, t: number, far: number) => {
      g.x = x + t * t * drift * far;
      g.y = y - t * rise * far + Math.sin(t * 5 + drift) * 8 * t;
    };
    let whole = true;
    stage.loose.add({
      text, x, y, size, z: 3,
      tick: (g) => {
        const t = clamp((g.age - wait) / 0.9);
        if (!t) return true;
        if (whole) {
          whole = false;
          for (let i = 0; i < 3; i++) grain(stage, x + (Math.random() - 0.5) * size * 0.7, y + (Math.random() - 0.5) * size * 0.7, size);
        }
        blow(g, t, 1);
        g.alpha = (1 - t) ** 2;
        g.size = size * (1 - t * 0.55);
        g.turn = t * t * (drift - 170) * 0.012;
        return t < 1;
      },
    });
  });
}
function grain(stage: Stage, x: number, y: number, size: number) {
  const [drift, rise, life] = [140 + Math.random() * 300, 30 + Math.random() * 190, 0.8 + Math.random() * 0.9];
  stage.loose.add({
    text: ".", x, y, size: size * (0.5 + Math.random() * 0.6), z: 3,
    tick: (g) => {
      const t = clamp(g.age / life);
      g.x = x + t * t * drift;
      g.y = y - t * rise + Math.sin(t * 7 + drift) * 10 * t;
      g.alpha = 1 - t;
      return t < 1;
    },
  });
}

/** Slides the characters of `from` together into `into`, which holds the same ones. */
export async function glide(stage: Stage, from: HTMLElement[], into: HTMLElement, run: Run, seconds = 0.7) {
  const starts = from.flatMap(lettersOf);
  const ends = lettersOf(into);
  from.forEach((element) => element.classList.add("eaten"));
  if (!reduced) {
    ends.forEach(({ text, x, y, size }, i) => {
      const start = starts[i] ?? { x, y };
      stage.loose.add({
        text, x: start.x, y: start.y, size, z: 3,
        tick: (g) => {
          const t = smooth(clamp(g.age / seconds));
          g.x = mix(start.x, x, t);
          g.y = mix(start.y, y, t);
          return g.age < seconds + 0.04;
        },
      });
    });
    await run.wait(seconds * 1000);
  }
  into.classList.remove("bit--away");
}
