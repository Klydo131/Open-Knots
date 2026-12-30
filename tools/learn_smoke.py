"""Plays every lesson to its end with "Show me", and checks that a practice copy never touches the real presentation. Needs Playwright and the server on port 4876."""
import sys
from pathlib import Path
from playwright.sync_api import Error, sync_playwright


def resize(page):
    # After a show the headless window can stay marked as full screen although the page has left it. Then a new size is refused.
    cdp = page.context.new_cdp_session(page); window = cdp.send('Browser.getWindowForTarget')
    if window['bounds'].get('windowState') != 'normal':
        print('window was still', window['bounds']['windowState']); cdp.send('Browser.setWindowBounds', {'windowId': window['windowId'], 'bounds': {'windowState': 'normal'}}); page.wait_for_timeout(300)
    page.set_viewport_size({'width': 1366, 'height': 900})


def main(url, shots=None, only=None):
    errors, asked = [], []
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for size, width, height in (('desktop', 1366, 900), ('phone', 390, 844)):
            if only and size != only: continue
            page = browser.new_context(viewport={'width': width, 'height': height}).new_page()
            page.set_default_timeout(9000)
            page.on('pageerror', lambda e: errors.append(str(e))); page.on('request', lambda r: asked.append(r.url)); page.on('dialog', lambda d: d.accept())
            page.goto(url)
            shot = lambda name: shots and page.screenshot(path=Path(shots) / f'learn-{size}-{name}.png')
            box = page.locator('.tour')

            # Real work first: one sentence of my own. A phone edits in a sheet, which has its own check.
            page.set_viewport_size({'width': 1366, 'height': 900})
            page.locator('nav [data-view=builder]').first.click()
            page.locator('.stage .piece.text').first.click()
            words = page.locator('.builder-panel textarea').first; words.fill('Our own words'); words.blur()
            page.get_by_text('Saved on this device at').wait_for(); page.set_viewport_size({'width': width, 'height': height})

            def play(card):
                """Presses only what the lesson box offers. Stops when the lesson says Done."""
                page.evaluate("document.querySelector('nav [data-view=learn]').click()"); page.wait_for_timeout(100)
                if card == 0: shot('page')
                title = page.locator('.lesson strong').nth(card).inner_text()
                page.locator('.lesson').nth(card).click(); box.wait_for()
                seen, last = [], None
                # The page itself notes every step, because a step can pass between two looks from here.
                page.evaluate("window.shown = new Set(); window.note ??= setInterval(() => { const m = document.querySelector('.tour-count')?.textContent.match(/(\\d+) of (\\d+)/); if (m) { shown.add(+m[1]); window.steps = +m[2]; } }, 20)")
                for _ in range(200):
                    page.wait_for_timeout(60)
                    if page.locator('dialog.theater').count(): page.keyboard.press('Escape'); continue
                    if page.locator('dialog.ask').count():
                        shot('window'); page.locator('dialog.ask').get_by_label('Download a copy').uncheck(); page.locator('dialog.ask').get_by_role('button', name='Replace figures').click(); continue
                    if not box.is_visible(): page.keyboard.press('Escape'); continue
                    count = page.locator('.tour-count').inner_text()
                    if count == 'Done' and page.locator('dialog[open]').count(): continue
                    if count == 'Done': break
                    say = page.locator('.tour-say').inner_text()
                    if say != last: last = say; seen.append(say); shot(f'{card}-{len(seen)}'); inside = page.evaluate("(() => { const r = document.querySelector('.tour').getBoundingClientRect(); return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight })()"); assert inside, (title, say)
                    if 'left' in count:
                        # The challenge is done by hand, as a person would.
                        if page.locator('[data-step=export][aria-pressed=true]').count(): page.locator('.finding').get_by_role('button', name='Go to slide').first.click(); page.wait_for_timeout(300)
                        # On a phone the words are behind Edit, or already open from the correction before.
                        area, edit = page.locator('.builder-panel textarea').first, page.locator('.quick').get_by_role('button', name='Edit')
                        if edit.is_visible(): edit.click()
                        if not area.is_visible(): continue
                        now = area.input_value()
                        area.fill('Riverside welcomes the most people' if 'most people' in now else 'Riverside visited the most homes'); area.blur(); page.wait_for_timeout(300)
                        if count.endswith('2 left'): page.locator('[data-step=export]').click()
                        continue
                    # A window may open between looking and pressing. Then the next round deals with the window.
                    try: press = box.locator('.toolbar button:visible').first; label = press.inner_text(timeout=700); press.click(timeout=700) if label != 'Skip this step' else None
                    except Error: continue
                    if label == 'Skip this step' and 'left' in page.locator('.tour-count').inner_text(): continue
                    assert label != 'Skip this step', (title, say)
                    page.wait_for_timeout(700 if label == 'Show me' else 0)
                else: raise AssertionError(('stuck', title, last))
                shot(f'{card}-done')
                # Every step was really shown. A step that is passed over in silence teaches nothing.
                missed = page.evaluate('[...Array(steps)].map((_, i) => i + 1).filter(i => !shown.has(i))')
                if size == 'desktop' and card < 3: assert missed == ([] if card != 2 else [5]), (title, missed)  # The fifth step of the challenge counts what is left.
                return title, len(seen)

            for card in range(8):
                print(size, *play(card)); assert not errors, errors
                page.evaluate("document.querySelector('nav [data-view=builder]').click()"); page.locator('[data-step=slides]').click()
                assert 'Our own words' in page.locator('.slides-strip').inner_text(), ('the real work is back after lesson', card + 1)
            box.get_by_role('button', name='Close').click()
            page.evaluate("document.querySelector('nav [data-view=learn]').click()"); page.wait_for_timeout(300)
            assert page.locator('.lesson[data-done]').count() == 8 and not page.locator('.learn-next').count(); shot('all')
            page.locator('nav [data-view=builder]').first.click(); page.locator('[data-step=slides]').click()
            page.locator('.slides-strip > button').first.click(); assert 'Our own words' in page.locator('.stage').inner_text()
            assert page.locator('.slides-strip .thumb').count() == 6

            # Leaving in the middle, by the button, by opening other work, and by closing the page.
            page.get_by_role('button', name='Show me how').first.click(); page.get_by_text('Practice copy.').wait_for()
            assert 'Our own words' not in page.locator('.stage').inner_text(); shot('practice')
            page.get_by_role('button', name='Back to my presentation').click(); box.wait_for(state='detached')
            assert 'Our own words' in page.locator('.stage').inner_text()
            page.get_by_role('button', name='Show me how').first.click(); page.get_by_text('Practice copy.').wait_for()
            page.wait_for_function('!document.fullscreenElement'); resize(page)
            page.locator('.stage .piece.text').first.click(); words = page.locator('.builder-panel textarea').first; words.fill('Only practice'); words.blur(); page.wait_for_timeout(900)
            page.reload(); page.locator('nav [data-view=builder]').first.click()
            page.locator('.stage').get_by_text('Our own words').first.wait_for(); assert not page.locator('.stage').get_by_text('Only practice').count()
            page.set_viewport_size({'width': width, 'height': height}); assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            page.close()
        assert not errors, errors
        assert all(u.startswith((url, 'blob:', 'data:')) for u in asked), 'an outside request was made'
        browser.close(); print('PASS lessons: all eight played to the end, real work untouched, desktop and phone, no outside requests')


if __name__ == '__main__': main('http://127.0.0.1:4876/', *sys.argv[1:])
