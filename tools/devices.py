"""Opens every page on phones, tablets, laptops and large screens, and lists what is misplaced. Needs Playwright, and the server on port 4876."""
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from playwright.sync_api import sync_playwright

SIZES = [(320, 568), (360, 800), (390, 844), (430, 932), (844, 390), (600, 960), (768, 1024), (820, 1180), (1024, 768), (1180, 820),
         (1280, 720), (1366, 768), (1536, 864), (1920, 1080), (2560, 1440), (3840, 2160)]
PAGES = ['home', 'studio', 'builder', 'church', 'territory', 'board', 'sources', 'learn', 'rooms', 'account']
FIND = r"""() => {
  const out = [], W = document.documentElement.clientWidth, seen = x => { const r = x.getBoundingClientRect(), shut = x.closest('details:not([open])'); return r.width > 1 && r.height > 1 && x.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && !(shut && !x.closest('summary')) && !x.closest('[hidden],[inert],.skip,[aria-hidden=true]'); };
  const name = x => (x.getAttribute('aria-label') || x.textContent || x.id || x.className || x.tagName).trim().replace(/\s+/g, ' ').slice(0, 40);
  const box = x => { let r = x.getBoundingClientRect(), a = [r.left, r.top, r.right, r.bottom]; for (let p = x.parentElement; p && p !== document.body; p = p.parentElement) if (/auto|scroll|hidden|clip/.test(getComputedStyle(p).overflowX + getComputedStyle(p).overflowY)) { const q = p.getBoundingClientRect(); a = [Math.max(a[0], q.left), Math.max(a[1], q.top), Math.min(a[2], q.right), Math.min(a[3], q.bottom)]; } return a; };
  if (document.documentElement.scrollWidth > W + 1) out.push('WIDE the page scrolls sideways by ' + (document.documentElement.scrollWidth - W));
  const taps = [...document.querySelectorAll('button,select,input:not([type=file]),summary,a[href]')].filter(seen).map(x => [x, box(x)]).filter(([, b]) => b[2] - b[0] > 2 && b[3] - b[1] > 2);
  for (const [x, b] of taps) {
    if (b[2] > W + 1 || b[0] < -1) out.push('OUTSIDE ' + name(x));
    if (x.tagName === 'BUTTON' && x.scrollWidth > x.clientWidth + 2 && !x.querySelector('svg,canvas')) out.push('CUT ' + name(x));
    if (!/checkbox|radio|range/.test(x.type) && x.tagName !== 'A' && Math.min(x.offsetWidth, x.offsetHeight) < 24) out.push('SMALL ' + name(x) + ' ' + x.offsetWidth + 'x' + x.offsetHeight);
  }
  for (let i = 0; i < taps.length; i++) for (let j = 0; j < i; j++) { const [x, a] = taps[i], [y, b] = taps[j]; if (x.contains(y) || y.contains(x) || x.closest('label') && x.closest('label') === y.closest('label') || x.closest('.stage') !== y.closest('.stage')) continue; const w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]); if (w > 3 && h > 3) out.push('OVER ' + name(x) + ' on ' + name(y)); }
  // Words that touch other words of the page, apart from pictures, where another test looks.
  for (const x of document.querySelectorAll('h1,h2,h3,p,small,strong,label')) if (seen(x) && !x.closest('svg,.stage,.thumb,.slides-strip,.home-starts') && x.scrollWidth > x.clientWidth + 3 && getComputedStyle(x).display !== 'inline') out.push('SPILL ' + name(x));
  const main = document.querySelector('#page > *:last-child')?.getBoundingClientRect(), used = Math.max(...[...document.querySelectorAll('#page *')].filter(x => x.children.length === 0 && seen(x)).map(x => x.getBoundingClientRect().right), 0) - Math.min(...[...document.querySelectorAll('#page *')].filter(x => x.children.length === 0 && seen(x)).map(x => x.getBoundingClientRect().left), W);
  if (W >= 1280 && used < W * .66) out.push('NARROW uses ' + Math.round(used / W * 100) + '% of the width');
  return [...new Set(out)].slice(0, 12);
}"""


def look(size):
    w, h = size
    lines, shots = [], Path(sys.argv[1]) if len(sys.argv) > 1 else None
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_context(viewport={'width': w, 'height': h}, has_touch=w < 1100).new_page()
        page.on('pageerror', lambda e: lines.append(f'{w}x{h} ERROR {e}'))
        page.goto('http://127.0.0.1:4876/')
        for view in PAGES:
            if view != 'home':
                view == 'rooms' and page.click('.tools summary')
                page.click('#account' if view == 'account' else f'nav [data-view={view}]')
            sample = page.get_by_role('button', name='See a sample', exact=True)
            if view in ('church', 'territory', 'board', 'rooms') and sample.count():
                sample.first.click()
            page.wait_for_timeout(450)
            lines += [f'{w}x{h} {view}: {x}' for x in page.evaluate(FIND)]
            if shots:
                page.screenshot(path=shots / f'{view}_{w}.png')
            # A window that opens over the page keeps one column, and nothing in it is cut.
            opens = {'home': '#comfort', 'account': '#page >> text="Make an account"', 'rooms': '#page >> text="Make a public copy"'}.get(view)
            if opens:
                page.click(opens)
                page.wait_for_timeout(300)
                if page.evaluate("getComputedStyle(document.querySelector('dialog[open] > .panel-body')).gridTemplateColumns.split(' ').length") > 1:
                    lines.append(f'{w}x{h} {view}: COLUMNS the window over the page is split')
                lines += [f'{w}x{h} {view} window: {x}' for x in page.evaluate(FIND) if not x.startswith(('NARROW', 'OVER'))]
                page.keyboard.press('Escape')
            if view == 'home':
                page.wait_for_timeout(100)
                # The browser offers to install the app, which puts one more button at the top.
                page.evaluate("document.querySelector('#install').hidden = false")
                lines += [f'{w}x{h} with Install app: {x}' for x in page.evaluate(FIND) if not x.startswith(('NARROW', 'OVER'))]
                page.evaluate("document.querySelector('#install').hidden = true")
                page.click('#find')
                page.wait_for_timeout(200)
                lines += [f'{w}x{h} find: {x}' for x in page.evaluate(FIND) if not x.startswith(('NARROW', 'OVER'))]
                page.keyboard.press('Escape')
            if view == 'board':
                page.get_by_role('button', name='Show on screen', exact=True).click()
                page.wait_for_timeout(600)
                for scene in ['tour', 'shape', 'history', 'explore']:
                    if scene in ('shape', 'history'):
                        for _ in range(1 if scene == 'shape' else 3):
                            page.keyboard.press('ArrowRight')
                        page.wait_for_timeout(250)
                    if scene == 'explore':
                        page.get_by_role('button', name='Explore', exact=True).click()
                        page.wait_for_timeout(400)
                    lines += [f'{w}x{h} live {scene}: {x}' for x in page.evaluate(FIND) if not x.startswith(('NARROW', 'OVER'))]
                    if shots:
                        page.screenshot(path=shots / f'live-{scene}_{w}.png')
                page.get_by_role('button', name='Close', exact=True).click()
        browser.close()
    return lines


if __name__ == '__main__':
    with ThreadPoolExecutor(4) as pool:
        found = [line for lines in pool.map(look, SIZES) for line in lines]
    print('\n'.join(found) or f'Nothing misplaced on {len(PAGES)} pages in {len(SIZES)} sizes.')
    sys.exit(1 if found else 0)
