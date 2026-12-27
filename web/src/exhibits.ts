// The exhibits below the hero. Each one is a small thing to touch. Buddy enters
// when its slot comes to the middle of the window and leaves with the scroll,
// which ends whatever was playing. What he hadn't finished is wiped, and plays
// again when he's back.
import { crack, dust, eat, glide, pieces, pull, type } from "./acting.ts";
import { CALLS, RAMBLE, RULES, SENTENCE, TAPES } from "./copy.ts";
import { $, $$, announce, el, onTap, play, reduced, type Run, Runs, T, zh } from "./dom.ts";
import { sound } from "./sound.ts";
import type { Stage } from "./stage/stage.ts";

const LANG = zh ? ".zh" : ".en";

export interface Exhibit { enter(): void; leave(): void }

/* ---------- One recording, the instruction anywhere ---------- */

export function tape(stage: Stage): Exhibit {
  const root = $("[data-tape]");
  const strip = $("[data-tape-strip]", root);
  const out = $("[data-tape-out]", root);
  const runs = new Runs();
  let index = 0;
  let at = TAPES[0].at;
  let done = false;
  let release = () => {};

  const ask = el("button", "ask tape__ask");
  ask.type = "button";
  const lay = () => {
    // Moving the chip in the page ends a drag without a word.
    release();
    const held = document.activeElement === ask;
    const words = TAPES[index].said.map((text, i) => {
      const word = el("span", "tape__said", text);
      // Tap a phrase and the instruction goes right after it.
      word.addEventListener("click", () => move(i + 1));
      return word;
    });
    strip.replaceChildren(...words.slice(0, at), ask, ...words.slice(at));
    ask.textContent = TAPES[index].ask;
    ask.style.transform = "";
    ask.classList.remove("eaten");
    ask.setAttribute("aria-label", T(`${TAPES[index].ask}（左右键移动）`, `${TAPES[index].ask} (arrow keys move it)`));
    if (held) ask.focus({ preventScroll: true });
  };
  const perform = async () => {
    const run = runs.start();
    done = false;
    stage.loose.clear();
    out.replaceChildren();
    stage.bear.feel({ eyes: "wide", mouth: "none", pose: "rest", chill: 0 });
    await run.wait(420);
    sound.name();
    await eat(stage, $$(".tape__said, .tape__ask", strip), run);
    await type(stage, out, TAPES[index].out, run);
    done = true;
    announce(TAPES[index].out);
    sound.done();
    lay();
    stage.bear.feel({ eyes: "happy", mouth: "smile", pose: "rest" });
    await run.wait(2200);
    stage.bear.feel({ eyes: "open", mouth: "none" });
  };
  const tabs = TAPES.map(({ tab }, i) => {
    const button = el("button", "", tab);
    button.type = "button";
    button.addEventListener("click", () => choose(i));
    return button;
  });
  const choose = (i: number) => {
    index = i;
    at = TAPES[i].at;
    tabs.forEach((button, j) => button.setAttribute("aria-pressed", String(i === j)));
    lay();
    play(perform());
  };
  $("[data-tape-tabs]", root).append(...tabs);
  tabs[0].setAttribute("aria-pressed", "true");
  lay();

  const move = (next: number) => {
    at = Math.min(Math.max(next, 0), TAPES[index].said.length);
    lay();
    ask.focus({ preventScroll: true });
    play(perform());
  };
  ask.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") move(at - 1);
    if (event.key === "ArrowRight") move(at + 1);
  });
  // Enter and Space play it again where it is.
  ask.addEventListener("click", (event) => { if (!event.detail) play(perform()); });
  ask.addEventListener("pointerdown", (event) => {
    if (event.button) return;
    event.preventDefault();
    runs.stop();
    stage.loose.clear();
    if (!done) out.replaceChildren();
    $$(".eaten", strip).forEach((word) => word.classList.remove("eaten"));
    ask.setPointerCapture(event.pointerId);
    ask.classList.add("dragging");
    sound.key();
    stage.bear.feel({ eyes: "wide", mouth: "small" });
    const from = { x: event.clientX, y: event.clientY };
    const drag = (e: PointerEvent) => {
      ask.style.transform = `translate(${e.clientX - from.x}px, ${e.clientY - from.y}px) rotate(${Math.max(-9, Math.min(9, e.movementX * 0.8))}deg)`;
    };
    const drop = (e: PointerEvent) => {
      release();
      stage.bear.feel({ eyes: "open", mouth: "none" });
      // The finger was scrolling the page.
      if (e.type === "pointercancel") return lay();
      sound.lift();
      // Only tapped: on to the next gap.
      if (Math.hypot(e.clientX - from.x, e.clientY - from.y) < 6) return move((at + 1) % (TAPES[index].said.length + 1));
      // Dropped before the first phrase whose middle lies past the pointer.
      const words = $$(".tape__said", strip);
      const after = words.findIndex((word) => {
        const box = word.getBoundingClientRect();
        return e.clientY < box.top || (e.clientY <= box.bottom && e.clientX < box.left + box.width / 2);
      });
      move(after < 0 ? words.length : after);
    };
    release = () => {
      release = () => {};
      ask.removeEventListener("pointermove", drag);
      ask.removeEventListener("pointerup", drop);
      ask.removeEventListener("pointercancel", drop);
      ask.classList.remove("dragging");
    };
    ask.addEventListener("pointermove", drag);
    ask.addEventListener("pointerup", drop);
    ask.addEventListener("pointercancel", drop);
  });
  return {
    enter: () => { if (!done) play(perform()); },
    leave() {
      runs.stop();
      lay();
      if (!done) out.replaceChildren();
    },
  };
}

/* ---------- Write a rule, keep it, use it ---------- */

export function rules(stage: Stage): Exhibit {
  const root = $("[data-rules]");
  const cue = $<HTMLInputElement>("[data-cue]", root);
  const effect = $("[data-effect]", root);
  const said = $("[data-rule-said]", root);
  const out = $("[data-rule-out]", root);
  const kept = $("[data-kept]", root);
  const runs = new Runs();
  const known = new Set<string>();
  let index = 0;
  let done = false;

  const show = (i: number, withCue = true) => {
    index = (i + RULES.length) % RULES.length;
    effect.textContent = RULES[index].effect;
    if (withCue) cue.value = RULES[index].cue;
  };
  const line = () => {
    const word = cue.value.trim() || RULES[index].cue;
    const mark = el("mark", "", T(`${word}。`, `${word}.`));
    const sentence = el("span", "", SENTENCE + T("", " "));
    said.replaceChildren(sentence, mark);
    return [sentence, mark];
  };
  const spin = async (withCue = true) => {
    const run = runs.start();
    out.replaceChildren();
    stage.loose.clear();
    stage.bear.feel({ eyes: "wide", mouth: "round", pose: "rest" });
    done = false;
    const target = index + RULES.length + 1 + Math.floor(Math.random() * (RULES.length - 1));
    for (let i = index + 1; i <= target; i++) {
      show(i, withCue);
      sound.tick(i === target);
      effect.animate([{ transform: "translateY(-9px)", opacity: 0.2 }, { transform: "none", opacity: 1 }], { duration: 110 });
      await run.wait(reduced ? 0 : 45 + 200 * Math.max(0, 1 - (target - i) / 6) ** 2);
    }
    line();
    done = true;
    stage.bear.feel({ eyes: "open", mouth: "none", pose: "cheeks" });
  };
  const keep = async () => {
    const run = runs.start();
    const word = cue.value.trim() || RULES[index].cue;
    cue.value = word;
    done = false;
    stage.loose.clear();
    out.replaceChildren();
    known.add(word);
    kept.textContent = `${Math.min(known.size, 24)} / 24`;
    sound.save();
    stage.feed(word, 0.35);
    stage.bear.feel({ eyes: "heart", mouth: "smile", pose: "cheeks" });
    stage.bear.boing(2);
    const words = line();
    await run.wait(1100);
    await eat(stage, words, run);
    await type(stage, out, RULES[index].out, run);
    done = true;
    announce(RULES[index].out);
    words.forEach((node) => node.classList.remove("eaten"));
    sound.done();
    await run.wait(2400);
    stage.bear.feel({ eyes: "open", mouth: "none" });
  };
  /** The rule changed under his nose: he drops what he was doing with the old one. */
  const drop = () => {
    runs.stop();
    done = true;
    stage.loose.clear();
    stage.bear.feel({ eyes: "open", mouth: "none", lift: 0 });
    out.replaceChildren();
    line();
  };
  show(0);
  line();
  cue.addEventListener("input", drop);
  cue.addEventListener("keydown", (event) => { if (event.key === "Enter" && !event.isComposing) play(keep()); });
  effect.addEventListener("click", () => {
    sound.start();
    sound.tick();
    show(index + 1, RULES.some((rule) => rule.cue === cue.value));
    drop();
  });
  $("[data-spin]", root).addEventListener("click", () => {
    sound.start();
    play(spin());
  });
  $("[data-save]", root).addEventListener("click", () => {
    sound.start();
    play(keep());
  });
  return {
    enter: () => { if (!done) play(keep()); },
    leave() {
      runs.stop();
      line();
      if (!done) out.replaceChildren();
    },
  };
}

/* ---------- A snap for a trigger: only the point is left standing ---------- */

export function snap(stage: Stage): Exhibit {
  const root = $("[data-snap]");
  const section = root.closest("section")!;
  const said = $("[data-snap-said]", root);
  const point = $("[data-snap-point]", root);
  const go = $("[data-snap-go]", root);
  const runs = new Runs();
  const parts = RAMBLE.split(/[{}]/).map((part, i) => ({ kept: i % 2 === 1, texts: part.split("|") }));
  const words = parts.flatMap(({ kept, texts }) => pieces(texts[0]).map((piece) => ({ kept, node: el("span", "bit", piece) })));
  const kept = words.filter((word) => word.kept).map(({ node }) => node);
  const waffle = words.filter((word) => !word.kept).map(({ node }) => node);
  said.append(...words.map(({ node }) => node));
  point.textContent = parts.filter((part) => part.kept).map(({ texts }) => texts[texts.length - 1]).join(T("", " "));
  let listening = false;
  let done = false;

  /** Nothing said yet. */
  const reset = () => {
    done = listening = false;
    words.forEach(({ node }) => (node.className = "bit bit--away"));
    point.classList.add("bit--away");
    stage.baldness = 0;
    go.textContent = T("打个响指", "Snap");
  };
  const ramble = async () => {
    const run = runs.start();
    const { bear } = stage;
    stage.loose.clear();
    reset();
    listening = true;
    bear.feel({ eyes: "open", mouth: "none", pose: "tucked", lift: 0 });
    await run.wait(300);
    for (const [i, { node }] of words.entries()) {
      node.classList.remove("bit--away");
      // It's hard to stay awake for.
      if (i === Math.floor(words.length * 0.4)) bear.feel({ eyes: "flat", mouth: "flat" });
      if (i === Math.floor(words.length * 0.8)) bear.feel({ eyes: "asleep", mouth: "none" });
      await run.wait((zh ? 55 : 95) * (/[，。,.?]\s*$/.test(node.textContent ?? "") ? 3 : 1));
    }
    // Nobody snaps? Then it happens by itself.
    await run.wait(4500);
    const box = go.getBoundingClientRect();
    await crumble({ x: box.left + box.width / 2, y: box.top - 40 });
  };
  const crumble = async ({ x, y }: { x: number; y: number }) => {
    const run = runs.start();
    const { bear } = stage;
    listening = false;
    words.forEach(({ node }) => node.classList.remove("bit--away"));
    sound.snap();
    stage.ring(x, y, 1, 900);
    if (!reduced) crack(stage, x, y);
    bear.hit([0, 0.8, -0.8], (Math.random() - 0.5) * 2);
    bear.feel({ eyes: "wide", mouth: "round", pose: "tucked" });
    await run.wait(260);
    dust(stage, waffle);
    await run.wait(reduced ? 300 : 1250);
    await glide(stage, kept, point, run);
    done = true;
    announce(point.textContent ?? "");
    go.textContent = T("再啰嗦一遍", "Ramble again");
    sound.done();
    bear.feel({ eyes: "happy", mouth: "smile" });
    await run.wait(1300);
    // The snap took half of everything, his fur included.
    stage.baldness = 0.5;
    bear.feel({ eyes: "wide", mouth: "round" });
    await run.wait(1500);
    bear.feel({ eyes: "flat", mouth: "flat" });
    await run.wait(1100);
    stage.baldness = 0;
    bear.boing(2);
    bear.feel({ eyes: "happy", mouth: "smile", pose: "cheer" });
    await run.wait(2200);
    bear.feel({ eyes: "open", mouth: "none", pose: "tucked" });
  };
  reset();
  go.addEventListener("click", () => {
    sound.start();
    const box = go.getBoundingClientRect();
    play(listening ? crumble({ x: box.left + box.width / 2, y: box.top - 40 }) : ramble());
  });
  onTap(section, (event) => {
    if (!listening || (event.target as Element).closest("button, a")) return;
    sound.start();
    play(crumble({ x: event.clientX, y: event.clientY }));
  });
  return {
    enter: () => { if (!done) play(ramble()); },
    leave() {
      runs.stop();
      listening = false;
      stage.baldness = 0;
      if (!done) reset();
    },
  };
}

/* ---------- Same words, two listeners ---------- */

export function pair(stage: Stage): Exhibit {
  const root = $("[data-pair]");
  const sides = $$("[data-side]", root).map((article) => {
    const typed = $(`.typed ${LANG}`, article);
    const said = $(`.said ${LANG}`, article);
    return { said, typed, text: typed.textContent ?? "", html: said.innerHTML };
  });
  // Out of sight until he types it, but there for a screen reader.
  sides.forEach(({ typed }) => typed.classList.add("bit--away"));
  const runs = new Runs();
  let told = false;
  const settle = () => sides.forEach(({ said, typed, text, html }) => {
    said.innerHTML = html;
    typed.classList.remove("bit--away");
    typed.textContent = text;
  });
  const wrap = (node: HTMLElement) => {
    const bits: HTMLElement[] = [];
    for (const child of [...node.childNodes]) {
      const parts = pieces(child.textContent ?? "").map((piece) => el("span", child.nodeName === "MARK" ? "bit cue" : "bit", piece));
      bits.push(...parts);
      child.replaceWith(...parts);
    }
    return bits;
  };
  const perform = async (run: Run) => {
    const { bear } = stage;
    const [buddy, friend] = sides;
    bear.feel({ eyes: "angry", mouth: "none", heat: 0.5, pose: "rest" });
    bear.lean.yaw = -0.35;
    await run.wait(500);
    bear.feel({ heat: 0, chill: 0.8 });
    await eat(stage, wrap(buddy.said), run, { spread: 800 });
    await type(stage, buddy.typed, buddy.text, run, { pace: zh ? 26 : 45 });
    buddy.said.innerHTML = buddy.html;
    // The second one isn't for him: in at one ear, out at the other, word for word.
    bear.lean.yaw = 0.2;
    bear.feel({ eyes: "flat", mouth: "flat", chill: 0 });
    await run.wait(700);
    const ear = (side: "left" | "right") => () => stage.toPage(bear.earAt(side));
    bear.boing(1.4);
    await pull(stage, wrap(friend.said), ear("right"), run);
    bear.lean.yaw = -0.1;
    bear.boing(-1.4);
    await type(stage, friend.typed, friend.text, run, { pace: zh ? 60 : 90, babble: false, from: ear("left") });
    friend.said.innerHTML = friend.html;
    sound.done();
    told = true;
    bear.feel({ eyes: "soft", mouth: "smile" });
    await run.wait(1200);
    bear.lean.yaw = 0;
  };
  return {
    enter: () => { if (!told) play(perform(runs.start())); },
    leave() {
      runs.stop();
      stage.bear.lean.yaw = 0;
      settle();
      told = true;
    },
  };
}

/* ---------- Ears covered until the key is down ---------- */

export function ears(stage: Stage): Exhibit {
  const root = $("[data-ears]");
  const key = $("[data-ears-key]", root);
  const hint = $("[data-ears-hint]", root);
  const rest = T("按住，它才竖起耳朵", "Hold it, and the ears come out");
  hint.textContent = rest;
  let down = false;
  const press = () => {
    if (down) return;
    down = true;
    sound.start();
    sound.key();
    key.classList.add("down");
    hint.textContent = T("在听", "Listening");
    stage.bear.feel({ eyes: "wide", mouth: "smile", pose: "cheer" });
    stage.bear.boing(2);
  };
  const lift = () => {
    if (!down) return;
    down = false;
    sound.lift();
    key.classList.remove("down");
    hint.textContent = rest;
    stage.bear.feel({ eyes: "asleep", mouth: "none", pose: "ears" });
  };
  key.addEventListener("pointerdown", (event) => {
    if (event.button) return;
    event.preventDefault();
    key.setPointerCapture(event.pointerId);
    press();
  });
  ["pointerup", "pointercancel", "blur"].forEach((name) => key.addEventListener(name, lift));
  key.addEventListener("contextmenu", (event) => event.preventDefault());
  key.addEventListener("keydown", (event) => {
    if (event.code !== "Space" && event.key !== "Enter") return;
    event.preventDefault();
    press();
  });
  key.addEventListener("keyup", (event) => {
    event.preventDefault();
    lift();
  });
  // Voice control and switches only click, so for them it's a toggle.
  key.addEventListener("click", (event) => { if (!event.detail) (down ? lift : press)(); });
  // While the key is down, sound reaches the ear, as on the app icon.
  let next = 0;
  stage.ticks.add((_, time) => {
    if (!down || time < next || reduced) return;
    next = time + 0.34;
    const ear = stage.toPage([-0.7, 1.05, 0.3]);
    stage.ring(ear.x, ear.y, 0.6, 460);
  });
  return {
    enter() {
      stage.bear.feel({ eyes: "asleep", pose: "ears" });
    },
    leave: lift,
  };
}

/* ---------- Nobody calls Buddy, so he sleeps ---------- */

export function nap(stage: Stage): Exhibit {
  let asleep = false;
  let next = 0;
  stage.ticks.add((_, time) => {
    if (!asleep || time < next || reduced) return;
    next = time + 0.95;
    const from = stage.toPage([0.75, 0.55, 0.4]);
    const { r } = stage.place;
    const drift = Math.random() * 0.5 + 0.5;
    stage.loose.add({
      text: "z", x: from.x, y: from.y, z: 2, size: r * 0.2, color: [0.72, 0.69, 1],
      tick: (g, dt) => {
        g.x += dt * r * (0.24 + Math.sin(g.age * 3 + drift * 6) * 0.3);
        g.y -= dt * r * 0.46;
        g.size += dt * r * 0.11;
        g.turn = Math.sin(g.age * 2.2 + drift * 5) * 0.3;
        g.alpha = Math.min(1, (2.6 - g.age) * 1.4);
        return g.age < 2.6;
      },
    });
  });
  return {
    enter() {
      asleep = true;
      stage.bear.feel({ eyes: "asleep", mouth: "none", pose: "tucked", lift: 0.16 });
      stage.bear.lean.pitch = 0.32;
    },
    leave() {
      asleep = false;
      stage.bear.lean.pitch = 0;
      stage.bear.feel({ lift: 0.3 });
    },
  };
}

/* ---------- The same bear in a phone's keyboard ---------- */

export function phone(stage: Stage): Exhibit {
  const root = $("[data-phone]");
  const chat = $("[data-phone-chat]", root);
  const field = $("[data-phone-field]", root);
  const go = $("[data-phone-go]", root);
  const runs = new Runs();
  let next = 0;
  let done = false;
  /** The next question, waiting. */
  const ring = () => {
    chat.replaceChildren(el("p", "phone__msg", CALLS[next].them));
    field.replaceChildren();
    go.classList.remove("down");
  };
  ring();
  const answer = async (run: Run) => {
    const { said, ask, out } = CALLS[next];
    const { bear } = stage;
    done = false;
    stage.loose.clear();
    ring();
    sound.name();
    bear.feel({ eyes: "wide", mouth: "none", pose: "tucked" });
    await run.wait(900);
    go.classList.add("down");
    sound.key();
    bear.feel({ eyes: "open", mouth: "small" });
    const words = [el("span", "", said), el("span", "cue", ask)];
    for (const word of words) {
      const text = word.textContent ?? "";
      word.textContent = "";
      field.append(word);
      for (const piece of pieces(text)) {
        word.append(piece);
        bear.face.level = Math.random();
        stage.ring(stage.place.x, stage.place.y, 0.16, 420);
        await run.wait(zh ? 75 : 130);
      }
    }
    bear.face.level = 0;
    go.classList.remove("down");
    sound.lift();
    await run.wait(350);
    await eat(stage, words, run, { spread: 260 });
    const mine = el("p", "phone__msg phone__msg--me");
    chat.append(mine);
    await type(stage, mine, out, run);
    done = true;
    next = (next + 1) % CALLS.length;
    announce(out);
    sound.done();
    await run.wait(1600);
    bear.feel({ eyes: "open", mouth: "none" });
  };
  const perform = async () => {
    const run = runs.start();
    for (let i = 0; i < (reduced ? 1 : CALLS.length); i++) {
      await answer(run);
      await run.wait(900);
    }
  };
  go.addEventListener("click", () => {
    sound.start();
    // Pressed in the middle of one: on to the next.
    if (!done) next = (next + 1) % CALLS.length;
    play(answer(runs.start()));
  });
  return {
    enter: () => { if (!done) play(perform()); },
    leave() {
      runs.stop();
      if (!done) ring();
    },
  };
}

/* ---------- The fur, spelled out ---------- */

export function finale(stage: Stage): Exhibit {
  const slot = $("[data-finale]");
  let timer = 0;
  // One line on a wide page, two on a phone.
  const spell = () => stage.spell(slot.clientWidth < 600 ? T("说\n吧。", "Say\nit.") : T("说吧。", "Say it."), { width: Math.min(slot.clientWidth, 1240) });
  const again = () => {
    clearTimeout(timer);
    timer = window.setTimeout(spell, 150);
  };
  return {
    enter() {
      stage.bear.feel({ eyes: "wide", mouth: "smile", pose: "cheer" });
      timer = window.setTimeout(spell, 750);
      window.addEventListener("resize", again);
    },
    leave() {
      clearTimeout(timer);
      window.removeEventListener("resize", again);
      stage.spell(null);
    },
  };
}
