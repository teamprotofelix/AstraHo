"""Family browser matrix and real v2.5 release transition."""
import io,subprocess,tarfile,threading
from functools import partial
from pathlib import Path
from tempfile import TemporaryDirectory
from http.server import ThreadingHTTPServer
from playwright.sync_api import sync_playwright,expect
from PIL import Image
from test_yggdrasil import ROOT,OUT,Handler,ready,assert_release,switch_release
BASE='c23eafa3ef545329c4d8d88b02634442ebbbdda1'
def matrix(browser,url):
    count=0
    for width in (320,390,768,1280,1440,1920):
        for lang in ('ko','en','ja'):
            for theme in ('light','dark','system'):
                page=browser.new_page(viewport={'width':width,'height':900},reduced_motion='reduce',service_workers='block')
                page.goto(url+('' if lang=='ko' else lang+'/')+'#family-of-stars')
                s=page.locator('#family-of-stars');expect(s).to_have_attribute('data-ready','true')
                if width<1200:page.locator('.menu-toggle').click()
                page.locator('#theme-select').select_option(theme)
                if width<1200 and page.locator('.menu-toggle').get_attribute('aria-expanded')=='true':page.locator('.menu-toggle').click()
                for mode in ('archive','bonds','organization','growth'):
                    b=s.locator(f'[data-family-mode={mode}]');b.click();expect(b).to_have_attribute('aria-pressed','true')
                    expect(s.locator('[data-family-id]')).to_have_count(1)
                    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(width,lang,theme,mode)
                    count+=1
                    if width in (390,1440) and lang=='ko' and theme in ('light','dark'):
                        s.locator('[data-family-id]').click()
                        Image.open(io.BytesIO(s.screenshot(animations='disabled'))).convert('RGB').save(OUT/f'family-{mode}-{theme}-{width}.webp',quality=85)
                page.close()
    assert count==216
    print('PASS Family 216 viewport/theme/language/mode combinations')
def interactions(browser,url):
    context=browser.new_context(service_workers='block');page=context.new_page();page.goto(url+'#family-of-stars');s=page.locator('#family-of-stars');expect(s).to_have_attribute('data-ready','true')
    s.locator('[data-family-id]').click();expect(s.locator('.family-profile')).to_be_visible()
    s.locator('[data-family-favorite]').click();expect(s.locator('[data-family-favorite]')).to_have_attribute('aria-pressed','true')
    s.locator('input[type=search]').fill('ＭＡＲＩＥ');expect(s.locator('[data-family-id]')).to_have_count(1)
    s.locator('input[type=search]').fill('none-xyz');expect(s.locator('[data-family-id]')).to_have_count(0);expect(s.locator('.family-profile')).to_be_hidden()
    page.reload();expect(s).to_have_attribute('data-ready','true');s.locator('[data-family-id]').click();expect(s.locator('[data-family-favorite]')).to_have_attribute('aria-pressed','true')
    s.locator('[data-family-mode=bonds]').click();expect(s.locator('svg [role=button]')).to_have_count(1)
    s.locator('.family-profile button').last.click()
    atlas=page.locator('#world-atlas');expect(atlas).to_have_attribute('data-ready','true')
    expect(atlas.locator('.atlas-node[data-selected=true]')).to_have_count(1)
    atlas.locator('.atlas-detail button').filter(has_text='관련 공개 인물 보기').click()
    expect(s.locator('[data-family-id]')).to_have_count(1)
    context.close()
    context=browser.new_context(java_script_enabled=False,service_workers='block');page=context.new_page();page.goto(url+'#family-of-stars');expect(page.locator('.family-fallback')).to_be_visible();expect(page.locator('.realm-card')).to_have_count(6);context.close()
def main():
    release={'directory':ROOT}
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,release=release))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    url=f'http://127.0.0.1:{server.server_port}/'
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch()
            matrix(browser,url);interactions(browser,url)
            with TemporaryDirectory() as tmp:
                previous=Path(tmp);archive=subprocess.check_output(['git','archive',BASE],cwd=ROOT)
                with tarfile.open(fileobj=io.BytesIO(archive)) as t:t.extractall(previous,filter='data')
                release['directory']=previous
                context=browser.new_context();page=context.new_page();page.goto(url);ready(page,'2.5.0');assert_release(page,previous,'2.5.0')
                page=switch_release(context,page,release,ROOT,'2.6.0',url,'2.5.0')
                context.set_offline(True);page.goto(url+'#family-of-stars');expect(page.locator('#family-of-stars')).to_have_attribute('data-ready','true');context.set_offline(False)
                page=switch_release(context,page,release,previous,'2.5.0',url,'2.6.0')
                page=switch_release(context,page,release,ROOT,'2.6.0',url,'2.5.0')
                context.close()
            browser.close()
    finally:server.shutdown()
if __name__=='__main__':main()
