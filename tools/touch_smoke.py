"""Opens an account with the lock of the device, using the pretend fingerprint reader of Chromium. Needs Playwright and dist/ from build.py."""
import functools, http.server, threading
from playwright.sync_api import sync_playwright

PASSWORD = 'ulan mangga tinapay dagat'


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_): pass


site = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory='dist/site'))
threading.Thread(target=site.serve_forever, daemon=True).start()
with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(viewport={'width': 1366, 'height': 768})
    page.set_default_timeout(8000)
    page.on('dialog', lambda d: d.accept())
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    tools = page.context.new_cdp_session(page)
    tools.send('WebAuthn.enable')
    device = tools.send('WebAuthn.addVirtualAuthenticator', {'options': {'protocol': 'ctap2', 'ctap2Version': 'ctap2_1', 'transport': 'internal', 'hasResidentKey': True, 'hasUserVerification': True, 'hasPrf': True, 'isUserVerified': True, 'automaticPresenceSimulation': True}})['authenticatorId']
    verified = lambda yes: tools.send('WebAuthn.setUserVerified', {'authenticatorId': device, 'isUserVerified': yes})
    press = lambda name: page.get_by_role('button', name=name, exact=True).first.click()
    page.goto(f'http://localhost:{site.server_port}/')
    page.click('#account'); press('Make an account')
    form = page.locator('dialog.ask')
    form.get_by_label('Name of your church or office').fill('Hope Church')
    form.get_by_label('Password', exact=True).fill(PASSWORD); form.get_by_label('The same password again').fill(PASSWORD); press('Next')
    words = page.locator('.recovery').inner_text().split(); press('I have it on paper')
    nth = ['first', 'second', 'third', 'fourth'].index(page.locator('dialog.ask label', has_text='word from your paper').inner_text().split()[2])
    page.get_by_label('word from your paper').fill(words[nth]); press('Finish')
    page.locator('.gate').wait_for()
    touch = page.get_by_role('button', name='Use fingerprint, face or device PIN')
    assert not touch.is_visible()
    page.get_by_label('Password', exact=True).fill(PASSWORD); press('Sign in'); page.locator('.gate').wait_for(state='detached')
    page.click('#account'); press('Turn it on')
    page.get_by_label('Your password now').fill(PASSWORD); page.locator('dialog.ask').get_by_role('button', name='Turn it on').click()
    page.get_by_text('You have 2 ways back in').wait_for()
    press('Sign out'); page.locator('.gate').wait_for(); touch.wait_for()
    touch.click(); page.locator('.gate').wait_for(state='detached')
    # It also proves who asks for a new password.
    page.click('#account'); press('Change password')
    page.locator('dialog.ask').get_by_label('Password', exact=True).fill('bukas na lihim na salita'); page.get_by_label('The same password again').fill('bukas na lihim na salita'); press('Change it')
    page.get_by_text('Password changed').wait_for()
    # Somebody whom the device does not know stays outside. The pretend reader stays shut after that, also without this app, so trying again is not tested.
    press('Sign out'); touch.wait_for(); verified(False); touch.click(); page.get_by_text('The device did not confirm that it is you').wait_for(); assert page.locator('.gate').count()
    page.get_by_label('Password', exact=True).fill('bukas na lihim na salita'); press('Sign in'); page.locator('.gate').wait_for(state='detached')
    page.click('#account'); press('Turn it off'); page.get_by_text('You have one way back in').wait_for()
    press('Sign out'); page.locator('.gate').wait_for(); page.wait_for_timeout(300); assert not touch.is_visible()
    assert not errors, errors
    print('PASS touch')
