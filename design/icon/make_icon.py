# -*- coding: utf-8 -*-
"""
GIF of Piggy — 16x16 逻辑网格设计，整数 2x 放大到 32x32
目的：让每个"像素"是扎实的 2x2 色块（真正的低分辨率像素风），
      而不是直接在 32x32 上画 1px 细线（v3 的问题）。
保持与 v3 相同的构图比例（取景框四角 + 圆胖团子猪，四周留白）。
"""
import os
import sys
from PIL import Image

L = 16   # 逻辑网格
SCALE = 2
W = L * SCALE  # 32 最终输出

OUT = os.path.dirname(os.path.abspath(__file__))

PAL = {
    '.': None,
    'k': '#2B2128',
    'p': '#FFC9D4',
    's': '#F28C93',
    'w': '#FFFFFF',
    'b': '#2B2B3A',
}


def new_grid():
    return [['.'] * L for _ in range(L)]


def put(g, x, y, c):
    if 0 <= x < L and 0 <= y < L:
        g[y][x] = c


def superellipse(cx, cy, rx, ry, e=2.0):
    pts = set()
    for y in range(L):
        for x in range(L):
            if abs((x - cx) / rx) ** e + abs((y - cy) / ry) ** e <= 1.0:
                pts.add((x, y))
    return pts


def circle(cx, cy, r):
    pts = set()
    for y in range(L):
        for x in range(L):
            if (x - cx) ** 2 + (y - cy) ** 2 <= r * r:
                pts.add((x, y))
    return pts


def erode_step(pts):
    out = set()
    for (x, y) in pts:
        if all((x + dx, y + dy) in pts for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
            out.add((x, y))
    return out


def erode(pts, n):
    cur = set(pts)
    for _ in range(n):
        cur = erode_step(cur)
    return cur


def mirror_pts(pts):
    return {(L - 1 - x, y) for (x, y) in pts}


def draw_pig(g, thick=1):
    cx = (L - 1) / 2  # 7.5
    body = superellipse(cx, 9.0, 6.3, 5.5, e=2.4)
    ear_l = circle(cx - 3.9, 3.6, 2.0)
    ear_r = mirror_pts(ear_l)
    shape = body | ear_l | ear_r

    outline = shape - erode(shape, thick)
    inner = erode(shape, thick)
    for (x, y) in outline:
        put(g, x, y, 'k')
    for (x, y) in inner:
        put(g, x, y, 'p')

    snout = superellipse(cx, 10.1, 3.4, 2.1, e=2.3)
    for (x, y) in snout:
        put(g, x, y, 's')

    # 鼻孔 1x1（左 cx-1.3, 右镜像）
    nl = round(cx - 1.3)
    put(g, nl, 10, 'k')
    put(g, L - 1 - nl, 10, 'k')

    # 眼睛 1x1，下移到头部弧线上，避开耳间凹槽
    el = round(cx - 3.0)
    put(g, el, 7, 'k')
    put(g, L - 1 - el, 7, 'k')


def draw_frame(g, color, inset=0, span=4, thick=1):
    s = L - 1
    a0, a1 = inset, inset + span - 1
    b0, b1 = s - inset - span + 1, s - inset
    for x in range(a0, a1 + 1):
        for y in range(a0, a0 + thick):
            put(g, x, y, color)
    for y in range(a0, a1 + 1):
        for x in range(a0, a0 + thick):
            put(g, x, y, color)
    for x in range(b0, b1 + 1):
        for y in range(a0, a0 + thick):
            put(g, x, y, color)
    for y in range(a0, a1 + 1):
        for x in range(b1 - thick + 1, b1 + 1):
            put(g, x, y, color)
    for x in range(a0, a1 + 1):
        for y in range(b1 - thick + 1, b1 + 1):
            put(g, x, y, color)
    for y in range(b0, b1 + 1):
        for x in range(a0, a0 + thick):
            put(g, x, y, color)
    for x in range(b0, b1 + 1):
        for y in range(b1 - thick + 1, b1 + 1):
            put(g, x, y, color)
    for y in range(b0, b1 + 1):
        for x in range(b1 - thick + 1, b1 + 1):
            put(g, x, y, color)


def fill(g, c):
    for y in range(L):
        for x in range(L):
            g[y][x] = c


def build(variant):
    g = new_grid()
    if variant == "transparent":
        draw_pig(g)
        draw_frame(g, 'k', inset=0, span=4, thick=1)
    elif variant == "dark":
        fill(g, 'b')
        draw_pig(g)
        draw_frame(g, 'w', inset=1, span=4, thick=1)
    return g


def check_symmetry(g, name):
    bad = sum(1 for y in range(L) for x in range(L) if g[y][x] != g[y][L - 1 - x])
    print(f"[symmetry] {name}: mismatched pixels = {bad}")


def grid_to_rgba_16(g):
    img = Image.new("RGBA", (L, L), (0, 0, 0, 0))
    px = img.load()
    for y in range(L):
        for x in range(L):
            c = PAL[g[y][x]]
            if c:
                c = c.lstrip('#')
                px[x, y] = (int(c[0:2], 16), int(c[2:4], 16), int(c[4:6], 16), 255)
    return img


def grid_to_svg(g, scale=SCALE):
    rects = []
    for y in range(L):
        x = 0
        while x < L:
            c = PAL[g[y][x]]
            if not c:
                x += 1
                continue
            x2 = x
            while x2 + 1 < L and g[y][x2 + 1] == g[y][x]:
                x2 += 1
            rects.append((x, y, x2 - x + 1, c))
            x = x2 + 1
    body = "\n".join(
        f'  <rect x="{x*scale}" y="{y*scale}" width="{w*scale}" height="{scale}" fill="{c}"/>'
        for (x, y, w, c) in rects
    )
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{L*scale}" height="{L*scale}" '
        f'viewBox="0 0 {L*scale} {L*scale}" shape-rendering="crispEdges">\n{body}\n</svg>\n'
    )


def ascii_dump(g, name):
    print(f"=== {name} (16x16 logical) ===")
    print("   " + "".join(str(i % 10) for i in range(L)))
    for i, row in enumerate(g):
        print(f"{i:2d} " + "".join(row))
    print()


if __name__ == "__main__":
    variants = sys.argv[1:] or ["transparent", "dark"]
    for variant in variants:
        g = build(variant)
        check_symmetry(g, variant)
        ascii_dump(g, variant)
        img16 = grid_to_rgba_16(g)
        img32 = img16.resize((W, W), Image.NEAREST)
        tag = "piggy" if variant == "transparent" else f"piggy-{variant}"
        img16.save(os.path.join(OUT, f"gif-of-{tag}-16.png"))
        img32.save(os.path.join(OUT, f"gif-of-{tag}-32.png"))
        img32.resize((256, 256), Image.NEAREST).save(os.path.join(OUT, f"gif-of-{tag}-256.png"))
        with open(os.path.join(OUT, f"gif-of-{tag}.svg"), "w", encoding="utf-8") as f:
            f.write(grid_to_svg(g))
    print("saved to", OUT)
