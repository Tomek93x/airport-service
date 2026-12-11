"""Screenshots of the React frontend for the README (desktop and phone).

Usage (Django with demo data on :8000, the frontend build served by
`npm run build && npx vite preview --port 4174` in frontend/):
    pip install playwright        # uses the installed Google Chrome
    python scripts/frontend_screenshots.py [--base-url http://localhost:4174]

Walks through the app like a visitor: opens the demo, searches, picks seats,
books them and opens the trips and statistics pages.
"""
import argparse
import asyncio
from pathlib import Path

from playwright.async_api import async_playwright

DESKTOP = {"width": 1280, "height": 860}
PHONE = {"width": 390, "height": 844}


async def new_page(browser, viewport, scheme="light"):
    context = await browser.new_context(
        viewport=viewport,
        device_scale_factor=2 if viewport is PHONE else 1,
        locale="pl-PL",
        color_scheme=scheme,
        is_mobile=viewport is PHONE,
        has_touch=viewport is PHONE,
    )
    return await context.new_page()


async def settle(page):
    await page.wait_for_load_state("networkidle")
    await page.wait_for_timeout(1200)  # entry animations, chart drawing


async def pick_seats(page, count):
    seats = page.locator('[role="gridcell"]:not([aria-disabled="true"])')
    for index in range(count):
        await seats.nth(index * 3).click()


async def book(page, base_url):
    """Search WAW -> LHR, open a flight, book two seats; ends on /trips."""
    # forget seats picked earlier (kept per flight in sessionStorage)
    await page.evaluate("sessionStorage.clear()")
    await page.goto(f"{base_url}/flights?from=WAW&to=LHR")
    await page.get_by_role("link", name="Warsaw – London").first.click()
    await page.get_by_role("grid", name="Mapa miejsc").wait_for()
    await pick_seats(page, 2)
    await page.get_by_role("button", name="Dalej: dane pasażerów").click()
    names = iter(["Anna Nowak", "Jan Kowalski"])
    await page.get_by_label("Pasażer na miejscu").first.wait_for()
    for field in await page.get_by_label("Pasażer na miejscu").all():
        await field.fill(next(names))
    await page.get_by_role("button", name="Dalej", exact=True).click()
    await page.get_by_role("button", name="Potwierdź rezerwację").click()
    await page.wait_for_url("**/trips")
    toast = page.get_by_text("Zarezerwowano!")
    await toast.wait_for(state="hidden", timeout=15_000)


async def desktop(browser, base_url, out):
    page = await new_page(browser, DESKTOP)
    await page.goto(base_url)
    await settle(page)
    await page.screenshot(path=out / "app-home.png")

    await page.get_by_role("button", name="Wypróbuj demo").click()
    await page.wait_for_url("**/flights")
    await page.goto(f"{base_url}/flights?from=WAW")
    await settle(page)
    await page.screenshot(path=out / "app-search.png")

    await page.goto(f"{base_url}/flights?from=WAW&to=JFK")
    await page.get_by_role("link", name="Warsaw – New York").first.click()
    await page.get_by_role("grid", name="Mapa miejsc").wait_for()
    await pick_seats(page, 3)
    await page.set_viewport_size({"width": 1280, "height": 1240})
    await page.evaluate("window.scrollTo(0, 0)")
    await settle(page)
    await page.screenshot(path=out / "app-flight.png")
    await page.set_viewport_size(DESKTOP)

    await book(page, base_url)
    await settle(page)
    await page.screenshot(path=out / "app-trips.png")

    dark = await new_page(browser, DESKTOP, "dark")
    await dark.goto(f"{base_url}/stats")
    await settle(dark)
    await dark.wait_for_timeout(1500)
    await dark.screenshot(path=out / "app-stats-dark.png", full_page=True)


async def phone(browser, base_url, out):
    page = await new_page(browser, PHONE)
    await page.goto(base_url)
    await settle(page)
    await page.screenshot(path=out / "app-home-phone.png")

    await page.goto(f"{base_url}/flights?from=WAW&to=LHR")
    await settle(page)
    await page.screenshot(path=out / "app-search-phone.png")

    await page.get_by_role("link", name="Warsaw – London").first.click()
    grid = page.get_by_role("grid", name="Mapa miejsc")
    await grid.wait_for()
    await pick_seats(page, 2)
    await grid.scroll_into_view_if_needed()
    await settle(page)
    await page.screenshot(path=out / "app-seats-phone.png")

    await book(page, base_url)
    await settle(page)
    await page.screenshot(path=out / "app-trips-phone.png")


async def main(base_url, out):
    out.mkdir(parents=True, exist_ok=True)
    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch(channel="chrome")
        await desktop(browser, base_url, out)
        await phone(browser, base_url, out)
        await browser.close()
    print(f"saved to {out}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--base-url", default="http://localhost:4174")
    parser.add_argument("--out", type=Path, default=Path("docs/screenshots"))
    args = parser.parse_args()
    asyncio.run(main(args.base_url.rstrip("/"), args.out))
