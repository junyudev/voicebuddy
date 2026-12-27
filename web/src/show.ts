// The hero: hold the key and a rant builds, line by line, until it blows the
// page apart. Let go and Buddy eats all of it and types something civil.
import { pieces, pull, send, swallow, type } from "./acting.ts";
import { Gale, loosen } from "./blow.ts";
import { ASK, POLITE, RANT } from "./copy.ts";
import { $, $$, announce, Cancelled, el, reduced, type Run, Runs, T, watch, zh } from "./dom.ts";
import { type Line, sound } from "./sound.ts";
import { clamp, mix, smooth } from "./stage/math.ts";
import type { Stage } from "./stage/stage.ts";

type Phase = "idle" | "rant" | "scream" | "ask" | "eat" | "answer";

/** One line of the rant while its characters hang in the air. */
interface Volley { flung: boolean }

const CJK = /[\u3000-\u9fff\uff00-\uffef—]/;
const CLOSING = /[，。！？、…—”’,.!?]/;
/** How far a character reaches along its row, in ems of the size it's drawn at. */
const wide = (character: string) => (CJK.test(character) ? 1 : 0.53);
const FIRST_HINT = T("按住，替你骂", "Hold it. Let it out.");

/** The least that stays together on a row: an English word, or a Chinese character with the punctuation after it. */
interface Unit { characters: { character: string; at: number }[]; width: number; gap: number }

const unitsOf = ({ words }: Line) => {
  const units: Unit[] = [];
  let before = "";
  for (const { t, start, end } of words) {
    const all = [...t.trim()];
    all.forEach((character, i) => {
      const latin = !CJK.test(character) && !CJK.test(before);
      const joins = units.length > 0 && (CLOSING.test(character) || /[“‘]/.test(before) || (latin && i > 0));
      if (!joins) units.push({ characters: [], width: 0, gap: before && latin ? 0.5 : 0 });
      const unit = units[units.length - 1];
      unit.characters.push({ character, at: mix(start, end, i / all.length) });
      unit.width += wide(character);
      before = character;
    });
  }
  return units;
};
/** Greedy rows no wider than `limit`, in ems. Without a limit, a row to each clause. */
const rowsOf = (units: Unit[], limit?: number) => {
  const rows: { units: Unit[]; width: number }[] = [];
  for (const unit of units) {
    const row = rows[rows.length - 1];
    const full = row && (limit ? row.width + unit.gap + unit.width > limit : /[，。！？,.!?]/.test(row.units.at(-1)!.characters.at(-1)!.character));
    if (!row || full) rows.push({ units: [unit], width: unit.width });
    else {
      row.units.push(unit);
      row.width += unit.gap + unit.width;
    }
  }
  return rows;
};

export class Show {
  readonly gale: Gale;
  phase: Phase = "idle";
  /** 0–1: how loud it has become. */
  rage = 0;
  private readonly runs = new Runs();
  private readonly hero = $(".hero");
  private readonly key = $<HTMLButtonElement>("[data-key]");
  private readonly hint = $("[data-hint]");
  private readonly ask = $("[data-ask]");
  private readonly state = $("[data-state]");
  private readonly reply = $("[data-reply]");
  private readonly placeholder = $(zh ? ".zh" : ".en", this.reply).textContent ?? "";
  private readonly chat = $("[data-chat]");
  private readonly copyBlock = $(".hero__copy");
  /** The headline's last line, which Buddy types himself in the end. */
  private readonly promised: HTMLElement[];
  private lines: Line[] = [];
  private pressed = 0;
  private holding = false;
  private stopVoice?: () => void;
  private released?: () => void;
  private gust = 0;
  private eatenAt = 0;
  private quiet = 1;
  private visible = true;

  constructor(private readonly stage: Stage) {
    const headline = $(zh ? "[data-loosen-zh]" : "[data-loosen-en]");
    loosen(headline);
    const nodes = [...headline.children];
    this.promised = nodes.slice(nodes.findLastIndex((node) => node.nodeName === "BR") + 1).flatMap((node) => $$(".loose", node));
    this.gale = new Gale(document);
    watch(this.hero, (visible) => (this.visible = visible), 0.15);
    stage.ticks.add((dt, time) => this.step(dt, time));
    this.bind();
    void this.bank().catch(() => {});
  }

  private async bank() {
    const response = await fetch("voice/voice.json");
    if (!response.ok) return;
    this.lines = ((await response.json()) as Record<string, Line[]>)[zh ? "zh" : "en"] ?? [];
    if (this.lines.length) await sound.fetch(this.lines[0].src);
  }
  /** A recorded line, or its text read at an even pace. */
  private line(id: string, text: string): Line {
    const known = this.lines.find((line) => line.id === id);
    if (known) return known;
    const pace = zh ? 0.13 : 0.055;
    let clock = 0;
    const words = (text.match(zh ? /[A-Za-z]+|\S/g : /\S+\s*/g) ?? []).map((t) => {
      const start = clock;
      clock += t.length * pace;
      return { t, start, end: clock };
    });
    return { id, src: "", dur: clock + 0.3, words };
  }
  /** One after another, so the next line never waits for the last. */
  private async preload() {
    for (const { src } of this.lines) await sound.load(src).catch(() => {});
  }
  /** Plays a line over whatever Buddy was saying. */
  private async speak({ src }: Line, run: Run) {
    if (!src) return false;
    const stop = await sound.say(src);
    if (!run.live()) {
      stop?.();
      throw new Cancelled();
    }
    this.stopVoice = stop;
    return stop !== undefined;
  }

  /** Whether Buddy stands in the hero. */
  private get home() { return this.hero.contains(this.stage.current?.element ?? null); }

  /* ---------- The key ---------- */

  private press() {
    if (this.holding || "still" in document.documentElement.dataset) return;
    sound.start();
    if (this.phase === "scream" || this.phase === "ask" || this.phase === "eat") return;
    if (this.phase === "rant") return this.released?.();
    void this.perform();
  }
  private lift() {
    // A finger unlocks sound only when it lifts.
    sound.start();
    if (!this.holding) return;
    this.holding = false;
    this.key.classList.remove("down");
    sound.lift();
    // A tap plays it through; a hold ends when you let go, like the real key.
    if (this.phase === "rant" && performance.now() - this.pressed > 380) this.released?.();
  }
  private bind() {
    const { key } = this;
    key.addEventListener("pointerdown", (event) => {
      if (event.button) return;
      key.setPointerCapture(event.pointerId);
      this.press();
    });
    key.addEventListener("pointerup", () => this.lift());
    key.addEventListener("pointercancel", () => this.lift());
    key.addEventListener("blur", () => { if (this.holding) this.lift(); });
    key.addEventListener("contextmenu", (event) => event.preventDefault());
    // Voice control and switches only click.
    key.addEventListener("click", (event) => {
      if (event.detail) return;
      this.press();
      this.lift();
    });

    const onKey = (event: KeyboardEvent) => event.target === key && (event.code === "Space" || event.key === "Enter");
    let alt = false;
    window.addEventListener("keydown", (event) => {
      // Any other key while Alt is down means a shortcut was meant, not Buddy.
      if (alt && event.key !== "Alt") {
        alt = false;
        return this.leave();
      }
      if (event.key === "Alt") {
        const elsewhere = event.ctrlKey || event.metaKey || event.shiftKey || !this.visible || (event.target as Element).closest?.("input");
        if (elsewhere || event.repeat) return;
        alt = true;
      } else if (!onKey(event)) return;
      event.preventDefault();
      if (!event.repeat) this.press();
    });
    window.addEventListener("keyup", (event) => {
      if (onKey(event)) event.preventDefault();
      else if (event.key !== "Alt" || !alt) return;
      alt = false;
      this.lift();
    });
    window.addEventListener("blur", () => {
      alt = false;
      if (this.holding) this.leave();
    });
  }

  /** Ends whatever is playing, puts back what it changed, and hands over a fresh run. */
  private clear() {
    const { stage } = this;
    this.stopVoice?.();
    this.stopVoice = this.released = undefined;
    sound.muzak(false);
    stage.loose.clear();
    stage.baldness = 0;
    stage.bear.face.text = "";
    this.rage = 0;
    this.holding = false;
    this.key.classList.remove("down");
    this.promised.forEach((character) => character.classList.remove("bit--away"));
    this.ask.replaceChildren();
    this.reply.replaceChildren(el("span", "faint", this.placeholder));
    this.state.textContent = "";
    this.hint.textContent = FIRST_HINT;
    return this.runs.start();
  }
  private enter(phase: Phase) {
    this.phase = phase;
    this.hero.dataset.phase = phase;
  }

  /* ---------- The scene ---------- */

  private async perform() {
    const run = this.clear();
    const { bear } = this.stage;
    this.enter("rant");
    // The key starts over, even with a scream's result still up.
    delete this.hero.dataset.scream;
    this.holding = true;
    this.pressed = performance.now();
    this.key.classList.add("down");
    sound.key();
    void this.preload();
    let heard = 0;
    const stopped = new Promise<void>((resolve) => (this.released = resolve));
    try {
      // The key can still be on screen while Buddy is already in the next section.
      if (!this.home) {
        this.pressed = Infinity;
        this.hero.scrollIntoView({ behavior: reduced ? "instant" : "smooth" });
        const patience = performance.now() + 2000;
        while (!this.home) {
          // Stopped on the way up: they've changed their mind.
          if (performance.now() > patience) return this.leave();
          await run.wait(50);
        }
        await run.wait(600);
      }
      this.reply.replaceChildren();
      this.hint.textContent = T("松手，交给 Buddy", "Let go. Buddy’s got this.");
      this.state.textContent = T("聆听中", "Listening");
      bear.feel({ eyes: "wide", mouth: "none", pose: "hold", heat: 0, chill: 0, lift: 0.4 });
      await run.wait(260);
      const rant = (async () => {
        for (const { id, text } of RANT) {
          await this.shout(this.line(id, text), text, heard / (RANT.length - 1), run);
          heard++;
        }
        // Silence. One hair.
        this.rage = 0;
        bear.feel({ eyes: "flat", mouth: "flat", pose: "hold", lift: 0.2 });
        this.hint.textContent = "…";
        await run.wait(1700);
      })();
      rant.catch(() => {});
      await Promise.race([rant, stopped]);
      if (!run.live()) throw new Cancelled();
      this.stopVoice?.();
      void this.finish(heard);
    } catch (error) {
      if (!(error instanceof Cancelled)) throw error;
    }
  }

  /** One spoken line: its characters appear as they're said, hang, then hit Buddy. */
  private async shout(line: Line, text: string, force: number, run: Run) {
    const { stage } = this;
    const { bear } = stage;
    const primal = force > 0.99;
    bear.feel({
      eyes: force < 0.25 ? "wide" : force < 0.6 ? "wince" : primal ? "dizzy" : "angry",
      mouth: force < 0.4 ? "none" : primal ? "yell" : "wobble",
      pose: force < 0.4 ? "hold" : force < 0.75 ? "brace" : "ears",
      heat: smooth(force * 1.15),
      lift: 0.35 + force * 0.5,
    });
    await this.speak(line, run);
    this.rage = force;
    const begun = performance.now();
    const volley: Volley = { flung: false };
    const units = unitsOf(line);
    const characters = units.flatMap((unit) => unit.characters);
    // With reduced motion nothing flies, so the line is written where the reply will go.
    if (reduced) {
      this.reply.replaceChildren(el("span", "faint", text));
      this.showChat();
    }
    const spots = this.compose(units, force);
    for (const [i, { character, at }] of characters.entries()) {
      await run.wait(Math.max(0, at * 1000 - (performance.now() - begun)));
      this.hurl(character, spots[i], force, volley);
      if (primal) this.stage.baldness = Math.max(this.stage.baldness, 0.25 + (i / characters.length) * 0.4);
    }
    if (primal) {
      while (performance.now() - begun < line.dur * 1000) {
        const through = (performance.now() - begun) / (line.dur * 1000);
        stage.baldness = Math.max(stage.baldness, through);
        this.hurl(T("啊", "A"), this.anywhere(), 1, volley);
        await run.wait(70);
      }
      stage.baldness = 1;
    } else {
      stage.baldness = Math.max(stage.baldness, clamp((force - 0.55) * 0.5));
      await run.wait(Math.max(0, line.dur * 1000 - (performance.now() - begun)) + 60);
    }
    volley.flung = true;
    await run.wait(primal ? 500 : 320 - force * 140);
  }

  /** Where each character of a line hangs: rows across the hero, bigger as it gets louder. */
  private compose(units: Unit[], force: number) {
    const { place } = this.stage;
    const room = Math.min(innerWidth * mix(innerWidth < 760 ? 0.8 : 0.5, 0.92, force), 1500);
    const want = mix(34, Math.min(170, innerWidth * 0.17), force ** 1.3) * (zh ? 1 : 1.15);
    const total = units.reduce((sum, unit) => sum + unit.gap + unit.width, 0);
    // From under the header down to the key, which has to stay in sight.
    const bottom = this.key.getBoundingClientRect().top - 12;
    const height = Math.max(120, bottom - 76);
    const fit = (rows: ReturnType<typeof rowsOf>) => ({ rows, size: Math.min(want, room / Math.max(...rows.map((row) => row.width)), height / (rows.length * 1.12)) });
    // A row to each clause if that's nearly as big as it gets; else as many rows as make it
    // biggest, with a little slack so the last isn't one stray word.
    const [first, ...more] = [1, 2, 3, 4].map((count) => fit(rowsOf(units, Math.max((total / count) * 1.14, ...units.map((unit) => unit.width)))));
    const biggest = more.reduce((best, next) => (next.size > best.size ? next : best), first);
    const clauses = fit(rowsOf(units));
    const { rows, size } = clauses.size > biggest.size * 0.8 ? clauses : biggest;
    const lean = (Math.random() - 0.5) * 0.16 * force;
    const half = (rows.length * size * 1.12) / 2;
    const middle = {
      x: mix(place.x, innerWidth / 2, clamp(force * 1.2)),
      // Low on Buddy's face.
      y: clamp(mix(place.y + place.r * 0.9, place.y + place.r * 0.35, force), bottom - height + half, bottom - half),
    };
    return rows.flatMap((row, r) => {
      const y = (r - (rows.length - 1) / 2) * size * 1.12;
      let along = -row.width / 2;
      return row.units.flatMap((unit, u) => {
        along += u ? unit.gap : 0;
        return unit.characters.map(({ character }) => {
          const x = (along + wide(character) / 2) * size;
          along += wide(character);
          return { x: middle.x + x * Math.cos(lean) - y * Math.sin(lean), y: middle.y + x * Math.sin(lean) + y * Math.cos(lean), size, turn: lean };
        });
      });
    });
  }
  private anywhere() {
    const size = 60 + Math.random() * 150;
    return { x: Math.random() * innerWidth, y: innerHeight * (0.25 + Math.random() * 0.7), size, turn: (Math.random() - 0.5) * 1.2 };
  }

  /** One character: slaps onto the glass, then flies at Buddy and joins the storm around it. */
  hurl(text: string, spot: { x: number; y: number; size: number; turn: number }, force: number, volley: Volley) {
    const { stage } = this;
    sound.pop(force);
    stage.ring(spot.x, spot.y, 0.18 + force * 0.4, 500 + force * 700);
    if (reduced) return;
    this.gust = Math.max(this.gust, 0.3 + force * 0.7);
    const seed = Math.random();
    const orbit = { angle: seed * 6.28, radius: 1.75 + Math.random() * 1.1, y: (Math.random() - 0.5) * 2.2, speed: (2 + Math.random() * 2.4) * (0.5 + force), size: 15 + Math.random() * 15 + force * 10 };
    // A scream sends dozens a second. Those fade in at their own size, already glowing: big
    // white flashes that fast can trigger a seizure (WCAG 2.3.1).
    const scream = volley.flung;
    const slam = scream ? 0 : 0.9 - force * 0.6;
    // White-hot on the glass, embers in the storm.
    const colour = (t: number): [number, number, number] => [1, mix(0.97, 0.5, t), mix(0.98, 0.26, t)];
    let mode: "hang" | "fly" | "orbit" | "eaten" = "hang";
    let since = 0;
    let from = { ...spot };
    stage.loose.add({
      text, x: spot.x, y: spot.y, size: spot.size, z: 3, turn: spot.turn, alpha: 0, color: scream ? [1, 0.62, 0.3] : [1, 0.98 - force * 0.03, 0.97 - force * 0.13],
      tick: (g, dt) => {
        since += dt;
        g.alpha = Math.min(1, g.age * 8);
        const { place } = stage;
        if (mode === "hang") {
          const slap = 1 + Math.exp(-g.age * 16) * slam;
          const jitter = force * force * 9;
          g.x = spot.x + (Math.random() - 0.5) * jitter;
          g.y = spot.y + (Math.random() - 0.5) * jitter;
          g.size = spot.size * slap;
          if (volley.flung || this.phase !== "rant" && this.phase !== "scream") {
            [mode, since, from] = ["fly", -seed * 0.16, { ...spot, x: g.x, y: g.y }];
          }
        } else if (mode === "fly") {
          const t = clamp(since / (0.3 - force * 0.1));
          const pull = t * t;
          g.x = mix(from.x, place.x + (seed - 0.5) * place.r, pull);
          g.y = mix(from.y, place.y + (((seed * 7) % 1) - 0.5) * place.r, pull);
          g.size = mix(from.size, orbit.size * 1.5, pull);
          g.turn += dt * (seed - 0.5) * 24;
          g.stretch = 1 + pull * 0.9;
          if (t >= 1) {
            [mode, since] = ["orbit", 0];
            const push = 0.4 + force * 2.4;
            stage.bear.hit([(place.x - from.x) / innerWidth * push * 2, (from.y - place.y) / innerHeight * push, -push * 0.8], (seed - 0.5) * push * 2);
            if (seed < 0.4) {
              sound.slam(force * 0.7);
              stage.ring(place.x, place.y, 0.2 + force * 0.5, 900);
            }
          }
        } else if (mode === "orbit") {
          // A tornado of everything said so far, passing behind Buddy and in front.
          orbit.angle += dt * orbit.speed * (0.7 + this.rage * 1.5);
          const out = orbit.radius * smooth(clamp(since * 2.2)) + 0.4;
          const spot3 = stage.toPage([Math.cos(orbit.angle) * out, orbit.y * 0.72 + Math.sin(orbit.angle * 2 + seed * 6) * 0.14, Math.sin(orbit.angle) * out]);
          const ease = 1 - Math.exp(-dt * 16);
          g.x = mix(g.x, spot3.x, ease);
          g.y = mix(g.y, spot3.y, ease);
          g.z = Math.sin(orbit.angle) * out;
          g.size = mix(g.size, orbit.size * (1 + g.z * 0.2), ease);
          g.stretch = 1;
          g.turn = Math.sin(orbit.angle + seed) * 0.5;
          g.color = colour(this.stage.bear.heat);
          if (this.phase === "eat") [mode, since, from] = ["eaten", -((this.stage.time - this.eatenAt) + seed * 0.75), { x: g.x, y: g.y, size: g.size, turn: g.turn }];
        } else {
          const t = clamp(since / 0.55);
          const pull = t ** 3;
          const { x, y } = stage.mouth;
          const swirl = seed * 6.28 + since * 9;
          const loop = Math.sin(clamp(t) * Math.PI) * place.r * 0.5;
          g.z = 3;
          g.x = mix(from.x, x, pull) + Math.cos(swirl) * loop * t;
          g.y = mix(from.y, y, pull) + Math.sin(swirl) * loop * t;
          g.size = mix(from.size, 4, pull);
          g.stretch = 1 + t * 1.6;
          g.turn = swirl + 1.57;
          if (t >= 1) {
            stage.bear.boing(0.22);
            return false;
          }
        }
        return g.age < 60;
      },
    });
  }

  /** The instruction, readable at once and lit up word by word as it's said. */
  private async instruct(run: Run) {
    const line = this.line("ask", ASK);
    const words = line.words.map(({ t }) => el("span", "", t));
    this.ask.classList.remove("eaten");
    this.ask.replaceChildren(...words);
    await this.speak(line, run);
    const begun = performance.now();
    const until = (seconds: number) => run.wait(Math.max(0, seconds * 1000 - (performance.now() - begun)));
    for (const [i, { start }] of line.words.entries()) {
      await until(start);
      words[i].classList.add("lit");
    }
    await until(line.dur);
  }
  /** Let go: Buddy is told what to make of it, then everything goes down in one breath. */
  async finish(heard: number, answer = POLITE[heard < 3 ? 0 : heard < 5 ? 1 : 2]) {
    const run = this.runs.start();
    const { stage } = this;
    const { bear } = stage;
    this.released = undefined;
    this.rage = 0;
    const alone = !("scream" in this.hero.dataset);
    if (alone) this.promised.forEach((character) => character.classList.add("bit--away"));
    try {
      this.enter("ask");
      this.hint.textContent = "";
      bear.feel({ eyes: "soft", mouth: "none", pose: "hold", heat: 0.12, chill: 0.6 });
      await this.instruct(run);
      this.state.textContent = T("Buddy 在改", "Buddy’s on it");
      this.eatenAt = stage.time;
      this.enter("eat");
      bear.feel({ eyes: "wince", mouth: "vacuum", pose: "cheeks", heat: 0, chill: 1, lift: 0.75 });
      sound.suck(1.25);
      bear.boing(2);
      await pull(stage, [this.ask], () => stage.mouth, run, reduced ? 0 : 750);
      this.ask.replaceChildren();
      // What was said grows into the fur.
      stage.feed(RANT.slice(0, Math.max(1, heard + 1)).map((line) => line.text).join("").replace(/[，。！？“”—、,.!?\s]/g, ""), 0.3);
      stage.baldness = 0;
      await swallow(stage, run, 4);
      bear.feel({ eyes: "open", pose: "hold" });
      await run.wait(360);
      if (heard > 4) {
        bear.face.text = T("嗝", "burp");
        sound.burp();
        bear.boing(3);
        stage.ring(stage.mouth.x, stage.mouth.y, 0.7, 500);
        await run.wait(620);
        bear.face.text = "";
        bear.feel({ eyes: "soft" });
        await run.wait(320);
      }
      this.enter("answer");
      sound.muzak(true);
      const polite = this.line("polite", answer);
      const spoken = answer === POLITE[2] && (await this.speak(polite, run));
      const pace = spoken ? Math.min(150, (polite.dur * 1000) / pieces(answer).length / 1.12) : undefined;
      const typed = type(stage, this.reply, answer, run, { pace, babble: !spoken });
      // A scream's result is higher up, with a button someone may be reaching for.
      if (alone) this.showChat();
      await typed;
      announce(answer);
      this.state.textContent = T("已打出 ✓", "Typed ✓");
      sound.done();
      if (alone) await this.keepPromise(run);
      bear.feel({ eyes: "happy", mouth: "smile", pose: "cheer" });
      await run.wait(1500);
      bear.feel({ pose: "hold", chill: 0 });
      this.hint.textContent = T("再骂一次", "Go again");
      await run.wait(5200);
      sound.muzak(false);
      this.enter("idle");
      bear.feel({ eyes: "open", mouth: "none", lift: 0.3 });
    } catch (error) {
      if (!(error instanceof Cancelled)) throw error;
    }
  }
  /** The headline said what it would type. Here it is, at headline size. */
  private async keepPromise(run: Run) {
    await run.wait(260);
    const { promised } = this;
    if (promised[0].getBoundingClientRect().top < 0) {
      // A small screen went down to the reply. Time to read it, then back up.
      await run.wait(1100);
      promised[0].scrollIntoView({ block: "center", behavior: reduced ? "instant" : "smooth" });
      await run.wait(500);
    }
    this.stage.bear.feel({ mouth: "round" });
    for (const character of promised) {
      send(this.stage, character, () => this.stage.mouth, 0.55);
      sound.babble(character.textContent ?? "");
      await run.wait(zh ? 110 : 55);
    }
    await run.wait(560);
    sound.save();
    this.stage.bear.boing(2.4);
  }
  /** On a small screen the reply would land below the fold. */
  private showChat() { this.chat.scrollIntoView({ block: "nearest", behavior: reduced ? "instant" : "smooth" }); }

  /** Clears the way for the visitor's own scream. */
  take() {
    const run = this.clear();
    this.enter("scream");
    return run;
  }
  /** Back to the start, from anywhere. */
  reset() {
    this.clear();
    this.enter("idle");
    // He may already stand somewhere else.
    this.stage.bear.feel({ eyes: "open", mouth: "none", pose: this.stage.current?.pose, heat: 0, chill: 0, lift: 0.3 });
  }
  /** The visitor moved on: the show ends. */
  leave() { if (this.phase !== "idle") this.reset(); }
  hintText(text: string) { this.hint.textContent = text; }

  private step(dt: number, time: number) {
    const { stage } = this;
    const { bear } = stage;
    const ranting = this.phase === "rant" || this.phase === "scream";
    const spoken = this.phase === "rant" ? Math.max(sound.level * (0.4 + this.rage), this.gust * this.rage) : this.phase === "scream" ? this.rage : 0;
    this.gust *= Math.exp(-dt * 5);
    const force = ranting ? clamp(spoken) : 0;
    const calm = reduced ? 0.25 : 1;
    if (ranting) {
      stage.blow[2] = mix(stage.blow[2], -force * 4.2 * calm, 1 - Math.exp(-dt * 12));
      stage.blow[1] = mix(stage.blow[1], force * 1.1 * calm, 1 - Math.exp(-dt * 12));
      stage.hum = 0.1 + force * 0.5;
    } else if (this.phase === "eat") {
      // The breath in pulls the other way.
      stage.blow[2] = mix(stage.blow[2], 1.6 * calm, 1 - Math.exp(-dt * 8));
    } else {
      stage.blow[1] *= Math.exp(-dt * 6);
      stage.blow[2] *= Math.exp(-dt * 6);
      stage.hum = mix(stage.hum, 0.1, 1 - Math.exp(-dt * 2));
    }
    bear.shiver = mix(bear.shiver, ranting ? (0.15 + force) * this.rage * calm : 0, 1 - Math.exp(-dt * 10));
    bear.face.level = ranting ? force : bear.face.level;
    const over = clamp((this.rage - 0.45) / 0.55);
    this.gale.force = reduced ? 0 : over * over * force;
    this.gale.tremble = reduced ? 0 : this.rage ** 2 * 2.4;
    this.gale.step(dt, time);
    // The headline makes room for the rant before it's blown away.
    this.quiet = mix(this.quiet, ranting && this.rage > 0.2 ? 0.14 : 1, 1 - Math.exp(-dt * 5));
    this.copyBlock.style.opacity = this.quiet > 0.995 ? "" : this.quiet.toFixed(3);
    sound.weather(ranting ? this.rage * this.rage * 0.8 : 0, ranting ? force * this.rage : 0);
  }
}
