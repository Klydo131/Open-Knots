"""Presents once and live: a file is made for the slides, changed as Excel would, lost and found again. Needs Playwright and the server on port 4876."""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

# A real file handle in the browser's own storage stands in for the picker, which no test can press.
PICK = """() => { const give = async () => (await navigator.storage.getDirectory()).getFileHandle('live.csv', { create: true });
  window.showSaveFilePicker = give; window.showOpenFilePicker = async () => [await give()]; }"""
WRITE = """async rows => { const h = await (await navigator.storage.getDirectory()).getFileHandle('live.csv', { create: true }); const w = await h.createWritable(); await w.write(rows); await w.close(); }"""
HEAD = 'Church,Sabbath School,Worship service\n'
FIRST = HEAD + 'Hope,64,118\nGrace,41,87\nRiverside,72,143\nHillview,33,56\n'


def main(url, shots=None):
    errors, asked = [], []
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for name, w, h in [('desktop', 1366, 768), ('phone', 390, 844)]:
            page = browser.new_context(viewport={'width': w, 'height': h}, has_touch=w < 700).new_page(); page.set_default_timeout(9000)
            page.on('pageerror', lambda e: errors.append(str(e))); page.on('request', lambda r: asked.append(r.url)); page.on('dialog', lambda d: d.accept()); page.goto(url)
            press = lambda title: page.get_by_role('button', name=title, exact=True).first.click()
            shot = lambda end: shots and page.screenshot(path=Path(shots) / f'{name}-{end}.png')
            line, words = page.locator('.live-line'), lambda: page.locator('.projection-slide .canvas-slide:not(.gone)').inner_text()
            page.locator('[data-view=builder]').first.evaluate('x => x.click()'); page.evaluate(PICK)
            page.locator('[data-step=export]').click(); page.locator('.two-ways').scroll_into_view_if_needed(); shot('ways')
            press('Present these figures'); page.locator('.theater').wait_for(); assert not line.is_visible(), 'a show that is not live says nothing about live'
            press('Exit')
            page.evaluate(WRITE, 'Town,Rain\nHope,3\n'); press('Present live'); form = page.locator('dialog.ask'); shot('choose')
            form.get_by_role('button', name='Choose my Excel or CSV file').click(); form.get_by_text('does not have the names and columns').wait_for()
            page.evaluate(WRITE, FIRST); form.get_by_role('button', name='Choose my Excel or CSV file').click(); form.wait_for(state='detached')
            page.locator('[data-step=slides]').click(); page.locator('.slides-strip .action').filter(has_text='Riverside').first.click()
            start = page.locator('[data-live-start]'); start.click(); line.get_by_text('The figures follow the file').wait_for(); page.wait_for_timeout(1300); shot('before')
            assert 'Riverside welcomes the most people' in words(), words()
            page.evaluate(WRITE, FIRST.replace('118', '151')); line.get_by_text('Hope 118 → 151').wait_for()
            # What stays the same never blinks, and the bar leaves a line where it was.
            seen = page.evaluate('''() => [...document.querySelectorAll('.projection-slide .canvas-slide:not(.gone) svg text')].filter(x => ['Worship service', 'Grace', 'Hope'].includes(x.textContent)).map(x => Number(getComputedStyle(x).opacity))''')
            assert len(seen) >= 3 and min(seen) == 1, seen; assert page.locator('.trace').count() == 1
            page.wait_for_timeout(350); shot('moving'); page.wait_for_timeout(1700); shot('after')
            assert 'Hope welcomes the most people' in words() and 'Riverside welcomes' not in words(), 'the headline is no longer true: ' + words()
            assert 'than in Hope' not in words(), 'a sentence that may be false stays on the screen'
            press('Live figures'); page.locator('.live-sheet').get_by_text('Taken off the screen').wait_for(); press('Live figures')
            page.evaluate(WRITE, FIRST); page.locator('.projection-slide').get_by_text('Riverside welcomes the most people').first.wait_for(); page.wait_for_timeout(700); assert '25 more than in Hope' in words(), 'the first figures bring the first words back'
            page.keyboard.press('Home'); page.wait_for_timeout(200); assert page.locator('.player .toolbar').inner_text().find('1 / ') >= 0, 'the keys do not work'
            # New figures that arrive while all slides are open are not lost.
            press('All slides'); page.wait_for_timeout(700); page.evaluate(WRITE, FIRST.replace('118', '160')); page.wait_for_timeout(5500); page.keyboard.press('Escape'); line.get_by_text('160').or_(line.get_by_text('New figures came in')).wait_for()
            # A file that cannot be read for a moment does not end the live show.
            page.evaluate(WRITE, 'Church\n'); line.get_by_text('Waiting for the file').wait_for(); shot('waiting')
            page.evaluate(WRITE, FIRST.replace('118', '170')); page.locator('.live-line[data-state=live]').wait_for()
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            page.keyboard.press('End'); page.locator('.live-line').get_by_text('Live').wait_for(); page.evaluate(WRITE, FIRST.replace('118', '171')); line.get_by_text('Hope 170 → 171 on slide').wait_for()
            press('Exit')
            # Once means once, also with a connected file.
            page.locator('[data-step=export]').click(); press('Present these figures'); page.evaluate(WRITE, FIRST.replace('118', '99')); page.wait_for_timeout(4500); assert not line.is_visible() and '99' not in words(); press('Exit')
        # The app makes the Excel file itself. It is changed the way a spreadsheet would and saved.
        page = browser.new_page(); page.set_default_timeout(9000); page.on('pageerror', lambda e: errors.append(str(e))); page.on('request', lambda r: asked.append(r.url)); page.goto(url)
        page.evaluate("() => { const give = async () => (await navigator.storage.getDirectory()).getFileHandle('live.xlsx', { create: true }); window.showSaveFilePicker = give; window.showOpenFilePicker = async () => [await give()]; }")
        page.locator('[data-view=builder]').first.click(); page.locator('[data-step=export]').click(); page.get_by_role('button', name='Present live', exact=True).first.click()
        page.get_by_role('button', name='Make the file for me', exact=True).click(); page.locator('dialog.ask').wait_for(state='detached')
        page.locator('[data-step=slides]').click(); page.locator('.slides-strip .action').filter(has_text='Riverside').first.click(); page.locator('[data-live-start]').click(); page.locator('.live-line[data-state=live]').wait_for()
        page.evaluate("""async () => { const { readWorkbook } = await import('/office.mjs'), { makeWorkbook } = await import('/office.mjs'); const h = await window.showSaveFilePicker(), tables = await readWorkbook(await (await h.getFile()).arrayBuffer(), true);
          for (const t of tables) for (const r of t.rows) if (r[0] === 'Hope') r[r.indexOf(118)] = 151; const w = await h.createWritable(); await w.write(await makeWorkbook({ title: 'x', theme: 'Paper', tables, slides: [], media: {} })); await w.close(); }""")
        page.locator('.live-line').get_by_text('Hope 118 → 151').wait_for(); assert 'Hope welcomes the most people' in page.locator('.projection-slide .canvas-slide:not(.gone)').inner_text()
        browser.close()
    assert not errors, errors
    assert not [u for u in asked if not u.startswith((url, 'blob:', 'data:'))], 'an outside request was made'
    print('PASS present once and live: words follow, nothing lost, a missing file waits, desktop and phone, no outside requests')


main('http://127.0.0.1:4876/', *sys.argv[1:2])
