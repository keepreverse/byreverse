"""Validate direct static paths, slow first loads and the self-contained HTML."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Event, Thread
from playwright.sync_api import expect, sync_playwright
import os
import re
import urllib.request

root = Path(__file__).resolve().parents[1]
gate = Event()
gate.set()
errors = []


class Static(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def translate_path(self, path):
        subpath = path.split('?', 1)[0].removeprefix('/byreverse/')
        return super().translate_path('/' + subpath)

    def do_GET(self):
        if re.search(r'/assets/preview-\d\d-.*webp$', self.path):
            gate.wait(timeout=15)
        super().do_GET()


def serve(*args):
    return Static(*args, directory=str(root / 'dist-pages'))


def check_assets(page):
    page.wait_for_function('''() => [...document.querySelectorAll("img")].every(img =>
        img.complete && img.naturalWidth > 0) && document.fonts.status==="loaded"''')
    assert page.evaluate('''async () => {
        const bg = getComputedStyle(document.querySelector(".fold-high")).backgroundImage
        const paths = [...document.querySelectorAll('link[rel$="icon"]')].map(link=>link.href)
        paths.push(bg.slice(4,-1).replaceAll('"',''))
        return (await Promise.all(paths.map(async src=>{
           const img = new Image()
           img.src = src
           await img.decode()
           return img.naturalWidth>0
        }))).every(Boolean)
    }''')


def offline(browser):
    page = browser.new_page(viewport={'width': 390, 'height': 665}, has_touch=True, is_mobile=True)
    page.on('pageerror', lambda e: errors.append(str(e)))
    outside = []
    page.on('request', lambda req: outside.append(req.url) if req.url.startswith(('http:', 'https:')) else None)
    # WebKit treats even file:// navigation as offline. Fail any network request directly.
    page.route(re.compile('^https?:'), lambda route: route.abort())
    page.goto((root/'dist-local/byreverse.html').as_uri() + '#/')
    expect(page.locator('.showcase')).to_be_visible()
    check_assets(page)
    page.locator('.portfolio-link').tap()
    expect(page.locator('.work-grid')).to_be_visible()
    expect(page.locator('.tile img')).to_have_count(10)
    check_assets(page)
    page.locator('.tile a').last.tap()
    expect(page.locator('.viewer')).to_be_visible()
    check_assets(page)
    page.go_back()
    expect(page.locator('.work-grid')).to_be_visible()
    assert not outside, outside
    print('OK', browser.browser_type.name, 'offline preview and assets, no web requests', flush=True)
    page.close()


def static(browser, base):
    page = browser.new_page(viewport={'width': 390, 'height': 665}, is_mobile=True, has_touch=True,
                            device_scale_factor=3)
    page.set_default_timeout(12000)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('response', lambda r: errors.append(str(r.status) + ' ' + r.url[:100]) if r.status >= 400 else None)
    gate.clear()
    try:
        page.goto(base, wait_until='domcontentloaded')
        expect(page.locator('.showcase')).to_be_visible()
        page.wait_for_function("document.querySelector('.plane[data-selected] img')")
        for el in ('.plane[data-selected]', '.work-grid .tile:first-child'):
            if 'tile' in el:
                page.locator('.portfolio-link').tap()
                expect(page.locator('.work-grid')).to_be_visible()
            assert page.locator(el).evaluate("""n => !n.querySelector('img').complete &&
              getComputedStyle(n.querySelector('.media-frame')).backgroundImage.includes('data:image/webp')""")
    finally:
        gate.set()
    page.wait_for_function("document.querySelectorAll('.tile img.decoded').length===10")
    check_assets(page)
    page.locator('.tile a').last.tap()
    expect(page.locator('.viewer')).to_be_visible()
    page.reload()
    expect(page.locator('.viewer')).to_be_visible()
    check_assets(page)
    expect(page.locator('.showcase,.work-grid')).to_have_count(0)
    page.goto(base+'pricing/')
    expect(page.locator('.pricing')).to_be_visible()
    page.locator('.order-link').nth(2).tap()
    expect(page.locator('.contact .selection h2')).to_have_text('Workshop Showcase')
    page.locator('.brand').tap()
    expect(page.locator('.showcase')).to_be_visible()
    print('OK',browser.browser_type.name,'3x touch viewport, delayed WebP, deep links and pricing', flush=True)
    page.close()


with ThreadingHTTPServer(('127.0.0.1', 0), serve) as server:
    Thread(target=server.serve_forever, daemon=True).start()
    base = f'http://127.0.0.1:{server.server_port}/byreverse/'
    paths = ['', 'pricing/', 'contact/', 'portfolio/'] + [f'portfolio/preview-{i:02}/' for i in range(1, 11)]
    for path in paths + ['404.html']:
        with urllib.request.urlopen(base + path) as response:
            html = response.read().decode()
            assert response.status == 200 and '<title>byreverse</title>' in html, path
            assert 'content="noindex"' in html
    print('OK all 14 static entry points and 404 document', flush=True)
    with sync_playwright() as pw:
        for engine in (pw.chromium, pw.webkit):
            browser = engine.launch(executable_path=os.getenv('CHROME_BIN') if engine == pw.chromium else engine.executable_path)
            try:
                offline(browser)
                static(browser, base)
            finally:
                browser.close()
    server.shutdown()
assert not errors, errors
