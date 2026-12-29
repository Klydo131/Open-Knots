"""Measures every movement in the app, on a processor made four times slower. Needs Playwright, and the server on port 4876.

A frame has 16.7 ms at 60 frames a second. "Work" is what the page itself does for one frame: scripts, styles and layout.
"Longest" is the longest single piece of work, which is what a person feels as a hitch.
"""
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from playwright.sync_api import sync_playwright

URL = 'http://127.0.0.1:4876/'
SLOW = 4
RATE = 45  # Frames a second. Drawing is not in "work", so too much of it shows only here.
WORK, LONGEST = 10, 50  # Milliseconds. Ten is the budget for one frame in web.dev's RAIL model.


def watch(page, session, name, act, seconds=1.6):
    """Runs one action and returns the page's own work for each frame."""
    page.evaluate("""() => { window.frames = []; window.long = []; const me = window.on = {}; let last = 0;
      window.seen ??= new PerformanceObserver(list => { for (const x of list.getEntries()) window.long.push(x.duration); });
      window.seen.observe({ type: 'longtask' });
      const tick = now => { if (last) window.frames.push(now - last); last = now; if (window.on === me) requestAnimationFrame(tick); }; requestAnimationFrame(tick); }""")
    total = lambda: {x['name']: x['value'] for x in session.send('Performance.getMetrics')['metrics']}
    before, began = total(), time.monotonic()
    act()
    page.wait_for_timeout(int(seconds * 1000))
    seconds = time.monotonic() - began
    after = total()
    frames, long = page.evaluate('() => { window.on = null; window.seen.disconnect(); return [window.frames, window.long]; }')
    busy = sum(after[k] - before[k] for k in ('ScriptDuration', 'LayoutDuration', 'RecalcStyleDuration')) * 1000
    return name, busy / max(1, len(frames)), max(long, default=0), len(frames) / seconds


def start(browser, view=None):
    page = browser.new_page(viewport={'width': 1366, 'height': 768})
    page.goto(URL)
    if view:
        page.click(f'nav [data-view={view}]')
    page.wait_for_timeout(500)
    session = page.context.new_cdp_session(page)
    session.send('Performance.enable')
    session.send('Emulation.setCPUThrottlingRate', {'rate': SLOW})
    return page, session


def button(page, name):
    return page.get_by_role('button', name=name, exact=True).first


def home(browser):
    page, s = start(browser)
    yield watch(page, s, 'Home: threads at rest', lambda: None)
    yield watch(page, s, 'Home: Connect to Present', lambda: button(page, 'Present').click())
    button(page, '2D figures').scroll_into_view_if_needed()
    yield watch(page, s, 'Home: 3D to 2D', lambda: button(page, '2D figures').click())
    yield watch(page, s, 'Home: 2D to 3D', lambda: button(page, '3D shape').click())
    box = page.locator('.depth-view').bounding_box()

    def drag():
        page.mouse.move(box['x'] + 300, box['y'] + 150)
        page.mouse.down()
        for i in range(40):
            page.mouse.move(box['x'] + 300 - i * 5, box['y'] + 150)
        page.mouse.up()
    yield watch(page, s, 'Home: turning by hand', drag, .5)


def pages(browser):
    page, s = start(browser)
    for view in ('church', 'territory', 'board', 'learn', 'builder', 'studio', 'home'):
        yield watch(page, s, 'Open page: ' + view, lambda: page.click(f'nav [data-view={view}]'), .9)


def lesson(browser):
    page, s = start(browser, 'learn')
    page.locator('.learn-next button').click(); page.wait_for_timeout(800)
    show = lambda: page.locator('.tour').get_by_role('button', name='Show me').click()
    show(); page.wait_for_timeout(2000)
    yield watch(page, s, 'Lesson: waiting beside a button', lambda: None, 1.5)
    # The pointer travels for three quarters of a second and then presses, which opens the next page.
    yield watch(page, s, 'Lesson: the pointer moves', show, .6)


def board(browser):
    page, s = start(browser, 'board')
    button(page, 'See a sample').click()
    page.wait_for_timeout(1500)
    yield watch(page, s, 'Union board: Play history', lambda: button(page, 'Play history').click(), 4)
    page.keyboard.press('Escape')
    page.wait_for_timeout(300)
    button(page, 'Show on screen').click()
    page.wait_for_timeout(2500)
    for i in range(1, 9):
        yield watch(page, s, f'Live screen: scene {i + 1}', lambda: page.keyboard.press('ArrowRight'), 1.8)
    yield watch(page, s, 'Live screen: Explore', lambda: button(page, 'Explore').click(), 1)
    yield watch(page, s, 'Live screen: open a mission', lambda: page.locator('.explore-list .action').first.click(), 1)


def show(browser):
    page, s = start(browser, 'builder')
    yield watch(page, s, 'Show: begin', lambda: button(page, 'Present').click())
    for i in range(1, 9):
        yield watch(page, s, f'Show: step {i}', lambda: page.keyboard.press('ArrowRight'))
    # New figures in the middle of a show: bars move, numbers count, the headline changes.
    page.keyboard.press('Home')
    for _ in range(30):
        if page.locator('.projection-slide .canvas-slide:not(.gone)').get_by_text('Riverside welcomes').count():
            break
        page.keyboard.press('ArrowRight')
        page.wait_for_timeout(300)
    button(page, 'Live figures').click()
    page.wait_for_timeout(1500)
    box = page.locator('.live-row input').first
    for value in ('151', '96'):
        box.fill(value)
        yield watch(page, s, f'Show: a new figure, {value}', lambda: box.press('Enter'), 2)


def map_(browser):
    # Fifty-four slides, because the whole deck is drawn while the screen shrinks into its place.
    page, s = start(browser, 'builder')
    page.evaluate("""async () => {
      const { takeDeck } = await import('/builder.mjs'), { sampleProject } = await import('/layouts.mjs'), deck = sampleProject();
      await takeDeck({ title: 'Long', theme: deck.theme, tables: deck.tables, slides: Array.from({ length: 9 }, () => structuredClone(deck.slides)).flat() }); }""")
    page.click('nav [data-view=home]')
    page.click('nav [data-view=builder]')
    page.wait_for_timeout(1500)
    button(page, 'Present').click()
    page.wait_for_timeout(1500)
    yield watch(page, s, 'All slides: open', lambda: page.keyboard.press('g'), 1.2)
    assert page.locator('.slide-tile').count() >= 54
    page.wait_for_timeout(3000)
    yield watch(page, s, 'All slides: into another slide', lambda: page.locator('.slide-tile').nth(3).click(), 1.2)
    page.keyboard.press('Escape')
    page.wait_for_timeout(500)
    yield watch(page, s, 'Find: open', lambda: page.keyboard.press('Control+k'), .6)
    yield watch(page, s, 'Find: type', lambda: page.keyboard.type('chart', delay=60), .5)


def measure(part):
    with sync_playwright() as p:
        browser = p.chromium.launch()
        out = list(part(browser))
        browser.close()
        return out


if __name__ == '__main__':
    parts = {'home': home, 'pages': pages, 'lesson': lesson, 'board': board, 'show': show, 'map': map_}
    chosen = [parts[name] for name in sys.argv[1:]] or list(parts.values())
    failed = 0
    with ThreadPoolExecutor(1 if len(chosen) == 1 else 2) as pool:
        for rows in pool.map(measure, chosen):
            for name, work, longest, rate in rows:
                # A new page or scene is made before anything on it moves. It may take 75 ms on a normal processor, which is 300 here,
                # and stays under the 100 ms in which RAIL asks for an answer to a press.
                opening = name.startswith(('Open page', 'Show: begin', 'Live screen'))
                bad = work > WORK or longest > (300 if opening else LONGEST * 2) or not opening and rate < RATE
                failed += bad
                print(f"{'SLOW' if bad else 'ok  '} {name:34} work {work:5.1f} ms a frame, longest {longest:4.0f} ms, {rate:3.0f} frames a second")
    sys.exit(1 if failed else 0)
