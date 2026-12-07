#!/usr/bin/env python3
"""0.0.25 public/admin UI acceptance (exit 2 = passed its checks but recorded visitor-facing FINDINGS): announcement carousel, Roman NEW badge, API settings on a narrow screen.

Local Vite servers only (dev for the home page and admin, a built `vite preview` for the atlas, whose survey registry needs the production bundle). Announcements and the admin API are synthetic fixtures; nothing is written to
production. The atlas survey directory is rendered from anonymous, read-only GETs of the public API
(`/api/v1/surveys`, `/api/v1/coverage/catalog`, `/api/v1/status`), so the Roman entry is the real one.
Screenshots go to $UI_ACCEPTANCE_OUT (default /tmp/ui-0025-acceptance).
"""
import json, os, re, subprocess, time, urllib.request
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
PORT = 4181
PREVIEW_PORT = 4183
URL = f"http://127.0.0.1:{PORT}"
PREVIEW_URL = f"http://127.0.0.1:{PREVIEW_PORT}"
LIVE = os.environ.get("ASSETS_LIVE_BASE", "https://astro.assets.72602.space")
OUT = Path(os.environ.get("UI_ACCEPTANCE_OUT", "/tmp/ui-0025-acceptance"))
TOKEN_KEY = re.search(r'const tokenKey = "([^"]+)"', (ROOT / "site/admin/main.ts").read_text()).group(1)
DIRECT = urllib.request.build_opener(urllib.request.ProxyHandler({}))
FAR = "2099-01-01T00:00:00Z"
PROMOS = {
    "promos": [
        {"id": "fx-new-roman", "kind": "new-survey", "surveyIds": ["roman"], "title": {"zh": "新收录：罗曼计划覆盖", "en": "New: Roman planned coverage"},
         "body": {"zh": "计划覆盖，非实测数据", "en": "Planned coverage, not observed data"}, "link": "/atlas/"},
        {"id": "fx-maint", "kind": "maintenance", "title": {"zh": "例行维护", "en": "Scheduled maintenance"}, "body": {"zh": "短暂只读", "en": "Brief read-only window"}},
    ],
    "newSurveys": [{"surveyId": "roman", "newUntil": FAR}],
}


def live_json(path: str):
    with DIRECT.open(urllib.request.Request(LIVE + path, headers={"Accept": "application/json", "User-Agent": "assets-ui-acceptance"}), timeout=30) as response:
        return json.loads(response.read())


def luminance(rgb):
    def channel(value):
        value /= 255
        return value / 12.92 if value <= 0.03928 else ((value + 0.055) / 1.055) ** 2.4
    r, g, b = (channel(v) for v in rgb)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def contrast(page, text_selector: str, background_selector: str) -> float:
    colors = page.evaluate("""([t, b]) => {
      const parse = (s) => s.match(/[\\d.]+/g).slice(0, 4).map(Number);
      const text = getComputedStyle(document.querySelector(t)).color;
      let node = document.querySelector(b), bg = null;
      while (node) { const c = parse(getComputedStyle(node).backgroundColor); if (c.length < 4 || c[3] > 0.95) { bg = c; break; } node = node.parentElement; }
      return [parse(text), bg || [255, 255, 255]];
    }""", [text_selector, background_selector])
    fg, bg = luminance(colors[0][:3]), luminance(colors[1][:3])
    hi, lo = max(fg, bg), min(fg, bg)
    return (hi + 0.05) / (lo + 0.05)


def wait_ready(process, base=URL):
    for _ in range(120):
        if process.poll() is not None:
            raise RuntimeError("Vite exited before becoming ready")
        try:
            with DIRECT.open(base + "/", timeout=1):
                return
        except OSError:
            time.sleep(0.25)
    raise RuntimeError("Vite did not become ready")


def label(page) -> str | None:
    return page.locator(".promo-card").get_attribute("aria-label")


def promo_carousel(browser):
    def new_page(**kwargs):
        context = browser.new_context(viewport=kwargs.pop("viewport", {"width": 1440, "height": 900}), **kwargs)
        page = context.new_page()
        page.route("**/api/public/promos", lambda route: route.fulfill(json=PROMOS))
        page.route("**/api/**", lambda route: route.fallback() if route.request.url.endswith("/api/public/promos") else route.fulfill(status=404, json={}))
        errors: list[str] = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        return context, page, errors

    # Default motion: automatic rotation, dots, theme contrast, dismissal persistence.
    context, page, errors = new_page()
    page.clock.install()
    page.goto(URL + "/", wait_until="domcontentloaded")
    expect(page.locator(".promo-carousel")).to_be_visible()
    assert label(page) == "1 / 2", label(page)
    assert "Roman" in page.locator(".promo-copy strong").inner_text() or "罗曼" in page.locator(".promo-copy strong").inner_text()
    page.clock.run_for(6100)
    assert label(page) == "2 / 2", f"carousel should advance after 6s, got {label(page)}"
    page.locator(".promo-dot").nth(0).click()
    assert label(page) == "1 / 2", "clicking a dot should select that card"
    page.mouse.move(700, 120)
    page.locator(".promo-carousel").hover()
    page.clock.run_for(13000)
    assert label(page) == "1 / 2", "hover should pause rotation"
    page.mouse.move(2, 2)
    for theme in ("dark", "light"):
        page.evaluate("t => { document.documentElement.dataset.theme = t; }", theme)
        ratio = contrast(page, ".promo-copy strong", ".promo-card")
        sub = contrast(page, ".promo-copy span", ".promo-card")
        print(f"promo contrast {theme}: title {ratio:.2f}, body {sub:.2f}")
        assert ratio >= 4.5 and sub >= 4.5, f"{theme} theme promo text below 4.5:1"
        page.locator(".promo-carousel").screenshot(path=str(OUT / f"promo-{theme}.png"))
    page.locator(".promo-close").click()
    assert label(page) == "1 / 1", "dismissing one card should leave the other"
    page.locator(".promo-close").click()
    expect(page.locator(".promo-carousel")).to_be_hidden()
    page.reload(wait_until="domcontentloaded")
    page.wait_for_timeout(400)
    expect(page.locator(".promo-carousel")).to_be_hidden()
    assert page.evaluate("Object.keys(localStorage).filter(k => k.startsWith('astro-survey-atlas.promo-dismissed.')).length") == 2
    assert not errors, errors
    context.close()

    # Reduced motion: never rotates by itself, still manually navigable.
    context, page, errors = new_page(reduced_motion="reduce")
    page.clock.install()
    page.goto(URL + "/", wait_until="domcontentloaded")
    expect(page.locator(".promo-carousel")).to_be_visible()
    page.clock.run_for(20000)
    assert label(page) == "1 / 2", "reduced motion must not auto-rotate"
    page.locator(".promo-dot").nth(1).click()
    assert label(page) == "2 / 2"
    assert page.evaluate("getComputedStyle(document.querySelector('.promo-card')).animationName") == "none"
    assert not errors, errors
    context.close()

    # Narrow screen: no horizontal scroll with the card in place.
    context, page, errors = new_page(viewport={"width": 390, "height": 844})
    page.goto(URL + "/", wait_until="domcontentloaded")
    expect(page.locator(".promo-carousel")).to_be_visible()
    assert page.evaluate("document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1"), "home overflows at 390px"
    page.screenshot(path=str(OUT / "promo-390.png"))
    assert not errors, errors
    context.close()
    print("promo carousel: auto-advance, dots, hover pause, both themes >= 4.5:1, dismiss persists across reload, reduced motion, 390px OK")


FINDINGS: list[str] = []


def visible_badges(page) -> int:
    return page.evaluate("""() => [...document.querySelectorAll('.new-badge')].filter(e => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; }).length""")


def roman_new(browser):
    """Does a visitor see NEW on Roman? Records findings instead of weakening the check."""
    live = {path: live_json(path) for path in ("/api/v1/surveys", "/api/v1/products", "/api/v1/coverage/catalog", "/api/v1/status")}
    live_promos = live_json("/api/public/promos")
    surveys = live["/api/v1/surveys"]["surveys"]
    roman = next(s for s in surveys if s["id"] == "roman")
    print("live NEW flags:", live_promos["newSurveys"], "| live announcements:", len(live_promos["promos"]))
    same = [s["id"] for s in surveys if s["name"] == s["id"]]
    empty = [s["id"] for s in surveys if not (s.get("description") or "").strip()]
    print(f"live /api/v1/surveys: {len(same)}/{len(surveys)} names equal the id, {len(empty)}/{len(surveys)} descriptions empty; Roman name={roman['name']!r} mission={roman['mission']!r} releases={[r['label'] for r in roman['releases']]}")
    if "roman" in same:
        FINDINGS.append(f"Public survey API gives Roman the raw id as name/mission/release labels ({len(same)}/{len(surveys)} surveys affected, {len(empty)} without description); src/surveys/survey-catalog.json holds the real names")

    def api(route):
        path = route.request.url.split(PREVIEW_URL, 1)[1].split("?")[0]
        if path == "/api/public/promos":
            return route.fulfill(json=PROMOS)
        if path in live and route.request.method == "GET":
            return route.fulfill(json=live[path])
        return route.fulfill(status=404, json={})

    for theme in ("dark", "light"):
        context = browser.new_context(viewport={"width": 1440, "height": 1000})
        context.add_init_script(f"localStorage.setItem('theme', '{theme}')")
        page = context.new_page()
        page.route("**/api/**", api)
        errors: list[str] = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(PREVIEW_URL + "/atlas/", wait_until="domcontentloaded")
        page.evaluate("t => { document.documentElement.dataset.theme = t; }", theme)
        expect(page.locator(".new-badge").first).to_be_attached(timeout=30000)
        in_dom, visible = page.locator(".new-badge").count(), visible_badges(page)
        print(f"atlas ({theme}): NEW badges in DOM {in_dom}, visible {visible}; body data-home-state={page.evaluate('document.body.dataset.homeState')!r}")
        page.screenshot(path=str(OUT / f"atlas-{theme}.png"))
        # /atlas/ keeps its survey catalog hidden (data-home-state=atlas); NEW is shown on /surveys/ below.
        assert not errors, errors
        context.close()

    context = browser.new_context(viewport={"width": 1440, "height": 1000})
    page = context.new_page()
    page.route("**/api/**", api)
    page.goto(PREVIEW_URL + "/surveys/", wait_until="domcontentloaded")
    page.wait_for_timeout(2500)
    shown = visible_badges(page)
    print(f"/surveys/ directory: NEW badges visible {shown}")
    page.screenshot(path=str(OUT / "surveys-directory.png"))
    if shown == 0:
        FINDINGS.append("/surveys/ (Survey Directory) shows no NEW badge for a flagged survey")
    context.close()


def api_settings_narrow(browser):
    def view(keys):
        return {
            "startedAt": "2026-11-17T00:00:00.000Z", "credentialStorageReady": True,
            "provider": {"revision": 1, "baseUrl": "https://example.org/v1/very/long/provider/path/for/layout", "model": "fixture-model-with-a-long-name", "enabled": False, "keyConfigured": False, "updatedAt": "2026-11-17T00:00:00.000Z"},
            "scopes": ["region:query"], "keys": keys, "events": [],
            "llmUsage": {"requests": 0, "errors": 0, "inputTokens": 0, "outputTokens": 0, "unknownUsage": 0},
        }
    keys = [{"id": f"k{i}", "name": f"customer-with-a-fairly-long-key-name-{i}", "prefix": "asa_live_abcd", "expiresAt": "2027-11-29T00:00:00Z", "perMinute": 10, "requests": 120, "errors": 1, "quota": 1000, "quotaUsed": 120 + i} for i in range(3)]

    def admin(route):
        path = route.request.url.split("/api/v1/admin", 1)[1].split("?")[0]
        if path == "/config":
            return route.fulfill(json={"enabled": True, "operationsMode": "saas", "authRequired": True, "kubernetesConfigured": False, "capabilities": {"coverageModes": [], "modalities": []}})
        if path == "/api-management":
            return route.fulfill(json=view(keys))
        return route.fulfill(json={"runs": [], "products": [], "surveys": [], "connectors": []})

    for width in (390, 1440):
        context = browser.new_context(viewport={"width": width, "height": 900})
        context.add_init_script(f"sessionStorage.setItem({json.dumps(TOKEN_KEY)}, 'fixture-token')")
        page = context.new_page()
        page.route("**/api/v1/admin/**", admin)
        errors: list[str] = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.goto(URL + "/admin/api", wait_until="domcontentloaded")
        expect(page.locator("#api-settings-content .api-card").first).to_be_visible(timeout=15000)
        page.wait_for_timeout(500)
        doc = page.evaluate("[document.documentElement.scrollWidth, document.documentElement.clientWidth]")
        content = page.evaluate("[document.getElementById('api-settings-content').scrollWidth, document.getElementById('api-settings-content').clientWidth]")
        print(f"admin /api at {width}px: document {doc}, content {content}")
        page.screenshot(path=str(OUT / f"admin-api-{width}.png"), full_page=True)
        assert doc[0] <= doc[1] + 1, f"admin API page scrolls horizontally at {width}px"
        assert content[0] <= content[1] + 1, f"API settings content overflows at {width}px"
        assert not errors, errors
        context.close()
    print("admin API settings: no horizontal overflow at 390px and 1440px")


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    subprocess.run([str(ROOT / "node_modules/.bin/vite"), "build"], cwd=ROOT, check=True, stdout=subprocess.DEVNULL)
    vite = str(ROOT / "node_modules/.bin/vite")
    process = subprocess.Popen([vite, "--host", "127.0.0.1", "--port", str(PORT), "--strictPort"], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    preview = subprocess.Popen([vite, "preview", "--host", "127.0.0.1", "--port", str(PREVIEW_PORT), "--strictPort"], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        wait_ready(process)
        wait_ready(preview, PREVIEW_URL)
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch()
            promo_carousel(browser)
            roman_new(browser)
            api_settings_narrow(browser)
            browser.close()
        print(f"screenshots in {OUT}")
        if FINDINGS:
            print("\nFINDINGS (visitor-facing defects, not test errors):")
            for item in FINDINGS:
                print(" -", item)
            raise SystemExit(2)
        print("UI 0.0.25 acceptance passed")
    finally:
        for server in (process, preview):
            server.terminate()
            try:
                server.wait(timeout=5)
            except subprocess.TimeoutExpired:
                server.kill()


if __name__ == "__main__":
    main()
