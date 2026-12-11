"""Capture stills of every view for QA and for the demo video."""
import functools, http.server, socketserver, threading, time, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.environ.get("OUT", "/workspace/work/p288-shots")
PORT = 8098

def serve():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(("127.0.0.1", PORT), handler) as httpd:
        httpd.serve_forever()

def main():
    from playwright.sync_api import sync_playwright
    os.makedirs(OUT, exist_ok=True)
    threading.Thread(target=serve, daemon=True).start(); time.sleep(0.8)
    with sync_playwright() as p:
        b = p.chromium.launch()
        for label, vw, vh in [("desk", 1360, 900), ("phone", 400, 860)]:
            page = b.new_page(viewport={"width": vw, "height": vh}, device_scale_factor=2 if label == "phone" else 1)
            page.goto(f"http://127.0.0.1:{PORT}/", wait_until="networkidle")
            page.click("#setupDemo"); page.wait_for_timeout(500)
            for view in ["console", "audit", "kit", "playbook", "block", "about"]:
                page.click(f'.tab[data-view="{view}"]'); page.wait_for_timeout(350)
                page.screenshot(path=f"{OUT}/{label}-{view}.png", full_page=(label == "desk"))
            page.close()
        b.close()
    print("saved to", OUT)

if __name__ == "__main__":
    main()
