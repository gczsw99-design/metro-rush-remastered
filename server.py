import os
import sys
import webbrowser
import urllib.request
from http.server import HTTPServer, SimpleHTTPRequestHandler

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MODELS_DIR = os.path.join(BASE_DIR, "models")
REMOTE_ORIGIN = "https://metro-rush.app.workbuddy.host"
SHARECODE = "B2OSQJU2WH"


POLYFORK_MODELS = {
    "astronaut.glb": "https://polyfork.dev/cdn/astronaut-explorer-323482.glb",
    "samurai.glb": "https://polyfork.dev/cdn/samurai-warrior-f2ebbe.glb",
    "mariachi.glb": "https://polyfork.dev/cdn/skeleton-mariachi-c1b4d5.glb",
    "pirate.glb": "https://polyfork.dev/cdn/pirate-captain-91f545.glb",
    "witch.glb": "https://polyfork.dev/cdn/kid-witch-01c770.glb",
    "knight.glb": "https://polyfork.dev/cdn/armoured-knight-hero-07121f.glb",
    "warhorse.glb": "https://polyfork.dev/cdn/barded-war-horse-6e921e.glb",
    "trex.glb": "https://polyfork.dev/cdn/tyrannosaurus-rex-adf79f.glb",
    "shark.glb": "https://polyfork.dev/cdn/reef-shark-base.glb",
    "koi.glb": "https://polyfork.dev/cdn/koi-base.glb",
    "firedragon.glb": "https://polyfork.dev/cdn/red-fire-dragon-base.glb",
    "snowyowl.glb": "https://polyfork.dev/cdn/snowy-owl-9e83d6.glb",
}


class MetroRushHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=BASE_DIR, **kwargs)

    def do_GET(self):
        clean_path = self.path.split("?", 1)[0]
        if clean_path.startswith("/models/") and clean_path.endswith(".glb"):
            fname = os.path.basename(clean_path)
            local_fp = os.path.join(MODELS_DIR, fname)
            if not os.path.exists(local_fp):
                os.makedirs(MODELS_DIR, exist_ok=True)
                remote_url = POLYFORK_MODELS.get(fname, f"{REMOTE_ORIGIN}/models/{fname}?sharecode={SHARECODE}")
                try:
                    req = urllib.request.Request(remote_url, headers={"User-Agent": "Mozilla/5.0"})
                    with urllib.request.urlopen(req, timeout=8) as resp:
                        data = resp.read()
                    if len(data) > 1000:
                        with open(local_fp, "wb") as f:
                            f.write(data)
                        print(f"[ModelCache] Cached {fname} ({len(data)} bytes)")
                except Exception as e:
                    print(f"[ModelCache] Offline fallback for {fname}: {e}")
            if os.path.exists(local_fp):
                with open(local_fp, "rb") as f:
                    body = f.read()
                self.send_response(200)
                self.send_header("Content-Type", "model/gltf-binary")
                self.send_header("Content-Length", str(len(body)))
                self.send_header("Cache-Control", "public, max-age=86400")
                self.end_headers()
                self.wfile.write(body)
                return
        return super().do_GET()


def main():
    port = 8899
    no_open = "--no-browser" in sys.argv
    srv = HTTPServer(("127.0.0.1", port), MetroRushHandler)
    url = f"http://127.0.0.1:{port}/"
    print(f"============================================================")
    print(f" 地铁狂奔 · METRO RUSH (高清重制版) 已启动")
    print(f" 游戏地址: {url}")
    print(f"============================================================")
    if not no_open:
        webbrowser.open(url)
    srv.serve_forever()


if __name__ == "__main__":
    main()
