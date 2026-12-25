# -*- coding: utf-8 -*-
"""
GIF of Piggy — 32x32 pixel icon generator (v2, 左右严格镜像)
输出：
  gif-of-piggy-32.png / -256.png / .svg          透明底（深色取景框）
  gif-of-piggy-dark-*                            深色圆角/方形底（白色取景框）
"""
import os
import sys
from PIL import Image

W = 32
OUT = os.path.dirname(os.path.abspath(__file__))

PAL = {
    '.': None,
    'k': '#3A2530',   # 深描边（轮廓 / 眼睛 / 鼻孔）
    'p': '#FF9FB6',   # 猪身主粉
    'd': '#E8748F',   # 猪耳内侧 / 腮红 / 深粉
    'n': '#FFC9D6',   # 猪鼻浅粉
    'w': '#FFFFFF',   # 取景框（白）/ 眼神光
    'b': '#1E1E28',   # 深色底
    'r': '#FF5A6E',   # 红色小点（录制 / 捕捉）
}


def new_grid():
    return [['.'] * W for _ in range(W)]


def put(g, x, y, c):
    if 0 <= x < W and 0 <= y < W:
        g[y][x] = c


def ellipse(cx, cy, rx, ry):
    pts = set()
    for y in range(W):
        for x in range(W):
            if ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1.0:
                pts.add((x, y))
    return pts


def poly(points):
    """一般多边形填充（even-odd，像素中心在整数坐标）"""
    pts = set()
    n = len(points)
    for y in range(W):
        for x in range(W):
            inside = False
            for i in range(n):
                x1, y1 = points[i]
                x2, y2 = points[(i + 1) % n]
                if (y1 > y) != (y2 > y):
                    xin = x1 + (y - y1) * (x2 - x1) / (y2 - y1)
                    if x < xin:
                        inside = not inside
            if inside:
                pts.add((x, y))
    return pts


def tri(p1, p2, p3):
    return poly([p1, p2, p3])


def n4(pts):
    out = set()
    for (x, y) in pts:
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            out.add((x + dx, y + dy))
    return out


def n8(pts):
    out = set()
    for (x, y) in pts:
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                if dx or dy:
                    out.add((x + dx, y + dy))
    return out


def mirror_pts(pts):
    return {(31 - x, y) for (x, y) in pts}


def draw_pig(g):
    cx, cy = 15.5, 15.7
    rx, ry = 10.1, 9.2

    head = ellipse(cx, cy, rx, ry)
    # 左耳：上尖下宽的斜四边形（尖朝上略偏内，根部向两侧展开）
    ear_l = poly([(7.4, 3.8), (9.6, 3.8), (12.4, 10.8), (4.4, 10.8)])
    ear_l_in = poly([(8.0, 5.8), (8.8, 5.8), (10.6, 9.8), (6.4, 9.8)])
    # 严格镜像得到右耳（按像素索引 x->31-x）
    ear_l_m = mirror_pts(ear_l)
    ear_l_in_m = mirror_pts(ear_l_in)

    pig = head | ear_l | ear_l_m
    outline = {p for p in pig if (n4({p}) - pig)}

    nose_cx, nose_cy = 15.5, 19.0
    nose = ellipse(nose_cx, nose_cy, 4.3, 2.7)

    for (x, y) in outline:
        put(g, x, y, 'k')
    for (x, y) in pig:
        if (x, y) in outline:
            continue
        put(g, x, y, 'p')
    for (x, y) in (ear_l_in | ear_l_in_m) & pig:
        if (x, y) not in outline:
            put(g, x, y, 'd')

    # 腮红 2x2
    for bx in (8, 9):
        for by in (17, 18):
            put(g, bx, by, 'd')
            put(g, 31 - bx, by, 'd')

    # 眼睛 3x3，左上 1px 眼神光（把黑替换成白）
    for ex in (11, 20):
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                put(g, ex + dx, 13 + dy, 'k')
        put(g, ex - 1, 13 - 1, 'w')

    # 鼻子：浅粉 + 1px 深色轮廓（轮廓画在猪身之上）
    nose_outline = n4(nose) - nose
    for (x, y) in nose_outline:
        if (x, y) in pig and (x, y) not in outline:
            put(g, x, y, 'k')
    for (x, y) in nose:
        put(g, x, y, 'n')
    # 鼻孔
    for nx in (13, 18):
        for ny in (19, 20):
            put(g, nx, ny, 'k')

    return pig


def draw_frame(g, color, inset=0, span=9, thick=2):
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
        draw_frame(g, 'k', inset=0, span=9, thick=2)
    elif variant == "dark":
        fill(g, 'b')
        draw_pig(g)
        draw_frame(g, 'w', inset=2, span=9, thick=2)
        # 底部中央录制红点 2x2
        for x in (15, 16):
            for y in (27, 28):
                put(g, x, y, 'r')
    return g


def check_symmetry(g, name):
    bad = 0
    for y in range(W):
        for x in range(W):
            if g[y][x] != g[y][31 - x]:
                bad += 1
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
