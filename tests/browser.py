"""End-to-end tests for the ten-sample catalogue.

Run against the review server via python tests/browser.py 4173, or pass a
complete URL (including a Pages project prefix or an offline #/ router).
Use CHROME_CHANNEL=chromium for Playwright's own Chromium installation.
"""
import os
import re
import sys
from playwright.sync_api import expect, sync_playwright

target = sys.argv[1] if len(sys.argv) > 1 else '4173'
BASE = (f'http://127.0.0.1:{target}/' if target.isdigit() else target.rstrip('/') + '/')
ACTIVE = '.plane[data-selected]'
VISIBLE = '.plane:not([hidden])'
NAV = '.header nav a'
LANGUAGE = '.languages button'
ARROWS = '.viewer .neighbor'
ERRORS = []


def new_page(browser, width, height, touch=False):
    page = browser.new_page(viewport=dict(width=width, height=height),
                            is_mobile=touch, has_touch=touch)
    page.set_default_timeout(7000)
    page.on('pageerror', lambda e: ERRORS.append(f'{page.url}: {e}'))

    def response(r):
        if r.status >= 400 and r.request.resource_type in ('script', 'stylesheet', 'font', 'image', 'media'):
            ERRORS.append(f'{r.status}: {r.url[:150]}')

    page.on('response', response)
    return page


def at(page, path):
    # Pages may canonicalize /portfolio to /portfolio/ when loading from disk.
    slug, _, query = path.partition('?')
    suffix = re.escape('?' + query) if query else ''
    expect(page).to_have_url(re.compile('^' + re.escape((BASE + slug).rstrip('/')) + '/?' + suffix + '$'))


def visit(page, path=''):
    page.goto('about:blank')
    response = page.goto(BASE + path, wait_until='domcontentloaded')
    if response and path != 'portfolio/no-such-id':
        assert response.ok, (page.url, response.status)
    expect(page.locator('.header')).to_be_visible()
    page.evaluate('document.fonts.ready')
    at(page, path)


def center(locator):
    box = locator.bounding_box()
    assert box, locator
    return box['x'] + box['width'] / 2, box['y'] + box['height'] / 2


def wait_for_entry(section):
    # The section moves 5 px on entry. Measure after that finite animation,
    # without waiting for any looping artwork inside it.
    section.evaluate("""el => Promise.all(el.getAnimations()
        .filter(a => a.animationName === 'enter-section').map(a => a.finished))""")


def activate(locator, touch):
    if touch:
        locator.tap()
    else:
        locator.click()


def check_center(page, index):
    expect(page.locator(ACTIVE)).to_have_attribute('data-id', f'preview-{index:02}')
    x, _ = center(page.locator(ACTIVE))
    assert abs(x - page.viewport_size['width'] / 2) < 2, (index, x)
    at(page, '')


def home(page):
    visit(page)
    check_center(page, 1)


def check_header(page):
    links = page.locator(NAV)
    expect(links).to_have_count(4)
    expect(page.locator('.brand img')).to_have_attribute('alt', 'byreverse')
    title = page.title()
    assert re.fullmatch(r'[a-z0-9_/:]{9}', title), title
    expect(page.locator('footer')).to_contain_text('made by reverse')
    expect(page.locator(LANGUAGE)).to_have_count(1)
    expect(page.locator(NAV + '[aria-current="page"]')).to_have_count(1)
    expect(links.first).to_have_css('text-transform', 'uppercase')
    # A sticky bar can look visible but still be covered by an overlay.
    problems = page.locator(f'.header .brand, {NAV}, {LANGUAGE}').evaluate_all("""nodes => {
      const bad = []
      const boxes = nodes.map(node => node.getBoundingClientRect())
      boxes.forEach(({x, y, width, height}, i) => {
        if (x < -1 || y < -1 || x + width > innerWidth + 1 || y + height > innerHeight + 1 ||
            !nodes[i].contains(document.elementFromPoint(x + width / 2, y + height / 2)))
          bad.push(nodes[i].outerHTML.slice(0, 100))
        for (const other of boxes.slice(0, i)) {
          if (other.left < x + width - 1 && x < other.right - 1 &&
              other.top < y + height - 1 && y < other.bottom - 1) bad.push([i, x, y, other])
        }
      })
      return bad
    }""")
    assert not problems, (page.viewport_size, page.url, problems)
    check_width(page)


def check_width(page):
    width, content = page.evaluate('[document.documentElement.clientWidth, document.documentElement.scrollWidth]')
    assert content <= width + 1, (page.url, width, content)


def check_section(page):
    check_header(page)
    duplicate = page.locator('main h1').evaluate_all("""nodes => {
      const forbidden = [...document.querySelectorAll('.header nav a')]
        .map(n => n.innerText.trim().toUpperCase())
      forbidden.push('FORMATS & PRICING', 'ФОРМАТЫ И ЦЕНЫ', 'GET IN TOUCH', 'СВЯЗАТЬСЯ')
      return nodes.some(n => n.getBoundingClientRect().height > 2 &&
          forbidden.includes(n.innerText.trim().toUpperCase()))
    }""")
    assert not duplicate, page.url
    expect(page.locator('footer')).to_contain_text('©')
    expect(page.locator('footer a, footer button')).to_have_count(0)


def tap_and_back(page, item, touch=False):
    activate(page.locator(f'.plane[data-id=preview-{item:02}] a'), touch)
    at(page, f'portfolio/preview-{item:02}')
    expect(page.locator('.viewer-item')).to_be_visible()
    activate(page.locator('.back-works'), touch)
    check_center(page, 1)


def keyboard(page):
    home(page)
    expect(page.locator(VISIBLE)).to_have_count(5)
    expect(page.locator('html')).to_have_attribute('lang', 'en')
    check_header(page)
    logo = page.locator('.brand')
    before = logo.bounding_box()
    logo.hover()
    page.mouse.move(0, 0)
    logo.evaluate("""node => Promise.allSettled(node.getAnimations({subtree:true})
        .filter(a => a.effect.getTiming().iterations !== Infinity).map(a => a.finished))""")
    assert logo.bounding_box() == before
    for item in (9, 10, 1, 2, 3):
        tap_and_back(page, item)
    page.keyboard.press('ArrowLeft')
    check_center(page, 10)
    expect(page.locator(ACTIVE + ' a')).to_be_focused()
    page.keyboard.press('Enter')
    at(page, 'portfolio/preview-10')
    assert page.url.endswith('/preview-10/'), 'Pages would redirect on refresh'
    response = page.reload(wait_until='domcontentloaded')
    assert not response or response.ok
    expect(page.locator('.viewer-item')).to_be_visible()
    page.locator('.back-works').click()
    check_center(page, 10)
    for _ in range(5):
        page.go_forward()
        at(page, 'portfolio/preview-10')
        page.go_back()
        check_center(page, 10)

    page.locator('.dial button').last.click()
    check_center(page, 1)
    for arrow in ('Left', 'Right', 'Right', 'Left', 'Right'):
        page.keyboard.press('Arrow' + arrow)
    check_center(page, 2)
    page.locator(LANGUAGE).click()
    expect(page.locator('html')).to_have_attribute('lang', 'ru')
    check_center(page, 2)
    expect(page.locator('.showcase h1')).to_have_css('text-transform', 'uppercase')
    expect(page.locator('.showcase h1')).to_have_text('Оформление Steam на любой вкус')
    page.locator(ACTIVE + ' .playback').click()
    expect(page.locator('.media[data-running]')).to_have_count(0)
    page.locator(ACTIVE + ' .playback').click()
    expect(page.locator('.media[data-running]')).to_have_count(1)
    print('OK desktop, side taps, wrap, language, playback, Back and Forward', flush=True)


def drag(page):
    home(page)
    mouse = page.mouse
    stage = page.locator('.stage')
    x, y = center(stage)
    pitch = stage.bounding_box()['width']

    def swipe(distance, steps=10, stop=True, dy=0):
        mouse.move(x, y)
        mouse.down()
        mouse.move(x - distance * pitch, y + dy, steps=steps)
        if stop:
            # Release after the momentum sampler expires.
            page.wait_for_timeout(145)
        mouse.up()

    swipe(.85)
    check_center(page, 2)
    assert page.locator(VISIBLE + ' .media').evaluate_all(
        "elements => elements.every(el => getComputedStyle(el).opacity === '1')")
    swipe(-.34, steps=4, dy=5)
    check_center(page, 2)
    swipe(1, steps=3, stop=False)
    page.wait_for_timeout(55)
    mouse.move(x, y)
    mouse.down()
    node = page.locator(VISIBLE).first
    position = node.evaluate('el => el.style.transform')
    page.wait_for_timeout(150)
    assert position == node.evaluate('el => el.style.transform')
    mouse.move(x + pitch * .8, y, steps=5)
    mouse.move(x + pitch * .3, y, steps=3)
    page.wait_for_timeout(140)
    mouse.up()
    expect(page.locator(ACTIVE)).to_have_count(1)
    at(page, '')
    home(page)
    swipe(1.6, steps=3, stop=False)
    # A strong throw may wrap the entire catalogue. Check the coast itself.
    page.wait_for_timeout(180)
    assert page.locator(ACTIVE).count() == 0
    expect(page.locator(ACTIVE)).to_have_count(1)
    after = int(page.locator(ACTIVE).get_attribute('data-id').split('-')[1])
    swipe(.86, dy=-y + 10)
    check_center(page, after % 10 + 1)
    page.locator(ACTIVE + ' a').click()
    expect(page.locator('.viewer')).to_be_visible()
    print('OK drag, stale velocity, reversal, re-grab, hard flick, release outside', flush=True)


def dial(page):
    home(page)
    page.locator('.dial button').first.click(trial=True)
    x, y = center(page.locator('.dial'))
    page.mouse.move(x + 80, y)
    page.mouse.down()
    page.mouse.move(x - 80, y, steps=14)
    page.wait_for_timeout(140)
    page.mouse.up()
    check_center(page, 5)
    page.locator('.dial button').first.click()
    check_center(page, 4)
    page.locator(ACTIVE + ' a').focus()
    page.keyboard.press('ArrowRight')
    page.keyboard.press('Enter')
    at(page, 'portfolio/preview-05')
    # A key pressed immediately after opening the viewer must not be lost.
    page.keyboard.press('ArrowRight')
    at(page, 'portfolio/preview-06')
    page.locator(ARROWS).last.click()
    at(page, 'portfolio/preview-07')
    page.locator('.back-works').click()
    check_center(page, 5)
    print('OK dial scrub, single step and fast keyboard selection', flush=True)


def grid(page):
    tiles = page.locator('.tile')
    expect(tiles).to_have_count(10)
    expect(page.locator('.layout-switch')).to_have_count(0)
    if page.evaluate('scrollY === 0'):
        page.wait_for_function("getComputedStyle(document.querySelector('.header'),'::before').opacity==='0'")
    check_section(page)
    bar = page.locator('.header').bounding_box()
    width, height = page.evaluate('[innerWidth, innerHeight]')
    rects = tiles.evaluate_all("tiles => tiles.map(t => t.getBoundingClientRect().toJSON())")
    # Inspect the rendered columns, regardless of CSS grid or flex implementation.
    columns = sorted(set(round(r['x']) for r in rects))
    assert len(columns) == 2, (width, columns)
    for x in columns:
        items = sorted((r for r in rects if round(r['x']) == x), key=lambda r: r['top'])
        assert len(items) == 5
        assert items[0]['top'] > bar['y'] + bar['height'] and items[0]['bottom'] < height, (width, bar, items[0])
        for r in items:
            assert r['height'] < height - bar['height'] and r['width'] > 0, (width, height, r)
            assert 614 / 900 - .005 <= r['width'] / r['height'] <= 614 / 700 + .005, r
            if width >= 1100:
                assert r['width'] < width * .4, (width, r['width'])
        assert all(a['bottom'] < b['top'] for a, b in zip(items, items[1:])), items
    left, right = min(r['x'] for r in rects), max(r['right'] for r in rects)
    assert left > 0 and abs(left + right - width) < 3, (left, right, width)


def grid_roundtrip(page, touch=False):
    wait_for_entry(page.locator('.portfolio'))
    tile = page.locator('.tile').nth(4)
    tile.evaluate("el => el.scrollIntoView({block:'center', behavior:'instant'})")
    page.wait_for_function('window.scrollY > 0')
    page.wait_for_function("""() => document.querySelectorAll('.tile')[4]
        .querySelector('.media-frame img')?.naturalWidth === 614""")
    check_header(page)
    pos = page.evaluate('window.scrollY')
    img = tile.locator('.media-frame img').first.element_handle()
    link = tile.locator('a')
    activate(link, touch)
    at(page, 'portfolio/preview-05')
    expect(page.locator('.viewer-item')).to_be_visible()
    expect(page.locator('.view-switch')).to_have_count(0)
    assert img.evaluate("n => n.isConnected && !!n.closest('[inert], [hidden]')"), 'grid not preserved or interactive behind detail'
    viewer(page, touch)
    activate(page.locator('.viewer-actions .back-works'), touch)
    at(page, 'portfolio')
    page.wait_for_function('pos => Math.abs(window.scrollY - pos) < 2', arg=pos)
    assert img.evaluate("""node => node === document.querySelectorAll('.tile')[4].querySelector('img') &&
        node.complete && node.naturalWidth === 614 && !node.closest('[inert], [hidden]') &&
        getComputedStyle(node.closest('.media')).opacity === '1'"""), 'card remounted or hidden on return'
    check_header(page)

    activate(link, touch)
    expect(page.locator('.viewer')).to_be_visible()
    page.go_back()
    at(page, 'portfolio')
    page.wait_for_function('pos => Math.abs(window.scrollY - pos) < 2', arg=pos)
    assert img.evaluate("node => node === document.querySelectorAll('.tile')[4].querySelector('img')")
    page.go_forward()
    at(page, 'portfolio/preview-05')
    activate(page.locator('.viewer-actions .primary'), touch)
    at(page, 'contact')
    check_order(page)
    print('OK mixed artwork sizes, fixed controls, retained grid, scroll and new order', page.viewport_size, flush=True)


def check_viewer_layout(page):
    expect(page.locator('.viewer-actions .primary')).to_be_visible()
    check_header(page)
    failures = page.evaluate("""() => {
      const top = document.querySelector('.header').getBoundingClientRect().bottom
      const order = document.querySelector('.viewer-actions .primary').getBoundingClientRect()
      const back = document.querySelector('.back-works').getBoundingClientRect()
      const axis = r => r.x + r.width / 2
      if (order.bottom > back.top || Math.abs(axis(order) - axis(back)) > 1 ||
          Math.abs(axis(order) - innerWidth/2) > 2) return ['misaligned viewer controls']
      const elements = [...document.querySelectorAll('.viewer-item, .viewer-actions a, .neighbor')]
      const boxes = elements.map(el => el.getBoundingClientRect())
      return boxes.filter(({x, y, width, height}, i) =>
        !width || !height || x < -1 || y < top - 1 ||
        x + width > innerWidth + 1 || y + height > innerHeight + 1 ||
        boxes.slice(0, i).some(b => b.left < x + width - 1 && x < b.right - 1 &&
          b.top < y + height - 1 && y < b.bottom - 1))
    }""")
    assert not failures, (page.viewport_size, failures)


def viewer(page, touch):
    wait_for_entry(page.locator('.viewer'))
    check_viewer_layout(page)
    neighbors = page.locator(ARROWS)
    expect(neighbors).to_have_count(2)
    lang = page.locator('html').get_attribute('lang')
    expected = ('Назад', 'Сделать заказ') if lang == 'ru' else ('Back', 'Place order')
    expect(page.locator('.viewer-actions .back-works')).to_have_text(expected[0])
    expect(page.locator('.viewer-actions .primary')).to_have_text(expected[1])
    handles = neighbors.element_handles()
    icons = neighbors.locator('svg').element_handles()
    assert len(icons) == 2
    start = [center(n) for n in icons]
    sizes = set()

    def detail(index):
        at(page, f'portfolio/preview-{index:02}')
        # The previous image can legitimately remain until the new one decodes.
        page.wait_for_function("""i => {
          const gallery = document.querySelectorAll('.tile')[i - 1]
          const viewer = document.querySelector('.viewer-item')
          const image = viewer?.querySelector('img')
          return image?.naturalWidth === 614 && image.naturalHeight >= 700 && image.naturalHeight <= 900 &&
            Math.abs(image.naturalWidth/image.naturalHeight - Number(gallery.style.getPropertyValue('--ratio'))) < .001 &&
            viewer.querySelector('[aria-label]')?.getAttribute('aria-label') &&
            gallery.querySelector('a').getAttribute('aria-label').includes(
              viewer.querySelector('[aria-label]').getAttribute('aria-label'))
        }""", arg=index)
        sizes.add(page.locator('.viewer-item img').first.evaluate('el => el.naturalHeight'))
        assert page.evaluate("""({nodes, icons, selector}) => nodes.every(
            (n,i) => n === document.querySelectorAll(selector)[i] && n.querySelector('svg') === icons[i])""",
            {'nodes': handles, 'icons': icons, 'selector': ARROWS}), 'neighbor element was replaced'
        for node, (x, y) in zip(icons, start):
            now_x, now_y = center(node)
            assert abs(now_x - x) <= 1 and abs(now_y - y) <= 1, (index, start, now_x, now_y)
        check_width(page)

    detail(5)
    for index in (6, 7, 8, 9, 10, 1, 2, 3, 4, 5):
        activate(neighbors.last, touch)
        detail(index)
    assert min(sizes) == 700 and max(sizes) == 900, sizes
    activate(neighbors.first, touch)
    detail(4)
    page.keyboard.press('ArrowRight')
    detail(5)
    page.keyboard.press('ArrowLeft')
    detail(4)
    page.keyboard.press('ArrowRight')
    detail(5)


def check_order(page, service=None):
    expect(page.locator('.contact')).to_be_visible()
    ru = page.locator('html').get_attribute('lang') == 'ru'
    expect(page.locator('.contact h1')).to_contain_text('Индивидуальный заказ' if ru else 'Custom artwork')
    expect(page.locator('.contact .process')).to_contain_text('с нуля' if ru else 'from scratch')
    expect(page.locator('.contact .media, .contact .thumbnail, .contact a[href*="example="]')).to_have_count(0)
    channels = page.locator('.destinations a')
    if channels.count():
        for channel in channels.all():
            expect(channel).to_have_attribute('href', re.compile(r'^https://'))
    else:
        expect(page.locator('.availability')).to_be_visible()
    if service:
        expect(page.locator('.selection h2')).to_have_text(service)
    else:
        expect(page.locator('.contact .selection h2')).to_have_count(0)
    check_section(page)


def pricing(page):
    expect(page.locator('.service')).to_have_count(4)
    check_section(page)
    for row in page.locator('.service').all():
        price = row.locator('strong').bounding_box()
        link = row.locator('.order-link').bounding_box()
        assert price and link
        assert (price['x'] + price['width'] <= link['x'] or price['y'] + price['height'] <= link['y']), (
            page.viewport_size, price, link)


def pages(page):
    # A deep link, even when opened after visiting Home, has no source entry.
    visit(page, 'portfolio/preview-05')
    page.locator(ARROWS).first.click()
    at(page, 'portfolio/preview-04')
    page.locator('.back-works').click()
    at(page, 'portfolio')
    expect(page.locator('.work-grid')).to_be_visible()

    visit(page, 'portfolio')
    expect(page.locator('html')).to_have_attribute('lang', 'ru')
    grid(page)
    grid_roundtrip(page)
    page.locator(LANGUAGE).click()
    page.reload(wait_until='domcontentloaded')
    expect(page.locator('html')).to_have_attribute('lang', 'en')
    check_order(page)
    page.locator(NAV).nth(2).click()
    at(page, 'pricing')
    pricing(page)
    for idx, service in enumerate(('featured', 'artwork', 'workshop', 'profile')):
        price = ('From 990 ₽', 'From 1,490 ₽', 'From 1,990 ₽', 'Individual quote')[idx]
        row = page.locator('.service').nth(idx)
        expect(row.locator('strong')).to_have_text(price)
        name = row.locator('h2').text_content()
        row.locator('.order-link').click()
        at(page, 'contact?service=' + service)
        check_order(page, name)
        page.go_back()
        at(page, 'pricing')
    # Even bookmarks made by the previous version must not attach an artwork.
    visit(page, 'contact?service=workshop&example=preview-03')
    check_order(page, 'Workshop Showcase')
    visit(page, 'contact?example=preview-01')
    check_order(page)
    visit(page, 'portfolio/no-such-id')
    expect(page.locator('h1')).to_have_text('Artwork not found')
    expect(page.locator('.drum, .viewer')).to_have_count(0)
    print('OK language persistence, all formats, legacy links and missing artwork', flush=True)


def touch(browser):
    page = new_page(browser, 390, 844, touch=True)
    home(page)
    expect(page.locator(VISIBLE)).to_have_count(3)
    left, main, right = sorted(page.locator(VISIBLE + ' .plane-face').evaluate_all(
        'items => items.map(el => el.getBoundingClientRect().toJSON())'), key=lambda r: r['x'])
    assert .35 < main['width'] / page.viewport_size['width'] < .58
    for gap in (main['left'] - left['right'], right['left'] - main['right']):
        assert 0 < gap < main['width'] * .16, gap
    assert min(left['height'], right['height']) > .75 * main['height']
    for item in (10, 2, 1):
        tap_and_back(page, item, touch=True)
    page.locator(ACTIVE + ' a').tap(trial=True)
    session = page.context.new_cdp_session(page)

    def gesture(event, x=None, y=None):
        points = [] if x is None else [{'x': x, 'y': y, 'id': 0}]
        session.send('Input.dispatchTouchEvent', dict(type=event, touchPoints=points))

    # Give the page room to scroll. A diagonal start must not cancel the drag.
    overflow = page.add_style_tag(content='body { padding-bottom: 500px }')
    assert page.evaluate('document.scrollingElement.scrollHeight > innerHeight')
    x, y = center(page.locator('.stage'))
    gesture('touchStart', x + 65, y)
    gesture('touchMove', x + 63, y - 32)
    for dx in range(55, -66, -10):
        gesture('touchMove', x + dx, y - 45)
    page.wait_for_timeout(140)
    gesture('touchEnd')
    check_center(page, 2)
    assert page.evaluate('scrollY') == 0
    gesture('touchStart', x - 35, y)
    gesture('touchMove', x + 12, y)
    gesture('touchCancel')
    check_center(page, 2)
    x, y = center(page.locator('.dial'))
    gesture('touchStart', x + 40, y)
    gesture('touchMove', x + 38, y - 32)
    for dx in range(30, -41, -10):
        gesture('touchMove', x + dx, y - 40)
    page.wait_for_timeout(150)
    gesture('touchEnd')
    check_center(page, 4)
    assert page.evaluate('scrollY') == 0
    overflow.evaluate('style => style.remove()')
    page.emulate_media(reduced_motion='reduce')
    expect(page.locator('.media[data-running]')).to_have_count(0)
    page.locator('.dial button').first.tap()
    check_center(page, 3)
    page.locator(ACTIVE + ' .playback').tap()
    expect(page.locator('.media[data-running]')).to_have_count(1)
    page.locator(ACTIVE + ' .playback').tap()
    expect(page.locator('.media[data-running]')).to_have_count(0)
    link = page.locator('.drum-actions .portfolio-link')
    expect(link.locator('svg')).to_have_count(0)
    expect(link).to_have_css('text-transform', 'uppercase')
    link.tap()
    at(page, 'portfolio')
    grid(page)
    grid_roundtrip(page, touch=True)
    print('OK touch, cancellation, reduced motion and manual playback', flush=True)
    page.close()


def responsive(browser):
    page = new_page(browser, 320, 568)
    home(page)
    fold = page.locator('.atmosphere .fold-high').element_handle()
    header = page.locator('.header').element_handle()
    for width, height in ((320, 568), (360, 740), (430, 932), (568, 320), (667, 375),
                          (844, 390), (768, 1024), (1024, 768), (1280, 720), (1920, 1080)):
        page.set_viewport_size(dict(width=width, height=height))
        page.mouse.move(0, 0)
        page.evaluate('document.fonts.ready')
        for lang in ('en', 'ru'):
            if page.locator('html').get_attribute('lang') != lang:
                page.locator(LANGUAGE).click()
                expect(page.locator('html')).to_have_attribute('lang', lang)
            check_header(page)
            # Exercise the reported path from deep in the grid, both directly
            # to home and through pricing. Navigation must stay reachable.
            page.locator(NAV).nth(1).click()
            at(page, 'portfolio')
            grid(page)
            page.evaluate("window.scrollTo({top:document.body.scrollHeight,behavior:'instant'})")
            page.wait_for_function('window.scrollY > 0')
            check_header(page)
            page.wait_for_function("getComputedStyle(document.querySelector('.header'),'::before').opacity==='1'")
            assert page.locator('.header').evaluate("""h => {
                const s=getComputedStyle(h,'::before')
                return s.backdropFilter.includes('blur(') && s.opacity==='1'
            }""")
            expect(page.locator('footer')).to_be_in_viewport()
            if lang == 'ru':
                page.locator(NAV).nth(2).click()
                at(page, 'pricing')
                pricing(page)
            page.locator(NAV).first.click()
            at(page, '')
            expect(page.locator(ACTIVE)).to_be_visible()
            page.wait_for_function('window.scrollY === 0')
            assert fold.evaluate("el => el === document.querySelector('.atmosphere .fold-high') && el.clientWidth > 0")
            assert header.evaluate("el => el === document.querySelector('.header')")
        page.locator(ACTIVE + ' a').click()
        at(page, 'portfolio/preview-01')
        check_viewer_layout(page)
        page.locator('.back-works').click()
        check_center(page, 1)
        page.locator(NAV).nth(3).click()
        at(page, 'contact')
        check_order(page)
        page.locator(NAV).first.click()
        expect(page.locator(ACTIVE)).to_be_visible()
        print(f'OK {width}x{height}, EN and RU layouts, deep scroll and persistent navigation', flush=True)
    page.close()


if __name__ == '__main__':
    with sync_playwright() as pw:
        binary = os.getenv('CHROME_BIN')
        browser = pw.chromium.launch(executable_path=binary, headless=True) if binary else pw.chromium.launch(
            channel=os.getenv('CHROME_CHANNEL', 'chrome'), headless=True)
        try:
            desktop = new_page(browser, 1366, 768)
            keyboard(desktop)
            drag(desktop)
            dial(desktop)
            pages(desktop)
            desktop.close()
            touch(browser)
            responsive(browser)
        finally:
            browser.close()
        assert not ERRORS, ERRORS
