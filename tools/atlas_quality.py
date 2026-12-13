"""Same-run Chromium memory/DOM/frame comparison; report data, never fabricated pass."""
import argparse, io, json, statistics, subprocess, tarfile, tempfile, threading, time
from functools import partial
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright, expect
ROOT=Path(__file__).resolve().parents[1]
BASE='be89e0f4adc775f6c4ee853e697d620e0ef2ad81'
OUT=ROOT/'test-results'/'atlas-quality';OUT.mkdir(parents=True,exist_ok=True)
def serve(root):
    s=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(root)))
    threading.Thread(target=s.serve_forever,daemon=True).start()
    return s
def sample(browser,url,version,duration,workload='combined'):
    ctx=browser.new_context(viewport={'width':1440,'height':900},service_workers='block',color_scheme='dark')
    page=ctx.new_page();page.goto(url);expect(page.locator('.ygg-controls')).to_be_visible()
    atlas=page.locator('#world-atlas')
    if version!='2.4.0':
        atlas.scroll_into_view_if_needed();expect(atlas).to_have_attribute('data-ready','true')
    cdp=ctx.new_cdp_session(page);cdp.send('Performance.enable')
    samples=[];start=time.monotonic();cycles=0
    def snap():
        cdp.send('HeapProfiler.collectGarbage')
        heap=cdp.send('Runtime.getHeapUsage')
        dom=cdp.send('Memory.getDOMCounters')
        frames=page.evaluate("""()=>new Promise(resolve=>{let a=[],prev;function step(t){if(prev!==undefined)a.push(t-prev);prev=t;if(a.length===60)resolve(a);else requestAnimationFrame(step)}requestAnimationFrame(step)})""")
        samples.append(dict(seconds=round(time.monotonic()-start,2),cycles=cycles,heapBytes=heap['usedSize'],dom=dom,frameMedianMs=round(statistics.median(frames),2),frameP95Ms=round(sorted(frames)[56],2),liveElements=page.locator('*').count()))
    snap()
    while time.monotonic()-start<duration:
        for i in (0,1):
            page.locator('.ygg-mode-group button').nth(i).click()
        if version!='2.4.0':
            for m in ('realm','portal','expedition'):
                atlas.locator(f'[data-mode={m}]').click()
            field=atlas.locator('input[type=search]')
            if workload=='keyboard':
                field.press_sequentially('marie');field.press('ControlOrMeta+a');field.press('Backspace')
            else:
                field.fill('marie');field.fill('')
            atlas.locator('[data-mode=realm]').click()
        cycles+=1
        if time.monotonic()-start>=len(samples)*duration/6:snap()
        page.wait_for_timeout(200)
    snap();ctx.close()
    result=dict(version=version,workload=workload,elapsedSeconds=round(time.monotonic()-start,2),cycles=cycles,samples=samples,heapDeltaBytes=samples[-1]['heapBytes']-samples[0]['heapBytes'],nodeDelta=samples[-1]['dom']['nodes']-samples[0]['dom']['nodes'],listenerDelta=samples[-1]['dom']['jsEventListeners']-samples[0]['dom']['jsEventListeners'])
    print('ATLASMETRICS '+json.dumps(result,separators=(',',':')),flush=True)
    return result
if __name__=='__main__':
    ap=argparse.ArgumentParser();ap.add_argument('--duration',type=int,default=120);ap.add_argument('--soak',type=int,default=0);a=ap.parse_args()
    if a.duration<60:raise ValueError('minimum 60 seconds per version')
    with tempfile.TemporaryDirectory() as d:
        b=subprocess.check_output(['git','archive',BASE],cwd=ROOT)
        with tarfile.open(fileobj=io.BytesIO(b)) as t:t.extractall(d,filter='data')
        old=serve(Path(d));new=serve(ROOT)
        try:
            with sync_playwright() as p:
                browser=p.chromium.launch()
                results=[sample(browser,f'http://127.0.0.1:{old.server_port}/','2.4.0',a.duration),sample(browser,f'http://127.0.0.1:{new.server_port}/','2.6.0',a.duration)]
                if a.soak:results.append(sample(browser,f'http://127.0.0.1:{new.server_port}/','2.6.0',a.soak,'keyboard'))
                browser.close()
            (OUT/'memory-comparison.json').write_text(json.dumps(results,indent=2))
        finally:old.shutdown();new.shutdown();old.server_close();new.server_close()
