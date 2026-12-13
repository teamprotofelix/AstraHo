from PIL import Image
from pathlib import Path
import hashlib,base64
p=Path('test-results/atlas-responsive');p.mkdir(parents=True,exist_ok=True)
im=Image.open('assets/world-tree.webp').convert('RGBA')
im.thumbnail((768,768),Image.Resampling.LANCZOS)
f=p/'world-tree-mobile.webp';im.save(f,'WEBP',quality=80,method=6)
b=f.read_bytes();s=base64.b64encode(b).decode()
print('MOBILEFILE',len(b),hashlib.sha256(b).hexdigest(),im.size)
for i in range(0,len(s),3000):print('MOBILEDATA',i//3000,s[i:i+3000])
print('MOBILEEND')
