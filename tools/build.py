import base64, hashlib, re, subprocess
from pathlib import Path

read = lambda path: Path(path).read_text(encoding='utf-8')
inline = lambda path: base64.b64encode(Path(path).read_bytes()).decode()
def small(source, *options):
    return subprocess.check_output(['tools/node_modules/.bin/esbuild', source, '--minify', *options]).decode().replace('\r\n', '\n').strip()
# Only the exact scripts and styles built here may run, so nothing injected into the page can.
allow = lambda code: "'sha256-" + base64.b64encode(hashlib.sha256(code.encode()).digest()).decode() + "'"
def swap(text, old, new):
    assert text.count(old) == 1, old
    return text.replace(old, new)

css = small('web/styles.css', '--external:/*.woff2', '--external:/reporting-shader.webp', '--bundle')
for font in ['instrument-sans', 'bricolage-grotesque']: css = swap(css, '/' + font + '.woff2', 'data:font/woff2;base64,' + inline('web/' + font + '.woff2'))
css = css.replace('/reporting-shader.webp', 'data:image/webp;base64,' + inline('web/reporting-shader.webp'))
js = swap(small('web/app.mjs', '--bundle', '--format=esm'), 'fetch("/demo.csv")', 'Promise.resolve(new Response(null,{status:204}))')
lib = read('web/powerpoint.js').strip()
first = small('web/first.js')
notices = '<!--\n' + (read('LICENSE') + read('web/instrument-sans-LICENSE.txt') + read('web/bricolage-grotesque-LICENSE.txt') + read('THIRD_PARTY.txt')).replace('--', '- -') + '\n-->'

FIRST = '<script src="/first.js"></script>'
LINKS = ['<link rel="manifest" href="app.webmanifest">', '<link rel="icon" href="icon-192.png">']
LIBRARY = '<script src="/powerpoint.js"></script>'
APP = '<script type="module" src="/app.mjs"></script>'
def page(scripts, extra='', images=''):
    # No connect-src: the browser itself blocks the page from sending reports anywhere.
    policy = ("default-src 'none'; script-src " + scripts + ' ' + allow(first) + "; style-src " + allow(css) + "; font-src data:; img-src " + images +
              "data: blob:; media-src blob:; base-uri 'none'; form-action 'none'" + extra)
    html = swap(read('web/index.html'), '<html lang="en">', '<html lang="en" data-edition="single">')
    html = swap(html, '<head>', '<head><meta http-equiv="Content-Security-Policy" content="' + policy + '"><meta name="referrer" content="no-referrer">')
    html = swap(html, '<link rel="stylesheet" href="/styles.css">', '<style>' + css + '</style>')
    html = swap(html, '<button type="button" data-view="directory">Map &amp; sources</button>', '')
    html = swap(html, FIRST, '<script>' + first + '</script>')
    return swap(html, APP, '<script type="module">' + js + '</script>') + notices

# One file that works from a download, a USB stick or an email attachment.
one = swap(page(allow(js) + ' ' + allow(lib)), LIBRARY, '<script>' + lib + '</script>')
for link in LINKS: one = swap(one, link, '')
Path('dist').mkdir(exist_ok=True)
Path('dist/Open_Knots_Studio_RC1.html').write_text(one, encoding='utf-8')

# The web edition: copy dist/site to any HTTPS static host, at the root or in a subfolder.
site = Path('dist/site')
site.mkdir(exist_ok=True)
web = page(allow(js) + " 'self'", "; manifest-src 'self'; worker-src 'self'", "'self' ")
# The PowerPoint library is half the page, so it loads after the app is on screen.
web = swap(web, LIBRARY, '')
web = swap(web, '</head>', '<script defer src="powerpoint.js"></script></head>')
web = swap(web, '<button type="button" class="action" id="install" hidden>Install app</button>',
           '<span class="get"><button type="button" class="action" id="install" hidden>Install app</button>'
           '<a class="action" href="Open_Knots.html" download title="One file that opens without internet. Nothing to install.">Download</a></span>')
(site / 'index.html').write_text(web, encoding='utf-8')
(site / 'Open_Knots.html').write_text(one, encoding='utf-8')
(site / 'powerpoint.js').write_text(lib, encoding='utf-8')
KEPT = ['app.webmanifest', 'icon-192.png', 'icon-512.png']
for file in KEPT: (site / file).write_bytes(Path('web', file).read_bytes())
worker = re.sub(r'const files = \[.*?\];', 'const files = ' + str(['./', 'powerpoint.js', *KEPT]) + ';', read('web/sw.js'), count=1, flags=re.S)
(site / 'sw.js').write_text(swap(worker, 'const savedFirst = false;', 'const savedFirst = true;'), encoding='utf-8')
