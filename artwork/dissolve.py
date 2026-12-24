"""Generate complementary alpha masks for the two header labels."""
from random import Random
from PIL import Image

width, height, steps = 280, 60, 36
rng = Random(31)
sheet = Image.new("LA", (2 * width, height * (steps + 1)), (255, 0))
pixels = sheet.load()
for y in range(height):
    for x in range(width):
        # Fixed grain keeps the diagonal dissolve stable when hover reverses.
        threshold = .06 + .36*x/width + .06*y/height + .46*rng.random()
        for frame in range(steps + 1):
            alpha = round(255 * min(1, max(0, .5 + (frame/steps - threshold)/.12)))
            pixels[x, frame*height+y] = (255, 255-alpha)
            pixels[x+width, frame*height+y] = (255, alpha)
indexed = sheet.getchannel('A').point(lambda a: round(a / 17)).convert('P')
indexed.putpalette([255]*48)
indexed.save(bits=4, transparency=bytes(range(0,256,17)), fp='src/assets/dissolve.png', optimize=True)
