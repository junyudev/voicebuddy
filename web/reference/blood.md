# Blood (blood-lang.org)

Study of the Blood language home page, 27 Dec 2026. Source: `site/` in `anomalyco/blood`, MIT, pinned at `df55f9b`. Links go to that commit. Numbers come from the source or were measured on the live page at 1440x900 in headless Chrome with WebGPU. The live build is slightly behind the pinned commit; differences are marked.

![Hero with COPIED stamp and wine bloom](shots/blood-hero.webp)

## What it feels like

A printed black sheet that happens to be alive. One typeface, one text size, one spot colour, no cards, no rules, no hero illustration. Then every section holds a small object, drawn as halftone ink, that you can press, drag or break, and the object *is* the claim.

Why it works:

- **One material.** Moon, airlock, vault, clock, turntable, comets, drums, liquid and benchmark bars are all printed from the same ink: square dots, paper white `#edece7` or crimson `#dc1f3a` on `#0a0a0a`. Fourteen or so different renderers read as one hand.
- **One idea per exhibit.** You can state each in a sentence, and the interaction proves it.
- **Seriousness, then a trapdoor.** The page is dry and factual for 9,500 px. Hold an arrow key and it turns into a 53 second song that shatters the page into a pastel kawaii edition. Nothing on the page hints at it.
- **It answers instantly and never replays.** Everything is on interruptible springs. Click twice fast and it turns around; it never queues, restarts or jumps.

## Page anatomy and pacing

13 blocks, 9,567 px tall at 1440 (12,125 px at 390 wide): hero, benchmarks, metaprogramming, model checking, native UI, property tests, effects, incremental compilation, refinement types, WebAssembly, no lifetime annotations, concurrency, zero unsafe, footer. Most blocks are 600 to 880 px, so one exhibit fills one screen.

Every block has the same grammar, which is why the page can be this dense and still calm:

| Slot | Content | Budget |
| --- | --- | --- |
| Rail (260 px) | uppercase title, 1 or 2 short grey paragraphs, maybe one crimson link | about 15 to 30 words |
| Tabs | 2 to 7 one-word labels, the variants of the claim | 1 word each |
| Try line | grey: what this is. White after a crimson triangle: what to do | 5 to 15 words |
| Exhibit | the drawing, 200 to 410 px tall | labels only |
| Result line | what just happened, often led by a crimson stamp | 1 sentence |
| Code | the real source, one expression stamped crimson | 5 to 15 lines |

The order alternates heavy and light: chart, moon, airlock scene, app window, terraces, objects with wires, diagram, slider, big liquid, letters, comets, tape. The only full-colour, free-form moment (the fluid) sits about two thirds down as the emotional peak, not at the end. The page then ends on a quiet proof and a signature.

## Type, colour, space

- **One size.** `clamp(15px, 14px + 0.1vw, 16px)`: 15.44 px at 1440, line-height 1.65 (25.5 px). It applies to lead, body, tabs, labels, buttons. Titles are 1.3x (20 px) in a condensed cut, weight 500, uppercase, tracking 0.04em. Hierarchy comes from ink, weight and space. [landing.css:1326](https://github.com/anomalyco/blood/blob/df55f9b457865656be479194b87d3beec1793774/site/vendor/landing-base/src/landing/landing.css#L1326)
- **Face.** OpenMono with a "kinky" cut (looped `f`, single-storey `a`), italics for asides and code notes. The wordmark is Anton at 48 px cap height, stretched as SVG text so its box is exactly its ink.
- **Ink levels.** `#fff` for claims and actions, `#a2a2a2` / `#9a9791` for prose, `#898989` / `#686868` for the quietest, `#eee` for the action. Warm surfaces only where there is a box: `#131211` fill, `#343230` hairline, square corners.
- **Crimson** `#dc1f3a` is spent on four jobs only: the mark, stamps, the current tab, the thing that failed or was chosen. Links use the lighter `#ff4258` on dark. Hover `#f23652`, press `#c0182f`.
- **Code** uses the same inks: keywords crimson, names white, types `#a8a195`, literals `#d1bc8c`, punctuation and comments `#686868`.
- **Grid.** Max 1200 px plus gutters `clamp(16px, 4vw, 48px)`; rail 260, gap `clamp(32px, 4vw, 60px)`, body 880. Vertical padding per band is `0.4 * clamp(72px, 7vw, 136px)` top and bottom. No borders at all (`border-width: 0 !important` on the main column).

## The print look

![Halftone at 3x: moon left, liquid right](shots/blood-halftone-macro.webp)

The recipe is small and strict ([Halftone.ts:212](https://github.com/anomalyco/blood/blob/df55f9b457865656be479194b87d3beec1793774/site/Halftone.ts#L212), [Vacuum.ts:28](https://github.com/anomalyco/blood/blob/df55f9b457865656be479194b87d3beec1793774/site/Vacuum.ts#L28)):

1. **Staggered grid.** Odd rows shift by half a pitch. Pitch is 1.5 to 1.68 CSS px, rendered at 3x, so at reading distance it is a tone and up close it is clearly squares.
2. **Square dots, size is light.** `side = pitch * sqrt(tone)`, capped near 1.05 to 1.12 so highlights fuse to solid. Skip anything under about 0.015 to 0.065. Never alpha gradients, never blur.
3. **Write a light function, not a picture.** Each object is `(x, y) => brightness`: a sphere normal, one upper-left sun, craters as bowl minus rim, a fresnel edge. The screen samples it.
4. **The grid belongs to the page.** Grain is hashed from grid position and never from time. Objects move *under* a fixed screen, so nothing shimmers. Travelling things (liquid, dust, comets) are the exception: there the dot belongs to the particle and keeps its identity.
5. **One sun everywhere.** Upper left, roughly `(-0.56, -0.58, 0.59)`, for moon, drums, liquid and airlock alike.

Around it, paper: two full-page `feTurbulence` tiles of 260 px (`baseFrequency 0.85`), one `multiply` at 0.24, one `screen` at 0.025. The logo is displaced 1.9 px and stamps 3.4 px by a turbulence filter with four seeds, so neighbouring stamps never share an edge ([sheet.tsx:49](https://github.com/anomalyco/blood/blob/df55f9b457865656be479194b87d3beec1793774/site/vendor/landing-base/src/landing/sheet.tsx#L49)). The filter touches only the crimson layer behind the type, so letters stay crisp. That separation is the detail that keeps it from looking like a grunge texture.

Benchmark bars are the same idea in WebGL2: domain-warped fbm caustics through crimson, thresholded by interleaved gradient noise at one CSS px, a solid tip that brightens while moving, and a wake that dries into the hatch in about 330 ms ([BenchCharts.tsx:72](https://github.com/anomalyco/blood/blob/df55f9b457865656be479194b87d3beec1793774/site/vendor/landing-base/src/landing/BenchCharts.tsx#L72)).

![Tab spotlight mid-glide, digits on wheels, bar wake drying](shots/blood-tabs.webp)

## Exhibits: one touchable truth each

| Claim | Object | Try line | What the touch proves |
| --- | --- | --- | --- |
| code generation | Mimas, Saturn, a galaxy, a star globe | "click a crater to add or remove its name." | the JSON field appears and disappears with it |
| model checking | airlock, astronaut on a red tether | "compare the two versions." | the bug vents him into space in 4 steps |
| native UI | drum machine in three OS windows | "tap a drum." | same app, same state, different chrome |
| property tests | bank vault as a terraced block | "press play." | six cases run, the eight-step failure melts to three |
| effects | stopwatch and hard disk on wires | "compare main with the tests." | tests swap the objects, not the code |
| refinement types | twelve moon phases, 0 and 13 as empty rings | "drag the slider." | 13 "does not compile" |
| WebAssembly | liquid | "click to splash it, hold to pull it." | it runs, here, at 60 fps |
| borrowing | words engraved on small moons, a red comet as the view | "swap the inputs." | move the owner too soon and its moons turn to dust |
| concurrency | four comets racing | "pick a mode to run them." | losers are cut by a red line, winner flares |
| bounds safety | a glass lens over a tape | "click a byte or drag the window past the end." | it will not leave the tape |

![Vault failing, minimal repro, moved owner turning to dust, a month selected](shots/blood-state-as-material.webp)

What makes these good, beyond the drawing:

- **State is material.** Failure is not a red label. It is a wall with a hole bleeding grain, a moon breaking into dust, air rushing out. The words only confirm it.
- **They start finished.** Each exhibit rests on its most telling frame (doors both open, case 6 failed, race over), so a scroller gets the point with no input. Play and replay are offered, never auto-looped.
- **They are real.** The traces come from Blood compiled to Wasm; tests replay the witness and check all 256 bytes and all months. The copy can be flat because the thing is true.
- **Text and picture move together.** The highlighted expression in code, the stamp, the caption and the object share one clock.
- **The whole object is the control.** Native `<button>`s or `role=slider` sit invisibly over the canvas, so everything is keyboard and screen-reader operable.

![Airlock: both doors open](shots/blood-airlock.webp)

Playback is paced for reading: airlock steps hold 850, 1,250, 1,550, 1,250 ms ([Airlock.tsx](https://github.com/anomalyco/blood/blob/df55f9b457865656be479194b87d3beec1793774/site/Airlock.tsx)); vault cases take 0.44 s each, an empty one 0.23 s, the failing one 2.94 s, then 0.82 s before it shrinks ([Shrinking.tsx:134](https://github.com/anomalyco/blood/blob/df55f9b457865656be479194b87d3beec1793774/site/Shrinking.tsx#L134)); a race lasts only 0.8 to 0.98 s and slows about 16% around the cancel so the eye catches it ([Concurrency.tsx:41](https://github.com/anomalyco/blood/blob/df55f9b457865656be479194b87d3beec1793774/site/Concurrency.tsx#L41)).

![One run in four frames: start, eu fails, cancel line, settled](shots/blood-streams.webp)

## Camera flight between tabs

![Six frames of one tab change, moon to galaxy](shots/blood-camera-flight.webp)

The best transition on the page. JSON, CLI, SoA and HTTP are not four pictures: they are four scales of one universe. The moon orbits Saturn, Saturn is a star in the galaxy, the galaxy is a mark on the globe. Changing tab zooms by 7.8x or 32x per level.

- Position is one number: log magnification. `poses()` derives all four nested transforms from it and zooms about the unique fixed point that lands on the next object ([Sky.ts:64](https://github.com/anomalyco/blood/blob/df55f9b457865656be479194b87d3beec1793774/site/Sky.ts#L64)).
- One spring carries every trip: damping 0.86, rate 19/s, easing to 13/s for the longest trips. A new tab mid-flight only moves the goal ([Sky.ts:93](https://github.com/anomalyco/blood/blob/df55f9b457865656be479194b87d3beec1793774/site/Sky.ts#L93)).
- **Motion blur in ink.** While moving, the shutter opens: each of 360x256 cells averages 12 samples along its zoom path, offset by its grain, so streaks break into dots instead of bands. It runs in Wasm on the CPU, then one WebGPU or WebGL2 pass prints the dots ([expose.blood:73](https://github.com/anomalyco/blood/blob/df55f9b457865656be479194b87d3beec1793774/site/universe/expose.blood#L73), [Cosmos.ts:46](https://github.com/anomalyco/blood/blob/df55f9b457865656be479194b87d3beec1793774/site/Cosmos.ts#L46)).
- Labels and handles fade by distance from the stop *and* by speed, so nothing is readable while flying.
- Sound: a whoosh that rises when closing in (260 to 1,500 Hz noise) and falls when backing away (1,300 to 220 Hz), 0.5 s, peak gain 0.09, scaled by the number of levels ([Click.ts:18](https://github.com/anomalyco/blood/blob/df55f9b457865656be479194b87d3beec1793774/site/Click.ts#L18)).

## The fluid

![Rest, splash, pinch-off, hold](shots/blood-fluid.webp)

- **Sim.** Double-density relaxation (Clavet style) with viscosity 0.16, 2,048 particles, 1,024 on phones, on an 80-column neighbour grid, written in Blood, run on the main thread. A slow tide and a dozen orbiting beads keep it alive at rest; it runs at half speed so it feels heavy ([ink.blood:130](https://github.com/anomalyco/blood/blob/df55f9b457865656be479194b87d3beec1793774/site/airlock/ink.blood#L130)).
- **Surface.** Particles splat into a 224x104 field, then 28 multigrid relaxation passes solve for a domed cap (constant Laplacian), which gives true drop-like normals with no raymarching ([ink.blood:392](https://github.com/anomalyco/blood/blob/df55f9b457865656be479194b87d3beec1793774/site/airlock/ink.blood#L392)).
- **Ink.** Each particle carries 5 grains (2 on phones) that repel each other and stretch along the current: 10,240 GL points. A solid "film" pass closes the silhouette and fills only highlights. Four studio light shapes are placed by hand in reflection space ([Finale.tsx:29](https://github.com/anomalyco/blood/blob/df55f9b457865656be479194b87d3beec1793774/site/Finale.tsx#L29)).
- **Input.** Click throws outward (force 18) with a "plink". Holding past 200 ms pulls. On touch the tap only counts on lift, because the finger may be starting a scroll.
- **Budget.** If more than 7 of 30 frames exceed 20 ms, or 10 ms of work, it fades out 25% of particles over 8 frames, down to 512. Boots 240 px before it is visible; stops offscreen. Measured cost: 60 fps, about 21% of the main thread.

## Motion system

- **One spring everywhere:** closed-form, critically damped, `w = 2*pi / duration`, so it is frame-rate independent and can be retargeted from its live velocity. Typical durations: tab spotlight 0.18 s, fades 0.25 s in / 0.30 s, layout 0.30 s, stamps 0.37 s, objects 0.40 to 0.45 s, digits 0.45 s. The shared preset is 0.30 s with bounce 0.16, 22 ms stagger ([Travel.tsx:8](https://github.com/anomalyco/blood/blob/df55f9b457865656be479194b87d3beec1793774/site/Travel.tsx#L8), [rollModel.ts:40](https://github.com/anomalyco/blood/blob/df55f9b457865656be479194b87d3beec1793774/site/vendor/landing-base/src/landing/rollModel.ts#L40)).
- **Out, then in.** Two texts never overlap: opacity below 0.5 is mapped to zero, so the old one is gone before the new one shows. Panels slide only 24 px. Fast third clicks never reveal the page in between ([Travel.tsx:51](https://github.com/anomalyco/blood/blob/df55f9b457865656be479194b87d3beec1793774/site/Travel.tsx#L51)).
- **Reserved space.** All tab panels are stacked in one grid cell, so the section never changes height. Measured CLS is 0 ([Travel.tsx:88](https://github.com/anomalyco/blood/blob/df55f9b457865656be479194b87d3beec1793774/site/Travel.tsx#L88)).
- **Tabs.** Every label has a hairline underline. A single window with two sprung edges glides along the row, lighting glyphs (background-clip text) and uncovering a red, rough-edged 3 px line that was always there. The ink never moves, only the window does ([bloodUi.tsx:91](https://github.com/anomalyco/blood/blob/df55f9b457865656be479194b87d3beec1793774/site/vendor/landing-base/src/landing/bloodUi.tsx#L91)).
- **Numbers** turn on masked digit wheels; words in stamps roll vertically while only the crimson block changes width, never the letters ([NeoBloodCode.tsx:31](https://github.com/anomalyco/blood/blob/df55f9b457865656be479194b87d3beec1793774/site/NeoBloodCode.tsx#L31)).
- **Up / down keys** glide between sections on one spring (rate 13, landing 70 px from the top); left / right step that section's tabs ([Jump.ts:14](https://github.com/anomalyco/blood/blob/df55f9b457865656be479194b87d3beec1793774/site/Jump.ts#L14)).

## Scribbles, stamps, small objects

![Pen wires from code to the objects it calls](shots/blood-scribble-wires.webp)

- **Pen wires.** Cubic routes sampled at 13 points per segment, nudged by seeded jitter of about 1 to 2 px that dies to zero at both ends, so the line wobbles but always meets its target. A second faint ghost stroke sits behind (2.1 px crimson, 1.3 px `#2c2a28`). A call sends a white spark along the wire in 260 ms ([Scribble.ts:20](https://github.com/anomalyco/blood/blob/df55f9b457865656be479194b87d3beec1793774/site/Scribble.ts#L20), [EffectsStage.tsx:357](https://github.com/anomalyco/blood/blob/df55f9b457865656be479194b87d3beec1793774/site/EffectsStage.tsx#L357)).
- **COPIED stamp.** Lands at scale 1.24, 0.95, 1.0 inside about 110 ms, holds with one of six hand tilts (-2.4 to 2.2 degrees), then dries out at 1.38 s, `cubic-bezier(0.22, 1, 0.36, 1)`. The press also pushes a wine bloom through the hero background from that exact spot ([bloodUi.tsx:852](https://github.com/anomalyco/blood/blob/df55f9b457865656be479194b87d3beec1793774/site/vendor/landing-base/src/landing/bloodUi.tsx#L852)).
- **Hero ink.** A nearly invisible WebGL2 murk (`#1c070b` on `#0a0a0a`) that takes 14 s to bloom, dragged by the pointer through a 48x48 viscous field. Most visitors never consciously notice it ([InkFieldBg.tsx:22](https://github.com/anomalyco/blood/blob/df55f9b457865656be479194b87d3beec1793774/site/vendor/landing-base/src/landing/InkFieldBg.tsx#L22)).
- **Star gem.** In source, not on the live page yet (it shows a plain GitHub link): a raymarched ruby star the size of an emoji next to the live star count. It flips 180 degrees on hover, turns one fifth on click, sheds five beads in 0.57 s and glints when the count really goes up ([Star.ts:28](https://github.com/anomalyco/blood/blob/df55f9b457865656be479194b87d3beec1793774/site/Star.ts#L28)).

![Star gem, hover row and click row, enlarged](shots/blood-star.webp)

## Sound

Sound is on by default, and quiet enough that nobody minds. Nothing plays before a gesture, and there are no loops.

- **Paper press** is the only UI sound: 20 ms of noise band-passed at 1,000 Hz, low-passed at 1,900, high-passed at 450 (no bass thump at all), peak -22 dBFS. Star is 1,350 Hz; copy is two presses 46 ms apart; drop adds a sine rising from 760 Hz ([SfxVoice.ts:126](https://github.com/anomalyco/blood/blob/df55f9b457865656be479194b87d3beec1793774/site/SfxVoice.ts#L126)).
- **One document listener** covers every button and link, skips drags over 5 px, and stays silent if a richer cue sounded in the last 60 ms ([Click.ts:28](https://github.com/anomalyco/blood/blob/df55f9b457865656be479194b87d3beec1793774/site/Click.ts#L28)).
- **Heat.** Rapid presses add 0.12 heat, decaying over 900 ms, and get quieter. This is why fast tabbing does not become irritating ([bloodSfx.ts:213](https://github.com/anomalyco/blood/blob/df55f9b457865656be479194b87d3beec1793774/site/vendor/landing-base/src/landing/bloodSfx.ts#L213)).
- **Exhibits have foley, not music:** door slide (0.33 s) and seat, 3.8 s of air rushing out, comet launch, a dry snuff on cancel, a dot-matrix printer, a ratchet on the slider. Apart from the airlock, each cue is a few 7 to 85 ms grains of the same two voices, swept noise and swept sine, at gains of roughly 0.02 to 0.085, panned at most 0.38 ([StreamSfx.ts:29](https://github.com/anomalyco/blood/blob/df55f9b457865656be479194b87d3beec1793774/site/StreamSfx.ts#L29), [AirlockSound.ts:62](https://github.com/anomalyco/blood/blob/df55f9b457865656be479194b87d3beec1793774/site/AirlockSound.ts#L62)).
- A sound waiting for the audio device longer than 180 to 200 ms is dropped, never played late. The context is created on idle because opening it can block 150 ms.
- Mute is one 15 px speaker at the top right, remembered in `localStorage`. Reduced motion also means silent.

## The drum machine

![Web, macOS and Linux windows around one state](shots/blood-drum-machine.webp)

A 4x8 step sequencer at 96 bpm, running visibly from the start but silent until you touch it. Drums are halftone objects that double as a legend: ball kick, ring snare, cymbal hat, blood-drop bass. Off pads are the same shapes in faint grey, so the grid reads without labels. A hit swells the pad and throws one ring of dots; a tapped pad springs past its size. Voices are 26 to 154 ms at peaks of 0.02 to 0.072, bass in D minor, so any pattern sounds fine. Presets are named *pulse, heartbeat, drip, rush*. Beside it, the matching line of source lights up as you tap ([Beat.blood:147](https://github.com/anomalyco/blood/blob/df55f9b457865656be479194b87d3beec1793774/site/Beat.blood#L147), [BeatSound.blood:32](https://github.com/anomalyco/blood/blob/df55f9b457865656be479194b87d3beec1793774/site/BeatSound.blood#L32)).

## Easter eggs

![Drifting words, lightning, everything pulled into the drop, shatter](shots/blood-song.webp)

- **Hold left or right.** A tap steps tabs. A real hold crossfades the tab clicks into a 104 BPM, 20-bar song with a 3-bar lead-in, about 53 s. The tabs step in time, stamps pulse, the chart bars become level meters and its labels turn into a chant, words float off their lines as rigid bodies, blood rain and lightning arrive, time freezes, the drop swallows everything, the page shatters ([bloodGroove.ts:244](https://github.com/anomalyco/blood/blob/df55f9b457865656be479194b87d3beec1793774/site/vendor/landing-base/src/landing/bloodGroove.ts#L244), score in [requiemStageFx.ts:11](https://github.com/anomalyco/blood/blob/df55f9b457865656be479194b87d3beec1793774/site/vendor/landing-base/src/landing/requiemStageFx.ts#L11)).
- **Letting go is safe.** Release early and it fades and restores every word. Only the last three bars finish by themselves ([requiemLive.ts:298](https://github.com/anomalyco/blood/blob/df55f9b457865656be479194b87d3beec1793774/site/vendor/landing-base/src/landing/requiemLive.ts#L298)).
- **Kawaii mode** is the reward: pastel sky, scalloped cards, a mascot, faces on the moons, a pentatonic tab scale. Every exhibit has a kawaii drawing, and still works. Holding again plays another song and returns the serious page. Small stickers whisper if you tap them ([hemoCaptives.ts:2](https://github.com/anomalyco/blood/blob/df55f9b457865656be479194b87d3beec1793774/site/vendor/landing-base/src/landing/hemoCaptives.ts#L2)).
- During the song every exhibit dances from one shared clock with kick, snare, sway and bounce values ([Dance.ts:325](https://github.com/anomalyco/blood/blob/df55f9b457865656be479194b87d3beec1793774/site/Dance.ts#L325)).

![Kawaii mode](shots/blood-kawaii.webp)

## Copy voice

Lowercase, present tense, no adjectives that cannot be checked, full stops. Numbers instead of superlatives, except one joke ("stupidly fast") that is immediately backed by a chart.

- Setup then verb: "an airlock. its doors must never both be open. **compare the two versions.**"
- Result as fact: "both checks ran before either door opened. both doors open in 4 steps."
- Honest first: "early pre-alpha. cryptography and TLS are unaudited. do not use them in production." sits directly under the lead, before the install box.
- Install is a sentence for an agent ("Set up Blood from ... and read its skill."), with the terminal second.
- Footer: one line. Sections have no closing pitch and no repeated call to action.

## Performance, reduced motion, mobile

![Phone, 390 wide](shots/blood-mobile.webp)

- Transfer on load is about 1.0 MB: script 452 KB (1.33 MB raw), CSS 33 KB, fonts 196 KB, Wasm about 230 KB, one 95 KB still. No video, no raster art.
- The full page is prerendered to HTML and swapped in one synchronous render, keeping the section being read in place.
- Every renderer has an IntersectionObserver, a visibility check and an idle state. Main thread while on screen: hero 2.6%, moon 1.9%, settled race 1.0%, drum machine 12%, fluid 21%. Offscreen exhibits cost nothing.
- DPR is capped at 2 (3 for the fine halftone). WebGPU upgrades WebGL2, which falls back to 2D canvas.
- **Reduced motion** shows the finished state of every exhibit, removes instructions that would no longer work, keeps short fades and disables sound and the song.
- **Mobile** is redrawn, not scaled: rail stacks above, bars go full width under their label, the dependency graph turns vertical, the airlock crops to its essentials, the drum window switches from 500 to 360 wide, wires bend to reach objects below. The wordmark grows to 88 px and becomes the hero.

## What to take

1. **Pick one material and draw everything in it.** Ours should come from voice (sound, breath, keys), not ink. Then enforce one light, one grid, one grain rule.
2. **A two-part instruction line** above each exhibit: grey for what it is, white for the verb. No tooltips, no tours.
3. **Rest on the punchline frame.** Playback is a bonus.
4. **Make state physical.** A failed or cancelled dictation should look and sound like it, before any label.
5. **Springs with live velocity, out-then-in text, stacked panels.** These three rules give most of the polish for little code.
6. **Connect tabs spatially.** If options are related in the product, fly between them in one world instead of swapping pictures.
7. **Tiny foley:** under 85 ms, no bass, around -22 dBFS, quieter when repeated, dropped if late, one mute button.
8. **Let one press reach the whole page**, like COPIED stirring the hero ink.
9. **A deep, reversible secret behind a natural gesture** that already does something on tap. Ours is obvious: holding the dictation key.
10. **Adaptive budgets** (measure 30 frames, shed 25%, fade it) and a finished still for reduced motion.
11. **Honest, short, checkable copy**, with real output in every exhibit.

## What not to copy

- The look itself: black, crimson, Anton, halftone moons, rubber stamps, wine ink. It is the drop's identity, and halftone on black is becoming a genre.
- The amount. Thirteen exhibits suit a language with thirteen claims and expert readers. We have three or four things to show, to people who do not read code.
- Low contrast at small size. 15 px grey `#686868` text on black and 12 px code beside the drum machine are hard to read.
- Shipping the secret to everyone. The source says the song loads lazily, but the bundler does not split, so its engine is in the first 1.33 MB of script. Split ours.
- Undiscoverable depth as the only delight. Most visitors will never hold an arrow key, and there is no equivalent on touch.
- Continuous main-thread simulation (21% for one canvas). Use a compute shader or worker.
- Gore, occult jokes and the unsettling mascot. We want warmth.
