# Hex: `anoma.ly/hex` and `anoma.ly/hex/meetings/`

Study notes for the VoiceBuddy site. Live pages: <https://anoma.ly/hex>, <https://anoma.ly/hex/meetings/>. Source is in this repo under `site/`; links are pinned to `b892d8f22`. "Measured" means read from the deterministic capture build (`?capture`, seed 11) or from the live page, December 2026. Study only: no code or assets from here go into our site.

## The feel in one paragraph

A quiet black page with one line of type, one glossy bean with a face, and one keyboard key. Press the key and the product demo becomes a cartoon: the bean dictates a polite reply to a GitHub issue, then gets busier, ruder and hotter for 85 seconds until it goes super saiyan, knocks the headline over, notices you, and smashes your screen. Then the page rebuilds itself and it says "Whoa… okay. Inbox zero." It works because the layout never stops being a sober product page. The gag is the distance between the two, and every joke is still literally the product: speech becoming text in a box.

![Idle](shots/hex-idle.webp)

## Page shell

Source: [styles.css](https://github.com/anomalyco/hex/blob/b892d8f22add5410356f0dc1a45a0565163ba553/site/src/styles.css), [App.tsx](https://github.com/anomalyco/hex/blob/b892d8f22add5410356f0dc1a45a0565163ba553/site/src/App.tsx), [Shout.tsx](https://github.com/anomalyco/hex/blob/b892d8f22add5410356f0dc1a45a0565163ba553/site/src/Shout.tsx), [Below.tsx](https://github.com/anomalyco/hex/blob/b892d8f22add5410356f0dc1a45a0565163ba553/site/src/Below.tsx).

| Thing | Value |
| --- | --- |
| Ground / text | `#070707` / `#f2f2ef`; h1 `#f3f3f0`; secondary `#9b9da3`; tertiary `#777b82`; focus ring `#a9b9ff` |
| Hairlines and fills | `rgba(242,242,239,.07/.10/.14)`; fills `.04` and `.10`. No other surface colours |
| Primary button | `#f2f2ef` on `#0c0d0f`, icon only (36px square) |
| Type | Inter Variable, `cv02 cv03 cv04 cv11 ss01`. h1 `clamp(2.65rem, 6.5vw, 5.5rem)`, weight 540, tracking `-.055em`, max 16ch |
| Subhead | `clamp(1rem, 1.45vw, 1.12rem)`, line height 1.65, 47ch, `text-wrap: pretty` |
| Wordmark / nav | .8rem; wordmark weight 620, tracking `.15em` |
| Grid | `auto minmax(17rem, 1fr) auto` in 100dvh. Header 88rem, install stack 41rem, details 42.5rem |
| Motion | hover 160ms ease; OS tab pill 280ms `cubic-bezier(.32,.72,0,1)` |

- All colour in the hero comes from the show. The chrome is greyscale, so ember, gold and the mint "fixed" green own their meanings.
- Every OS panel occupies the same grid cell, so switching tabs never moves the page.
- Below the fold is one spec sheet: four facts of two or three words, a 2x2 of features (one sentence each), native `<details>` FAQ, footer. [seo.test.ts](https://github.com/anomalyco/hex/blob/b892d8f22add5410356f0dc1a45a0565163ba553/site/seo.test.ts) caps paragraphs at 22 words and that whole section at 260.
- The key is the only call to play. It is 7.75 x 6.375rem, built from glow, well, cap and dish. Hover sinks 1.5px. Press travels 7px with scale 1.035 x .935 in 45ms; release is 110ms `cubic-bezier(.22,1.35,.36,1)`. Its legend follows the chosen OS (option, alt, alt + space).
- The key's amber glow breathes every 2800ms and is set from JS at 30fps in the same frame as the head. As a CSS animation it restyled the page every vsync ([glow.ts](https://github.com/anomalyco/hex/blob/b892d8f22add5410356f0dc1a45a0565163ba553/site/src/glow.ts)).
- Pressing the key squashes the head and makes it look down at the key. At idle its eyes follow the pointer. Two tiny reactions sell "alive" before any sound plays.

## Dramatic arc

One intensity value `I` (0 to 1) drives everything: spawn rate, word size, colour, shake, mouth size, sound brightness. The table is seven rows in [main.js:277](https://github.com/anomalyco/hex/blob/b892d8f22add5410356f0dc1a45a0565163ba553/site/src/shout/main.js#L277). `I` follows its target at 2.5/s, and .9/s on the way down.

| Act | Starts (nominal) | I | What changes |
| --- | --- | --- | --- |
| Calm | 0s | 0 to .22 | One card, one polite sentence, small friendly mouth, no sparks |
| Clipped | 16s | .26 to .46 | Shorter replies, first ember at the jaw, first cracks above I .36 |
| Shout | 31s | .5 to .8 | Capitals, cards explode, molten rim |
| Power-up | 46s | .82 to .86 | 3.6s charge: squashed body, scream, then burst |
| Saiyan | 50s | .86 to .94 | Gold palette, flame crown, title words knocked crooked |
| Gibberish | 61.5s | .96 to 1 | Words stop being words; 5 cards per second |
| Blast | 65.5s | 1 | Wind-up, 10s barrage, fourth wall, exhale |

Cycle length is 102.5s, then it loops. Hit-stop slows the show clock, so real time runs about 3.5s behind nominal by the blast. Measured from key press:

- **1.9s** "Oh, good catch! I'll take a look." alone on stage. **5.7s** the first OpenCode prompt. **About 12s** first green "Closed · fixed in 2.3.1".
- **24.4s** "Close every Linux issue. Make it work." **33.8s** "NO MORE MEETINGS!" **41.4s** "FIX EVERY ISSUE! SPAWN TEN SUBAGENTS!"
- **46.7s** scream, **50.0s** burst, **53.8s** "Over nine thousand subagents! GO!"
- **69.3s** "Okay. Okay. That's IT." **73.5s** fire. **84.1s** final blast.
- **85.5s** near silence, then "Hey. What are you looking at?" **88.3s** "TAKE! THIS! AND! THIS! AND! THAT! BREAK!" **91.3s** the screen shatters.
- **92.5s** "You should've downloaded this earlier... 'cause this is going away." **96.7s** time runs backwards. **99.1s** "Whoa… okay. Inbox zero."

![Calm: words land in the reply field, an issue closes in mint](shots/hex-calm.webp)
![Shout: same layout, ember palette, crowded cards](shots/hex-shout.webp)
![Saiyan: 9,001 subagents, gold palette, headline already crooked](shots/hex-saiyan.webp)

Why the pacing holds up:

- **The product is taught in the first 12 seconds**, at rest, with one card. Escalation only repeats that loop faster. Someone who leaves at 15s has seen the whole pitch.
- **Every act has its own new thing**, not only more: green resolves, capitals, explosions, flames, falling title, eye contact, glass.
- **The loudest moment is followed by the quietest.** The stare gets .85s with sound ducked almost out, and it is the best joke in the show.
- **It ends calm.** The exhale returns the exact idle page, so the headline and the download row are the last thing seen.
- **Running gags carry numbers.** Subagents go 1, 3, 6, 11, 21, 9001, 10000. Versions go 2.3.1, 2.4.0, 9.0.0, then 9.0.1 four seconds later.

![Exhale: the page is whole again, stars circle the head](shots/hex-exhale.webp)

## The face

![Calm, clipped, shout, late shout; charge, saiyan, gibberish, dizzy](shots/hex-faces.webp)

Drawing: one quad, one fragment shader, all signed distance fields ([gpu.js:265](https://github.com/anomalyco/hex/blob/b892d8f22add5410356f0dc1a45a0565163ba553/site/src/shout/gpu.js#L265)). No textures and no mesh.

- Body is an ellipse of .80 x 1.0 head radii with jaw stretch and cheek pinch, almost black, with a curved softbox reflection, a catch light and a fresnel rim. The reflection never changes, so it stays the same object when it is on fire.
- Eyes at (±.275, -.125), radii .148 x .208. Pupils .076, shrinking to 40% with anger. Two highlights each, and sloped lids.
- Brows are two tapered strokes, half length .142. They do most of the acting. One brow carries an extra .24 rad for sarcasm.
- Mouth has throat, uvula, two-lobed tongue, teeth and lip rim. It is a thin smile when calm; the cap on its size is lifted by stage.
- Heat rises from the jaw upward. Ember ramp: `(.38,.02,.01) (.98,.17,.05) (1,.62,.18) (1,.97,.9)`. Saiyan ramp: `(.88,.14,.02) (1,.56,.06) (1,.88,.26) (1,.99,.92)`. Crown is fbm noise plus 10 spikes and 18 tongues; lightning is re-seeded at 18Hz.

Acting ([fx.js:672](https://github.com/anomalyco/hex/blob/b892d8f22add5410356f0dc1a45a0565163ba553/site/src/shout/fx.js#L672), rig driven from main.js):

- Every line is look, crouch, speak, pause. Calm to furious: look .45 to .06s, crouch .22 to .13s, pause 1.0 to .1s. The crouch (stretch -.04 to -.18) is the anticipation that makes speech feel thrown.
- Mouth opening follows a 50Hz loudness envelope stored with each clip. Lip shape is guessed from the spelling. M, B and P close the lips on the onset. Springs: 18Hz opening, 11Hz closing.
- Eyes move in jumps, not slides: 78% of the error in one step when it exceeds .22, micro-jumps every .14 to .38s, a .14s blink every 2.4 to 5s.
- Body springs: stretch 4.2Hz at damping .38, tilt 2.2Hz at .55, stepped at 240Hz. Idle bob is two sines, 5px and 2px.

## Words, cards, explosions

- Each word leaves the mouth at its timestamp in the voice manifest. It grows from 17 to 66px and weight 520 to 820 with stage, flies at 800 to 2600px/s (clamped to .16 to .9s) on a bent bezier, and overshoots 2 to 4px.
- It lands exactly on its typeset slot in the reply field: a .12s crossfade to real text, which then cools from hot to text colour in .3 to .6s. This handoff is the product promise made visible.
- Fast words use multi-tap motion blur (10 taps along the path, 6 for cards). Resting cards take one crisp sample, so card text stays readable.
- Cards explode into Voronoi shards textured with the card itself, 18 to 60 sparks, 2 or 3 fireballs, and lights that catch the bevels of neighbouring cards.
- Card copy is in-jokes from real issues and real people: "Hold-to-dictate stops when I sneeze", "why are there 40 subagents running on my laptop", "Sync about the sync".
- Spawn rate is `.33 + 4 I^2.1` per second, 3.5 in Saiyan, 5 in gibberish. Live cards cap at 22, 15 under 1100px, 9 under 640px.

![The key explodes on press: 48 fragments, 68 sparks, a ring](shots/hex-key-explosion.webp)

## Shake, hit-stop and flash budget

| Tool | Budget |
| --- | --- |
| Trauma added | .32 per explosion (x .5 to 1.15 by I), .42 key, .34 title knock, .24 title landing, .52 per glass impact, 1.0 for burst, final blast, shatter |
| Decay | linear 1.18/s and exponential 2/s together ([main.js:2339](https://github.com/anomalyco/hex/blob/b892d8f22add5410356f0dc1a45a0565163ba553/site/src/shout/main.js#L2339)) |
| Shake | 6 to 17px x trauma^1.85, roll up to .01 rad, plus a 6.2Hz kick spring along the blow |
| Hit-stop (time x .04) | word up to 18ms, key 36, card kill 90, power-up 80, final blast 120, crack 24, shatter 85 |
| Full-screen flash | twice only: .14s and .16s, about 10 to 15% additive. Everything else is a local flash of 60 to 160ms |

- **Only the canvas shakes.** The DOM stays still and the download row stays clickable.
- Hit-stop freezes the simulation, never the voice.
- Cards keep clear of page elements marked `data-avoid` (32/26px in the hero, 22/16 elsewhere). The rule is lifted only for the finale, so the first card over the copy reads as a breach.

## The headline as a prop

![Barrage: "Speak" and "It" tumble, "appears." is still up](shots/hex-title-falling.webp)

- The three words are ordinary DOM spans moved by inline transforms ([main.js:923](https://github.com/anomalyco/hex/blob/b892d8f22add5410356f0dc1a45a0565163ba553/site/src/shout/main.js#L923)). They are still real text for search and screen readers.
- Stage one, damage: the power-up burst tilts them .028 to .052 rad and they stay crooked for the whole Saiyan act.
- Stage two, knock-out: during the barrage "SPEAK!", "IT!" and "BOOM!" are fired at one word each, 2.1, 4.6 and 7.1s in. Launch is 260 to 410px/s upward, gravity 1480px/s², bounces of .36 then .22, with a thump and dust on the viewport floor and an orange heat glow.
- They come back in .82s ease-out-back, 90ms apart.

## The screen break

![Six impacts across the page, captions in gold](shots/hex-cracks.webp)
![Shatter: the page itself is on the glass, the bean is behind it](shots/hex-shatter.webp)

- A fixed 2D canvas, `display: none` until needed ([screen-break.js](https://github.com/anomalyco/hex/blob/b892d8f22add5410356f0dc1a45a0565163ba553/site/src/shout/screen-break.js), 2078 lines). It redraws the page by hand into a bitmap: stage canvas, title words where they fell, subhead.
- Words fly at the viewer, scaling .36 to 4.8 (8.2 for the last) in .16 to .21s with 7 steps of zoom blur.
- Six impacts of 40 to 50 rays and 16 rings grow over 95 to 165ms and stop at older cracks. The seventh word breaks it: 9 x 6 Voronoi panes, 62 chunks, 620 motes, in slow motion. Phones get 6 x 5, 34 and 280.
- The bean stays in the void behind while your page falls away in front of it. That is the reveal: the page was the glass.
- Rebuild is the same motion reversed in 1.8s, ease-in-out cubic.
- Captions appear only here: weight 760, 17 to 26px, at 90.5% of the height, spoken word in gold.

## Sound

Source: [audio.js](https://github.com/anomalyco/hex/blob/b892d8f22add5410356f0dc1a45a0565163ba553/site/src/shout/audio.js), [arrival.js](https://github.com/anomalyco/hex/blob/b892d8f22add5410356f0dc1a45a0565163ba553/site/src/shout/arrival.js), `src/shout/audio/manifest.json`.

- Real voice performances, 1.6MB of mp3. Each take has duration, envelope, word times, stage and the card kinds it suits. A reply matches its card 80% of the time. Furious lines have two takes. Nothing is pitch-shifted.
- Buses: ui .4, voice 1.25, impacts .56, master .8, then compressor -18dB 3:1, then limiter -3dB 20:1 (2ms / 120ms).
- Voice ducks impacts by 88% and ui by 86% of the duck level (about -13 to -16dB). This is why every joke is audible over 110 booms.
- Impacts pass a low-pass at `3500 + 16000 I²` Hz: early hits are felt pads, late ones have teeth. Pan follows screen x.
- The key's boom is synthesized (sine 135 to 34Hz in .26s plus filtered noise), so the press is answered with no download.
- Arrival pings are synthesized per app family and gated: 90ms minimum gap, four per .7s, each quieter than the last.
- Nothing loads before intent. Calm lines and effects load first with a 2.5s cap on the wait, and the rest stream behind the show.
- iPhone: `audioSession.type = "playback"` and a one-sample prime inside the tap, or the silent switch mutes the page.

## Rendering, loading and fallbacks

- WebGPU: seven pipelines in one render pass, plus two compute passes. Caps: 96 cards, 256 words, 256 effects, 4096 shards, 16384 sparks. Two 4096² atlases at 2x.
- **Poster to canvas:** a 6KB `shout-idle.webp` (640²) is in the HTML at high priority, in a box of `clamp(9.5rem, min(32vw, 32vh, 62cqh), 20rem)`. The canvas measures that same box, draws its first frame, then the image fades in 240ms. No layout shift and no pop.
- **Chunks:** the shell is 77KB gzipped and the show 83KB. The show loads on `requestIdleCallback` (2.5s limit) or on hover or focus of the key. Phones and reduced motion wait for the tap ([Shout.tsx:93](https://github.com/anomalyco/hex/blob/b892d8f22add5410356f0dc1a45a0565163ba553/site/src/Shout.tsx#L93)).
- **Pausing:** idle runs at 30fps on a timer, not a callback per vsync. Off screen or in a hidden tab, both rendering and audio stop. Frame delta is clamped to 1/20s.
- **DPR caps:** 2 on desktop, 1.5 under 640px; glass 1.5 and 1.25. Glass has a phone mode that took the shatter from about 20 to 60fps.
- **Canvas 2D fallback** (`?canvas2d`) reads the same scene object. It runs the whole script but draws no brows at all, so it loses the acting and not only the glow.
- **Reduced motion** draws one still. On press the voice and cards play with no shake, flash, hit-stop, title physics or glass, on an 88s cycle. The README still says it runs only the calm stage; the code does more.
- **Mobile** (390x844): the head slides right and OpenCode takes the left. Same script, fewer cards.
- **Testing:** a capture build steps frames deterministically and logs every sound. Benches cover load, 8s of idle and the first 20s of the show.

![390x844: idle, key, shout, barrage, cracks, shatter](shots/hex-mobile.webp)

## Meetings: the same bean, a different machine

![Pill menu: "Copy agent prompt"](shots/hex-meetings-handoff.webp)

"Put your agent on the call." A 95s short film in a fake desktop. Five beans hold a sync; the user presses Record, hands the call to OpenCode with auto-approve on, and the agent takes "I want zero latency between product and engineering" literally. It deletes Slack, removes the tile borders, then merges the staff into one mass. The user has headphones on and does not notice.

![Offer 4.3s, auto-approve 10.3s, merged 77s, "Done." 82s](shots/hex-meetings-arc.webp)

- **Real workflow first.** Offer 4.3s, Record 5.5, menu 6.7, copy 7.7, paste 8.8, auto-approve 10.3, send 11.2. The complete feature is shown in 11 seconds inside the plot.
- **One premise, five rungs**, each a plausible diff: `needs: []`, `rm -rf jira slack linear`, `.tile { border: 0 }`, a skipped language layer, "Consolidate biological endpoints (4 → 1)".
- **Silence as punctuation.** Stop at 90.7s cuts to true digital silence for 1.4s, then the notes card: "Attendees You, Them (2 attendees)", "CI reduced from 4.5 days to 0.4 s (tests removed).", "Kill me (owner: Alex)". The call to action sits in that card.
- **Schedule, not state.** Every cue is computed once from the audio manifest, and each frame is a pure function of show time ([show.js:212](https://github.com/anomalyco/hex/blob/b892d8f22add5410356f0dc1a45a0565163ba553/site/public/meetings/show.js#L212)). `?t=41.6&paused` renders any moment cold. The audio clock is master.
- **Pacing is a table** ([show.js:122](https://github.com/anomalyco/hex/blob/b892d8f22add5410356f0dc1a45a0565163ba553/site/public/meetings/show.js#L122)). A reply comes .18 to .32s after the last word, never .12 to .17: "too late for an interruption and too early for a reply". Four deliberate interruptions only.
- **Reading holds** ([show.js:186](https://github.com/anomalyco/hex/blob/b892d8f22add5410356f0dc1a45a0565163ba553/site/public/meetings/show.js#L186)): offer 1.2s, menu 1.0, prompt 1.2, auto-approve .85. Clicks are nudged to fall between words.
- **Motion:** critically damped springs, no bounce. The pill's width leads its height by 35ms, and the Record button physically becomes the red dot. Brows lead lids by 35ms and the mouth by 75ms.
- **Casting with one body:** silhouette, rim-light colour and one prop each (orange; blue and gold glasses; pink and top-knot; purple and mustard beanie; headphones).
- **Weight:** plain ES modules, no build. Shaders are 155KB raw, 42KB gzipped. 77 recorded clips, 4.1MB, fetched as bytes before the click. Pixel budget 15MP desktop, 3.4MP touch.

![Notes card: punchline and download in one object](shots/hex-meetings-notes.webp)

## Copy voice

- Headline is the product in three words: "Speak. It appears." Subhead: "Local voice dictation for Mac. Hold Option, say what you mean, and Hex pastes it where you are." Category, gesture, result.
- FAQ answers start with the answer. "Where does my data go?" "Nowhere. Audio, transcripts, and history stay on your machine."
- The page is dry and the character is unhinged. Neither borrows the other's tone; there is no exclamation mark in the chrome.
- Jokes sit inside believable interface text (issue titles, diffs, meeting notes), so they need no setup and reward pausing.

## What makes people share it

1. **A frame that explains itself.** The headline lying upside down on the floor, or the page in shards, needs no caption.
2. **A promise that something happens.** The key invites a press; nothing on the page warns you about the end.
3. **Broken rules of the page.** The heading and the screen are supposed to be safe. Breaking them is a story: "wait until the end".
4. **Names and memes the audience knows**: Dax, Effect, "over nine thousand", auto-approve.
5. **Craft you can feel.** Lip sync, words landing in their slots, real glass. Developers share how it was made.
6. **A loop for chat.** `og.mp4` is a silent 4.5s 1200x630 clip that Messages plays inline. The Meetings share card avoids spoilers.

## What to take

- One character, one control, one line of type. Greyscale chrome, with colour reserved for the show and success.
- Teach the real gesture in the first 5 to 12 seconds. Exaggerate only what has been taught.
- One intensity scalar for picture and sound. Gate every effect so that calm is truly calm.
- Voice first: record performances, store word times and envelopes, and derive words, mouth and cues from them.
- Words must land in real text positions and become real text.
- Put quiet after the peak, then return to the usable page with the download in view.
- Budgets as numbers: two flashes, hit-stop under 120ms, canvas-only shake, capped cards by width.
- Poster in the same measured box, then canvas. Load on intent, synthesize the first sound, stop when hidden.
- A deterministic clock from day one: it gives captures, tests, share cards and seeking for free.
- Pacing and reading holds in one editable table.

## What not to copy

- The bean, the angry-dictation plot, super saiyan, the glass break. They are Hex's signature, and ours would read as a cover version. Find our own character and our own broken rule.
- Length without an exit. The payoff is at 70 to 90s, and many visitors will be gone by then. Put our best moment before 20 to 30s, and offer skip or replay; the hero has neither.
- Insider references. They need this team's audience. Ours should work for someone who has never seen a pull request, in Chinese and English.
- Body horror, and rage at colleagues. It suits a developer tool's launch and not a daily tool for everyone.
- Captions only at the end. For most of the show, muted and deaf visitors get only the flying words. Caption everything.
- Hand-redrawing the DOM into canvas. It has already drifted: [screen-break.js](https://github.com/anomalyco/hex/blob/b892d8f22add5410356f0dc1a45a0565163ba553/site/src/shout/screen-break.js#L191) looks for `.brand` and `.hero .download`, which the page no longer renders. The header and install rows are missing from the glass, and the planned hit on the download button falls back to a fixed point.
- Unwrapped captions. At 390px "TAKE! THIS! AND!…" runs off both edges (visible in the mobile strip).
- Two full renderers. The fallback is another 581 lines and is visibly weaker. Prefer one WebGL2 or 2D path, or a short video, unless WebGPU earns it.
- Several thousand lines in one director file (2595). Keep script, stage and effects apart, as Meetings does.
