"""Run only on a disposable production build using the localhost private store."""
import json
import os
import secrets
import sys
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import expect, sync_playwright

origin = os.environ["REPORTS_URL"].rstrip("/")
url = urlsplit(origin)
assert url.scheme == "http" and url.hostname in ("127.0.0.1", "localhost") and not url.path
assert "NEXT_PUBLIC_REPORTS_BACKEND=private" in Path(".env.local").read_text()
assert not os.environ.get("VERCEL")
engine = os.getenv("BROWSER", "chromium")
screens = os.getenv("SCREENSHOTS")
email = "launch-" + secrets.token_hex(12) + "@example.test"
password = secrets.token_hex(26)
errors = []

# Observe actual buffers synthesized by the React Bits OfflineAudioContext.
# A suspended device deliberately rejects automatic playback until a gesture.
probe = """
(() => {
  window.cues = [];
  window.created = 0;
  window.released = 0;
  window.denials = 0;
  const audio = window.AudioContext || window.webkitAudioContext;
  if (!audio) return;
  window.AudioContext = new Proxy(audio, {
    construct(target,args){
      const context = Reflect.construct(target, args);
      window.created++;
      const make = context.createBufferSource.bind(context);
      const close = context.close.bind(context);
      context.close = () => { window.released++; return close() };
      context.createBufferSource = () => {
        const node = make();
        const play = node.start.bind(node);
        node.start = (...args) => {
          let peak = 0;
          const data = node.buffer.getChannelData(0);
          for(let i = 0; i < data.length; i+=9) peak = Math.max(peak, Math.abs(data[i]));
          const info = {duration: node.buffer.duration, peak, detune:node.detune.value};
          console.log("CUE " + JSON.stringify(info));
          window.cues.push(info);
          return play(...args);
        };
        return node;
      };
      if (window.lockAudio) {
        const resume = context.resume.bind(context);
        Object.defineProperty(context, 'state', {configurable:true, get:()=>'suspended'});
        context.resume = () => {
          if (!window.gesture) {
            window.denials++;
            return Promise.reject(new DOMException('Autoplay', 'NotAllowedError'));
          }
          delete context.state;
          return resume();
        }
      }
      return context;
    }
  });
  addEventListener("pointerup", () => window.gesture = true, true);
  addEventListener("touchend", () => window.gesture = true, true);
  addEventListener("keydown", () => window.gesture = true, true);
})();
"""


def check_requests(request):
    parts = urlsplit(request.url)
    if parts.hostname and parts.hostname != url.hostname:
        errors.append("Off-site request")


def create(state=None, installed=False, locked=False, reduce=True, workers="block", ios=False):
    kwargs = dict(
        viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True,
        timezone_id="UTC", reduced_motion="reduce" if reduce else "no-preference", service_workers=workers,
    )
    if state:
        kwargs["storage_state"] = state
    if ios:
        kwargs["user_agent"] = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.4 Mobile/15E148 Safari/604.1"
    context = browser.new_context(**kwargs)
    context.on("request", check_requests)
    context.add_init_script(
        ("Object.defineProperty(navigator,'standalone',{get:()=>true});" if installed else "") +
        ("window.lockAudio=true;" if locked else "") + probe
    )
    tab = context.new_page()
    tab.set_default_timeout(45000)
    tab.set_default_navigation_timeout(100000)
    tab.on("pageerror", lambda e: errors.append(e.name))
    cues = []
    tab.on("console", lambda m: cues.append(json.loads(m.text[4:])) if m.text.startswith("CUE ") else None)
    return tab, cues


def capture(tab, name):
    assert tab.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")
    if screens:
        Path(screens).mkdir(exist_ok=True, parents=True)
        tab.screenshot(path=Path(screens) / (engine + "-" + name + ".png"))


def check_chime(tab, cues):
    if engine == "webkit" and not cues:
        # Linux WebKit can start suspended even without a simulated block.
        tab.keyboard.press("Shift")
    try:
        tab.wait_for_function("window.cues?.length >= 1", timeout=16000)
    except Exception:
        print("Device diagnostics", tab.evaluate("({created,released,denials,cues,offline:!!window.OfflineAudioContext})"))
        raise
    tab.wait_for_function("window.released >= 1", timeout=19000)
    assert len(cues) == 1, cues
    assert 0.3 < cues[0]["duration"] < 5 and 0.001 < cues[0]["peak"] <= 1
    assert abs(cues[0]["detune"]) <= 8.81
    print(engine, "rendered and released one opening cue", round(cues[0]["duration"], 2), flush=True)


def login(tab, signup, secret, path):
    tab.goto(origin + ("/sign-up" if signup else "/sign-in") + "?redirect_url=%2F" + path, wait_until="domcontentloaded")
    if signup:
        tab.get_by_label("Name", exact=True).fill("Jamie")
    tab.get_by_label("Email address", exact=True).fill(email)
    tab.get_by_label("Password", exact=True).fill(secret)
    tab.get_by_role("button", name="Create account" if signup else "Sign in", exact=True).first.tap()


def register():
    tab, cues = create()
    login(tab, True, password, "today")
    tab.wait_for_url("**/today")
    tab.locator(".rq-tabs").wait_for()
    check_chime(tab, cues)
    state = tab.context.storage_state()
    tab.reload(wait_until="domcontentloaded")
    tab.locator(".rq-tabs").wait_for()
    tab.wait_for_timeout(650)
    assert len(cues) == 1 and tab.evaluate("created") == 0
    print(engine, "registration and silent web reload", flush=True)
    tab.context.close()
    return state


def web():
    tab, cues = create(locked=True)
    login(tab, False, password + "_incorrect", "settings")
    expect(tab.get_by_text("Incorrect email or password.")).to_be_visible()
    assert not cues and tab.evaluate("created") == 0
    tab.get_by_label("Password", exact=True).fill(password)
    tab.get_by_role("button", name="Sign in", exact=True).first.tap()
    tab.wait_for_url("**/settings")
    tab.locator(".rq-tabs").wait_for()
    tab.wait_for_function("window.denials>0")
    assert not cues
    tab.keyboard.press("Shift")
    tab.keyboard.press("Shift")
    check_chime(tab, cues)
    button = tab.get_by_role("switch", name="Opening sound")
    expect(button).to_be_checked()
    button.tap()
    expect(button).not_to_be_checked()
    tab.reload(wait_until="domcontentloaded")
    expect(button).not_to_be_checked()
    muted = tab.context.storage_state()
    tab.context.close()
    tab, cues = create(muted, installed=True)
    tab.goto(origin + "/launch", wait_until="domcontentloaded")
    tab.wait_for_url("**/today")
    tab.locator(".rq-tabs").wait_for()
    tab.keyboard.press("Shift")
    tab.wait_for_timeout(700)
    assert not cues and tab.evaluate("created") == 0
    print(engine, "failed sign-in silent, successful sign-in unlocked once, mute persisted on installed launch", flush=True)
    tab.context.close()


def launch(state):
    tab, cues = create(state, installed=True, reduce=False)
    # Hold Today just long enough to inspect the actual launch screen.
    mark = tab.locator(".rq-launch-mark")
    seen = []
    def inspect_screen(route):
        try:
            expect(mark).to_be_visible()
            tab.wait_for_function("document.documentElement.dataset.motion === 'full'")
            assert tab.locator(".rq-launch-status svg").evaluate("e => getComputedStyle(e).animationName") == "rq-launch-step"
            capture(tab, "launch")
            seen.append(True)
        finally:
            route.continue_()
    tab.route("**/today*", inspect_screen, times=1)
    tab.goto(origin + "/launch", wait_until="domcontentloaded")
    tab.wait_for_url("**/today")
    tab.locator(".rq-tabs").wait_for()
    assert seen
    expect(mark).not_to_be_visible()
    check_chime(tab, cues)
    tab.locator(".rq-tabs").get_by_role("link", name="Progress").tap()
    tab.wait_for_url("**/progress")
    expect(tab.locator(".rq-tabs a[aria-current]")).to_have_text("Progress")
    assert len(cues) == 1
    tab.context.close()
    print(engine, "signed-in mobile launch, preloader and quiet navigation", flush=True)


def signed_out():
    tab, cues = create(installed=True)
    tab.goto(origin + "/", wait_until="commit")
    tab.wait_for_url("**/sign-in**", wait_until="domcontentloaded")
    expect(tab.locator(".accountCard")).to_be_visible()
    assert tab.url.startswith(origin + "/sign-in")
    expect(tab.locator(".rq-tabs")).to_have_count(0)
    check_chime(tab, cues)
    print(engine, "legacy install reached the native account form, signed-out workspace hidden", flush=True)
    tab.context.close()


def install(state):
    tab, _ = create(state, ios=True)
    tab.goto(origin + "/settings", wait_until="domcontentloaded")
    tab.get_by_role("button", name="Add to Home Screen", exact=True).tap()
    expect(tab.locator(".rq-dialog")).to_contain_text("Safari")
    tab.get_by_role("button", name="Done", exact=True).tap()
    tab.context.close()
    tab, _ = create(state)
    tab.goto(origin + "/today", wait_until="domcontentloaded")
    tab.locator(".rq-tabs").wait_for()
    tab.evaluate("""()=>{
      window.prompts=0;
      const event = Object.assign(new Event("beforeinstallprompt",{cancelable:true}),{
        prompt:async()=>{window.prompts++}, userChoice:Promise.resolve({outcome:"accepted"})
      })
      dispatchEvent(event)
    }""")
    tab.get_by_role("button", name="Open navigation").tap()
    tab.locator(".rq-side[data-mobile]").get_by_role("link", name="Settings", exact=True).tap()
    btn = tab.get_by_role("button", name="Install Reports", exact=True)
    btn.tap()
    expect(btn).to_have_count(0)
    assert tab.evaluate("window.prompts") == 1
    print(engine, "iOS install instructions and deferred install prompt", flush=True)
    tab.context.close()


def offline(state):
    tab, _ = create(state, workers="allow")
    tab.goto(origin + "/today", wait_until="domcontentloaded")
    tab.locator(".rq-tabs").wait_for()
    tab.wait_for_function("!!navigator.serviceWorker.controller")
    cached = tab.evaluate("""async()=>{
      const paths=[];
      for(const name of await caches.keys()){
        const cache = await caches.open(name)
        for (const request of await cache.keys()) paths.push(new URL(request.url).pathname)
      }
      return paths.sort()
    }""")
    assert cached == ["/icons/icon-192.png", "/icons/icon-512.png", "/manifest.json"], cached
    tab.context.set_offline(True)
    response = tab.goto(origin + "/launch", wait_until="domcontentloaded")
    assert response.status == 503 and response.from_service_worker
    expect(tab.locator("h1")).to_have_text("You’re offline")
    expect(tab.locator(".rq-tabs")).to_have_count(0)
    capture(tab, "offline")
    tab.context.set_offline(False)
    tab.get_by_role("link", name="Try again").tap()
    tab.wait_for_url("**/today")
    tab.locator(".rq-tabs").wait_for()
    print(engine, "offline recovery, only icons and manifest cached", flush=True)
    tab.context.close()


def history(state):
    # Simulate a frozen history entry. The first account check fails. The
    # second succeeds. A later restore after sign-out must discard the page.
    tab, cues = create(state)
    tab.goto(origin + "/reports/daily", wait_until="domcontentloaded")
    activity = tab.locator('[data-report-id="1"] textarea')
    note = "A thought I haven’t saved."
    activity.fill(note)
    def transition(name):
        tab.evaluate("""name => {
          const event = new Event(name);
          Object.defineProperty(event, "persisted", {value: true});
          window.dispatchEvent(event);
        }""", name)
    transition("pagehide")
    expect(activity).not_to_be_visible()
    tab.route("**/api/auth/get-session**", lambda route: route.fulfill(
        status=503, content_type="application/json", body='{"message":"Offline"}'), times=1)
    transition("pageshow")
    restore = tab.locator(".rq-restore")
    expect(restore).to_contain_text("Reconnect")
    expect(activity).not_to_be_visible()
    expect(tab.locator(".rq-tabs")).not_to_be_visible()
    restore.get_by_role("button", name="Try again").tap()
    expect(activity).to_be_visible()
    expect(activity).to_have_value(note)
    expect(restore).to_have_count(0)
    assert not cues
    activity.fill("")
    transition("pagehide")
    tab.context.clear_cookies()
    transition("pageshow")
    tab.wait_for_url(origin + "/")
    expect(tab.locator("#hero-title")).to_be_visible()
    expect(activity).to_have_count(0)
    print(engine, "history restore protected, unsaved edit retained on retry, signed-out return to marketing", flush=True)
    tab.context.close()


def resume(state):
    tab, cues = create(state, installed=True)
    tab.goto(origin + "/settings", wait_until="domcontentloaded")
    tab.locator(".rq-tabs").wait_for()
    check_chime(tab, cues)
    toggle = tab.get_by_role("switch", name="Opening sound")
    expect(toggle).to_be_checked()

    # Simulate two iOS visibility transitions without suspending Playwright.
    def background(milliseconds):
        tab.evaluate("""ms=>{
          const now = Date.now;
          const mark = now();
          try {
            Date.now = () => mark - ms;
            Object.defineProperty(document, "hidden", {configurable:true,value:true});
            document.dispatchEvent(new Event("visibilitychange"));
          } finally {
            delete document.hidden;
            Date.now = now;
          }
          document.dispatchEvent(new Event("visibilitychange"));
        }""", milliseconds)

    background(3500)
    tab.wait_for_timeout(400)
    assert tab.evaluate("created") == 1
    background(60000)
    tab.wait_for_function("window.created === 2")
    tab.keyboard.press("Shift")
    tab.wait_for_function("window.cues.length === 2")
    other = tab.context.new_page()
    other.goto(origin + "/settings", wait_until="domcontentloaded")
    other.get_by_role("switch", name="Opening sound").tap()
    expect(toggle).not_to_be_checked()
    other.close()
    tab.bring_to_front()
    background(60000)
    tab.wait_for_timeout(600)
    assert len(cues) == 2 and tab.evaluate("created") == 2
    toggle.tap()
    expect(toggle).to_be_checked()
    tab.get_by_role("button", name="Sign out", exact=True).tap()
    tab.wait_for_url(origin + "/sign-in")
    expect(tab.locator(".accountCard")).to_be_visible()
    tab.wait_for_timeout(500)
    assert len(cues) == 2 and tab.evaluate("created") == 0
    tab.locator(".accountBrand").tap()
    tab.locator("#hero-title").wait_for()
    assert tab.url == origin + "/"
    print(engine, "short interruptions silent, long resume, cross-tab mute, quiet sign-out and marketing return", flush=True)
    tab.context.close()


with sync_playwright() as driver:
    options = {}
    if engine == "chromium":
        if Path("/usr/bin/chromium").exists():
            options["executable_path"] = "/usr/bin/chromium"
        options["args"] = ["--autoplay-policy=no-user-gesture-required", "--disable-dev-shm-usage"]
    browser = getattr(driver, engine).launch(**options)
    expect.set_options(timeout=30000)
    try:
        saved = register()
        checks = {"launch": lambda: launch(saved), "web": web, "install": lambda: install(saved), "login": signed_out}
        if engine == "chromium":
            checks["offline"] = lambda: offline(saved)
        checks["history"] = lambda: history(saved)
        checks["resume"] = lambda: resume(saved)
        for check in sys.argv[1:] or checks:
            checks[check]()
        assert not errors, errors
    finally:
        browser.close()
