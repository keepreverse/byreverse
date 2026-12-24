"""Reproduce the site's web textures from the original vector artwork.
Offline authoring helper. The website itself uses the checked-in files.
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
import base64
import json
import os

artwork = Path(__file__).resolve().parent
src = artwork.parent / 'src'


def as_svg(path):
    return 'data:image/svg+xml;base64,' + base64.b64encode(path.read_bytes()).decode()


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROME_BIN'))
    page = browser.new_page()
    script = (artwork / 'textures.js').read_text().removeprefix('export const renderTextures = ')
    inputs = {p.stem: as_svg(p) for p in sorted(artwork.glob('*.svg'))}
    rendered = page.evaluate(script, inputs)
    for name, contents in rendered['result'].items():
        (src / 'assets' / (name + '.webp')).write_bytes(base64.b64decode(contents))
    thumbs = list(rendered['miniatures'].values())
    assert len(thumbs) == 10
    (src / 'data' / 'miniatures.ts').write_text(
        '// Generated from the original SVG artwork by artwork/export.py.\n' +
        'export const miniatures = ' + json.dumps(thumbs, indent=2) + ' as const\n')
    browser.close()
