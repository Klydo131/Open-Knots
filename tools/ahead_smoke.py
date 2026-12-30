"""Tries Look ahead on My church: first year, last quarter's plan, calendar reminders and the handover page. Needs Playwright and the server on port 4876."""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright


def main(url, shots=None):
    errors, asked = [], []
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_context(viewport={'width': 1366, 'height': 900}, accept_downloads=True).new_page()
        page.set_default_timeout(8000)
        page.on('pageerror', lambda e: errors.append(str(e))); page.on('request', lambda r: asked.append(r.url)); page.on('dialog', lambda d: d.accept())
        page.goto(url); page.evaluate("print = () => {}")
        press = lambda name: page.get_by_role('button', name=name, exact=True).first.click()
        shot = lambda name: shots and page.screenshot(path=Path(shots) / (name + '.png'), full_page=True)
        page.click('.tools summary') if not page.locator('nav [data-view=church]').first.is_visible() else None
        page.locator('nav [data-view=church]').first.click()
        shot('empty'); press('See a sample'); shot('sample')
        page.get_by_text('1 of the 4 people baptized').wait_for()
        assert page.get_by_role('button', name='Partly', exact=True).get_attribute('aria-pressed') == 'true'
        press('Partly'); page.get_by_text('Last quarter’s plan has no answer yet').wait_for()
        press('Not yet'); page.get_by_role('button', name='Not yet', exact=True).and_(page.locator('[aria-pressed=true]')).wait_for()
        box = page.get_by_label('Of 4 baptized'); box.fill('4'); page.get_by_text('All 4 people baptized').wait_for()
        with page.expect_download() as got: press('Add to my calendar')
        text = Path(got.value.path()).read_text()
        assert got.value.suggested_filename.endswith('.ics') and text.count('BEGIN:VEVENT') >= 5 and 'Riverside' not in text, text
        press('Print the handover page'); paper = page.locator('.remit-paper').text_content()
        for part in ['For the next officer', 'Still open', 'Receipt 132', 'Next officer', 'SAMPLE']: assert part in paper, part
        if shots: page.pdf(path=Path(shots) / 'handover.pdf', prefer_css_page_size=True)
        page.evaluate("dispatchEvent(new Event('afterprint'))"); assert not page.locator('.remit-paper').count()
        page.set_viewport_size({'width': 390, 'height': 844}); shot('phone')
        press('Slides for the church board'); page.wait_for_timeout(700); shot('slides')
        assert not errors, errors
        assert all(u.startswith((url, 'blob:', 'data:')) for u in asked), 'an outside request was made'
        browser.close(); print('PASS first year, plan, calendar, handover, no outside requests')


if __name__ == '__main__': main('http://127.0.0.1:4876/', *sys.argv[1:])
