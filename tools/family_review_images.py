"""Create real browser screenshots, not design mockups."""
from pathlib import Path
import io
from PIL import Image
from playwright.sync_api import sync_playwright,expect
from atlas_quality import serve
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'assets/readme';OUT.mkdir(parents=True,exist_ok=True)
def main():
    server=serve(ROOT);url=f'http://127.0.0.1:{server.server_port}/'
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch()
            for width,height,theme,mode,name in [(1440,900,'dark','archive','family-desktop.webp'),(390,844,'light','bonds','family-mobile.webp')]:
                page=browser.new_page(viewport={'width':width,'height':height},color_scheme=theme,reduced_motion='reduce',service_workers='block')
                page.goto(url+'#family-of-stars')
                section=page.locator('#family-of-stars');expect(section).to_have_attribute('data-ready','true')
                section.locator('[data-family-mode='+mode+']').click();section.locator('[data-family-id]').click()
                # Capture the actual section at its natural rendered size.
                page.evaluate('document.fonts.ready')
                im=Image.open(io.BytesIO(section.screenshot(animations='disabled'))).convert('RGB')
                im.save(OUT/name,'WEBP',quality=82,method=6);page.close()
            browser.close()
    finally:server.shutdown();server.server_close()
if __name__=='__main__':main()
