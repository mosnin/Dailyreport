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
        # Give a fresh browser process time to parse the unminified test bundle.
        page.set_default_navigation_timeout(30000)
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

    def hold_reply(name):
        # Pause the response after the backend has committed exactly one save.
        page.evaluate("""() => {
          const send = window.fetch;
          window.fetch = async (url, init) => {
            const response = await send(url, init);
            if (url === "/fixture" && JSON.parse(init.body).method === "mutation") {
              window.fetch = send;
              await new Promise(resolve => { window.releaseSave = resolve; });
            }
            return response;
          };
        }""")
        click(name)
        page.wait_for_function("typeof window.releaseSave === 'function'")
        expect(page.locator(".journal-actions [aria-busy=true]")).to_be_disabled()

    def edit_while_saving(name, field, newer):
        # An older write must not clear or confirm newer text.
        hold_reply(name)
        field.fill(newer)
        page.evaluate("() => { window.releaseSave(); delete window.releaseSave; }")
        expect(page.get_by_role("button", name=name, exact=True)).to_be_enabled()
        expect(field).to_have_value(newer)
        expect(page.locator(".journal-actions [data-saved=true]")).to_have_count(0)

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
    expect(page.get_by_role("alert")).to_contain_text("couldn’t confirm the save")
    expect(custom()).to_have_value("The loop oscillated")
    page.unroute("**/fixture")
    click("Save report")
    saved()
    response(7).fill("Inspect transient behavior")
    edit_while_saving("Update report", response(7), "Compare the phase margin")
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
    expect(page.get_by_text("excerpts from up to seven recent reports",exact=False)).to_be_visible()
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
    # Leave without receiving the acknowledgement. Reopening the report
    # should show the committed text and skip a redundant restore prompt.
    response(1).fill("Recovered after leaving the page")
    hold_reply("Update report")
    assert page.evaluate("Object.keys(sessionStorage).some(x=>x.includes('dailyreport-draft-'))")
    page.reload()
    expect(response(1)).to_have_value("Recovered after leaving the page")
    expect(custom()).to_have_value("The loop oscillated")
    expect(page.get_by_role("region", name="Unsaved edits")).to_have_count(0)
    page.wait_for_function("!Object.keys(sessionStorage).some(x=>x.includes('dailyreport-draft-'))")
    print("Custom answers, interrupted saves, draft recovery, retry and independent AI failure passed")
    page.get_by_label("Previous day").click()
    expect(response(1)).to_have_value("")
    yesterday = page.get_by_label("Report date").input_value()
    expect(response(1)).to_have_accessible_name("How did you spend the day?")
    expect(response(7)).to_have_accessible_name("What did you plan for the next day?")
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
    page.get_by_role("link", name="Next day", exact=True).click()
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
    expect(page.locator(".rq-tabs [aria-current]")).to_have_text("Report")
    click("Open navigation")
    expect(page.locator(".rq-main")).to_have_attribute("inert", "")
    drawer = page.get_by_role("navigation", name="Reports navigation", exact=True)
    drawer.get_by_role("link", name="Calendar", exact=True).click()
    expect(page.locator(".rq-tabs [aria-current]")).to_have_text("Calendar")
    expect(page.locator(".rq-main")).not_to_have_attribute("inert", "")
    day = page.locator(f'button[data-date="{today}"][aria-label$=" · submitted"]')
    expect(day).to_have_attribute("aria-pressed", "true")
    day.click()
    expect(day).to_have_attribute("aria-pressed", "true")
    expect(page.get_by_text("The loop oscillated", exact=True)).to_be_visible()
    click("Edit")
    response(1).fill("Edited via calendar")
    click("Update report")
    expect(page.locator(".rq-receipt[role=status]")).to_contain_text("Report saved", timeout=20000)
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
    current = page.get_by_label("What stands out from this week?", exact=True)
    future = page.get_by_label("What will you work on next week?", exact=True)
    current.fill("Investigated nonlinear feedback")
    future.fill("Test another model")
    click("Save review")
    expect(page.locator(".journal-actions [data-saved=true]")).to_be_disabled()
    page.reload()
    expect(current).to_have_value("Investigated nonlinear feedback")
    future.fill("Choose another test series")
    edit_while_saving("Update review", future, "Gather a second data set")
    page.reload()
    click("Restore edits")
    expect(future).to_have_value("Gather a second data set")
    click("Update review")
    expect(page.locator(".journal-actions [role=status]")).to_have_text("Review saved")
    page.get_by_label("Previous week",exact=True).click()
    expect(page.get_by_label("What stood out that week?", exact=True)).to_have_value("")
    expect(page.get_by_label("What did you plan for the following week?", exact=True)).to_have_value("")
    capture("weeklyMobile")
    page.get_by_label("Next week",exact=True).click()
    expect(future).to_have_value("Gather a second data set")
    print("Weekly save, edit, navigation, reload and isolation passed")
    page.goto(base + "/reports/education")
    skill, minutes = page.locator("[name=skill]"), page.locator("[name=minutes]")
    study = page.locator("[name=what]")
    skill.fill("Research design")
    minutes.fill("25")
    study.fill("Use a control group to isolate the effect.")
    page.locator("form summary").first.click()
    page.locator("#self-rating").press("ArrowRight")
    expect(page.get_by_role("button", name="Clear 5%")).to_be_visible()

    def drop_committed_reply(route):
        if route.request.post_data_json["name"] == "education:log":
            assert route.fetch().ok
            route.abort()
        else:
            route.continue_()

    page.route("**/fixture", drop_committed_reply)
    click("Save session")
    expect(page.locator("form [role=alert]")).to_contain_text("couldn’t confirm")
    expect(page.locator(".rq-receipt")).to_have_count(0)
    page.unroute("**/fixture")
    page.reload()
    expect(skill).to_have_value("Research design")
    expect(minutes).to_have_value("25")
    expect(study).to_have_value("Use a control group to isolate the effect.")
    click("Save session")
    expect(page.locator(".rq-receipt")).to_contain_text("Session saved")
    expect(study).to_have_value("")
    page.locator(".rq-receipt a").click()
    expect(page.locator(".rq-study-entry").first).to_contain_text("Use a control group")
    expect(page.locator("[name=skill]")).to_have_value("")
    capture("studyLog")
    print("Study draft, lost response, safe retry and saved session link passed")
    browser.close()
    assert not errors, errors
