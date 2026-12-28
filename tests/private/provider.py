"""Verify a returning, migrated account with a localhost-only OIDC fixture."""
import json, os, re, secrets, subprocess, tempfile
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

assert not os.environ.get("VERCEL")
assert "NEXT_PUBLIC_REPORTS_BACKEND=private" in Path(".env.local").read_text()
tag=secrets.token_hex(10)
email="fixture-"+tag+"@example.test"
subject="user_"+tag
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
          "PRIVATE_FIXTURE":"1","REPORTS_IDP_CLIENT_ID":"local-reports","REPORTS_IDP_CLIENT_SECRET":"local-fixture-only",
          "REPORTS_IDP_ISSUER":"http://127.0.0.1:3226","NEXT_PUBLIC_REPORTS_BACKEND":"private",
          "BLOB_READ_WRITE_TOKEN":"","REPORTS_EMAIL_PROVIDER":"","LOOPS_API_KEY":"","SMTP2GO_API_KEY":"","POSTMARK_SERVER_TOKEN":"","OPENAI_API_KEY":""}
    def operator(mode):
        result=subprocess.run(["node","--import=tsx","scripts/private/import.ts",mode],input=json.dumps(source),text=True,env=env,capture_output=True,timeout=30)
        assert result.returncode==0 and "accounts: 1" in result.stdout
    operator("--initialize")
    fixture=subprocess.Popen(["node","tests/live/oidc.mjs"],env=env,stdout=subprocess.PIPE,text=True)
    site=subprocess.Popen(["node","node_modules/next/dist/bin/next","start","--port","3026","--hostname","localhost"],env=env,stdout=subprocess.PIPE,text=True)
    try:
        assert "ready" in fixture.stdout.readline()
        for line in site.stdout:
            if "Ready in" in line:break
        with sync_playwright() as p:
            browser=p.chromium.launch(executable_path="/usr/bin/chromium" if Path("/usr/bin/chromium").exists() else None)
            page=browser.new_page(reduced_motion="reduce")
            page.set_default_timeout(20000)
            page.on("response",lambda response:print("Account step",response.status,response.url.split("?")[0].split("/")[-1][:27],flush=True) if "/api/auth" in response.url else None)
            requested=base+"/reports/daily?date=2025-12-01"
            page.goto(requested)
            page.get_by_role("button",name="Continue to sign in").click()
            page.wait_for_url(requested)
            expect(page.locator('[data-report-id="1"] textarea')).to_have_value("My original exercise")
            page.goto(base+"/")
            expect(page.locator("#hero-title")).to_be_visible()
            expect(page.locator(".reportsApp,.university")).to_have_count(0)
            browser.close()
            operator("--verify")
            print("Returning identity, original report, dated return and independent marketing home passed")
    finally:
        for proc in (site,fixture):
            proc.terminate()
            proc.wait(timeout=20)
