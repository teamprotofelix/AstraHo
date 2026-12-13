"""Deterministic decorative artwork only; no generated identity or canon."""
from pathlib import Path
import math, random
from PIL import Image,ImageDraw,ImageFilter
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'assets'/'family';OUT.mkdir(parents=True,exist_ok=True)
W,H=1600,900
def make(light):
    rng=random.Random(260)
    base=(232,239,249) if light else (9,17,33)
    img=Image.new('RGB',(W,H),base)
    pix=img.load()
    for y in range(H):
        for x in range(W):
            d=math.exp(-(((x-1170)/720)**2+((y-330)/580)**2)*2)
            a=math.exp(-(((x-230)/860)**2+((y-830)/620)**2)*2)
            glow=(9,2,-7) if light else (19,37,66)
            pix[x,y]=tuple(max(0,min(255,int(base[i]+glow[i]*d+(4 if light else 5)*a))) for i in range(3))
    layer=Image.new('RGBA',(W,H));d=ImageDraw.Draw(layer)
    gold=(142,112,65) if light else (232,199,124)
    blue=(75,113,156) if light else (105,153,218)
    center=(1240,440)
    for i,r in enumerate((174,222,275,330,390)):
        d.ellipse((center[0]-r,center[1]-r,center[0]+r,center[1]+r),outline=(*gold,65-i*8),width=2)
    nodes=[]
    for j in range(12):
        angle=math.tau*j/12-math.pi/2
        radius=275 if j%2 else 330
        nodes.append((center[0]+radius*math.cos(angle),center[1]+radius*math.sin(angle)))
    for j,(x,y) in enumerate(nodes):
        other=nodes[(j+5)%len(nodes)]
        d.line((x,y,*other),fill=(*blue,47),width=2)
        d.ellipse((x-5,y-5,x+5,y+5),fill=(*gold,185))
        d.ellipse((x-14,y-14,x+14,y+14),outline=(*gold,65),width=1)
    for j in range(150):
        x=rng.randrange(W);y=rng.randrange(H);rad=rng.choice((1,1,1,2,3))
        alpha=rng.randrange(25,115)
        d.ellipse((x-rad,y-rad,x+rad,y+rad),fill=(*gold,alpha))
    # central seal: an abstract four-point star, no character likeness.
    x,y=center
    d.polygon([(x,y-92),(x+21,y-21),(x+92,y),(x+21,y+21),(x,y+92),(x-21,y+21),(x-92,y),(x-21,y-21)],outline=(*gold,120),fill=(*gold,16),width=2)
    img=Image.alpha_composite(img.convert('RGBA'),layer).convert('RGB')
    name='family-dawn.webp' if light else 'family-night.webp'
    img.save(OUT/name,'WEBP',quality=85,method=6)
    print(name,img.size,(OUT/name).stat().st_size)
if __name__=='__main__':
    make(False);make(True)
