"""Produce mobile-size orb derivatives from the unchanged official catalog."""
import base64,hashlib,json
from pathlib import Path
from PIL import Image
root=Path('assets');out=Path('test-results/mobile-orbs');out.mkdir(parents=True,exist_ok=True)
for w in json.loads(Path('data/worlds.json').read_text()):
    src=Path(w['orbImage']);im=Image.open(src).convert('RGBA');im.thumbnail((192,192),Image.Resampling.LANCZOS)
    p=out/(src.stem+'-mobile.webp');im.save(p,'WEBP',quality=80,method=6)
    b=p.read_bytes();s=base64.b64encode(b).decode()
    print('ORBFILE',p.name,len(b),hashlib.sha256(b).hexdigest(),im.size,src.stat().st_size)
    for i in range(0,len(s),3000):print('ORBDATA',p.name,i//3000,s[i:i+3000])
    print('ORBEND',p.name)
