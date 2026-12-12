#!/usr/bin/env python3
"""Bake BLUE's shader-rendered PWA icon. Requires Inkscape and a ModernGL/EGL context."""
import io
import subprocess
from pathlib import Path
import tempfile
import xml.etree.ElementTree as ET

import moderngl
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter

HERE = Path(__file__).resolve().parent
LAUNCHER = HERE.parent.parent / "launcher"
N = 1024
VERTEX = """#version 330
in vec2 pos;
out vec2 uv;
void main(){ uv=pos*.5+.5;gl_Position=vec4(pos,0.,1.); }
"""


def make_profile(scale):
    # The existing vector supplies geometry only; never use its fill in the render.
    root = ET.parse(LAUNCHER / "aura-icon.svg").getroot()
    path = root.find("{http://www.w3.org/2000/svg}path").attrib["d"]
    scale *= N / 512
    x, y = N / 2 - 17.06 * scale, N / 2 - 17.65 * scale
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{N}" height="{N}">'
           f'<path transform="translate({x} {y}) scale({scale})" d="{path}"/></svg>')
    with tempfile.TemporaryDirectory() as tmp:
        fname = Path(tmp) / "shape.svg"
        fname.write_text(svg, encoding="utf-8")
        png = subprocess.check_output(["inkscape", str(fname), "--export-type=png", "--export-filename=-"],
                                      stderr=subprocess.DEVNULL)
    inside = np.asarray(Image.open(io.BytesIO(png)).convert("RGBA"))[::-1, :, 3] >= 128
    sdf = (distance_transform_edt(inside) - distance_transform_edt(~inside)) / N
    d = np.maximum(gaussian_filter(sdf, sigma=N * .005), 0.)
    # Smooth glass bevel and broad central convexity; preserves the whole outline.
    height = .098 * np.sqrt(1 - np.exp(-d / .033))
    y, x = np.mgrid[-.5:.5:complex(N), -.5:.5:complex(N)]
    bend = .89 + .12 * np.cos(x * 9 + y * 4) + .11 * np.sin(y * 10 - x * 7) + .05 * np.sin(x * 21 - y * 18)
    height *= bend
    return np.dstack((sdf, height)).astype("f4")


def run():
    ctx = moderngl.create_standalone_context(backend="egl")
    program = ctx.program(vertex_shader=VERTEX, fragment_shader=(HERE / "frog-glass.frag").read_text(encoding="utf-8"))
    tex = ctx.texture((N, N), 2, dtype="f4")
    tex.filter = (moderngl.LINEAR, moderngl.LINEAR)
    tex.repeat_x = tex.repeat_y = False
    tex.use(0)
    program["profile"].value = 0
    vbo = ctx.buffer(np.array([[-1,-1],[1,-1],[-1,1],[1,1]],dtype="f4").tobytes())
    vao = ctx.simple_vertex_array(program, vbo, "pos")
    fbo = ctx.simple_framebuffer((N,N), components=4)
    fbo.use()
    for name, scale in (("primary", 16.65), ("maskable", 14.55)):
        tex.write(make_profile(scale).tobytes())
        fbo.clear()
        vao.render(moderngl.TRIANGLE_STRIP)
        image = Image.frombytes("RGB", (N,N), fbo.read(components=3)).transpose(Image.Transpose.FLIP_TOP_BOTTOM)
        icon = image.resize((512,512), Image.Resampling.LANCZOS)
        assets = LAUNCHER / "assets"
        if name == "maskable":
            icon.save(assets / "icon-maskable-512.png", optimize=True)
        else:
            for size in (32,180,192,512):
                icon.resize((size,size), Image.Resampling.LANCZOS).save(assets / f"icon-{size}.png", optimize=True)


if __name__ == "__main__":
    run()
