"""Motion, route-state and brand regression checks for a built preview."""
import os
import sys
from playwright.sync_api import expect, sync_playwright

base = sys.argv[-1] if len(sys.argv) > 1 else '4173'
BASE = f'http://127.0.0.1:{base}/' if base.isdigit() else base.rstrip('/') + '/'
errors = []


def run(browser, width, height, touch):
    page = browser.new_page(viewport=dict(width=width, height=height), is_mobile=touch,
                            has_touch=touch, reduced_motion='no-preference')
    page.set_default_timeout(10000)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('response', lambda r: errors.append(f'{r.status} {r.url[:120]}') if r.status >= 400 else None)
    page.goto(BASE)
    page.wait_for_selector('.showcase')
    page.evaluate('document.fonts.ready')
    brand = page.locator('.brand')
    # WebKit on Windows does not expose this property. Exercise actual
    # scrolling below regardless of support for overscroll customization.
    if touch and page.evaluate("CSS.supports('overscroll-behavior-y', 'auto')"):
        for node in ('html', 'body'):
            expect(page.locator(node)).to_have_css("overscroll-behavior-y", "auto")
    if height > width:
        expect(page.locator('.fold-high')).to_have_css('background-size', 'cover')
    nav = page.locator('.header nav a')
    home = page.locator('.showcase')
    selected = page.locator('.plane[data-selected]')
    page.wait_for_function('''() => [...document.querySelectorAll('.plane img')].length === 10 &&
        [...document.querySelectorAll('.plane img')].every(n => n.complete && n.naturalWidth)''')
    # Measure the actual projected faces, not just their placement wrappers.
    faces = page.locator('.plane:not([hidden]) .plane-face').evaluate_all("""nodes =>
      nodes.map(el => el.getBoundingClientRect().toJSON()).sort((a,b) => a.x-b.x)""")
    assert len(faces) == (3 if touch else 5)
    assert all(a['right'] < b['left'] for a, b in zip(faces, faces[1:])), faces
    mid = len(faces) // 2
    left, center, right = faces[mid-1:mid+2]
    gaps = center['left'] - left['right'], right['left'] - center['right']
    assert abs(gaps[0] - gaps[1]) < 1 and max(gaps) < center['width'] * .05, gaps
    assert abs(left['width'] - right['width']) < 1, faces
    page.evaluate('''() => {
      const sel = s=> document.querySelector(s)
      window.firstHome = sel('.showcase')
      window.firstBar = sel('.header')
      window.firstPics = [...document.querySelectorAll('.plane img')]
      window.fold = sel('.fold-high')
      window.wave = fold.getAnimations()[0]
      window.firstPhase = wave.currentTime
      window.firstMatrix = getComputedStyle(fold).transform
      window.reveals = []
      document.addEventListener('animationstart', e => {
        if (e.animationName === 'enter-section') reveals.push(e.target.className)
      })
    }''')
    page.wait_for_function("getComputedStyle(fold).transform !== firstMatrix")
    page.locator('.dial button').last.tap() if touch else page.keyboard.press('ArrowRight')
    expect(selected).to_have_attribute('data-id', 'preview-02')
    page.locator('.plane[data-selected] .playback').click()
    page.wait_for_function("!document.querySelector('.media[data-running]')")
    page.locator('.portfolio-link').click()
    expect(home).to_be_hidden()
    page.wait_for_function("document.querySelector('.work-grid img')?.naturalWidth > 0")
    assert page.evaluate('''() => {
       window.origGrid = document.querySelector('.work-grid')
       return firstHome.isConnected && firstHome.inert && firstHome.hidden &&
              !document.querySelector('.showcase .media[data-running]')
    }''')
    page.wait_for_timeout(340)

    # Measure the actual CSS transition, including easing, on the pseudo-element.
    # The time-based curve must be identical for a tiny step and a full flick.
    for distance in [1, 9999]:
        details = page.evaluate("""async d => {
          const h = document.querySelector('.header')
          const values=[]
          const read = () => getComputedStyle(h,'::before')
          const start=read().opacity
          const event = new Promise(resolve => {
            const test=e=>{
              if (e.propertyName !== 'opacity' || e.pseudoElement !== '::before') return
              h.removeEventListener('transitionend',test)
              resolve(e.elapsedTime)
            }
            h.addEventListener('transitionend',test)
            setTimeout(()=>{h.removeEventListener('transitionend',test);resolve(null)}, 3500)
          })
          scrollTo(0,d)
          const firstScroll = await new Promise(r => addEventListener('scroll', () =>
            r(h.hasAttribute('data-scrolled')), {once:true}))
          function sample(){values.push(Number(read().opacity));if(values.length<200 && values.at(-1)<1)requestAnimationFrame(sample)}
          requestAnimationFrame(sample)
          const elapsed=await event
          return {start, firstScroll, delay:read().transitionDelay, duration:read().transitionDuration,
            elapsed, end: read().opacity, filter:read().backdropFilter || read().webkitBackdropFilter,
            partial: values.filter(n=>n>0&&n<1).length}
        }""", distance)
        assert details['start'] == '0' and details['end'] == '1' and details['firstScroll'], details
        assert details['delay'] == '0s' and details['duration'] == '0.22s', details
        assert details['elapsed'] and abs(details['elapsed'] - .22) < .002, details
        assert 'blur(' in details['filter'], details
        print(browser.browser_type.name, width, 'scroll', distance, details, flush=True)
        if distance == 1:
            page.evaluate('scrollTo(0,0)')
            page.wait_for_function("getComputedStyle(firstBar,'::before').opacity === '0'")

    pos = page.evaluate('scrollY')
    assert pos > 20
    if touch:
        # Compare transforms, opacity, and actual device-space bounds through
        # the entire tap. A change in active navigation underline is expected.
        page.evaluate("""() => {
          window.samples = new Set()
          window.checkBrand = () => {
            const img = document.querySelector('.signature img')
            const b=img.getBoundingClientRect(), h=firstBar.getBoundingClientRect()
            const sig=getComputedStyle(img.parentNode)
            samples.add(JSON.stringify([b.x,b.y,b.width,b.height,h.x,h.y,h.height,
              getComputedStyle(img.closest('a')).opacity,sig.transform,sig.opacity]))
          }
          checkBrand()
          for (const name of ['touchstart','pointerdown','pointerup','click']) {
            firstBar.addEventListener(name,checkBrand, {passive:true})
          }
        }""")
        brand.tap()
        expect(home).to_be_visible()
        page.wait_for_timeout(350)
        samples = page.evaluate("checkBrand();[...samples]")
        assert len(samples) == 1, samples
        expect(page.locator('.signature canvas')).to_be_visible()
    else:
        bar = page.locator('.header').bounding_box()
        before = nav.first.bounding_box()
        brand.hover()
        expect(page.locator('.signature canvas')).to_be_visible()
        assert bar == page.locator('.header').bounding_box() and before == nav.first.bounding_box()
        brand.click()
        expect(home).to_be_visible()

    expect(selected).to_have_attribute('data-id', 'preview-02')
    assert page.evaluate('''() => firstHome === document.querySelector('.showcase') &&
      firstPics.every((p,i) => p === document.querySelectorAll('.plane img')[i] && p.complete) &&
      !document.querySelector('.showcase .media[data-running]') && origGrid.isConnected''')
    page.wait_for_function('scrollY===0')
    page.go_back()
    page.wait_for_function('pos=>Math.abs(scrollY-pos)<2', arg=pos)
    assert page.evaluate('origGrid === document.querySelector(".work-grid")')
    for index, name in [(2, 'pricing'), (3, 'contact'), (0, 'home'), (1, 'portfolio'), (0, 'home')]:
        nav.nth(index).click()
        expect(page.locator('main')).to_have_attribute('data-route', name)
    assert page.evaluate('''() => wave === fold.getAnimations()[0] && wave.currentTime > firstPhase &&
      firstBar === document.querySelector('.header') && window.firstHome === document.querySelector('.showcase') &&
      origGrid===document.querySelector('.work-grid') && reveals.length >= 3''')
    page.emulate_media(reduced_motion='reduce')
    expect(page).to_have_title('__reverse')
    expect(page.locator('.signature canvas')).to_be_hidden()
    page.wait_for_function("fold.getAnimations().length === 0")
    nav.nth(1).click()
    expect(page.locator('.portfolio')).to_be_visible()
    assert page.evaluate("""!document.getAnimations().some(a=>a.animationName==='enter-section')""")
    page.evaluate('scrollTo(0,500)')
    page.wait_for_function("getComputedStyle(firstBar,'::before').opacity === '1'")
    print('OK', browser.browser_type.name, width, height, 'identity, state, passive motion, tap, history, reduced motion', flush=True)
    page.close()


def check_price_fonts(browser):
    for lang in ('en', 'ru'):
        page = browser.new_page(viewport=dict(width=390, height=665), is_mobile=True, has_touch=True)
        page.add_init_script(f"localStorage.setItem('reverse.language', '{lang}')")
        page.goto(BASE)
        page.wait_for_selector('.header')
        page.evaluate('document.fonts.ready')
        assert page.evaluate("""[...document.fonts].some(face =>
            face.family.includes('Price figures') && face.status === 'loaded')""")
        late = []
        page.on('request', lambda req: late.append(req.url) if req.resource_type == 'font' else None)
        page.locator('.header nav a').nth(2).tap()
        page.wait_for_selector('.price')
        page.evaluate('document.fonts.ready')
        assert not late, late
        expect(page.locator('.price').first).to_contain_text('₽')
        print('OK', browser.browser_type.name, lang, 'pricing fonts ready on home', flush=True)
        page.close()


def check_mobile_boundary(browser):
    # Exercise changes in available height at a fixed phone width. This tests
    # page geometry, independent of the platform's native rubber band physics.
    page = browser.new_page(viewport=dict(width=390, height=640), is_mobile=True, has_touch=True)
    for route in ('portfolio', 'pricing'):
        page.goto(BASE + route + '/')
        page.wait_for_selector('.work-grid, .services')
        page.evaluate('document.fonts.ready')
        page.wait_for_timeout(350)
        page.evaluate('scrollTo(0, document.documentElement.scrollHeight)')
        positions = set()
        for height in (640, 700, 732, 754, 732, 640):
            page.set_viewport_size(dict(width=390, height=height))
            positions.add(tuple(page.evaluate("""async () => {
                await new Promise(requestAnimationFrame)
                const footer = document.querySelector('.footer')
                return [document.scrollingElement.scrollHeight, footer.offsetTop, footer.offsetHeight]
            }""")))
        assert len(positions) == 1, (route, positions)
        print('OK', browser.browser_type.name, route, 'stable mobile footer', positions, flush=True)
    page.close()


def check_continuous_drag(browser):
    page = browser.new_page(viewport=dict(width=390, height=640), is_mobile=True, has_touch=True)
    session = page.context.new_cdp_session(page)

    def send(kind, y=None):
        points = [] if y is None else [dict(x=192, y=y)]
        session.send('Input.dispatchTouchEvent', dict(type=kind, touchPoints=points))

    for route in ('portfolio', 'pricing'):
        page.goto(BASE + route + '/')
        page.wait_for_selector('.work-grid, .services')
        page.evaluate('document.fonts.ready')
        page.wait_for_timeout(350)
        page.evaluate("""() => {
            window.interruptions = []
            const root = document.scrollingElement
            window.watch = () => {
                if (getComputedStyle(root).overscrollBehaviorY !== 'auto') interruptions.push('overscroll')
                if (Math.abs(document.querySelector('.header').getBoundingClientRect().top) > 1)
                    interruptions.push('header')
                requestAnimationFrame(watch)
            }
            for (const type of ['touchstart','touchmove','touchend'])
                window.addEventListener(type, ev => {
                    if (ev.defaultPrevented) interruptions.push(type)
                }, {passive: true})
            scrollTo(0, root.scrollHeight - innerHeight - 130)
            watch()
        }""")
        send('touchStart', 565)
        for y in range(545, 315, -20):
            send('touchMove', y)
        page.wait_for_timeout(620)
        assert page.evaluate('Math.abs(scrollY+innerHeight-document.scrollingElement.scrollHeight)<2')
        for y in range(305, 145, -20):
            send('touchMove', y)
        for y in range(185, 525, 20):
            send('touchMove', y)
        send('touchEnd')
        assert page.evaluate('scrollY+innerHeight < document.scrollingElement.scrollHeight - 50')
        assert page.evaluate('interruptions') == []
        print('OK', route, 'drag, pause, continue, reverse without lifting', flush=True)
    page.close()


with sync_playwright() as pw:
    for engine in (pw.chromium, pw.webkit):
        path = os.getenv('CHROME_BIN') if engine == pw.chromium else engine.executable_path
        browser = engine.launch(executable_path=path)
        try:
            check_price_fonts(browser)
            check_mobile_boundary(browser)
            if engine == pw.chromium:
                check_continuous_drag(browser)
            for viewport in ((390, 665, True), (1366, 768, False)):
                run(browser, *viewport)
        finally:
            browser.close()
    assert not errors, errors
