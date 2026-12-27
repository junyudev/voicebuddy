# OpenCode and the Anomaly family

Study notes for the VoiceBuddy site. Main page: <https://opencode.ai>. Siblings by the same team: <https://anoma.ly>, <https://anoma.ly/spaceman>, <https://psychoscript.com>, <https://anoma.ly/darkline>. "Measured" means read from the live pages at 1440x900 on 27 December 2026. Everything else comes from the public sources, pinned to:

- [opencode `4d7244e`][oc], site in `services/site`
- [spaceman `ae54efb`][sm], site in `website`
- [psychoscript `bca03a8`][ps], site in `website`
- [darkline `11ee470`][dl], site in `site`

Study only: no code or assets from here go into our site.

## The feel in one paragraph

OpenCode is a spec sheet that is quietly alive. Everything structural is one grey ramp, square corners, 1px lines and a mono face, so the page reads as fast and honest before you read a word. Then a few objects move: a sphere of LED dots breathing in one card, logos that resolve out of a 2x2 dither, digits that spin once, a footer wordmark that draws itself like a CAD file and turns out to be draggable. Every effect belongs to one family (dots, cells, hairlines), happens once, and is over in about a second. The siblings show the opposite pole: Spaceman, Psychoscript and Darkline each put one enormous idea behind one click and keep the page around it plain. The shared rule is a sober shell with one thing in it that is far better than it needs to be.

![Hero with the Terminal card hovered](shots/opencode-hero-card-hover.webp)

## OpenCode: layout and tokens

Source: [site.css][site-css], [hero-title.css][hero-css], and the team's own rulebook, [DESIGN.md][design]. That file is 163 lines of one-line rules, each linked to a live component page. It is worth reading in full.

| Thing | Value |
| --- | --- |
| Dark ramp | `#0c0c0c` page, `#161616` raised, `#1a1a1a` weak fill, `#242424` neutral button, `#2e2e2e` border, `#4b4b4b`, `#6a6a6a`, `#8f8f8f` weak text, `#aeaeae` text, `#dbdbdb`, `#fafafa` strong |
| Light ramp | `#fbfbfb` page, `#ffffff`, `#f5f5f5`, `#eeeeee`, `#e0e0e0` border, `#d2d2d2`, `#888888`, `#6b6b6b`, `#5c5c5c`, `#3a3a3a`, `#161616` |
| Theming | Every token is a `light-dark()` pair, so flipping `color-scheme` on any subtree reverses it |
| Accent | One link blue (`#3b5cf6` light, a paler blue in dark) for links, focus, hover ring and open states. Green appears once, in the status bars |
| Mono | OpenMono (their own, OFL): nav, labels, titles, numbers, code |
| Sans | Inter: anything you read as a sentence |
| h1 | Measured 57.9px, line height 1.05, tracking -.03em, weight 400. Sized as `cells x 0.57em` to span exactly three cards, capped at 64px (48px on phones) |
| Lead / nav / card title / section label | 18px at 1.4 / 15px / 17px / 17px |
| Stats | Measured 63.4px mono, tracking -.03em |
| Smallest text | 12px desktop, 14px on phones for anything meaningful |
| Faux medium | Titles stay weight 400 with `-webkit-text-stroke: .2px currentColor`, so no second font file |
| Radii | 0 everywhere; 50% for orbs and avatars; 999px pills; 22.5% app icons. Nothing between |
| Grid | Left column to x=306, then four columns, 16px gutter, 24px edge, page stops at 1728px |
| Section rhythm | 72px above and 72px below each hairline |

- Structure is the brand. Each section is one row: a mono label in column one, body in columns two and three, column four empty. That empty column is what makes a dense page feel calm.
- The page is 4,578px tall, about five screens: hero, trust row, ten features, three start steps, two logo grids, proof, one banner, footer. No section repeats an argument.
- The hero is not a hero image. It is four 304 x 379 cards, one per product surface, and the fourth is cropped by the window edge to say "scroll me".
- Hairlines sit at 1.3 to 1.5:1 against the page. The rulebook states that number. You feel the grid more than you see it.

![Hairline logo grids in the four-column layout](shots/opencode-hairline-grid.webp)

**Bracketed nav.** `[1] Docs`, `[2] Product`, seven items, fixed at the left through the whole scroll. Numbers are one step fainter than labels; hover and current bring both to `#fafafa` in 150ms, with no underline and no background. The footer list reuses the pattern with empty brackets, `[ ] Community`, and swaps the brackets for four green bars on the status row. The craft is in alignment: the bracket glyph has .154em of side bearing, so the list shifts left by exactly that and the logo is sized to the brackets' ink ([site.css][site-css], `--bracket-bearing`).

**Buttons.** 36px tall, square, Inter 14px/500, `#fafafa` on `#0c0c0c`. Hover adds a 1px blue ring 2px outside the button. Press scales to .985. An open menu keeps the trigger filled blue. The primary is a split button: detected platform on the left, everything else behind the chevron.

## OpenCode: the effects

### Dot sphere (Mobile card)

![Four moments of the sphere loop](shots/opencode-dot-sphere.webp)

- Live, it is a video: 720x900, 8s seamless loop, 147KB AV1 (336KB HEVC fallback), with an AVIF first frame.
- It was rendered from their real voice orb, [wisp-orb.ts][wisp], itself a port of the OpenCode Mobile Metal shader. A dark glass lens sits over a lattice of dots; each dot has a fast and a slow phosphor. It is lit by the traces of two voices.
- The voice model behind it: 240Hz fixed step; level with 35ms attack and 95ms release; a slow energy reservoir (1.8s) so a long phrase warms it up; an onset kick on a 1.3Hz underdamped spring.
- Why it works: the dots never move. Only their brightness does. Your eye supplies the motion, and it stays crisp at any size.
- The lesson is the pipeline: product component, then baked loop, then marketing card. The art cannot drift from the product, and the page ships no shader.

### Dither wash (logos, tiles, avatars, numbers)

![Avatars resolving through the Bayer levels while digits spin](shots/opencode-dither-wash.webp)

- [reveal.ts][reveal] generates mask images as inline SVG data URLs: a 2x2 Bayer matrix of 3px cells (6px tile), fill order `0 2 / 3 1`, stepped through with linear keyframes on `mask-image` ([reveal.css][reveal-css]). No canvas, no per-frame script, any DOM node can wear it.
- 280ms per item. Items start on a diagonal from the top left, 30ms apart for avatars, 60ms for tiles, 160ms for the logo row. An avatar only joins once its image has decoded.
- The trust row then swaps one logo every 2.2s in place, even slots first so neighbours never change together ([logo-wall-motion.ts][logowall]). The outgoing logo dithers out while the new one dithers in.
- Numbers are slot reels, 14 or more random digits each, 1.1s on `cubic-bezier(.16,1,.3,1)`, 70ms per digit and 120ms per stat ([slot-stat.ts][slot]). They start and end on the true digit, so there is never a zero.
- Entrances wait until 30% of the element is visible above the bottom 15% of the window. If it is already on screen at load, they wait 300ms ([entrance.ts][entrance]).

### Dot field (Console banner)

![Light theme, and the dot field banner](shots/opencode-light-and-dots.webp)

- [console-dots.ts][dots] draws 2px dots once into a canvas and uses it as a CSS mask, so colour comes from the theme. Spacing is 24px at the centre and tightens to 8px at the edges (exponent .8). Every fourth column is full strength, the rest 60%.
- A vertical gradient hides the top 55%. The field opens from the centre over 1.1s, then a soft 105 degree band drifts across every 7s, paused off screen.

### Wireframe wordmark (footer)

![The wordmark drawing itself, then a letter being dragged](shots/opencode-wordmark-draw-drag.webp)

- Inline SVG on a 234 x 42 grid. Outlines and 45 degree hatch use the border colour with non-scaling 1px strokes. Every corner has a tiny square node, like a vector editor.
- Entrance: each letter draws clockwise from its top left corner over 700ms, letters 150ms apart, `cubic-bezier(.65,0,.35,1)`. The hatch wipes in on the same curve. Each node fades in at the instant the line passes it, computed by inverting the bezier. About 1.9s in total ([wordmark.ts][wordmark]).
- Then it is a toy. Letters drag and swap with a 180ms slide and 3 units of hysteresis; the held letter goes blue and the others dim. Out of order, the whole mark turns blue and a bar slides up: "Like letters? Check out the OpenCode font".
- It is also a proper listbox: arrow keys, Space to pick up, Escape to cancel, and a live region that announces moves.
- On phones it stacks into "open" over "code", in CSS only.

### Cards

- At rest each card plays a tiny 15 to 21KB loop. On hover or focus it crossfades to a 350 to 530KB product demo in 320ms, waiting for `requestVideoFrameCallback` so it never flashes black ([card-video.ts][cardvideo]).
- Clicking through morphs the card into the product page hero with a cross-document view transition: 380ms out, 340ms back, `cubic-bezier(.32,.72,0,1)`, scaled down to 75% for short trips ([card-morph.ts][cardmorph]).

### The floating button

![The corner button and its pop-up](shots/opencode-voice-button-popover.webp)

- It looks like a sound toggle. It is an advert for Hex: a 39.5px black disc in a 72px target, five static bars, and a pop-up reading "Like talking to your computer? Hex is free, open source dictation for Mac, Windows, Linux and mobile." Buttons: "Get Hex" and "Maybe later" ([hex-panel.tsx][hexpanel]).
- Motion: the disc grows to 52px in 240ms with `cubic-bezier(.34,1.4,.64,1)`; the panel rises 6px in 220ms; title, body and buttons follow at 50, 100 and 150ms.
- The panel's code loads on hover, focus or press, never before. The button fades out in 150ms whenever any other menu opens.
- Behind a flag that is off ([flag.ts][flag]) sits a full voice mode: ask the site a question aloud, 1,154 lines. Its best part is the failure copy. Each reason (blocked, no microphone, in-app browser, insecure page) has a two to five word title and one instruction for that exact platform ([voice-mode.tsx][voicemode]).
- It also contains a Canvas 2D port of Hex's recording pill, [dot-scope.ts][scope]: 43 x 9 dots at 2.6px pitch in a 112 x 26 plate, two traces, 240Hz step, an automatic level so quiet and loud microphones move it equally.

### 404

![The abandoned arcade](shots/opencode-404-arcade.webp)

- A painted room split into layers (room, light, cabinet). One WebGL2 pass adds the moonbeam and up to 3,000 dust sprites with `plus-lighter` ([layers-gl.ts][layers]). A flattened poster is the first paint; phones keep the poster.
- You put a token in the slot, the CRT boots for 4.6s ("CREDITS .......... 1"), and there are real games inside.
- Sound is recorded files with synthesised fallbacks. It tries to start, falls back to the first gesture, ducks its ambience while a game plays, and remembers mute ([sound.ts][arcadesound]).

## OpenCode: copy, performance, mobile

**Voice.** Flat statements. "The open source coding agent". "Bring your own tools". "No account needed." House rules: no colons in site copy, no rhetorical questions, call it "open source" and never "AI", check every number against its source. Feature bodies are exactly two lines at 1728px. The few warm lines sit at the edges, in the footer and the corner button.

**Weight.** Measured before card video: 22KB HTML, 38KB script, 153KB fonts, 127KB images, 1,622 elements.

- Production hydrates nothing. Pages are static HTML plus small islands that load when near the window or when idle ([islands.ts][islands]).
- `strobe` benchmarks main-thread work per interaction. A comment in the slot reel records why its cells are never removed: each removal restyled the whole page mid-scroll.

**Reduced motion** is handled in about 80 places. Loops hold their first frame, reveals and reels simply show the result, and springs jump. Save-Data also keeps the still.

**Phones.**

![Phone: hero, features as an accordion, stacked wordmark](shots/opencode-mobile.webp)

- The Mobile card moves to first place and its button becomes "Download for iPhone".
- Card text overlays the art, features collapse to an accordion, menus become bottom sheets.
- With no hover, a card that is 60% visible waits 2s and then plays its demo by itself.
- Text grows: lead 20px, body 17px. Tap targets are at least 44px.

## anoma.ly: the studio page

![Studio page with the third card hovered](shots/opencode-anomaly-studio-hover.webp)

- 67 elements, 4KB of HTML, inline CSS, no framework. Black, white, one flipping brush logo (a GIF), "Looking for anomalies.", three cells.
- Helvetica Neue 500 at 86px, tracking -.06em, line height .92. Labels are 11.5px capitals at .14em.
- Hover is the whole design: a cell floods to `#e9ff4f` with black text in 220ms, or fades to full-bleed video. One colour, seen only when you reach for it.
- A 42px mute button sits bottom right at 58% opacity. The punk soundtrack is already looping, muted, at half volume. Unmuting drops you into the middle of a song, which feels better than starting one.

## Spaceman: a two minute film about a window manager

![Hero still](shots/opencode-spaceman-hero.webp)
![Four moments: the pile, the tiles, rules, the neighbours](shots/opencode-spaceman-film.webp)

- The page is an ordinary Mac app page: "For your windows.", Inter 600 at 76px, tracking -.04em, 1080px column, a shortcut table, one download card. The hero is a rendered study at night. Click anywhere and the camera pushes into the monitor.
- The film (110.5s) is a police interview. A calm man explains tiling, then workspaces, then which neighbours he keeps on which one. "They sit side by side, nothing on top of anything else, and they stay just where you put them" is a feature description at 0:17 and a confession at 1:39. Every beat demonstrates a real feature, and the plot never stops for one.
- It is live, not video. One instanced rounded-rect pipeline draws the desktop, then depth of field, bloom, grade and grain ([gpu.js][smgpu]). Only the opening camera move is pre-rendered, a 7.4s plate of 1.9MB HEVC, and the live desktop is mapped onto its screen until the hand-off.
- **Picture is cut to words.** [director.js][smdirector] finds cues by phrase: ask for a few words and get the time they start on the tape. Re-record the voice and the cut follows. The film's clock is the tape's position, so sound and picture cannot drift.
- Motion ([world.js][smworld]): tiles settle on critically damped springs of .38s; new windows open from 94% in .34s with a small bounce; neighbours start 24ms apart. Size never overshoots, because text would shimmer.
- Sound ([audio.js][smaudio]): room and night beds, one score that enters at 30s, six key-press samples that never repeat back to back and vary in pitch by 3%. Master .9 into a compressor (-10dB, 4:1).
- Files are fetched while idle and decoded on the click. If they are late, the film starts within 1.2s and the sound joins at the right offset.
- Fallbacks: Canvas 2D without WebGPU, held framings with cuts for reduced motion, captions, seek, pause, mute. Drawing is capped at 3.6 million pixels.

## Psychoscript: the melt

![The tab waking, the melt, the reveal](shots/opencode-psychoscript-melt.webp)

- It opens as "NormalScript®, A perfectly normal scripting language", a grey corporate page, "Trusted by more than 400 normal organizations". One paper tab is slightly wrong. Hover and colour leaks out around it. Press and the page melts for 4.15s into a WebGPU painting.
- The melt is honest: the HTML is drawn to a canvas, uploaded as a texture ahead of time, and the shader drips the real headline ([liquid.js][psliquid]). That is why the first frame matches and there is no loading gap.
- The scene is a fluid simulation (14 pressure steps) in an 8-pair kaleidoscope, plus a ray-marched valley. Hidden responses are listed in the [README][psreadme].
- The choir and the sun's short Latin lines are synthesised in an AudioWorklet from throat models ([voice.worklet.js][psvoice]); effects and one longer speech are recordings. An analyser on the choir lets the picture sing along ([sound.js][pssound]).
- **GPU manners are the part to study** ([frame.md][psframe]). It first draws one sixteenth of the picture and times it. A GPU that would need more than about 85ms per frame at quarter sharpness gets a still poster. Then it holds each frame inside 12.5ms by lowering resolution at once and raising it after 4 calm seconds. Pipelines compile one at a time, asynchronously. Cap: 6.2 million pixels.
- Returning visitors skip the joke (a cookie), Escape always wears it off, and `?awake` goes straight in.

## Darkline: a room under the form

![The office below the download form](shots/opencode-darkline-office.webp)

- A cream page (`#f3eee4`, ink `#121118`, one red underline) with the most useful hero of the set: OS tabs, then rows for Download, Archive and Script. Below it a small 3D office fades up out of the page colour, with three toy versions of the team at work on 12s loops.
- The secret: on one monitor a PDF is sideways. It glows, and an invisible real `<button>` labelled "Explore the sideways PDF" is projected onto it every frame ([main.js][dlmain]). Pressing it starts a voiced adventure. Escape leaves, and afterwards the page remembers: the PDF is upright. I read this from source; I did not capture the adventure itself.
- three.js on WebGPU with a WebGL fallback. The idle scene needs about 790KB of models. The adventure's module and first sounds preload 1.8s later, unless Save-Data is on.

## What to take

1. **Sober shell, one extraordinary object.** Grey ramp, hairlines, one accent, one or two faces. Spend the whole budget on the one thing that is VoiceBuddy.
2. **One texture family.** They chose dots and cells and used them for sphere, reveals, banner and footer. Pick ours, derive it from the product, and use it everywhere.
3. **Bake product components into marketing art.** Render our real HUD to an 8s loop under 150KB instead of illustrating it.
4. **Move brightness, not position.** A field of fixed marks lit by a voice envelope (35ms attack, 95ms release, slow reservoir) reads as listening.
5. **Cut to words.** Drive any sounded demo from a word-timed transcript and the audio clock. For a dictation product this is also the pitch.
6. **Sound is chosen, then immediate.** Fetch when idle, decode on the click, beds under effects, varied key samples, a visible mute, stop when the tab hides.
7. **Entrances once, short, late.** 280 to 700ms, 30% visible, 300ms after load, diagonal or letter order, never on re-scroll.
8. **Reward the end of the page.** A footer you can play with costs little and is what people show each other.
9. **Tested exits.** Reduced motion, Save-Data, no WebGPU, slow GPU, touch and keyboard each get a designed state.
10. **Rules as one-liners.** Copy the habit of DESIGN.md: one line per decision, and a reason only when it was argued.
11. **Copy discipline.** Statements, no colons, two-line bodies, numbers with sources, platform-specific help when the microphone fails.

## What not to copy

- **The dot-lattice sphere and the braided dot scope.** They are OpenCode's and Hex's signatures. VoiceBuddy is a Hex fork, so any lookalike reads as theirs.
- **Bracketed numbers, dithered logos, hatched wordmark, OpenMono.** Together they say OpenCode. The font is open, but the association is not ours.
- **A black disc with five bars in the corner.** On their site that exact object already means "get Hex".
- **The arcade, the interrogation, the fake corporate page.** One-time jokes. Take the structure (plain page, one odd thing, a click, a payoff, a way out), not the premise.
- **Low contrast as a style.** The hatch at about 1.3:1 is fine for decoration and vanishes on a poor display. Anything we need seen has to be brighter.
- **The setting surface.** Their 423-line settings file with eleven reveal styles is a design tool, not a product need. Choose one and delete the rest.
- **The scale of the siblings.** Psychoscript's shader file is 738KB and Darkline ships a 973KB 3D chunk, both before compression. We need one object, not a world.
- **Logo walls and star counts.** They have 236K stars. Ours would argue against us; show the product working instead.

[oc]: https://github.com/anomalyco/opencode/tree/4d7244e6c1836c933968f602838a8d38457bc293/services/site
[sm]: https://github.com/anomalyco/spaceman/tree/ae54efb78153b3f5395e11de373b56b4b71718f5/website
[ps]: https://github.com/anomalyco/psychoscript/tree/bca03a8c46e9bd1bd741f105be14d3f07ee90fe3/website
[dl]: https://github.com/anomalyco/darkline/tree/11ee470c70ea6478234669441629f6c5d5847c01/site
[design]: https://github.com/anomalyco/opencode/blob/4d7244e6c1836c933968f602838a8d38457bc293/services/site/DESIGN.md
[site-css]: https://github.com/anomalyco/opencode/blob/4d7244e6c1836c933968f602838a8d38457bc293/services/site/src/component/site/site.css
[hero-css]: https://github.com/anomalyco/opencode/blob/4d7244e6c1836c933968f602838a8d38457bc293/services/site/src/component/site/hero-title.css
[wisp]: https://github.com/anomalyco/opencode/blob/4d7244e6c1836c933968f602838a8d38457bc293/services/site/src/component/site/voice/wisp-orb.ts
[reveal]: https://github.com/anomalyco/opencode/blob/4d7244e6c1836c933968f602838a8d38457bc293/services/site/src/component/site/reveal.ts
[reveal-css]: https://github.com/anomalyco/opencode/blob/4d7244e6c1836c933968f602838a8d38457bc293/services/site/src/component/site/reveal.css
[logowall]: https://github.com/anomalyco/opencode/blob/4d7244e6c1836c933968f602838a8d38457bc293/services/site/src/component/site/logo-wall-motion.ts
[slot]: https://github.com/anomalyco/opencode/blob/4d7244e6c1836c933968f602838a8d38457bc293/services/site/src/component/site/slot-stat.ts
[entrance]: https://github.com/anomalyco/opencode/blob/4d7244e6c1836c933968f602838a8d38457bc293/services/site/src/component/site/entrance.ts
[dots]: https://github.com/anomalyco/opencode/blob/4d7244e6c1836c933968f602838a8d38457bc293/services/site/src/component/site/console-dots.ts
[wordmark]: https://github.com/anomalyco/opencode/blob/4d7244e6c1836c933968f602838a8d38457bc293/services/site/src/component/site/wordmark.ts
[cardvideo]: https://github.com/anomalyco/opencode/blob/4d7244e6c1836c933968f602838a8d38457bc293/services/site/src/component/site/card-video.ts
[cardmorph]: https://github.com/anomalyco/opencode/blob/4d7244e6c1836c933968f602838a8d38457bc293/services/site/src/component/site/card-morph.ts
[hexpanel]: https://github.com/anomalyco/opencode/blob/4d7244e6c1836c933968f602838a8d38457bc293/services/site/src/component/site/voice/hex-panel.tsx
[flag]: https://github.com/anomalyco/opencode/blob/4d7244e6c1836c933968f602838a8d38457bc293/services/site/src/component/site/voice/flag.ts
[voicemode]: https://github.com/anomalyco/opencode/blob/4d7244e6c1836c933968f602838a8d38457bc293/services/site/src/component/site/voice/voice-mode.tsx
[scope]: https://github.com/anomalyco/opencode/blob/4d7244e6c1836c933968f602838a8d38457bc293/services/site/src/component/site/voice/dot-scope.ts
[layers]: https://github.com/anomalyco/opencode/blob/4d7244e6c1836c933968f602838a8d38457bc293/services/site/src/component/site/arcade/layers-gl.ts
[arcadesound]: https://github.com/anomalyco/opencode/blob/4d7244e6c1836c933968f602838a8d38457bc293/services/site/src/component/site/arcade/sound.ts
[islands]: https://github.com/anomalyco/opencode/blob/4d7244e6c1836c933968f602838a8d38457bc293/services/site/src/client/islands.ts
[smgpu]: https://github.com/anomalyco/spaceman/blob/ae54efb78153b3f5395e11de373b56b4b71718f5/website/src/show/gpu.js
[smdirector]: https://github.com/anomalyco/spaceman/blob/ae54efb78153b3f5395e11de373b56b4b71718f5/website/src/show/director.js
[smworld]: https://github.com/anomalyco/spaceman/blob/ae54efb78153b3f5395e11de373b56b4b71718f5/website/src/show/world.js
[smaudio]: https://github.com/anomalyco/spaceman/blob/ae54efb78153b3f5395e11de373b56b4b71718f5/website/src/show/audio.js
[psliquid]: https://github.com/anomalyco/psychoscript/blob/bca03a8c46e9bd1bd741f105be14d3f07ee90fe3/website/site/liquid.js
[psreadme]: https://github.com/anomalyco/psychoscript/blob/bca03a8c46e9bd1bd741f105be14d3f07ee90fe3/website/README.md
[psvoice]: https://github.com/anomalyco/psychoscript/blob/bca03a8c46e9bd1bd741f105be14d3f07ee90fe3/website/site/voice.worklet.js
[pssound]: https://github.com/anomalyco/psychoscript/blob/bca03a8c46e9bd1bd741f105be14d3f07ee90fe3/website/site/sound.js
[psframe]: https://github.com/anomalyco/psychoscript/blob/bca03a8c46e9bd1bd741f105be14d3f07ee90fe3/website/perf/frame.md
[dlmain]: https://github.com/anomalyco/darkline/blob/11ee470c70ea6478234669441629f6c5d5847c01/site/js/main.js
