"""Hearthkeep smoke test — drives the real app in Chromium and asserts behaviour.

Run: python3 tests/smoke.py   (needs a local static server on $PORT or 8099)
"""
import os, sys, subprocess, time, threading, http.server, socketserver, functools, json

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = int(os.environ.get("PORT", "8099"))

def serve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(("127.0.0.1", PORT), handler) as httpd:
        httpd.serve_forever()

def main():
    from playwright.sync_api import sync_playwright
    t = threading.Thread(target=serve, daemon=True); t.start()
    time.sleep(0.8)
    errors, failures = [], []
    with sync_playwright() as p:
        b = p.chromium.launch()
        page = b.new_page(viewport={"width": 1280, "height": 900})
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(f"http://127.0.0.1:{PORT}/", wait_until="networkidle")

        assert page.is_visible("#setup"), "setup should open on first run"
        page.click("#setupDemo")
        page.wait_for_timeout(400)

        score = page.text_content(".dial-num") or ""
        if not score.isdigit(): failures.append(f"readiness dial not numeric: {score}")
        verdict = page.inner_text(".verdict")
        alerts = page.inner_text(".alert-list")
        print("score:", score, "| verdict:", verdict)
        print("alerts:", alerts.replace("\n", " ")[:200])

        # freeze model reacts to the outdoor slider
        before = page.inner_text(".big-time >> nth=2")
        page.eval_on_selector("#slOut", "el => { el.value = -30; el.dispatchEvent(new Event('input', {bubbles:true})); }")
        page.wait_for_timeout(300)
        after = page.inner_text(".big-time >> nth=2")
        print("pipes at 0C: -12C ->", before.strip(), "| -30C ->", after.strip())
        if before == after: failures.append("freeze forecast did not change with outdoor temperature")

        # audit toggles move the score
        page.click('.tab[data-view="audit"]')
        page.wait_for_timeout(200)
        s1 = page.inner_text("h1")
        page.evaluate("""() => { const el = document.querySelector('#view-audit input[type=checkbox]:not(:checked)'); el.checked = true; el.dispatchEvent(new Event('change',{bubbles:true})); }""")
        page.wait_for_timeout(300)
        s2 = page.inner_text("h1")
        print("audit score:", s1.strip(), "->", s2.strip())
        if s1 == s2: failures.append("audit score did not change after ticking an item")

        # playbook clock and step state
        page.click('.tab[data-view="playbook"]')
        page.wait_for_timeout(200)
        page.click("#clockStart")
        page.wait_for_timeout(300)
        clock = page.inner_text(".clock-read")
        if not clock.strip().startswith("00:00"): failures.append(f"clock did not start: {clock}")
        page.evaluate("""() => { const el = document.querySelector("#view-playbook input[data-step='0']"); el.checked = true; el.dispatchEvent(new Event('change',{bubbles:true})); }""")
        page.wait_for_timeout(300)
        active = page.inner_text(".step.active h4")
        print("clock:", clock.strip(), "| next active step:", active)

        # kit quantities follow the household
        page.click('.tab[data-view="kit"]')
        page.wait_for_timeout(200)
        kit = page.inner_text("#view-kit table")
        print("kit row 1:", kit.split("\n")[1] if "\n" in kit else kit[:80])
        if "48 L" not in kit: failures.append("kit water quantity should be 48 L for 4 people")
        if "36 meals" not in kit: failures.append("kit no-cook food should be 36 meals (3 meals x 3 days x 4 people)")

        # an infant in the profile switches on the infant-only audit items
        applied = page.evaluate("""() => { const p = {adults:2,children:0,infants:1,elderly:0,heating:"gas",shell:"old",medical:false,car:false,pets:false,well:false,generator:false};
            return AUDIT.flatMap(c => c.items).filter(i => ENGINE.applies(i, p)).map(i => i.id); }""")
        if "f4" not in applied or "m7" not in applied:
            failures.append(f"infant condition did not switch on f4/m7: {applied}")

        # block relay
        page.click('.tab[data-view="block"]')
        page.wait_for_timeout(200)
        page.click("#addNeighbour")
        page.wait_for_timeout(200)
        page.fill("#view-block input[data-name='0']", "Mrs Park, 103-1")
        page.press("#view-block input[data-name='0']", "Tab")
        page.wait_for_timeout(250)
        page.evaluate("""() => { const el = document.querySelector("#view-block input[data-tag='0'][data-tagval='over 70']"); el.checked = true; el.dispatchEvent(new Event('change',{bubbles:true})); }""")
        page.wait_for_timeout(350)
        if "Mrs Park" not in page.inner_text("#view-block"): failures.append("neighbour disappeared after edit")

        # persistence
        page.reload(wait_until="networkidle")
        page.wait_for_timeout(400)
        if page.is_visible("#setup"): failures.append("profile was not persisted across reload")
        if "Mrs Park" not in (page.click('.tab[data-view="block"]') or page.inner_text("#view-block")):
            failures.append("block list was not persisted across reload")

        # offline: service worker present, page still renders with network cut
        ctx = page.context
        page.evaluate("navigator.serviceWorker.ready.then(()=>true)")
        ctx.set_offline(True)
        page.reload(wait_until="domcontentloaded")
        page.wait_for_timeout(700)
        if "Hearthkeep" not in page.content(): failures.append("app did not render offline from the service worker cache")
        else: print("offline reload: rendered from cache")
        ctx.set_offline(False)

        # ?sample=1 opens the sample console straight away (the link on the submission page)
        ctx2 = b.new_context()
        p2 = ctx2.new_page()
        p2.goto(f"http://127.0.0.1:{PORT}/?sample=1", wait_until="networkidle")
        p2.wait_for_timeout(400)
        if p2.is_visible("#setup"): failures.append("?sample=1 still showed the setup dialog")
        if not p2.is_visible(".dial-num"): failures.append("?sample=1 did not render the console")
        else: print("?sample=1: console opened, score", p2.text_content(".dial-num"))
        ctx2.close()

        b.close()

    if errors: failures.append(f"console errors: {errors}")
    print("\nRESULT:", "PASS" if not failures else "FAIL")
    for f in failures: print(" -", f)
    sys.exit(0 if not failures else 1)

if __name__ == "__main__":
    main()
