import os
import zipfile

BASE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(BASE, "src")
VENDOR = os.path.join(BASE, "vendor", "libs_bundle.html")
OUT = os.path.join(BASE, "index.html")
ZIP_OUT = os.path.join(BASE, "metro-rush-国内直连部署包.zip")


def read_utf8(path):
    with open(path, "r", encoding="utf-8") as f:
        return f.read()


def build():
    css = read_utf8(os.path.join(SRC, "00_styles.css"))
    dom = read_utf8(os.path.join(SRC, "05_dom.html"))
    vendor_html = read_utf8(VENDOR)

    js_files = [
        "10_utils_sound.js",
        "20_renderer_postfx.js",
        "30_player_charmodel.js",
        "40_world_trains_vfx.js",
        "50_pools_spawner.js",
        "70_cloud_boss.js",
        "80_game_shop_ui.js",
        "90_chaser.js",
    ]
    js_combined = "\n\n".join(read_utf8(os.path.join(SRC, fn)) for fn in js_files)

    favicon = (
        "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E"
        "%3Crect width='64' height='64' rx='16' fill='%230b111e'/%3E"
        "%3Cpath d='M16 14h32a6 6 0 0 1 6 6v22a6 6 0 0 1-6 6H16a6 6 0 0 1-6-6V20a6 6 0 0 1 6-6z' fill='%23ff6b35'/%3E"
        "%3Crect x='16' y='20' width='32' height='13' rx='3' fill='%2300e5ff'/%3E"
        "%3Ccircle cx='21' cy='41' r='3.5' fill='%23ffd147'/%3E"
        "%3Ccircle cx='43' cy='41' r='3.5' fill='%23ffd147'/%3E"
        "%3Cpath d='M20 50l-6 8m30-8l6 8' stroke='%2394a3b8' stroke-width='4' stroke-linecap='round'/%3E"
        "%3C/svg%3E"
    )

    html = f"""<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="theme-color" content="#090e1a">
<link rel="icon" href="{favicon}">
<title>地铁狂奔 · METRO RUSH</title>
<style>
{css}
</style>
</head>
<body>
{dom}
{vendor_html}
<script>
{js_combined}
</script>
</body>
</html>
"""
    with open(OUT, "w", encoding="utf-8") as f:
        f.write(html)

    with zipfile.ZipFile(ZIP_OUT, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        zf.write(OUT, "index.html")
        models_dir = os.path.join(BASE, "models")
        if os.path.isdir(models_dir):
            for fn in sorted(os.listdir(models_dir)):
                if fn.endswith(".glb"):
                    zf.write(os.path.join(models_dir, fn), f"models/{fn}")

    print(f"[Build] Successfully compiled {OUT} ({os.path.getsize(OUT)/1e6:.2f} MB)")
    print(f"[Build] Successfully packed {ZIP_OUT} ({os.path.getsize(ZIP_OUT)/1e6:.2f} MB)")


if __name__ == "__main__":
    build()
