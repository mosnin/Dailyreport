"""Check the mobile account, save and calendar flow on a disposable localhost store."""
import os
import secrets
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

origin = os.environ["REPORTS_URL"].rstrip("/")
url = urlsplit(origin)
assert url.scheme == "http" and url.hostname in ("127.0.0.1", "localhost") and not url.path
assert "NEXT_PUBLIC_REPORTS_BACKEND=private" in Path(".env.local").read_text()
assert not os.environ.get("VERCEL")
engine = os.getenv("BROWSER", "webkit")
shots = os.getenv("SCREENSHOTS")
day = datetime.now(timezone.utc).date().isoformat()
email = secrets.token_hex(14) + "@example.test"
password = secrets.token_hex(24)
requests, errors, actions = [], [], []

with sync_playwright() as driver:
    options = {}
    if engine == "chromium" and Path("/usr/bin/chromium").exists():
        options["executable_path"] = "/usr/bin/chromium"
    browser = getattr(driver, engine).launch(**options)
    context = browser.new_context(
        viewport={"width": 390, "height": 844}, is_mobile=True,
        has_touch=True, timezone_id="UTC", reduced_motion="reduce",
    )
    page = context.new_page()
    page.set_default_timeout(35000)

    def monitor(req):
        parts = urlsplit(req.url)
        if parts.hostname and parts.hostname != url.hostname:
            errors.append("Off-site request")
        if parts.path.startswith("/api/auth/") and req.method == "POST":
            requests.append(parts.path)
        if parts.path == "/api/records" and req.method == "POST":
            body = req.post_data_json
            if body["kind"] == "action":
                actions.append(body["call"]["name"])

    context.on("request", monitor)
    page.on("pageerror", lambda err: errors.append(err.name))

    def button(name):
        return page.get_by_role("button", name=name, exact=True).first

    def navigation():
        button("Open navigation").tap()
        panel = page.locator(".rq-side[data-mobile]")
        expect(panel).to_have_attribute("aria-hidden", "false")
        expect(panel.get_by_role("link", name="Settings", exact=True)).to_be_in_viewport(ratio=0.95)
        expect(panel.get_by_role("button", name="Sign out")).to_be_in_viewport(ratio=0.95)
        return panel

    tabs = page.locator(".rq-tabs")
    def check_tabs(selected):
        expected = {
            "Report": "Daily report · Reports", "Today": "Today · Reports",
            "Trackers": "Trackers · Reports", "Calendar": "Calendar · Reports",
            "Progress": "Progress · Reports",
            "Graph": "Knowledge graph · Applied IQ", "Mastery": "Mastery · Applied IQ",
            "Review": "Study queue · Applied IQ", "Evidence": "Evidence · Applied IQ",
        }
        if selected in expected:
            expect(page).to_have_title(expected[selected], timeout=20000)
        expect(tabs).to_be_in_viewport(ratio=0.99)
        expect(tabs.locator("a[aria-current]")).to_have_text(selected)
        assert tabs.evaluate("""nav => [...nav.querySelectorAll("a")].every(link => {
            const r=link.getBoundingClientRect()
            const hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)
            return link.contains(hit) && r.width>=44 && r.height>=44
        })""")
        expect(tabs.locator(".rq-selection")).to_have_count(1)

    def capture(name):
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")
        if shots:
            Path(shots).mkdir(parents=True, exist_ok=True)
            page.screenshot(path=Path(shots) / (engine + "-" + name + ".png"))

    def submit(signup):
        if signup:
            page.get_by_label("Name", exact=True).fill("Avery")
        page.get_by_label("Email address", exact=True).fill(email)
        page.get_by_label("Password", exact=True).fill(password)
        endpoint = "/api/auth/sign-up/email" if signup else "/api/auth/sign-in/email"
        with page.expect_response(lambda r: r.url == origin + endpoint) as result:
            button("Create account" if signup else "Sign in").tap()
        assert result.value.status == 200 and "location" not in result.value.headers
        page.wait_for_url(origin + "/reports/daily**")

    page.goto(origin + "/sign-up?redirect_url=%2Freports%2Fdaily", wait_until="domcontentloaded")
    submit(True)
    activity = page.locator('[data-report-id="1"] textarea')
    check_tabs("Report")
    activity.fill("Compared two models of supply and demand.")
    page.locator('[data-report-id="7"] textarea').fill("Test the new assumptions.")
    button("Save report").tap()
    expect(page.locator(".saveReceipt [role=status]")).to_contain_text("Report saved", timeout=25000)
    expect(page.locator(".saveReceipt details")).not_to_have_attribute("open", "")
    assert "ai:generateSubmitCallback" not in actions and "ai:analyzeGoalHealth" not in actions
    print(engine, "registered and saved without mail or automatic coaching", flush=True)
    panel = navigation()
    panel.get_by_role("link", name="Calendar", exact=True).tap()
    expect(panel).to_have_attribute("aria-hidden", "true")
    chosen = page.locator(f'button[data-date="{day}"][aria-label$=" · submitted"]')
    expect(chosen).to_have_attribute("aria-pressed", "true", timeout=20000)
    chosen.tap()
    expect(chosen).to_have_attribute("aria-pressed", "true")
    expect(button("Edit")).to_be_in_viewport(timeout=10000)
    check_tabs("Calendar")
    expect(page.get_by_role("heading", level=1)).to_have_text("Calendar")
    capture("calendar")
    button("Edit").tap()
    activity.fill("Compared two models and found a price ceiling.")
    button("Update report").tap()
    expect(page.locator(".rq-receipt[role=status]")).to_contain_text("Report saved", timeout=20000)
    expect(page.get_by_text("Compared two models and found a price ceiling.", exact=True)).to_be_visible(timeout=20000)
    print(engine, "opened and edited the selected calendar date", flush=True)
    navigation().get_by_role("button", name="Sign out").tap()
    page.wait_for_url(origin + "/")
    page.goto(origin + "/reports/daily?date=" + day, wait_until="domcontentloaded")
    submit(False)
    expect(activity).to_have_value("Compared two models and found a price ceiling.", timeout=20000)
    capture("return")
    expect(page.locator(".rq-mobile").get_by_role("link", name="Reports")).to_have_attribute("aria-current","page")
    expect(page.locator(".rq-mobile").get_by_role("link", name="Applied IQ")).to_have_attribute("href","/learn")
    check_tabs("Report")
    tabs.get_by_role("link", name="Trackers").tap()
    check_tabs("Trackers")
    tabs.get_by_role("link", name="Today").tap()
    check_tabs("Today")
    tabs.get_by_role("link", name="Progress", exact=True).tap()
    check_tabs("Progress")
    chart = page.locator(".quest-chart")
    explorer = chart.locator("[data-slot=chart-explorer]")
    expect(explorer).to_have_count(1, timeout=20000)
    explorer.focus()
    explorer.press("Home")
    explorer.press("ArrowRight")
    expect(explorer).to_have_value("1")
    table = chart.locator("[data-slot=chart-table]")
    table.get_by_role("button", name="View as table").tap()
    expect(table.get_by_role("region")).to_be_visible()
    expect(table.locator("tbody tr")).to_have_count(7)
    values = table.locator("tbody tr").last.locator("[data-slot=chart-pair] > span:last-child")
    expect(values).to_have_text(["0 XP", "10 XP"])
    expect(table.locator("thead th")).to_have_text(chart.locator(".chart-key button").all_text_contents())
    chart.locator(".chart-key button").first.tap()
    expect(values).to_have_text(["10 XP"])
    chart.locator(".chart-key button").first.tap()
    expect(values).to_have_text(["0 XP", "10 XP"])
    capture("comparison")
    table.get_by_role("button", name="Hide table").tap()
    expect(table.get_by_role("region")).to_have_count(0)
    print(engine, "compared daily XP by keyboard and touch, with one award after editing", flush=True)
    if os.getenv("CHECK_LEARN") == "1":
        bar = page.locator(".rq-mobile")
        bar.get_by_role("link", name="Applied IQ", exact=True).tap()
        check_tabs("Library")
        expect(page.locator(".iq-first")).to_be_visible()
        expect(page.locator(".iq-first a[href^='/explore']")).to_have_count(0)
        for label, heading in (("Graph", "Map your first subject"), ("Review", "Nothing to review yet"),
                               ("Mastery", "See what you’ve mastered"), ("Library", "What do you want to learn?")):
            tabs.get_by_role("link", name=label, exact=True).tap()
            check_tabs(label)
            expect(page.locator(".iq-first").get_by_role("heading")).to_have_text(heading)
            expect(button("New curriculum")).to_be_in_viewport()
        tabs.get_by_role("link", name="Evidence", exact=True).tap()
        expect(page.locator(".ledger").get_by_role("button", name="New curriculum")).to_be_visible()
        tabs.get_by_role("link", name="Library", exact=True).tap()
        expect(page.locator(".iq-first")).to_be_visible()
        expect(page.locator(".iq-resume, .iq-library article, canvas[data-nodes]")).to_have_count(0)
        button("New curriculum").tap()
        expect(page.locator(".iq-phases li")).to_have_count(3)
        button("Create curriculum").tap()
        reader = page.locator(".iq-page h1")
        expect(reader).to_be_visible(timeout=30000)
        origin_page = page.url
        assert "field=" in origin_page
        expect(page.locator(".iq-reader-map, .mast nav").first).not_to_be_visible()
        starter = page.locator(".iq-reader .iq-resume")
        expect(starter).to_be_in_viewport(ratio=0.95)
        objective = starter.locator("strong").inner_text()
        capture("reader")
        starter.tap()
        expect(reader).to_have_text(objective)
        expect(page.locator(".iq-standard")).to_be_visible()
        page.go_back(wait_until="commit")
        expect(starter).to_be_visible()
        assert page.url == origin_page
        tabs.get_by_role("link", name="Graph", exact=True).tap()
        check_tabs("Graph")
        expect(page.locator("canvas[data-nodes]").first).to_be_visible()
        assert "field=" in page.url
        page.go_back(wait_until="commit")
        expect(reader).to_be_visible(timeout=20000)
        assert page.url == origin_page
        check_tabs("Library")
        for label in ("Review", "Evidence", "Mastery", "Library"):
            tabs.get_by_role("link", name=label, exact=True).tap()
            check_tabs(label)
        expect(page.locator(".iq-resume")).to_be_visible()
        bar.get_by_role("link", name="Reports", exact=True).tap()
        check_tabs("Today")
        print(engine, "created a first curriculum and checked every study tab and reader return", flush=True)
    assert requests == ["/api/auth/sign-up/email", "/api/auth/sign-out", "/api/auth/sign-in/email"]
    assert not errors, errors
    print(engine, "signed back in and reopened the edited report on mobile", flush=True)
    browser.close()
