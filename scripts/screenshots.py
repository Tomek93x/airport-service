"""Screenshots of the running app for the README.

Usage (app running with demo data, e.g. `docker compose up`):
    pip install playwright        # uses the installed Google Chrome
    python scripts/screenshots.py [--base-url http://localhost:8000]

Clicks "Wypróbuj demo" like a visitor and saves the pages the demo account
sees to docs/screenshots.
"""
import argparse
import asyncio
from pathlib import Path

from playwright.async_api import async_playwright

DESKTOP = {"width": 1280, "height": 860}
MOBILE = {"width": 390, "height": 844}


async def main(base_url, out):
    out.mkdir(parents=True, exist_ok=True)
    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch(channel="chrome")

        phone = await browser.new_page(viewport=MOBILE)
        await phone.goto(base_url)
        await phone.screenshot(path=out / "landing-mobile.png", full_page=True)

        page = await browser.new_page(viewport=DESKTOP)
        await page.goto(base_url)
        await page.screenshot(path=out / "landing.png", full_page=True)

        await page.get_by_role("button", name="Wypróbuj demo").click()
        await page.wait_for_url("**/api/airport/")

        await page.goto(f"{base_url}/api/airport/flights/?source=Warsaw")
        await page.screenshot(path=out / "flights.png")

        flight = await page.evaluate(
            "fetch('/api/airport/flights/?format=json')"
            ".then(r => r.json()).then(d => d.results[0].id)"
        )
        await page.goto(f"{base_url}/api/airport/flights/{flight}/")
        await page.screenshot(path=out / "flight-detail.png")

        await page.goto(f"{base_url}/api/airport/orders/")
        await page.screenshot(path=out / "orders.png")

        await page.goto(f"{base_url}/api/doc/swagger/")
        await page.wait_for_selector(".opblock-tag", timeout=15_000)
        await page.screenshot(path=out / "swagger.png")

        await browser.close()
    print(f"saved to {out}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--base-url", default="http://localhost:8000")
    parser.add_argument("--out", type=Path, default=Path("docs/screenshots"))
    args = parser.parse_args()
    asyncio.run(main(args.base_url.rstrip("/"), args.out))
