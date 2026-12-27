// The page itself in a gale: headline characters and buttons hang on springs.
import { $$, el } from "./dom.ts";
import { Spring } from "./stage/math.ts";

/** Splits a line of text into one inline block per character, words kept together. */
export function loosen(element: HTMLElement) {
  const text = element.innerHTML.replace(/<br>/g, "\n");
  element.setAttribute("aria-label", text.replace("\n", " "));
  element.setAttribute("role", "text");
  const words: string[] = text.match(/[\u3400-\u9fff\u3000-\u303f\uff00-\uffef]|[^\s\u3400-\u9fff\u3000-\u303f\uff00-\uffef]+|\s+/g) ?? [];
  element.replaceChildren(...words.flatMap((word): Node[] => {
    if (word.includes("\n")) return [el("br")];
    if (/^\s+$/.test(word)) return [document.createTextNode(" ")];
    const group = el("span", "word");
    group.setAttribute("aria-hidden", "true");
    group.append(...[...word].map((character) => el("span", "loose", character)));
    return [group];
  }));
}

interface Part { element: HTMLElement; x: Spring; y: Spring; turn: Spring; weight: number; seed: number; moving: boolean }

export class Gale {
  private parts: Part[] = [];
  /** 0–1: how hard it blows, and how much everything trembles. */
  force = 0;
  tremble = 0;

  constructor(root: ParentNode) {
    const part = (weight: number) => (element: HTMLElement): Part => ({ element, weight, seed: Math.random(), x: new Spring(0, 60, 9), y: new Spring(0, 60, 9), turn: new Spring(0, 50, 7), moving: false });
    this.parts = [...$$(".loose", root).map(part(1)), ...$$("[data-blow]", root).map(part(0.16))];
  }

  step(dt: number, time: number) {
    for (const p of this.parts) {
      const gust = this.force * (0.8 + 0.3 * Math.sin(time * 13 + p.seed * 9));
      p.x.target = -gust * p.weight * (260 + p.seed * 520);
      p.y.target = gust * p.weight * (p.seed - 0.55) * 520;
      p.turn.target = gust * (p.seed - 0.5) * Math.min(1, p.weight * 1.2) * 2.6;
      const [x, y, turn] = [p.x.step(dt), p.y.step(dt), p.turn.step(dt)];
      const shake = this.tremble * (1 + 2 * p.weight);
      const still = Math.abs(x) + Math.abs(y) + Math.abs(turn) * 50 + shake < 0.08;
      if (still && !p.moving) continue;
      p.moving = !still;
      p.element.style.transform = still ? "" : `translate(${(x + (Math.random() - 0.5) * shake * 3).toFixed(2)}px, ${(y + (Math.random() - 0.5) * shake * 3).toFixed(2)}px) rotate(${turn.toFixed(4)}rad)`;
    }
  }
}
