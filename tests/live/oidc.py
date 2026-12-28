"""Exercise sign-in to a pre-provisioned account via a temporary localhost provider."""
import os, subprocess, re, uuid, json
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
env = Path(".env.local").read_text()
assert re.search(r"^CONVEX_DEPLOYMENT=anonymous:", env, re.M)
assert re.search(r"^NEXT_PUBLIC_CONVEX_URL=http://(127.0.0.1|localhost):", env, re.M)
assert not any(os.environ.get(k) for k in ("CONVEX_DEPLOY_KEY","CONVEX_DEPLOYMENT","CONVEX_SELF_HOSTED_URL","CONVEX_SELF_HOSTED_ADMIN_KEY"))
def convex(*args):
    return subprocess.run(["./node_modules/.bin/convex", *args], capture_output=True, text=True,
         env={**os.environ, "CONVEX_AGENT_MODE":"anonymous"}, check=True, timeout=45).stdout.strip()
def run(name, data):
    return json.loads(convex("run",name,json.dumps(data)))
settings = {"REPORTS_IDP_CLIENT_ID":"local-reports", "REPORTS_IDP_CLIENT_SECRET":"local-fixture-only",
            "REPORTS_IDP_ISSUER":"http://127.0.0.1:3226"}
assert not set(convex("env","list","--names-only").split()) & (set(settings)|{"ACCOUNT_IMPORT_PENDING","REPORTS_EMAIL_PROVIDER","LOOPS_API_KEY","SMTP2GO_API_KEY","POSTMARK_SERVER_TOKEN"})
assert convex("env","get","LOCAL_AUTH_MAILBOX") == "http://127.0.0.1:3225"
id = uuid.uuid4().hex
email = "fixture-"+id+"@example.test"
provider = subprocess.Popen(["node","tests/live/oidc.mjs"],env={**os.environ,"LOCAL_TEST_ADDRESS":email})
added = []
try:
    for name,value in {**settings,"ACCOUNT_IMPORT_PENDING":"1"}.items():
        convex("env","set",name,value)
        added.append(name)
    convex("env","remove","LOCAL_AUTH_MAILBOX")
    assert run("users:loginMethod",{}) == "provider"
    assert run("users:stageLegacyAccounts",{"accounts":[{"email":email,"clerkId":"user_"+id}]})["staged"]==1
    before = run("users:migrationStatus",{"cursor":None})
    assert run("users:provisionLegacyAccounts",{})["provisioned"]>=1
    after = run("users:migrationStatus",{"cursor":None})
    assert after["linked"] >= before["linked"]+1
    convex("env","remove","ACCOUNT_IMPORT_PENDING")
    added.remove("ACCOUNT_IMPORT_PENDING")
    print("Provisioned an isolated test user", flush=True)
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path="/usr/bin/chromium" if Path("/usr/bin/chromium").exists() else None)
        page=browser.new_page()
        page.set_default_timeout(24000)
        page.on("response",lambda r:print("Auth response",r.status,r.url.split("?")[0].split("/")[-1][:30],flush=True)
                if "/api/auth" in r.url or "127.0.0.1:3226" in r.url else None)
        page.goto("http://localhost:3000/agents")
        page.get_by_role("button",name="Continue to sign in").click()
        expect(page.get_by_label("Agent name")).to_be_visible()
        assert page.url=="http://localhost:3000/agents"
        print("Verified the signed OIDC callback, Better Auth session and return to the requested page",flush=True)
        browser.close()
finally:
    provider.terminate()
    provider.wait(timeout=15)
    if "LOCAL_AUTH_MAILBOX" not in convex("env","list","--names-only").split():
        convex("env","set","LOCAL_AUTH_MAILBOX","http://127.0.0.1:3225")
    assert run("users:loginMethod",{}) == "email"
    for key in added: convex("env","remove",key)
    print("Restored email sign-in", flush=True)
