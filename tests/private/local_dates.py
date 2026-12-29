"""Cross-tab and travel behavior against the isolated, local Reports store."""
from datetime import datetime, timedelta
import os
from pathlib import Path
import secrets
from urllib.parse import urlsplit
from zoneinfo import ZoneInfo

from playwright.sync_api import expect, sync_playwright

origin = os.environ["REPORTS_URL"].rstrip("/")
url = urlsplit(origin)
assert url.scheme == "http" and url.hostname in ("127.0.0.1", "localhost") and not url.path
assert "NEXT_PUBLIC_REPORTS_BACKEND=private" in Path(".env.local").read_text()
assert not os.environ.get("VERCEL")
engine = os.getenv("BROWSER", "chromium")
device = "Pacific/Pago_Pago"
home = "Pacific/Kiritimati"
errors = []
output = os.getenv("SCREENSHOTS")


def local_day(zone):
    return datetime.now(ZoneInfo(zone)).date().isoformat()


with sync_playwright() as driver:
    options = {}
    if engine == "chromium" and Path("/usr/bin/chromium").exists():
        options["executable_path"] = "/usr/bin/chromium"
    browser = getattr(driver, engine).launch(**options)
    context = browser.new_context(viewport={"width": 390, "height": 844}, timezone_id=device,
                                  reduced_motion="reduce", is_mobile=True, has_touch=True)
    expect.set_options(timeout=35000)
    context.set_default_timeout(45000)
    context.on("weberror", lambda error: errors.append(error.error.name))
    settings = context.new_page()
    settings.goto(origin + "/sign-up?redirect_url=%2Fsettings", wait_until="domcontentloaded")
    settings.get_by_label("Name", exact=True).fill("Casey")
    settings.get_by_label("Email address", exact=True).fill(secrets.token_hex(15) + "@example.test")
    settings.get_by_label("Password", exact=True).fill(secrets.token_hex(22))
    with settings.expect_response(lambda r: r.url.endswith("/api/auth/sign-up/email")) as result:
        settings.get_by_role("button", name="Create account", exact=True).tap()
    assert result.value.ok, result.value.status
    zone = settings.get_by_label("Your time zone")
    save = settings.get_by_role("button", name="Save time zone")
    expect(zone).to_have_value(device)
    expect(save).to_be_disabled()
    page = context.new_page()

    def visit(path):
        response = page.goto(origin + path, wait_until="domcontentloaded")
        assert response.ok, (path, response.status)

    def capture(name):
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")
        if output:
            page.screenshot(path=Path(output) / (engine + "-" + name + ".png"))

    def submit():
        page.get_by_role("button", name="Save report", exact=True).tap()
        expect(page.locator(".saveReceipt [role=status]")).to_contain_text("Report saved")

    visit("/reports/daily")
    selected = page.get_by_label("Report date", exact=True)
    activity = page.locator('[data-report-id="1"] textarea')
    plan = page.locator('[data-report-id="7"] textarea')
    expect(selected).to_have_value(local_day(device))
    opened = selected.input_value()
    activity.fill("West of the date line")
    plan.fill("Keep the original date")
    settings.bring_to_front()
    zone.select_option(home)
    save.tap()
    expect(zone).to_have_value(home)
    expect(settings.get_by_text("Time zone saved.", exact=True).first).to_be_visible()
    expect(save).to_be_disabled()
    settings.close()

    page.bring_to_front()
    today = local_day(home)
    assert opened < today
    expect(selected).to_have_attribute("max", today)
    expect(selected).to_have_value(opened)
    expect(activity).to_have_value("West of the date line")
    capture("date-change")
    submit()
    page.locator(".dateControls").get_by_role("link", name="Today", exact=True).tap()
    expect(selected).to_have_value(today)
    expect(activity).to_have_value("")
    activity.fill("Tamarind fieldwork")
    plan.fill("Review observations")
    submit()
    print(engine, "changed zone from a second tab, saved both dates separately", flush=True)

    visit("/today")
    latest = page.locator(".rq-dates [aria-current=date]")
    expect(latest.locator("b")).to_have_text(str(int(today[-2:])))
    expect(latest).to_have_attribute("data-done", "true")
    capture("today")
    visit("/calendar")
    expect(page.locator('.rq-calendar-days [aria-current=date]')).to_have_attribute("data-date", today)
    visit("/reports/weekly")
    monday = datetime.fromisoformat(today).date()
    previous = (monday - timedelta(days=monday.weekday() + 7)).isoformat()
    expect(page.get_by_role("link", name="Previous week")).to_have_attribute("href", "/reports/weekly?date=" + previous)
    visit("/reports/health")
    expect(page.locator("input[type=date]").first).to_have_value(today)
    visit("/reports/education")
    page.locator("input[name=skill]").fill("Observation")
    page.locator("input[name=minutes]").fill("18")
    page.get_by_role("button", name="Save session", exact=True).tap()
    expect(page.get_by_text("Session saved", exact=True).first).to_be_visible()
    session = context.request.get(origin + "/api/auth/get-session").json()
    headers = {"X-Reports-Account": session["user"]["id"], "X-Reports-Zone": device}
    response = context.request.get(origin + "/api/progress", headers=headers)
    assert response.ok, response.status
    history = response.json()
    assert history["today"] == today, "Browser zone replaced account zone"
    rows = {day["date"]: day for day in history["records"]}
    assert rows[today]["report"] and rows[opened]["report"] and rows[today]["minutes"] == 18
    found = context.request.post(origin + "/api/find", data="Tamarind",
                                 headers={**headers, "Content-Type": "text/plain", "Origin": origin})
    assert found.ok, found.status
    assert any(hit["date"] == today for hit in found.json()["hits"])
    print(engine, "today, calendar, week, health, study, progress and search agree", flush=True)

    # Advance only this isolated browser. No simulated date is posted.
    upcoming = datetime.fromisoformat(today).replace(tzinfo=ZoneInfo(home)) + timedelta(days=1)
    page.clock.install(time=upcoming - timedelta(minutes=8))
    visit("/reports/daily")
    expect(selected).to_have_value(today)
    expect(activity).to_have_value("Tamarind fieldwork")
    activity.fill("Edited before midnight")
    page.clock.fast_forward(9 * 60 * 1000)
    tomorrow = upcoming.date().isoformat()
    expect(selected).to_have_attribute("max", tomorrow)
    expect(selected).to_have_value(today)
    expect(activity).to_have_value("Edited before midnight")
    page.locator(".dateControls").get_by_role("link", name="Today", exact=True).tap()
    expect(selected).to_have_value(tomorrow)
    expect(activity).to_have_value("")
    assert not errors, errors
    browser.close()
    print(engine, "home midnight refreshes the date without moving an active edit", flush=True)
