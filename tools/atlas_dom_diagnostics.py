"""Isolate native DOM growth by interaction type and capture heap evidence."""
import json, threading, collections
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
    # Record incoming edges for detached native nodes without asserting a leak.
    edges=s['edges'];ef=s['snapshot']['meta']['edge_fields'];es=len(ef);nt=fields.index('type');ec=fields.index('edge_count');to=ef.index('to_node');et=ef.index('type');en=ef.index('name_or_index');types=s['snapshot']['meta']['edge_types'][et];node_types=s['snapshot']['meta']['node_types'][nt];targets={i for i in range(0,len(s['nodes']),stride) if s['nodes'][i+d]==2};incoming=collections.defaultdict(list);pos=0
    for i in range(0,len(s['nodes']),stride):
        for _ in range(s['nodes'][i+ec]):
            target=edges[pos+to]
            if target in targets and len(incoming[target])<12:
                kind=types[edges[pos+et]];key=edges[pos+en];label=str(key) if kind in ('element','hidden') else s['strings'][key]
                incoming[target].append(dict(source=s['strings'][s['nodes'][i+name]],sourceType=node_types[s['nodes'][i+nt]],edge=label,edgeType=kind))
            pos+=es
    return dict(counts=dict(sorted(counts.items(),key=lambda x:-x[1])[:20]),incoming=[dict(node=s['strings'][s['nodes'][i+name]],edges=incoming[i]) for i in sorted(targets)[:30]])
def probe(browser,url,phase):
    ctx=browser.new_context(viewport={'width':1440,'height':900},service_workers='block',reduced_motion='reduce')
    page=ctx.new_page()
    control=phase.startswith('plain-')
    if control:
        kind='text' if 'text' in phase else 'search'
        page.route('**/input-control',lambda route:route.fulfill(content_type='text/html',body='<html lang="en"><title>Input control</title><label>Query <input type="'+kind+'"></label></html>'))
        page.goto(url+'input-control');field=page.locator('input')
    else:
        page.goto(url+'#world-atlas');atlas=page.locator('#world-atlas');expect(atlas).to_have_attribute('data-ready','true');field=atlas.locator('input[type=search]')
    field.focus()
    c=ctx.new_cdp_session(page)
    def sample():
        c.send('HeapProfiler.collectGarbage')
        return dict(dom=c.send('Memory.getDOMCounters'),heap=c.send('Runtime.getHeapUsage')['usedSize'],live=page.locator('*').count())
    def batch(n):
        if phase in ('browser-fill','plain-search-fill','plain-text-fill'):
            for _ in range(n):
                field.fill('marie');field.fill('')
        elif phase in ('browser-keyboard','plain-search-keyboard'):
            for _ in range(n):
                field.press_sequentially('marie');field.press('ControlOrMeta+a');field.press('Backspace')
        elif phase=='browser-fill-blur':
            for _ in range(n):
                field.fill('marie');field.fill('');field.press('Tab');field.focus()
        else:
            page.evaluate("""([phase,n])=>{const a=document.querySelector('#world-atlas');const input=a.querySelector('input[type=search]');for(let i=0;i<n;i++){if(phase==='tree')for(const b of document.querySelectorAll('.ygg-mode-group button'))b.click();if(phase==='mode')for(const m of ['realm','portal','expedition','realm'])a.querySelector('[data-mode='+m+']').click();if(phase==='filter')for(const v of ['marie','']){input.value=v;input.dispatchEvent(new Event('input',{bubbles:true}));}if(phase==='selection')for(const b of a.querySelectorAll('.atlas-list button'))b.click();}}""",[phase,n])
    batch(10);before=sample();batch(60);middle=sample();batch(60);after=sample()
    if 'fill' in phase or 'keyboard' in phase:
        field.blur();page.wait_for_timeout(100);after_blur=sample()
    else:after_blur=None
    result=dict(phase=phase,before=before,middle=middle,after=after,delta=after['dom']['nodes']-before['dom']['nodes'],afterBlur=after_blur)
    if result['delta']>16:
        result['detached']=snapshot(c,OUT/(phase+'-heap.heapsnapshot'))
    print('ATLASPHASE '+json.dumps(result),flush=True);ctx.close();return result
if __name__=='__main__':
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(ROOT)));threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch();results=[probe(browser,f'http://127.0.0.1:{server.server_port}/',phase) for phase in ('tree','mode','filter','selection','plain-search-fill','plain-text-fill','plain-search-keyboard','browser-fill','browser-keyboard','browser-fill-blur')];browser.close()
        (OUT/'isolated-phases.json').write_text(json.dumps(results,indent=2))
        by={r['phase']:r for r in results}
        for mode in ('fill','keyboard'):
            a=by['browser-'+mode];b=by['plain-search-'+mode]
            print('ATLASCONTROL '+json.dumps(dict(mode=mode,atlas=a['delta'],plain=b['delta'],excess=a['delta']-b['delta'])),flush=True)
        # These are equal-workload controls, not a blanket waiver of memory stability.
        assert all(by[k]['delta']<=16 for k in ('tree','mode','filter','selection')), 'Application-owned DOM grows after warmup'
    finally:server.shutdown();server.server_close()
