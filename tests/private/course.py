"""Practice, assessment and review against disposable Reports and Applied IQ servers."""
from pathlib import Path
import os
import re
import secrets
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

origin = os.environ["REPORTS_URL"].rstrip("/")
url = urlsplit(origin)
assert url.scheme == "http" and url.hostname in ("127.0.0.1", "localhost") and not url.path
env = Path(".env.local").read_text()
assert "NEXT_PUBLIC_REPORTS_BACKEND=private" in env and not os.environ.get("VERCEL")
assert re.search(r"^APPLIED_URL=http://(127.0.0.1|localhost):", env, re.M)
engine = os.getenv("BROWSER", "chromium")
shots = os.environ.get("SCREENSHOTS")

with sync_playwright() as driver:
    args = {}
    if engine == "chromium" and Path("/usr/bin/chromium").exists():
        args["executable_path"] = "/usr/bin/chromium"
    browser = getattr(driver, engine).launch(**args)
    page = browser.new_page(viewport={"width": 390, "height": 844}, is_mobile=True,
                            has_touch=True, reduced_motion="reduce", timezone_id="UTC")
    page.set_default_timeout(45000)
    expect.set_options(timeout=30000)
    errors = []
    page.on("pageerror", lambda error: errors.append(error.name))

    def tap(name, scope=None):
        (scope or page).get_by_role("button", name=name, exact=True).first.tap()

    def capture(name):
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")
        if shots:
            Path(shots).mkdir(parents=True, exist_ok=True)
            page.screenshot(path=Path(shots) / (engine + "-" + name + ".png"))

    # Kumo uses non-modal dialogs for toasts, including "Assessment recorded".
    dialog = page.get_by_role("dialog").and_(page.locator(".iq-panel"))

    search = page.get_by_placeholder("Search your workspace")

    def save(label):
        with page.expect_response(lambda r: r.url.endswith("/api/learning/workspace")
                                  and r.request.method == "POST") as pending:
            tap(label, dialog)
        assert pending.value.ok, (label, pending.value.status)
        expect(dialog).to_have_count(0)

    page.goto(origin + "/sign-up?redirect_url=%2Flearn", wait_until="domcontentloaded")
    page.get_by_label("Name", exact=True).fill("River")
    page.get_by_label("Email address", exact=True).fill(secrets.token_hex(14) + "@example.test")
    page.get_by_label("Password", exact=True).fill(secrets.token_hex(24))
    page.locator(".accountCard button[type=submit]").tap()
    expect(page.locator(".iq-first")).to_be_visible()
    tap("New curriculum")
    dialog.locator("select").first.select_option(label="Systems thinking")
    save("Create curriculum")
    page.locator(".iq-reader .iq-resume").tap()
    title = page.locator(".iq-page h1")
    expect(title).to_have_text("Explain mass balance")
    prompt = page.locator(".iq-prompt")
    answer = prompt.locator("textarea")
    worked = page.locator(".iq-check")
    criteria = page.locator(".iq-standard")
    expect(worked).to_have_count(0)
    criteria.locator("summary").tap()
    expect(criteria).to_contain_text("liters per minute")
    criteria.locator("summary").tap()
    capture("first-case")

    def score(guided, transfer):
        tap("Score this answer")
        form = page.locator(".iq-assess")
        expect(form.locator("[name=task]")).to_have_value(prompt.locator("p").first.inner_text())
        page.keyboard.press("Control+k")
        expect(search).to_have_count(0)
        support = form.locator("[name=support]")
        if guided:
            expect(support).to_have_value("Guided")
            expect(support.locator("option[value=Independent]")).to_have_count(0)
        else:
            support.select_option("Independent")
        for name in ("mechanism", "reasoning", "application", "limits"):
            form.locator("[name=" + name + "]").select_option("3")
        form.locator("[name=feedback]").fill("Check the gauge against a second measurement.")
        form.locator("[name=transfer]").select_option(transfer)
        expect(form.locator(".iq-score-preview")).to_contain_text(
            "Guided practice" if guided else "Independent pass")
        save("Save attempt")
        expect(page.locator(".iq-attempt").first).to_be_visible()
        expect(answer).to_have_count(0)

    tap("Try it")
    original = "The net inflow is 3 L/min, so I expect 72 L if the tank has enough space."
    answer.fill(original)
    page.reload(wait_until="domcontentloaded")
    expect(answer).to_have_value(original)
    tap("Compare reasoning")
    expect(worked).to_contain_text("72 L")
    answer.fill(original + " Revised.")
    expect(page.locator(".iq-ready")).to_contain_text("guided practice")
    score(True, "no")
    page.keyboard.press("Control+k")
    expect(search).to_be_visible()
    page.keyboard.press("Escape")
    expect(search).to_have_count(0)
    expect(page.locator(".iq-attempt")).to_contain_text("Guided practice")
    tap("Try it")
    answer.fill("I count 60 + (8 − 5) × 4 = 72 liters, assuming both rates stay fixed.")
    score(False, "no")
    expect(page.locator(".iq-transfer")).to_contain_text("Apply it to a new case")
    assert page.locator(".iq-transfer").evaluate("el => !['fixed', 'absolute'].includes(getComputedStyle(el).position)")
    capture("next-case")
    expect(page.locator(".iq-attempt")).to_have_count(2)
    print(engine, "guided revision and independent attempt saved separately", flush=True)

    # Both answers share the same topic and prompt. An older row must open
    # that exact attempt even when a more recent one is also awaiting review.
    return_to_page = page.url
    page.locator(".rq-tabs").get_by_role("link", name="Evidence", exact=True).tap()
    ledger = page.locator(".ledger")
    expect(ledger.locator(".attempt")).to_have_count(2)
    filter_by = ledger.get_by_label("Search evidence")
    filter_by.fill("does not match any of the answers")
    expect(ledger.locator(".attempt")).to_have_count(0)
    tap("Clear filters", ledger)
    tap("Passed", ledger)
    expect(ledger.locator(".attempt")).to_have_count(1)
    expect(ledger.locator(".attempt")).to_contain_text("72 liters")
    tap("Practice", ledger)
    expect(ledger.locator(".attempt")).to_have_count(1)
    expect(ledger.locator(".attempt")).to_contain_text("Guided practice")
    tap("Pending", ledger)
    expect(ledger.locator(".attempt")).to_have_count(2)
    filter_by.fill("revised.")
    expect(ledger.locator(".attempt")).to_have_count(1)
    topic = ledger.get_by_role("heading", level=3, name="Explain mass balance")
    expect(topic).to_be_visible()
    ledger.locator(".attempt summary").tap()
    expect(ledger.locator(".attempt blockquote")).to_contain_text("Revised.")
    capture("evidence")
    topic.get_by_role("button").tap()
    selected = page.locator(".inspector .attempt[open]")
    expect(selected).to_contain_text("Revised.")
    tap("Review this attempt")
    expect(dialog.locator("blockquote")).to_contain_text("Revised.")
    expect(dialog.get_by_label("Attempt", exact=True)).to_have_js_property("selectedIndex", 1)
    page.keyboard.press("Escape")
    expect(dialog).to_have_count(0)
    tap("Close details")
    expect(filter_by).to_have_value("revised.")
    tap("Signed record", ledger)
    expect(ledger.locator(".iq-evidence-record h2")).to_be_focused()
    page.goto(return_to_page, wait_until="domcontentloaded")
    expect(title).to_have_text("Explain mass balance")
    print(engine, "evidence filters and review open the exact older attempt", flush=True)

    tap("Review evidence")
    choice = dialog.locator("[name=decision]")
    comment = dialog.locator("[name=comment]")
    expect(choice).to_have_value("")
    choice.select_option("accept")
    comment.fill("Both rates and a testable assumption appear in the answer.")
    attempts = dialog.get_by_label("Attempt", exact=True)
    attempts.select_option(index=1)
    expect(choice).to_have_value("")
    expect(comment).to_have_value("")
    choice.select_option("reject")
    comment.fill("This was a comparison exercise.")
    expect(dialog).to_contain_text("no longer counts")
    attempts.select_option(index=0)
    expect(choice).to_have_value("accept")
    expect(comment).to_have_value(re.compile("testable assumption"))
    save("Accept attempt")
    page.reload(wait_until="domcontentloaded")
    expect(page.locator(".iq-attempt")).to_have_count(2)
    page.locator(".iq-attempt summary").first.tap()
    expect(page.locator(".iq-attempt").first).to_contain_text("Accepted")
    expect(page.locator(".iq-attempt").first).to_contain_text("testable assumption")
    print(engine, "review decisions and explanations stay with the selected attempt", flush=True)

    page.locator(".iq-reading-steps button").last.tap()
    expect(title).to_have_text("Model mass balance")
    expect(prompt).to_contain_text("420,000")
    expect(prompt).not_to_contain_text("60 L")
    tap("Try it")
    answer.fill("The gauge is 9,000 cubic meters below my estimate of 489,000.")
    page.reload(wait_until="domcontentloaded")
    expect(answer).to_have_value(re.compile("9,000"))
    expect(prompt).to_contain_text("420,000")
    expect(worked).to_have_count(0)
    tap("Compare reasoning")
    expect(worked).to_contain_text("−9,000")
    worked.scroll_into_view_if_needed()
    capture("second-case")
    page.locator(".iq-reading-steps button").last.tap()
    expect(title).to_have_text("Stress-test mass balance")
    expect(prompt).to_contain_text("68 L")
    expect(worked).to_have_count(0)
    tap("Try it")
    answer.fill("Weigh the water to separate lost volume from a measurement error.")
    tap("Compare reasoning")
    expect(worked).to_contain_text("72 L")
    expect(worked).to_contain_text("68 L")
    expect(worked).to_contain_text("What changes")
    capture("changed-conditions")
    assert not errors, errors
    browser.close()
    print(engine, "new case and changed conditions retain distinct prompts and solutions", flush=True)
