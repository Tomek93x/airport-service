"""Download the destination photos of the frontend from Wikimedia Commons.

Only files under licences that allow reuse with attribution are taken
(CC0, public domain, CC BY, CC BY-SA); the author, licence and source page
go to
frontend/src/data/destination-credits.json and are shown on each card.

Each photo is saved 800 and 480 px wide, as AVIF and WebP (the cards
use <picture> with srcset: AVIF where the browser has it, WebP otherwise).

Usage (needs Pillow with AVIF, e.g. the project's virtualenv):
    python scripts/fetch_destination_images.py           # search Commons
    python scripts/fetch_destination_images.py --same    # re-encode the
        photos listed in destination-credits.json (same files, new sizes)
"""
import html
import io
import json
import re
import sys
import urllib.parse
import urllib.request
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "frontend" / "public" / "destinations"
CREDITS = ROOT / "frontend" / "src" / "data" / "destination-credits.json"
API = "https://commons.wikimedia.org/w/api.php"
HEADERS = {
    "User-Agent": "portfolio-image-fetcher/1.0 (one-off script)"
}
ALLOWED = re.compile(r"^(CC0|Public domain|PD|CC BY(-SA)? [0-9.]+)", re.I)
SIZE = (800, 520)
# smaller copy for phones (srcset)
SMALL_WIDTH = 480
# quality per format: similar look, AVIF about half the bytes of WebP
QUALITY = {"WEBP": 64, "AVIF": 50}

# airport code: Commons search (quality images first)
DESTINATIONS = {
    "LHR": "Tower Bridge London",
    "CDG": "Eiffel Tower Paris",
    "FCO": "Colosseum Rome",
    "BCN": "Sagrada Familia Barcelona",
    "AMS": "Amsterdam canal houses",
    "JFK": "Manhattan skyline",
}


def get_json(params):
    url = f"{API}?{urllib.parse.urlencode(params)}"
    request = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(request) as r:
        return json.load(r)


def strip_html(value):
    return html.unescape(re.sub(r"<[^>]+>", "", value or "")).strip()


def candidates(query):
    for search in (f"{query} incategory:Quality_images", query):
        data = get_json({
            "action": "query", "format": "json", "generator": "search",
            "gsrnamespace": 6, "gsrsearch": search, "gsrlimit": 25,
            "prop": "imageinfo", "iiprop": "url|size|extmetadata|mime",
            "iiurlwidth": 1200,
        })
        pages = sorted(
            data.get("query", {}).get("pages", {}).values(),
            key=lambda page: page.get("index", 0),
        )
        yield from pages


def pick(query):
    for page in candidates(query):
        info = page["imageinfo"][0]
        meta = info.get("extmetadata", {})
        licence = strip_html(meta.get("LicenseShortName", {}).get("value"))
        if info.get("mime") != "image/jpeg" or not ALLOWED.match(licence):
            continue
        if info["width"] < 1200 or info["width"] < info["height"] * 1.25:
            continue
        return {
            "title": page["title"],
            "thumb": info["thumburl"],
            "page": info["descriptionurl"],
            "author": strip_html(meta.get("Artist", {}).get("value"))[:80]
            or "unknown",
            "licence": licence,
            "licence_url": meta.get("LicenseUrl", {}).get("value", ""),
        }
    raise SystemExit(f"no suitable image for {query!r}")


def same(code, credit):
    """The photo already chosen for an airport (from its Commons page)."""
    title = urllib.parse.unquote(credit["page"].rsplit("/", 1)[1])
    data = get_json({
        "action": "query", "format": "json", "titles": title,
        "prop": "imageinfo", "iiprop": "url", "iiurlwidth": 1200,
    })
    page = next(iter(data["query"]["pages"].values()))
    thumb = page["imageinfo"][0]["thumburl"]
    return {**credit, "thumb": thumb}


def save(url, path):
    request = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(request) as r:
        image = Image.open(io.BytesIO(r.read())).convert("RGB")
    ratio = SIZE[0] / SIZE[1]
    width, height = image.size
    if width / height > ratio:
        new_width = int(height * ratio)
        left = (width - new_width) // 2
        image = image.crop((left, 0, left + new_width, height))
    else:
        new_height = int(width / ratio)
        top = (height - new_height) // 2
        image = image.crop((0, top, width, top + new_height))
    image = image.resize(SIZE, Image.LANCZOS)
    height = round(SMALL_WIDTH * SIZE[1] / SIZE[0])
    small = image.resize((SMALL_WIDTH, height), Image.LANCZOS)
    for fmt, quality in QUALITY.items():
        ext = fmt.lower()
        image.save(path.with_suffix(f".{ext}"), fmt, quality=quality)
        small.save(
            path.with_name(f"{path.stem}-480.{ext}"), fmt, quality=quality
        )


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    known = json.loads(CREDITS.read_text(encoding="utf-8"))
    credit_list = {}
    for code, query in DESTINATIONS.items():
        if "--same" in sys.argv:
            chosen = same(code, known[code])
        else:
            chosen = pick(query)
        save(chosen["thumb"], OUT_DIR / code.lower())
        credit_list[code] = {
            key: value for key, value in chosen.items() if key != "thumb"
        }
        print(f"{code}: {chosen['title']} ({chosen['licence']})")
    CREDITS.write_text(
        json.dumps(credit_list, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
        newline="\n",
    )


if __name__ == "__main__":
    sys.exit(main())
