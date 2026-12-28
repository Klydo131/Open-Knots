"""Tries "is it unusual?" on the Union board, the live screen in the Builder and on My church. Needs Playwright and the server on port 4876."""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright


def main(url, shots=None):
    errors, asked = [], []
    with sync_playwright() as p:
        browser = p.chromium.launch()
        def fresh(w, h, theme='day'):
            page = browser.new_context(viewport={'width': w, 'height': h}, has_touch=w < 700).new_page(); page.set_default_timeout(8000)
            page.add_init_script("localStorage.setItem('open-knots-comfort',JSON.stringify({theme:'%s'}))" % theme)
            page.on('pageerror', lambda e: errors.append(str(e))); page.on('request', lambda r: asked.append(r.url)); page.on('dialog', lambda d: d.accept()); page.goto(url); return page
        shot = lambda page, name, full=False: shots and page.screenshot(path=Path(shots) / (name + '.png'), full_page=full)
        go = lambda page, view: page.locator(f'[data-view={view}]').first.evaluate('x => x.click()')
        press = lambda page, name: page.get_by_role('button', name=name, exact=True).first.click()
        for name, w, h, theme in [('board', 1366, 900, 'day'), ('dark', 1366, 900, 'dark'), ('phone', 390, 844, 'day')]:
            page = fresh(w, h, theme); go(page, 'board'); press(page, 'See a sample'); page.locator('.board-usual').first.wait_for(state='attached')
            page.locator('[data-key="m baptism"]').first.click(); page.wait_for_timeout(900)
            assert 'When every report is in' in page.locator('.board-usual').first.text_content()
            press(page, 'Add the last sample report'); page.wait_for_timeout(1200)
            words = page.locator('.board-usual').first.text_content(); assert 'the usual' in words, words
            assert page.locator('.trend .usual rect').count(), 'the usual range is not drawn'
            shot(page, name, True)
            page.locator('[data-key="m membership"]').first.click(); page.wait_for_timeout(600)
            assert page.locator('.board-usual').first.text_content() == '', 'membership is not judged this way'
            if name == 'phone': assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), 'the page is wider than the phone'
        page = fresh(1366, 900); go(page, 'board'); press(page, 'See a sample'); page.locator('[data-key="m baptism"]').first.click(); press(page, 'Add the last sample report'); page.wait_for_timeout(600); press(page, 'Show on screen'); page.wait_for_timeout(500)
        for _ in range(8):
            if 'Baptisms' in (page.locator('.theater .board-label').first.text_content() or ''): break
            page.keyboard.press('ArrowRight'); page.wait_for_timeout(500)
        page.locator('.theater .board-usual', has_text='the usual').wait_for(timeout=20000); shot(page, 'show')
        page = fresh(1366, 900); go(page, 'board'); press(page, 'See a sample'); page.locator('[data-key="m baptism"]').first.click(); press(page, 'Add the last sample report'); page.wait_for_timeout(500)
        press(page, 'Use in Builder'); press(page, 'Make slides from this table'); page.locator('.slides-strip .action').nth(2).click()
        words = page.locator('.stage .piece.text').first; words.click(); box = page.locator('.builder-panel textarea').first
        box.fill('Baptisms rose from 938 in 2025 Q3 to 1,006 in 2026 Q3'); box.blur(); page.wait_for_timeout(300); press(page, 'Share'); page.get_by_text('The words are right, but 2026 Q3 is within the usual').wait_for(); shot(page, 'slide')
        page.get_by_role('button', name='Write “Baptisms in 2026 Q3: 1,006, within the usual').click(); page.wait_for_timeout(900)
        assert not page.get_by_text('The words are right, but').count()
        press(page, 'Slides'); page.locator('.slides-strip .action').nth(2).click(); page.locator('.stage .piece.chart').first.click(); page.locator('.menu > summary').filter(has_text='Headline').locator('visible=true').first.click(); page.get_by_role('button', name='Baptisms in 2026 Q3: 1,006, within the usual').locator('visible=true').first.wait_for(); shot(page, 'headline')
        for name, w, h, theme in [('church', 1366, 900, 'day'), ('church-dark', 1366, 900, 'dark'), ('church-phone', 390, 844, 'day')]:
            page = fresh(w, h, theme); go(page, 'church'); page.get_by_label('First-time visitors this quarter').first.fill('9')
            page.get_by_text('With 8 more quarters in a row').wait_for(); page.get_by_label('First-time visitors this quarter').first.fill('')
            press(page, 'See a sample'); page.get_by_text('Within the usual, so these changes may be chance').wait_for(); page.wait_for_timeout(700); shot(page, name, True)
            page.get_by_label('First-time visitors this quarter').first.fill('60'); page.get_by_text('First-time visitors: 60').wait_for(); page.get_by_text('Above the usual up to').wait_for()
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), 'the page is wider than the screen'
        assert not errors, errors
        assert all(u.startswith((url, 'blob:', 'data:')) for u in asked), 'an outside request was made'
        browser.close(); print('PASS usual range on the board in Day, Dark and on a phone, on the live screen, in Check slides and on My church')


if __name__ == '__main__': main('http://127.0.0.1:4876/', *sys.argv[1:])
