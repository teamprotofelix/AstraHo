"""Capture actual public candidate views; emit bounded WebP bytes for review handoff."""
import base64,io,hashlib
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright,expect
from atlas_quality import serve
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'test-results'/'akashic-review-images';OUT.mkdir(parents=True,exist_ok=True)
server=serve(ROOT)
try:
    with sync_playwright() as p:
        browser=p.chromium.launch()
        for name,width,height,theme,mode in [('desktop',1440,900,'dark','archive'),('mobile',390,844,'light','chronicle')]:
            page=browser.new_page(viewport={'width':width,'height':height},color_scheme=theme,reduced_motion='reduce',service_workers='block')
            page.goto(f'http://127.0.0.1:{server.server_port}/#akashic-intelligence');s=page.locator('#akashic-intelligence');expect(s).to_have_attribute('data-ready','true')
            s.locator(f'[data-akashic-mode={mode}]').click();page.locator('#akashic-title').scroll_into_view_if_needed()
            im=Image.open(io.BytesIO(page.screenshot(animations='disabled'))).convert('RGB')
            if name=='desktop':im.thumbnail((1200,750))
            out=OUT/f'akashic-{name}.webp';im.save(out,quality=82,method=6)
            raw=out.read_bytes();encoded=base64.b64encode(raw).decode()
            print('AKASHIC_CAPTURE_START',name,hashlib.sha256(raw).hexdigest(),len(raw),flush=True)
            for i in range(0,len(encoded),4096):print('AKASHIC_CAPTURE_CHUNK',name,i//4096,encoded[i:i+4096],flush=True)
            print('AKASHIC_CAPTURE_END',name,flush=True)
            page.close()
        browser.close()
finally:
    server.shutdown();server.server_close()
