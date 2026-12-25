# -*- coding: utf-8 -*-
"""生成一张预览对照图：透明版 / 深色版 在不同底色、不同尺寸下的效果"""
import os
from PIL import Image, ImageDraw

OUT = os.path.dirname(os.path.abspath(__file__))

pig = Image.open(os.path.join(OUT, "gif-of-piggy-32.png")).convert("RGBA")
pig_dark = Image.open(os.path.join(OUT, "gif-of-piggy-dark-32.png")).convert("RGBA")

CELL = 2.6  # 预览放大倍数
S = int(32 * CELL)  # 83
GAP = 16
PAD = 16
COLS = 4
ROWS = 2

W = PAD * 2 + COLS * S + (COLS - 1) * GAP
H = PAD * 2 + ROWS * S + (ROWS - 1) * GAP
sheet = Image.new("RGBA", (W, H), (0, 0, 0, 0))
d = ImageDraw.Draw(sheet)

bg_white = (255, 255, 255, 255)
bg_light = (240, 237, 242, 255)
bg_mid = (214, 208, 216, 255)
bg_dark = (43, 43, 58, 255)

cells = [
    (pig, bg_white),
    (pig, bg_light),
    (pig, bg_mid),
    (pig, bg_dark),
    (pig_dark, bg_white),
    (pig_dark, bg_light),
    (pig_dark, bg_mid),
    (pig_dark, bg_dark),
]

for i, (img, bg) in enumerate(cells):
    r, c = divmod(i, COLS)
    x = PAD + c * (S + GAP)
    y = PAD + r * (S + GAP)
    d.rectangle([x, y, x + S - 1, y + S - 1], fill=bg)
    big = img.resize((S, S), Image.NEAREST)
    sheet.alpha_composite(big, (x, y))

sheet.save(os.path.join(OUT, "preview-sheet.png"))

# 小尺寸对照条：32 / 16 真实像素
strip = Image.new("RGBA", (260, 64), (255, 255, 255, 255))
x = 8
d2 = ImageDraw.Draw(strip)
d2.rectangle([0, 0, 259, 31], fill=(255, 255, 255, 255))
d2.rectangle([0, 32, 259, 63], fill=(43, 43, 58, 255))
for k, img in enumerate((pig, pig_dark)):
    strip.alpha_composite(img, (x, 0 if k == 0 else 32))
    strip.alpha_composite(img.resize((16, 16), Image.NEAREST), (x + 44, 8 if k == 0 else 40))
    strip.alpha_composite(img.resize((64, 64), Image.NEAREST).crop((0, 0, 64, 32)), (x + 72, 0 if k == 0 else 32))
strip.save(os.path.join(OUT, "preview-sizes.png"))
print("preview saved", W, H)
