# byreverse 1.1.0

24 December 2026 · Mobile and desktop update

## Source and scope

The supplied archive contained the Markdown brief and two phone recordings. The source baseline was the public project linked in the brief, at commit `e3889d1fc0542d6c9466dc21864a0fb51484030c`. This package contains a separate, updated copy. The live site and repository were left unchanged.

Both recordings were reviewed before editing. In `IMG_7208.MOV`, the carousel held some frames and skipped ahead during the swipe. In `IMG_7210.MOV`, artwork passed underneath the unblurred header around 1.4 seconds. The center card and parts of the interface disappeared briefly around 2.9 seconds. Later returns to the portfolio showed empty cards.

## Changes

### Header and wordmark

- The header now stays fixed in a reserved space. A passive scroll listener turns on the glass layer at the first positive scroll offset. It no longer measures the first row, tracks a 32-pixel ramp or rebuilds its listeners on each page.
- A 220 ms opacity transition with zero delay reveals a constant 9 px backdrop blur, dark tint and divider. The transition reverses when the page reaches the top. A solid tint keeps the controls readable if backdrop filters are unavailable.
- The custom lowercase wordmark combines a hollow **by** with a solid, forward-leaning **reverse**. On wide screens with a fine pointer, hover or keyboard focus reveals **design** alongside it. The navigation stays in place. On touch screens the wordmark is a plain Home link. The footer carries “Design by reverse” in both languages.
- Replaced the previous favicon with a drawn lowercase **r** and a return arrow on pale lavender. The package includes the SVG, a 32 px PNG and a 180 px touch icon. The browser title, social metadata and package name use **byreverse**. The old animated tab-title scramble is gone.

### Carousel and artwork

- Preserved direct manipulation, flick momentum, the dial, keyboard steps, side-card links and manual playback. Rotation remains user-controlled.
- Pointer events record velocity samples, while a single animation-frame request applies the latest movement. Animation time advances by at most 34 ms per callback to limit abrupt skips after a stall.
- The controller updates only the visible arc, with at most three faces in compact layouts and six in wide layouts. It uses transforms and opacity in place of changing live blur filters, large gradients, stacking order and corner radii every frame.
- Split placement and perspective into separate transforms. A geometry test compares projected points and heights against the original camera calculation.
- Preserved the ten original sample designs and aspect ratios. Their runtime WebP files total 412,778 bytes. The SVG originals, grain source and rendering code are in `artwork/`. The ten small local previews remain mounted during swipes. Larger or connected catalogues keep a seven-item media window.
- A small embedded version of each design fills the card while the full image decodes. The viewer retains the previous artwork and its dimensions until the new artwork is ready.

### Background and navigation

- Baked the two original wave patterns, grain and speckles into one 196,156-byte texture. A slow, alternating drift and five independently moving points replace repeated canvas drawing. The background uses a stable viewport height and has no scroll, navigation, pointer or carousel input.
- Retain the home carousel and portfolio grid after their first visit. Inactive sections are hidden and inert. Leaving Home cancels the gesture loop and removes its keyboard listener. Leaving the artwork viewer releases its media and controls.
- Browser history restores the selected work and grid position. A 255 ms entry animation combines a short fade with 5 px of movement. The header and background sit outside that animation. The first grid rows and likely home images receive priority, with bounded preparation of other still images and posters.
- Reduced motion disables ambient drift, automatic preview animation, inertial settling and page transitions. Explicit playback controls remain available.

### Project contents

- The source, dependency lockfile, project workflow, editable artwork, fonts and licenses, icons, regression tests, built Pages files in `dist-pages/` and standalone preview in `dist-local/byreverse.html` are included.
- The default root build now follows the public site's preview rule. It displays the sample collection with `noindex` while the published catalogue is empty. The separate release build retains the empty-catalogue behavior. The existing project URL prefix and saved language preference remain compatible.
- The original project contains no published client works or enabled ordering channels. Those settings, all four prices and both languages are preserved.

## Verification

| Check | Result |
| --- | --- |
| TypeScript and builds | Passed for the root, project subdirectory, review, release and standalone outputs. |
| Unit tests | All 16 passed, covering data, catalogue validation, links, geometry, projection, wraparound, swipes, damping and timing. |
| Responsive layouts | Passed in English and Russian at 320×568, 360×740, 430×932, 568×320, 667×375, 844×390, 768×1024, 1024×768, 1280×720 and 1920×1080. |
| Interaction | Passed Chromium mouse, touch and keyboard tests, including 390×844 swipes, pointer cancellation, interrupted momentum, dial scrubbing, side links, manual playback, viewer controls, ordering links and language persistence. |
| Navigation and motion | Passed Chromium and WebKit checks at 390×665 and 1366×768. Home and grid nodes survived route changes. Back restored the scroll position. The background animation kept its identity and phase. The mobile wordmark retained its position, size and opacity through a tap. |
| Slow image delivery | Passed in both engines at 390×665 with a 3× pixel ratio. Full-size preview requests were held while the embedded versions were checked on Home and Portfolio. All ten decoded after release. |
| Distribution | All 14 static entry points and the fallback document returned the expected HTML. The standalone preview opened and navigated in both engines with HTTP and HTTPS blocked. No web requests were made. |
| Additional catalogue states | Passed a separate empty release and a simulated 25-work catalogue, including failed fetch, retry, profile switching, selection, custom pricing, seven mounted carousel images and no repeat catalogue fetch on navigation. |

### Header timing

Both browsers reported a 220 ms transition and zero delay for a 1 px movement and a single jump to the bottom. Sampling the actual CSS transition at controlled times gave the same opacity curve at both widths and both scroll distances.

| Elapsed | 0 ms | 55 ms | 110 ms | 165 ms | 219 ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| Opacity | 0 | 0.6319 | 0.8941 | 0.9802 | 1.0000 |

### Carousel timing

The test in `tests/frame_intervals.py` exercised eight consecutive Next actions at a nominal 580 ms spacing on the original and updated review builds. Results below are intervals between animation callbacks in milliseconds. Smaller intervals mean more frequent opportunities to update the screen. The 95th percentile captures longer pauses.

| Browser and viewport | Median before | Median after | 95th percentile before | 95th percentile after |
| --- | ---: | ---: | ---: | ---: |
| Chromium 158 · 390×665 | 50.1 | 16.7 | 133.3 | 16.8 |
| Chromium 158 · 1366×768 | 150.1 | 33.3 | 266.6 | 50.0 |
| WebKit 26.5 · 390×665 | 460 | 44 | 662 | 101 |
| WebKit 26.5 · 1366×768 | 946 | 58 | 2,133 | 228 |

The original carousel inserted and removed seven or eight artwork images in each run. The updated carousel inserted and removed zero in all four runs.

**Test limits.** These are single runs in headless Linux browsers at a 1× pixel ratio, with phone and desktop viewports. The original WebKit runs produced only ten and seven intervals respectively, so their tail measurements are particularly sensitive to load. WebKit still had long frames and sometimes sampled no intermediate opacity during the real-time fade, even though the controlled curve matched. These measurements cannot establish physical iPhone Safari frame rates or confirm how the browser chrome behaves on a real handset.
