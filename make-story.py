#!/usr/bin/env python3
"""Render the original checkout animation. Requires Pillow and FFmpeg/libx264."""

from functools import lru_cache
from pathlib import Path
import math
import subprocess

from PIL import Image, ImageDraw, ImageFont


SIZE = (640, 360)
SCALE = 2
FPS = 6
DURATION = 28
TIMING = (0, 4, 10, 15, 20, 24, DURATION)
HERE = Path(__file__).resolve().parent
PALETTE = {
    'cream': '#f7f4e9', 'paper': '#fffdf6', 'navy': '#172c3b',
    'mint': '#b7d8c4', 'green': '#1d6051', 'blue': '#416684', 'pale': '#dce9eb',
    'warm': '#f0cc74', 'orange': '#a94d32', 'rust': '#de936d',
    'line': '#cbd1c6', 'mute': '#63766f', 'white': '#ffffff', 'silver': '#d4d9d6',
}


def color(value):
    return PALETTE.get(value, value)


def xy(values):
    return tuple(round(v * SCALE) for v in values)


@lru_cache(maxsize=None)
def font(size, bold=False):
    family = 'DejaVuSans-Bold.ttf' if bold else 'DejaVuSans.ttf'
    return ImageFont.truetype(family, round(size * SCALE))


def rect(d, box, fill, radius=0, outline=None, width=1):
    d.rounded_rectangle(xy(box), radius=round(radius * SCALE), fill=color(fill),
                        outline=color(outline), width=round(width * SCALE))


def line(d, points, fill, width=1):
    d.line([xy(point) for point in points], fill=color(fill), width=round(width * SCALE), joint='curve')


def poly(d, points, fill):
    d.polygon([xy(p) for p in points], fill=color(fill))


def ellipse(d, box, fill, outline=None, width=1):
    d.ellipse(xy(box), fill=color(fill), outline=color(outline), width=round(width * SCALE))


def label(d, x, y, value, size, fill='navy', bold=True, anchor='mm'):
    d.text(xy((x, y)), value, font=font(size, bold), fill=color(fill), anchor=anchor)


def check(d, x, y, size=12, fill='green'):
    line(d, [(x - size * .55, y), (x - size * .12, y + size * .45),
             (x + size * .62, y - size * .55)], fill, max(2, size * .22))


def badge(d, x, y, value, fill, fg='navy'):
    rect(d, (x - 31, y - 15, x + 31, y + 15), fill, 9)
    label(d, x, y, value, 14, fg)


def plate(d, x, y, s=1):
    ellipse(d, (x - 36*s, y - 22*s, x + 36*s, y + 22*s), 'pale', 'navy', max(1, 2*s))
    ellipse(d, (x - 27*s, y - 14*s, x + 27*s, y + 14*s), 'white', 'blue', max(1, 1.5*s))
    line(d, [(x - 23*s, y - 4*s), (x - 18*s, y - 9*s), (x - 10*s, y - 11*s)], 'mint', max(1, 2*s))


def yogurt(d, x, y, s=1):
    poly(d, [(x - 21*s, y - 15*s), (x + 21*s, y - 15*s),
             (x + 16*s, y + 22*s), (x - 16*s, y + 22*s)], 'pale')
    line(d, [(x - 20*s, y - 13*s), (x - 16*s, y + 22*s), (x + 16*s, y + 22*s),
             (x + 20*s, y - 13*s)], 'navy', max(1, 1.5*s))
    rect(d, (x - 24*s, y - 20*s, x + 24*s, y - 13*s), 'blue', 3*s)
    ellipse(d, (x - 6*s, y - 3*s, x + 6*s, y + 9*s), 'warm', None)


def cart(d, x, y, s=1, fill='green'):
    line(d, [(x - 29*s, y - 20*s), (x - 18*s, y - 20*s), (x - 12*s, y + 18*s),
             (x + 26*s, y + 18*s)], fill, 2*s)
    poly(d, [(x - 17*s, y - 12*s), (x + 33*s, y - 12*s),
             (x + 27*s, y + 11*s), (x - 12*s, y + 11*s)], 'mint')
    line(d, [(x - 17*s, y - 12*s), (x + 33*s, y - 12*s),
             (x + 27*s, y + 11*s), (x - 12*s, y + 11*s)], fill, 2*s)
    for ax in (-2, 10, 22):
        line(d, [(x + ax*s, y - 10*s), (x + ax*s, y + 9*s)], fill, 1*s)
    for ax in (-6, 21):
        ellipse(d, (x + (ax-4)*s, y + 21*s, x + (ax+4)*s, y + 29*s), fill)


def focus(d, box, length=14, fill='green'):
    x0, y0, x1, y1 = box
    for x, y, sx, sy in [(x0, y0, 1, 1), (x1, y0, -1, 1), (x0, y1, 1, -1), (x1, y1, -1, -1)]:
        line(d, [(x, y + sy * length), (x, y), (x + sx * length, y)], fill, 3)


def phone(d, x, y, w, h, screen='paper'):
    rect(d, (x, y, x+w, y+h), 'navy', 16)
    rect(d, (x+5, y+6, x+w-5, y+h-7), screen, 11)
    rect(d, (x+w*.36, y+6, x+w*.64, y+10), 'navy', 2)


def smooth(value):
    t = min(1, max(0, value))
    return t*t*(3-2*t)


def storefront(d, time):
    rect(d, (28, 20, 612, 319), 'pale', 23)
    ellipse(d, (466, 37, 541, 112), 'warm')
    rect(d, (28, 255, 612, 319), 'mint', 22)
    rect(d, (114, 100, 501, 277), 'paper', 12, 'navy', 2)
    rect(d, (158, 58, 457, 108), 'navy', 9)
    ellipse(d, (282, 65, 332, 102), 'mint')
    cart(d, 306, 82, .45)
    for i in range(8):
        x = 110 + i*49
        poly(d, [(x+10, 106), (x+46, 106), (x+49, 145), (x, 145)], 'green' if i%2 == 0 else 'cream')
    for x in (138, 356):
        rect(d, (x, 169, x+124, 245), 'pale', 6, 'navy', 2)
        line(d, [(x+12, 233), (x+73, 182)], 'white', 3)
        line(d, [(x+57, 234), (x+111, 189)], 'white', 2)
    rect(d, (275, 164, 341, 278), 'blue', 7, 'navy', 2)
    line(d, [(330, 219), (330, 231)], 'warm', 4)
    line(d, [(70, 279), (574, 279)], 'green', 2)
    x = 54 + 218 * smooth(time/2.8)
    rect(d, (x-52, 220, x+56, 294), 'paper', 19, 'navy', 2)
    cart(d, x, 251, 1.15)
    ellipse(d, (511, 230, 558, 268), 'green')
    rect(d, (526, 266, 544, 281), 'navy', 3)


def shelf(d, time):
    rect(d, (28, 20, 612, 319), 'paper', 23, 'line')
    rect(d, (52, 39, 391, 281), 'pale', 13)
    for y in (119, 203):
        rect(d, (66, y, 378, y+7), 'blue', 3)
    for x in (114, 203, 294):
        plate(d, x, 91, .91)
        yogurt(d, x, 175, 1.04)
    rect(d, (226, 109, 336, 142), 'paper', 4, 'blue', 1)
    label(d, 281, 126, '¥330', 22)
    rect(d, (142, 193, 250, 227), 'paper', 4, 'blue', 1)
    label(d, 196, 211, '¥160', 22)
    if time < 3.0:
        focus(d, (219, 103, 342, 149), fill='orange')
    else:
        focus(d, (135, 187, 255, 233), fill='orange')
    phone(d, 421, 44, 157, 254, 'cream')
    plate(d, 460, 93, .52)
    label(d, 536, 95, '¥330', 19)
    line(d, [(439, 121), (560, 121)], 'line')
    ellipse(d, (441, 131, 473, 163), 'pale')
    ellipse(d, (526, 131, 558, 163), 'mint')
    label(d, 457, 147, '−', 17)
    label(d, 542, 146, '+', 19)
    label(d, 500, 147, '1' if time < 1.8 else '2', 24)
    yogurt(d, 459, 194, .53)
    label(d, 534, 197, '¥160', 18)
    if time > 3.5:
        badge(d, 466, 227, '×2', 'pale')
    rect(d, (436, 247, 563, 277), 'green', 8)
    basket = '¥330' if time < 1.8 else '¥660' if time < 3.5 else '¥980'
    label(d, 499, 264, basket, 23, 'paper')


def self_checkout(d, time):
    rect(d, (28, 20, 612, 319), 'navy', 23)
    rect(d, (83, 53, 351, 233), 'mint', 17)
    rect(d, (95, 65, 339, 221), 'paper', 11)
    rect(d, (118, 92, 147, 101), 'green', 3)
    n = 0 if time < .6 else 1 if time < 1.4 else 2 if time < 2.5 else 3 if time < 3.35 else 4
    amounts = ('330', '330', '160', '160')
    for i in range(4):
        y = 119 + 20*i
        line(d, [(115, y+10), (316, y+10)], 'line')
        if i < n:
            if i < 2:
                plate(d, 137, y, .28)
            else:
                yogurt(d, 137, y, .31)
            label(d, 306, y, '¥' + amounts[i], 14, 'navy', True, 'rm')
    rect(d, (184, 235, 248, 267), 'mint', 9)
    rect(d, (106, 263, 322, 271), 'mint', 4)
    rect(d, (382, 155, 554, 251), 'blue', 15)
    rect(d, (408, 177, 529, 217), 'pale', 9)
    focus(d, (407, 170, 530, 226), 12, 'warm')
    x = 384 + 168 * smooth(time/3.4)
    if time < 2.4:
        plate(d, x, 144, .72)
    else:
        yogurt(d, x-28, 144, .63)
    if time > 3.4:
        rect(d, (114, 185, 322, 214), 'green', 7)
        label(d, 217, 200, '¥980', 22, 'paper')
        check(d, 546, 257, 15, 'warm')


def staffed(d, time):
    rect(d, (28, 20, 612, 319), 'pale', 23)
    ellipse(d, (87, 68, 140, 121), 'rust', 'navy', 1)
    poly(d, [(74, 137), (151, 137), (177, 243), (44, 243)], 'green')
    rect(d, (53, 226, 346, 278), 'blue', 14)
    rect(d, (190, 98, 321, 196), 'navy', 14)
    rect(d, (200, 107, 310, 181), 'paper', 7)
    rect(d, (241, 197, 270, 226), 'navy', 6)
    plate(d, 168+23*smooth(time/2.3), 213, .55)
    yogurt(d, 245+12*smooth(time/3), 216, .46)
    rect(d, (369, 64, 564, 239), 'navy', 17)
    rect(d, (379, 74, 554, 229), 'paper', 10)
    focus(d, (359, 53, 574, 252), 16, 'green')
    scan_y=88+59*((time%1.75)/1.75)
    line(d, [(387, scan_y), (546, scan_y)], 'mint', 2)
    if time < 1.6:
        plate(d, 405, 122, .36)
        label(d, 446, 122, '×1', 18)
        label(d, 517, 122, '¥330', 23)
    elif time < 3.0:
        plate(d, 405, 122, .36)
        label(d, 446, 122, '×2', 18)
        label(d, 517, 122, '¥660', 23)
    else:
        yogurt(d, 405, 122, .44)
        label(d, 446, 122, '×2', 18)
        label(d, 517, 122, '¥320', 23)
    line(d, [(391, 157), (544, 157)], 'line')
    if time >= 3.7:
        rect(d, (392, 171, 542, 212), 'green', 8)
        label(d, 467, 192, '¥980', 26, 'paper')
    rect(d, (446, 251, 490, 275), 'navy', 7)
    line(d, [(412, 272), (522, 272)], 'navy', 4)


def ticket(d, x, y, w, h):
    rect(d, (x, y, x+w, y+h-9), 'white', 9, 'line', 1)
    y0 = y+h-10
    teeth=12
    edge=[(x, y0), (x+w, y0)]
    for i in range(teeth-1, -1, -1):
        edge.extend([(x+w*(i+.5)/teeth, y+h), (x+w*i/teeth, y0)])
    poly(d, edge, 'white')


def receipt(d, time):
    rect(d, (28, 20, 612, 319), 'mint', 23)
    x = 68
    y = 105 - 65*smooth(time/1.0)
    ticket(d, x, y, 253, 255)
    label(d, 195, y+23, '¥', 24, 'green')
    line(d, [(83, y+45), (306, y+45)], 'line')
    plate(d, 105, y+65, .34)
    yogurt(d, 105, y+94, .38)
    label(d, 148, y+65, '×2', 15)
    label(d, 148, y+94, '×2', 15)
    for j, value in enumerate(('¥660', '¥320', '¥980', '−¥50', '¥930')):
        fill = 'orange' if j==3 else 'navy'
        if j==4:
            rect(d, (86, y+164, 303, y+197), 'pale', 6)
        label(d, 296, y+[65, 94, 120, 143, 179][j], value, 19 if j != 4 else 27, fill, True, 'rm')
    for bar in range(17):
        if bar % 3 != 0:
            line(d, [(154+5*bar, y+214), (154+5*bar, y+234)], 'navy', 1+(bar%2))
    for q in range(2):
        rect(d, (379 + 7*q, 92 + 6*q, 538 + 7*q, 151 + 6*q), 'paper', 7, 'green', 2)
    ellipse(d, (390, 109, 424, 141), 'pale', 'green', 1)
    label(d, 493, 129, '¥1,000', 25)
    rect(d, (369, 184, 558, 246), 'green', 13)
    label(d, 463, 216, '¥70', 34, 'paper')


def coin(d, x, y, value, s=1):
    gold = value==50
    ellipse(d, (x-24*s, y-24*s, x+24*s, y+24*s), 'silver' if gold else 'rust', 'navy', 2*s)
    ellipse(d, (x-19*s, y-19*s, x+19*s, y+19*s), 'silver' if gold else 'warm', 'navy', 1*s)
    label(d, x, y, str(value), 18*s, 'navy')


def audit(d, time):
    rect(d, (28, 20, 612, 319), 'navy', 23)
    phone(d, 81, 40, 220, 253, 'cream')
    focus(d, (98, 74, 283, 257), 11, 'orange')
    coin(d, 154, 135, 50, 1.02)
    coin(d, 218, 148, 10, .77)
    coin(d, 171, 215, 10, .77)
    if time > .6:
        for i, (x, y) in enumerate(((154, 135), (218, 148), (171, 215))):
            ellipse(d, (x+12, y-36, x+30, y-18), 'green')
            label(d, x+21, y-27, str(i+1), 11, 'white')
    rect(d, (341, 70, 566, 247), 'paper', 15)
    for i, (s, value) in enumerate((('=', '¥70'), ('=', '¥70'))):
        y = 113+54*i
        if i == 0:
            rect(d, (369, y-13, 392, y+14), 'pale', 4, 'blue', 1)
            line(d, [(375, y-4), (386, y-4)], 'blue', 1)
            line(d, [(375, y+2), (386, y+2)], 'blue', 1)
        else:
            coin(d, 381, y, 50, .48)
        label(d, 418, y, s, 20, 'mute')
        label(d, 519, y, value, 26, 'navy', True, 'rm')
    line(d, [(360, 138), (548, 138)], 'line')
    rect(d, (365, 194, 540, 232), 'mint', 10)
    if time > 1.1:
        check(d, 437, 213, 15, 'green')
        label(d, 497, 214, '¥0', 20, 'green')


SCENES = (storefront, shelf, self_checkout, staffed, receipt, audit)


def frame(t):
    scene = min(i for i in range(len(SCENES)) if t < TIMING[i+1])
    im = Image.new('RGB', xy(SIZE), color('cream'))
    d = ImageDraw.Draw(im)
    SCENES[scene](d, t-TIMING[scene])
    for i in range(len(SCENES)):
        fill = 'green' if i < scene else 'line' if i > scene else 'mint'
        x = 30+i*98
        rect(d, (x, 335, x+90, 340), fill, 3)
        if i == scene:
            share = (t-TIMING[i])/(TIMING[i+1]-TIMING[i])
            rect(d, (x, 335, x+90*share, 340), 'green', 3)
    return im.resize(SIZE, Image.Resampling.LANCZOS)


def render():
    destination = HERE / 'shop-tour.mp4'
    args = ['ffmpeg', '-hide_banner', '-v', 'error', '-y', '-f', 'rawvideo',
            '-pixel_format', 'rgb24', '-video_size', f'{SIZE[0]}x{SIZE[1]}',
            '-framerate', str(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'slow',
            '-crf', '35', '-profile:v', 'baseline', '-level:v', '3.0',
            '-tune', 'animation', '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
            '-x264-params', 'keyint=30:min-keyint=1:scenecut=42', str(destination)]
    with subprocess.Popen(args, stdin=subprocess.PIPE) as encoder:
        for i in range(FPS * DURATION):
            encoder.stdin.write(frame(i/FPS).tobytes())
        encoder.stdin.close()
        if encoder.wait():
            raise SystemExit('FFmpeg failed to encode the story')
    print(f'{destination.name}: {destination.stat().st_size} bytes')


if __name__ == '__main__':
    render()
