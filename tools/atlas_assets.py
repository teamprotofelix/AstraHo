"""Produce original 1920x1080 celestial cartography and real Chromium WebP captures.
No fictional locations or access routes are asserted by the ornament.
"""
import base64, hashlib, io, math, random, subprocess, tempfile, threading, tarfile
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parents[1]
BASE='be89e0f4adc775f6c4ee853e697d620e0ef2ad81'
OUT=ROOT/'test-results'/'atlas-assets'
OUT.mkdir(parents=True,exist_ok=True)
CSS="\n/* Atlas artwork is decoration; interactive SVG remains independent. */\n.atlas-map{background-image:linear-gradient(rgba(5,9,21,.68),rgba(5,9,21,.68)),url('../../assets/atlas/atlas-night.webp');background-size:cover;background-position:center}\n:root[data-theme=light] .atlas-map{background-image:linear-gradient(rgba(255,255,255,.72),rgba(255,255,255,.72)),url('../../assets/atlas/atlas-dawn.webp')}\n"
def artwork(light):
    w,h=1920,1080
    palette=((241,238,225),(203,218,234),(68,101,151),(164,126,65)) if light else ((5,12,30),(26,48,81),(102,139,190),(211,176,100))
    edge,center,blue,gold=palette
    low=Image.new('RGB',(480,270));pixels=low.load()
    for y in range(270):
        for x in range(480):
            r=math.hypot((x-240)/260,(y-135)/170)
            t=max(0,1-r)**1.7
            pixels[x,y]=tuple(round(a+(b-a)*t) for a,b in zip(edge,center))
    im=low.resize((w,h),Image.Resampling.BICUBIC).convert('RGBA')
    overlay=Image.new('RGBA',(w,h));d=ImageDraw.Draw(overlay)
    rng=random.Random(250 if light else 251)
    for _ in range(230):
        x,y=rng.randrange(32,w-32),rng.randrange(32,h-32)
        rad=rng.choices([1,2,3],[65,30,5])[0]
        d.ellipse((x-rad,y-rad,x+rad,y+rad),fill=(*blue,rng.randrange(45,135)))
    for inset in (35,45,64):
        d.rounded_rectangle((inset,inset,w-inset,h-inset),radius=34,outline=(*gold,100 if inset==45 else 55),width=2)
    for r in (160,260,380,470):
        d.ellipse((960-r*1.6,540-r*.93,960+r*1.6,540+r*.93),outline=(*gold,90 if r==470 else 48),width=2)
    for i in range(72):
        angle=i*math.tau/72
        x,y=960+760*math.cos(angle),540+447*math.sin(angle)
        xx,yy=960+(742 if i%6==0 else 752)*math.cos(angle),540+(432 if i%6==0 else 440)*math.sin(angle)
        d.line((x,y,xx,yy),fill=(*gold,125),width=2)
    for x,y in ((960,540),(112,112),(1808,112),(112,968),(1808,968)):
        d.polygon([(x,y-18),(x+4,y-4),(x+18,y),(x+4,y+4),(x,y+18),(x-4,y+4),(x-18,y),(x-4,y-4)],fill=(*gold,145))
    return Image.alpha_composite(im,overlay).convert('RGB')
def save(im,path,quality=84):
    path.parent.mkdir(parents=True,exist_ok=True)
    im.save(path,'WEBP',quality=quality,method=6)
def server(root):
    s=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(root)))
    threading.Thread(target=s.serve_forever,daemon=True).start()
    return s
def shot(browser,base,lang,theme,width,name,selector,mode=None):
    ctx=browser.new_context(viewport={'width':width,'height':900},color_scheme=theme,reduced_motion='reduce',service_workers='block')
    page=ctx.new_page();page.goto(base+('' if lang=='ko' else lang+'/'))
    if selector=='.atlas-map':
        page.locator('#world-atlas').scroll_into_view_if_needed()
        expect(page.locator('#world-atlas')).to_have_attribute('data-ready','true')
        page.locator('#world-atlas [data-mode=realm]').click()
    else:
        expect(page.locator('.ygg-controls')).to_be_visible()
        page.locator('.ygg-mode-group button').nth(1).click()
    target=page.locator(selector);target.scroll_into_view_if_needed()
    page.wait_for_timeout(500)
    # actual element capture, not a mockup
    im=Image.open(io.BytesIO(target.screenshot(animations='disabled'))).convert('RGB')
    save(im,OUT/name,82)
    ctx.close()
def emit(path):
    b=path.read_bytes();enc=base64.b64encode(b).decode('ascii')
    print(f'ATLASFILE {path.name} {len(b)} {hashlib.sha256(b).hexdigest()}')
    for i in range(0,len(enc),3000):
        print(f'ATLASDATA {path.name} {i//3000} {enc[i:i+3000]}')
    print(f'ATLASEND {path.name}')
if __name__=='__main__':
    for light,name in [(False,'atlas-night.webp'),(True,'atlas-dawn.webp')]:
        im=artwork(light);save(im,OUT/name)
        save(im,ROOT/'assets'/'atlas'/name)
    css=ROOT/'src'/'components'/'world-atlas.css'
    if 'atlas-night.webp' not in css.read_text():
        with css.open('a') as f:f.write(CSS)
    current=server(ROOT)
    try:
        with tempfile.TemporaryDirectory() as d:
            data=subprocess.check_output(['git','archive',BASE],cwd=ROOT)
            with tarfile.open(fileobj=io.BytesIO(data)) as t:t.extractall(d,filter='data')
            old=server(Path(d))
            try:
                with sync_playwright() as p:
                    browser=p.chromium.launch()
                    url=f'http://127.0.0.1:{current.server_port}/'
                    for lang,theme,width,name in [('ko','dark',1440,'atlas-desktop-dark.webp'),('ko','light',1440,'atlas-desktop-light.webp'),('ko','dark',390,'atlas-mobile-dark.webp'),('en','light',1440,'atlas-en.webp'),('ja','dark',1440,'atlas-ja.webp')]:
                        shot(browser,url,lang,theme,width,name,'.atlas-map')
                    for theme,width,name in [('dark',1440,'yggdrasil-desktop-dark.webp'),('light',1440,'yggdrasil-desktop-light.webp'),('dark',390,'yggdrasil-mobile.webp')]:
                        shot(browser,f'http://127.0.0.1:{old.server_port}/','ko',theme,width,name,'.tree-stage')
                    browser.close()
            finally:old.shutdown();old.server_close()
    finally:current.shutdown();current.server_close()
    for path in sorted(OUT.glob('*.webp')):emit(path)
