"""Makes accounts, moves one to another device, confirms it and checks a signed report. Needs Playwright, the server on port 4876 and dist/ from build.py."""
import re, sys, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright

PASSWORD, REPORT = 'ulan mangga tinapay dagat', 'bukas na lihim na salita'
# Everything that the browser keeps, as text.
KEPT = """async()=>{const db=await new Promise(r=>{const q=indexedDB.open('open-knots');q.onsuccess=()=>r(q.result)}),s=db.transaction('builder').objectStore('builder'),g=q=>new Promise(r=>q.onsuccess=()=>r(q.result)),t=x=>x instanceof Uint8Array?new TextDecoder('latin1').decode(x):x&&typeof x==='object'?Object.entries(x).map(([a,b])=>a+t(b)).join('|'):String(x);
const k=await g(s.getAllKeys()),v=await g(s.getAll());db.close();return k.map((x,i)=>x+' '+t(v[i]))}"""
SWAP = """async()=>{const db=await new Promise(r=>{const q=indexedDB.open('open-knots');q.onsuccess=()=>r(q.result)}),s=db.transaction('builder','readwrite').objectStore('builder'),g=q=>new Promise(r=>q.onsuccess=()=>r(q.result)),a=await g(s.get('accounts'));
await g(s.put(await g(s.get('account/'+a[1].id+'/project')),'account/'+a[0].id+'/project'));db.close()}"""


def run(url, out):
    errors = []

    def device():
        page = browser.new_context(viewport={'width': 1366, 'height': 768}, accept_downloads=True).new_page()
        page.set_default_timeout(8000)
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('dialog', lambda d: d.accept())
        page.goto(url)
        page.wait_for_selector('h1')
        return page

    def press(page, name): page.get_by_role('button', name=name, exact=True).first.click()
    def go(page, view): page.click('#account' if view == 'account' else f'nav [data-view={view}]')
    def title(page): go(page, 'builder'); return page.get_by_label(re.compile('title', re.I)).first
    def gate(page): page.locator('.gate').wait_for()

    def save(page, task):
        with page.expect_download() as got: task()
        got.value.save_as(out / got.value.suggested_filename)
        return out / got.value.suggested_filename

    def make(page, work, level, office):
        go(page, 'account')
        press(page, 'Make an account')
        form = page.locator('dialog.ask')
        form.get_by_label('Your work').select_option(work)
        form.get_by_label('Level').select_option(label=level)
        form.get_by_label('Name of your church or office').fill(office)
        form.get_by_label('Password', exact=True).fill(PASSWORD)
        form.get_by_label('The same password again').fill(PASSWORD)
        press(page, 'Next')
        words = page.locator('.recovery').inner_text()
        press(page, 'Finish')
        assert 'Write the words' in page.locator('dialog [role=alert]').inner_text()
        page.get_by_label('I wrote these words').check()
        save(page, lambda: press(page, 'Finish'))
        gate(page)
        return words

    def sign_in(page, password=PASSWORD, right=True):
        page.get_by_label('Password or recovery words').fill(password)
        press(page, 'Sign in')
        if right: page.locator('.gate').wait_for(state='detached')
        else: page.locator('.gate [role=alert]').wait_for()

    # Work that was kept before the account moves into it, and nothing of it can be read any more.
    church = device()
    title(church).fill('SECRETWORD harvest')
    church.wait_for_timeout(1200)
    assert any('SECRETWORD' in x for x in church.evaluate(KEPT))
    words = make(church, 'Church clerk', 'Church', 'Hope Church')
    assert not any('SECRETWORD' in x for x in church.evaluate(KEPT))
    sign_in(church, 'mali ang mga salitang ito', False)
    sign_in(church)
    assert title(church).input_value() == 'SECRETWORD harvest'
    title(church).fill('SECRETWORD two')
    go(church, 'account')
    request, four = save(church, lambda: press(church, 'Download the request')), church.locator('.four-words').inner_text()
    carried = save(church, lambda: press(church, 'Download my account file'))
    assert 'SECRETWORD' not in carried.read_text()
    # Two tabs sign out together. Without signing in, nothing of the account is there.
    tab = church.context.new_page()
    tab.goto(url); gate(tab); sign_in(tab)
    church.bring_to_front(); press(church, 'Sign out'); gate(church); gate(tab); tab.close()
    press(church, 'Continue without signing in')
    assert 'SECRET' not in title(church).input_value()
    # A second account on the same device. A sealed thing put in the place of another is refused.
    title(church).fill('SECOND work')
    church.wait_for_timeout(1200)
    make(church, 'Treasurer', 'Church', 'Faith Church')
    church.evaluate(SWAP)
    church.locator('.who', has_text='Hope Church').locator('input').check(); sign_in(church)
    assert 'SECOND' not in title(church).input_value() and church.get_by_text('could not open its saved copy').count()
    go(church, 'account'); press(church, 'Remove from this device'); gate(church)
    assert church.locator('.who').count() == 1

    # Another device: the account file and the recovery words bring everything.
    second = device()
    go(second, 'account')
    second.set_input_files('input[aria-label="Account file"]', carried)
    second.get_by_label('Password of this account').fill(words)
    press(second, 'Bring it here'); gate(second); sign_in(second, words)
    assert title(second).input_value() == 'SECRETWORD two'

    # The mission confirms only what it heard by phone.
    mission = device()
    make(mission, 'Secretary', 'Mission or conference', 'West Mission'); sign_in(mission)
    go(mission, 'account')
    mission.set_input_files('input[aria-label="Request file"]', request)
    mission.get_by_label('The four words').fill('hindi ito ang salita'); press(mission, 'Confirm')
    assert 'not the words' in mission.locator('dialog [role=alert]').inner_text()
    mission.get_by_label('The four words').fill(four)
    card = save(mission, lambda: press(mission, 'Confirm'))
    go(second, 'account')
    second.set_input_files('input[aria-label="Confirmation file"]', card)
    second.get_by_text('Your account is confirmed by Secretary, West Mission').wait_for()

    # The church signs a report, and the mission sees who sent it.
    go(second, 'board')
    (out / 'hope.csv').write_text('Organization,Period,Membership,Baptism\nHope Church,2025-Q1,100,30\nHope Church,2025-Q2,103,40\n')
    second.set_input_files('input[aria-label="Report to lock"]', out / 'hope.csv')
    form = second.locator('dialog.ask')
    form.get_by_label('How to lock it').select_option('password')
    form.get_by_label('Password', exact=True).fill(REPORT); form.get_by_label('The same password again').fill(REPORT)
    assert 'signed as Church clerk, Hope Church' in form.inner_text()
    report = save(second, lambda: press(second, 'Download locked report'))
    go(mission, 'board')
    mission.locator('input[type=file][multiple]').first.set_input_files(report)
    mission.locator('#page input[type=password]').first.fill(REPORT); mission.keyboard.press('Enter')
    mission.get_by_text('What was read (1)').click()
    mission.get_by_text('Church clerk, Hope Church. Confirmed.').wait_for()
    go(mission, 'account'); press(mission, 'Stop trusting'); mission.get_by_text('Stopped on').wait_for()
    go(mission, 'board'); mission.get_by_text('What was read (1)').click()
    mission.get_by_text('You stopped this account.').wait_for()

    # Thirty minutes without a touch signs out, but never during the live screen.
    quiet = mission.context.new_page()
    quiet.clock.install(); quiet.goto(url); gate(quiet); sign_in(quiet)
    go(quiet, 'board'); press(quiet, 'See a sample'); press(quiet, 'Show on screen'); quiet.wait_for_timeout(300)
    quiet.clock.fast_forward(50 * 60000); quiet.wait_for_timeout(200)
    assert not quiet.locator('.gate').count()
    press(quiet, 'Close'); quiet.clock.fast_forward(31 * 60000); gate(quiet)
    assert not errors, errors
    print('PASS', url)


with sync_playwright() as p, tempfile.TemporaryDirectory() as folder:
    browser = p.chromium.launch()
    for url in sys.argv[1:] or ['http://127.0.0.1:4876/', Path('dist/Open_Knots_Studio_RC1.html').resolve().as_uri()]:
        run(url, Path(folder))
