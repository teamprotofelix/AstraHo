"""Chromium regression at six viewports; artifacts are real screenshots."""
import json, threading, os
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from playwright.sync_api import sync_playwright, expect
ROOT=Path(__file__).resolve().parents[2]
worlds=json.loads((ROOT/'data/worlds.json').read_text())
out=ROOT/'test-results';out.mkdir(exist_ok=True)
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/'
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
                    if width<1200: page.locator('.menu-toggle').click()
                    page.locator('#theme-select').select_option(theme)
                    expect(page.locator('html')).to_have_attribute('data-theme','dark' if theme=='system' else theme)
                    if not page.evaluate('document.documentElement.scrollWidth <= innerWidth'):
                        page.screenshot(path=str(out/f'overflow-{width}-{lang}-{theme}.png'),full_page=True,animations='disabled')
                        raise AssertionError((width,lang,theme,page.evaluate("Array.from(document.querySelectorAll('body *')).filter(e=>e.getBoundingClientRect().right>innerWidth+1).slice(0,15).map(e=>[e.tagName,e.className,e.getBoundingClientRect().right])")))
                    expect(page.locator('.orb')).to_have_count(6)
                    expect(page.locator('.realm-card')).to_have_count(6)
                    page.reload()
                    expect(page.locator('html')).to_have_attribute('data-theme','dark' if theme=='system' else theme)
                    assert not errors,errors
                    if width in (390,1440) and lang=='ko' and theme!='system':
                        page.screenshot(path=str(out/f'{width}-{theme}.png'),full_page=True,animations='disabled')
                    page.close()
        page=browser.new_page(viewport={'width':1440,'height':900},color_scheme='dark',reduced_motion='reduce')
        page.goto(url)
        page.locator('#theme-select').select_option('system')
        page.emulate_media(color_scheme='light')
        expect(page.locator('html')).to_have_attribute('data-theme','light')
        page.locator('#theme-select').select_option('dark')
        page.emulate_media(color_scheme='dark')
        page.emulate_media(color_scheme='light')
        expect(page.locator('html')).to_have_attribute('data-theme','dark')
        page.locator('.orb[data-realm="marie"]').focus()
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
        browser.close()
finally: server.shutdown()
