"""Public Akashic browser regression and matrix; no private data."""
from http.server import ThreadingHTTPServer
from functools import partial
from threading import Thread
from playwright.sync_api import sync_playwright,expect
from test_yggdrasil import ROOT,Handler
def main():
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(ROOT)))
    Thread(target=server.serve_forever,daemon=True).start()
    url=f'http://127.0.0.1:{server.server_port}/'
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch()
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
                        for mode in ('archive','graph','chronicle','sources','canon'):
                            b=s.locator(f'[data-akashic-mode={mode}]');b.click();expect(b).to_have_attribute('aria-pressed','true')
                            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(width,lang,theme,mode)
                            count+=1
                        s.locator('[data-akashic-mode=archive]').click()
                        for q in ('마리','Marie','Ｍａｒｉｅ','マリー'):
                            s.locator('input[type=search]').fill(q)
                            expect(s.locator('.akashic-view [data-akashic-record]').first).to_have_attribute('data-akashic-record','character:marie-asteria-public')
                        assert not errors,errors
                        page.close()
            assert count==270
            print('PASS Akashic 270 viewport/theme/language/mode combinations')
            browser.close()
    finally:server.shutdown();server.server_close()
if __name__=='__main__':main()
