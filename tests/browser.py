"""Open Bananabox Huis in een verse, echte Home Assistant en loop hem door."""

import json
import time
import urllib.error
import urllib.parse
import urllib.request

from playwright.sync_api import sync_playwright

HA = "http://localhost:8123"


def call(path, data=None, token=None, form=False):
    """Een verzoek aan Home Assistant."""
    headers = {"Authorization": f"Bearer {token}"} if token else {}
    body = None
    if data is not None:
        body = urllib.parse.urlencode(data).encode() if form else json.dumps(data).encode()
        headers["Content-Type"] = "application/x-www-form-urlencoded" if form else "application/json"
    with urllib.request.urlopen(urllib.request.Request(HA + path, body, headers), timeout=60) as answer:
        return json.loads(answer.read() or "null")


for _ in range(90):
    try:
        call("/api/onboarding")
        break
    except (OSError, urllib.error.URLError):
        time.sleep(2)

user = {"client_id": f"{HA}/", "name": "Test", "username": "test", "password": "test-in-ci", "language": "nl"}
code = call("/api/onboarding/users", user)["auth_code"]
tokens = call("/auth/token", {"grant_type": "authorization_code", "code": code, "client_id": f"{HA}/"}, form=True)
token = tokens["access_token"]
call("/api/onboarding/core_config", {}, token)
call("/api/onboarding/analytics", {}, token)
call("/api/onboarding/integration", {"client_id": f"{HA}/", "redirect_uri": f"{HA}/"}, token)
flow = call("/api/config/config_entries/flow", {"handler": "bananabox_home"}, token)
print("toevoegen:", call(f"/api/config/config_entries/flow/{flow['flow_id']}", {}, token)["type"])

# Het icoon komt uit onze eigen map "brand", ook in de Marketplace.
for path in ("integration", "marketplace"):
    request = urllib.request.Request(
        f"{HA}/api/brands/{path}/bananabox_home/icon.png", headers={"Authorization": f"Bearer {token}"}
    )
    with urllib.request.urlopen(request) as answer, open("custom_components/bananabox_home/brand/icon.png", "rb") as own:
        same = answer.read() == own.read()
        print("icoon", path, same, answer.headers.get("Cache-Control"))
        assert same, path

saved = {**tokens, "hassUrl": HA, "clientId": f"{HA}/", "expires": int(time.time() * 1000) + 1_700_000}
with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(viewport={"width": 412, "height": 900})
    page.set_default_timeout(30_000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script(f"localStorage.setItem('hassTokens', {json.dumps(json.dumps(saved))}); localStorage.selectedLanguage ??= '\"nl\"'")
    page.goto(f"{HA}/bananabox-huis")
    try:
        area = page.locator("#nr-area")
        area.wait_for()
        print("ruimtes:", area.locator("option").all_inner_texts())
        if area.input_value() == "":
            page.fill("#nr-name", "Woonkamer")
        page.fill("#nr-W", "420")
        page.fill("#nr-L", "560")
        page.click("button[data-do=create-room]")
        page.wait_for_selector("#elev")
        page.click("button[data-do=wall][data-v=s]")
        page.click("button[data-do=add-part][data-v=deur]")
        page.fill("#p-u", "310")
        page.click("button[data-do=close]")
        page.click("button[data-do=tab][data-v=room]")
        page.click("button[data-do=add-item]")
        page.fill("#i-name", "Kast")
        page.fill("#i-w", "120")
        page.set_input_files("#photo", "custom_components/bananabox_home/brand/icon@2x.png")
        page.wait_for_function(
            """() => { const find = (n) => { for (const e of n.querySelectorAll('*')) {
              if (e.classList?.contains('photo')) return e; const x = e.shadowRoot && find(e.shadowRoot); if (x) return x; } };
              const i = find(document); return i && i.naturalWidth > 0; }"""
        )
        time.sleep(2)
        page.screenshot(path="kamer.png")
        page.reload()
        page.click("button[data-do=tab][data-v=room]")
        assert "Kast" in page.locator("#body").inner_text(), "niet bewaard"
        page.click("button[data-do=tab][data-v=fit]")
        page.select_option("#f-wall", "s")
        page.fill("#f-w", "350")
        print("past het:", page.inner_text("#ver"))
        assert "Past niet" in page.inner_text("#ver")
        page.screenshot(path="past-het.png")
        page.evaluate("localStorage.selectedLanguage = '\"en\"'")
        page.reload()
        page.get_by_role("tab", name="Fits?").click()
        page.select_option("#f-wall", "s")
        page.fill("#f-w", "350")
        print("Engels:", page.inner_text("#ver"))
        assert "Does not fit" in page.inner_text("#ver")
        page.click("button[data-do=tab][data-v=ceil]")
        page.click("button[data-do=add-beam]")
        page.fill("#b-p", "50")
        page.fill("#x-n", "3")
        page.fill("#x-gap", "80")
        page.click("button[data-do=repeat]")
        page.click("button[data-do=settings]")
        page.click("button[data-do=unit][data-v=in]")
        time.sleep(2)
        page.reload()
        page.click("button[data-do=tab][data-v=ceil]")
        ceiling = page.inner_text("#body")
        print("plafond in inches:", ceiling[:300])
        assert "Beam 4" in ceiling and "19⅝ in from" in ceiling, "balken of inches niet bewaard"
        page.screenshot(path="plafond.png")
    except Exception:
        page.screenshot(path="fout.png")
        print("fouten op de pagina:", errors)
        raise
    print("fouten op de pagina:", errors)
