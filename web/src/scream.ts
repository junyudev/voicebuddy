// The dare: the visitor's own voice against the fur. The microphone is only
// measured for loudness, in this page.
import { POLITE, VERDICTS } from "./copy.ts";
import { $, announce, Cancelled, reduced, T, zh } from "./dom.ts";
import type { Show } from "./show.ts";
import { sound } from "./sound.ts";
import { clamp, mix } from "./stage/math.ts";
import type { Stage } from "./stage/stage.ts";

const CRIES = T([..."啊啊啊啊啊嗷吼！"], [..."AAAAARGH!"]);
const LIMIT = 16;

export class Scream {
  private readonly hero = $(".hero");
  private readonly left = $("[data-fur-left]");
  private readonly verdict = $("[data-verdict]");
  private readonly note = $("[data-scream-note]");
  private readonly shareButton = $<HTMLButtonElement>("[data-share]");
  private card?: Promise<Blob>;
  private asking = false;
  private saved = 0;
  private stop = () => {};

  constructor(private readonly stage: Stage, private readonly show: Show) {
    document.addEventListener("click", (event) => {
      const target = event.target as Element;
      if (target.closest("[data-dare]")) void this.dare();
      if (target.closest("[data-scream-done]")) this.stop();
      if (target.closest("[data-share]")) void this.share();
      if (!target.closest("[data-scream-close]")) return;
      this.close();
      this.hero.querySelector<HTMLElement>(".dare[data-dare]")!.focus({ preventScroll: true });
    });
  }

  /** Ends it wherever it is, and lets go of the microphone. */
  close() {
    this.stop();
    delete this.hero.dataset.scream;
    this.show.reset();
  }
  /** The page is out of sight: nothing listens on, but a result stays to be saved. */
  hush() { if (this.hero.dataset.scream === "live") this.close(); }

  private async dare() {
    const { stage, show, hero } = this;
    if (this.asking) return;
    this.asking = true;
    sound.start();
    const microphone = await sound.microphone().catch(() => undefined);
    this.asking = false;
    if (!microphone) {
      const sorry = T("没拿到麦克风。按住上面的键也行。", "No microphone. Hold the key instead.");
      show.hintText(sorry);
      // The hint is hidden while a result is up.
      this.note.textContent = sorry;
      announce(sorry);
      return;
    }
    // The question can sit there for a while. Whoever scrolled on has said no.
    if (!hero.contains(stage.current?.element ?? null) || document.hidden) return microphone.close();
    const run = show.take();
    this.card = undefined;
    hero.dataset.scream = "live";
    hero.scrollIntoView({ block: "start", behavior: reduced ? "instant" : "smooth" });
    this.verdict.textContent = T("吼。", "Scream.");
    this.note.textContent = T("只在本页测音量，不录音，不上传。", "Loudness is measured in this page. Nothing is recorded or sent.");
    this.left.textContent = "100%";
    show.hintText("");
    $("[data-scream-done]").focus({ preventScroll: true });
    const { bear } = stage;
    bear.feel({ eyes: "open", mouth: "none", pose: "rest", heat: 0, chill: 0, lift: 0.35 });

    const floor: number[] = [];
    let quietSince = 0;
    let begun = 0;
    let clock = 0;
    let emitted = 0;
    let bald = 0;
    let loud = 0;
    const volley = { flung: true };
    const finished = new Promise<void>((resolve) => {
      const listen = (dt: number) => {
        // Checked first: a scene that has ended mustn't touch Buddy again.
        if (!run.live()) return this.stop();
        clock += dt;
        const level = microphone.level();
        if (clock < 0.5) floor.push(level);
        const base = Math.max(Math.min(...floor, -38), -62);
        // Talking lands near a third, a real yell close to one.
        loud = mix(loud, clamp((level - base - 14) / 34), 1 - Math.exp(-dt * 18));
        show.rage = loud;
        if (loud > 0.25) begun ||= clock;
        quietSince = loud > 0.16 ? clock : quietSince;
        bald = Math.min(1, bald + Math.max(0, loud - 0.3) * dt * 0.62);
        stage.baldness = bald;
        bear.feel({
          heat: clamp(loud * 1.2),
          eyes: loud > 0.75 ? "dizzy" : loud > 0.35 ? "wince" : bald > 0.5 ? "wide" : "open",
          mouth: loud > 0.7 ? "yell" : loud > 0.3 ? "wobble" : "none",
          pose: loud > 0.7 ? "ears" : loud > 0.3 ? "brace" : "rest",
          lift: 0.35 + loud * 0.5,
        });
        this.left.textContent = `${Math.round((1 - bald) * 100)}%`;
        emitted += loud * loud * dt * 16;
        while (emitted > 1) {
          emitted -= 1;
          const size = 40 + loud * 150 * (0.5 + Math.random());
          show.hurl(CRIES[Math.floor(Math.random() * CRIES.length)], { x: innerWidth * (0.1 + Math.random() * 0.8), y: innerHeight * (0.55 + Math.random() * 0.4), size, turn: (Math.random() - 0.5) * 0.9 }, loud, volley);
        }
        if ((begun && clock - quietSince > 1.3) || clock > LIMIT || (!begun && clock > 8)) this.stop();
      };
      this.stop = () => {
        this.stop = () => {};
        stage.ticks.delete(listen);
        microphone.close();
        resolve();
      };
      stage.ticks.add(listen);
    });
    try {
      await run.until(finished);
      show.rage = 0;
      bear.feel({ eyes: "flat", mouth: "flat", pose: "rest", heat: 0, lift: 0.2 });
      const verdict = VERDICTS.find(([limit]) => bald < limit)![1];
      this.verdict.textContent = verdict;
      this.note.textContent = "";
      announce(verdict);
      // Drawn once he has cooled down; whoever saves sooner waits for it.
      this.card = run.wait(900).then(() => this.draw(bald, verdict));
      hero.dataset.scream = "done";
      this.shareButton.focus({ preventScroll: true });
      await this.card;
      await run.wait(900);
      await show.finish(5, POLITE[2]);
    } catch (error) {
      if (!(error instanceof Cancelled)) throw error;
      // Left behind, unless this very moment belongs to the next scream.
      if (show.phase !== "scream") delete hero.dataset.scream;
    }
  }

  /** The picture people send around: the bear as they left it, and what it typed anyway. */
  private async draw(bald: number, verdict: string) {
    const [W, H] = [1080, 1440];
    const still = this.stage.snapshot(W, 270);
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = [W, H];
    const ctx = canvas.getContext("2d")!;
    const font = (size: number, weight = 800) => `${weight} ${size}px Maple, "PingFang SC", "Microsoft YaHei", monospace`;
    ctx.fillStyle = "#0a0815";
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "rgb(158 148 255 / .2)";
    for (let y = 0; y < H; y += 24) {
      for (let x = 0; x < W; x += 24) {
        const r = 5.5 * Math.max(0, 1 - Math.abs(Math.hypot(x - W / 2, y - 560) - 560) / 260);
        ctx.beginPath();
        ctx.arc(x + 12, y + 12, r, 0, 7);
        ctx.fill();
      }
    }
    ctx.drawImage(still, 0, 0);
    // Nothing flies through the words.
    const ground = ctx.createLinearGradient(0, 955, 0, 1005);
    ground.addColorStop(0, "rgb(10 8 21 / 0)");
    ground.addColorStop(1, "#0a0815");
    ctx.fillStyle = ground;
    ctx.fillRect(0, 955, W, H - 955);
    ctx.textAlign = "left";
    ctx.fillStyle = "#f4f2ff";
    ctx.font = font(T(74, 62));
    ctx.fillText(T(`我吼掉了它 ${Math.round(bald * 100)}% 的毛`, `I screamed off ${Math.round(bald * 100)}% of its fur`), 72, 1060, W - 144);
    ctx.font = font(40);
    ctx.fillStyle = "#9e94ff";
    ctx.fillText(verdict, 72, 1126);
    ctx.fillStyle = "rgb(244 242 255 / .6)";
    ctx.font = font(30, 400);
    ctx.fillText(T("甲方说再改一版，它替我回：", "My client wants one more round. It typed:"), 72, 1198);
    ctx.fillStyle = "#f4f2ff";
    let y = 1246;
    for (const paragraph of POLITE[2].split("\n")) {
      let line = "";
      for (const piece of paragraph.match(/[\u3000-\u9fff\uff00-\uffef]|\S+\s*/g) ?? []) {
        if (ctx.measureText(line + piece).width > W - 144) {
          ctx.fillText(line, 72, y);
          [line, y] = ["", y + 44];
        }
        line += piece;
      }
      ctx.fillText(line, 72, y);
      y += 44;
    }
    ctx.fillStyle = "rgb(244 242 255 / .6)";
    ctx.font = font(28, 400);
    ctx.fillText("voicebuddy.jyu.app", 72, H - 44);
    return new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("no image"))), "image/png"));
  }

  private async share() {
    const card = await this.card?.catch(() => undefined);
    if (!card) return;
    const file = new File([card], "voicebuddy-bald.png", { type: "image/png" });
    const link = `https://voicebuddy.jyu.app/${zh ? "zh" : "en"}`;
    const data = { files: [file], text: T(`你能把它吼秃吗？${link}`, `Can you scream it bald? ${link}`) };
    if (navigator.canShare?.(data) && matchMedia("(pointer: coarse)").matches) {
      await navigator.share(data).catch(() => {});
      return;
    }
    const anchor = document.createElement("a");
    anchor.href = URL.createObjectURL(file);
    anchor.download = file.name;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(anchor.href), 4000);
    this.shareButton.textContent = T("已存成图片", "Image saved");
    clearTimeout(this.saved);
    this.saved = window.setTimeout(() => (this.shareButton.textContent = T("存成图片", "Save the picture")), 1800);
  }
}
