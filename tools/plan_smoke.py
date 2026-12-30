"""Tries the way of a church's plan: My church, its report, the Union board, a decision. Needs Playwright and the server on port 4876."""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

FILES = 'input[type=file][accept=".csv,.xlsx,.json"]'


def main(url, shots=None):
    errors, asked = [], []
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for name, w, h, theme in [('board', 1366, 900, 'day'), ('dark', 1366, 900, 'dark'), ('phone', 390, 844, 'day')]:
            page = browser.new_context(viewport={'width': w, 'height': h}, has_touch=w < 700).new_page(); page.set_default_timeout(8000)
            page.add_init_script("localStorage.setItem('open-knots-comfort',JSON.stringify({theme:'%s'}))" % theme)
            page.on('pageerror', lambda e: errors.append(str(e))); page.on('request', lambda r: asked.append(r.url)); page.goto(url)
            go = lambda view: page.locator(f'[data-view={view}]').first.evaluate('x => x.click()')
            press = lambda title: page.get_by_role('button', name=title, exact=True).first.click()
            shot = lambda node, end: shots and (node.scroll_into_view_if_needed(), page.wait_for_timeout(500), node.screenshot(path=Path(shots) / f'{name}-{end}.png'))

            def send(tick):
                press('Download for the Union board'); form = page.locator('dialog[open]'); box = form.get_by_label('Also send our plan')
                assert not box.is_checked(), 'the plan must never be ticked beforehand'
                assert 'Visit every home on the list' in form.locator('.send-plan').inner_text(), 'the words must be shown before they are sent'
                if tick: box.check()
                form.locator('select').first.select_option('open'); shot(form, 'send')
                with page.expect_download() as got: form.get_by_role('button', name='Download', exact=True).click()
                form.wait_for(state='detached') if page.locator('dialog[open]').count() else None
                return Path(got.value.path()).read_bytes()

            go('church'); press('See a sample'); alone, full = send(False), send(True)
            assert b'Visit every home' not in alone and b'Church plan' not in alone, 'a plan was sent without being ticked'
            assert b'Visit every home' in full and b'Partly' in full and b'win back' not in full.lower()
            go('board'); page.locator(FILES).first.set_input_files({'name': 'church.csv', 'mimeType': 'text/csv', 'buffer': full})
            plans, card = page.locator('.decide-card').nth(0), page.locator('.decide-card').nth(1)
            plans.get_by_text('The plan before it, partly done:').wait_for(); shot(plans, 'plans')
            plans.get_by_role('button', name='Follow this plan', exact=True).click()
            assert card.locator('textarea').input_value() == 'Visit every home on the list' and card.locator('.decide-form input').input_value() == 'Elders and deaconesses'
            assert page.evaluate("document.activeElement.tagName") == 'TEXTAREA', 'the focus is lost'; shot(card, 'follow')
            card.get_by_role('button', name='Keep this decision', exact=True).click(); card.locator('.decision').wait_for(); shot(card, 'kept')
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), 'the page is wider than the screen'
            page.locator(FILES).first.set_input_files({'name': 'church.csv', 'mimeType': 'text/csv', 'buffer': alone}); plans.wait_for(state='hidden')
        page = browser.new_page(viewport={'width': 1366, 'height': 900}); page.goto(url); page.locator('[data-view=board]').first.evaluate('x => x.click()')
        page.get_by_role('button', name='See a sample', exact=True).first.click(); plans = page.locator('.decide-card').first; plans.get_by_text('Coral Bay Church').wait_for()
        assert plans.locator('.decision').first.inner_text().find('Coral Bay') > 0, 'a plan that got stuck comes first'
        if shots: plans.scroll_into_view_if_needed(); page.wait_for_timeout(500); plans.screenshot(path=Path(shots) / 'sample.png')
        browser.close()
    assert not errors, errors
    assert not [u for u in asked if not u.startswith((url, 'blob:', 'data:'))], 'an outside request was made'
    print('PASS a plan goes along only when ticked, is read on the board and can be followed, in Day, Dark and on a phone')


main('http://127.0.0.1:4876/', *sys.argv[1:2])
