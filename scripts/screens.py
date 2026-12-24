"""Takes the five pictures in docs/screens from a running site and saves one report there for the shared link.

    pip install playwright && playwright install chromium
    python scripts/screens.py https://downshift.namsingh419.workers.dev
"""
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

SENTENCE = ("We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, "
            "and a nightly job that tags 200k tickets.")

if len(sys.argv) not in (2, 3):
    sys.exit("Usage: python scripts/screens.py <address> [folder, default docs/screens]")
site = sys.argv[1].rstrip("/")
out = Path(sys.argv[2]) if len(sys.argv) == 3 else Path(__file__).parent.parent / "docs" / "screens"
out.mkdir(parents=True, exist_ok=True)

with sync_playwright() as p:
    browser = p.chromium.launch()
    # Reduced motion, so no picture is taken in the middle of a scroll or a fade.
    computer = {"viewport": {"width": 900, "height": 675}, "device_scale_factor": 2, "reduced_motion": "reduce"}
    link = ""
    for scheme in ("light", "dark"):
        page = browser.new_context(**computer, color_scheme=scheme).new_page()
        page.goto(site, wait_until="networkidle")
        if scheme == "light":
            page.get_by_role("textbox").first.fill(SENTENCE)  # typed, not sent
            page.screenshot(path=out / "form.png")
        page.get_by_role("button", name="Show my savings").click()
        results = page.get_by_role("region", name="Your results")
        results.wait_for()
        results.evaluate("e => window.scrollTo(0, e.getBoundingClientRect().top + window.scrollY - 24)")
        page.screenshot(path=out / f"results-{scheme}.png")
        if scheme == "light":
            page.get_by_role("button", name="Copy a public link").click()
            shown = page.locator("a[href*='/r/']").first
            shown.wait_for()
            link = shown.get_attribute("href") or ""

    phone = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, color_scheme="light").new_page()
    phone.goto(link, wait_until="networkidle")
    phone.locator("h1").wait_for()
    phone.screenshot(path=out / "shared-phone.png")

    preview = phone.request.get(link.replace("/r/", "/og/") + ".png")
    if not preview.ok:
        sys.exit(f"The preview picture answered {preview.status}")
    (out / "preview.png").write_bytes(preview.body())
    browser.close()

print(f"Five pictures in {out}")
print(f"Shared report for the README: {link}")
