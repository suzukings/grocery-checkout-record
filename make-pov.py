#!/usr/bin/env python3
"""Render the five synthetic shopping camera clips into a portable MP4.

Requires Pillow, NumPy, FFmpeg, and Noto Sans CJK. The source contact sheet is
photographic reconstruction material. All readable amounts are composited onto
the photographed objects before encoding, so the app must read the video pixels.
"""

import argparse
from functools import lru_cache
import math
from pathlib import Path
import subprocess

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps


HERE = Path(__file__).resolve().parent
WIDTH, HEIGHT = 432, 648
SCALE = 2
FPS = 18
SCENE_LENGTH = 4
PLATE = "プレート"
YOGURT = "ヨーグルト"
FONT_DIR = Path("/usr/share/fonts/opentype/noto")

# Quadrilaterals are in final portrait-frame pixels before the camera movement.
# Each starts at the top-left and proceeds clockwise.
SCENES = (
    ("tag", ((68, 291), (382, 290), (382, 426), (68, 426))),
    ("self", ((31, 105), (407, 106), (411, 401), (27, 401))),
    ("staffed", ((31, 210), (386, 209), (384, 369), (34, 369))),
    ("receipt", ((117, 54), (352, 55), (355, 599), (110, 600))),
    ("change", None),
)


@lru_cache
def font(size, bold=False):
    weight = "Bold" if bold else "Regular"
    return ImageFont.truetype(str(FONT_DIR / f"NotoSansCJK-{weight}.ttc"), size * SCALE)


def points(values):
    return tuple(value * SCALE for value in values)


def write(draw, position, value, size=24, color="#15261f", bold=False):
    draw.text(points(position), value, font=font(size, bold), fill=color, anchor="lt")


def rule(draw, bounds, color, width=1):
    draw.line(points(bounds), fill=color, width=width * SCALE)


def rectangle(draw, bounds, color):
    draw.rectangle(points(bounds), fill=color)


def tile(sheet, index):
    x, y = index % 2, index // 2
    w, h = sheet.width / 2, sheet.height / 2
    inset = 4
    return sheet.crop((round(x * w) + inset, round(y * h) + inset,
                       round((x + 1) * w) - inset, round((y + 1) * h) - inset))


def background(sheet, index):
    photo = ImageOps.fit(tile(sheet, index), (WIDTH * SCALE, HEIGHT * SCALE), Image.Resampling.LANCZOS)
    return photo.filter(ImageFilter.GaussianBlur(.85 * SCALE)).convert("RGBA")


def shelf_label():
    panel = Image.new("RGB", points((314, 136)), "#f2eee8")
    draw = ImageDraw.Draw(panel)
    write(draw, (20, 12), PLATE, 43, bold=True)
    write(draw, (20, 82), "税込", 25)
    write(draw, (93, 68), "330 円", 48, "#172420", True)
    return panel


def register_screen(staffed, stage):
    if staffed:
        panel = Image.new("RGB", points((355, 160)), "#e6efe9")
        draw = ImageDraw.Draw(panel)
        write(draw, (15, 7), f"{PLATE} x 2  660 円", 23)
        if stage >= 1:
            write(draw, (14, 37), f"{YOGURT} x 2  320 円", 23)
        rule(draw, (13, 69, 341, 69), "#a2b5ad")
        if stage >= 2:
            write(draw, (15, 75), "小計  980 円", 20)
            write(draw, (15, 101), "値引  -50 円", 20, "#78342f")
            write(draw, (15, 129), "支払合計  930 円", 24, bold=True)
        else:
            write(draw, (15, 88), f"小計  {980 if stage else 660} 円", 22)
        return panel

    panel = Image.new("RGB", points((326, 300)), "#f8fbf9")
    draw = ImageDraw.Draw(panel)
    rectangle(draw, (0, 0, 326, 37), "#16483e")
    write(draw, (14, 8), "お会計", 18, "#edf4ee", True)
    write(draw, (15, 58), f"{PLATE} x 2  660 円", 25)
    write(draw, (15, 101), f"{YOGURT} x 2  320 円", 24)
    rule(draw, (14, 142, 312, 142), "#a1b6ae")
    write(draw, (15, 156), "小計  980 円", 24)
    write(draw, (15, 193), "値引  -50 円", 24, "#8a3630")
    rectangle(draw, (0, 234, 326, 300), "#e8f2ec")
    write(draw, (15, 250), "支払合計  930 円", 30, "#142a22", True)
    return panel


def receipt():
    panel = Image.new("RGB", points((238, 545)), "#e9e5e0")
    draw = ImageDraw.Draw(panel)
    write(draw, (14, 29), "レシート", 25, bold=True)
    rule(draw, (13, 76, 227, 76), "#a8a59d")
    write(draw, (14, 96), f"{PLATE} x 2  660 円", 23, "#1f2925")
    write(draw, (14, 150), f"{YOGURT} x 2  320 円", 22, "#1f2925")
    rule(draw, (13, 198, 227, 198), "#a8a59d")
    write(draw, (14, 216), "小計  980 円", 26, "#1f2925")
    write(draw, (14, 267), "値引  -50 円", 26, "#1f2925")
    write(draw, (14, 322), "税込合計  930 円", 27, "#16211c", True)
    rule(draw, (13, 368, 227, 368), "#a8a59d")
    write(draw, (14, 389), "お預り  1000 円", 26, "#1f2925")
    write(draw, (14, 441), "お釣り  70 円", 28, "#1f2925", True)
    return panel


def project(photo, panel, quad):
    source = ((0, 0), (panel.width, 0), (panel.width, panel.height), (0, panel.height))
    matrix, targets = [], []
    for (x, y), (u, v) in zip(quad, source):
        x, y = x * SCALE, y * SCALE
        matrix.extend(((x, y, 1, 0, 0, 0, -u * x, -u * y),
                       (0, 0, 0, x, y, 1, -v * x, -v * y)))
        targets.extend((u, v))
    coefficients = np.linalg.solve(matrix, targets)
    warped = panel.convert("RGBA").transform(photo.size, Image.Transform.PERSPECTIVE,
                                             coefficients, Image.Resampling.BICUBIC)
    return Image.alpha_composite(photo, warped)


def camera_frame(photo, position):
    progress = position * position * (3 - 2 * position)
    zoom = 1.012 + .063 * progress
    w, h = photo.size
    dx = 4 * SCALE * math.sin(position * math.pi)
    dy = 4 * SCALE * (position - .5)
    left = (w - w / zoom) / 2 + dx
    top = (h - h / zoom) / 2 + dy
    bounds = (left, top, left + w / zoom, top + h / zoom)
    return photo.resize((WIDTH, HEIGHT), Image.Resampling.LANCZOS, box=bounds).convert("RGB")


def render(sheet, change, output, previews):
    output.parent.mkdir(parents=True, exist_ok=True)
    if previews:
        previews.mkdir(parents=True, exist_ok=True)
    command = ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-f", "rawvideo",
               "-pixel_format", "rgb24", "-video_size", f"{WIDTH}x{HEIGHT}", "-framerate", str(FPS),
               "-i", "-", "-an", "-c:v", "libx264", "-profile:v", "baseline", "-pix_fmt", "yuv420p",
               "-preset", "slow", "-crf", "34", "-movflags", "+faststart", "-g", str(SCENE_LENGTH * FPS),
               "-force_key_frames", f"expr:gte(t,n_forced*{SCENE_LENGTH})", str(output)]
    with subprocess.Popen(command, stdin=subprocess.PIPE) as encoder:
        for index, (name, quad) in enumerate(SCENES):
            photo = background(sheet, index) if quad else ImageOps.fit(
                change, (WIDTH * SCALE, HEIGHT * SCALE), Image.Resampling.LANCZOS).convert("RGBA")
            if name == "tag":
                stages = [project(photo, shelf_label(), quad)]
            elif name == "self":
                stages = [project(photo, register_screen(False, 2), quad)]
            elif name == "staffed":
                stages = [project(photo, register_screen(True, stage), quad) for stage in range(3)]
            elif name == "receipt":
                stages = [project(photo, receipt(), quad)]
            else:
                stages = [photo]
            for number in range(SCENE_LENGTH * FPS):
                second = number / FPS
                stage = 0 if len(stages) == 1 or second < .7 else 1 if second < 1.45 else 2
                frame = camera_frame(stages[stage], second / SCENE_LENGTH)
                if previews and number == 2 * FPS:
                    frame.save(previews / f"{name}.png")
                encoder.stdin.write(frame.tobytes())
        encoder.stdin.close()
        if encoder.wait():
            raise RuntimeError("FFmpeg could not encode the grocery POV demo")


def main():
    global FONT_DIR
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sheet", type=Path, default=HERE / "pov-scenes.jpg")
    parser.add_argument("--change", type=Path, default=HERE / "pov-change.jpg")
    parser.add_argument("--output", type=Path, default=HERE / "pov-checkout.mp4")
    parser.add_argument("--previews", type=Path, help="Write the uncompressed midpoint of each shot")
    parser.add_argument("--fonts", type=Path, default=FONT_DIR, help="Folder with NotoSansCJK-Regular/Bold.ttc")
    options = parser.parse_args()
    FONT_DIR = options.fonts
    with Image.open(options.sheet) as sheet, Image.open(options.change) as change:
        render(sheet.convert("RGB"), change.convert("RGB"), options.output, options.previews)


if __name__ == "__main__":
    main()
