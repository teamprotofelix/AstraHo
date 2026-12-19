"""Measure real browser search, actual captures and a five-minute interaction soak."""
import io,json,statistics,sys,time
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright,expect
from atlas_quality import serve
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'test-results'/'akashic-quality';OUT.mkdir(parents=True,exist_ok=True)
def main():
    server=serve(ROOT);url=f'http://127.0.0.1:{server.server_port}/'
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch()
            for width,theme in ((1440,'dark'),(390,'light')):
                page=browser.new_page(viewport={'width':width,'height':900},color_scheme=theme,reduced_motion='reduce',service_workers='block')
                page.goto(url+'#akashic-intelligence');s=page.locator('#akashic-intelligence');expect(s).to_have_attribute('data-ready','true')
                for mode in ('archive','graph','chronicle','sources','canon'):
                    s.locator(f'[data-akashic-mode={mode}]').click()
                    Image.open(io.BytesIO(s.screenshot(animations='disabled'))).convert('RGB').save(OUT/f'akashic-{mode}-{theme}-{width}.webp',quality=82)
                page.close()
            ctx=browser.new_context(viewport={'width':1440,'height':900},service_workers='block',reduced_motion='reduce')
            page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
            page.goto(url+'#akashic-intelligence');s=page.locator('#akashic-intelligence');expect(s).to_have_attribute('data-ready','true')
            benchmark=page.evaluate("""async()=>{const {createIndex,search}=await import('/src/core/akashic-search.js');const records=Array.from({length:1000},(_,i)=>({id:'fixture:'+i,recordType:'CHARACTER',canonClass:'SIMULATION',localizedTitle:{ko:'합성 '+i,en:'Fixture '+i,ja:'合成 '+i},aliases:['alias-'+i],sourceRefs:[]}));const relations=Array.from({length:2500},(_,i)=>({from:'fixture:'+(i%1000),to:'fixture:'+((i%1000+1+Math.floor(i/1000))%1000),type:'TEST',sourceRefs:[]}));const data={schemaVersion:1,records,sources:[],relations},index=createIndex(data,'ko');for(let i=0;i<20;i++)search(data,index,{query:'alias-'+i});let times=[],correct=0;for(let i=0;i<100;i++){const q=i*7,t=performance.now(),v=search(data,index,{query:'alias-'+q,limit:10});times.push(performance.now()-t);if(v.results[0]?.record.id==='fixture:'+q)correct++;}times.sort((a,b)=>a-b);return {records:1000,edges:relations.length,queries:100,correct,p95Ms:times[94]};}""")
            assert benchmark['correct']==100 and benchmark['p95Ms']<=100,benchmark
            cdp=ctx.new_cdp_session(page)
            def cycle():
                s.locator('[data-akashic-mode=archive]').click()
                q=s.locator('input[type=search]');q.fill('Marie');q.fill('マリー')
                s.locator('.akashic-view [data-akashic-record]').first.click()
                s.locator('[data-akashic-mode=graph]').click()
                for mode in ('chronicle','sources','canon','archive'):s.locator(f'[data-akashic-mode={mode}]').click()
                q.fill('')
            for _ in range(3):cycle()
            start=time.monotonic();samples=[];cycles=0
            def snap():
                cdp.send('HeapProfiler.collectGarbage')
                samples.append(dict(seconds=round(time.monotonic()-start,2),cycles=cycles,heapBytes=cdp.send('Runtime.getHeapUsage')['usedSize'],dom=cdp.send('Memory.getDOMCounters'),elements=page.locator('*').count()))
            snap()
            while time.monotonic()-start<300:
                cycle();cycles+=1
                if time.monotonic()-start>=len(samples)*50:snap()
            snap()
            result=dict(benchmark=benchmark,seconds=round(time.monotonic()-start,2),cycles=cycles,samples=samples,errors=errors,heapDelta=samples[-1]['heapBytes']-samples[0]['heapBytes'],elementDelta=samples[-1]['elements']-samples[0]['elements'],listenerDelta=samples[-1]['dom']['jsEventListeners']-samples[0]['dom']['jsEventListeners'])
            (OUT/'quality.json').write_text(json.dumps(result,indent=2))
            print('AKASHIC_QUALITY',json.dumps(result),flush=True)
            assert not errors and result['seconds']>=300 and cycles>0
            assert result['heapDelta']<4*1024*1024 and abs(result['elementDelta'])<=10 and result['listenerDelta']<50,result
            ctx.close();browser.close()
    finally:server.shutdown();server.server_close()
if __name__=='__main__':main()
