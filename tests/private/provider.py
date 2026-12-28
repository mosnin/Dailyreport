"""Verify a returning, migrated account with a localhost-only password fixture."""
import json, os, secrets, subprocess, tempfile
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

assert not os.environ.get("VERCEL")
assert "NEXT_PUBLIC_REPORTS_BACKEND=private" in Path(".env.local").read_text()
tag=secrets.token_hex(10)
email="fixture-"+tag+"@example.test"
subject="user_"+tag
password=secrets.token_hex(24)
base="http://localhost:3026"
source={
    "tables":{"users":[dict(_id="prioruser",_creationTime=1,clerkId=subject,email=email,name="Returning learner",onboardingComplete=True,createdAt=1)],
              "dailyReports":[dict(_id="priorreport",_creationTime=2,date="2025-12-01",submittedAt=3,userId="prioruser",
                             responses={"dayActivity":"My original exercise","tomorrowPlan":"Try again"})]},
    "provider":[{"id":subject,"primary_email_address_id":"mail","email_addresses":[
         {"id":"mail","email_address":email,"verification":{"status":"verified"}}]}],
}
with tempfile.TemporaryDirectory() as location:
    env={**os.environ,"SITE_URL":base,"REPORTS_LOCAL_DATA":location,"REPORTS_STORE_SECRET":secrets.token_hex(32),
          "BETTER_AUTH_SECRET":secrets.token_hex(40),"LOCAL_AUTH_MAILBOX":"","LOCAL_TEST_ADDRESS":email,
          "LOCAL_TEST_PASSWORD":password,"CLERK_SECRET_KEY":"local-fixture-only","NEXT_PUBLIC_REPORTS_BACKEND":"private",
          "BLOB_READ_WRITE_TOKEN":"","REPORTS_EMAIL_PROVIDER":"","LOOPS_API_KEY":"","SMTP2GO_API_KEY":"","POSTMARK_SERVER_TOKEN":"","OPENAI_API_KEY":""}
    def operator(mode):
        result=subprocess.run(["node","--import=tsx","scripts/private/import.ts",mode],input=json.dumps(source),text=True,env=env,capture_output=True,timeout=30)
        assert result.returncode==0 and "accounts: 1" in result.stdout
    operator("--initialize")
    site=subprocess.Popen(["node","--import=./tests/private/password-fixture.mjs","node_modules/next/dist/bin/next",
                           "start","--port","3026","--hostname","localhost"],env=env,stdout=subprocess.PIPE,text=True)
    try:
        for line in site.stdout:
            if "Ready in" in line: break
        with sync_playwright() as p:
            browser=p.chromium.launch(executable_path="/usr/bin/chromium" if Path("/usr/bin/chromium").exists() else None,
                                      args=["--disable-webgl"])
            for step in ("transfer","native"):
                context=browser.new_context(reduced_motion="reduce",viewport={"width":390,"height":844},has_touch=True,is_mobile=True)
                page=context.new_page()
                page.set_default_timeout(40000)
                unexpected=[]
                def guard(route):
                    url=route.request.url
                    if not url.startswith(base+"/") or "/email-otp" in url or "/sign-in/social" in url:
                        unexpected.append("Unexpected login destination")
                        route.abort()
                    else:
                        route.continue_()
                context.route("**/*",guard)
                requested=base+"/reports/daily?date=2025-12-01"
                page.goto(requested,wait_until="domcontentloaded")
                page.get_by_label("Email address").fill(email)
                page.get_by_label("Password",exact=True).fill(password)
                with page.expect_response(lambda res:res.url==base+"/api/auth/sign-in/email") as action:
                    page.get_by_role("button",name="Sign in",exact=True).tap()
                assert action.value.status==200,action.value.status
                page.wait_for_url(requested)
                expect(page.locator('[data-report-id="1"] textarea')).to_have_value("My original exercise",timeout=30000)
                assert (Path(location)/"checks").read_text()=="checked\n"
                assert not unexpected
                context.close()
                print(step,"restored original report without leaving Reports")
            browser.close()
        operator("--verify")
    finally:
        site.terminate()
        site.wait(timeout=20)
