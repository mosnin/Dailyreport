"""Browser + real Better Auth, Convex and MCP on a disposable localhost deployment.
No password, OTP or agent token is printed, passed on the command line or written to disk.
"""
import json
import os
import re
import subprocess
import threading
import uuid
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect

base = os.getenv("REPORTS_URL", "http://localhost:3000").rstrip("/")
assert urlsplit(base).hostname in ("127.0.0.1", "localhost")
env = Path(".env.local").read_text()
assert re.search(r"^CONVEX_DEPLOYMENT=anonymous:", env, re.M)
assert re.search(r"^NEXT_PUBLIC_CONVEX_URL=http://(127.0.0.1|localhost):", env, re.M)
learn = os.getenv("CHECK_LEARN") == "1"
if learn:
    assert re.search(r"^APPLIED_URL=http://(127.0.0.1|localhost):", env, re.M)
address = "local-" + uuid.uuid4().hex + "@example.test"
native = bool(re.search(r"^NEXT_PUBLIC_REPORTS_BACKEND=private$", env, re.M))
password = uuid.uuid4().hex
today = datetime.now(timezone.utc).date().isoformat()
mailbox = {}
screenshots = os.environ.get("SCREENSHOTS")

class Handler(BaseHTTPRequestHandler):
    def do_POST(self):
        message = json.loads(self.rfile.read(int(self.headers["content-length"])))
        assert message["to"] == [address]
        mailbox[address] = re.search(r"\b(\d{6})\b", message["text"])[1]
        self.send_response(200)
        self.end_headers()
    def log_message(self, *args):
        pass

def exercise(token, mode):
    proc = subprocess.run(["node", "tests/live/client.mjs"], capture_output=True, text=True, timeout=100,
        input=json.dumps(dict(url=base, token=token, date=today, mode=mode, learn=learn)))
    assert proc.returncode == 0, proc.stderr.replace(token, "[redacted]")[:1600]
    return json.loads(proc.stdout) if proc.stdout else None

server = None if native else HTTPServer(("127.0.0.1", 3225), Handler)
if server:
    threading.Thread(target=server.serve_forever, daemon=True).start()
try:
    with sync_playwright() as driver:
        options = {}
        engine = os.getenv("BROWSER", "chromium")
        if engine == "chromium" and Path("/usr/bin/chromium").exists():
            options["executable_path"] = "/usr/bin/chromium"
        browser = getattr(driver, engine).launch(**options)
        context = browser.new_context(viewport={"width": 1380, "height": 910}, timezone_id="UTC", reduced_motion="reduce")
        page = context.new_page()
        page.set_default_timeout(40000)
        errors = []
        if native:
            def check_request(request):
                parts = urlsplit(request.url)
                if "clerk" in (parts.hostname or "") or parts.hostname == "accounts.reports.quest" or any(
                        part in parts.path for part in ["/sign-in/social", "/email-otp", "/callback/reports"]):
                    errors.append("Unexpected external verification")
            context.on("request", check_request)
        page.on("pageerror", lambda e: errors.append((urlsplit(page.url).path, str(e)[:150])))
        if os.getenv("TRACE_AUTH"):
            page.on("requestfailed", lambda r: print("Cancelled", urlsplit(page.url).path, urlsplit(r.url).path, r.failure, flush=True)
                    if "/api/auth/" in r.url else None)
            page.on("response", lambda r: print("Auth", urlsplit(page.url).path, urlsplit(r.url).path, r.status, flush=True)
                    if "/api/auth/" in r.url else None)
        def click(name):
            page.get_by_role("button", name=name, exact=True).first.click()
        def visit(path):
            response = page.goto(base + path, wait_until="domcontentloaded")
            assert response.ok, (path, response.status)
        def capture(name):
            assert not page.locator(".agentToken").count()
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
            if screenshots:
                Path(screenshots).mkdir(parents=True, exist_ok=True)
                page.screenshot(path=Path(screenshots) / (engine + "-" + name + ".png"), caret="initial")
        def login(signup=False):
            page.get_by_label("Email address").fill(address)
            if native:
                expect(page.locator(".accountAccess a[href^='/explore']")).to_have_count(0)
                page.get_by_label("Password", exact=True).fill(password)
                route = "/api/auth/sign-up/email" if signup else "/api/auth/sign-in/email"
                with page.expect_response(lambda r: r.url == base + route) as action:
                    click("Create account" if signup else "Sign in")
                assert action.value.status == 200, ("Account request", action.value.status)
                assert 'location' not in action.value.headers
                return
            with page.expect_response(lambda r: r.url.endswith("/email-otp/send-verification-otp")) as sending:
                click("Send code")
            assert sending.value.ok, ("Code delivery", sending.value.status)
            page.get_by_label("Sign-in code").wait_for()
            page.get_by_label("Sign-in code").fill(mailbox.pop(address))
            click("Create account" if signup else "Sign in")
        def revoke():
            click("Revoke")
            page.get_by_role("dialog").get_by_role("button", name="Cancel").click()
            expect(page.get_by_role("dialog")).to_have_count(0)
            click("Revoke")
            click("Revoke token")
            expect(page.locator(".agentList")).to_contain_text("No tokens yet", timeout=30000)

        report = "/reports/daily?date=" + today
        for path in ["/api/agents", "/api/billing", "/api/checkout", "/api/realtime/session", "/api/integrations/sync", "/mcp"]:
            assert context.request.post(base + path).status == 401, path
        assert context.request.get(base + "/api/integrations/connect").status == 401
        assert context.request.get(base + "/mcp").status == 405
        visit(report)
        page.get_by_role("link", name="Sign up", exact=True).click()
        page.get_by_label("Name", exact=True).fill("Avery")
        login(signup=True)
        page.wait_for_url(base + report)
        page.locator('[data-report-id="1"] textarea').fill("Saved from the browser")
        page.locator('[data-report-id="7"] textarea').fill("Repeat the trial")
        click("Save report")
        expect(page.locator(".saveReceipt")).to_contain_text("Report saved", timeout=20000)
        print("Better Auth registration, dated return and browser save passed", flush=True)

        if native:
            visit("/settings")
            expect(page.get_by_text("Paused", exact=True)).to_be_visible()
            expect(page.get_by_text("Delivery paused.", exact=False)).to_be_visible()
            expect(page.locator("#plan")).not_to_contain_text("$12.99")
            page.get_by_text("Change password", exact=True).click()
            expect(page.locator(".passwordSettings")).to_contain_text("signs you out everywhere else")
            page.get_by_label("Current password", exact=True).fill(password)
            password = uuid.uuid4().hex
            page.get_by_label("New password", exact=True).fill(password)
            with page.expect_response(lambda r: r.url == base+"/api/auth/change-password") as changed:
                click("Save password")
            assert changed.value.status == 200
            expect(page.locator(".passwordSettings")).not_to_have_attribute("open", "")
            print("Password changed in Settings without email", flush=True)
            digest = page.get_by_role("switch", name="Email digest")
            expect(digest).to_be_checked()
            digest.click()
            expect(digest).not_to_be_checked()
            visit("/settings")
            expect(digest).not_to_be_checked()
            print("Paused delivery and saved email preference passed", flush=True)

        editor = context.new_page()
        editor.goto(base + report, wait_until="domcontentloaded")
        editor.locator('[data-report-id="7"] textarea').fill("My unsaved alternative")
        visit("/agents")
        unlinked = context.request.post(base + "/api/integrations/sync",
            data={"platform": "trello", "connectionId": "unlinked-test"})
        assert unlinked.status == 403
        # A previous tab may still have its original identity just after a switch.
        stale = {"Origin": base, "X-Reports-Account": "previous-local-account"}
        for path, code in [("agents", 401), ("checkout", 401), ("billing", 401), ("learning/workspace", 401), ("integrations/connect", 403), ("integrations/sync", 403)]:
            result = context.request.post(base + "/api/" + path, headers=stale, data={})
            assert result.status == code, (path, result.status)
        expect(page.locator(".agentValue code")).to_have_text(base + "/mcp")
        expect(page.get_by_role("button", name="Create token", exact=True)).to_be_disabled()
        page.get_by_label("Agent name").fill("Reports QA")
        for title in ["Daily reports", "Progress trackers", "Study log"]:
            page.get_by_role("combobox", name=title, exact=True).select_option("write")
        if learn:
            page.get_by_role("combobox", name="Applied IQ", exact=True).select_option("manage")
        expect(page.locator(".agentPreview")).to_contain_text("create targets")
        expect(page.locator(".agentPreview")).to_contain_text("add sessions")
        if learn:
            expect(page.locator(".agentPreview")).to_contain_text("edit curricula")
        capture("connections")
        page.set_viewport_size({"width": 360, "height": 820})
        capture("connections-phone")
        page.set_viewport_size({"width": 1380, "height": 910})
        click("Create token")
        page.locator(".agentToken h2, .agentPage [role=alert]").first.wait_for()
        if page.locator(".agentPage [role=alert]").count():
            raise AssertionError(page.locator(".agentPage [role=alert]").inner_text())
        expect(page.locator(".agentToken code")).to_have_count(0)
        click("Reveal token")
        token = page.locator(".agentToken code").inner_text()
        click("Hide token")
        expect(page.locator(".agentToken code")).to_have_count(0)
        assert re.fullmatch(r"rq_[\w-]{43}", token)
        click("Test connection")
        expect(page.locator(".agentToken [role=status]")).to_contain_text("Token verified.", timeout=30000)
        click("Done")
        assert token not in page.locator("body").inner_text()
        result = exercise(token, "write")
        print("MCP discovery, prompts and write tests passed with", result["tools"], "tools", flush=True)
        expect(editor.locator(".saveReceipt[role=alert]")).to_contain_text("changed in another session", timeout=20000)
        expect(editor.locator('[data-report-id="7"] textarea')).to_have_value("My unsaved alternative")
        expect(editor.get_by_role("button", name="Review changes above")).to_be_disabled()
        editor.get_by_role("button", name="Load latest report").click()
        expect(editor.get_by_role("button", name="Restore edits")).to_be_visible()
        editor.get_by_role("button", name="Discard edits").click()
        expect(editor.locator('[data-report-id="1"] textarea')).to_have_value("Updated by an agent")
        editor.close()
        print("Concurrent editor protected the local draft and loaded the agent revision", flush=True)
        visit(report)
        expect(page.locator('[data-report-id="1"] textarea')).to_have_value("Updated by an agent", timeout=20000)
        visit("/trackers/" + result["trackerId"])
        expect(page.locator("body")).to_contain_text("Model practice", timeout=20000)
        expect(page.get_by_text("75", exact=True).first).to_be_visible()
        expect(page.get_by_role("spinbutton").first).to_have_value("30")
        visit("/reports/education")
        expect(page.locator("body")).to_contain_text("Control systems", timeout=20000)
        if learn:
            visit("/learn")
            expect(page.locator(".university")).to_contain_text("Systems thinking", timeout=30000)
            capture("connected-curriculum")
            visit("/agents")
            page.get_by_role("link", name="Manage Applied IQ keys").click()
            page.wait_for_url(base + "/learn#agents")
            expect(page.get_by_role("link", name="Open agent connections")).to_have_attribute("href", "/agents", timeout=30000)
            expect(page.locator(".agents")).to_contain_text("Reports QA")
            capture("learning-connections")
        visit("/")
        expect(page.locator("#hero-title")).to_be_visible()
        expect(page.locator(".university, .reportsApp")).to_have_count(0)
        expect(page.locator("body")).not_to_contain_text("Model practice")
        page.get_by_role("link", name="Open workspace").click()
        page.wait_for_url(base + "/today")
        expect(page.locator(".reportsApp")).to_contain_text("Model practice", timeout=30000)
        if learn:
            expect(page.locator(".reportsApp")).to_contain_text("Systems thinking", timeout=30000)
            expect(page.get_by_text(re.compile(r"^1 of 1 objectives? mastered[.]$")).first).to_be_visible()
        capture("connected-today")
        print("Agent updates visible in the browser", flush=True)
        visit("/agents")
        revoke()
        exercise(token, "revoked")
        if learn:
            # The linked Applied IQ credential should be gone on its own service as well.
            workspace = context.request.get(base + "/api/learning/workspace")
            assert workspace.status == 200
            assert not any(item["label"].startswith("Reports QA") for item in workspace.json()["keys"])
            print("Linked curriculum grant removed from Applied IQ", flush=True)
        page.get_by_label("Agent name").fill("Review only")
        page.get_by_role("combobox", name="Daily reports", exact=True).select_option("read")
        click("Create token")
        click("Reveal token")
        reader = page.locator(".agentToken code").inner_text()
        exercise(reader, "read")
        print("Read-only HTTP and stdio clients saw the same report", flush=True)
        click("Done")
        revoke()
        exercise(reader, "revoked")
        click("Sign out")
        page.wait_for_url(base + "/")
        expect(page.locator("#hero-title")).to_be_visible()
        assert context.request.get(base + "/api/learning/summary").status == 401
        if learn:
            # A direct bookmark's fragment never reaches the server redirect.
            visit("/learn?layout=Radial#agents")
            login()
            page.wait_for_url(base + "/learn?layout=Radial#agents")
            expect(page.get_by_role("link", name="Open agent connections")).to_be_visible(timeout=30000)
            visit(report)
        else:
            visit(report)
            login()
        expect(page.locator('[data-report-id="1"] textarea')).to_have_value("Updated by an agent", timeout=20000)
        print("Read-only scope, revocation, sign-out and returning account passed", flush=True)
        assert not errors, errors
        browser.close()
finally:
    if server:
        server.shutdown()
        server.server_close()
