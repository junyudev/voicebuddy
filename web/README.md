# voicebuddy.jyu.app

One page, one bear, no framework. `src/` is TypeScript that Bun bundles into `public/app.js` (not committed); everything else in `public/` is served as is.

```sh
bun install
bun run dev      # http://localhost:5599, rebuilds on save
bun run check    # types
wrangler deploy  # builds, then ships public/ and worker.js
```

- `src/stage/` is the WebGL 2 canvas behind the page: the bear (`shape`, `bear`, `face`), characters in flight (`loose`), shaders. The bear stands in whichever `[data-slot]` is nearest the middle of the window.
- `src/show.ts` is the hero's rant, `src/scream.ts` the visitor's own, `src/exhibits.ts` one scene per section, `src/copy.ts` the words they use.
- After changing any copy, run `scripts/fonts.py`: the fonts hold only the characters the site uses, in two files per weight so that English pages skip the Chinese one.
- `/zh` and `/en` are the same page with a link preview in one language. `build.ts` writes them from `index.html`.
- `public/voice/` is described in [scripts/voice.md](scripts/voice.md).
- `og.jpg`, `buddy.webp` and `bald.webp` are stills of the live bear, from `vb.stage.snapshot(side, radius)` in the console.
- `window-zh.webp` and `window-en.webp` are the app's own settings window. A debug build draws it from a scene in `src/rune_ui/scenes.rs`: `HEX_RENDER_LANGUAGE=zh hex app -- --snap window.png --scene mac-settings --theme dark`.
- `public/skill.md` is also compiled into the app (`src/agent_install.rs`), so it stays at that path.

Before changing a claim, check it against `docs/`. Easy to get wrong: the microphone is on standby between dictations by default; VoiceBuddy Cloud is a third-party service; Buddy needs GPT through a ChatGPT account; and only the pair of examples under `#context` may be called real.

What it learned from other sites: [reference/](reference/README.md).
