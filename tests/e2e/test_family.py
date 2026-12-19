"""Family browser matrix and real v2.5 release transition."""
import io,subprocess,tarfile,threading,json,copy
from functools import partial
from pathlib import Path
from tempfile import TemporaryDirectory
from http.server import ThreadingHTTPServer
from playwright.sync_api import sync_playwright,expect
from PIL import Image
from test_yggdrasil import ROOT,OUT,Handler,ready,assert_release,switch_release
BASE='c23eafa3ef545329c4d8d88b02634442ebbbdda1'
def assert_no_overflow(page,case):
    diagnostic=page.evaluate("""()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,offenders:[...document.querySelectorAll('body *')].filter(e=>e.getClientRects().length).map(e=>{const r=e.getBoundingClientRect();return {tag:e.tagName,id:e.id,cls:typeof e.className==='string'?e.className:'svg',left:Math.round(r.left),right:Math.round(r.right),width:Math.round(r.width),scroll:e.scrollWidth,client:e.clientWidth}}).filter(x=>x.right>innerWidth+1||x.left< -1).slice(0,30)})""")
    assert diagnostic['scroll']<=diagnostic['width'],(case,diagnostic)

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
                    assert_no_overflow(page,(width,lang,theme,mode))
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
    page.reload();expect(s).to_have_attribute('data-ready','true');expect(s.locator('input[type=search]')).to_have_value('none-xyz');expect(s.locator('[data-family-id]')).to_have_count(0)
    s.locator('.star-filters summary').click()
    s.get_by_role('button',name='초기화',exact=True).click();expect(s.locator('[data-family-id]')).to_have_count(1)
    s.locator('[data-family-id]').click();expect(s.locator('[data-family-favorite]')).to_have_attribute('aria-pressed','true')
    second=context.new_page();second.goto(url+'#family-of-stars');other=second.locator('#family-of-stars');expect(other).to_have_attribute('data-ready','true')
    s.locator('input[type=search]').fill('none-xyz');expect(other.locator('input[type=search]')).to_have_value('none-xyz');expect(other.locator('[data-family-id]')).to_have_count(0)
    other.locator('.star-filters summary').click()
    other.get_by_role('button',name='초기화',exact=True).click();expect(s.locator('input[type=search]')).to_have_value('');second.close()
    s.locator('[data-family-id]').click()
    s.locator('[data-family-mode=bonds]').click();expect(s.locator('svg [role=button]')).to_have_count(1)
    expect(s.locator('.family-profile [data-family-atlas]')).to_have_count(1)
    s.locator('.family-profile [data-family-atlas]').click()
    atlas=page.locator('#world-atlas');expect(atlas).to_have_attribute('data-ready','true')
    expect(atlas.locator('.atlas-node[data-selected=true]')).to_have_count(1)
    atlas.locator('.atlas-detail button').filter(has_text='관련 공개 인물 보기').click()
    expect(s.locator('[data-family-id]')).to_have_count(1)
    context.close()
    context=browser.new_context(java_script_enabled=False,service_workers='block');page=context.new_page();page.goto(url+'#family-of-stars');expect(page.locator('.family-fallback')).to_be_visible();expect(page.locator('.realm-card')).to_have_count(7);context.close()
def fixture():
    # TEST ONLY: generated data is intercepted in the browser; never written to public catalog.
    d=json.loads((ROOT/'data/family/catalog.json').read_text())
    template=d['characters'][0]
    def loc(s):return dict(ko=s,en=s,ja=s)
    d['characters']=[]
    for i in range(100):
        c=copy.deepcopy(template);c.update(id=f'fixture-{i:03}',name=f'Test {i:03}',localizedName=loc(f'Test {i:03}'),aliases=[f'Fixture {i:03}']);d['characters'].append(c)
    d['relationships']=[]
    for i in range(250):
        a=i%100;b=(a+1+i//100)%100
        d['relationships'].append(dict(id=f'edge-{i:03}',sourceRefs=template['sourceRefs'],publicationStatus='PUBLIC',continuityId=template['continuityId'],canonClass='SIMULATION',edition=template['edition'],fromCharacterId=f'fixture-{a:03}',toCharacterId=f'fixture-{b:03}',relationshipType='COMMAND' if i%2 else 'COMPANION',direction='DIRECTED' if i%2 else 'UNDIRECTED',localizedDescription=loc(f'Synthetic edge {i:03}')))
    return d
def synthetic(browser,url):
    ctx=browser.new_context(viewport={'width':1440,'height':1000},service_workers='block');page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.route('**/data/family/catalog.json',lambda route:route.fulfill(json=fixture()))
    page.goto(url+'#family-of-stars');s=page.locator('#family-of-stars');expect(s).to_have_attribute('data-ready','true')
    s.locator('[data-family-mode=bonds]').click();nodes=s.locator('svg [data-family-node]');expect(nodes).to_have_count(100);expect(s.locator('svg line')).to_have_count(250);expect(s.locator('svg line[marker-end]')).to_have_count(125)
    expect(s.locator('.family-profile')).to_be_hidden()
    node=nodes.nth(50);node.locator('circle').click();expect(node).to_have_attribute('aria-pressed','true');expect(s.locator('.family-profile h3')).to_have_text('Test 050')
    node2=nodes.nth(51);node2.focus();node2.press('Enter');expect(node2).to_have_attribute('aria-pressed','true');expect(s.locator('.family-profile h3')).to_have_text('Test 051')
    graph=s.locator('.family-graph');graph.scroll_into_view_if_needed();box=graph.bounding_box();before=graph.get_attribute('viewBox')
    page.mouse.move(box['x']+10,box['y']+10);page.mouse.down();page.mouse.move(box['x']+60,box['y']+40,steps=5);page.mouse.up()
    assert graph.get_attribute('viewBox')!=before;expect(s.locator('.family-profile h3')).to_have_text('Test 051')
    field=s.locator('input[type=search]');field.fill('Fixture 001');expect(nodes).to_have_count(1);expect(s.locator('svg line')).to_have_count(0);expect(s.locator('.family-profile')).to_be_hidden()
    field.fill('');expect(nodes).to_have_count(100);expect(s.locator('svg line')).to_have_count(250)
    s.locator('.star-filters summary').click()
    s.get_by_role('button',name='초기화',exact=True).click()
    assert not errors,errors
    ctx.close()
    print('PASS Family synthetic 100 characters / 250 edges, mouse activation, keyboard, drag and endpoint filtering')
def cold_render(browser,url):
    # Block service workers in this visual-order check, never in the offline tests.
    ctx=browser.new_context(viewport={'width':390,'height':844},service_workers='block')
    page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.add_init_script("""window.__astraCold={};new PerformanceObserver(list=>{for(const e of list.getEntries())window.__astraCold[e.name]=e.startTime}).observe({type:'paint',buffered:true})""")
    page.goto(url)
    tree=page.locator('.tree-section');expect(tree).to_have_attribute('data-yggdrasil','true')
    page.locator('.tree-image').evaluate('(img)=>img.decode()')
    assert page.locator('.tree-image').evaluate('(img)=>getComputedStyle(img).maskImage')=='none'
    expect(tree).to_have_attribute('data-ygg-running','true')
    timing=page.evaluate("""()=>({paint:window.__astraCold,hero:performance.getEntriesByType('resource').find(e=>e.name.endsWith('/world-tree-mobile.webp'))?.startTime,modules:performance.getEntriesByType('resource').find(e=>e.name.endsWith('/app.js'))?.startTime})""")
    assert timing['hero'] is not None and timing['modules'] is not None and timing['hero']<=timing['modules'],timing
    assert not errors,errors
    print('PASS cold hero preload precedes app module; motion starts after image decode',timing)
    ctx.close()
def main():
    release={'directory':ROOT}
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,release=release))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    url=f'http://127.0.0.1:{server.server_port}/'
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch()
            cold_render(browser,url);matrix(browser,url);interactions(browser,url);synthetic(browser,url)
            with TemporaryDirectory() as tmp:
                previous=Path(tmp);archive=subprocess.check_output(['git','archive',BASE],cwd=ROOT)
                with tarfile.open(fileobj=io.BytesIO(archive)) as t:t.extractall(previous,filter='data')
                release['directory']=previous
                context=browser.new_context();page=context.new_page();page.goto(url);ready(page,'2.5.0');assert_release(page,previous,'2.5.0')
                page=switch_release(context,page,release,ROOT,'2.7.2',url,'2.5.0')
                context.set_offline(True);page.goto(url+'#family-of-stars');expect(page.locator('#family-of-stars')).to_have_attribute('data-ready','true');context.set_offline(False)
                page=switch_release(context,page,release,previous,'2.5.0',url,'2.7.2')
                page=switch_release(context,page,release,ROOT,'2.7.2',url,'2.5.0')
                context.close()
            browser.close()
    finally:server.shutdown()
if __name__=='__main__':main()
