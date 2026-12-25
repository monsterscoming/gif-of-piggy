# -*- coding: utf-8 -*-
"""
GIF of Piggy — 32x32 pixel icon generator v3
风格：参考手绘粗描边小猪（圆胖团子 + 粗墨线 + 大猪鼻 + 豆豆眼）
输出：
  gif-of-piggy-*        透明底（深墨色取景框）
  gif-of-piggy-dark-*   深色底（白色取景框）
"""
import os
import sys
from PIL import Image

W = 32
OUT = os.path.dirname(os.path.abspath(__file__))

PAL = {
    '.': None,
    'k': '#2B2128',   # 墨线：轮廓 / 眼睛 / 鼻孔
    'p': '#FFC9D4',   # 身体浅粉
    's': '#F28C93',   # 猪鼻玫瑰粉
    'w': '#FFFFFF',   # 深色版取景框
    'b': '#2B2B3A',   # 深色底
}


def new_grid():
    return [['.'] * W for _ in range(W)]


def put(g, x, y, c):
    if 0 <= x < W and 0 <= y < W:
        g[y][x] = c


def superellipse(cx, cy, rx, ry, e=2.0):
    pts = set()
    for y in range(W):
        for x in range(W):
            if abs((x - cx) / rx) ** e + abs((y - cy) / ry) ** e <= 1.0:
                pts.add((x, y))
    return pts


def circle(cx, cy, r):
    pts = set()
    for y in range(W):
        for x in range(W):
            if (x - cx) ** 2 + (y - cy) ** 2 <= r * r:
                pts.add((x, y))
    return pts


def erode_step(pts):
    out = set()
    for (x, y) in pts:
        if all(
            (x + dx, y + dy) in pts
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))
        ):
            out.add((x, y))
    return out


def erode(pts, n):
    cur = set(pts)
    for _ in range(n):
        cur = erode_step(cur)
    return cur


def mirror_pts(pts):
    return {(31 - x, y) for (x, y) in pts}


def draw_pig(g, thick=2):
    # ---- 身体：圆胖团子（超椭圆，略方，参考图那种敦实身体）----
    body = superellipse(15.5, 18.0, 11.3, 9.9, e=2.4)
    # ---- 耳朵：头顶两个小圆包 ----
    ear_l = circle(9.2, 7.5, 3.6)
    ear_r = mirror_pts(ear_l)
    shape = body | ear_l | ear_r

    outline = shape - erode(shape, thick)
    inner = erode(shape, thick)

    for (x, y) in outline:
        put(g, x, y, 'k')
    for (x, y) in inner:
        put(g, x, y, 'p')

    # ---- 猪鼻：玫瑰粉圆角椭圆 + 粗墨线 ----
    snout = superellipse(15.5, 19.7, 6.9, 4.1, e=2.3)
    s_out = snout - erode(snout, thick)
    s_in = erode(snout, thick)
    for (x, y) in s_out:
        put(g, x, y, 'k')
    for (x, y) in s_in:
        put(g, x, y, 's')

    # ---- 鼻孔：2x2 墨点 ----
    for nx in (12, 18):
        for ny in (19, 20):
            put(g, nx, ny, 'k')
            put(g, nx + 1, ny, 'k')

    # ---- 眼睛：2x2 豆豆眼 ----
    for ex in (10, 20):
        for ey in (13, 14):
            put(g, ex, ey, 'k')
            put(g, ex + 1, ey, 'k')


def draw_frame(g, color, inset=0, span=8, thick=2):
    s = W - 1
    a0, a1 = inset, inset + span - 1
    b0, b1 = s - inset - span + 1, s - inset
    # 左上
    for x in range(a0, a1 + 1):
        for y in range(a0, a0 + thick):
            put(g, x, y, color)
    for y in range(a0, a1 + 1):
        for x in range(a0, a0 + thick):
            put(g, x, y, color)
    # 右上
    for x in range(b0, b1 + 1):
        for y in range(a0, a0 + thick):
            put(g, x, y, color)
    for y in range(a0, a1 + 1):
        for x in range(b1 - thick + 1, b1 + 1):
            put(g, x, y, color)
    # 左下
    for x in range(a0, a1 + 1):
        for y in range(b1 - thick + 1, b1 + 1):
            put(g, x, y, color)
    for y in range(b0, b1 + 1):
        for x in range(a0, a0 + thick):
            put(g, x, y, color)
    # 右下
    for x in range(b0, b1 + 1):
        for y in range(b1 - thick + 1, b1 + 1):
            put(g, x, y, color)
    for y in range(b0, b1 + 1):
        for x in range(b1 - thick + 1, b1 + 1):
            put(g, x, y, color)


def fill(g, c):
    for y in range(W):
        for x in range(W):
            g[y][x] = c


def build(variant):
    g = new_grid()
    if variant == "transparent":
        draw_pig(g)
        draw_frame(g, 'k', inset=0, span=8, thick=2)
    elif variant == "dark":
        fill(g, 'b')
        draw_pig(g)
        draw_frame(g, 'w', inset=2, span=8, thick=2)
    return g


def check_symmetry(g, name):
    bad = sum(1 for y in range(W) for x in range(W) if g[y][x] != g[y][31 - x])
    print(f"[symmetry] {name}: mismatched pixels = {bad}")


def grid_to_rgba(g):
    img = Image.new("RGBA", (W, W), (0, 0, 0, 0))
    px = img.load()
    for y in range(W):
        for x in range(W):
            c = PAL[g[y][x]]
            if c:
                c = c.lstrip('#')
                px[x, y] = (int(c[0:2], 16), int(c[2:4], 16), int(c[4:6], 16), 255)
    return img


def grid_to_svg(g, scale=1):
    rects = []
    for y in range(W):
        x = 0
        while x < W:
            c = PAL[g[y][x]]
            if not c:
                x += 1
                continue
            x2 = x
            while x2 + 1 < W and g[y][x2 + 1] == g[y][x]:
                x2 += 1
            rects.append((x, y, x2 - x + 1, c))
            x = x2 + 1
    body = "\n".join(
        f'  <rect x="{x}" y="{y}" width="{w}" height="1" fill="{c}"/>'
        for (x, y, w, c) in rects
    )
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{W*scale}" height="{W*scale}" '
        f'viewBox="0 0 {W} {W}" shape-rendering="crispEdges">\n{body}\n</svg>\n'
    )


def ascii_dump(g, name):
    print(f"=== {name} ===")
    print("   " + "".join(str(i % 10) for i in range(W)))
    for i, row in enumerate(g):
        print(f"{i:2d} " + "".join(row))
    print()


if __name__ == "__main__":
    variants = sys.argv[1:] or ["transparent", "dark"]
    for variant in variants:
        g = build(variant)
        check_symmetry(g, variant)
        ascii_dump(g, variant)
        img = grid_to_rgba(g)
        tag = "piggy" if variant == "transparent" else f"piggy-{variant}"
        img.save(os.path.join(OUT, f"gif-of-{tag}-32.png"))
        img.resize((256, 256), Image.NEAREST).save(os.path.join(OUT, f"gif-of-{tag}-256.png"))
        with open(os.path.join(OUT, f"gif-of-{tag}.svg"), "w", encoding="utf-8") as f:
            f.write(grid_to_svg(g))
    print("saved to", OUT)
