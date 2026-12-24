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
        words = keep_paper(page, lambda: save(page, lambda: press(page, 'Finish')))
        gate(page)
        return words

    def keep_paper(page, finish):
        words = page.locator('.recovery').inner_text()
        press(page, 'I have it on paper')
        assert not page.locator('.recovery').is_visible()
        box = page.get_by_label(re.compile('Type the .* word from your paper'))
        nth = ['first', 'second', 'third', 'fourth'].index(page.locator('dialog.ask label', has_text='word from your paper').inner_text().split()[2])
        box.fill('mali'); box.press('Enter')
        page.get_by_text('That is not the').wait_for()
        box.fill(words.split()[nth].upper()); finish()
        return words

    def new_password(page, secret):
        page.locator('dialog.ask').get_by_label('Password', exact=True).fill(secret); page.get_by_label('The same password again').fill(secret)
        press(page, 'Next')

    def sign_in(page, password=PASSWORD, right=True):
        page.get_by_label('Password', exact=True).fill(password)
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

    # Three helper cards. Two of them bring the account back, and are used up by it.
    press(church, 'Continue without signing in'); make(church, 'Church clerk', 'Church', 'Joy Church'); church.locator('.who', has_text='Joy Church').locator('input').check(); sign_in(church)
    title(church).fill('JOYWORD'); go(church, 'account'); press(church, 'Make the cards')
    church.get_by_label('Your password now').fill(PASSWORD); press(church, 'Next')
    church.get_by_text('Card 3', exact=True).wait_for(); cards = church.locator('.cards-shown span').all_inner_texts()
    press(church, 'Finish'); church.get_by_text('Print or write the cards first').wait_for()
    church.get_by_label('I printed or wrote all three cards').check(); press(church, 'Finish'); church.get_by_text('You have 2 ways back in').wait_for()
    press(church, 'Try them'); church.get_by_label('The five words of one helper').fill(cards[0]); church.get_by_label('The five words of another helper').fill(cards[0]); press(church, 'Try')
    church.get_by_text('This is the same card twice').wait_for()
    church.get_by_label('The five words of another helper').fill(cards[2]); press(church, 'Try'); church.get_by_text('These two cards work').wait_for()
    assert not any(card in x for card in cards for x in church.evaluate(KEPT))
    press(church, 'Sign out'); gate(church); church.locator('.who', has_text='Joy Church').locator('input').check()
    press(church, 'I forgot my password'); church.get_by_label('What do you have?').select_option('helpers')
    church.get_by_label('The five words of one helper').fill(cards[1]); church.get_by_label('The five words of another helper').fill(cards[2].upper()); press(church, 'Next')
    new_password(church, REPORT); fresh = keep_paper(church, lambda: press(church, 'Open my work'))
    church.locator('.gate').wait_for(state='detached'); assert title(church).input_value() == 'JOYWORD'
    go(church, 'account'); church.get_by_text('The password was replaced with').wait_for(); church.get_by_text('You have one way back in').wait_for()
    # The paper works once: it brings a new password and a new paper, and the old ones open nothing.
    press(church, 'Sign out'); gate(church); church.locator('.who', has_text='Joy Church').locator('input').check(); sign_in(church, PASSWORD, False)
    press(church, 'I forgot my password'); church.get_by_label('The four words of your recovery paper').fill(fresh.replace(' ', '')); press(church, 'Next')
    new_password(church, PASSWORD); newest = keep_paper(church, lambda: press(church, 'Open my work')); church.locator('.gate').wait_for(state='detached')
    go(church, 'account'); press(church, 'Try it'); church.get_by_label('The four words of your recovery paper').fill(fresh); press(church, 'Try'); church.get_by_text('These words do not open your account').wait_for()
    church.get_by_label('The four words of your recovery paper').fill(newest); press(church, 'Try'); church.get_by_text('Your recovery paper works').wait_for()

    # An older account file does not bring the old paper back.
    old = save(church, lambda: press(church, 'Download my account file'))
    press(church, 'New paper'); church.get_by_label('Your password now').fill(PASSWORD); press(church, 'Next'); church.locator('.recovery').wait_for()
    church.evaluate("window.print = () => {}"); press(church, 'Print the paper'); assert church.locator('.keep-paper').count() == 1
    last = keep_paper(church, lambda: press(church, 'Finish')); church.get_by_text('The new paper counts from now on').wait_for(); assert not church.locator('.keep-paper').count()
    press(church, 'Sign out'); gate(church); church.set_input_files('input[aria-label="Account file"]', old); church.get_by_label('Password or recovery words of this account').fill(newest); church.get_by_label('Replace what this account').check(); press(church, 'Bring it here')
    church.locator('dialog.ask').wait_for(state='detached'); sign_in(church, newest, False); sign_in(church, last); assert title(church).input_value() == 'JOYWORD'
    go(church, 'account'); press(church, 'Try it'); church.get_by_label('The four words of your recovery paper').fill(last); press(church, 'Try'); church.get_by_text('Your recovery paper works').wait_for()
    press(church, 'Check my protection'); church.get_by_text('Good: your work is locked on this device').wait_for(); church.get_by_text('Good: this page loaded nothing from another address').wait_for(); church.get_by_text('Good: your recovery paper works').wait_for()

    # A second tab replaces the work. The first one lets go of its newer copy instead of writing it back.
    title(church).fill('STALEWORD'); church.wait_for_timeout(900); tab = church.context.new_page(); tab.set_default_timeout(8000); tab.on('pageerror', lambda e: errors.append(str(e))); tab.goto(url); gate(tab)
    tab.set_input_files('input[aria-label="Account file"]', old); tab.get_by_label('Password or recovery words of this account').fill(newest); tab.get_by_label('Replace what this account').check(); title(church).fill('STALER'); press(tab, 'Bring it here')
    tab.locator('dialog.ask').wait_for(state='detached'); gate(church); tab.close(); sign_in(church, last); assert title(church).input_value() == 'JOYWORD'; church.wait_for_timeout(700)
    assert not [x for x in church.evaluate(KEPT) if 'STALE' in x or 'JOYWORD' in x]

    # Another device: the account file and the recovery words bring everything.
    second = device()
    go(second, 'account')
    second.set_input_files('input[aria-label="Account file"]', carried)
    second.get_by_label('Password or recovery words of this account').fill(words)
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
    # A file that only borrows the name of a signed report is not signed.
    borrowed = out / (report.name + ', June.csv'); borrowed.write_text('Organization,Period,Membership\nNorth Church,2025-Q1,90\n')
    mission.locator('input[type=file][multiple]').first.set_input_files([report, borrowed])
    mission.locator('#page input[type=password]').first.fill(REPORT); mission.keyboard.press('Enter')
    mission.get_by_text('What was read (2)').click()
    mission.get_by_text('Church clerk, Hope Church. Confirmed.', exact=True).wait_for(); assert mission.get_by_text('Not signed', exact=True).count() == 1
    go(mission, 'account'); press(mission, 'Stop trusting'); mission.get_by_text('Stopped on').wait_for()
    go(mission, 'board'); mission.get_by_text('What was read (2)').click()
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
