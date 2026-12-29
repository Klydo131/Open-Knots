"""Tries the fair comparison by size on the Union board and in Check slides. Needs Playwright and the server on port 4876."""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

HEAD = 'Period,Organization,Parent,Membership,Baptisms\n'
PLACES = [('Bukal', 2400, 26), ('Mapayapa', 1800, 61), ('Silangan', 1500, 15), ('Pag-asa', 900, 8), ('Dalampasigan', 640, 9), ('Tabing Ilog', 420, 5), ('Burol', 300, 5), ('Batis', 260, 2), ('Kawayan', 120, 0), ('Look', 90, 0)]


def main(url, shots=None):
    errors, asked = [], []
    csv = (HEAD + ''.join(f'2026 Q3,{name},Example Mission,{size},{value}\n' for name, size, value in PLACES)).encode()
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for name, w, h, theme in [('board', 1366, 900, 'day'), ('dark', 1366, 900, 'dark'), ('phone', 390, 844, 'day')]:
            page = browser.new_context(viewport={'width': w, 'height': h}, has_touch=w < 700).new_page(); page.set_default_timeout(8000)
            page.add_init_script("localStorage.setItem('open-knots-comfort',JSON.stringify({theme:'%s'}))" % theme)
            page.on('pageerror', lambda e: errors.append(str(e))); page.on('request', lambda r: asked.append(r.url)); page.on('dialog', lambda d: d.accept()); page.goto(url)
            press = lambda title: page.get_by_role('button', name=title, exact=True).first.click()
            board = lambda: page.locator('[data-view=board]').first.evaluate('x => x.click()')
            card = page.locator('.size-card')
            shot = lambda end: shots and card.screenshot(path=Path(shots) / f'{name}-{end}.png')
            board(); press('See a sample'); press('Add the last sample report'); card.get_by_text('every figure fits the size of the place').wait_for(); page.wait_for_timeout(500)
            assert card.locator('.size-rows > div').count() == 4
            card.scroll_into_view_if_needed(); page.wait_for_timeout(700); shot('sample')
            if w > 700:
                press('Use the comparison in Builder'); press('Make slides from this table'); page.locator('.slides-strip .action').nth(1).click()
                board()
            page.locator('.board-more input[type=file], input[type=file][accept=".csv,.xlsx,.json"]').first.set_input_files({'name': 'churches.csv', 'mimeType': 'text/csv', 'buffer': csv})
            card.get_by_text('More than the size leads us to expect: Mapayapa').wait_for(); page.wait_for_timeout(500)
            words = card.text_content(); assert 'Batis' in words.split('Not compared')[1], 'a hidden figure was compared'
            assert card.locator('.size-rows .more').count() == 1 and not card.locator('.size-rows .fewer').count()
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), 'the page is wider than the screen'
            card.scroll_into_view_if_needed(); page.wait_for_timeout(500); shot('churches')
            years = (HEAD + ''.join(f'{2023 + q // 4} Q{q % 4 + 1},{n},Example Mission,{s},{(18 if n == "Batis" else 5) + (i * 2 + q) % 3}\n' for q in range(15) for i, (n, s) in enumerate([('Bukal', 180), ('Silangan', 170), ('Burol', 165), ('Batis', 160), ('Look', 150), ('Pag-asa', 140), ('Kawayan', 130)]))).encode()
            page.locator('input[type=file][accept=".csv,.xlsx,.json"]').first.set_input_files({'name': 'years.csv', 'mimeType': 'text/csv', 'buffer': years})
            card.get_by_text('More than the size leads us to expect: Batis').wait_for(); page.wait_for_timeout(400)
            assert card.locator('.segmented [aria-pressed=true]').text_content() == '2025', 'the whole year is not chosen first'
            card.scroll_into_view_if_needed(); page.wait_for_timeout(400); shot('year')
            card.get_by_role('button', name='2023 to 2025', exact=True).click(); assert card.locator('.segmented [aria-pressed=true]').text_content() == '2023 to 2025'
            card.locator('.segmented .action').first.click(); assert '2026' in card.locator('.segmented [aria-pressed=true]').text_content()
            wild = (HEAD + ''.join(f'2026 Q3,{n},Example Mission,{s},{v}\n' for n, s, v in [('Bukal', 900, 6), ('Mapayapa', 800, 90), ('Silangan', 700, 0), ('Burol', 600, 40)])).encode()
            page.locator('input[type=file][accept=".csv,.xlsx,.json"]').first.set_input_files({'name': 'wild.csv', 'mimeType': 'text/csv', 'buffer': wild}); card.get_by_text('too small or too different').wait_for()
        assert not errors, errors
        assert all(u.startswith((url, 'blob:', 'data:')) for u in asked), 'an outside request was made'
        browser.close(); print('PASS comparison by size in Day, Dark and on a phone, hidden figures left out, no outside requests')


if __name__ == '__main__': main('http://127.0.0.1:4876/', *sys.argv[1:])
