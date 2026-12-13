"""Isolate native DOM growth by interaction type and capture heap evidence."""
import json, threading
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'test-results'/'atlas-quality';OUT.mkdir(parents=True,exist_ok=True)
def snapshot(cdp,path):
    with path.open('w',encoding='utf8') as f:
        cb=lambda event:f.write(event['chunk'])
        cdp.on('HeapProfiler.addHeapSnapshotChunk',cb)
        cdp.send('HeapProfiler.takeHeapSnapshot',{'reportProgress':False})
        cdp.remove_listener('HeapProfiler.addHeapSnapshotChunk',cb)
    s=json.loads(path.read_text());fields=s['snapshot']['meta']['node_fields'];stride=len(fields)
    if 'detachedness' not in fields:return {}
    d=fields.index('detachedness');name=fields.index('name');counts={}
    for i in range(0,len(s['nodes']),stride):
        if s['nodes'][i+d]==2:
            k=s['strings'][s['nodes'][i+name]];counts[k]=counts.get(k,0)+1
    return dict(sorted(counts.items(),key=lambda x:-x[1])[:20])
def probe(browser,url,phase):
    ctx=browser.new_context(viewport={'width':1440,'height':900},service_workers='block',reduced_motion='reduce')
    page=ctx.new_page();page.goto(url+'#world-atlas');atlas=page.locator('#world-atlas');expect(atlas).to_have_attribute('data-ready','true')
    c=ctx.new_cdp_session(page)
    def sample():
        c.send('HeapProfiler.collectGarbage')
        return dict(dom=c.send('Memory.getDOMCounters'),heap=c.send('Runtime.getHeapUsage')['usedSize'],live=page.locator('*').count())
    def batch(n):
        if phase=='browser-fill':
            for _ in range(n):
                atlas.locator('input[type=search]').fill('marie');atlas.locator('input[type=search]').fill('')
        else:
            page.evaluate("""([phase,n])=>{const a=document.querySelector('#world-atlas');const input=a.querySelector('input[type=search]');for(let i=0;i<n;i++){if(phase==='tree')for(const b of document.querySelectorAll('.ygg-mode-group button'))b.click();if(phase==='mode')for(const m of ['realm','portal','expedition','realm'])a.querySelector('[data-mode='+m+']').click();if(phase==='filter')for(const v of ['marie','']){input.value=v;input.dispatchEvent(new Event('input',{bubbles:true}));}if(phase==='selection')for(const b of a.querySelectorAll('.atlas-list button'))b.click();}}""",[phase,n])
    batch(10);before=sample();batch(60);middle=sample();batch(60);after=sample()
    result=dict(phase=phase,before=before,middle=middle,after=after,delta=after['dom']['nodes']-before['dom']['nodes'])
    if result['delta']>16:
        result['detached']=snapshot(c,OUT/(phase+'-heap.heapsnapshot'))
    print('ATLASPHASE '+json.dumps(result),flush=True);ctx.close();return result
if __name__=='__main__':
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(ROOT)));threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch();results=[probe(browser,f'http://127.0.0.1:{server.server_port}/',phase) for phase in ('tree','mode','filter','selection','browser-fill')];browser.close()
        (OUT/'isolated-phases.json').write_text(json.dumps(results,indent=2))
    finally:server.shutdown();server.server_close()
