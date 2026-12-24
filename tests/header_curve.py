"""Sample the browser's own CSS transitions at controlled times on the portfolio page."""
from playwright.sync_api import sync_playwright
import os
import sys

target = sys.argv[1] if len(sys.argv) > 1 else '4173'
base = f'http://127.0.0.1:{target}/' if target.isdigit() else target.rstrip('/') + '/'

sample = """async () => {
  const head = document.querySelector('header')
  async function curve(distance) {
    const change = new Promise(done => addEventListener('scroll', done, {once: true}))
    scrollTo(0, distance)
    await change
    const alpha = () => Number(getComputedStyle(head, '::before').opacity)
    alpha()
    const animations = head.getAnimations({subtree: true}).filter(a => a.transitionProperty === 'opacity')
    animations.forEach(a => a.pause())
    const samples = [0, 55, 110, 165, 219].map(t => {
      animations.forEach(a => a.currentTime = t)
      return +alpha().toFixed(4)
    })
    animations.forEach(a => a.finish())
    return samples
  }
  const first = await curve(1)
  await curve(0)
  return [first, await curve(9999)]
}"""

with sync_playwright() as pw:
    for engine in (pw.chromium, pw.webkit):
        path = os.getenv('CHROME_BIN') if engine == pw.chromium else engine.executable_path
        browser = engine.launch(executable_path=path)
        try:
            for w, h in [(390, 665), (1366, 768)]:
                page = browser.new_page(viewport=dict(width=w, height=h), is_mobile=w == 390, has_touch=w == 390)
                page.goto(base + 'portfolio')
                page.wait_for_selector('.work-grid')
                page.wait_for_timeout(500)
                first, jump = page.evaluate(sample)
                print(engine.name, w, first, jump, flush=True)
                assert first == jump and all(left < right for left, right in zip(first, first[1:]))
                page.close()
        finally:
            browser.close()
