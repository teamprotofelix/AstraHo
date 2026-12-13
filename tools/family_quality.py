"""Compare common v2.5/v2.6 interactions, then exercise Family at synthetic scale."""
import argparse,io,json,statistics,subprocess,sys,tarfile,tempfile,time
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from atlas_quality import serve
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'tests/e2e'))
from test_family import fixture
BASE='c23eafa3ef545329c4d8d88b02634442ebbbdda1'
OUT=ROOT/'test-results'/'family-quality';OUT.mkdir(parents=True,exist_ok=True)
def sample(browser,url,version,duration,workload):
    ctx=browser.new_context(viewport={'width':1440,'height':900},service_workers='block',color_scheme='dark')
    page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    if workload=='family':
        data=fixture()
        page.route('**/data/family/catalog.json',lambda route:route.fulfill(json=data))
    page.goto(url+('#family-of-stars' if workload=='family' else '#world-atlas'))
    s=page.locator('#family-of-stars' if workload=='family' else '#world-atlas')
    expect(s).to_have_attribute('data-ready','true')
    cdp=ctx.new_cdp_session(page);cdp.send('Performance.enable')
    def cycle():
        if workload=='family':
            for m in ('archive','organization','growth','bonds'):s.locator(f'[data-family-mode={m}]').click()
            s.locator('[data-family-id]').first.click()
            f=s.locator('input[type=search]');f.fill('Fixture 001');f.fill('')
            expect(s.locator('svg [data-family-node]')).to_have_count(100)
            expect(s.locator('svg line')).to_have_count(250)
        else:
            for m in ('realm','portal','expedition','realm'):s.locator(f'[data-mode={m}]').click()
            f=s.locator('input[type=search]');f.fill('marie');f.fill('')
    for _ in range(3):cycle()
    start=time.monotonic();samples=[];cycles=0
    def snap():
        cdp.send('HeapProfiler.collectGarbage')
        heap=cdp.send('Runtime.getHeapUsage');dom=cdp.send('Memory.getDOMCounters')
        frames=page.evaluate("""()=>new Promise(resolve=>{const a=[];let p;function frame(t){if(p!==undefined)a.push(t-p);p=t;if(a.length===60)resolve(a);else requestAnimationFrame(frame)}requestAnimationFrame(frame)})""")
        samples.append(dict(seconds=round(time.monotonic()-start,2),cycles=cycles,heapBytes=heap['usedSize'],dom=dom,frameMedianMs=round(statistics.median(frames),2),frameP95Ms=round(sorted(frames)[56],2),liveElements=page.locator('*').count()))
    snap()
    while time.monotonic()-start<duration:
        cycle();cycles+=1
        if time.monotonic()-start>=len(samples)*duration/6:snap()
        page.wait_for_timeout(150)
    snap()
    result=dict(version=version,workload=workload,elapsedSeconds=round(time.monotonic()-start,2),cycles=cycles,samples=samples,errors=errors,heapDeltaBytes=samples[-1]['heapBytes']-samples[0]['heapBytes'],liveElementDelta=samples[-1]['liveElements']-samples[0]['liveElements'],listenerDelta=samples[-1]['dom']['jsEventListeners']-samples[0]['dom']['jsEventListeners'])
    print('FAMILYMETRICS '+json.dumps(result,separators=(',',':')),flush=True)
    ctx.close()
    assert not errors,errors
    assert cycles>0 and result['elapsedSeconds']>=duration
    assert abs(result['liveElementDelta'])<=10,result
    # Post-GC guard against unbounded retention; raw samples remain in the artifact.
    assert result['heapDeltaBytes']<4*1024*1024,result
    assert result['listenerDelta']<50,result
    return result
def main():
    ap=argparse.ArgumentParser();ap.add_argument('--duration',type=int,default=120);ap.add_argument('--soak',type=int,default=300);args=ap.parse_args()
    assert args.duration>=120 and args.soak>=300
    with tempfile.TemporaryDirectory() as tmp:
        archive=subprocess.check_output(['git','archive',BASE],cwd=ROOT)
        with tarfile.open(fileobj=io.BytesIO(archive)) as t:t.extractall(tmp,filter='data')
        old=serve(Path(tmp));new=serve(ROOT)
        try:
            with sync_playwright() as p:
                browser=p.chromium.launch()
                a=f'http://127.0.0.1:{old.server_port}/';b=f'http://127.0.0.1:{new.server_port}/'
                results=[sample(browser,a,'2.5.0',args.duration,'common'),sample(browser,b,'2.6.0',args.duration,'common'),sample(browser,b,'2.6.0',args.soak,'family')]
                browser.close()
            (OUT/'comparison.json').write_text(json.dumps(results,indent=2))
        finally:old.shutdown();new.shutdown();old.server_close();new.server_close()
if __name__=='__main__':main()
