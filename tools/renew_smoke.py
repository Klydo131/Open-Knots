"""Brings the figures of the next period into a presentation: the sentences follow, a slide says what changed, one Undo takes it all back. Needs Playwright and the server on port 4876."""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

NEXT = 'Church,Sabbath School,Worship service\nHope,70,151\nGrace,41,90\nRiverside,77,139\nHillview,35,62\n'


def main(url, shots=None):
    errors, asked = [], []
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_context(viewport={'width': 1366, 'height': 900}).new_page()
        page.set_default_timeout(8000)
        page.on('pageerror', lambda e: errors.append(str(e))); page.on('request', lambda r: asked.append(r.url)); page.on('dialog', lambda d: d.accept())
        page.goto(url)
        press = lambda name: page.get_by_role('button', name=name, exact=True).first.click()
        shot = lambda name: shots and page.screenshot(path=Path(shots) / (name + '.png'))
        page.locator('nav [data-view=builder]').first.click()
        # The sample becomes someone's own work as soon as it is changed.
        page.locator('.stage .piece.text').first.click(); box = page.locator('.builder-panel textarea').first; box.fill('Our churches this quarter'); box.blur()
        press('Data')
        page.locator('input[type=file][accept*=".xlsx"]').first.set_input_files({'name': 'next.csv', 'mimeType': 'text/csv', 'buffer': NEXT.encode()})
        form = page.locator('dialog.ask'); form.get_by_text('Riverside welcomes the most people').wait_for(); shot('renew-form')
        assert form.locator('ins').filter(has_text='Hope welcomes the most people').count() == 1
        page.set_viewport_size({'width': 390, 'height': 844}); shot('renew-phone')
        assert form.evaluate('e => e.scrollWidth <= e.clientWidth + 1'), 'the form is wider than a phone'
        page.set_viewport_size({'width': 1366, 'height': 900})
        form.get_by_label('Download a copy').uncheck()
        form.get_by_role('button', name='Replace figures').click(); form.wait_for(state='detached')
        page.locator('.slides-strip .action').nth(1).wait_for()
        words = page.evaluate("() => document.querySelector('.slides-strip').innerText"); assert 'Hope welcomes the most people' in words, words
        many = page.locator('.slides-strip .action').count()
        changed = page.locator('.slides-strip .action').filter(has_text='Up: '); changed.wait_for(); changed.click(); page.wait_for_timeout(700); shot('renew-changed')
        press('Undo'); page.wait_for_timeout(400)
        assert page.locator('.slides-strip .action').count() == many - 1 and 'Riverside welcomes' in page.evaluate("() => document.querySelector('.slides-strip').innerText"), 'one Undo takes it all back'
        # The same file can also become a table of its own.
        press('Data')
        page.locator('input[type=file][accept*=".xlsx"]').first.set_input_files({'name': 'next.csv', 'mimeType': 'text/csv', 'buffer': NEXT.encode()})
        form.get_by_role('button', name='Add as a new table').click(); form.wait_for(state='detached')
        assert page.locator('select').filter(has_text='next').count()
        # Home knows the file too, and asks in Builder.
        page.locator('nav [data-view=home]').first.click(); page.wait_for_timeout(300)
        page.locator('input[type=file][accept*=".pptx"]').first.set_input_files({'name': 'later.csv', 'mimeType': 'text/csv', 'buffer': NEXT.replace('62', '66').encode()})
        form.get_by_role('button', name='Replace figures').wait_for(); form.get_by_role('button', name='Cancel').click(); form.wait_for(state='detached')
        assert not errors, errors
        assert all(u.startswith((url, 'blob:', 'data:')) for u in asked), 'an outside request was made'
        browser.close(); print('PASS new figures: sentences follow, what changed, one Undo, phone, no outside requests')


if __name__ == '__main__': main('http://127.0.0.1:4876/', *sys.argv[1:])
