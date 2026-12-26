#!/usr/bin/env python3
"""Optional live WebGL smoke, from a checkout. pip install playwright; playwright install chromium.
Set CHROMIUM_EXECUTABLE for an existing browser. The served game files are never modified.
"""
import argparse
import functools
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import threading
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--route", default="camp")
    parser.add_argument("--width", type=int, default=960)
    parser.add_argument("--height", type=int, default=540)
    parser.add_argument("--software", action="store_true", help="Run deterministic software WebGL2; not a device benchmark")
    opts = parser.parse_args()
    class Quiet(SimpleHTTPRequestHandler):
        def log_message(self, fmt, *args):
            pass
    with ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT))) as server:
        server.daemon_threads = True
        threading.Thread(target=server.serve_forever, daemon=True).start()
        host = f"http://127.0.0.1:{server.server_port}"
        try:
            with sync_playwright() as pw:
                args = ["--mute-audio"] + (["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] if opts.software else [])
                browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_EXECUTABLE"), args=args)
                try:
                    for quality, prefix, break_shader in (("2", "high-", False), ("1", "balanced-", False),
                                                           ("0", "native", False), ("2", "fallback", True)):
                        page = browser.new_page(viewport={"width": opts.width, "height": opts.height}, device_scale_factor=1)
                        errors = []
                        page.on("pageerror", lambda exc: errors.append(str(exc)))
                        if break_shader:
                            def inject(route):
                                response = route.fetch()
                                src = response.text()
                                marker = "uniform highp sampler3D ink;"
                                assert src.count(marker) == 1
                                route.fulfill(response=response, body=src.replace(marker, marker + "\nINVALID_SHADER_FOR_FALLBACK_TEST;"))
                            page.route("**/cinema-live.js", inject)
                        try:
                            page.goto(f"{host}/korda/?cinemaQuality={quality}#{opts.route}", wait_until="domcontentloaded", timeout=180000)
                            page.wait_for_function("['ready','error'].includes(document.querySelector('#goatBoot').dataset.state)", timeout=180000)
                            state, mode, plate = page.evaluate("""() => [document.querySelector('#goatBoot').dataset.state,
                              document.documentElement.dataset.kordaCinema, document.documentElement.dataset.kordaPlate]""")
                            print(opts.route, quality, state, mode, plate, flush=True)
                            assert state == "ready" and mode and mode.startswith(prefix), (state, mode, errors)
                            assert not errors, errors
                        finally:
                            page.close()
                finally:
                    browser.close()
        finally:
            server.shutdown()

if __name__ == "__main__":
    main()
