"""Public desktop and phone regression tests. No registration or server-side writes."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

origin = os.getenv("REPORTS_URL","http://localhost:3120").rstrip("/")
artifacts = os.environ.get("SCREENSHOTS")

with sync_playwright() as p:
    engine=os.environ.get("BROWSER","chromium")
    opts={}
    if engine=="chromium":
        if Path("/usr/bin/chromium").exists():
            opts["executable_path"]=os.getenv("CHROMIUM","/usr/bin/chromium")
        opts["args"]=["--enable-unsafe-swiftshader","--disable-dev-shm-usage"]
    browser=getattr(p,engine).launch(**opts)
    context=browser.new_context(viewport={"width":1430,"height":920},reduced_motion="reduce",ignore_https_errors=True)
    page=context.new_page()
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)[:180]))
    page.set_default_timeout(18000)
    def shot(name):
        if artifacts:
            Path(artifacts).mkdir(parents=True,exist_ok=True)
            page.wait_for_timeout(250)
            page.screenshot(caret="initial",path=str(Path(artifacts)/(engine+"-"+name+".png")))
    def click(name,parent=None):
        (parent or page).get_by_role("button",name=name,exact=True).first.click()
    def visit(path):
        response=page.goto(origin+path,wait_until="domcontentloaded",timeout=90000)
        assert response.ok, (path,response.status)
    def fits():
        assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth + 1'),"page width exceeds viewport"
    def link(name):
        return page.get_by_role("link",name=name,exact=True).first
    def reset():
        click("Customize workspace")
        click("Reset")
        click("Save layout")
    def selected(t):
        expect(page.locator(".q-selected h2")).to_have_text(t)
    def choose_item(name):
        page.locator(".quest-list").get_by_text(name,exact=True).last.click()
    # Reproduce the interval on a slow phone before the editor has loaded.
    # Native controls must not accept changes that hydration would erase.
    initial=browser.new_page(java_script_enabled=False,ignore_https_errors=True,viewport={"width":390,"height":844})
    try:
        initial.goto(origin+"/explore/report",wait_until="domcontentloaded",timeout=60000)
        expect(initial.locator('[data-report-id="1"] textarea')).to_be_disabled()
        expect(initial.get_by_role("button",name="Preview report")).to_be_disabled()
        expect(initial.locator("#builder").get_by_label("Tracker name")).to_be_disabled()
    finally:
        initial.close()
    visit("/")
    expect(page.locator("#hero-title")).to_contain_text("Keep a daily report.")
    expect(page.locator("canvas[data-renderer]")).to_have_count(0)
    try:
        expect(link("Start a daily report")).to_have_attribute("href","/sign-up?redirect_url=%2Freports%2Fdaily")
        expect(link("Agent connections")).to_have_attribute("href","/agents")
        for width in (1440,1024,768,390,320):
            page.set_viewport_size({"width":width,"height":900})
            fits()
            if width in (1440,390): shot("welcome-"+str(width))
        page.set_viewport_size({"width":1430,"height":920})
        visit("/explore")
        print("OK marketing and explicit sample navigation",flush=True)
        canvas=page.locator("canvas[data-renderer]").first
        canvas.wait_for(timeout=60000)
        expect(canvas).to_have_attribute("data-layout","Clusters")
        expect(canvas).to_have_attribute("data-finish","Flat")
        expect(link("Daily report")).to_have_attribute("href","/reports/daily")
        click("Graph layouts")
        expect(page.locator(".layoutList button")).to_have_count(8)
        click("Matrix")
        expect(canvas).to_have_attribute("data-layout","Matrix")
        click("Workspace menu")
        expect(link("Today")).to_have_attribute("href","/today")
        expect(link("Trackers")).to_have_attribute("href","/trackers")
        expect(link("Calendar")).to_have_attribute("href","/calendar")
        link("Sample report").click()
        editor=page.locator(".reflection-editor")
        editor.wait_for(timeout=40000)
        expect(editor.locator('[data-report-id="1"] textarea')).to_be_editable()
        expect(page.locator("#example-report")).to_contain_text("Edits reset on refresh.")
        expect(link("Sign in")).to_have_attribute("href","/sign-in?redirect_url=%2Freports%2Fdaily")
        expect(editor.locator("[data-report-id]:visible")).to_have_count(7)
        assert page.locator(".reportsApp").evaluate("el=>getComputedStyle(el).backgroundColor")=="rgb(0, 0, 0)"
        fits()
        shot("editor")
        dialog=page.get_by_role("dialog")
        editor.locator('[data-report-id="1"] textarea').fill("Checked a prediction.")
        click("Customize questions")
        click("Essentials")
        dialog.get_by_label("New report question").fill("How did I test my assumptions?")
        click("Add",dialog)
        click("Apply questions")
        click("One at a time")
        editor=page.locator(".reflection-editor")
        expect(editor.locator("[data-report-id]:visible")).to_have_count(1)
        click("Next",editor)
        editor.locator("textarea:visible").fill("Used an unfamiliar example.")
        shot("reflection")
        click("Next",editor)
        click("Preview report",editor)
        expect(page.locator("#example-report")).to_contain_text("Used an unfamiliar example.")
        print("OK focus mode and original question",flush=True)

        expect(page.locator("#example-report")).to_contain_text("Checked a prediction.")
        click("Try the report editor")
        expect(editor.locator('[data-report-id="1"] textarea')).to_have_value("Checked a prediction.")
        click("Cancel")
        selected("Daily report")
        expect(page.locator(".quest-list button")).to_have_count(7)
        choose_item("Economics")
        selected("Economics")
        expect(page.locator(".q-selected")).to_contain_text("14 of 18 objectives mastered")
        page.get_by_label("Filter workspace").select_option(label="Trackers")
        expect(page.locator(".quest-list button")).to_have_count(3)
        choose_item("Deep work")
        selected("Deep work")
        click("Graph")
        expect(page.locator(".map-plot canvas")).to_have_attribute("data-nodes","24")
        expect(page.locator(".map-plot canvas")).to_have_attribute("data-finish","Flat")
        page.locator(".q-map-card").scroll_into_view_if_needed()
        shot("today-graph")
        click("List")
        click("Customize workspace")
        shot("customize")
        dialog.get_by_label("Default view").select_option(label="List")
        dialog.get_by_label("Start with").select_option(label="Economics")
        dialog.get_by_label("Practice",exact=True).uncheck()
        dialog.get_by_label("Compact rows").check()
        dialog.get_by_label("Show brief and insights").uncheck()
        click("Move Curriculum up",dialog)
        dialog.locator(".q-items summary").click()
        dialog.get_by_label("Movement Tracker").uncheck()
        dialog.get_by_label("Reduce interface motion").check()
        click("Save layout",dialog)
        selected("Economics")
        expect(page.locator(".quest-list button")).to_have_count(5)
        expect(page.locator(".q-insights")).to_be_hidden()
        expect(page.locator(".q-practice")).to_be_hidden()
        expect(page.locator(".q-stats")).to_contain_text("2 / 3")
        expect(page.locator(".q-tracker")).to_have_count(3)
        page.reload(wait_until="domcontentloaded")
        expect(page.locator(".quest-list button")).to_have_count(5)
        selected("Economics")
        assert page.evaluate("localStorage.getItem('reports-quest:still-background')")=="1"
        reset()
        expect(page.locator(".quest-list button")).to_have_count(7)
        print("OK graph, list, saved filters, motion, reset and independent totals",flush=True)

        link("Builder").click()
        page.locator("#builder details>summary").first.click()
        builder=page.locator(".tracker-edit")
        builder.get_by_label("Tracker name").fill("Independent study")
        click("Add field",builder)
        new=builder.locator("fieldset").last
        new.get_by_label("Label").fill("Research notes")
        new.get_by_label("Type").select_option("text")
        builder.locator(".try-tracker summary").click()
        builder.locator(".try-tracker input[type=number]").first.fill("8")
        expect(builder.locator(".try-tracker strong")).to_have_text("100%")
        new.get_by_label("Type").select_option("scale")
        new.get_by_label("Maximum").fill("0")
        expect(builder.get_by_role("status")).to_contain_text("whole numbers")
        new.get_by_label("Maximum").fill("5")
        expect(builder.get_by_role("status")).to_have_count(0)
        click("Move field 6 up",builder)
        click("Plan tomorrow")
        choose_item("Rituals")
        expect(page.locator(".q-selected")).to_contain_text("3 / 3")
        print("OK tracker builder, scoring, validation, field order and rituals",flush=True)
        for width in (1024,768,390,320):
            page.set_viewport_size({"width":width,"height":844})
            page.evaluate("window.scrollTo(0,0)")
            fits()
            if width==390:
                shot("report-phone")
                click("Customize workspace")
                expect(dialog).to_be_visible()
                shot("layout-phone")
                click("Close",dialog)
                click("Graph")
                expect(page.locator(".map-plot canvas")).to_be_visible()
                click("List")
                choose_item("Economics")
                selected("Economics")
                expect(page.locator(".q-selected .q-link")).to_be_in_viewport()
                expect(page.locator(".q-mobile-current")).to_have_count(0)
            fits()
        link("Knowledge graph").click()
        expect(canvas).to_have_attribute("data-nodes","573",timeout=30000)
        expect(page.locator("aside")).to_have_count(0, timeout=10000)
        fits()
        print("OK narrow screens and return to the curriculum",flush=True)
        assert not errors,errors
    except Exception:
        shot("failure")
        raise
    finally:
        browser.close()
