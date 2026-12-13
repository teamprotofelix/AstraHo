"""Dedicated Yggdrasil browser matrix, failure isolation and real release transition."""
import io,json,subprocess,tarfile,threading,time
from functools import partial
from pathlib import Path
from tempfile import TemporaryDirectory
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from playwright.sync_api import sync_playwright,expect
from PIL import Image
from io import BytesIO
ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'test-results';OUT.mkdir(exist_ok=True)
BASE='992f06a4a133b8a8786edcc76358be78f377e8c0'
WORLDS=json.loads((ROOT/'data/worlds.json').read_text())
class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*args,release,**kwargs):
        super().__init__(*args,directory=str(release['directory']),**kwargs)
    def log_message(self,*args): pass
    def do_GET(self):
        if 'If-Modified-Since' in self.headers: del self.headers['If-Modified-Since']
        super().do_GET()
    def end_headers(self):
        self.send_header('Cache-Control','no-store')
        super().end_headers()
def ready(page,version):
    expect(page.get_by_text('오프라인 콘텐츠 준비 완료 · v'+version,exact=True)).to_be_visible(timeout=30000)
def mode(page,value):
    page.locator('.ygg-mode-group button').nth(0 if value=='tree' else 1).click()
    expect(page.locator('.tree-section')).to_have_attribute('data-ygg-view',value)
def save_screenshot(page,name):
    page.locator('.tree-stage').scroll_into_view_if_needed()
    page.evaluate("Promise.all([...document.querySelectorAll('.tree-stage img')].map(i=>i.decode()))")
    im=Image.open(BytesIO(page.screenshot(animations='disabled'))).convert('RGB')
    im.save(OUT/name,format='WEBP',quality=85,method=6)
def geometry(page):
    return page.evaluate("""() => {
      const stage=document.querySelector('.tree-stage');
      const svg=stage.querySelector('.ygg-energy');
      return [...stage.querySelectorAll('.orb')].map(o=>{
       const p=svg.querySelector('.ygg-branch[data-world="'+o.dataset.realm+'"]');
       const end=p.getPointAtLength(p.getTotalLength());
       const pt=new DOMPoint(end.x,end.y).matrixTransform(p.getScreenCTM());
       const r=o.getBoundingClientRect();
       return Math.hypot(pt.x-r.x-r.width/2,pt.y-r.y-r.height/2);
      });
    }""")
def matrix(browser,url):
    count=0
    for width in (320,390,768,1280,1440,1920):
        for lang in ('ko','en','ja'):
            for theme in ('light','dark','system'):
                page=browser.new_page(viewport={'width':width,'height':900},color_scheme='dark',reduced_motion='reduce',service_workers='block')
                page.goto(url+('' if lang=='ko' else lang+'/'))
                expect(page.locator('.ygg-controls')).to_be_visible()
                if width<1200: page.locator('.menu-toggle').click()
                page.locator('#theme-select').select_option(theme)
                if width<1200 and page.locator('.menu-toggle').get_attribute('aria-expanded')=='true': page.locator('.menu-toggle').click()
                page.locator('.ygg-controls select').select_option('off')
                for value in ('tree','constellation'):
                    mode(page,value)
                    expect(page.locator('.orb')).to_have_count(6)
                    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(width,lang,theme,value)
                    assert max(geometry(page))<1.5,(width,lang,theme,value,geometry(page))
                    for w in WORLDS:
                        orb=page.locator('.orb[data-realm="'+w['id']+'"]')
                        expect(orb).to_have_attribute('href',w['url'])
                        orb.focus()
                        expect(page.locator('#realm-visit')).to_have_attribute('href',w['url'])
                        expect(page.locator('.ygg-branch[data-world="'+w['id']+'"]')).to_have_attribute('data-active','true')
                    count+=1
                    if lang=='ko' and width in (390,1440) and theme in ('dark','light'):
                        save_screenshot(page,f'ygg-{value}-{theme}-{width}.webp')
                page.close()
    assert count==108
    print('PASS Yggdrasil 108 viewport/theme/language/mode combinations')
def interactions(browser,url):
    context=browser.new_context(viewport={'width':1280,'height':900},reduced_motion='no-preference')
    page=context.new_page();page.goto(url);ready(page,'2.4.0')
    section=page.locator('.tree-section');expect(page.locator('.ygg-controls')).to_be_visible()
    page.locator('.orb[data-realm="marie"]').focus()
    mode(page,'constellation')
    expect(section).to_have_attribute('data-active','marie')
    page.locator('.orb[data-realm="serena"]').hover()
    expect(section).to_have_attribute('data-active','serena')
    page.locator('.orb[data-realm="marie"]').focus()
    expect(section).to_have_attribute('data-active','marie')
    assert page.evaluate("JSON.parse(localStorage.getItem('astra.companion.v1')||'{\"recents\":[]}').recents.length===0")
    page.locator('.companion-card button').first.click()
    expect(page.locator('.orb[data-realm="marie"]')).to_have_attribute('data-favorite','true')
    expect(page.locator('#ygg-state-marie')).to_contain_text('즐겨찾기')
    tab=context.new_page();tab.goto(url)
    expect(tab.locator('.orb[data-realm="marie"]')).to_have_attribute('data-favorite','true')
    tab.locator('.companion-card button').first.click()
    expect(page.locator('.orb[data-realm="marie"]')).to_have_attribute('data-favorite','false')
    tab.close()
    page.locator('.ygg-controls select').select_option('full')
    page.locator('.tree-stage').scroll_into_view_if_needed()
    expect(section).to_have_attribute('data-ygg-running','true')
    stats=page.evaluate("""() => new Promise(resolve=>{let a=[];function f(t){a.push(t);if(a.length===61){const d=a.slice(1).map((v,i)=>v-a[i]);resolve({frames:d.length,meanMs:d.reduce((x,y)=>x+y,0)/d.length,maxMs:Math.max(...d)});}else requestAnimationFrame(f);}requestAnimationFrame(f);})""")
    (OUT/'ygg-frame-sample.json').write_text(json.dumps(stats,indent=2))
    page.locator('#about').scroll_into_view_if_needed()
    expect(section).to_have_attribute('data-ygg-running','false')
    page.emulate_media(reduced_motion='reduce')
    expect(section).to_have_attribute('data-ygg-effects','reduced')
    page.locator('.ygg-controls select').select_option('off')
    expect(section).to_have_attribute('data-ygg-effects','off')
    context.set_offline(True)
    page.reload()
    expect(section).to_have_attribute('data-ygg-view','constellation')
    expect(section).to_have_attribute('data-ygg-effects','off')
    page.locator('.orb[data-realm="serena"]').focus()
    expect(page.locator('#realm-visit')).to_have_attribute('href',next(w['url'] for w in WORLDS if w['id']=='serena'))
    mode(page,'tree')
    context.close()
    page=browser.new_page(service_workers='block')
    page.route('**/src/components/yggdrasil.js',lambda route:route.abort())
    page.goto(url)
    expect(page.locator('#my-universe')).to_be_visible()
    expect(page.locator('.ygg-controls')).to_have_count(0)
    page.locator('.orb[data-realm="marie"]').focus()
    expect(page.locator('#realm-visit')).to_have_attribute('href',WORLDS[0]['url'])
    page.close()
    print('PASS Yggdrasil preference, favorites, offline, motion and optional import failure')
def switch_release(context,page,release,directory,version,url):
    release['directory']=directory
    page.evaluate('navigator.serviceWorker.getRegistration().then(r=>r.update())')
    page.wait_for_function('navigator.serviceWorker.getRegistration().then(r=>!!r.waiting)',timeout=30000)
    worker=next(w for w in reversed(context.service_workers) if w.evaluate('self.ASTRA_PRECACHE?.version')==version)
    page.close()
    assert worker.evaluate("""async()=>{const end=Date.now()+20000;while(Date.now()<end){if(!self.registration.waiting&&self.registration.active?.state==='activated')return true;await new Promise(r=>setTimeout(r,50));}return false;}""")
    page=context.new_page();page.goto(url);ready(page,version)
    return page
def transition(browser,url,release,previous):
    release['directory']=previous
    context=browser.new_context();page=context.new_page();page.goto(url);ready(page,'2.3.0')
    page.locator('.companion-card button').first.click()
    snapshot=page.evaluate("localStorage.getItem('astra.companion.v1')")
    page=switch_release(context,page,release,ROOT,'2.4.0',url)
    expect(page.locator('.ygg-controls')).to_be_visible()
    mode(page,'constellation')
    assert page.evaluate("localStorage.getItem('astra.companion.v1')")==snapshot
    page=switch_release(context,page,release,previous,'2.3.0',url)
    expect(page.locator('.ygg-controls')).to_have_count(0)
    assert page.evaluate("localStorage.getItem('astra.companion.v1')")==snapshot
    context.close()
    release['directory']=ROOT
    print('PASS real v2.3.0 to v2.4.0 update and rollback')
if __name__=='__main__':
    release={'directory':ROOT}
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,release=release))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    url=f'http://127.0.0.1:{server.server_port}/'
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch()
            matrix(browser,url)
            interactions(browser,url)
            archive=subprocess.check_output(['git','archive',BASE],cwd=ROOT)
            with TemporaryDirectory() as d:
                with tarfile.open(fileobj=io.BytesIO(archive)) as tar: tar.extractall(d,filter='data')
                transition(browser,url,release,Path(d))
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
