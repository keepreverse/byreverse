"""Collect frame callback intervals on built catalogues, without an FPS claim.
Pass the URLs for one or more review builds in the order to compare.
"""
import os
import sys
from playwright.sync_api import sync_playwright

measure = """async () => {
  const gaps = []
  let previous
  const next = document.querySelector('.dial button:last-child')
  const stage = document.querySelector('.stage')
  let added = 0, removed = 0
  const count = nodes => [...nodes].reduce((total,n) =>
    total + (n.matches?.('img') ? 1 : n.querySelectorAll?.('img').length || 0), 0)
  const observer = new MutationObserver(changes => changes.forEach(change => {
    added += count(change.addedNodes)
    removed += count(change.removedNodes)
  }))
  observer.observe(stage, {subtree:true, childList:true})
  const start = performance.now()
  for (let step = 1; step <= 8; step++) {
    next.click()
    await new Promise(done => {
      function frame(t) {
        if (previous !== undefined) gaps.push(t - previous)
        previous = t
        if (t - start >= step * 580) done()
        else requestAnimationFrame(frame)
      }
      requestAnimationFrame(frame)
    })
  }
  observer.disconnect()
  gaps.sort((a,b)=>a-b)
  const at = p => Number(gaps[Math.floor(gaps.length*p)].toFixed(1))
  return {samples:gaps.length, median:at(.5), p95:at(.95), added, removed}
}"""

with sync_playwright() as pw:
    for engine in (pw.chromium, pw.webkit):
        path = os.getenv('CHROME_BIN') if engine == pw.chromium else engine.executable_path
        browser = engine.launch(executable_path=path)
        try:
            for width, height in ((390, 665), (1366, 768)):
                for url in sys.argv[1:] or ['http://127.0.0.1:4173/']:
                    page = browser.new_page(viewport=dict(width=width, height=height), device_scale_factor=1,
                                            has_touch=width == 390, is_mobile=width == 390)
                    page.goto(url)
                    page.wait_for_selector('.plane[data-selected]')
                    page.evaluate('document.fonts.ready')
                    page.wait_for_function("[...document.querySelectorAll('.plane img')].every(n=>n.naturalWidth)")
                    page.wait_for_timeout(800)
                    result = page.evaluate(measure)
                    print(engine.name, browser.version, width, url, result, flush=True)
                    page.close()
        finally:
            browser.close()
