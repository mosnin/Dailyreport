"""Read-only checks against the public account forms of a Better Auth deployment.

No credentials, submissions or email requests. The test visits both forms and
verifies that switching to sign-up and back preserves the requested report.
"""
from pathlib import Path
import os
from urllib.parse import urljoin, urlsplit, parse_qs
from playwright.sync_api import expect, sync_playwright

origin = os.environ["REPORTS_URL"].rstrip("/")
passwords = os.getenv("ACCOUNT_METHOD", "password") == "password"
engine = os.getenv("BROWSER", "chromium")
shots = os.getenv("SCREENSHOTS")
errors = []
report = "/reports/daily?date=2026-09-15"

with sync_playwright() as p:
    options = {}
    if engine == "chromium" and Path("/usr/bin/chromium").exists():
        options["executable_path"] = os.getenv("CHROMIUM", "/usr/bin/chromium")
    browser = getattr(p, engine).launch(**options)
    page = browser.new_page(
        viewport={"width": 1300, "height": 850},
        reduced_motion="reduce",
        ignore_https_errors=os.environ.get("ALLOW_LOCAL_CERT") == "1",
    )
    page.set_default_timeout(35000)
    page.on("pageerror", lambda e: errors.append(str(e).split("?")[0][:100]))

    def form(signup, destination, name):
        path = "/sign-up" if signup else "/sign-in"
        page.wait_for_url(origin + path + "**")
        page.locator("input[type=email]").first.wait_for()
        expect(page).to_have_title("Create your account · Reports" if signup else "Sign in · Reports")
        expect(page.locator(".accountCard h1").first).to_have_text("Create your account" if signup else "Sign in")
        if destination:
            target = parse_qs(urlsplit(page.url).query)["redirect_url"][0]
            assert urljoin(origin, target) == origin + destination
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")
        expect(page.locator("a[href*='/explore'], .accountExamples")).to_have_count(0)
        expect(page.locator("body")).not_to_contain_text("accounts.reports.quest")
        if passwords:
            field=page.get_by_label("Password", exact=True)
            expect(field).to_be_editable(timeout=30000)
            expect(field).to_have_attribute("autocomplete", "new-password" if signup else "current-password")
            expect(page.get_by_role("button", name="Create account" if signup else "Sign in", exact=True)).to_be_enabled()
            expect(page.locator(".accountCard > p")).to_have_count(0)
            expect(page.get_by_role("button",name="Continue to sign in")).to_have_count(0)
            page.get_by_role("button",name="Show password").click()
            expect(field).to_have_attribute("type","text")
            page.get_by_role("button",name="Hide password").click()
            expect(field).to_have_attribute("type","password")
        else:
            expect(page.get_by_role("button",name="Send code")).to_be_visible()
        for selector in [".accountCard", ".accountAccess"]:
            element = page.locator(selector).first
            expect(element).to_have_css("background-color", "rgb(0, 0, 0)")
            expect(element).to_have_css("background-image", "none")
        if shots:
            Path(shots).mkdir(parents=True, exist_ok=True)
            page.screenshot(path=Path(shots) / (engine + "-" + name + ".png"))
        print(engine, name, "passed", flush=True)

    page.goto(origin + report, wait_until="domcontentloaded")
    form(False, report, "report-entry")
    page.get_by_role("link", name="Sign up", exact=True).click()
    form(True, report, "registration")
    page.get_by_role("link", name="Sign in", exact=True).click()
    form(False, report, "return-to-sign-in")
    page.set_viewport_size({"width": 360, "height": 800})
    page.goto(origin + "/learn", wait_until="domcontentloaded")
    form(False, "/learn", "phone-entry")
    page.goto(origin + "/learn?layout=Radial#agents", wait_until="domcontentloaded")
    switch = page.get_by_role("link", name="Sign up", exact=True)
    expect(switch).to_have_attribute("href", "/sign-up?redirect_url=%2Flearn%3Flayout%3DRadial%23agents")
    switch.click()
    form(True, "/learn?layout=Radial#agents", "learning-return")
    page.goto(origin + "/learn#review", wait_until="domcontentloaded")
    expect(switch).to_have_attribute("href", "/sign-up?redirect_url=%2Flearn%23review")
    page.goto(origin + "/signup", wait_until="domcontentloaded")
    form(True, None, "phone-registration")
    if engine == "chromium":
        # Hold the graphics adapter until after the preference changes. The
        # form and static frame must be ready even if WebGPU never responds.
        page.set_viewport_size({"width": 1300, "height": 850})
        page.add_init_script("""{
            window.devices = 0;
            Object.defineProperty(navigator, "gpu", {configurable: true, value: {
              requestAdapter: () => new Promise(resolve => {
                window.releaseAdapter = () => resolve({
                  requestDevice() { window.devices++; throw Error("Stale request"); },
                });
              }),
            }});
        }""")
        page.emulate_media(reduced_motion="no-preference")
        page.goto(origin + "/sign-in", wait_until="domcontentloaded")
        page.wait_for_function("!!window.releaseAdapter")
        expect(page.locator("input[type=email]").first).to_be_editable()
        page.emulate_media(reduced_motion="reduce")
        expect(page.locator(".rq-field").first).to_have_attribute("data-field", "still", timeout=15000)
        assert page.evaluate("""async () => {
            window.releaseAdapter();
            await new Promise(requestAnimationFrame);
            return window.devices;
        }""") == 0
        print("Reduced motion takes priority over a late adapter", flush=True)
    assert not errors, errors
    browser.close()
