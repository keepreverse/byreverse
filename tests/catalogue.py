"""Check the empty release and a test build configured with VITE_CATALOG_URL=/catalogue.json. Pass the test build directory as the sole argument."""
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
import os
import sys
from playwright.sync_api import sync_playwright, expect


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        if not os.path.isfile(self.translate_path(self.path)):
            self.path = '/index.html'
        super().do_GET()


project = Path(__file__).resolve().parents[1]
mock = Path(sys.argv[1]).resolve()
example = (project / 'src/assets/previews/preview-04.webp').read_bytes()
works = [dict(id=f'work-{n}', width=614, height=764, src=f'/media/item-{n}.webp',
              description={'en': f'Piece {n}', 'ru': f'Работа {n}'}, kind='image')
         for n in range(1, 26)]
works[0]['profile'] = {**works[1], 'description': {'en': 'Profile', 'ru': 'Профиль'}}
issues = []
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'))
    for connected, path in [(False, project/'dist-release'), (True, mock)]:
        with ThreadingHTTPServer(('127.0.0.1', 0),
                                 lambda *args: Handler(*args, directory=str(path))) as server:
            Thread(target=server.serve_forever, daemon=True).start()
            page = browser.new_page(viewport=dict(width=390, height=665), is_mobile=True, has_touch=True)
            page.on('pageerror', lambda e: issues.append(str(e)))
            page.set_default_timeout(8500)
            page.emulate_media(reduced_motion='reduce')
            attempts = []

            def catalogue(route):
                attempts.append(1)
                if len(attempts)==1:
                    route.fulfill(status=503)
                else:
                    route.fulfill(json={'works': works, 'channels': [], 'prices': {'featured': 1234}})

            page.route('**/catalogue.json', catalogue)
            page.route('**/media/*.webp', lambda route: route.fulfill(body=example, content_type='image/webp'))
            page.goto(f'http://127.0.0.1:{server.server_port}/')
            if connected:
                page.locator('.empty button').tap()
                expect(page.locator('.plane')).to_have_count(25)
                expect(page.locator('.plane img')).to_have_count(7)
                page.locator('.plane[data-selected] a').tap()
                expect(page.locator('.viewer')).to_be_visible()
                page.locator('.view-switch button').last.tap()
                expect(page.locator('.viewer .media-frame')).to_have_attribute('aria-label','Profile')
                page.go_back()
                for _ in range(9):
                    page.locator('.dial button').last.tap()
                expect(page.locator('.plane[data-selected]')).to_have_attribute('data-id','work-10')
                expect(page.locator('.plane img')).to_have_count(7)
                page.locator('.portfolio-link').click()
                expect(page.locator('.tile')).to_have_count(25)
                page.locator('.header nav a').nth(2).tap()
                expect(page.locator('.service strong').first).to_contain_text('1,234')
                page.locator('.brand').tap()
                expect(page.locator('.plane[data-selected]')).to_have_attribute('data-id','work-10')
                assert len(attempts)==2
                print('OK failed fetch, retry, 25 works, profile, bounded buffer, prices, selection, no refetch')
            else:
                expect(page.locator('.empty')).to_contain_text('No artwork yet')
                expect(page.locator('.plane')).to_have_count(0)
                page.locator('.header nav a').nth(1).tap()
                expect(page.locator('.empty')).to_contain_text('No artwork yet')
                print('OK empty release')
            page.close()
            server.shutdown()
    browser.close()
assert not issues, issues
