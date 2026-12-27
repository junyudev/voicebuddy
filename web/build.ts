// Bundles src/main.ts into public/app.js and writes zh.html and en.html: the same page,
// for links that should preview in one language. `bun build.ts --watch` also serves public/
// on :5599 the way Cloudflare does (extensionless pages, 404.html).
import { watch } from "node:fs";

const PREVIEWS = {
  zh: { title: "你说气话，它打人话。", description: "会听话的输入法。敢不敢吼一嗓子，把它吼秃？" },
  en: { title: "You scream. It types “Kind regards.”", description: "Dictation with a Buddy in it. Can you scream it bald?" },
};
const pages = async () => {
  const page = await Bun.file("public/index.html").text();
  await Promise.all(Object.entries(PREVIEWS).map(([lang, { title, description }]) => {
    const meta = (html: string, name: string, content: string) => html.replace(new RegExp(`(<meta (?:property|name)="${name}" content=")[^"]*`), `$1${content}`);
    const one = meta(meta(meta(meta(page, "og:title", title), "og:description", description), "description", `${title} ${description}`), "og:url", `https://voicebuddy.jyu.app/${lang}`);
    return Bun.write(`public/${lang}.html`, one.replace('<html lang="zh-CN">', `<html lang="${lang === "zh" ? "zh-CN" : "en"}">`));
  }));
};

const build = async () => {
  const result = await Bun.build({
    entrypoints: ["src/main.ts"],
    outdir: "public",
    naming: "app.js",
    target: "browser",
    minify: !process.argv.includes("--watch"),
  });
  if (!result.success) throw new AggregateError(result.logs, "build failed");
  await pages();
};

await build();
if (process.argv.includes("--watch")) {
  const rebuild = () => void build().catch((error) => console.error(error));
  watch("src", { recursive: true }, rebuild);
  watch("public/index.html", rebuild);
  Bun.serve({
    hostname: "localhost",
    port: Number(process.env.PORT ?? 5599),
    async fetch(request) {
      const path = decodeURIComponent(new URL(request.url).pathname);
      const names = path.includes("..") ? [] : path.endsWith("/") ? [`${path}index.html`] : [path, `${path}.html`];
      for (const name of names) {
        const file = Bun.file(`public${name}`);
        if (await file.exists()) return new Response(file, { headers: { "cache-control": "no-store" } });
      }
      return new Response(Bun.file("public/404.html"), { status: 404 });
    },
  });
}
