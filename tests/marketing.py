"""Exercise the public theme in a clean browser. No user identity or data needed."""
import os
from pathlib import Path
from urllib.parse import urlsplit, urljoin

from playwright.sync_api import expect, sync_playwright

origin = os.environ.get("REPORTS_URL", "http://127.0.0.1:3070").rstrip("/")
screenshots = os.environ.get("SCREENSHOTS")
expect.set_options(timeout=20000)


def check(engine, mobile, webgl):
    options = {}
    if engine.name == "chromium":
        options["args"] = ["--disable-dev-shm-usage", "--enable-unsafe-swiftshader" if webgl else "--disable-webgl"]
        if Path("/usr/bin/chromium").exists():
            options["executable_path"] = "/usr/bin/chromium"
    browser = engine.launch(**options)
    size = {"width": 390, "height": 844} if mobile else {"width": 1360, "height": 890}
    tab = browser.new_page(viewport=size, is_mobile=mobile, has_touch=mobile, color_scheme="light",
                           reduced_motion="no-preference" if webgl else "reduce",
                           ignore_https_errors=bool(os.environ.get("TEST_PROXY")))
    tab.add_init_script("""{
      const context = HTMLCanvasElement.prototype.getContext;
      window.journalWebGL = 0;
      HTMLCanvasElement.prototype.getContext = function(kind, ...args) {
        if(kind === "webgl2" && args[0]?.powerPreference === "high-performance")
          window.journalWebGL++;
        return context.call(this, kind, ...args);
      }
    }""")
    errors, requests = [], []
    tab.on("pageerror", lambda error: errors.append(str(error)[:160]))
    tab.on("request", lambda event: requests.append(urlsplit(event.url)))
    tab.on("response", lambda response: errors.append((response.status, urlsplit(response.url).path))
           if response.status >= 400 else None)

    def shot(name):
        if screenshots:
            folder = Path(screenshots)
            folder.mkdir(exist_ok=True, parents=True)
            tab.screenshot(path=str(folder / f"{engine.name}-{size['width']}-{name}.png"))

    def button(label):
        return tab.get_by_role("button", name=label, exact=True)

    def assert_public():
        assert not errors, errors
        assert not [u.path for u in requests if u.path.startswith(("/api/", "/_next/", "/explore", "/mcp"))]
        assert not [u.hostname for u in requests if u.hostname and u.hostname not in
                    (urlsplit(origin).hostname, urlsplit(tab.url).hostname)], "Unexpected third-party request"
        assert tab.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")
        assert tab.evaluate("getComputedStyle(document.body).backgroundColor") == "rgb(0, 0, 0)"
        expect(tab.locator(".university, .reportsApp, canvas[data-renderer]")).to_have_count(0)

    response = tab.goto(origin + "/", wait_until="domcontentloaded", timeout=60000)
    assert response.ok and urlsplit(tab.url).path == "/"
    base = tab.url
    expect(tab.locator("#hero-title")).to_contain_text("Keep a daily report.")
    expect(tab.locator("#hero-title")).to_contain_text("See what changes.")
    expect(tab.locator("a", has_text="Start a daily report").first).to_have_attribute(
        "href", "/sign-up?redirect_url=%2Freports%2Fdaily")
    expect(tab.locator("html.dark")).to_have_count(1)
    expect(tab.locator("html")).to_have_attribute("data-motion", "full" if webgl else "still")
    if webgl:
        tab.locator("[data-journal-ready]").first.wait_for(state="attached", timeout=40000)
    else:
        expect(tab.locator("[data-journal-slot]")).to_be_attached()
    tab.wait_for_timeout(2100 if webgl else 550)
    if not webgl:
        assert tab.evaluate("window.journalWebGL") == 0
    assert_public()
    shot("home")
    if mobile:
        button("Open menu").click()
        expect(tab.get_by_role("link", name="Sign in", exact=True).first).to_be_visible()
        shot("menu")
        button("Close menu").click()
    else:
        tab.locator("#menu-trigger-product").focus()
        tab.keyboard.press("Enter")
        expect(tab.locator("#menu-product")).to_be_visible()
        expect(tab.locator("#menu-product a[href='/trackers']")).to_be_visible()
        tab.keyboard.press("Escape")
    if webgl:
        projected = tab.locator("canvas.rq-journal-dots")
        first = projected.evaluate("c=>[c.style.transform, c.toDataURL()]") if projected.count() else None
        tab.evaluate("window.scrollTo({top: innerHeight * 1.5, behavior:'instant'})")
        tab.wait_for_timeout(2000)
        shot("scroll")
        assert tab.evaluate("scrollY >= innerHeight")
        if first:
            middle = projected.evaluate("c=>[c.style.transform, c.toDataURL()]")
            assert middle[0] != first[0]  # Motion follows the theme placement.
            assert middle[1] != first[1]  # A different 3D view of the journal.
    tab.locator("#product").scroll_into_view_if_needed()
    example = tab.locator("#product")
    for status in ("Saved", "Met", "Up next", "Try it"):
        expect(example.get_by_text(status, exact=True).first).to_be_visible()
    button("I did it alone").click()
    expect(example.get_by_text("Alone", exact=True).first).to_be_visible()
    expect(tab.locator("#product")).to_contain_text("Try a different route next week.")
    button("Reset").click()
    button("I needed help").click()
    expect(example.get_by_text("Guided", exact=True).first).to_be_visible()
    expect(example.get_by_text("With help", exact=True).first).to_be_visible()
    expect(tab.locator("#product")).to_contain_text("Review left and right")
    button("Next steps").click()
    expect(tab.locator("#product")).to_contain_text("A new route to the station")
    button("Practice").click()
    tab.locator("#control").scroll_into_view_if_needed()
    slider = tab.get_by_role("slider").first
    slider.focus()
    before = slider.input_value()
    slider.press("ArrowRight")
    assert before != slider.input_value()
    tab.locator("#workspace").scroll_into_view_if_needed()
    button("Weekly").click()
    expect(tab.locator("#workspace a").first).to_have_attribute("href", "/reports/weekly")
    expect(tab.locator("#workspace a").last).to_have_attribute("href", "/reports/education")
    button("Daily").click()
    expect(tab.locator("#workspace a").first).to_have_attribute("href", "/reports/daily")
    button("What keeps my streak going?").click()
    expect(tab.locator("#faq")).to_contain_text("Each active day extends your streak.")
    button("Who can see my reports?").click()
    expect(tab.locator("#faq")).to_contain_text("The examples on this website are fictional.")
    assert_public()
    response = tab.goto(urljoin(base, "/connect"), wait_until="domcontentloaded")
    assert response.ok
    expect(tab.locator("main.article")).to_contain_text("https://www.reports.quest/mcp")
    tab.wait_for_timeout(650)
    assert_public()
    shot("guide")
    response = tab.goto(urljoin(base, "/welcome"), wait_until="domcontentloaded")
    assert response.ok
    expect(tab.locator("#hero-title")).to_be_visible()
    if webgl:
        ready = tab.locator("[data-journal-ready]")
        expect(ready).to_have_count(1)
        tab.emulate_media(reduced_motion="reduce")
        expect(tab.locator("html")).to_have_attribute("data-motion", "still")
        expect(ready).to_have_count(0)
        expect(tab.locator(".rq-journal-dots")).to_have_count(0)
        tab.emulate_media(reduced_motion="no-preference")
        expect(ready).to_have_count(1)
    assert_public()
    browser.close()
    print("Passed", engine.name, size, "animated" if webgl else "reduced motion", flush=True)


if __name__ == "__main__":
    with sync_playwright() as pw:
        check(pw.chromium, False, True)
        check(pw.webkit, True, False)
