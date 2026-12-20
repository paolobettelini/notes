"""Build the player and publish only browser assets to the notes output."""
import os
from pathlib import Path
import shutil
import subprocess
import sys


def main(output):
    root = Path(__file__).resolve().parent
    pkg = root / "pkg"
    pkg.mkdir(exist_ok=True)
    target = Path(os.environ.get("CARGO_TARGET_DIR", "/home/paolo/Desktop/sda2/rust_target"))
    triple = "wasm32-unknown-unknown"
    subprocess.run(
        ["cargo", "build", "--release", "--target", triple],
        cwd=root, env={**os.environ, "CARGO_TARGET_DIR": str(target)}, check=True,
    )
    subprocess.run([
        "wasm-bindgen", "--target", "web", "--no-typescript", "--out-dir", pkg,
        target / triple / "release" / "juggling_snippet.wasm",
    ], cwd=root, check=True)
    output.mkdir(parents=True, exist_ok=True)
    for asset in (root / "juggling.html", root / "player.js", root / "meta.json",
                  pkg / "juggling_snippet.js", pkg / "juggling_snippet_bg.wasm",
                  *root.glob("*.jml")):
        shutil.copy2(asset, output / asset.name)


if __name__ == "__main__":
    main(Path(sys.argv[1]).resolve())
