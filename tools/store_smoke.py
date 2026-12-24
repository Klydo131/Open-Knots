"""Checks what the browser's storage holds, and that no save is lost or left readable. Needs Playwright and the server on port 4876."""
from playwright.sync_api import sync_playwright

CHECK = """async () => {
  const s = await import('/store.mjs'), faults = [], is = (what, a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) faults.push(what + ': ' + JSON.stringify(a) + ', not ' + JSON.stringify(b)); };
  const v = { id: 'a'.repeat(16), vault: await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']) };
  const raw = key => new Promise(done => { const q = indexedDB.open('open-knots'); q.onsuccess = () => { const g = q.result.transaction('builder').objectStore('builder').get(key); g.onsuccess = () => { q.result.close(); done(g.result); }; }; });
  is('nothing is kept yet', await s.holdsWork(v), false);
  await s.writeKey('links', { t1: { handle: { name: 'Church.xlsx' }, given: { rows: [['North', 12345]] } } }, v);
  is('no figures stand beside a link', JSON.stringify(await raw('account/' + v.id + '/links')).includes('12345'), false);
  is('a link is no work', await s.holdsWork(v), false);
  let view = await s.outsideView(v); is('a link is told by its name', [view.count, view.open], [0, ['Church.xlsx']]);
  await s.writeKey('mailbox', { secret: 'x' }, v); is('a mailbox is work', await s.holdsWork(v), true);
  view = await s.outsideView(v); is('sealed', [view.count, view.sealed], [1, 1]);
  await s.writeKey('board', { handle: { name: 'Reports' }, name: 'Reports', org: 'hope-church', shown: [], own: [['Visits', 'adds up']] });
  await s.moveIn(v);
  is('the board moved', await raw('account/' + v.id + '/board'), { handle: { name: 'Reports' }, name: 'Reports' });
  is('what it showed is sealed', (await s.readKey('boardview', v)).org, 'hope-church'); is('nothing is left behind', await raw('board'), undefined);
  s.useVault(v);
  const k = s.keeper('church', 'My church'); await k.open(x => x);
  k.later(() => ({ n: 1 })); k.now(); k.later(() => ({ n: 2 })); k.now(); k.later(() => ({ n: 3 }));
  is('every save is waited for', await s.settle(), true); is('the last change is kept', await s.readKey('church'), { n: 3 });
  let broken = true; k.later(() => { if (broken) throw new Error('full'); return { n: 4 }; });
  is('a failed save is told', await s.settle(), false); broken = false;
  is('and tried again', await s.settle(), true); is('and then kept', await s.readKey('church'), { n: 4 });
  k.later(() => ({ n: 5 })); await k.forget(); is('cleared stays cleared', await raw('account/' + v.id + '/church'), undefined);
  await s.writeKey('church', { n: 6 }); s.abandon(); k.later(() => ({ n: 7 })); k.now();
  is('leaving does not wait', await s.settle(), true); is('nothing is written after that', await s.readKey('church'), { n: 6 });
  return faults;
}"""

with sync_playwright() as p:
    page = p.chromium.launch().new_page()
    page.goto('http://127.0.0.1:4876/store.mjs')
    faults = page.evaluate(CHECK)
    assert not faults, '\n'.join(faults)
    print('PASS storage')
