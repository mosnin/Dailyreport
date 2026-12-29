"""Browser portion of signed.test.js, always pointed at the isolated local runtime."""
import os
import sys
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

base = sys.argv[1]
assert base.startswith("http://127.0.0.1:")
daily = base + "/reports/daily"
errors = []
with sync_playwright() as p:
    engine = os.environ.get("BROWSER", "chromium")
    options = {}
    if engine == "chromium" and Path("/usr/bin/chromium").exists():
        options["executable_path"] = "/usr/bin/chromium"
    browser = getattr(p, engine).launch(**options)

    def enter(width):
        ctx = browser.new_context(
            viewport={"width": width, "height": 830}, has_touch=width < 680, reduced_motion="reduce"
        )
        page = ctx.new_page()
        page.set_default_timeout(7500)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(daily)
        return page

    def click(name):
        page.get_by_role("button", name=name, exact=True).click()

    def response(section):
        return page.locator(f'[data-report-id="{section}"] textarea')

    def custom():
        return page.locator("[data-report-id]").filter(has_text="What was the surprise?").locator("textarea")

    def capture(name):
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"), name
        if os.environ.get("QA_DIR"):
            page.screenshot(path=Path(os.environ["QA_DIR"]) / (name + ".png"))

    def saved():
        expect(page.locator(".saveReceipt [role=status]")).to_contain_text("Report saved")
        expect(page.locator(".journal-actions [data-saved=true]")).to_be_disabled()

    page = enter(1350)
    expect(response(1)).to_be_visible()
    today = page.get_by_label("Report date").input_value()
    capture("journal")
    click("Customize questions")
    capture("questionSettings")
    click("Essentials")
    page.get_by_label("New report question").fill("What was the surprise?")
    click("Apply questions")
    response(1).fill("Simulated a new feedback loop")
    custom().fill("The loop oscillated")
    response(7).fill("Test new parameters")
    page.reload()
    expect(response(1)).to_have_value("Simulated a new feedback loop")
    expect(custom()).to_have_value("The loop oscillated")
    expect(page.locator("[data-report-id]")).to_have_count(3)

    def fail_once(route):
        if route.request.post_data_json["name"] == "reports:submitDaily":
            route.fulfill(status=503, body="temporary outage")
        else:
            route.continue_()

    page.route("**/fixture", fail_once)
    click("Save report")
    expect(page.get_by_role("alert")).to_contain_text("Could not save")
    expect(custom()).to_have_value("The loop oscillated")
    page.unroute("**/fixture")
    click("Save report")
    saved()
    response(7).fill("Compare the phase margin")
    page.reload()
    click("Restore edits")
    expect(response(7)).to_have_value("Compare the phase margin")
    page.evaluate("window.reviewCalls = 0; window.addEventListener('review-request', () => window.reviewCalls++)")
    click("Update report")
    saved()
    review = page.get_by_text("Reflection and goals", exact=True)
    expect(review).to_be_visible()
    assert page.evaluate("window.reviewCalls") == 0
    review.click()
    assert page.evaluate("window.reviewCalls") == 0
    click("Review with AI")
    expect(page.get_by_text("Review the observed delay.")).to_be_visible()
    assert page.evaluate("window.reviewCalls") == 2
    review.click()
    review.click()
    expect(page.get_by_text("Review the observed delay.")).to_be_visible()
    assert page.evaluate("window.reviewCalls") == 2
    assert not page.evaluate("Object.keys(localStorage).some(x=>x.includes('dailyreport-draft-'))")
    capture("receipt")
    assert not page.evaluate("Object.keys(sessionStorage).some(x=>x.includes('dailyreport-draft-'))")
    response(7).fill("A change to discard")
    page.reload()
    click("Discard edits")
    expect(response(7)).to_have_value("Compare the phase margin")
    print("Custom answers, draft reload, retry, save, edit and independent AI failure passed")
    page.get_by_label("Previous day").click()
    expect(response(1)).to_have_value("")
    yesterday = page.get_by_label("Report date").input_value()
    assert yesterday < today
    click("One at a time")
    response(1).fill("Yesterday only")
    click("Next")
    click("Next")
    # Typing immediately after advancing must survive the next paint.
    response(7).fill("Build a model")
    page.evaluate("new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))")
    expect(response(7)).to_be_focused()
    expect(response(7)).to_have_value("Build a model")
    click("Save report")
    saved()
    page.get_by_label("Next day").click()
    click("Full report")
    expect(response(7)).to_have_value("Compare the phase margin")
    page.context.close()

    page = enter(375)
    expect(custom()).to_have_value("The loop oscillated")
    expect(response(7)).to_have_value("Compare the phase margin")
    capture("journalMobile")
    click("Customize questions")
    expect(page.get_by_role("button", name="Essentials")).to_be_visible()
    capture("mobileQuestions")
    click("Close")
    click("Open navigation")
    page.get_by_role("link", name="Calendar", exact=True).click()
    day = page.locator(f'button[data-date="{today}"][aria-label$=" · submitted"]')
    expect(day).to_have_attribute("aria-pressed", "true")
    day.click()
    expect(day).to_have_attribute("aria-pressed", "true")
    expect(page.get_by_text("The loop oscillated", exact=True)).to_be_visible()
    click("Edit")
    response(1).fill("Edited via calendar")
    click("Update report")
    expect(page.get_by_text("Edited via calendar", exact=True)).to_be_visible()
    capture("calendarMobile")
    page.goto(base + "/today")
    expect(page.get_by_role("link", name="Review today")).to_be_visible()
    capture("todayMobile")
    page.get_by_role("link", name="Review today").click()
    expect(response(1)).to_have_value("Edited via calendar")
    expect(custom()).to_have_value("The loop oscillated")
    page.get_by_label("Previous day").click()
    expect(response(1)).to_have_value("Yesterday only")
    page.set_viewport_size({"width":320,"height":710})
    capture("smallerMobile")
    print("Independent sessions, mobile calendar edits, Today, navigation and history passed")
    page.goto(base + "/reports/weekly")
    current = page.get_by_placeholder("What defined this week?",exact=False)
    future = page.get_by_placeholder("What does next week",exact=False)
    current.fill("Investigated nonlinear feedback")
    future.fill("Test another model")
    click("Save review")
    expect(page.locator(".journal-actions [data-saved=true]")).to_be_disabled()
    page.reload()
    expect(current).to_have_value("Investigated nonlinear feedback")
    future.fill("Gather a second data set")
    page.reload()
    click("Restore edits")
    expect(future).to_have_value("Gather a second data set")
    click("Update review")
    expect(page.locator(".journal-actions [role=status]")).to_have_text("Review saved")
    page.get_by_label("Previous week",exact=True).click()
    expect(current).to_have_value("")
    capture("weeklyMobile")
    page.get_by_label("Next week",exact=True).click()
    expect(future).to_have_value("Gather a second data set")
    print("Weekly save, edit, navigation, reload and isolation passed")
    browser.close()
    assert not errors, errors
