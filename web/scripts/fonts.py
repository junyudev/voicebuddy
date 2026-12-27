#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.11"
# dependencies = ["fonttools[woff]"]
# ///
"""Cuts public/fonts/ from Maple Mono CN (OFL 1.1) to the characters the site uses.

Run it after changing copy: scripts/fonts.py [folder with MapleMono-CN-*.ttf]
Without a folder it downloads the release below into ~/.cache/voicebuddy-web.
Han characters are set 1.2 em wide to match two Latin letters; here they are
drawn in to 1.03 em so Chinese reads as text. The result is a modified version,
so it carries its own name.

Each weight is two files: Latin with the characters in Buddy's fur, which every
visitor needs, and the rest, which English pages never load. The @font-face
rules at the top of public/style.css are written here too."""
import io, re, sys, urllib.request, zipfile
from pathlib import Path
from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont

WEB = Path(__file__).resolve().parent.parent
RELEASE = "https://github.com/subframe7536/maple-font/releases/download/v7.9/MapleMono-CN-unhinted.zip"
CACHE = Path.home() / ".cache/voicebuddy-web/maple-v7.9"
WEIGHTS = {"Regular": 400, "ExtraBold": 800}

def source() -> Path:
    if len(sys.argv) > 1:
        return Path(sys.argv[1])
    if not CACHE.exists():
        CACHE.mkdir(parents=True)
        with urllib.request.urlopen(RELEASE) as response:
            archive = zipfile.ZipFile(io.BytesIO(response.read()))
        for name in [f"MapleMono-CN-{weight}.ttf" for weight in WEIGHTS] + ["LICENSE.txt"]:
            archive.extract(name, CACHE)
    return CACHE

def characters() -> str:
    files = [*WEB.glob("public/*.html"), *WEB.glob("src/**/*.ts"), WEB / "public/voice/voice.json"]
    text = "".join(file.read_text() for file in files if file.exists())
    text = re.sub(r"\\u[0-9a-f]{4}", "", text)
    return "".join(sorted({c for c in text if ord(c) >= 32} | {chr(c) for c in range(32, 127)}))

def core(wanted: str) -> str:
    """Latin, the language switch and the words Buddy's fur is made of."""
    fur = re.search(r"const FUR = \[(.*?)\];", (WEB / "src/stage/stage.ts").read_text()).group(1)
    return "".join(c for c in wanted if ord(c) < 0x2E80 or c in fur + "中文")

def cut(weight: str, wanted: str, out: Path) -> None:
    font = TTFont(folder / f"MapleMono-CN-{weight}.ttf")
    options = Options(flavor="woff2", layout_features=[], layout_closure=False, notdef_outline=True, name_IDs=[0, 1, 2, 3, 4, 5, 6, 13, 14])
    options.drop_tables += ["meta"]
    cutter = Subsetter(options)
    cutter.populate(text=wanted)
    cutter.subset(font)
    em = font["head"].unitsPerEm
    glyf, metrics = font["glyf"], font["hmtx"].metrics
    for name, (width, bearing) in list(metrics.items()):
        if width < em * 1.1:
            continue
        inset = (width - round(em * 1.03)) // 2
        glyph = glyf[name]
        if glyph.numberOfContours > 0:
            glyph.coordinates.translate((-inset, 0))
            glyph.recalcBounds(glyf)
        elif glyph.isComposite():
            for part in glyph.components:
                part.x -= inset
            glyph.recalcBounds(glyf)
        metrics[name] = (round(em * 1.03), bearing - inset)
    for record in font["name"].names:
        if record.nameID in (1, 3, 4, 6):
            record.string = "VoiceBuddyMono" if record.nameID == 6 else "VoiceBuddy Mono"
    # Firefox warns about the 0 an unhinted font has here.
    font["maxp"].maxZones = 2
    font.flavor = "woff2"
    font.save(out)
    missing = [c for c in wanted if ord(c) not in font.getBestCmap()]
    print(out.name, f"{out.stat().st_size / 1024:.0f} KB", len(wanted), "characters", "missing " + "".join(missing) if missing else "")
folder, wanted = source(), characters()
latin = core(wanted)
(WEB / "public/fonts").mkdir(exist_ok=True)
faces = []
# Where ranges overlap the later rule wins, so the small file comes second.
for name, text, span in [("-han", "".join(c for c in wanted if c not in latin), "U+2E80-FFEF"), ("", latin, "U+0-2E7F, " + ", ".join(f"U+{ord(c):X}" for c in latin if ord(c) >= 0x2E80))]:
    for weight, value in WEIGHTS.items():
        cut(weight, text, WEB / f"public/fonts/voicebuddy-{value}{name}.woff2")
        faces.append(f'@font-face {{ font-family: Maple; font-weight: {value}; font-display: swap; src: url(fonts/voicebuddy-{value}{name}.woff2) format("woff2"); unicode-range: {span}; }}')
style = WEB / "public/style.css"
style.write_text("\n".join(faces) + "\n\n" + re.sub(r"\A(@font-face [^\n]*\n)+\n*", "", style.read_text()))
(WEB / "public/fonts/OFL.txt").write_text(next(folder.glob("LICENSE*")).read_text())
