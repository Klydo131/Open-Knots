"""Tries the Private and Public rooms with a real account: what is kept, who can see it, and what gets out. Needs Playwright and the server on port 4876."""
import re, sys, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright

PASSWORD = 'ulan mangga tinapay dagat'
KEPT = """async()=>{const db=await new Promise(r=>{const q=indexedDB.open('open-knots');q.onsuccess=()=>r(q.result)}),s=db.transaction('builder').objectStore('builder'),g=q=>new Promise(r=>q.onsuccess=()=>r(q.result)),d=x=>x instanceof Uint8Array?new TextDecoder('latin1').decode(x):x&&typeof x=='object'?Object.values(x).map(d).join(' '):String(x);
const k=await g(s.getAllKeys()),v=await g(s.getAll());db.close();return k.map((x,i)=>x+' '+d(v[i])).join('\\n')}"""


def main(url, shots=None):
    errors, asked = [], []
    with sync_playwright() as p, tempfile.TemporaryDirectory() as tmp:
        browser = p.chromium.launch()
        page = browser.new_context(viewport={'width': 1366, 'height': 900}, accept_downloads=True).new_page()
        page.set_default_timeout(8000)
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('dialog', lambda d: d.accept())
        page.on('request', lambda r: asked.append(r.url))
        page.clock.install()
        page.goto(url)
        press = lambda name: page.get_by_role('button', name=name, exact=True).first.click()
        form = page.locator('dialog.ask')
        shot = lambda name: shots and page.screenshot(path=Path(shots) / (name + '.png'))

        def rooms():
            page.click('.tools summary'); page.click('nav [data-view=rooms]')

        # Without an account the room stays shut.
        rooms(); page.get_by_text('This room opens only with an account').wait_for()
        assert not page.get_by_role('button', name='Keep a private table', exact=True).count()
        page.click('#account'); press('Make an account')
        form.get_by_label('Name of your church or office').fill('Hope Church')
        form.get_by_label('Password', exact=True).fill(PASSWORD); form.get_by_label('The same password again').fill(PASSWORD); press('Next')
        words = page.locator('.recovery').inner_text().split(); press('I have it on paper')
        nth = ['first', 'second', 'third', 'fourth'].index(page.locator('dialog.ask label', has_text='word from your paper').inner_text().split()[2])
        page.get_by_label(re.compile('Type the .* word from your paper')).fill(words[nth]); press('Finish')
        page.clock.run_for(2000); page.locator('.gate').wait_for()

        def sign_in():
            page.get_by_label('Password', exact=True).fill(PASSWORD); press('Sign in'); page.locator('.gate').wait_for(state='detached')
        sign_in(); rooms()

        register = Path(tmp) / 'register.csv'
        register.write_text('Name,Town,Phone,Gift\n' + ''.join(f'SECRETPERSON{i},{"Hope" if i < 9 else "River" if i < 16 else "SECRETISLAND"},0917 123 45{i:02},{100 + i}\n' for i in range(18)))
        page.get_by_label('Private table').set_input_files(register)
        phone = form.get_by_label(re.compile('^Phone')); assert phone.is_checked() and phone.is_disabled() and form.get_by_label('Name', exact=True).is_checked()
        press('Keep it locked'); form.get_by_text('Write why you keep').wait_for()
        form.get_by_label('Why do you keep it?').fill('Yearly report'); press('Keep it locked'); form.get_by_text('Tick the last box').wait_for()
        shot('keep'); form.get_by_label(re.compile('My organization allows')).check(); press('Keep it locked')
        page.get_by_text('Kept, locked and covered').wait_for()
        assert 'SECRET' not in page.content(), 'covered figures stand in the page'
        assert 'SECRET' not in page.evaluate(KEPT), 'private figures are kept unlocked'
        shot('covered')

        # Showing asks for the password again, leaves out names, and ends by itself.
        press('Show'); form.get_by_label('Your password').fill('mali ang mga salitang ito'); press('Show for two minutes')
        form.get_by_text('The password is wrong').wait_for(); assert 'SECRET' not in page.content()
        show = lambda: (form.get_by_label('Your password').fill(PASSWORD), press('Show for two minutes'), page.locator('.room-grid.shown').wait_for())
        show(); assert 'SECRETISLAND' in page.content() and 'SECRETPERSON' not in page.content()
        shot('shown'); page.clock.run_for(121_000); page.locator('.room-grid.shown').wait_for(state='detached'); assert 'SECRET' not in page.content()
        press('Show'); show(); press('Home'); rooms(); page.locator('.room-grid').wait_for(); assert 'SECRET' not in page.content()
        press('Show'); show(); page.evaluate("Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'));delete document.hidden")
        assert 'SECRET' not in page.content(), 'another tab does not cover the figures'

        # The door: totals only, read by a person first.
        press('Make a public copy'); shot('door')
        assert [r.inner_text().split('\t') for r in form.locator('tbody tr').all()] == [['Hope', '9'], ['Small groups together (2)', '9']]
        assert 'Phone' not in form.inner_text() and 'SECRET' not in form.inner_text()
        press('Put it in the Public room'); form.get_by_text('Read the table once more').wait_for()
        form.get_by_label(re.compile('I have read every word')).check(); press('Put it in the Public room')
        page.get_by_text('It is in the Public room').wait_for(); shot('both')
        with page.expect_download() as got: press('Download')
        got.value.save_as(Path(tmp) / 'out.csv'); out = (Path(tmp) / 'out.csv').read_text(encoding='utf-8-sig')
        assert out.splitlines() == ['Town,People', 'Hope,9', 'Small groups together (2),9'], out
        press('Use in Builder'); page.get_by_text('The totals are in the Builder').wait_for()

        # Everything is still there after signing in again, and gone when it is deleted.
        page.clock.run_for(1000); page.click('#account'); press('Sign out'); page.locator('.gate').wait_for(); sign_in(); rooms()
        page.get_by_role('heading', name='People by Town').wait_for(); assert 'SECRET' not in page.evaluate(KEPT)
        press('Delete'); page.get_by_text('Nothing here yet. Keep a table').wait_for()
        # A list of people that lands in the Builder is noticed.
        page.click('nav [data-view=builder]'); page.locator('[data-step=data]').first.click()
        page.get_by_label('Paste cells').first.fill('Full name\tTown\nAna Sample\tHope'); press('Add pasted table'); page.get_by_text('may hold names').wait_for()
        browser.close()
    away = [u for u in asked if not u.startswith((url.split('/')[0] + '//' + url.split('/')[2], 'blob:', 'data:'))]
    assert not errors and not away, (errors, away)
    print('PASS: rooms')


main('http://127.0.0.1:4876/', sys.argv[1] if len(sys.argv) > 1 else None)
