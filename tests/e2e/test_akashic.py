"""Public Akashic browser regression and matrix; no private data."""
from http.server import ThreadingHTTPServer
from functools import partial
from threading import Thread
from tempfile import TemporaryDirectory
from pathlib import Path
import io,subprocess,tarfile,json,time
from playwright.sync_api import sync_playwright,expect
from test_yggdrasil import ROOT,OUT,Handler,ready,assert_release,switch_release
def assert_no_overflow(page,case):
    diagnostic=page.evaluate("""()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,offenders:[...document.querySelectorAll('body *')].filter(e=>e.getClientRects().length).map(e=>{const r=e.getBoundingClientRect();return {tag:e.tagName,id:e.id,cls:typeof e.className==='string'?e.className:'svg',left:Math.round(r.left),right:Math.round(r.right),width:Math.round(r.width),scroll:e.scrollWidth,client:e.clientWidth}}).filter(x=>x.right>innerWidth+1||x.left< -1).slice(0,30)})""")
    assert diagnostic['scroll']<=diagnostic['width'],(case,diagnostic)

def fallback_links(browser,url):
    for lang in ('ko','en','ja'):
        ctx=browser.new_context(viewport={'width':320,'height':640},java_script_enabled=False,service_workers='block')
        page=ctx.new_page();page.goto(url+('' if lang=='ko' else lang+'/')+'#akashic-intelligence')
        links=page.locator('.akashic-fallback ul a');expect(links).to_have_count(6)
        assert links.evaluate_all("links=>links.every(a=>a.getBoundingClientRect().height>=44&&a.target==='_blank'&&a.rel.includes('noopener')&&a.rel.includes('noreferrer'))")
        assert_no_overflow(page,('fallback',lang))
        ctx.close()
    print('PASS three-language no-JS links and 44px touch targets')

def cross_links(browser,url):
    context=browser.new_context(viewport={'width':390,'height':844},service_workers='block',reduced_motion='reduce')
    page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(url)
    section=page.locator('#akashic-intelligence')
    page.locator('.orb[data-realm=marie]').focus()
    page.locator('[data-portal-action=akashic]').click()
    expect(section).to_have_attribute('data-ready','true')
    expect(section.locator('.akashic-detail')).to_contain_text('world:marie')
    section.locator('[data-akashic-destination=atlas]').click()
    expect(page.locator('.atlas-list button[data-id=marie]')).to_have_attribute('aria-pressed','true')
    page.locator('[data-atlas-akashic=marie]').click()
    expect(section.locator('.akashic-detail')).to_contain_text('realm:marie')
    section.locator('input[type=search]').fill('Marie')
    section.locator('.akashic-view [data-akashic-record="character:marie-asteria-public"]').click()
    section.locator('[data-akashic-destination=family]').click()
    expect(page.locator('[data-family-akashic=marie-asteria-public]')).to_be_visible()
    page.locator('[data-family-akashic=marie-asteria-public]').click()
    expect(section.locator('.akashic-detail')).to_contain_text('character:marie-asteria-public')
    assert not errors,errors
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    context.close()
    print('PASS independent tree, Atlas, Family and Akashic round trips')

def main():
    release={'directory':ROOT}
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,release=release))
    Thread(target=server.serve_forever,daemon=True).start()
    url=f'http://127.0.0.1:{server.server_port}/'
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch()
            fallback_links(browser,url)
            cross_links(browser,url)
            count=0
            for width in (320,390,768,1280,1440,1920):
                for lang in ('ko','en','ja'):
                    for theme in ('light','dark','system'):
                        page=browser.new_page(viewport={'width':width,'height':900},service_workers='block',reduced_motion='reduce')
                        errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
                        page.goto(url+('' if lang=='ko' else lang+'/')+'#akashic-intelligence')
                        s=page.locator('#akashic-intelligence');expect(s).to_have_attribute('data-ready','true')
                        if width<1200:page.locator('.menu-toggle').click()
                        page.locator('#theme-select').select_option(theme)
                        if width<1200 and page.locator('.menu-toggle').get_attribute('aria-expanded')=='true':page.locator('.menu-toggle').click()
                        assert s.locator('.akashic-recent h3').count()==1
                        for mode in ('archive','graph','chronicle','sources','canon'):
                            b=s.locator(f'[data-akashic-mode={mode}]');b.click();expect(b).to_have_attribute('aria-pressed','true')
                            assert_no_overflow(page,(width,lang,theme,mode))
                            if mode=='chronicle':expect(s.locator('[data-time-domain]')).to_have_count(4)
                            if mode=='canon':expect(s.locator('.akashic-full')).to_have_count(1)
                            count+=1
                        s.locator('[data-akashic-mode=archive]').click()
                        for q in ('마리','Marie','Ｍａｒｉｅ','マリー'):
                            s.locator('input[type=search]').fill(q)
                            expect(s.locator('.akashic-view [data-akashic-record]').first).to_have_attribute('data-akashic-record','character:marie-asteria-public')
                        assert not errors,errors
                        page.close()
            assert count==270
            print('PASS Akashic 270 viewport/theme/language/mode combinations')
            # Real update and rollback: verify controller and every cache resource.
            with TemporaryDirectory() as tmp:
                previous=Path(tmp)
                archive=subprocess.check_output(['git','archive','6bb618c5e248d37f39accc254f4e6c14cc06b524'],cwd=ROOT)
                with tarfile.open(fileobj=io.BytesIO(archive)) as t:t.extractall(previous,filter='data')
                release['directory']=previous
                context=browser.new_context();page=context.new_page();page.goto(url);ready(page,'2.6.0');assert_release(page,previous,'2.6.0')
                page=switch_release(context,page,release,ROOT,'2.7.0',url,'2.6.0')
                s=page.locator('#akashic-intelligence')
                page.goto(url+'#akashic-intelligence');expect(s).to_have_attribute('data-ready','true')
                s.locator('input[type=search]').fill('Marie');s.locator('.akashic-view [data-akashic-record]').first.click()
                s.locator('.akashic-detail').get_by_role('button',name='즐겨찾기',exact=True).click()
                context.set_offline(True);page.reload();expect(s).to_have_attribute('data-ready','true')
                s.locator('input[type=search]').fill('マリー');expect(s.locator('.akashic-view [data-akashic-record]').first).to_have_attribute('data-akashic-record','character:marie-asteria-public')
                context.set_offline(False)
                page=switch_release(context,page,release,previous,'2.6.0',url,'2.7.0')
                assert page.evaluate("JSON.parse(localStorage.getItem('astra.akashic.v1')).favorites.includes('character:marie-asteria-public')")
                page=switch_release(context,page,release,ROOT,'2.7.0',url,'2.6.0')
                page.goto(url+'#akashic-intelligence');expect(page.locator('#akashic-intelligence')).to_have_attribute('data-ready','true')
                assert page.evaluate("JSON.parse(localStorage.getItem('astra.akashic.v1')).favorites.includes('character:marie-asteria-public')")
                context.close()
            print('PASS Akashic real update, offline search, rollback and local favorites')
            browser.close()
    finally:server.shutdown();server.server_close()
if __name__=='__main__':main()
