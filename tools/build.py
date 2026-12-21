from pathlib import Path
Path("dist").mkdir(exist_ok=True)
from pathlib import Path
import base64,re,subprocess
def inline(p):return base64.b64encode(Path(p).read_bytes()).decode()
css=Path('web/styles.css').read_text().replace('/instrument-sans.woff2','data:font/woff2;base64,'+inline('web/instrument-sans.woff2')).replace('/reporting-shader.webp','data:image/webp;base64,'+inline('web/reporting-shader.webp'))
js=subprocess.check_output(['tools/node_modules/.bin/esbuild','web/app.mjs','--bundle','--format=esm']).decode().replace('fetch("/demo.csv")','Promise.resolve(new Response(null,{status:204}))')
lib=Path('web/powerpoint.js').read_text()
html=Path('web/index.html').read_text().replace('<link rel="stylesheet" href="/styles.css">','<style>'+css+'</style>').replace('<script src="/powerpoint.js"></script>','<script>'+lib+'</script>').replace('<script type="module" src="/app.mjs"></script>','<script type="module">'+js+'</script>').replace('<button type="button" data-view="directory">Map &amp; sources</button>','').replace('<html lang="en">','<html lang="en" data-edition="single">').replace('<head>',"""<head><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src data: blob:; media-src blob:">""")
html+='<!--\n'+(Path('LICENSE').read_text()+Path('web/instrument-sans-LICENSE.txt').read_text()+Path('THIRD_PARTY.txt').read_text()).replace('--','- -')+'\n-->'
links='<link rel="manifest" href="app.webmanifest">','<link rel="icon" href="icon-192.png">'
one=html
for link in links:
    assert link in one
    one=one.replace(link,'')
Path('dist/Open_Knots_Studio_RC1.html').write_text(one)
# The web edition: the same page plus what a browser needs to install it. Copy dist/site to any HTTPS static host, at the root or in a subfolder.
# No connect-src: the browser itself blocks the page from sending reports anywhere.
site=Path('dist/site')
site.mkdir(exist_ok=True)
(site/'index.html').write_text(html.replace('media-src blob:"',"media-src blob:; manifest-src 'self'; worker-src 'self'\"").replace('img-src data: blob:',"img-src 'self' data: blob:"))
for file in ['app.webmanifest','icon-192.png','icon-512.png']:(site/file).write_bytes(Path('web',file).read_bytes())
(site/'sw.js').write_text(re.sub(r"const files = \[.*?\];","const files = ['./', 'app.webmanifest', 'icon-192.png', 'icon-512.png'];",Path('web/sw.js').read_text(),flags=re.S))
