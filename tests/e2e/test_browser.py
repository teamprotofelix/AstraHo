"""Chromium regression at six viewports; artifacts are real screenshots."""
import hashlib, json, threading, os, time
from PIL import Image
from io import BytesIO
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from playwright.sync_api import sync_playwright, expect
ROOT=Path(__file__).resolve().parents[2]
worlds=json.loads((ROOT/'data/worlds.json').read_text())
out=ROOT/'test-results';out.mkdir(exist_ok=True)
release_overrides={}

class ReleaseHandler(SimpleHTTPRequestHandler):
    def end_headers(self):
        # Reproduce a realistic fresh HTTP-cache entry for the old stylesheet.
        if self.path.split('?',1)[0]=='/styles.css':self.send_header('Cache-Control','public, max-age=3600')
        super().end_headers()
    def do_GET(self):
        path=self.path.split('?',1)[0]
        override=release_overrides.get(path)
        if override is None:
            return super().do_GET()
        self.send_response(200)
        self.send_header('Content-Type',self.guess_type(path))
        self.send_header('Content-Length',str(len(override)))
        self.end_headers()
        self.wfile.write(override)

server=ThreadingHTTPServer(('127.0.0.1',0),partial(ReleaseHandler,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/'
def assert_controls(page, label):
    bad=page.evaluate("""() => [...document.querySelectorAll('.brand,.menu-toggle,.nav a,.theme-control,select,.portal-detail__visit,.gate-index a,.realm-card,.orb')].filter(e=>e.getClientRects().length && getComputedStyle(e).visibility!=='hidden').flatMap(e=>{const r=e.getBoundingClientRect();return r.left < -1 || r.right > innerWidth+1 || (e.clientWidth>0 && e.scrollWidth>e.clientWidth+2 && !e.classList.contains('orb')) ? [[e.tagName,e.className,r.left,r.right,e.scrollWidth,e.clientWidth]] : []})""")
    assert not bad,(label,bad)
def wait_for_worker(page, expression):
    deadline=time.monotonic()+30
    while time.monotonic()<deadline:
        if page.evaluate(expression):
            return
        time.sleep(0.1)
    raise AssertionError(f'Service worker condition timed out: {expression}')

def screenshot_webp(page,name):
    page.evaluate("Promise.all([...document.images].map(i=>{i.loading='eager';return i.decode()}))")
    raw=page.screenshot(animations='disabled')
    im=Image.open(BytesIO(raw)).convert('RGB')
    im.thumbnail((960,960))
    path=out/name
    im.save(path,format='WEBP',quality=72,method=6)
try:
    with sync_playwright() as p:
        browser=p.chromium.launch()
        for width,height in [(1920,1080),(1440,900),(1280,720),(768,1024),(390,844),(320,640)]:
            page=browser.new_page(viewport={'width':width,'height':height},reduced_motion='reduce')
            errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
            page.goto(url,wait_until='networkidle')
            expect(page.locator('.orb')).to_have_count(len(worlds))
            expect(page.locator('.realm-card')).to_have_count(len(worlds))
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            for w in worlds:
                orb=page.locator(f'.orb[data-realm="{w["id"]}"]')
                expect(orb).to_be_visible()
                expect(orb).to_have_attribute('href',w['url'])
                expect(orb).to_have_attribute('aria-label',w['accessibilityLabel'])
                orb.focus()
                expect(page.locator('#realm-visit')).to_have_attribute('href',w['url'])
                expect(page.locator('#realm-description')).to_have_text(w['previewDescription'])
                assert orb.evaluate('(e)=>e.matches(":focus")')
                orb.dispatch_event('pointerdown')
                expect(page.locator('#realm-visit')).to_have_attribute('href',w['url'])
                label=orb.locator('.orb__label').bounding_box()
                if label: assert label['x']>=-1 and label['x']+label['width']<=width+1, (width,w['id'],label)
            assert page.evaluate('matchMedia("(prefers-reduced-motion: reduce)").matches')
            page.evaluate("Promise.all([...document.images].map(i=>{i.loading='eager';return i.decode()}))")
            assert page.evaluate('Array.from(document.images).every(i=>i.complete && i.naturalWidth>0)')
            assert not errors, errors
            page.locator('body').click(position={'x':1,'y':1})
            page.screenshot(path=str(out/f'{width}-after.png'),full_page=True,animations='disabled')
            page.close()
            nojs=browser.new_page(viewport={'width':width,'height':height},java_script_enabled=False)
            nojs.goto(url)
            for w in worlds:
                expect(nojs.locator(f'.orb[data-realm="{w["id"]}"]')).to_have_attribute('href',w['url'])
                expect(nojs.locator('.realm-card').filter(has_text=w['name'])).to_have_attribute('href',w['url'])
            nojs.close()
            print(f'PASS Chromium {width}x{height}')
        page=browser.new_page()
        page.route('**/src/core/catalog.js',lambda route:route.abort())
        page.goto(url)
        expect(page.locator('.realm-card')).to_have_count(len(worlds))
        for w in worlds: expect(page.locator(f'.orb[data-realm="{w["id"]}"]')).to_have_attribute('href',w['url'])
        page.close()
        page=browser.new_page()
        page.route('**/assets/world-tree.webp',lambda route:route.abort())
        page.goto(url)
        expect(page.locator('.tree-image')).to_have_attribute('alt',r'황금빛과 푸른빛으로 빛나는 웅장한 세계수. 별자리 테두리와 은하의 소용돌이 뿌리를 품고 있다.')
        expect(page.locator('.realm-card')).to_have_count(len(worlds))
        page.close()
        for width in (320,390,768,1280,1440,1920):
            for lang in ('ko','en','ja'):
                for theme in ('light','dark','system'):
                    page=browser.new_page(viewport={'width':width,'height':900},color_scheme='dark',reduced_motion='reduce')
                    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
                    page.goto(url+('' if lang=='ko' else lang+'/'))
                    expect(page.locator('html')).to_have_attribute('lang',lang)
                    expect(page.locator('.settings')).to_be_hidden()
                    if width>=1200:
                        assert page.locator('.nav>a').evaluate_all('links=>new Set(links.map(a=>Math.round(a.getBoundingClientRect().top))).size===1')
                    page.locator('.sky-gear').click()
                    page.locator('#theme-select').select_option(theme)
                    assert_controls(page,('settings',width,lang,theme))
                    page.keyboard.press('Escape')
                    expect(page.locator('.sky-gear')).to_be_focused()
                    expect(page.locator('html')).to_have_attribute('data-theme','dark' if theme=='system' else theme)
                    if not page.evaluate('document.documentElement.scrollWidth <= innerWidth'):
                        page.screenshot(path=str(out/f'overflow-{width}-{lang}-{theme}.png'),full_page=True,animations='disabled')
                        raise AssertionError((width,lang,theme,page.evaluate("Array.from(document.querySelectorAll('body *')).filter(e=>e.getBoundingClientRect().right>innerWidth+1).slice(0,15).map(e=>[e.tagName,e.className,e.getBoundingClientRect().right])")))
                    assert_controls(page,(width,lang,theme))
                    expect(page.locator('.orb')).to_have_count(7)
                    expect(page.locator('.realm-card')).to_have_count(7)
                    expect(page.locator('.world-gate img')).to_have_count(7)
                    expect(page.locator('.world-gate').first).to_have_attribute('href','https://myrmyl.eonia.nexus/')
                    page.locator('.world-gate--myrmyl').focus()
                    expect(page.locator('#realm-visit')).to_have_attribute('href','https://myrmyl.eonia.nexus/')
                    expect(page.locator('.portal-detail__atlas')).to_be_visible()
                    assert page.locator('.portal-detail__actions a, .portal-detail__actions button').evaluate_all("items=>items.every(e=>{const r=e.getBoundingClientRect();return r.width>=100&&r.height>=44&&r.height<=94&&r.x>=0&&r.right<=innerWidth})"), (width,lang,theme)
                    page.reload()
                    expect(page.locator('html')).to_have_attribute('data-theme','dark' if theme=='system' else theme)
                    assert not errors,errors
                    if width in (390,1440) and lang=='ko' and theme!='system':
                        page.screenshot(path=str(out/f'{width}-{theme}.png'),full_page=True,animations='disabled')
                    page.close()
        page=browser.new_page(viewport={'width':1440,'height':900},color_scheme='dark',reduced_motion='reduce')
        page.goto(url)
        page.locator('.sky-gear').click()
        page.locator('#theme-select').select_option('system')
        page.keyboard.press('Escape')
        page.emulate_media(color_scheme='light')
        expect(page.locator('html')).to_have_attribute('data-theme','light')
        page.locator('.sky-gear').click()
        page.locator('#theme-select').select_option('dark')
        page.keyboard.press('Escape')
        page.emulate_media(color_scheme='dark')
        page.emulate_media(color_scheme='light')
        expect(page.locator('html')).to_have_attribute('data-theme','dark')
        page.locator('.orb[data-realm="marie"]').focus()
        page.locator('.sky-gear').click()
        page.locator('[data-language="ja"]').click()
        expect(page.locator('html')).to_have_attribute('lang','ja')
        expect(page.locator('.tree-section')).to_have_attribute('data-active','marie')
        expect(page.locator('#realm-visit')).to_have_attribute('href',worlds[0]['url'])
        expect(page.locator('html')).to_have_attribute('data-theme','dark')
        page.close()
        for lang in ('en','ja'):
            nojs=browser.new_page(java_script_enabled=False,viewport={'width':390,'height':844})
            nojs.goto(url+lang+'/')
            expect(nojs.locator('html')).to_have_attribute('lang',lang)
            expect(nojs.locator('[data-language="ko"]')).to_be_visible()
            for w in worlds:
                expect(nojs.locator(f'.orb[data-realm="{w["id"]}"]')).to_have_attribute('href',w['url'])
            nojs.close()
        # Keyboard focus color uses the actual computed style, not a CSS source heuristic.
        page=browser.new_page(viewport={'width':1440,'height':900},color_scheme='light',reduced_motion='reduce')
        page.goto(url)
        page.locator('.sky-gear').click()
        page.locator('#theme-select').select_option('light')
        page.keyboard.press('Escape')
        assert page.locator('.tree-section').evaluate("e=>getComputedStyle(e,'::before').opacity")=='0'
        page.locator('.nav a[href="#tree"]').focus()
        assert page.locator('.nav a[href="#tree"]').evaluate("e=>getComputedStyle(e).outlineColor")=='rgb(52, 88, 137)'
        page.locator('.realm-card').first.focus()
        assert page.locator('.realm-card').first.evaluate("e=>getComputedStyle(e).outlineColor")=='rgb(52, 88, 137)'
        page.locator('.sky-gear').click()
        page.locator('#theme-select').select_option('dark')
        page.keyboard.press('Escape')
        page.locator('.nav a[href="#tree"]').focus()
        assert page.locator('.nav a[href="#tree"]').evaluate("e=>getComputedStyle(e).outlineColor")=='rgb(248, 221, 167)'
        page.close()
        # 200% zoom equivalent layout viewport, breakpoint boundaries and keyboard disclosure.
        for width in (640,1199,1200,1201):
            page=browser.new_page(viewport={'width':width,'height':720},reduced_motion='reduce')
            page.goto(url+'ja/')
            if width<1200:
                toggle=page.locator('.menu-toggle')
                toggle.click()
                page.locator('.settings-shortcut').click()
                expect(page.locator('#theme-select')).to_be_visible()
                page.keyboard.press('Escape')
                expect(toggle).to_have_attribute('aria-expanded','false')
                toggle.focus();page.keyboard.press('Enter')
                expect(toggle).to_have_attribute('aria-expanded','true')
                assert_controls(page,('breakpoint',width))
                page.locator('.nav a[href="#tree"]').focus()
                page.keyboard.press('Escape')
                expect(toggle).to_have_attribute('aria-expanded','false')
                expect(toggle).to_be_focused()
                toggle.click()
                page.locator('.nav a[href="#tree"]').click()
                expect(toggle).to_have_attribute('aria-expanded','false')
            else:
                assert_controls(page,('breakpoint',width))
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
            page.close()
        # Real Playwright touch events; orb preview does not open external page.
        page=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,reduced_motion='reduce')
        page.goto(url)
        page.locator('.orb[data-realm="marie"]').tap()
        expect(page.locator('.tree-section')).to_have_attribute('data-active','marie')
        expect(page.locator('#realm-visit')).to_have_attribute('href',worlds[0]['url'])
        assert len(page.context.pages)==1
        page.close()
        # Capture real browser screenshots for the graphical README (no mockups).
        for width,height,kind in [(1440,900,'desktop'),(390,844,'mobile')]:
            for mode in ('dark','light'):
                page=browser.new_page(viewport={'width':width,'height':height},color_scheme=mode,reduced_motion='reduce')
                page.goto(url,wait_until='networkidle')
                screenshot_webp(page,f'{kind}-{mode}.webp')
                page.close()
        for lang in ('en','ja'):
            page=browser.new_page(viewport={'width':960,'height':720},color_scheme='dark',reduced_motion='reduce')
            page.goto(url+lang+'/',wait_until='networkidle')
            screenshot_webp(page,f'locale-{lang}.webp')
            page.close()
        # Companion: a genuine offline browser context, not a simulated UI flag.
        context=browser.new_context(viewport={'width':390,'height':844},reduced_motion='reduce')
        page=context.new_page()
        page.goto(url)
        expect(page.locator('#my-universe')).to_contain_text('오프라인 콘텐츠 준비 완료',timeout=30000)
        button=page.locator('.companion-card button').first
        button.click()
        expect(button).to_have_attribute('aria-pressed','true')
        page.locator('.orb[data-realm="marie"]').focus()
        assert page.evaluate("JSON.parse(localStorage.getItem('astra.companion.v1')).recents.length") == 0
        page.route('https://marie.eonia.nexus/**',lambda route:route.abort())
        with context.expect_page() as popup:
            page.locator('.realm-card').first.click()
        popup.value.close()
        assert page.evaluate("JSON.parse(localStorage.getItem('astra.companion.v1')).recents[0].worldId")=='marie'
        context.set_offline(True)
        for language in ('','en/','ja/'):
            page.goto(url+language)
            expect(page.locator('.realm-card')).to_have_count(7)
            expect(page.locator('.companion-card button').first).to_have_attribute('aria-pressed','true')
            page.evaluate("Promise.all([...document.images].map(i=>{i.loading='eager';return i.decode()}))")
        page.locator('.companion-card button').first.click()
        expect(page.locator('.companion-card button').first).to_have_attribute('aria-pressed','false')
        context.set_offline(False)
        context.close()
        print('PASS Companion offline, three languages, favorites and real link activation')

        context=browser.new_context(viewport={'width':390,'height':844},reduced_motion='reduce')
        page=context.new_page()
        page.goto(url+'#my-universe')
        ready=page.get_by_text('오프라인 콘텐츠 준비 완료',exact=False)
        expect(ready).to_be_visible(timeout=30000)
        cdp=context.new_cdp_session(page)
        assert not cdp.send('Page.getInstallabilityErrors')['installabilityErrors']
        art=page.locator('.companion-sanctuary img')
        assert art.evaluate('(image) => image.decode().then(() => image.naturalWidth)')==1672
        page.locator('.companion-card button').first.click()
        other=context.new_page()
        other.goto(url+'en/')
        expect(other.locator('.companion-card button').first).to_have_attribute('aria-pressed','true')
        other.locator('.companion-card button').first.click()
        expect(page.locator('.companion-card button').first).to_have_attribute('aria-pressed','false')
        assert page.evaluate("""async () => {
          const key=(await caches.keys()).find(k=>k.startsWith('astra-companion:'));
          return (await caches.open(key)).delete('/assets/companion-sanctuary.webp');
        }""")
        page.get_by_role('button',name='오프라인 콘텐츠 복구').click()
        expect(page.get_by_role('button',name='오프라인 콘텐츠 복구')).to_be_enabled()
        expect(ready).to_be_visible()
        assert page.evaluate("""async () => {
          const key=(await caches.keys()).find(k=>k.startsWith('astra-companion:'));
          return !!(await (await caches.open(key)).match('/assets/companion-sanctuary.webp'));
        }""")
        page.locator('#my-universe').evaluate('(section) => section.scrollIntoView()')
        screenshot_webp(page,'companion-mobile.webp')
        desktop=context.new_page()
        desktop.set_viewport_size({'width':1280,'height':900})
        desktop.goto(url+'en/#my-universe')
        expect(desktop.get_by_role('heading',name='Offline Sanctuary')).to_be_visible()
        screenshot_webp(desktop,'companion-desktop.webp')
        desktop.close()

        original_css=(ROOT/'styles.css').read_bytes()
        next_css=original_css+b'\n/* update test */\n'
        precache=(ROOT/'precache.js').read_text()
        manifest=json.loads(precache.split(' = ',1)[1].strip().removesuffix(';'))
        manifest['version']='2.7.5'
        for entry in manifest['files']:
            if entry[0]=='styles.css':
                entry[1]=hashlib.sha1(b'blob '+str(len(next_css)).encode()+b'\0'+next_css).hexdigest()
        next_precache=('self.ASTRA_PRECACHE = '+json.dumps(manifest)+';').encode()
        release_overrides.update({'/precache.js':next_precache, '/styles.css':next_css})
        page.evaluate('navigator.serviceWorker.ready.then(reg => reg.update())')
        wait_for_worker(page,'navigator.serviceWorker.getRegistration().then(reg => !!reg?.waiting)')
        page.close()
        assert other.evaluate('navigator.serviceWorker.getRegistration().then(reg => !!reg.waiting)')
        assert other.evaluate("fetch('/styles.css').then(r=>r.text()).then(css=>!css.includes('update test'))")
        other.close()
        page=context.new_page()
        page.goto(url)
        wait_for_worker(page,'navigator.serviceWorker.getRegistration().then(reg => !!reg?.active && !reg.waiting)')
        page.reload()
        expect(page.get_by_text('오프라인 콘텐츠 준비 완료 · v2.7.5')).to_be_visible(timeout=30000)
        assert page.evaluate("fetch('/styles.css').then(r=>r.text()).then(css=>css.includes('update test'))")

        # A partially published rollback must never replace the active release.
        del release_overrides['/precache.js']
        assert page.evaluate("""async () => {
          const reg=await navigator.serviceWorker.ready;
          await reg.update();
          const worker=reg.installing;
          if(!worker)return !reg.waiting;
          if(worker.state==='redundant'||worker.state==='installed')return worker.state==='redundant';
          return new Promise(resolve => worker.addEventListener('statechange',()=>{
            if(worker.state==='redundant'||worker.state==='installed')resolve(worker.state==='redundant');
          }));
        }""")
        expect(page.get_by_text('오프라인 콘텐츠 준비 완료 · v2.7.5')).to_be_visible()
        assert page.evaluate("fetch('/styles.css').then(r=>r.text()).then(css=>css.includes('update test'))")
        # A rejected candidate must not leave a partial cache or replace the active worker.
        assert page.evaluate("(async()=>{const names=(await caches.keys()).filter(k=>k.startsWith('astra-companion:'));return names.length===1})()")
        assert page.evaluate('navigator.serviceWorker.getRegistration().then(r=>!r.waiting&&!r.installing)')
        print('PASS partial rollback rejected despite fresh HTTP cache; active release and cache intact')
        release_overrides.clear()
        page.evaluate('navigator.serviceWorker.ready.then(reg => reg.update())')
        wait_for_worker(page,'navigator.serviceWorker.getRegistration().then(reg => !!reg?.waiting)')
        page.close()
        page=context.new_page()
        page.goto(url)
        wait_for_worker(page,'navigator.serviceWorker.getRegistration().then(reg => !!reg?.active && !reg.waiting)')
        page.reload()
        expect(page.get_by_text('오프라인 콘텐츠 준비 완료 · v2.7.5')).to_be_visible(timeout=30000)
        assert page.evaluate("fetch('/styles.css').then(r=>r.text()).then(css=>!css.includes('update test'))")
        context.close()
        print('PASS Companion installable manifest, cache repair, two tabs, update and rollback')

        browser.close()
finally: server.shutdown()
