"""Bake the mountain pass into four repeating, square-pixel PNG layers.

Run from any directory with Python, NumPy and Pillow. One image pixel covers
two projected world units, the same grid used by the trees and stone props.
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

WIDTH = 1536
DEPTH = 152
OUT = Path(__file__).resolve().parents[1] / "src" / "panorama"
X = np.arange(WIDTH)
rng = np.random.default_rng(187)

SNOW = ["7794aa", "95b1bf", "b6cdd1", "cdddda", "e5ebdf", "f9f4de"]
STONE = ["414d5d", "505e72", "637489", "80939e", "9eaeb1"]


def rgb(code):
    return np.array(tuple(bytes.fromhex(code)))


def noise(height, period):
    """Bicubic noise with matching values and slope across the panorama seam."""
    cols = max(4, round(WIDTH / period))
    cells = rng.integers(0, 256, (max(4, height // period + 2), cols), dtype=np.uint8)
    pad = round(WIDTH * 2 / cols)
    wrapped = np.concatenate((cells[:, -2:], cells, cells[:, :2]), axis=1)
    image = Image.fromarray(wrapped).resize((WIDTH + pad * 2, height), Image.Resampling.BICUBIC)
    return np.asarray(image)[:, pad:pad + WIDTH].astype(float) / 255 - .5


def palette(colors, haze, mist):
    return np.rint(np.array([rgb(tint) for tint in colors]) * (1 - haze) + rgb(mist) * haze).astype(np.uint8)


def save(name, pixels):
    if pixels.shape[2] == 4:
        first_row = np.flatnonzero(pixels[:, :, 3].any(axis=1))[0]
        pixels = pixels[first_row:]
    Image.fromarray(pixels).save(OUT / (name + ".png"), optimize=True)


def sky():
    height = 370
    shades = ["59728b", "607b93", "69849b", "748da0", "7c95a6", "859eb0", "91a6b3",
              "9dafba", "a6b9c1", "b4c3c6", "c0cccb", "cad1ce"]
    stipple = noise(height, 18)
    broad = noise(height, 61)
    y = np.arange(height)[:, None]
    tone = 10 * np.sqrt(y / (height - 1)) + (stipple * .38 + broad * 1.24) * (1 - y / height)
    pixels = np.array([rgb(c) for c in shades], dtype=np.uint8)[np.rint(tone).astype(int).clip(0, len(shades)-1)]
    # Strips of blown cloud, nearly horizontal and broken into ragged banks.
    for i, (cx, center, span, thickness) in enumerate([
        (113, 30, 190, 5), (373, 55, 291, 7), (625, 19, 170, 4), (898, 42, 274, 6),
        (1204, 17, 202, 5), (1487, 61, 190, 6), (705, 70, 260, 3),
    ]):
        for j in range(span):
            wave = j / (span - 1)
            x = (cx - span // 2 + j) % WIDTH
            envelope = np.sin(np.pi * wave) ** .9
            y0 = round(center + broad[center, x] * 8 + stipple[center, x] * 3)
            h = round(thickness * envelope * (.78 + .31 * np.sin(wave * 18 + i)))
            if h > 0:
                pixels[y0 - h:y0, x] = rgb("8ea4b2" if i % 2 else "8099aa")
                if h > 2:
                    pixels[y0, x] = rgb("a0b2bd" if i % 2 else "92a8b7")
    save("sky", pixels)


def range_pixels(peaks, origin, depth_angle, height, haze, mist, foot, roughness, forest=False):
    """Project weathered heightfields into separate silhouettes with real normals."""
    z, x = np.mgrid[0:DEPTH, 0:WIDTH]
    u = x + noise(DEPTH, 37) * 7 * roughness + noise(DEPTH, 13) * 2 * roughness
    v = z + noise(DEPTH, 27) * 7 * roughness
    ridge = np.zeros_like(u)
    for i, (cx, cz, summit, rx, rz, lean) in enumerate(peaks):
        sx = ((u - cx - (v - cz) * lean + WIDTH / 2) % WIDTH - WIDTH / 2) / rx
        sz = (v - cz) / rz
        angle = np.arctan2(sz, sx)
        distance = np.hypot(sx, sz)
        folds = (.17 * np.cos(3 * angle + i * 1.73) + .13 * np.abs(np.sin(4 * angle + i * .89))
                 + .053 * np.cos(8 * angle + .95 * distance + i * 1.1))
        mass = np.maximum(0, 1 - distance * (.84 + folds))
        ridge = np.maximum(ridge, summit * mass ** 1.26)
    grain = noise(DEPTH, 13) * 3.8 + noise(DEPTH, 5) * 1.3
    relief = ridge + (noise(DEPTH, 31) * 5 + grain) * roughness * np.minimum(1, ridge / 20)
    dx = (np.roll(relief, -1, axis=1) - np.roll(relief, 1, axis=1)) * .5
    dz = np.gradient(relief, axis=0)
    slope = np.hypot(dx, dz)
    facing = (.74 * dx - .28 * dz + .62) / np.sqrt(1 + slope * slope)
    facing += noise(DEPTH, 9) * .10
    snow_index = np.digitize(facing, [-.23, .04, .27, .49, .69])
    stone_index = np.digitize(facing, [-.28, .01, .27, .52])
    # Stone ribs interrupt the snow where the slope steepens. The line
    # follows the folded terrain and leaves snow in the gullies.
    strata = np.sin(relief * .43 + v * .21 + u * (12 * np.pi / WIDTH) + noise(DEPTH, 17) * 2.4)
    ledge = .77 + np.clip(relief / 120, 0, 1) * .49 + strata * .19 + noise(DEPTH, 24) * .42
    exposed = slope > ledge
    colors = np.where(exposed[..., None], palette(STONE, haze, mist)[stone_index], palette(SNOW, haze, mist)[snow_index])
    screen_y = np.rint(origin + depth_angle * z - relief).astype(int)
    pixels = np.zeros((height, WIDTH, 4), dtype=np.uint8)
    last = screen_y[0]
    for row in range(DEPTH):
        line = screen_y[row]
        visible = (ridge[row] > .36) & (line >= 0) & (line < height)
        bottom = np.maximum(line - last, 0)
        for offset in range(1 + bottom.max()):
            yy = line - offset
            good = visible & (offset <= bottom) & (yy >= 0)
            pixels[yy[good], X[good], :3] = colors[row, good]
            pixels[yy[good], X[good], 3] = 255
        last = line
    for row in range(1, height):
        holes = (pixels[row, :, 3] == 0) & (pixels[row - 1, :, 3] > 0)
        pixels[row, holes] = pixels[row - 1, holes]
    assert np.all(pixels[-1, :, 3]), "The range must cover the entire image below its ridge."
    # Broad bands of ice haze collect in the valley floor, with a matching
    # last row so the renderer can extend it behind the walkable snow.
    tint = rgb(foot)
    for row in range(height - 35, height):
        mix = round(6 * ((row - height + 35) / 34) ** 1.3) / 6
        pixels[row, :, :3] = np.rint(pixels[row, :, :3] * (1 - mix) + tint * mix)
    if forest:
        add_treeline(pixels, height)
    return pixels


def add_treeline(pixels, height):
    image = Image.fromarray(pixels)
    draw = ImageDraw.Draw(image)
    profile = height - 23 + noise(6, 112)[2] * 28 + noise(6, 21)[2] * 6
    draw.polygon([(-1, height), *zip(X, np.rint(profile).astype(int)), (WIDTH, height)], fill="#647f8e")
    for x in range(0, WIDTH, 3):
        base = round(profile[x]) + 3
        h = int(rng.integers(4, 12))
        fill = ["#5d7687", "#668192", "#728d9b", "#7d98a1"][rng.integers(4)]
        for row in range(h):
            wing = max(0, round(row * .23) - (row % 3 == 1))
            for col in range(x - wing, x + wing + 1):
                draw.point((col % WIDTH, base - h + row), fill=fill)
        if h >= 7:
            draw.point((x, base - h + 1), fill="#a5bac4")
    pixels[:] = np.asarray(image)


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    sky()
    # High, very pale peaks behind the main range, visible through saddles.
    far = [(x, 54 + i % 4 * 3, h, rx, 110, (-1)**i * .23) for i, (x, h, rx) in enumerate([
        (24, 49, 100), (148, 58, 112), (239, 42, 70), (307, 67, 117), (409, 51, 91),
        (485, 61, 105), (591, 48, 96), (704, 66, 104), (736, 59, 88), (809, 49, 100),
        (875, 73, 113), (988, 56, 90), (1044, 52, 94), (1154, 70, 124), (1251, 62, 103),
        (1326, 52, 84), (1434, 71, 126), (1511, 47, 98),
    ])]
    save("far", range_pixels(far, 77, .19, 131, .57, "a9bcc8", "a1b7c3", .64))
    # Horns, hanging snowfields and exposed ribs of the main range.
    peaks = [
        (14, 63, 107, 99, 135, -.2), (89, 61, 74, 84, 125, .40), (171, 71, 119, 108, 132, -.17),
        (263, 65, 65, 100, 133, .2), (340, 67, 112, 99, 146, -.21), (394, 60, 126, 91, 145, .09),
        (469, 59, 71, 95, 111, -.28), (553, 65, 117, 115, 150, -.16), (607, 64, 81, 85, 123, .31),
        (673, 65, 121, 93, 141, -.21), (698, 69, 108, 80, 134, -.18), (748, 62, 66, 83, 106, .22),
        (796, 61, 127, 92, 149, -.22), (831, 68, 109, 91, 146, .10), (893, 67, 74, 88, 125, .33),
        (944, 56, 101, 100, 135, -.14), (1017, 69, 126, 124, 147, -.21), (1119, 69, 75, 96, 120, -.34),
        (1194, 60, 112, 95, 148, .06), (1253, 60, 129, 106, 148, -.13), (1325, 68, 80, 95, 125, .25),
        (1399, 65, 118, 110, 150, -.32), (1480, 71, 77, 95, 126, .18),
    ]
    save("peaks", range_pixels(peaks, 129, .20, 169, .29, "a0b3c2", "8ba3b2", 1.05))
    foothills = [(x, 62 + i % 5 * 4, h, rx, 122, (-1)**i * .27) for i, (x, h, rx) in enumerate([
        (53, 48, 106), (179, 58, 137), (291, 41, 126), (410, 58, 119),
        (510, 67, 121), (625, 53, 120), (704, 37, 113), (783, 51, 115),
        (883, 62, 132), (1010, 46, 114), (1114, 58, 128), (1225, 69, 130),
        (1356, 51, 124), (1460, 66, 143),
    ])]
    save("foothills", range_pixels(foothills, 76, .25, 124, .16, "9db5c2", "647f8e", .92, forest=True))
