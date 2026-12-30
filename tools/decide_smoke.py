"""Tries What we decided on the Union board: the sample, a decision of one's own, its result, a reload and Builder. Needs Playwright and the server on port 4876."""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

HEAD = 'Period,Organization,Parent,Membership,Baptisms\n'
FILES = 'input[type=file][accept=".csv,.xlsx,.json"]'


def book(last):
    rows = [f'{2024 + q // 4} Q{q % 4 + 1},{n},Example Mission,{s},{v + (q * 3 + i) % 5}\n' for q in range(9 + last) for i, (n, s, v) in enumerate([('Bukal', 900, 20), ('Silangan', 700, 15)])]
    return {'name': f'r{last}.csv', 'mimeType': 'text/csv', 'buffer': (HEAD + ''.join(rows)).encode()}


def main(url, shots=None):
    errors, asked = [], []
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for name, w, h, theme in [('board', 1366, 900, 'day'), ('dark', 1366, 900, 'dark'), ('phone', 390, 844, 'day')]:
            page = browser.new_context(viewport={'width': w, 'height': h}, has_touch=w < 700).new_page(); page.set_default_timeout(8000)
            page.add_init_script("localStorage.setItem('open-knots-comfort',JSON.stringify({theme:'%s'}))" % theme)
            page.on('pageerror', lambda e: errors.append(str(e))); page.on('request', lambda r: asked.append(r.url)); page.on('dialog', lambda d: d.accept()); page.goto(url)
            press = lambda title: page.get_by_role('button', name=title, exact=True).first.click()
            board = lambda: page.locator('[data-view=board]').first.evaluate('x => x.click()')
            card = page.locator('.decide-card').last
            shot = lambda end: shots and (card.scroll_into_view_if_needed(), page.wait_for_timeout(500), card.screenshot(path=Path(shots) / f'{name}-{end}.png'))
            board(); press('See a sample'); card.get_by_text('The result comes with the report of').wait_for(); shot('waiting')
            press('Add the last sample report'); card.get_by_text('1 result is in').wait_for(); assert 'usual' in card.locator('.decision-result').text_content(); shot('result')
            card.get_by_role('button', name='Partly', exact=True).click(); assert card.locator('.segmented [aria-pressed=true]').text_content() == 'Partly'
            assert page.evaluate("document.activeElement.textContent") == 'Partly', 'the focus is lost'
            page.locator(FILES).first.set_input_files(book(0)); card.get_by_text('Write down what a meeting decides').wait_for()
            press('Write down a decision'); press('Keep this decision'); assert not card.locator('.decision').count(), 'an empty decision was kept'
            card.locator('textarea').fill('Visit =every family <b>twice</b>'); card.locator('.decide-form input').fill('Elders'); shot('form')
            press('Keep this decision'); card.locator('.decision.waiting').wait_for()
            page.reload(); board(); press('Open files') if page.get_by_role('button', name='Open files', exact=True).count() else None
            page.locator(FILES).first.set_input_files(book(1)); card.locator('.decision.ready').wait_for()
            assert card.locator('h3').first.text_content() == 'Visit =every family <b>twice</b>'; assert 'more' in card.text_content() or 'fewer' in card.text_content(); shot('own')
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), 'the page is wider than the screen'
            assert not [b for b in card.locator('button').evaluate_all('l => l.map(x => x.getBoundingClientRect().height)') if b < 36], 'a button is too small to touch'
            press('Make slides of the decisions'); page.locator('.slides-strip .action').nth(1).wait_for()
            if w > 700:
                page.locator('.slides-strip .action').nth(1).click(); page.wait_for_timeout(700)
                if shots: page.screenshot(path=Path(shots) / f'{name}-slide.png')
                page.locator('[data-step=export]').first.click(); page.wait_for_timeout(900);
                if shots: page.screenshot(path=Path(shots) / f'{name}-check.png')
            board(); card.locator('.decision').wait_for(); card.get_by_role('button', name='Remove', exact=True).click(); card.locator('.decision').wait_for(state='detached')
        browser.close()
    assert not errors, errors
    assert not [u for u in asked if not u.startswith((url, 'blob:', 'data:'))], 'an outside request was made'
    print('PASS decisions in Day, Dark and on a phone, kept after a reload, no outside requests')


main('http://127.0.0.1:4876/', *sys.argv[1:2])
