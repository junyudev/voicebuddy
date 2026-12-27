export const zh = document.documentElement.lang.startsWith("zh");
export const T = <A>(chinese: A, english: A): A => (zh ? chinese : english);
export const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
export const $ = <E extends Element = HTMLElement>(selector: string, root: ParentNode = document) => root.querySelector<E>(selector)!;
export const $$ = <E extends Element = HTMLElement>(selector: string, root: ParentNode = document) => [...root.querySelectorAll<E>(selector)];

export const el = <K extends keyof HTMLElementTagNameMap>(tag: K, className = "", text?: string) => {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

/** Says something once to a screen reader. */
export const announce = (text: string) => ($("[data-status]").textContent = text);

/** Acts on a mouse press, and on a finger's tap that stayed put, so scrolling never counts. */
export const onTap = (target: HTMLElement | Window, act: (event: PointerEvent) => void) => {
  let from: PointerEvent | undefined;
  const listen = (name: string, hear: (event: PointerEvent) => void) => target.addEventListener(name, (event) => hear(event as PointerEvent));
  listen("pointerdown", (event) => {
    if (event.button) return;
    if (event.pointerType === "mouse") return act(event);
    from = event;
  });
  listen("pointerup", (event) => {
    if (from && Math.hypot(event.clientX - from.clientX, event.clientY - from.clientY) < 10) act(event);
    from = undefined;
  });
  listen("pointercancel", () => (from = undefined));
};

/** Whether an element is on screen; `change` hears it come and go. */
export const watch = (element: Element, change: (visible: boolean) => void, threshold = 0.35) =>
  new IntersectionObserver((entries) => change(entries[entries.length - 1].isIntersecting), { threshold }).observe(element);

export class Cancelled extends Error {}

/** One run of a scene. Starting another run ends the waits of the one before. */
export class Runs {
  private current = 0;
  start() {
    const mine = ++this.current;
    const live = () => mine === this.current;
    return {
      live,
      wait: (ms: number) => new Promise<void>((resolve, reject) => setTimeout(() => (live() ? resolve() : reject(new Cancelled())), ms)),
      until: (promise: Promise<unknown>) => promise.then(() => { if (!live()) throw new Cancelled(); }),
    };
  }
  stop() { this.current++; }
}
export type Run = ReturnType<Runs["start"]>;
/** Runs a scene and forgets it if another one took over. */
export const play = (scene: Promise<unknown>) => void scene.catch((error) => { if (!(error instanceof Cancelled)) throw error; });

export const store = {
  get(key: string) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key: string, value: string) { try { localStorage.setItem(key, value); } catch { /* private mode */ } },
};
