"""Bake the existing mobile-only CSS radial fade into the official derivative.
No change to the original artwork or the tree/fruit geometry."""
from pathlib import Path
from PIL import Image, ImageChops, ImageStat
import math, io, base64, hashlib
ROOT=Path(__file__).resolve().parents[1]
def generate():
    original=Image.open(ROOT/'assets/world-tree.webp').convert('RGBA')
    original.thumbnail((768,768),Image.Resampling.LANCZOS)
    w,h=original.size
    alpha=Image.new('L',(w,h))
    alpha.putdata([round(255*max(0,min(1,(1-math.hypot((x+.5-w/2)/(w/2),(y+.5-h/2)/(h/2)))/.16))) for y in range(h) for x in range(w)])
    original.putalpha(ImageChops.multiply(original.getchannel('A'),alpha))
    prior=(ROOT/'assets/world-tree-mobile.webp').stat().st_size
    # Select the best quality that stays below the existing derivative budget.
    for quality in (82,80,78,76,74,72):
        out=io.BytesIO()
        original.save(out,'WEBP',quality=quality,method=6,alpha_quality=100,exact=False)
        data=out.getvalue()
        if len(data)<=prior:break
    else:raise RuntimeError('mobile derivative exceeded existing byte budget')
    decoded=Image.open(io.BytesIO(data)).convert('RGBA')
    a=decoded.getchannel('A')
    assert decoded.size==(768,768) and a.getpixel((384,384))==255 and a.getpixel((0,0))==0
    # Compare the central fully opaque artwork against the source, not a mockup.
    box=(128,128,640,640);reference=original.crop(box).convert('RGB');actual=decoded.crop(box).convert('RGB')
    # Ignore transparent boundary pixels when comparing color.
    mask=original.crop(box).getchannel('A').point(lambda x:255 if x==255 else 0)
    diff=ImageChops.difference(reference,actual)
    rms=ImageStat.Stat(diff,mask).rms
    mse=sum(v*v for v in rms)/3
    psnr=10*math.log10(255*255/max(mse,1e-10))
    assert psnr>=30,psnr
    path=ROOT/'test-results'/'mobile-hero';path.mkdir(parents=True,exist_ok=True)
    (path/'world-tree-mobile.webp').write_bytes(data)
    print('HERO_ASSET_METRICS',len(data),prior,quality,round(psnr,2),hashlib.sha256(data).hexdigest())
    encoded=base64.b64encode(data).decode()
    for i in range(0,len(encoded),3000):print('HERO_ASSET_CHUNK',i//3000,encoded[i:i+3000])
if __name__=='__main__':generate()
