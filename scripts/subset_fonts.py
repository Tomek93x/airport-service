"""Smaller web fonts for the frontend, cut from the @fontsource files.

For each family (Inter for text, Plus Jakarta Sans for headings) it writes
to frontend/src/assets/fonts/:
- <name>-latin.woff2: the fontsource "latin" file with the weight axis
  limited to the weights the app uses;
- <name>-pl.woff2: only the Polish letters (ĄąĆćĘęŁłŃńŚśŹźŻż) from the
  "latin-ext" file, which is otherwise downloaded whole (85 KB for Inter)
  for any Polish text.
Same outlines as before, so the text looks the same. index.css declares
these faces after the fontsource ones, so the browser picks them first and
the other subsets still cover any rarer character.

Usage (from the repository root, after npm ci in frontend/):
    pip install fonttools brotli
    python scripts/subset_fonts.py
"""
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FONTSOURCE = ROOT / "frontend" / "node_modules" / "@fontsource-variable"
OUT = ROOT / "frontend" / "src" / "assets" / "fonts"
POLISH = "U+0104-0107,U+0118-0119,U+0141-0144,U+015A-015B,U+0179-017C"

# output name: (fontsource package, file prefix, weights used)
FAMILIES = {
    "inter": ("inter", "inter", "400:700"),
    "jakarta": ("plus-jakarta-sans", "plus-jakarta-sans", "400:800"),
}


def run(*args):
    subprocess.run([sys.executable, "-m", *args], check=True)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        for name, (package, prefix, weights) in FAMILIES.items():
            files = FONTSOURCE / package / "files"
            for subset, unicodes in (("latin", "*"), ("pl", POLISH)):
                source = "latin" if subset == "latin" else "latin-ext"
                cut = Path(tmp) / f"{name}-{subset}.woff2"
                run(
                    "fontTools.subset",
                    str(files / f"{prefix}-{source}-wght-normal.woff2"),
                    f"--unicodes={unicodes}",
                    "--layout-features+=tnum",
                    "--flavor=woff2",
                    f"--output-file={cut}",
                )
                target = OUT / f"{name}-{subset}.woff2"
                run(
                    "fontTools.varLib.instancer", str(cut),
                    f"wght={weights}", "-q", "-o", str(target),
                )
                print(f"{target.name}: {target.stat().st_size // 1024} KB")


if __name__ == "__main__":
    sys.exit(main())
