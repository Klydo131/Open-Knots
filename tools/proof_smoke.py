"""Tries Check slides in Builder: a wrong figure is pointed out, put right, undone and accepted. Needs Playwright and the server on port 4876."""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright


def main(url, shots=None):
    errors, asked = [], []
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_context(viewport={'width': 1366, 'height': 900}).new_page()
        page.set_default_timeout(8000)
        page.on('pageerror', lambda e: errors.append(str(e))); page.on('request', lambda r: asked.append(r.url)); page.on('dialog', lambda d: d.accept())
        page.goto(url)
        press = lambda name: page.get_by_role('button', name=name, exact=True).first.click()
        shot = lambda name: shots and page.screenshot(path=Path(shots) / (name + '.png'), full_page=True)
        page.locator('nav [data-view=builder]').first.click()
        page.locator('.slides-strip .action').nth(2).click()
        page.wait_for_timeout(900); assert not page.locator('.finding').count(), 'the sample has nothing to say'
        words = page.locator('.stage .piece.text').filter(has_text='143 came'); words.click()
        box = page.locator('.builder-panel textarea').first; box.fill('134 came to the worship service.'); box.blur()
        page.get_by_text('The table says 143 (Riverside, Worship service)').wait_for(); shot('proof-slide')
        press('Change to 143'); page.locator('.stage').get_by_text('143 came to the worship service.').wait_for(); page.wait_for_timeout(900)
        assert not page.locator('.finding').count()
        press('Undo'); page.get_by_text('The slide says 134').wait_for()
        press('Share'); page.get_by_role('heading', name='Check slides').wait_for(); page.get_by_text('1 thing looks wrong').wait_for(); shot('proof-share')
        press('Go to slide'); assert page.locator('.stage').get_by_text('134 came').count()
        press('It is right'); page.wait_for_timeout(900); assert not page.locator('.finding').count()
        press('Share'); page.get_by_text('Nothing to change').wait_for(); shot('proof-clear')
        page.set_viewport_size({'width': 390, 'height': 844}); shot('proof-phone')
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        assert not errors, errors
        assert all(u.startswith((url, 'blob:', 'data:')) for u in asked), 'an outside request was made'
        browser.close(); print('PASS check slides: found, put right, undone, accepted, no outside requests')


if __name__ == '__main__': main('http://127.0.0.1:4876/', *sys.argv[1:])
