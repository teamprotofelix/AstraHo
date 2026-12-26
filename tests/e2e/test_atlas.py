"""Atlas viewport matrix, isolation and real v2.4.0 release transition."""
import io,json,subprocess,tarfile,threading
from functools import partial
from pathlib import Path
from tempfile import TemporaryDirectory
from http.server import ThreadingHTTPServer
from playwright.sync_api import sync_playwright,expect
from PIL import Image
from test_yggdrasil import ROOT,OUT,Handler,ready,assert_release,switch_release
BASE='be89e0f4adc775f6c4ee853e697d620e0ef2ad81'
def matrix(browser,url):
    count=0
    for width in (320,390,768,1280,1440,1920):
        for lang in ('ko','en','ja'):
            for theme in ('light','dark','system'):
                page=browser.new_page(viewport={'width':width,'height':900},color_scheme='dark',reduced_motion='reduce',service_workers='block')
                page.goto(url+('' if lang=='ko' else lang+'/')+'#world-atlas')
                atlas=page.locator('#world-atlas')
                expect(atlas).to_have_attribute('data-ready','true')
                if width<1200: page.locator('.menu-toggle').click()
                page.locator('#theme-select').select_option(theme)
                if width<1200 and page.locator('.menu-toggle').get_attribute('aria-expanded')=='true': page.locator('.menu-toggle').click()
                for mode in ('realm','portal','expedition'):
                    atlas.locator('[data-mode="'+mode+'"]').click()
                    expect(atlas.locator('[data-mode="'+mode+'"]')).to_have_attribute('aria-pressed','true')
                    expect(atlas.locator('.atlas-list button')).to_have_count(9)
                    expect(atlas.locator('.atlas-node')).to_have_count(9)
                    expect(atlas.locator('.atlas-list button img')).to_have_count(9)
                    expect(atlas.locator('.atlas-node[data-id=myrmyl] image')).to_have_count(1)
                    expect(atlas.locator('.atlas-map-tools button')).to_have_count(0)
                    expect(atlas.locator('.atlas-edge')).to_have_count(7 if mode=='realm' else 0)
                    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(width,lang,theme,mode)
                    count+=1
                    if width in (390,1440) and theme in ('light','dark') and lang=='ko':
                        atlas.scroll_into_view_if_needed()
                        image=Image.open(io.BytesIO(page.screenshot(animations='disabled'))).convert('RGB')
                        image.save(OUT/f'atlas-{mode}-{theme}-{width}.webp',format='WEBP',quality=85)
                page.close()
    assert count==162
    print('PASS Atlas 162 viewport/theme/language/mode combinations')
def interactions(browser,url):
    context=browser.new_context(viewport={'width':1280,'height':900},service_workers='block')
    page=context.new_page();page.goto(url)
    atlas=page.locator('#world-atlas');atlas.scroll_into_view_if_needed()
    expect(atlas).to_have_attribute('data-ready','true')
    page.evaluate("""localStorage.setItem('astra.atlas.v1',JSON.stringify({version:1,mode:'portal',filters:{canon:'CANON',exploration:'CANDIDATE',access:'OPEN'}}))""")
    page.reload();atlas.scroll_into_view_if_needed()
    expect(atlas.locator('.atlas-node')).to_have_count(9)
    expect(atlas.locator('.atlas-map')).to_be_visible()
    expect(atlas.locator('.atlas-detail').last).to_be_hidden()
    atlas.locator('[data-mode=realm]').click()
    atlas.locator('.atlas-list button[data-id="marie"]').focus()
    page.keyboard.press('Enter')
    expect(atlas.locator('.atlas-node[data-selected="true"]')).to_have_count(1)
    expect(atlas.locator('.atlas-detail a[href="https://marie.eonia.nexus/"]')).to_have_count(1)
    expect(atlas.locator('.atlas-detail')).not_to_have_count(0)
    atlas.locator('.atlas-list button[data-id=myrmyl]').click()
    expect(atlas.locator('.atlas-detail a[href="https://myrmyl.eonia.nexus/"]')).to_have_count(1)
    atlas.locator('.atlas-list button[data-id=marie]').click()
    atlas.locator('input[type=search]').fill('ＭＡＲＩＥ')
    expect(atlas.locator('.atlas-list button')).to_have_count(1)
    atlas.locator('input[type=search]').fill('no-result-993')
    expect(atlas.locator('.atlas-node')).to_have_count(0)
    expect(atlas.locator('.atlas-list button')).to_have_count(0)
    expect(atlas.locator('.atlas-map')).to_be_hidden()
    atlas.get_by_role('button',name='모든 별 다시 보기').click()
    expect(atlas.locator('.atlas-node')).to_have_count(9)
    atlas.locator('[data-mode=portal]').click()
    expect(atlas.locator('.atlas-detail').last).to_be_hidden()
    expect(atlas.locator('.atlas-detail a[href="https://myrmyl.eonia.nexus/"]').first).to_be_visible()
    assert page.evaluate("JSON.parse(localStorage.getItem('astra.companion.v1')||'{\"recents\":[] }').recents.length===0")
    atlas.locator('[data-mode=realm]').click()
    atlas.locator('.atlas-list button[data-id=asteria-ii-public]').click()
    bookmark=atlas.locator('[data-atlas-bookmark]')
    bookmark.focus();page.keyboard.press('Enter')
    expect(bookmark).to_be_focused()
    expect(bookmark).to_have_attribute('aria-pressed','true')
    svg=atlas.locator('.atlas-map svg')
    expect(svg.locator('.atlas-chart-art')).to_have_count(1)
    page.evaluate("window.__atlasArt=document.querySelector('.atlas-chart-art');window.__atlasNode=document.querySelector('.atlas-node');window.__atlasButton=document.querySelector('.atlas-list button')")
    for _ in range(20):
        for mode in ('portal','expedition','realm'):
            atlas.locator(f'[data-mode={mode}]').click()
        atlas.locator('input[type=search]').fill('marie')
        atlas.locator('input[type=search]').fill('')
    assert page.evaluate("window.__atlasArt===document.querySelector('.atlas-chart-art')&&window.__atlasNode===document.querySelector('.atlas-node')&&window.__atlasButton===document.querySelector('.atlas-list button')")
    page.evaluate('delete window.__atlasArt;delete window.__atlasNode;delete window.__atlasButton')
    svg.scroll_into_view_if_needed()
    before=svg.get_attribute('viewBox')
    svg.evaluate("e=>e.dispatchEvent(new WheelEvent('wheel',{deltaY:-100,clientX:300,clientY:300,cancelable:true}))")
    assert svg.get_attribute('viewBox')!=before
    svg.press('Home')
    assert svg.get_attribute('viewBox')==before
    svg.press('+')
    before=svg.get_attribute('viewBox')
    box=svg.bounding_box()
    page.mouse.move(box['x']+box['width']*.10,box['y']+box['height']*.15)
    page.mouse.down();page.mouse.move(box['x']+box['width']*.20,box['y']+box['height']*.20,steps=4);page.mouse.up()
    assert svg.get_attribute('viewBox')!=before
    context.close()
    context=browser.new_context(java_script_enabled=False,service_workers='block')
    page=context.new_page();page.goto(url)
    expect(page.locator('.atlas-fallback a')).to_be_visible()
    expect(page.locator('.realm-card')).to_have_count(7)
    context.close()
    context=browser.new_context(service_workers='block')
    page=context.new_page();page.route('**/data/atlas/graph.json',lambda route:route.abort())
    page.goto(url+'#world-atlas');expect(page.locator('#world-atlas')).to_have_attribute('data-failed','true');expect(page.locator('.atlas-fallback a')).to_be_visible()
    expect(page.locator('.ygg-controls')).to_be_visible();expect(page.locator('.realm-card')).to_have_count(7)
    context.close()
    print('PASS Atlas filter, route invalidation, bookmark focus, mouse pan, no inferred visit, no-JS and failure isolation')
def cold_start(browser,url):
    context=browser.new_context(viewport={'width':390,'height':844},service_workers='block',reduced_motion='reduce')
    page=context.new_page();requests=[]
    page.on('request',lambda req:requests.append(req.url))
    page.goto(url)
    page.wait_for_timeout(500)
    assert page.locator('.tree-image').evaluate("(img)=>img.currentSrc.endsWith('/assets/world-tree-mobile.webp')")
    assert page.locator('.orb img').evaluate_all("imgs=>imgs.length===7&&imgs.every(i=>i.currentSrc.endsWith('-mobile.webp'))")
    assert not any('/data/atlas/graph.json' in x or '/src/components/world-atlas.js' in x for x in requests),requests
    expect(page.locator('#world-atlas')).not_to_have_attribute('data-ready','true')
    page.locator('.orb[data-realm=marie]').focus()
    expect(page.locator('.portal-detail [data-portal-action=atlas]')).to_have_count(1)
    expect(page.locator('.portal-detail [data-portal-action=akashic]')).to_have_count(1)
    page.locator('.portal-detail [data-portal-action=atlas]').click()
    expect(page.locator('#world-atlas')).to_have_attribute('data-ready','true')
    expect(page.locator('.atlas-list button[data-id=marie]')).to_have_attribute('aria-pressed','true')
    assert sum('/data/atlas/graph.json' in x for x in requests)==1
    context.close()
    context=browser.new_context(viewport={'width':1440,'height':900},service_workers='block',java_script_enabled=False)
    page=context.new_page();page.goto(url+'en/')
    assert page.locator('.tree-image').evaluate("(img)=>img.currentSrc.endsWith('/assets/world-tree.webp')")
    assert page.locator('.orb img').evaluate_all("imgs=>imgs.length===7&&imgs.every(i=>!i.currentSrc.endsWith('-mobile.webp')&&i.currentSrc.endsWith('.webp'))")
    expect(page.locator('.atlas-fallback a')).to_be_visible()
    context.close()
    print('PASS responsive official artwork, cold Atlas deferral, tree-to-Atlas selection and no-JS desktop')
def touch_and_route(browser,url):
    # Synthetic public-schema-compatible fixture is served only inside the test.
    graph=json.loads((ROOT/'data/atlas/graph.json').read_text())
    def portal(id,from_id,to_id,access):
        return dict(id=id,fromRealmUnused=None,**{'from':from_id,'to':to_id},type='EXPEDITION_PORTAL',direction='DIRECTED',access=access,canonClass='SIMULATION',publicationStatus='PUBLIC',sourceRefs=['bridge'],conditions={k:'TEST ONLY' for k in ('ko','en','ja')})
    graph['portals']=[portal('test-a','marie','skuld','OPEN'),portal('test-b','skuld','serena','INVITATION_REQUIRED')]
    for p in graph['portals']: p.pop('fromRealmUnused')
    context=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,service_workers='block')
    page=context.new_page()
    page.route('**/data/atlas/graph.json',lambda route:route.fulfill(json=graph))
    page.goto(url+'#world-atlas')
    atlas=page.locator('#world-atlas')
    expect(atlas).to_have_attribute('data-ready','true')
    route=atlas.locator('.atlas-detail').last
    route.locator('button').click()
    expect(atlas.locator('[data-mode=portal]')).to_have_attribute('aria-pressed','true')
    expect(route.locator('[role=status]')).not_to_have_text('')
    route.locator('select').first.select_option('marie')
    expect(route.locator('[role=status]')).to_have_text('')
    route.locator('button').click()
    route.locator('input[type=checkbox]').check()
    expect(route.locator('[role=status]')).to_have_text('')
    route.locator('input[type=checkbox]').uncheck()
    route.locator('select').first.select_option(index=0)
    route.locator('select').first.tap()
    expect(page.locator('.sky-picker')).to_be_visible()
    expect(page.locator('.sky-option img')).to_have_count(7)
    page.locator('.sky-option').filter(has_text='Marie World').tap()
    expect(route.locator('select').first).to_have_value('marie')
    route.locator('select').first.select_option('marie')
    route.locator('select').last.select_option('serena')
    route.locator('input[type=checkbox]').check()
    route.locator('button').click()
    expect(atlas.locator('.atlas-edge[data-active=true]')).to_have_count(2)
    expect(route.locator('[role=status]')).not_to_have_text('')
    route.locator('input[type=checkbox]').uncheck()
    expect(atlas.locator('.atlas-edge[data-active=true]')).to_have_count(0)
    expect(route.locator('[role=status]')).to_have_text('')
    route.locator('input[type=checkbox]').check()
    route.locator('button').click()
    atlas.locator('.atlas-filters summary').click()
    atlas.locator('.atlas-controls select').nth(2).select_option('OBSERVATION_ONLY')
    expect(atlas.locator('.atlas-list button')).to_have_count(0)
    atlas.locator('.atlas-controls select').nth(2).select_option('OPEN')
    expect(atlas.locator('.atlas-edge')).to_have_count(1)
    expect(route.locator('[role=status]')).to_have_text('')
    svg=atlas.locator('.atlas-map svg')
    svg.scroll_into_view_if_needed()
    box=svg.bounding_box()
    x=box['x']+box['width']/2;y=box['y']+box['height']/2
    cdp=context.new_cdp_session(page)
    def dispatch(kind,points):
        cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[{'x':a,'y':b,'id':i} for i,(a,b) in enumerate(points)]})
    before=svg.get_attribute('viewBox')
    dispatch('touchStart',[(x-75,y-35)])
    dispatch('touchMove',[(x-40,y-15)])
    dispatch('touchEnd',[])
    assert svg.get_attribute('viewBox')==before
    width=float(svg.get_attribute('viewBox').split()[2])
    dispatch('touchStart',[(x-24,y),(x+24,y)])
    dispatch('touchMove',[(x-48,y),(x+48,y)])
    dispatch('touchEnd',[])
    assert float(svg.get_attribute('viewBox').split()[2])<width
    enlarged=svg.get_attribute('viewBox')
    dispatch('touchStart',[(x-75,y-35)])
    dispatch('touchMove',[(x-40,y-15)])
    dispatch('touchEnd',[])
    assert svg.get_attribute('viewBox')!=enlarged
    context.close()
    print('PASS Atlas emulated touch pan/pinch and synthetic route/access invalidation')
def transition(browser,url,release,previous):
    release['directory']=previous
    context=browser.new_context()
    page=context.new_page();page.goto(url);ready(page,'2.4.0');assert_release(page,previous,'2.4.0')
    page.locator('.companion-card button').first.click()
    page.locator('#theme-select').select_option('dark')
    snapshot=page.evaluate("localStorage.getItem('astra.companion.v1')")
    prefs=page.evaluate("localStorage.getItem('astra.preferences.v1')")
    page=switch_release(context,page,release,ROOT,'2.7.4',url,'2.4.0')
    page.locator('#world-atlas').scroll_into_view_if_needed()
    expect(page.locator('#world-atlas')).to_have_attribute('data-ready','true')
    context.set_offline(True)
    for lang in ('','en/','ja/'):
        page.goto(url+lang+'#world-atlas')
        page.locator('#world-atlas').scroll_into_view_if_needed()
        expect(page.locator('#world-atlas')).to_have_attribute('data-ready','true')
        expect(page.locator('.atlas-node')).to_have_count(9)
    context.set_offline(False)
    page.goto(url)
    page=switch_release(context,page,release,previous,'2.4.0',url,'2.7.4')
    expect(page.locator('#world-atlas')).to_have_count(0)
    assert page.evaluate("localStorage.getItem('astra.companion.v1')")==snapshot
    assert page.evaluate("localStorage.getItem('astra.preferences.v1')")==prefs
    page=switch_release(context,page,release,ROOT,'2.7.4',url,'2.4.0')
    page.locator('#world-atlas').scroll_into_view_if_needed()
    expect(page.locator('#world-atlas')).to_have_attribute('data-ready','true')
    assert page.evaluate("localStorage.getItem('astra.companion.v1')")==snapshot
    assert page.evaluate("localStorage.getItem('astra.preferences.v1')")==prefs
    context.close()
    print('PASS actual v2.4.0 → v2.7.4 → v2.4.0 → v2.7.4')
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
            cold_start(browser,url)
            touch_and_route(browser,url)
            archive=subprocess.check_output(['git','archive',BASE],cwd=ROOT)
            with TemporaryDirectory() as d:
                with tarfile.open(fileobj=io.BytesIO(archive)) as tar: tar.extractall(d,filter='data')
                transition(browser,url,release,Path(d))
            browser.close()
    finally:
        server.shutdown();server.server_close()
