"""Public Akashic browser regression and matrix; no private data."""
from http.server import ThreadingHTTPServer
from functools import partial
from threading import Thread
from tempfile import TemporaryDirectory
from pathlib import Path
import io,subprocess,tarfile,json,time,hashlib
from playwright.sync_api import sync_playwright,expect
from test_yggdrasil import ROOT,OUT,Handler,ready,assert_release,switch_release
def assert_no_overflow(page,case):
    diagnostic=page.evaluate("""()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,offenders:[...document.querySelectorAll('body *')].filter(e=>e.getClientRects().length).map(e=>{const r=e.getBoundingClientRect();return {tag:e.tagName,id:e.id,cls:typeof e.className==='string'?e.className:'svg',left:Math.round(r.left),right:Math.round(r.right),width:Math.round(r.width),scroll:e.scrollWidth,client:e.clientWidth}}).filter(x=>x.right>innerWidth+1||x.left< -1).slice(0,30)})""")
    assert diagnostic['scroll']<=diagnostic['width'],(case,diagnostic)

def fallback_links(browser,url):
    for lang in ('ko','en','ja'):
        ctx=browser.new_context(viewport={'width':320,'height':640},java_script_enabled=False,service_workers='block')
        page=ctx.new_page();page.goto(url+('' if lang=='ko' else lang+'/')+'#akashic-intelligence')
        links=page.locator('.akashic-fallback ul a');expect(links).to_have_count(7)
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
    expect(section.locator('.akashic-detail')).to_have_attribute('data-record','world:marie')
    section.locator('[data-akashic-destination=atlas]').click()
    expect(page.locator('.atlas-list button[data-id=marie]')).to_have_attribute('aria-pressed','true')
    page.locator('[data-atlas-akashic=marie]').click()
    expect(section.locator('.akashic-detail')).to_have_attribute('data-record','realm:marie')
    section.locator('input[type=search]').fill('Marie')
    section.locator('.akashic-view [data-akashic-record="character:marie-asteria-public"]').click()
    section.locator('[data-akashic-destination=family]').click()
    expect(page.locator('[data-family-akashic=marie-asteria-public]')).to_be_visible()
    page.locator('[data-family-akashic=marie-asteria-public]').click()
    expect(section.locator('.akashic-detail')).to_have_attribute('data-record','character:marie-asteria-public')
    text=section.locator('.akashic-detail').inner_text()
    assert not any(x in text for x in ['판본','기록 ID','별빛 새기기','공개 범위','Bridge checks','README'])
    expect(section.locator('.akashic-detail .memory-art')).to_be_visible()
    assert not errors,errors
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    context.close()
    print('PASS independent tree, Atlas, Family and Akashic round trips')


def populated_archive(browser,url):
    # Intercept a TEST-ONLY catalog and matching digest/index; never modify public files.
    code=r"""import fs from 'node:fs';
import crypto from 'node:crypto';
import {createIndex} from './src/core/akashic-search.js';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const catalog=read('generated/akashic/catalog.json'),manifest=read('generated/akashic/manifest.json');
const source=catalog.sources[0].id,L={ko:'검사용 기록',en:'Fixture event',ja:'検査記録'};
const record=(id,chronology)=>({id,recordType:'EVENT',entityRef:{system:'approved',id:id.split(':')[1]},localizedTitle:L,localizedSummary:L,aliases:[],canonClass:'UNKNOWN',sourceRefs:[source],edition:'fixture-current',publicationStatus:'PUBLIC',recordStatus:'CURRENT',chronology});
catalog.records.push(record('event:fixture-world',{timeDomain:'WORLD_TIME',calendarId:'fixture-calendar',localizedLabel:L}),record('event:fixture-story',{timeDomain:'NARRATIVE_ORDER',sequence:2}),record('event:fixture-unknown',{timeDomain:'UNKNOWN'}));
catalog.editions.push({id:'fixture-edition',recordId:'event:fixture-story',edition:'fixture-old',recordStatus:'SUPERSEDED',localizedSummary:L,sourceRefs:[source],publicationStatus:'PUBLIC'});
catalog.conflicts.push({id:'fixture-conflict',recordRefs:['event:fixture-world','event:fixture-story'],sourceRefs:[source],status:'OPEN',localizedSummary:L,publicationStatus:'PUBLIC'});
const json=x=>JSON.stringify(x,null,2)+'\n',outputs={'catalog.json':json(catalog)};
for(const l of ['ko','en','ja'])outputs['index-'+l+'.json']=json(createIndex(catalog,l));
manifest.recordCount=catalog.records.length;
for(const [k,v] of Object.entries(outputs))manifest.contentDigests[k]=crypto.createHash('sha256').update(v).digest('hex');
outputs['manifest.json']=json(manifest);console.log(JSON.stringify(outputs));"""
    outputs=json.loads(subprocess.check_output(['node','--input-type=module','-e',code],cwd=ROOT,text=True))
    ctx=browser.new_context(viewport={'width':390,'height':844},service_workers='block')
    page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.route('**/generated/akashic/*',lambda route:route.fulfill(content_type='application/json',body=outputs[route.request.url.rsplit('/',1)[-1]]) if route.request.url.rsplit('/',1)[-1] in outputs else route.continue_())
    page.goto(url+'#akashic-intelligence');s=page.locator('#akashic-intelligence');expect(s).to_have_attribute('data-ready','true')
    s.locator('[data-akashic-mode=chronicle]').click()
    for domain,rid in [('WORLD_TIME','event:fixture-world'),('NARRATIVE_ORDER','event:fixture-story'),('UNKNOWN','event:fixture-unknown'),('REAL_TIME','event:astra-v26-merge')]:
        expect(s.locator(f'[data-time-domain={domain}] [data-akashic-record="{rid}"]')).to_have_count(1)
    s.locator('[data-time-domain=NARRATIVE_ORDER] [data-akashic-record="event:fixture-story"]').click()
    expect(s.locator('[data-akashic-edition=fixture-edition]')).to_be_visible()
    s.locator('[data-akashic-edition=fixture-edition] summary').click();expect(s.locator('[data-akashic-edition=fixture-edition] a')).to_be_visible()
    s.locator('[data-akashic-mode=canon]').click();expect(s.locator('[data-akashic-conflict=fixture-conflict]')).to_be_visible()
    s.locator('[data-akashic-conflict=fixture-conflict] [data-akashic-record="event:fixture-world"]').click()
    expect(s.locator('.akashic-detail')).to_have_attribute('data-record','event:fixture-world')
    s.locator('.akashic-advanced summary').click()
    s.locator('[data-akashic-filter=state]').select_option('CURRENT')
    s.locator('input[type=search]').fill('Marie')
    expect(s.locator('.akashic-view mark').first).to_be_visible()
    state=page.evaluate("JSON.parse(localStorage.getItem('astra.akashic.v1'))")
    assert state['filters']['state']=='CURRENT' and 'query' not in state and 'Marie' not in json.dumps(state)
    page.reload();expect(s).to_have_attribute('data-ready','true');expect(s.locator('[data-akashic-filter=state]')).to_have_value('CURRENT');expect(s.locator('input[type=search]')).to_have_value('')
    assert_no_overflow(page,'populated archive')
    assert not errors,errors
    ctx.close()
    print('PASS populated chronology, edition comparison, conflict links, filters and no query persistence')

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
            populated_archive(browser,url)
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
                page=switch_release(context,page,release,ROOT,'2.7.3',url,'2.6.0')
                s=page.locator('#akashic-intelligence')
                page.goto(url+'#akashic-intelligence');expect(s).to_have_attribute('data-ready','true')
                s.locator('input[type=search]').fill('Marie');s.locator('.akashic-view [data-akashic-record]').first.click()
                s.locator('.akashic-detail').get_by_role('button',name='별빛 새기기',exact=True).click()
                context.set_offline(True);page.reload();expect(s).to_have_attribute('data-ready','true')
                s.locator('input[type=search]').fill('マリー');expect(s.locator('.akashic-view [data-akashic-record]').first).to_have_attribute('data-akashic-record','character:marie-asteria-public')
                context.set_offline(False)
                page=switch_release(context,page,release,previous,'2.6.0',url,'2.7.3')
                assert page.evaluate("JSON.parse(localStorage.getItem('astra.akashic.v1')).favorites.includes('character:marie-asteria-public')")
                page=switch_release(context,page,release,ROOT,'2.7.3',url,'2.6.0')
                page.goto(url+'#akashic-intelligence');expect(page.locator('#akashic-intelligence')).to_have_attribute('data-ready','true')
                assert page.evaluate("JSON.parse(localStorage.getItem('astra.akashic.v1')).favorites.includes('character:marie-asteria-public')")
                context.close()
            print('PASS Akashic real update, offline search, rollback and local favorites')
            browser.close()
    finally:server.shutdown();server.server_close()
if __name__=='__main__':main()
