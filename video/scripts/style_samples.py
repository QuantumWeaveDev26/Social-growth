#!/usr/bin/env python3
"""Render one sample reel per edit style with placeholder media (no AI calls, no copyrighted footage).

    cd video && python3 scripts/style_samples.py [style ...] [--browser /path/to/chrome-headless-shell]

Writes placeholder photos + a synthetic music pad to public/samples/ and the reels to out/samples/<style>.mp4.
Needs Pillow, ffmpeg and node_modules (npm ci).
"""
import json
import math
import random
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
PUB = ROOT / "public" / "samples"
OUT = ROOT / "out" / "samples"
STYLES = ["studio", "mono", "punch", "kinetic", "editorial", "collage"]

# A made-up bakery client. Beat text shows the features: *keyword*, emoji sticker, "a | b | c" list, a number.
SCRIPT = [
    ("*Nobody* orders?", "Running a small bakery means early mornings and long days, and most owners post and wonder why nobody orders."),
    ("Post *daily* 📸", "Here is the fix. Post one fresh bake every single day."),
    ("Price | Photo | WhatsApp", "Show the price, a real photo, and one clear way to order on WhatsApp."),
    ("3x more enquiries", "Bakeries that do this get three times more enquiries."),
    ("Start *today*", "Start today and watch your orders grow."),
]
PALETTE = [((38, 70, 83), (233, 196, 106)), ((120, 60, 30), (244, 162, 97)), ((40, 90, 60), (168, 218, 181)), ((70, 40, 100), (231, 111, 81)), ((20, 50, 90), (141, 192, 230))]


def placeholder(i: int, path: Path):
    """Soft 'photo-like' placeholder: gradient, bokeh, a simple subject silhouette and a label."""
    rnd = random.Random(i)
    w, h = 1080, 1920
    a, b = PALETTE[i % len(PALETTE)]
    img = Image.new("RGB", (w, h))
    px = ImageDraw.Draw(img)
    for y in range(h):
        t = y / h
        px.line([(0, y), (w, y)], fill=tuple(int(a[k] * (1 - t) + b[k] * t * 0.7) for k in range(3)))
    bokeh = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(bokeh)
    for _ in range(26):
        r = rnd.randint(30, 140)
        x, y = rnd.randint(0, w), rnd.randint(0, h)
        d.ellipse([x - r, y - r, x + r, y + r], fill=(255, 255, 255, rnd.randint(18, 60)))
    bokeh = bokeh.filter(ImageFilter.GaussianBlur(18))
    img.paste(bokeh, (0, 0), bokeh)
    subj = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(subj)
    shade = tuple(int(c * 0.35) for c in a) + (235,)
    # table + loaf / cup shapes
    d.rectangle([0, 1380, w, h], fill=tuple(int(c * 0.6) for c in b) + (255,))
    d.ellipse([260, 1000, 820, 1420], fill=shade)
    d.ellipse([330, 900, 750, 1180], fill=tuple(min(255, int(c * 1.1)) for c in b) + (255,))
    for k in range(4):
        x0 = 400 + k * 80
        d.line([(x0, 960), (x0 + 50, 1090)], fill=shade, width=16)
    subj = subj.filter(ImageFilter.GaussianBlur(3))
    img.paste(subj, (0, 0), subj)
    d = ImageDraw.Draw(img)
    try:
        font = ImageFont.truetype("DejaVuSans-Bold.ttf", 44)
    except OSError:
        font = ImageFont.load_default()
    d.text((w / 2, 420), f"PLACEHOLDER PHOTO {i + 1}", fill=(255, 255, 255), font=font, anchor="mm")
    img.save(path)


def logo(path: Path):
    img = Image.new("RGBA", (400, 400), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.ellipse([10, 10, 390, 390], fill=(255, 255, 255, 255))
    d.ellipse([40, 40, 360, 360], fill=(242, 140, 40, 255))
    try:
        font = ImageFont.truetype("DejaVuSans-Bold.ttf", 150)
    except OSError:
        font = ImageFont.load_default()
    d.text((200, 205), "SB", fill=(255, 255, 255, 255), font=font, anchor="mm")
    img.save(path)


def timings():
    """Fake word timings at ~2.6 words/s with short pauses between beats (stands in for the voice alignment)."""
    t = 0.0
    beats, caps = [], []
    for text, line in SCRIPT:
        beats.append({"startSec": round(t, 2), "text": text, "image": f"samples/photo{len(beats) + 1}.png"})
        for k, w in enumerate(line.split()):
            dur = 0.22 + 0.035 * len(w)
            caps.append({"text": (" " if caps else "") + w, "startMs": round(t * 1000), "endMs": round((t + dur) * 1000), "timestampMs": None, "confidence": None})
            t += dur + 0.06
        t += 0.35
    return beats, caps, round(t, 2)


def main():
    args = [a for a in sys.argv[1:]]
    browser = None
    if "--browser" in args:
        i = args.index("--browser")
        browser = args[i + 1]
        del args[i : i + 2]
    styles = args or STYLES
    PUB.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)
    for i in range(len(SCRIPT)):
        placeholder(i, PUB / f"photo{i + 1}.png")
    logo(PUB / "logo.png")
    beats, caps, dur = timings()
    # synthetic pad (A-minor-ish chord with slow tremolo), stands in for voice + music
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i",
         f"aevalsrc='0.12*(sin(2*PI*220*t)+0.7*sin(2*PI*261.6*t)+0.6*sin(2*PI*329.6*t))*(0.6+0.4*sin(2*PI*0.25*t))':s=48000:d={dur + 2.5}",
         "-af", "afade=t=in:d=0.5,lowpass=f=1800", "-c:a", "libmp3lame", "-b:a", "128k", str(PUB / "pad.mp3")],
        check=True,
    )
    for style in styles:
        props = {
            "audio": "samples/pad.mp3", "durationSec": dur, "beats": beats, "captions": caps, "businessName": "Sunrise Bakery",
            "cover": "Order on WhatsApp", "cta": "Order on WhatsApp", "accent": "#F28C28", "logo": "samples/logo.png", "editStyle": style,
        }
        pf = PUB / f"props_{style}.json"
        pf.write_text(json.dumps(props))
        cmd = ["npx", "remotion", "render", "ReelShort", str(OUT / f"{style}.mp4"), f"--props={pf}", "--codec=h264", "--crf=20", "--x264-preset=veryfast"]
        if browser:
            cmd.append(f"--browser-executable={browser}")
        print("rendering", style, flush=True)
        subprocess.run(cmd, cwd=ROOT, check=True)


if __name__ == "__main__":
    main()
